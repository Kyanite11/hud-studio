// Frame: console. The interior of a 1960s flight console, after the
// pod consoles in 2001: A Space Odyssey: not the whole housing, only what
// sits between the ring keys. A dark brushed-metal panel; the screens are
// separate little TVs set into it; a thin pale outline runs round the
// screen bank; separate outlined key strips sit below with small lit keys;
// two glowing ring keys stand either side, level with the top half of the
// screens. Physical parts never flicker or scan: the post pass masks its
// CRT effects to the screens (see post.js, mask).

import { say } from "./modules.js";
import { hexA, hash1, rrect } from "./util.js";

const W = 1920, H = 1080;

// Brushed metal, made once: fine horizontal streaks over a dark gradient,
// with the faint vertical reflection the ceiling lights leave on the panel.
let metal = null;
function metalCanvas(P) {
  if (metal && metal.key === P.panel) return metal.cv;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, P.panelHi); bg.addColorStop(0.45, P.panel); bg.addColorStop(1, "#060808");
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // streaks: two batched passes (light and dark), not one call per line
  for (const [col, n] of [["rgba(190,215,225,0.022)", 900], ["rgba(0,0,0,0.12)", 700]]) {
    const p = new Path2D();
    for (let i = 0; i < n; i++) {
      const y = hash1(i * 3.1 + n) * H, x = hash1(i * 7.3 + n) * W * 0.8 - W * 0.1, len = 200 + hash1(i * 1.7 + n) * 900;
      p.rect(x, y, len, 1);
    }
    g.fillStyle = col; g.fill(p);
  }
  // reflection: a soft vertical sheen down the middle
  const sh = g.createLinearGradient(W * 0.38, 0, W * 0.62, 0);
  sh.addColorStop(0, "rgba(120,170,190,0)"); sh.addColorStop(0.5, "rgba(120,170,190,0.05)"); sh.addColorStop(1, "rgba(120,170,190,0)");
  g.fillStyle = sh; g.fillRect(0, 0, W, H * 0.55);
  metal = { key: P.panel, cv };
  return cv;
}

function ringKey(g, P, x, y, r, lit) {
  // chrome bezel
  const ch = g.createLinearGradient(x - r, y - r, x + r, y + r);
  ch.addColorStop(0, hexA(P.chrome, 0.95)); ch.addColorStop(0.5, hexA(P.chrome, 0.35)); ch.addColorStop(1, hexA(P.chrome, 0.8));
  g.strokeStyle = ch; g.lineWidth = 2.5;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
  // the dark well
  g.fillStyle = "#050707"; g.beginPath(); g.arc(x, y, r - 2, 0, Math.PI * 2); g.fill();
  // glowing ring: a soft wide pass, then the bright torus, hotter on the right
  const rr = r * 0.64;
  g.strokeStyle = hexA(P.ring, 0.22 * lit); g.lineWidth = r * 0.42;
  g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = hexA(P.ring, 0.85 * lit); g.lineWidth = r * 0.2;
  g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = hexA("#d8f3ff", 0.75 * lit); g.lineWidth = r * 0.08;
  g.beginPath(); g.arc(x, y, rr, -Math.PI * 0.32, Math.PI * 0.36); g.stroke();
  // the hole
  const hole = g.createRadialGradient(x, y, 0, x, y, rr * 0.7);
  hole.addColorStop(0, "#000000"); hole.addColorStop(1, "#06090b");
  g.fillStyle = hole; g.beginPath(); g.arc(x, y, rr * 0.62, 0, Math.PI * 2); g.fill();
}

function keyStrip(g, P, x, y, w, h, align, pattern, t, seed, lit = 1) {
  g.strokeStyle = hexA(P.outline, 0.42); g.lineWidth = 1.4;
  g.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w), Math.round(h));
  const s = Math.round(h * 0.5), gap = Math.round(s * 0.55), n = pattern.length;
  const run = n * s + (n - 1) * gap;
  let kx = align === "left" ? x + h * 0.42 : align === "right" ? x + w - h * 0.42 - run : x + (w - run) / 2;
  const ky = y + (h - s) / 2;
  pattern.forEach((on, i) => {
    // one key per strip blinks slowly, like a status lamp waiting for input
    const blink = (i === (seed % n) ? (Math.floor(t * 0.8 + seed) % 2 ? 1 : 0.25) : 1) * lit;
    if (on && blink > 0.02) {
      g.fillStyle = hexA(P.key, 0.25 * blink); rrect(g, kx - 3, ky - 3, s + 6, s + 6, 5); g.fill();
      const kg = g.createLinearGradient(0, ky, 0, ky + s);
      kg.addColorStop(0, hexA("#bfe9ff", 0.95 * blink)); kg.addColorStop(0.5, hexA(P.key, blink)); kg.addColorStop(1, hexA(P.key, 0.8 * blink));
      g.fillStyle = kg; rrect(g, kx, ky, s, s, 3); g.fill();
      g.fillStyle = hexA("#04121a", 0.55 * blink); g.fillRect(kx + s * 0.25, ky + s * 0.46, s * 0.5, Math.max(1.5, s * 0.08));
    } else {
      g.fillStyle = "#0b1114"; rrect(g, kx, ky, s, s, 3); g.fill();
      g.strokeStyle = hexA(P.outline, 0.12); g.lineWidth = 1; g.stroke();
    }
    kx += s + gap;
  });
}

const PATTERNS = [[1, 0, 1, 0], [0, 1, 0, 1], [1, 0, 1, 1]];

// bank: the outlined screen bank in output px; screens: the glass panes
// inside it (output px). a: power-on and outro alpha for the lit parts.
export function consoleChrome(g, D, P, t, opts, bank, screens, a) {
  g.drawImage(metalCanvas(P), 0, 0, W, H);
  const c = { g, D, P, col: P.signal, lt: t, t };
  // embossed maker's plate above the bank
  const title = String(opts.title || "").toUpperCase();
  if (title) {
    say(c, title, bank.x + bank.w / 2, bank.y - 21, { role: "display", size: 24, color: hexA("#000000", 0.75), align: "center" });
    say(c, title, bank.x + bank.w / 2, bank.y - 23, { role: "display", size: 24, color: P.emboss, align: "center" });
  }
  // the outline round the screen bank
  g.strokeStyle = hexA(P.outline, 0.55); g.lineWidth = 1.5;
  g.strokeRect(Math.round(bank.x) + 0.5, Math.round(bank.y) + 0.5, Math.round(bank.w), Math.round(bank.h));
  // key strips: one under each screen when they stand in a row, else thirds
  const row = screens.length >= 2 && screens.length <= 4 && screens.every((s) => Math.abs(s.y - screens[0].y) < 40)
    ? [...screens].sort((p, q) => p.x - q.x) : null;
  const sy = bank.y + bank.h + 14, sh = 50;
  const cols = row ? row.map((s, i) => [i === 0 ? bank.x : s.x - 10, i === row.length - 1 ? bank.x + bank.w : s.x + s.w + 10])
    : [0, 1, 2].map((i) => [bank.x + (bank.w + 20) * i / 3, bank.x + (bank.w + 20) * (i + 1) / 3 - 20]);
  // keys and ring keys are part of the housing: visible but unlit until power-on
  cols.forEach(([x0, x1], i) => keyStrip(g, P, x0, sy, x1 - x0, sh, i === 0 ? "left" : i === cols.length - 1 ? "right" : "center", PATTERNS[i % 3], t, i * 3 + 1, a));
  // ring keys: two each side, level with the top of the screens and just
  // above their middle, a hand's width outside the outline
  const top = row ? Math.min(...row.map((s) => s.y)) : bank.y + 20;
  const hgt = row ? Math.max(...row.map((s) => s.h)) : bank.h - 40;
  // ring keys are big: about a quarter of a screen's width across
  const sw = row ? row[0].w : bank.w / 3;
  const r = Math.max(26, Math.min(52, sw * 0.105));
  for (const side of [-1, 1]) {
    const x = side < 0 ? bank.x - r - 34 : bank.x + bank.w + r + 34;
    ringKey(g, P, x, top + hgt * 0.13, r, a);
    ringKey(g, P, x, top + hgt * 0.47, r, a);
    // tiny engraved labels
    say(c, side < 0 ? "SEL" : "MODE", x, top + hgt * 0.47 + r + 26, { size: 10, color: P.emboss, align: "center" });
    say(c, side < 0 ? "CH A" : "CH B", x + side * (r + 26), top + hgt * 0.3 + 4, { size: 10, color: P.emboss, align: "center" });
  }
  g.globalAlpha = 1;
}

// The plain housing (no console): a smooth dark wall, lit softly from above,
// with each screen set into a shallow recess and a small code above it,
// like the bank of screens round the ship's computer. No texture, no frames.
export function housing(g, P, screens, D) {
  const wall = g.createLinearGradient(0, 0, 0, H);
  wall.addColorStop(0, "#0d1114"); wall.addColorStop(0.55, "#080a0c"); wall.addColorStop(1, "#050607");
  g.fillStyle = wall; g.fillRect(0, 0, W, H);
  const c = D ? { g, D, P, col: P.signal } : null;
  screens.forEach((s, i) => {
    const r = (s.r || 0) + 7;
    // the recess: a touch darker than the wall, its lower lip catching light
    rrect(g, s.x - 7, s.y - 7, s.w + 14, s.h + 14, r); g.fillStyle = "#030405"; g.fill();
    g.save(); rrect(g, s.x - 7, s.y - 7, s.w + 14, s.h + 14, r); g.clip();
    g.strokeStyle = "rgba(255,255,255,0.045)"; g.lineWidth = 2;
    rrect(g, s.x - 7, s.y - 6, s.w + 14, s.h + 14, r); g.stroke();
    g.restore();
    if (c && screens.length > 1) say(c, `CM${i + 1}`, s.x + 4, s.y - 18, { role: "display", size: 11, color: "rgba(150,170,180,0.42)" });
  });
}
