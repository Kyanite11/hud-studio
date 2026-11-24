// "Made with HUD Studio": four exports shown in context. Every frame is
// rendered live by the studio engine. One 2D source canvas and one surface
// pipeline (one WebGL context) serve all four scenes; only scenes on screen
// are drawn.

import { createPost, SURFACE_DEFAULTS } from "./post.js";
import { DIALECTS, FONT_LOADS } from "./dialects.js";
import "./modules3d.js";
import "./modulesLive.js";
import { TEMPLATES } from "./templates.js";
import { renderScene, W } from "./scene.js";
import { loadWeather, sampleWeather } from "./weather.js";
import { nextId, rrect } from "./util.js";

const SW = 960, SH = 540;
const src = document.createElement("canvas");
src.width = SW; src.height = SH;
const sg = src.getContext("2d");
const post = createPost(document.getElementById("postHost"), { srcW: SW, srcH: SH });
post.setFixedSize(SW, SH);

const data = { weather: null };

function project(id) {
  const T = TEMPLATES.find((t) => t.id === id);
  return {
    T,
    elements: T.elements.map((e) => ({ ...JSON.parse(JSON.stringify(e)), id: nextId(e.type.slice(0, 3)) })),
    fields: Object.fromEntries(T.fields.filter((f) => f.kind !== "image").map((f) => [f.key, f.value])),
  };
}

const CASES = [
  { key: "intro", id: "boot", dialect: "mission", draw: drawPlayer },
  { key: "soon", id: "soon", dialect: "cathode", draw: drawPlain },
  { key: "set", id: "console", dialect: "mission", draw: drawSet },
  { key: "desk", id: "weather", dialect: "cathode", draw: drawPlain },
].map((c) => {
  const canvas = document.querySelector(`[data-case="${c.key}"] canvas.hud`);
  return { ...c, ...project(c.id), canvas, ctx: canvas.getContext("2d"), visible: false, start: performance.now() };
});

const io = new IntersectionObserver((entries) => {
  for (const en of entries) {
    const c = CASES.find((k) => k.canvas === en.target);
    if (!c) continue;
    if (en.isIntersecting && !c.visible) c.start = performance.now(); // restart the loop when it comes into view
    c.visible = en.isIntersecting;
  }
}, { threshold: 0.15 });
CASES.forEach((c) => io.observe(c.canvas));

// --------------------------------------------------------------- scenes --

function drawPlain(c, img) {
  c.ctx.drawImage(img, 0, 0, c.canvas.width, c.canvas.height);
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function drawPlayer(c, img, t) {
  drawPlain(c, img);
  document.getElementById("vprog").style.width = `${(t / 848) * 100 + 0.4}%`;
  document.getElementById("vtime").textContent = `${fmt(t)} / 14:08`;
}

// Film grain for the set: one pre-made tile, offset per frame.
const grain = (() => {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128;
  const x = cv.getContext("2d"), d = x.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 18; }
  x.putImageData(d, 0, 0);
  return cv;
})();

// A dark engineering bay: wall panels, a practical monitor on a desk, the
// screen's light spilling onto the wall and desk, a chair back in the
// foreground, 2.39:1 letterbox.
function drawSet(c, img, t) {
  const g = c.ctx, w = c.canvas.width, h = c.canvas.height;
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#06080a"); bg.addColorStop(0.75, "#0a0d10"); bg.addColorStop(1, "#050607");
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // wall panels and a rail
  g.strokeStyle = "rgba(170,200,215,0.05)"; g.lineWidth = 2;
  g.beginPath();
  for (let x = 60; x < w; x += 150) { g.moveTo(x, 120); g.lineTo(x, 700); }
  g.moveTo(0, 250); g.lineTo(w, 250);
  g.stroke();
  // geometry of the monitor
  // the console is built into the wall: a recessed slot, not a desk monitor
  const sw = 1040, sh = 585, pad = 12;
  const mx = 230, my = 128, mw = sw + pad * 2, mh = sh + pad * 2;
  const sx = mx + pad, sy = my + pad;
  // screen light on the wall
  g.save();
  g.globalCompositeOperation = "lighter";
  let sp = g.createRadialGradient(mx + mw / 2, my + mh / 2, 40, mx + mw / 2, my + mh / 2, 760);
  sp.addColorStop(0, "rgba(40,130,160,0.3)"); sp.addColorStop(1, "rgba(40,130,160,0)");
  g.fillStyle = sp; g.fillRect(0, 0, w, h);
  g.restore();
  // desk
  const deskY = 745;
  g.fillStyle = "#0d1113";
  g.beginPath(); g.moveTo(0, deskY); g.lineTo(w, deskY); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  g.fillStyle = "rgba(150,190,205,0.12)"; g.fillRect(0, deskY, w, 2);
  // stand
  // housing
  const hg = g.createLinearGradient(0, my, 0, my + mh);
  hg.addColorStop(0, "#222a2e"); hg.addColorStop(1, "#0c1013");
  rrect(g, mx, my, mw, mh, 10); g.fillStyle = hg; g.fill();
  g.strokeStyle = "rgba(190,215,225,0.18)"; g.lineWidth = 2; g.stroke();
  // the screen
  g.save();
  rrect(g, sx, sy, sw, sh, 6); g.clip();
  g.drawImage(img, sx, sy, sw, sh);
  const refl = g.createLinearGradient(sx, sy, sx + sw * 0.6, sy + sh);
  refl.addColorStop(0, "rgba(255,255,255,0.07)"); refl.addColorStop(0.45, "rgba(255,255,255,0)");
  g.fillStyle = refl; g.fillRect(sx, sy, sw, sh);
  g.restore();
  // a status lamp on the housing
  g.fillStyle = Math.floor(t * 1.2) % 2 ? "#ff5d55" : "#5a1d1a";
  g.beginPath(); g.arc(mx + mw - 34, my + mh - 14, 4, 0, Math.PI * 2); g.fill();
  // light pooling on the desk
  g.save();
  g.globalCompositeOperation = "lighter";
  sp = g.createRadialGradient(mx + mw / 2, deskY + 10, 10, mx + mw / 2, deskY + 10, 520);
  sp.addColorStop(0, "rgba(60,160,190,0.18)"); sp.addColorStop(1, "rgba(60,160,190,0)");
  g.fillStyle = sp; g.fillRect(0, deskY, w, h - deskY);
  g.restore();
  // mug on the desk
  g.fillStyle = "#07090a"; g.fillRect(120, deskY - 62, 52, 66);
  g.fillStyle = "rgba(120,190,210,0.25)"; g.fillRect(120, deskY - 62, 52, 2); g.fillRect(120, deskY - 62, 3, 66);
  // chair back in the foreground, out of focus
  g.save();
  g.filter = "blur(6px)";
  g.fillStyle = "#020303";
  rrect(g, 1240, 600, 340, 400, 60); g.fill();
  g.restore();
  // grain and letterbox
  g.save();
  g.globalCompositeOperation = "overlay";
  g.fillStyle = g.createPattern(grain, "repeat");
  const ox = Math.floor(Math.random() * 128), oy = Math.floor(Math.random() * 128);
  g.translate(-ox, -oy); g.fillRect(0, 0, w + 128, h + 128);
  g.restore();
  const bar = Math.round((h - w / 2.39) / 2);
  g.fillStyle = "#000"; g.fillRect(0, 0, w, bar); g.fillRect(0, h - bar, w, bar);
}

// ----------------------------------------------------------------- loop --

function frame(now) {
  requestAnimationFrame(frame);
  for (const c of CASES) {
    if (!c.visible) continue;
    const T = c.T;
    const t = (now - c.start) / 1000;
    const tt = T.live ? t : t % T.duration;
    const r = renderScene(sg, { elements: c.elements }, tt, {
      dialect: c.dialect, fields: c.fields, data, images: {},
      wall: T.live ? t : null, outro: T.outro, duration: T.duration, title: T.name, scale: SW / W, frame: c.frame || T.frame || "none", frameBox: T.frameBox,
    });
    // persistence off: the trail buffer is shared between the four scenes
    const surface = { ...SURFACE_DEFAULTS, ...DIALECTS[c.dialect].surface, persistence: 0 };
    post.resetTrail();
    const ok = post.ready && post.render(src, surface, tt, { mask: r && r.screens && r.screens.map((s) => ({ x: s.x * SW / W, y: s.y * SW / W, w: s.w * SW / W, h: s.h * SW / W, r: s.r * SW / W })) });
    c.draw(c, ok && post.canvas ? post.canvas : src, tt);
  }
}

// live data for the wallpaper
const cities = (() => { const w = CASES.find((c) => c.key === "desk"); return ["city1", "city2", "city3"].map((k) => w.fields[k]); })();
data.weather = sampleWeather(cities);
const refresh = async () => { const r = await loadWeather(cities); if (r.some(Boolean)) data.weather = r.map((x, i) => x || data.weather[i]); };
refresh();
setInterval(() => { if (!document.hidden) refresh(); }, 10 * 60 * 1000);

// taskbar clock and mock chat
const clock = () => { const d = new Date(); document.getElementById("clock").innerHTML = `${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}<br>${d.toLocaleDateString()}`; };
clock(); setInterval(clock, 15000);
const CHAT = [["v3ga", "#7dffc0", "the countdown font is so good"], ["orbit_cat", "#8fb3ff", "first"], ["lowkeypilot", "#ffb347", "is this the ship computer build?"], ["mira.k", "#ff8fb1", "hi from Lisbon"], ["deckhand", "#7dffc0", "INTERFACE 2037 lol"], ["tomas_r", "#c9a6ff", "tea acquired, ready"], ["v3ga", "#7dffc0", "can we see the docking screen today"], ["kessler", "#8fb3ff", "o7"]];
let ci = 0;
const chat = document.getElementById("chat");
const addChat = () => {
  const [n, col, m] = CHAT[ci++ % CHAT.length];
  const li = document.createElement("li");
  const b = document.createElement("b"); b.textContent = n; b.style.color = col;
  li.append(b, m);
  chat.append(li);
  while (chat.children.length > 12) chat.firstChild.remove();
};
for (let i = 0; i < 5; i++) addChat();
setInterval(addChat, 2600);

Promise.all(FONT_LOADS.map((f) => document.fonts.load(f))).finally(() => requestAnimationFrame(frame));
