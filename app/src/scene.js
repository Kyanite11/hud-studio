// Renders a project at time t into a 2D context in the 1920x1080 frame.
// One clock drives everything, so playback, thumbnails and export match.

import { MODULES, say, measure, dotted } from "./modules.js";
import { DIALECTS } from "./dialects.js";
import { hash1, hexA, pad } from "./util.js";
import { consoleChrome } from "./console.js";

export const W = 1920, H = 1080;

const seedOf = (id) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 9973; return h; };

// Uppercase Latin letters only (keeps π, Δ, µ as written)
const upper = (s) => s.replace(/[a-zà-ÿ]/g, (ch) => ch.toUpperCase());

const ALIAS = { w: "weather", l: "launches", q: "quakes", c: "clocks" };
export function resolver(fields, data) {
  return (s) => String(s ?? "").replace(/\{([\w.]+)\}/g, (_, k) => {
    // live data: {iss.alt}, {sky.sunrise}, {w0.temp}, {l0.tminus}, {q1.place}, {c2.time}
    const m = /^([a-z]+)(\d)?\.(\w+)$/.exec(k);
    if (m && data) {
      const src = ALIAS[m[1]] || m[1];
      const obj = data[src];
      if (obj !== undefined || ALIAS[m[1]]) {
        let v;
        if (m[2] != null) { const list = Array.isArray(obj) ? obj : obj && obj.list; const row = list && list[+m[2]]; v = row ? row[m[3]] : null; }
        else v = obj ? obj[m[3]] : null;
        return v == null ? "--" : String(v);
      }
    }
    return fields[k] ?? "";
  });
}

function appear(D, lt, seed) {
  if (lt < 0) return 0;
  if (D.motion.on === "flicker" && lt < D.motion.onDur) {
    const f = Math.floor(lt * 60);
    return hash1(seed + f * 1.7) > 0.4 ? 0.45 + 0.55 * (lt / D.motion.onDur) : 0.07;
  }
  return 1;
}

function outro(D, rem, seed) {
  if (rem > 0.5) return 1;
  if (rem <= 0) return 0;
  if (D.motion.on === "flicker") {
    const k = rem / 0.5, f = Math.floor(rem * 60);
    return hash1(seed * 3 + f) > 0.35 ? k : k * 0.2;
  }
  return rem < 0.08 + hash1(seed) * 0.34 ? 0 : 1;
}

// ---------------------------------------------------------- layout grammar
// A dialect may refit the authored layout (Cathode puts everything inside
// a terminal frame). The editor uses the same transform for hit testing.
// frame: "console" wraps the layout in the console interior (Mission); the
// content is refitted inside it to leave room for keys and ring keys.
// box: the authored area the console should fit (a template's frameBox),
// so a three-screen bank fills the console instead of the whole 16:9 frame.
export function layoutOf(dialect, frame, box) {
  const D = DIALECTS[dialect] || DIALECTS.mission;
  const L = D.layout || {};
  const inset = L.inset || (frame === "console" && L.frame && L.frame.inset);
  if (!inset) return { s: 1, ox: 0, oy: 0, cell: 0, L };
  const [l, t, r, b] = inset;
  if (!L.inset && box) {
    const [bx, by, bw, bh] = box;
    const s = Math.min((W - l - r) / bw, (H - t - b) / bh);
    return { s, ox: l + (W - l - r - bw * s) / 2 - bx * s, oy: t + (H - t - b - bh * s) / 2 - by * s, cell: 0, L, console: true };
  }
  const s = Math.min((W - l - r) / W, (H - t - b) / H);
  return { s, ox: l + (W - l - r - W * s) / 2, oy: t + (H - t - b - H * s) / 2, cell: L.cell || 0, L, console: !L.inset };
}
export function shownIn(el, dialect) {
  const L = (DIALECTS[dialect] || DIALECTS.mission).layout || {};
  if (L.hide && L.hide.includes(el.type)) return false;
  if (el.type === "pane" && L.hideTones && L.hideTones.includes(el.props.tone)) return false;
  return true;
}
// Box of an element as drawn in a dialect
export function boxIn(el, lay) {
  if (lay.s === 1 && !lay.cell) return { x: el.x, y: el.y, w: el.w, h: el.h };
  const q = (v) => (lay.cell ? Math.round(v / lay.cell) * lay.cell : v);
  const x = q(el.x * lay.s + lay.ox), y = q(el.y * lay.s + lay.oy);
  return { x, y, w: Math.max(lay.cell || 1, q((el.x + el.w) * lay.s + lay.ox) - x), h: Math.max(lay.cell || 1, q((el.y + el.h) * lay.s + lay.oy) - y) };
}

// Cathode prints its screen in reading order; late narrative beats keep
// their authored times.
function printTimes(els, L) {
  const map = new Map();
  if (!L.print) return map;
  const early = els.filter((e) => e.at < L.print.keepAfter);
  const sorted = [...early].sort((a, b) => Math.round(a.y / 90) - Math.round(b.y / 90) || a.x - b.x);
  sorted.forEach((e, i) => map.set(e.id, Math.round((L.print.start + i * L.print.step) * 12) / 12));
  return map;
}

// The terminal frame: header line, rules, prompt. Drawn in Cathode only.
function terminalChrome(g, D, P, t, opts, a) {
  const c = { g, D, P, col: P.signal, lt: t, t };
  g.save();
  g.globalAlpha = a;
  g.strokeStyle = P.dim; g.lineWidth = D.line.stroke;
  g.strokeRect(40, 40, W - 80, H - 80);
  g.lineWidth = D.line.hair;
  g.strokeRect(50, 50, W - 100, H - 100);
  g.fillStyle = P.signal; g.fillRect(50, 50, 22, 48);
  const title = String(opts.title || "").toUpperCase();
  say(c, "INTERFACE 2037", 92, 86, { size: 22, color: P.signal });
  say(c, "//  " + title, 92 + measure(c, "INTERFACE 2037", "data", 22) + 20, 86, { size: 22, color: P.dim });
  const tt = Math.floor(t);
  say(c, "T+" + pad(Math.floor(tt / 60), 3) + ":" + pad(tt % 60, 2), W - 92, 86, { size: 22, color: P.signal, align: "right" });
  dotted(g, P.dim, 50, 108, W - 50, 108, 12, 3);
  dotted(g, P.dim, 50, H - 92, W - 50, H - 92, 12, 3);
  const prompt = "> READY";
  say(c, prompt, 92, H - 58, { size: 22, color: P.signal });
  if (Math.floor(t * 1.9) % 2 === 0) { g.fillStyle = P.signal; g.fillRect(92 + measure(c, prompt, "data", 22) + 10, H - 76, 14, 22); }
  say(c, "MEM 64K   LINK OK   DECK 4", W - 92, H - 58, { size: 22, color: P.dim, align: "right" });
  g.restore();
}

// opts: { dialect, fields, data, images, wall, outro, duration, selectedId, scale, title }
export function renderScene(g, project, t, opts) {
  const D = DIALECTS[opts.dialect] || DIALECTS.mission;
  const P = D.palette;
  const scale = opts.scale || 1;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.globalAlpha = 1;
  // transparent: only the elements are drawn (for overlays with alpha)
  if (opts.transparent) g.clearRect(0, 0, W, H);
  else { g.fillStyle = P.bg; g.fillRect(0, 0, W, H); }
  const txt0 = resolver(opts.fields || {}, opts.data);
  const txt = D.type.upper ? (s) => upper(txt0(s)) : txt0;
  const image = (slot) => (opts.images && opts.images[slot]) || null;
  const rem = opts.outro ? opts.duration - t : 1;
  const lay = layoutOf(opts.dialect, opts.frame, opts.frameBox);
  const els = project.elements.filter((e) => shownIn(e, opts.dialect) && !(lay.console && e.type === "pane" && e.props.tone === "bezel"));
  const printed = printTimes(els, lay.L);
  if (lay.L.grammar === "terminal") terminalChrome(g, D, P, t, opts, opts.outro ? outro(D, rem, 7) : 1);
  // Console frame: the screens are the glass panes; the bank outline hugs them
  const screens = [];
  if (lay.console) {
    for (const e of els) if (e.type === "pane" && e.props.tone !== "outline") { const b = boxIn(e, lay); screens.push({ ...b, r: D.shape.radius * Math.min(b.w, b.h) }); }
    // the outline wraps everything on the console, so nothing sits on the metal
    const src = els.map((e) => boxIn(e, lay));
    const pad = 22;
    const x0 = Math.min(...src.map((b) => b.x)) - pad, y0 = Math.min(...src.map((b) => b.y)) - pad;
    const x1 = Math.max(...src.map((b) => b.x + b.w)) + pad, y1 = Math.max(...src.map((b) => b.y + b.h)) + pad;
    const bank = src.length ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 300, y: 160, w: 1320, h: 680 };
    const power = clampN((t - 0.15) / 0.3) * (opts.outro ? outro(D, rem, 11) : 1);
    // the maker's plate reads the screen's own title when it has one
    consoleChrome(g, D, P, t, { ...opts, title: (opts.fields && opts.fields.title) ? txt(opts.fields.title) : opts.title }, bank, screens, power);
  }
  for (const el of els) {
    const mod = MODULES[el.type];
    if (!mod) continue;
    for (const k in mod.props) if (!(k in el.props)) el.props[k] = mod.props[k];
    const seed = el.seed ?? (el.seed = seedOf(el.id));
    const at = printed.has(el.id) ? printed.get(el.id) : el.at;
    const lt = t - at;
    let a = appear(D, lt, seed);
    if (opts.outro) a *= outro(D, rem, seed);
    if (a <= 0) continue;
    const b = boxIn(el, lay);
    g.save();
    g.translate(b.x, b.y);
    g.globalAlpha = a;
    g.lineCap = "butt"; g.lineJoin = "miter";
    const c = {
      g, D, P, el, w: b.w, h: b.h, lt, t, a, seed, ts: lay.s,
      wall: opts.wall, data: opts.data, txt, image,
      col: P[el.color] || P[mod.color] || P.signal,
    };
    try { mod.draw(c); } catch (e) { if (!el.__err) { el.__err = 1; console.error(el.type, e); } }
    g.restore();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  return { screens: lay.console ? screens : null };
}
const clampN = (v) => Math.max(0, Math.min(1, v));
