// The test run of one build of the simulator. Run by .github/workflows/sim-test.yml in the folder that
// holds the build's files.
//
// It serves those files on this machine only, opens index.html in a headless browser for ten seconds,
// and says whether the build ran: no script stopped with an error, no file failed to load, nothing tried
// to reach outside the page or to leave it, and a canvas was drawn on.
//
// It needs nothing but Node and the browser the runner already has: no package is installed. It talks
// to the browser through a pipe, so no port is opened for it. The page is model-written code. It runs in
// the browser, on a runner that holds no secret and is thrown away afterwards, and nowhere else.
//
// The answer is one line, {"sha","ran","error"}, written as base64 to the step's output `result`.
import { spawn } from "node:child_process";
import { appendFile, mkdtemp, readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(process.cwd());
const WATCH_MS = 10_000;
const POLICY = "default-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'";
const SITE_PATH = /^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*\.(?:html|js|css|json|svg)$/;
const TYPES = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  json: "application/json; charset=utf-8",
  svg: "image/svg+xml",
};

/** What went wrong, first thing first. Only the first line is reported. */
const errors = [];
const oneLine = (text) => String(text).split("\n")[0].replace(/[^\x20-\x7e]/g, " ").trim().slice(0, 200);
const fail = (line) => {
  if (errors.length < 20) errors.push(oneLine(line));
};

/** The site's own files and nothing else: no dotfile, no folder above, no other kind of file. */
function serve() {
  const server = createServer(async (req, res) => {
    let path = "";
    try {
      path = decodeURIComponent(new URL(req.url ?? "/", "http://127.0.0.1").pathname).replace(/^\/+/, "") || "index.html";
    } catch {
      // not a path
    }
    if (!SITE_PATH.test(path)) return void res.writeHead(404).end();
    try {
      const body = await readFile(join(ROOT, path));
      res.writeHead(200, { "content-type": TYPES[path.slice(path.lastIndexOf(".") + 1)], "content-security-policy": POLICY, "cache-control": "no-store" });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  return new Promise((done) => server.listen(0, "127.0.0.1", () => done(server)));
}

/** Starts the browser and returns a way to send it commands and hear its events, over a pipe. */
async function browser(onEvent) {
  const profile = await mkdtemp(join(tmpdir(), "sim-test-"));
  const flags = [
    "--headless=new",
    "--remote-debugging-pipe",
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-sync",
    "--disable-gpu",
    // The runner does not allow the browser's own sandbox. The runner itself is the box: it holds nothing.
    "--no-sandbox",
    // No name outside this machine can be looked up at all.
    "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    "about:blank",
  ];
  let child = null;
  for (const bin of [process.env.CHROME_BIN, "google-chrome", "chromium", "chromium-browser"].filter(Boolean)) {
    child = await new Promise((done) => {
      const c = spawn(bin, flags, { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
      c.once("error", () => done(null));
      c.once("spawn", () => done(c));
    });
    if (child) break;
  }
  if (!child) throw new Error("no browser on this machine");

  const waiting = new Map();
  let nextId = 0;
  let buffer = "";
  child.stdio[4].setEncoding("utf8");
  child.stdio[4].on("data", (chunk) => {
    buffer += chunk;
    for (let end = buffer.indexOf("\0"); end >= 0; end = buffer.indexOf("\0")) {
      const message = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      if (message.id) {
        const asked = waiting.get(message.id);
        waiting.delete(message.id);
        if (asked) message.error ? asked.no(new Error(message.error.message)) : asked.yes(message.result);
      } else if (message.method) onEvent(message.method, message.params ?? {});
    }
  });
  child.once("exit", () => {
    for (const asked of waiting.values()) asked.no(new Error("the browser stopped"));
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((yes, no) => {
      nextId += 1;
      waiting.set(nextId, { yes, no });
      child.stdio[3].write(`${JSON.stringify({ id: nextId, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
    });
  return { send, stop: () => child.kill("SIGKILL") };
}

const CANVAS = `(() => {
  const all = [...document.querySelectorAll("canvas")];
  if (!all.length) return "none";
  for (const c of all) {
    if (!c.width || !c.height) continue;
    const blank = document.createElement("canvas");
    blank.width = c.width;
    blank.height = c.height;
    try {
      if (c.toDataURL() !== blank.toDataURL()) return "drawn";
    } catch {
      return "unreadable";
    }
  }
  return "blank";
})()`;

async function run() {
  const server = await serve();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const page = `${origin}/index.html`;
  const chrome = await browser((method, p) => {
    if (method === "Runtime.exceptionThrown") {
      fail(`A script stopped with an error: ${p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text ?? "unknown"}`);
    } else if (method === "Log.entryAdded" && p.entry?.level === "error") {
      if (!String(p.entry.url ?? "").endsWith("/favicon.ico")) fail(`The browser reported: ${p.entry.text}`);
    } else if (method === "Network.requestWillBeSent") {
      if (!String(p.request?.url ?? "").startsWith(`${origin}/`)) fail("It tried to reach outside its own page.");
    } else if (method === "Network.responseReceived") {
      const url = String(p.response?.url ?? "");
      if (p.response?.status >= 400 && !url.endsWith("/favicon.ico")) fail(`A file of the page could not be loaded: ${url.slice(origin.length + 1)}`);
    } else if (method === "Page.frameNavigated" && !p.frame?.parentId) {
      if (p.frame.url !== page && p.frame.url !== "about:blank") fail("It tried to leave its own page.");
    }
  });
  try {
    const { targetId } = await chrome.send("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await chrome.send("Target.attachToTarget", { targetId, flatten: true });
    for (const domain of ["Page", "Runtime", "Log", "Network"]) await chrome.send(`${domain}.enable`, {}, sessionId);
    await chrome.send("Page.navigate", { url: page }, sessionId);
    await new Promise((done) => setTimeout(done, WATCH_MS));
    const seen = await chrome.send("Runtime.evaluate", { expression: CANVAS, returnByValue: true }, sessionId);
    const canvas = seen?.result?.value;
    if (canvas === "none") fail("The page has no canvas.");
    else if (canvas === "blank") fail("The canvas stayed blank.");
    else if (canvas !== "drawn") fail("The canvas could not be read.");
  } finally {
    chrome.stop();
    server.close();
  }
}

try {
  await Promise.race([run(), new Promise((_, no) => setTimeout(() => no(new Error("the test run took too long")), 120_000))]);
} catch (error) {
  errors.unshift(oneLine(`The test run could not be made: ${error?.message ?? "unknown"}`));
}

const result = { sha: process.env.GITHUB_SHA ?? null, ran: errors.length === 0, error: errors[0] ?? null };
console.log(JSON.stringify(result));
if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `result=${Buffer.from(JSON.stringify(result)).toString("base64")}\n`);
process.exit(0);
