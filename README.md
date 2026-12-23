# Simulator

Felt's simulator of his park. He says what he wants added or changed, in words, and the files here are written from that. Each change is one commit, and its message is what he asked for.

It is plain HTML, scripts and styles, with no build step. Every page carries a content-security policy that lets it load its own files and nothing else, and make no request anywhere.

## Branches

- `main` is the public site.
- `draft` holds the newest build while it is tried. A build reaches `main` only after it has opened in a browser for ten seconds without an error and has drawn on its canvas.
- `sim-runs` holds the result of each test run, one small file for each build.

## What is in `.github`

`workflows/sim-test.yml` and `sim-test/run.mjs` are the test run. They are written by people and are not changed by any build.
