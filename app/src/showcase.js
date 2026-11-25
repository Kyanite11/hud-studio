// "Made with HUD Studio": six screens shown in use. Every frame is
// rendered live by the studio engine. One 2D source canvas and one surface
// pipeline (one WebGL context) serve all six scenes; only scenes on screen
// are drawn.

import { createPost, SURFACE_DEFAULTS } from "./post.js";
import { DIALECTS, FONT_LOADS } from "./dialects.js";
import "./modules3d.js";
import "./modulesMachines.js";
import "./modulesId.js";
import "./modulesSolar.js";
import "./modulesLive.js";
import "./modulesSpace.js";
import "./modulesFilm.js";
import { TEMPLATES } from "./templates.js";
import { renderScene, W } from "./scene.js";
import { startLive } from "./live.js";
import { nextId, rrect } from "./util.js";
import { fromTemplate } from "./project.js";

const SW = 960, SH = 540;
const src = document.createElement("canvas");
src.width = SW; src.height = SH;
const sg = src.getContext("2d");
const post = createPost(document.getElementById("postHost"), { srcW: SW, srcH: SH });
post.setFixedSize(SW, SH);

const data = {};

function project(id, dialect) {
  const T = TEMPLATES.find((t) => t.id === id);
  const p = fromTemplate(T, dialect || "mission");
  return {
    T, devices: p.devices,
    elements: p.elements,
    fields: Object.fromEntries(T.fields.filter((f) => f.kind !== "image").map((f) => [f.key, f.value])),
  };
}

const CASES = [
  { key: "intro", id: "boot", dialect: "mission", draw: drawPlayer },
  { key: "soon", id: "soon", dialect: "cathode", draw: drawPlain },
  { key: "set", id: "console", dialect: "siren", draw: drawSet },
  { key: "desk", id: "weather", dialect: "cathode", draw: drawPlain },
  { key: "wall2", id: "iss", dialect: "mission", draw: drawPlain },
  { key: "dual", id: "quakes", dialect: "mission", draw: drawDual },
].map((c) => {
  const canvas = document.querySelector(`[data-case="${c.key}"] canvas.hud`);
  return { ...c, ...project(c.id, c.dialect), canvas, ctx: canvas.getContext("2d"), visible: false, start: performance.now() };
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
  sp.addColorStop(0, "rgba(190,90,30,0.3)"); sp.addColorStop(1, "rgba(190,90,30,0)");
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
  sp.addColorStop(0, "rgba(210,110,40,0.18)"); sp.addColorStop(1, "rgba(210,110,40,0)");
  g.fillStyle = sp; g.fillRect(0, deskY, w, h - deskY);
  g.restore();
  // mug on the desk
  g.fillStyle = "#07090a"; g.fillRect(120, deskY - 62, 52, 66);
  g.fillStyle = "rgba(230,140,70,0.25)"; g.fillRect(120, deskY - 62, 52, 2); g.fillRect(120, deskY - 62, 3, 66);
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


// A desk at night with two monitors: work on the left, the HUD running as
// an ambient display on the right, its light falling on the desk and wall.
function drawDual(c, img, t) {
  const g = c.ctx, w = c.canvas.width, h = c.canvas.height;
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, "#0b0c0e"); bg.addColorStop(0.7, "#101215"); bg.addColorStop(1, "#08090a");
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  // a warm desk lamp far left, the only other light
  g.save(); g.globalCompositeOperation = "lighter";
  let sp = g.createRadialGradient(40, 300, 10, 40, 300, 520);
  sp.addColorStop(0, "rgba(255,190,120,0.10)"); sp.addColorStop(1, "rgba(255,190,120,0)");
  g.fillStyle = sp; g.fillRect(0, 0, w, h);
  g.restore();
  const deskY = Math.round(h * 0.74);
  // monitors: 16:9 screens in thin bezels on stands
  const mons = [[110, 150, 660], [840, 130, 700]];
  const screenOf = ([x, y, mw]) => { const sw = mw - 24, sh = Math.round(sw * 9 / 16); return { x: x + 12, y: y + 12, w: sw, h: sh, mh: sh + 24 }; };
  // light from the HUD screen on the wall
  const R = screenOf(mons[1]);
  g.save(); g.globalCompositeOperation = "lighter";
  sp = g.createRadialGradient(R.x + R.w / 2, R.y + R.h / 2, 60, R.x + R.w / 2, R.y + R.h / 2, 760);
  sp.addColorStop(0, "rgba(50,140,170,0.22)"); sp.addColorStop(1, "rgba(50,140,170,0)");
  g.fillStyle = sp; g.fillRect(0, 0, w, deskY);
  g.restore();
  // desk
  g.fillStyle = "#121518"; g.fillRect(0, deskY, w, h - deskY);
  g.fillStyle = "rgba(170,200,215,0.10)"; g.fillRect(0, deskY, w, 2);
  for (const m of mons) {
    const S = screenOf(m);
    const cx = m[0] + m[2] / 2;
    // stand
    g.fillStyle = "#0c0e10"; g.fillRect(cx - 14, m[1] + S.mh - 4, 28, deskY - (m[1] + S.mh) + 8);
    g.fillStyle = "#15181b"; rrect(g, cx - 110, deskY - 6, 220, 14, 6); g.fill();
    // bezel
    g.fillStyle = "#0a0b0d"; rrect(g, m[0], m[1], m[2], S.mh, 10); g.fill();
    g.strokeStyle = "rgba(200,215,225,0.10)"; g.lineWidth = 2; g.stroke();
  }
  // left screen: a generic editor, drawn as blocks of text
  const L = screenOf(mons[0]);
  g.fillStyle = "#15171b"; g.fillRect(L.x, L.y, L.w, L.h);
  g.fillStyle = "#1c1f24"; g.fillRect(L.x, L.y, L.w * 0.2, L.h);
  g.fillStyle = "#202329"; g.fillRect(L.x, L.y, L.w, 22);
  const cols = ["#7f8a99", "#c08ad6", "#7fb3e0", "#d7b87c", "#8fc59a"];
  for (let i = 0; i < 18; i++) {
    const y = L.y + 40 + i * 18, ind = (i * 7) % 4 * 18;
    let x = L.x + L.w * 0.2 + 24 + ind;
    for (let k = 0; k < 4; k++) {
      const len = 20 + ((i * 13 + k * 29) % 90);
      if (x + len > L.x + L.w - 20) break;
      g.fillStyle = cols[(i + k) % cols.length]; g.globalAlpha = 0.65; g.fillRect(x, y, len, 7); x += len + 10;
    }
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 9; i++) { g.fillStyle = "rgba(255,255,255,0.12)"; g.fillRect(L.x + 14, L.y + 40 + i * 22, L.w * 0.2 - 40, 7); }
  // right screen: the HUD
  g.save();
  g.beginPath(); g.rect(R.x, R.y, R.w, R.h); g.clip();
  g.drawImage(img, R.x, R.y, R.w, R.h);
  const refl = g.createLinearGradient(R.x, R.y, R.x + R.w * 0.7, R.y + R.h);
  refl.addColorStop(0, "rgba(255,255,255,0.05)"); refl.addColorStop(0.5, "rgba(255,255,255,0)");
  g.fillStyle = refl; g.fillRect(R.x, R.y, R.w, R.h);
  g.restore();
  // the HUD's light on the desk
  g.save(); g.globalCompositeOperation = "lighter";
  sp = g.createRadialGradient(R.x + R.w / 2, deskY + 10, 10, R.x + R.w / 2, deskY + 10, 560);
  sp.addColorStop(0, "rgba(60,160,190,0.16)"); sp.addColorStop(1, "rgba(60,160,190,0)");
  g.fillStyle = sp; g.fillRect(0, deskY, w, h - deskY);
  g.restore();
  // keyboard, mouse and a mug
  g.fillStyle = "#1a1d21"; rrect(g, 330, deskY + 70, 480, 120, 10); g.fill();
  g.fillStyle = "rgba(255,255,255,0.05)";
  for (let r = 0; r < 4; r++) for (let k = 0; k < 14; k++) g.fillRect(346 + k * 33, deskY + 84 + r * 25, 27, 19);
  g.fillStyle = "#1a1d21"; rrect(g, 880, deskY + 100, 58, 86, 26); g.fill();
  g.fillStyle = "#0c0e10"; g.fillRect(1320, deskY + 40, 66, 82);
  g.fillStyle = "rgba(120,190,210,0.25)"; g.fillRect(1320, deskY + 40, 66, 2);
  // film grain
  g.save();
  g.globalCompositeOperation = "overlay";
  g.fillStyle = g.createPattern(grain, "repeat");
  g.translate(-Math.floor(Math.random() * 128), -Math.floor(Math.random() * 128)); g.fillRect(0, 0, w + 128, h + 128);
  g.restore();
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
      wall: T.live ? t : null, outro: T.outro, duration: T.duration, title: T.name, scale: SW / W, device: c.devices[c.dialect],
    });
    // persistence off: the trail buffer is shared between the four scenes
    const surface = { ...SURFACE_DEFAULTS, ...DIALECTS[c.dialect].surface, persistence: 0 };
    post.resetTrail();
    const ok = post.ready && post.render(src, surface, tt, { mask: r && r.screens && r.screens.map((s) => ({ ...s, x: s.x * SW / W, y: s.y * SW / W, w: s.w * SW / W, h: s.h * SW / W, r: (s.r || 0) * SW / W })) });
    c.draw(c, ok && post.canvas ? post.canvas : src, tt);
  }
}

// live data: every case's sources share one data object (different keys)
for (const c of CASES) startLive(c.T, () => c.fields, data);

// taskbar clock and mock chat
const clock = () => {
  const d = new Date(), html = `${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}<br>${d.toLocaleDateString()}`;
  for (const id of ["clock", "clock2"]) { const e = document.getElementById(id); if (e) e.innerHTML = html; }
};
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
