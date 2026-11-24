// Renders a project at time t into a 2D context in the 1920x1080 frame.
// One clock drives everything, so playback, thumbnails and export match.

import { MODULES, say, measure, dotted, glassFace, cornerOf } from "./modules.js";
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
  // Mission: a clean fade-up, the way the film's screens come on
  if (D.motion.on === "fade") return lt < D.motion.onDur ? lt / D.motion.onDur : 1;
  if (D.motion.on === "flicker" && lt < D.motion.onDur) {
    const f = Math.floor(lt * 60);
    return hash1(seed + f * 1.7) > 0.4 ? 0.45 + 0.55 * (lt / D.motion.onDur) : 0.07;
  }
  return 1;
}

function outro(D, rem, seed) {
  if (rem > 0.5) return 1;
  if (rem <= 0) return 0;
  if (D.motion.on === "fade") return Math.min(1, rem / 0.4);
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

// ------------------------------------------------------------- screens
// A screen is a window of glass. Every element belongs to exactly one
// screen and is clipped to it; nothing is drawn on the housing. Glass
// panes are screens; whatever sits outside them belongs to the root
// screen: the whole frame, or (Frame: console) one glass screen round the
// layout. Each screen carries its own surface amounts (glow, tube, noise),
// which the post pass reads from its screen mask.
export const isScreenPane = (e) => e.type === "pane" && e.props.tone !== "outline" && e.props.tone !== "bezel";
export { cornerOf };
const fxOf = (p) => ({ glow: p.glow ?? 1, tube: p.tube ?? 1, noise: p.noise ?? 1 });
export function screensOf(els, lay, D, opts) {
  const list = [];
  for (const e of els) if (isScreenPane(e)) {
    const b = boxIn(e, lay);
    list.push({ ...b, r: cornerOf(D, b.w, b.h, lay.s), id: e.id, tone: e.props.tone, fx: fxOf(e.props), el: e });
  }
  const within = (s, x, y) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h;
  const owner = new Map();
  let loose = [];
  for (const e of els) {
    if (isScreenPane(e)) continue;
    const b = boxIn(e, lay), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    let best = null;
    for (const s of list) if (within(s, cx, cy) && (!best || s.w * s.h < best.w * best.h)) best = s;
    if (best) owner.set(e.id, best); else loose.push(e);
  }
  let root = null;
  const rfx = fxOf((opts && opts.rootFx) || {});
  if (lay.console) {
    if (loose.length) {
      // one glass screen round the whole layout
      const src = els.map((e) => boxIn(e, lay)), pad = 22;
      const x0 = Math.min(...src.map((b) => b.x)) - pad, y0 = Math.min(...src.map((b) => b.y)) - pad;
      const x1 = Math.max(...src.map((b) => b.x + b.w)) + pad, y1 = Math.max(...src.map((b) => b.y + b.h)) + pad;
      root = { x: x0, y: y0, w: x1 - x0, h: y1 - y0, id: "root", tone: (opts && opts.rootTone) || "deep", fx: rfx, root: true };
      root.r = cornerOf(D, root.w, root.h, 1);
    } else {
      // a stray element with no screen goes to the nearest one (and is clipped)
      for (const e of loose) {
        const b = boxIn(e, lay), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        let best = list[0], bd = Infinity;
        for (const s of list) { const d = Math.hypot(cx - (s.x + s.w / 2), cy - (s.y + s.h / 2)); if (d < bd) { bd = d; best = s; } }
        if (best) owner.set(e.id, best);
      }
    }
  } else {
    root = { x: 0, y: 0, w: W, h: H, r: 0, id: "root", tone: null, fx: rfx, root: true };
  }
  if (root) for (const e of loose) owner.set(e.id, root);
  for (const s of list) owner.set(s.id, s);
  return { list, root, owner, all: root ? [root, ...list] : list };
}
function clipTo(g, s) {
  g.beginPath();
  if (s.r) g.roundRect(s.x, s.y, s.w, s.h, s.r); else g.rect(s.x, s.y, s.w, s.h);
  g.clip();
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
  const S = screensOf(els, lay, D, opts);
  if (lay.console) {
    // the outline hugs the screen bank
    const src = S.all, pad = S.root ? 14 : 22;
    const bank = src.length ? {
      x: Math.min(...src.map((b) => b.x)) - pad, y: Math.min(...src.map((b) => b.y)) - pad,
    } : { x: 300, y: 160, w: 1320, h: 680 };
    if (src.length) {
      bank.w = Math.max(...src.map((b) => b.x + b.w)) + pad - bank.x;
      bank.h = Math.max(...src.map((b) => b.y + b.h)) + pad - bank.y;
    }
    const power = clampN((t - 0.15) / 0.3) * (opts.outro ? outro(D, rem, 11) : 1);
    // the maker's plate reads the screen's own title when it has one
    consoleChrome(g, D, P, t, { ...opts, title: (opts.fields && opts.fields.title) ? txt(opts.fields.title) : opts.title }, bank, S.all, power);
    // the root screen's glass, under everything else
    if (S.root) { g.save(); g.globalAlpha = power; glassFace(g, D, P, S.root); g.restore(); }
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
    const own = S.owner.get(el.id);
    if (own && (own !== S.root || lay.console)) clipTo(g, own);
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
  return { screens: S.all.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h, r: s.r, fx: s.fx, id: s.id })), console: !!lay.console };
}
const clampN = (v) => Math.max(0, Math.min(1, v));
