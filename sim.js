"use strict";
var cv = document.getElementById("sim");
var ctx = cv.getContext("2d");
var W = 640, H = 360, GROUND = 300;
var lamps = [];
var i;
for (i = 0; i < 12; i++) { lamps.push({ x: 210 + i * 20, y: 118 }); }
for (i = 0; i < 6; i++) { lamps.push({ x: 205, y: 140 + i * 28 }); lamps.push({ x: 435, y: 140 + i * 28 }); }
for (i = 0; i < 7; i++) { var a = Math.PI + i * Math.PI / 6; lamps.push({ x: 320 + Math.cos(a) * 42, y: 232 + Math.sin(a) * 42 }); }
lamps.forEach(function (l) { l.trim = false; l.queued = false; l.ph = Math.random() * 10; });
var snow = [];
for (i = 0; i < 90; i++) { snow.push({ x: Math.random() * W, y: Math.random() * H, s: 0.4 + Math.random() * 0.8 }); }
var queue = [];
var cat = { x: 520, target: null, wait: 0, face: -1 };
var gate = 0;
function trimmedCount() { var n = 0; lamps.forEach(function (l) { if (l.trim) { n++; } }); return n; }
function enqueue(l) { if (!l.trim && !l.queued) { l.queued = true; queue.push(l); } }
document.getElementById("trim").addEventListener("click", function () { lamps.forEach(enqueue); });
cv.addEventListener("click", function (e) {
  var x = e.offsetX * W / cv.clientWidth, y = e.offsetY * H / cv.clientHeight;
  lamps.forEach(function (l) { var dx = l.x - x, dy = l.y - y; if (dx * dx + dy * dy < 121) { enqueue(l); } });
});
function update() {
  if (!cat.target && queue.length) { cat.target = queue.shift(); cat.wait = 0; }
  if (cat.target) {
    var dx = cat.target.x - cat.x;
    if (Math.abs(dx) > 2) { cat.face = dx > 0 ? 1 : -1; cat.x += cat.face * 1.8; }
    else { cat.wait++; if (cat.wait > 25) { cat.target.trim = true; cat.target.queued = false; cat.target = null; } }
  }
  if (trimmedCount() === lamps.length && gate < 1) { gate = Math.min(1, gate + 0.008); }
  snow.forEach(function (f) { f.y += f.s; f.x += Math.sin(f.y * 0.03) * 0.3; if (f.y > H) { f.y = -2; f.x = Math.random() * W; } });
}
function drawFacade(t) {
  ctx.fillStyle = "#4a2552";
  ctx.fillRect(200, 110, 240, 190);
  ctx.fillStyle = "#6b3474";
  for (i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(220 + i * 40, 110, 20, Math.PI, 0); ctx.fill(); }
  ctx.fillStyle = "#e8c86a";
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("FUN HOUSE", 320, 150);
  ctx.fillStyle = "#f2e9c9";
  ctx.beginPath(); ctx.arc(270, 180, 14, 0, Math.PI * 2); ctx.arc(370, 180, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#222";
  var look = Math.sin(t * 0.001) * 5;
  ctx.beginPath(); ctx.arc(270 + look, 182, 6, 0, Math.PI * 2); ctx.arc(370 + look, 182, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#160a18";
  ctx.beginPath(); ctx.arc(320, 232, 35, Math.PI, 0); ctx.lineTo(355, 300); ctx.lineTo(285, 300); ctx.closePath(); ctx.fill();
  if (gate > 0) { ctx.fillStyle = "rgba(255,200,110," + (0.5 * gate) + ")"; ctx.fillRect(285, 232, 70, 68); }
  var hw = 35 * (1 - gate);
  ctx.fillStyle = "#8a6a3a";
  ctx.fillRect(285, 232, hw, 68); ctx.fillRect(355 - hw, 232, hw, 68);
  ctx.strokeStyle = "#5a4020"; ctx.lineWidth = 2;
  for (i = 0; i < 4; i++) { var bx = 288 + i * 8; if (bx < 285 + hw) { ctx.beginPath(); ctx.moveTo(bx, 232); ctx.lineTo(bx, 300); ctx.stroke(); } var bx2 = 352 - i * 8; if (bx2 > 355 - hw) { ctx.beginPath(); ctx.moveTo(bx2, 232); ctx.lineTo(bx2, 300); ctx.stroke(); } }
}
function drawLamps(t) {
  lamps.forEach(function (l) {
    var b;
    if (l.trim) { b = 1; } else { b = 0.25 + 0.25 * Math.abs(Math.sin(t * 0.007 + l.ph) * Math.sin(t * 0.013 + l.ph * 2)); }
    var g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, 12 * b + 3);
    g.addColorStop(0, "rgba(255,220,140," + b + ")");
    g.addColorStop(1, "rgba(255,180,80,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(l.x, l.y, 12 * b + 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = l.trim ? "#fff3c4" : "#a0703a";
    ctx.beginPath(); ctx.arc(l.x, l.y, 3, 0, Math.PI * 2); ctx.fill();
    if (!l.trim) { ctx.fillStyle = "rgba(90,90,90,0.35)"; ctx.beginPath(); ctx.arc(l.x + Math.sin(t * 0.002 + l.ph) * 2, l.y - 7, 2.5, 0, Math.PI * 2); ctx.fill(); }
    if (l.queued) { ctx.strokeStyle = "#cfe6ff"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(l.x, l.y, 7, 0, Math.PI * 2); ctx.stroke(); }
  });
}
function drawCat(t) {
  var x = cat.x, y = GROUND - 16, f = cat.face;
  var hop = cat.target && Math.abs(cat.target.x - cat.x) > 2 ? Math.abs(Math.sin(t * 0.015)) * 3 : 0;
  y -= hop;
  ctx.strokeStyle = "#d98a3a"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x - f * 14, y + 6); ctx.quadraticCurveTo(x - f * 28, y - 4, x - f * 22, y - 18); ctx.stroke();
  ctx.fillStyle = "#e89a48";
  ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.fill();
  var hx = x + f * 12, hy = y - 14;
  ctx.beginPath(); ctx.moveTo(hx - 9, hy - 5); ctx.lineTo(hx - 7, hy - 16); ctx.lineTo(hx - 1, hy - 9); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 9, hy - 5); ctx.lineTo(hx + 7, hy - 16); ctx.lineTo(hx + 1, hy - 9); ctx.fill();
  ctx.beginPath(); ctx.arc(hx, hy, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#222";
  ctx.beginPath(); ctx.arc(hx - 4 + f * 2, hy - 1, 1.6, 0, Math.PI * 2); ctx.arc(hx + 4 + f * 2, hy - 1, 1.6, 0, Math.PI * 2); ctx.fill();
  if (Math.sin(t * 0.002) > 0.6) { ctx.fillStyle = "rgba(230,240,255,0.5)"; ctx.beginPath(); ctx.arc(hx + f * 16, hy + 2, 4, 0, Math.PI * 2); ctx.fill(); }
  if (cat.target && Math.abs(cat.target.x - cat.x) <= 2) {
    ctx.strokeStyle = "#bbb"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 6, y - 6); ctx.lineTo(cat.target.x, cat.target.y + 5); ctx.stroke();
  }
}
function draw(t) {
  update();
  var sky = ctx.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, "#0a1028"); sky.addColorStop(1, "#26304e");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#dfe8f2"; ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = "#c4d0de"; ctx.fillRect(0, GROUND, W, 3);
  drawFacade(t);
  drawLamps(t);
  drawCat(t);
  ctx.fillStyle = "#fff";
  snow.forEach(function (s) { ctx.fillRect(s.x, s.y, 2, 2); });
  ctx.fillStyle = "#e6eefa"; ctx.font = "14px sans-serif"; ctx.textAlign = "left";
  var n = trimmedCount();
  ctx.fillText(n === lamps.length ? (gate >= 1 ? "Gates open" : "Gates opening") : "Lamps trimmed: " + n + "/" + lamps.length, 12, 22);
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
