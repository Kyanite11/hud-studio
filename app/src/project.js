// The project model. Content (fields, images, each element's text and
// settings) is shared by both dialects; layout and hardware are not. Every
// element keeps one box per dialect in `lay` ({ mission: [x, y, w, h],
// cathode: [...] }); null means "not on this device". The active dialect's
// box is also mirrored in x, y, w, h, which is what the editor moves.

import { LAYOUTS } from "./layouts.js";
import { DEVICES, deviceScreens, flowScreens, ownerOf, remapBox, innerOf } from "./devices.js";
import { nextId } from "./util.js";
import { DIALECTS } from "./dialects.js";

// default glass for new screens: a varied wall, like the film
const TONES = ["deep", "glass", "blue", "violet", "lilac", "jade", "vermilion", "periwinkle"];
export const DIALECT_IDS = ["mission", "cathode"];
const clone = (o) => JSON.parse(JSON.stringify(o));

// A template's device for each dialect, as designed in layouts.js
export function templateDevices(T) {
  const L = LAYOUTS[T.id] || {};
  const m = L.mission || { layout: "1", screens: [["deep", null]] };
  const c = L.cathode || { layout: "full", panes: [null] };
  return {
    mission: { layout: m.layout, console: !!m.console, screens: (m.screens || []).map(([tone]) => ({ tone, glow: 1, title: "" })), setTones: (m.screens || []).map(([tone]) => tone) },
    cathode: { layout: c.layout, phosphor: "green", screens: (c.panes || []).map((p) => ({ title: Array.isArray(p) && typeof p[0] === "string" ? p[0] : "" })), setTitles: (c.panes || []).map((p) => (Array.isArray(p) && typeof p[0] === "string" ? p[0] : "")) },
  };
}

// A dialect may leave some filler types out of its template layouts
// (D.layout.quiet). They stay in the gallery; templates just don't use them.
function quietRows(rows, els, quiet) {
  if (!quiet || !quiet.length) return rows;
  const keep = (i) => !quiet.includes(els[i].type);
  const cell = (c) => typeof c === "number" ? (keep(c) ? c : null)
    : Array.isArray(c) ? ((c = c.filter(keep)).length ? c : null)
    : c && c.col ? ((c = { col: list(c.col) }).col.length ? c : null) : null;
  const row = (r) => Array.isArray(r) ? ((r = r.map(cell).filter((x) => x != null)).length ? r : null) : cell(r);
  const list = (rs) => (rs || []).map(row).filter((x) => x != null);
  return rows.map((rs) => (rs ? list(rs) : rs));
}

// A template's sets on one device: each screen (or pane) it was designed
// with is a set of elements that are always shown together. Sets are never
// squeezed into one screen: when a layout has fewer screens than the
// template has sets, screens take turns (see showingSet in devices.js).
export function templateSets(T, dialect) {
  const L = (LAYOUTS[T.id] || {})[dialect];
  if (!L || L.abs) return null;
  const raw = dialect === "cathode" ? L.panes.map((p) => (Array.isArray(p) && typeof p[0] === "string" ? p[1] : p)) : L.screens.map((s) => s[1]);
  const rows = quietRows(raw, T.elements, (DIALECTS[dialect].layout || {}).quiet);
  const setOf = new Map();
  const walk = (x, k) => { if (typeof x === "number") setOf.set(x, k); else if (Array.isArray(x)) x.forEach((y) => walk(y, k)); else if (x && x.col) walk(x.col, k); };
  rows.forEach((r, k) => walk(r, k));
  return { rows, setOf };
}

// Template boxes on any screens: set k goes to screen k % n. Sets that
// share a screen get the same box space (they take turns).
function setBoxes(T, dialect, screens, sets) {
  const out = new Map(), n = screens.length, S = sets.rows.length;
  for (let j = 0; j * n < S; j++) {
    const spec = Array.from({ length: n }, (_, s) => sets.rows[j * n + s] || null);
    for (const [i, b] of flowScreens(dialect, screens, spec, T.elements)) out.set(i, b);
  }
  return out;
}

// Boxes for every template element on one device: index -> box | null
function templateBoxes(T, dialect, dev) {
  const L = (LAYOUTS[T.id] || {})[dialect];
  const out = new Map();
  if (!L) return out;
  if (L.abs) { for (const i of L.abs) { const e = T.elements[i]; out.set(i, { x: e.x, y: e.y, w: e.w, h: e.h }); } return out; }
  return setBoxes(T, dialect, deviceScreens(dialect, dev), templateSets(T, dialect));
}

// Spare screens (more screens than the template has sets) get a quiet
// ambient display each, so a wall is never half empty.
const SPARES = [
  ["numtable", { rows: 18 }], ["radar", { label: "", range: "", blips: 5 }], ["titlecard", { word: "COM", code: "CM4: 21-RX" }],
  ["graph", { label: "BL78", kind: "line" }], ["wireframe", { shape: "globe" }], ["titlecard", { word: "NAV", code: "LIN: 86-QW" }],
  ["terrain", { site: "TRAJ 04", speed: 0.4 }], ["numtable", { rows: 22 }],
];
function spareFor(dialect, screen, k) {
  const [type, props] = SPARES[k % SPARES.length];
  const r = innerOf(dialect, screen), sq = type === "radar" || type === "wireframe";
  const q = dialect === "cathode" ? (v) => Math.round(v / 12) * 12 : (v) => Math.round(v);
  const side = Math.min(r.w, r.h);
  const b = sq ? { x: r.x + (r.w - side) / 2, y: r.y + (r.h - side) / 2, w: side, h: side } : { x: r.x, y: r.y, w: r.w, h: r.h };
  const lay = Object.fromEntries(DIALECT_IDS.map((d) => [d, null]));
  lay[dialect] = [q(b.x), q(b.y), q(b.w), q(b.h)];
  return { type, at: 0.3 + (k % 4) * 0.15, color: sq ? "vector" : "signal", props: clone(props), id: nextId(type.slice(0, 3)), spare: dialect, sets: { [dialect]: k }, lay, x: lay[dialect][0], y: lay[dialect][1], w: lay[dialect][2], h: lay[dialect][3] };
}

// A fresh project from a template: elements with a box per dialect
export function fromTemplate(T, dialect) {
  const devices = templateDevices(T);
  const boxes = Object.fromEntries(DIALECT_IDS.map((d) => [d, templateBoxes(T, d, devices[d])]));
  const tsets = Object.fromEntries(DIALECT_IDS.map((d) => [d, templateSets(T, d)]));
  const elements = [];
  T.elements.forEach((e, i) => {
    if (!DIALECT_IDS.some((d) => boxes[d].has(i))) return; // screens are hardware now
    const lay = {};
    for (const d of DIALECT_IDS) { const b = boxes[d].get(i); lay[d] = b ? [b.x, b.y, b.w, b.h] : null; }
    const sets = {};
    for (const d of DIALECT_IDS) { const ts = tsets[d]; if (ts && ts.setOf.has(i)) sets[d] = ts.setOf.get(i); }
    const el = { ...clone(e), id: nextId(e.type.slice(0, 3)), tplIndex: i, lay, sets };
    elements.push(el);
  });
  const p = { elements, devices };
  enter(p, dialect);
  return p;
}

// Make `dialect` the active one: load each element's box for it, placing
// elements that have never been on this device into the matching screen.
export function enter(p, dialect, from) {
  const scr = deviceScreens(dialect, p.devices[dialect]);
  const fromScr = from ? deviceScreens(from, p.devices[from]) : null;
  for (const e of p.elements) {
    const b = e.lay && e.lay[dialect];
    if (b === null) { e.off = true; continue; }
    if (b) { [e.x, e.y, e.w, e.h] = b; e.off = false; continue; }
    // new on this device: same screen number, same place in it
    e.lay ||= {};
    if (fromScr) {
      const src = ownerOf(fromScr, e) || fromScr[0];
      const dst = scr[Math.min(src.i, scr.length - 1)];
      const nb = remapBox(e, src, dst, dialect);
      Object.assign(e, { x: nb.x, y: nb.y, w: nb.w, h: nb.h });
    }
    e.lay[dialect] = [e.x, e.y, e.w, e.h]; e.off = false;
  }
}
// Write the active dialect's boxes back before leaving it.
export function commit(p, dialect) {
  for (const e of p.elements) { e.lay ||= {}; if (!e.off) e.lay[dialect] = [e.x, e.y, e.w, e.h]; }
}
// The elements as they sit on another dialect's device (for thumbnails and
// hover previews), without touching the project.
export function elementsOn(p, dialect, active) {
  if (dialect === active) return p.elements;
  const scrA = deviceScreens(active, p.devices[active]), scr = deviceScreens(dialect, p.devices[dialect]);
  const out = [];
  for (const e of p.elements) {
    const b = e.lay && e.lay[dialect];
    if (b === null) continue;
    if (b) { out.push({ ...e, x: b[0], y: b[1], w: b[2], h: b[3], off: false }); continue; }
    const src = ownerOf(scrA, e) || scrA[0];
    const nb = remapBox(e, src, scr[Math.min(src.i, scr.length - 1)], dialect);
    out.push({ ...e, x: nb.x, y: nb.y, w: nb.w, h: nb.h, off: false });
  }
  return out;
}

// Switch the active dialect's device layout (or Mission's console): every
// element moves to the same-numbered screen, or the last one if there are
// fewer now. Returns how many had to move into another screen.
export function relayout(p, dialect, change, T) {
  const dev = p.devices[dialect];
  const before = deviceScreens(dialect, dev);
  const next = { ...dev, ...change };
  const n = DEVICES[dialect].layouts[next.layout].rects.length;
  next.screens = Array.from({ length: n }, (_, i) => dev.screens[i] || { tone: TONES[i % TONES.length], glow: 1, title: "" });
  const after = deviceScreens(dialect, next);
  // Template elements are re-flowed from the template's own design, set by
  // set, so switching layouts never compounds and never squeezes two
  // screens' worth into one: extra sets take turns on the screens.
  const sets = T ? templateSets(T, dialect) : null;
  const designed = sets ? setBoxes(T, dialect, after, sets) : null;
  for (let i = p.elements.length - 1; i >= 0; i--) if (p.elements[i].spare === dialect) p.elements.splice(i, 1);
  if (sets) for (let k = sets.rows.length; k < after.length; k++) p.elements.push(spareFor(dialect, after[k], k));
  let moved = 0;
  for (const e of p.elements) {
    if (e.off || e.spare) continue;
    if (designed && e.tplIndex != null && designed.has(e.tplIndex)) {
      const b = designed.get(e.tplIndex);
      Object.assign(e, { x: b.x, y: b.y, w: b.w, h: b.h });
      e.lay[dialect] = [e.x, e.y, e.w, e.h];
      continue;
    }
    const src = ownerOf(before, e) || before[0];
    if (src.i >= after.length) moved++;
    const nb = remapBox(e, src, after[Math.min(src.i, after.length - 1)], dialect);
    Object.assign(e, { x: nb.x, y: nb.y, w: nb.w, h: nb.h });
    // its size props follow, so text keeps its proportions
    if (nb.k && nb.k !== 1 && typeof e.props.size === "number") e.props.size = Math.max(8, Math.round(e.props.size * nb.k));
    e.lay[dialect] = [e.x, e.y, e.w, e.h];
  }
  p.devices[dialect] = next;
  return moved;
}

// Where a new element goes: centered in a screen, fitted inside it
export function placeNew(p, dialect, w, h, screenIndex = 0) {
  const scr = deviceScreens(dialect, p.devices[dialect]);
  const s = scr[Math.min(screenIndex, scr.length - 1)];
  const r = innerOf(dialect, s);
  const k = Math.min(1, r.w / w, r.h / h);
  const q = dialect === "cathode" ? (v) => Math.round(v / 12) * 12 : (v) => Math.round(v / 8) * 8;
  const ww = q(w * k), hh = q(h * k);
  return { x: q(r.x + (r.w - ww) / 2), y: q(r.y + (r.h - hh) / 2), w: ww, h: hh };
}

// A blank project on a device layout
export function blankDevices(dialect, layout, con) {
  const d = templateDevices({ id: "blank" });
  const n = DEVICES[dialect].layouts[layout].rects.length;
  d[dialect] = dialect === "cathode"
    ? { layout, phosphor: "green", screens: Array.from({ length: n }, () => ({ title: "" })) }
    : { layout, console: !!con, screens: Array.from({ length: n }, (_, i) => ({ tone: TONES[i % TONES.length], glow: 1, title: "" })) };
  return d;
}
