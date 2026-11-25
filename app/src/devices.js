// Devices. Each dialect is its own piece of hardware, not a skin:
//   Mission: a physical console. One to three glass CRT screens set into
//            a metal housing, with or without the console interior (key
//            strips and ring keys).
//   Cathode: one monochrome terminal tube divided into panes on a 12 px
//            character grid. No console, no glass, no housing options.
// A layout belongs to its device. Content (text, numbers, images, live
// data) transfers between dialects; layout and hardware do not.
//
// Terms (used in the UI and here):
//   Artboard  the output frame (1920×1080), exactly what is exported
//   Backdrop  the part of the artboard outside the device; no content there
//   Device    the dialect's hardware
//   Screens   (Mission) / Panes (Cathode): where elements live

export const AW = 1920, AH = 1080;
export const CELL = 12;

const across = (n, x, y, w, h, gap) => {
  const cw = (w - gap * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => [Math.round(x + i * (cw + gap)), y, Math.round(cw), h]);
};

// a 2 x 2 group of square screens: x, y, side, gap
const grid2 = (x, y, d, gap) => [[x, y, d, d], [x + d + gap, y, d, d], [x, y + d + gap, d, d], [x + d + gap, y + d + gap, d, d]];

export const DEVICES = {
  mission: {
    name: "Mission console", unit: "Screen", units: "Screens", grid: 16,
    // rects: screens in the plain housing; con: the same screens set into
    // the console interior (smaller, leaving room for keys and ring keys)
    layouts: {
      "1": { name: "1 screen", rects: [[48, 48, 1824, 984]], con: [[226, 252, 1468, 484]] },
      "2": { name: "2 screens", rects: [[48, 48, 1116, 984], [1220, 48, 652, 984]], con: across(2, 226, 252, 1468, 484, 30) },
      "2s": { name: "2 stacked", rects: [[48, 48, 1824, 464], [48, 568, 1824, 464]], con: [[226, 205, 1468, 273], [226, 510, 1468, 273]] },
      "3": { name: "3 screens", rects: across(3, 48, 48, 1824, 984, 56), con: across(3, 226, 252, 1468, 484, 30) },
      "12": { name: "1 + 2", rects: [[48, 48, 1116, 984], [1220, 48, 652, 464], [1220, 568, 652, 464]], con: [[226, 205, 922, 578], [1179, 205, 516, 273], [1179, 510, 516, 273]] },
      // the screen wall: square screens in groups of four on a dark wall,
      // after the bank of screens around the ship's computer
      // spacing after the film: gaps about 40% of a screen, a wide aisle between groups
      wall4: { name: "Wall of 4", rects: grid2(480, 60, 440, 80) },
      wall8: { name: "Wall of 8", rects: [...grid2(48, 124, 380, 72), ...grid2(1040, 124, 380, 72)] },
      overlay: { name: "Overlay", rects: [[0, 0, AW, AH]], clear: true, hidden: true },
    },
    order: ["1", "2", "2s", "3", "12", "wall4", "wall8"],
  },
  cathode: {
    name: "Cathode terminal", unit: "Pane", units: "Panes", grid: CELL,
    // The tube: header line above, prompt line below (see scene.js). Panes
    // are divided by rules inside it, every edge on the 12 px cell.
    layouts: {
      full: { name: "Full terminal", rects: [[72, 132, 1776, 840]] },
      split: { name: "Two panes", rects: [[72, 132, 876, 840], [972, 132, 876, 840]] },
      sidebar: { name: "Sidebar + main", rects: [[72, 132, 528, 840], [624, 132, 1224, 840]] },
      header3: { name: "Header + 3 columns", rects: [[72, 132, 1776, 204], [72, 360, 576, 612], [672, 360, 576, 612], [1272, 360, 576, 612]] },
      overlay: { name: "Overlay", rects: [[0, 0, AW, AH]], clear: true, hidden: true },
    },
    order: ["full", "split", "sidebar", "header3"],
  },
  siren: {
    name: "Siren wall", unit: "Panel", units: "Panels", grid: 8, snap: 8, one: true, panes: true, pad: 24, titleH: 16,
    // One operations wall: a header (title plate, alert clock) above and a
    // signed ruler below (see scene.js). Its layouts are its own, after the
    // anime operations rooms: a graph wall with signed axes, a MAGI-style
    // triad round a hub, a dashboard of odd-sized widgets, stacked windows
    // with status keys, and status bands round a wide strip. Each panel has
    // a style (styles[i]): frame, axes, cut, stack or band.
    layouts: {
      wide: { name: "Graph wall", rects: [[64, 132, 1792, 816]], styles: ["axes"] },
      pair: { name: "Main + side", rects: [[64, 132, 1104, 816], [1200, 132, 656, 816]], styles: ["axes", "frame"] },
      triad: { name: "Triad", rects: [[448, 132, 1024, 360], [64, 588, 872, 360], [984, 588, 872, 360]], styles: ["cut", "cut", "cut"] },
      dash: { name: "Dashboard", rects: [[64, 132, 560, 816], [656, 132, 1200, 360], [656, 524, 584, 424], [1272, 524, 584, 424]], styles: ["frame", "frame", "frame", "frame"] },
      windows: { name: "Windows", rects: [[64, 132, 1040, 576], [1136, 228, 720, 480], [320, 740, 1536, 208]], styles: ["stack", "stack", "stack"] },
      bands: { name: "Status bands", rects: [[64, 132, 576, 168], [672, 132, 576, 168], [1280, 132, 576, 168], [64, 332, 1792, 416], [64, 780, 576, 168], [672, 780, 576, 168], [1280, 780, 576, 168]], styles: ["frame", "frame", "frame", "band", "frame", "frame", "frame"] },
      overlay: { name: "Overlay", rects: [[0, 0, AW, AH]], clear: true, hidden: true },
    },
    order: ["wide", "pair", "triad", "dash", "windows", "bands"],
    // extra room a panel style takes inside its frame: [left, top, right, bottom]
    stylePad: { axes: [40, 0, 0, 36], stack: [0, 0, 0, 0], band: [0, 4, 0, 8] },
    // spare panels get displays that read in a small strip
    spares: [
      ["titlecard", { word: "SYNC LINK CORE AUX", code: "" }], ["waveform", { label: "CARRIER", kind: "sine" }],
      ["titlecard", { word: "ARMED HOLD CLEAR SEAL", code: "" }], ["waveform", { label: "PULSE", kind: "pulse" }],
      ["bars", { rows: 9, label: "" }], ["titlecard", { word: "GRID FIELD RELAY GATE", code: "" }], ["waveform", { label: "NOISE", kind: "noise" }],
    ],
  },
};
// Cathode's numbers for the per-device rules below (Mission has none)
Object.assign(DEVICES.cathode, { snap: CELL, one: true, panes: true, pad: 24, titleH: 36 });

// Phosphors a Cathode tube can be built with (palette overrides + the
// tint the surface pass uses for black lift and halation).
export const PHOSPHORS = {
  green: { name: "P1 green", pal: {}, tint: [0.45, 1.0, 0.75] },
  mint: { name: "P31 mint", pal: { signal: "#b4ffd9", vector: "#b4ffd9", dim: "#4fae86", faint: "#123d2c", fieldInk: "#f1fff8", bezelEdge: "#4fae86" }, tint: [0.6, 1.0, 0.85] },
  white: { name: "P4 white", pal: { bg: "#040506", signal: "#e8eef2", vector: "#e8eef2", mark: "#ffffff", alert: "#ffffff", lamp: "#e8eef2", dim: "#8a959c", faint: "#2a3034", fieldInk: "#ffffff", glassHi: "#0d1012", glassLo: "#040506", deepHi: "#0a0c0e", deepLo: "#040506", fieldHi: "#2a3034", fieldLo: "#1a1e21", bezelHi: "#040506", bezelLo: "#040506", bezelEdge: "#8a959c" }, tint: [0.85, 0.92, 1.0] },
  cyan: { name: "P7 blue-white", pal: { bg: "#010406", signal: "#8fe3ff", vector: "#8fe3ff", mark: "#e6f8ff", alert: "#e6f8ff", lamp: "#8fe3ff", dim: "#3a8fb0", faint: "#0e3344", fieldInk: "#eefaff", glassHi: "#03121a", glassLo: "#010406", deepHi: "#020d13", deepLo: "#010406", fieldHi: "#0c3346", fieldLo: "#072230", bezelHi: "#010406", bezelLo: "#010406", bezelEdge: "#3a8fb0" }, tint: [0.45, 0.85, 1.0] },
  amber: { name: "P3 amber", pal: { bg: "#060301", signal: "#ffb84a", vector: "#ffb84a", mark: "#ffe2b0", alert: "#ffe2b0", lamp: "#ffb84a", dim: "#a86a1c", faint: "#3d2408", fieldInk: "#fff1d9", glassHi: "#160c03", glassLo: "#060301", deepHi: "#100902", deepLo: "#060301", fieldHi: "#3a2209", fieldLo: "#281705", bezelHi: "#060301", bezelLo: "#060301", bezelEdge: "#a86a1c" }, tint: [1.0, 0.72, 0.35] },
};
export const PHOSPHOR_ORDER = ["green", "mint", "white", "cyan", "amber"];

// Color schemes a Siren wall can run (palette overrides + the surface tint).
export const SCHEMES = {
  orange: { name: "Orange", pal: {}, tint: [1.0, 0.55, 0.25] },
  red: { name: "Alert red", pal: { signal: "#ff4a2e", lamp: "#ff4a2e", fieldHi: "#ff4a2e", vector: "#ffc23a", mark: "#ffe25a", alert: "#ffe25a", dim: "#c0331c", faint: "#3a0d05", deepHi: "#1c0503", bezelEdge: "#c0331c" }, tint: [1.0, 0.35, 0.2] },
  green: { name: "Green", pal: { signal: "#5cf7a8", lamp: "#5cf7a8", fieldHi: "#5cf7a8", fieldInk: "#021208", fieldLo: "#06261a", vector: "#ff9a2e", mark: "#ff4a2e", dim: "#2f9a6a", faint: "#0b2e1e", deepHi: "#03140c", bg: "#000302", deepLo: "#000302", bezelHi: "#000302", bezelLo: "#000302", bezelEdge: "#2f9a6a" }, tint: [0.45, 1.0, 0.7] },
  magenta: { name: "Magenta", pal: { signal: "#ff73d2", lamp: "#ff73d2", fieldHi: "#ff73d2", fieldInk: "#14020f", fieldLo: "#2a0822", vector: "#5ae0ff", mark: "#ffe25a", alert: "#ffe25a", dim: "#b4479c", faint: "#33102c", deepHi: "#170512", bg: "#030104", deepLo: "#030104", bezelHi: "#030104", bezelLo: "#030104", bezelEdge: "#b4479c" }, tint: [1.0, 0.5, 0.9] },
};
export const SCHEME_ORDER = ["orange", "red", "green", "magenta"];

// A device's color option: Cathode's phosphor, Siren's scheme.
// -> { pal, tint } or null
export function tintOf(dialect, dev) {
  if (!dev) return null;
  if (dialect === "cathode") return PHOSPHORS[dev.phosphor] || null;
  if (dialect === "siren") return SCHEMES[dev.scheme] || null;
  return null;
}

export function layoutDef(dialect, id) {
  const D = DEVICES[dialect] || DEVICES.mission;
  return D.layouts[id] || D.layouts[D.order[0]];
}

// The screens (Mission) or panes (Cathode) of a device, in artboard px.
// dev: { layout, console, screens: [{ tone, glow, title }] }
export function deviceScreens(dialect, dev) {
  const D = DEVICES[dialect] || DEVICES.mission;
  const L = layoutDef(dialect, dev && dev.layout);
  let rects = dev && dev.console && L.con ? L.con : L.rects;
  // Mission's tight margin: the screens spread out to 16 px from the edges
  // instead of 48 (more screen, less metal), gaps growing with them
  if (dialect === "mission" && dev && dev.tight && !dev.console && !L.clear) {
    const sx = (AW - 32) / (AW - 96), sy = (AH - 32) / (AH - 96), q = (v) => Math.round(v / 2) * 2;
    rects = rects.map(([x, y, w, h]) => [q(16 + (x - 48) * sx), q(16 + (y - 48) * sy), q(w * sx), q(h * sy)]);
  }
  const own = (dev && dev.screens) || [];
  return rects.map(([x, y, w, h], i) => ({
    i, id: "s" + i, x, y, w, h, clear: !!L.clear,
    name: `${D.unit} ${i + 1}`,
    tone: (own[i] && own[i].tone) || ["deep", "glass", "blue", "violet", "lilac", "jade", "vermilion", "periwinkle"][i % 8],
    glow: own[i] && own[i].glow != null ? own[i].glow : 1,
    title: (own[i] && own[i].title) || "",
    style: (L.styles && L.styles[i]) || "frame",
  }));
}

// Where content may sit inside a screen: clear of the rounded corners
// (Mission) or the ruled border (Cathode), below the title when there is one.
export function innerOf(dialect, s) {
  if (s.clear) return { x: s.x, y: s.y, w: s.w, h: s.h };
  const D = DEVICES[dialect] || DEVICES.mission;
  const pad = D.pad ?? 40;
  const top = s.title ? D.titleH ?? 30 : 0;
  const [l, t, r, b] = (D.stylePad && D.stylePad[s.style]) || [0, 0, 0, 0];
  return { x: s.x + pad + l, y: s.y + pad + top + t, w: s.w - pad * 2 - l - r, h: s.h - pad * 2 - top - t - b };
}

// Which screen an element belongs to: the smallest one holding its center,
// else the nearest. Moving an element into another screen moves it there.
export function ownerOf(screens, e) {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  let best = null;
  for (const s of screens) if (cx >= s.x && cx <= s.x + s.w && cy >= s.y && cy <= s.y + s.h && (!best || s.w * s.h < best.w * best.h)) best = s;
  if (best) return best;
  let bd = Infinity;
  for (const s of screens) { const d = Math.hypot(cx - (s.x + s.w / 2), cy - (s.y + s.h / 2)); if (d < bd) { bd = d; best = s; } }
  return best;
}

// The grid a device's boxes snap to (0: whole pixels)
export const snapOf = (dialect) => (DEVICES[dialect] || {}).snap || 0;

// Move a box from one screen to another, keeping its place proportionally.
export function remapBox(b, from, to, dialect) {
  const fi = innerOf(dialect, from), ti = innerOf(dialect, to);
  const sx = ti.w / fi.w, sy = ti.h / fi.h, k = Math.min(sx, sy);
  let w = b.w * k, h = b.h * k;
  const cx = ti.x + (b.x + b.w / 2 - fi.x) * sx, cy = ti.y + (b.y + b.h / 2 - fi.y) * sy;
  let x = cx - w / 2, y = cy - h / 2;
  // keep it inside the new screen
  w = Math.min(w, ti.w); h = Math.min(h, ti.h);
  x = Math.max(ti.x, Math.min(ti.x + ti.w - w, x)); y = Math.max(ti.y, Math.min(ti.y + ti.h - h, y));
  return quant(dialect, { x, y, w, h }, k);
}
function quant(dialect, b, k = 1) {
  const n = snapOf(dialect), q = n ? (v) => Math.round(v / n) * n : Math.round;
  const x = q(b.x), y = q(b.y);
  return { x, y, w: Math.max(n || 8, q(b.x + b.w) - x), h: Math.max(n || 8, q(b.y + b.h) - y), k };
}

// ---------------------------------------------------------------- flow
// A template's layout for a device is designed, not computed from another
// dialect: which screen each element goes in and how they stack (rows of
// cells; a cell is an element index, an array of indices drawn over each
// other, or { col: rows } for a column inside a row). The flow below turns
// that into boxes that fill each screen.

// types that read fine at any proportion (text and lists reflow)
const FREE = new Set(["pane", "text", "terminal", "readout", "table", "marks", "datastream", "lamps", "knobs", "countdown", "plate", "graph"]);
const STRETCH = 1.2;
const LOCK = new Set(["radar", "earth", "moon", "schematic", "craft", "wireframe", "aurora", "skydome"]);
const locked = (e) => LOCK.has(e.type) || (e.type === "gauge" && e.props.kind === "ring") || (e.type === "image" && e.props.emblem);

export function flowScreens(dialect, screens, spec, els) {
  const out = new Map();
  const gap = 24;
  const nat = (cell) => {
    if (typeof cell === "number") { const e = els[cell]; return { w: e.w, h: e.h, lock: locked(e) }; }
    if (Array.isArray(cell)) { const n = cell.map(nat); return { w: Math.max(...n.map((q) => q.w)), h: Math.max(...n.map((q) => q.h)), lock: n.every((q) => q.lock) }; }
    const rows = cell.col.map(rowNat);
    return { w: Math.max(...rows.map((r) => r.w)), h: rows.reduce((a, r) => a + r.h, 0) + gap * (rows.length - 1), lock: false };
  };
  const cellsOf = (row) => (Array.isArray(row) ? row : [row]);
  function rowNat(row) { const cs = cellsOf(row).map(nat); return { w: cs.reduce((a, c) => a + c.w, 0) + gap * (cs.length - 1), h: Math.max(...cs.map((c) => c.h)) }; }
  const put = (i, x, y, w, h) => {
    const e = els[i];
    if (locked(e)) { const ar = e.w / e.h; let ww = w, hh = w / ar; if (hh > h) { hh = h; ww = h * ar; } x += (w - ww) / 2; y += (h - hh) / 2; w = ww; h = hh; }
    else if (!FREE.has(e.type)) {
      // pictures, maps and plots keep roughly their shape: never more than
      // STRETCH times wider or taller than designed; the box centers instead
      const ar = e.w / e.h, cur = w / h;
      if (cur > ar * STRETCH) { const ww = h * ar * STRETCH; x += (w - ww) / 2; w = ww; }
      else if (cur < ar / STRETCH) { const hh = w / (ar / STRETCH); y += (h - hh) / 2; h = hh; }
    }
    out.set(i, quant(dialect, { x, y, w, h }));
  };
  function placeCell(cell, x, y, w, h) {
    if (typeof cell === "number") put(cell, x, y, w, h);
    else if (Array.isArray(cell)) for (const i of cell) put(i, x, y, w, h);
    else flowRows(cell.col, x, y, w, h);
  }
  function flowRow(row, x, y, w, h) {
    const cs = cellsOf(row), n = cs.map(nat);
    const avail = w - gap * (cs.length - 1);
    // aspect-locked cells take what their height allows; the rest share
    const lw = n.map((c) => (c.lock ? (c.w / c.h) * h : 0));
    let fixed = lw.reduce((a, v) => a + v, 0);
    const freeNat = n.reduce((a, c) => a + (c.lock ? 0 : c.w), 0);
    // locked cells leave the free ones room for their natural width
    const lockMax = freeNat ? avail - Math.min(freeNat, avail * 0.45) : avail;
    let k = 1;
    if (fixed > lockMax) k = lockMax / fixed;
    const rest = Math.max(0, avail - fixed * k);
    const widths = n.map((c, i) => (c.lock ? lw[i] * k : (rest * c.w) / freeNat));
    let used = widths.reduce((a, v) => a + v, 0) + gap * (cs.length - 1);
    let cx = x + (w - used) / 2;
    cs.forEach((c, i) => { placeCell(c, cx, y, widths[i], h); cx += widths[i] + gap; });
  }
  function flowRows(rows, x, y, w, h) {
    const n = rows.map(rowNat);
    const hs = n.map((r) => r.h);
    const sum = hs.reduce((a, v) => a + v, 0);
    let g = gap;
    const total = sum + g * (rows.length - 1);
    let top = y;
    if (total > h) {
      // too tall: text lines keep their height (their type doesn't shrink
      // with the box, so a squashed box would make lines collide); the
      // other rows give up the space, unless that leaves them under 30%
      const txt = rows.map((r) => cellsOf(r).every((c) => typeof c === "number" && els[c].type === "text"));
      const tH = hs.reduce((a, v, i) => a + (txt[i] ? v : 0), 0), oH = sum - tH;
      const room = h - g * (rows.length - 1) - tH;
      if (oH > 0 && tH > 0 && room >= oH * 0.2) { const k = room / oH; for (let i = 0; i < hs.length; i++) if (!txt[i]) hs[i] *= k; }
      else { const k = (h - g * (rows.length - 1)) / sum; for (let i = 0; i < hs.length; i++) hs[i] *= k; }
    }
    else {
      let extra = h - total;
      const grow = hs.map((v) => v >= 200);
      const gs = hs.reduce((a, v, i) => a + (grow[i] ? v : 0), 0);
      if (gs) {
        // heroes grow, but not past 1.8× their designed height
        for (let i = 0; i < hs.length; i++) if (grow[i]) { const add = Math.min((extra * hs[i]) / gs, hs[i] * 0.8); hs[i] += add; }
        const left = h - (hs.reduce((a, v) => a + v, 0) + g * (rows.length - 1));
        if (left > 0) { if (rows.length > 1) g += Math.min(left / (rows.length - 1), 32); top += Math.max(0, h - (hs.reduce((a, v) => a + v, 0) + g * (rows.length - 1))) / 2; }
      } else {
        if (rows.length > 1) { const add = Math.min(extra / (rows.length - 1), 40); g += add; extra -= add * (rows.length - 1); }
        top += extra / 2;
      }
    }
    for (let i = 0; i < rows.length; i++) { flowRow(rows[i], x, top, w, hs[i]); top += hs[i] + g; }
  }
  spec.forEach((rows, si) => {
    const s = screens[si]; if (!s || !rows) return;
    const r = innerOf(dialect, s);
    flowRows(rows, r.x, r.y, r.w, r.h);
  });
  return out;
}

// ---- taking turns: set k lives on screen k % n. A screen with more than
// one set holds each for a long while and switches rarely: every screen has
// its own period (hold to 2 x hold seconds) and its own phase, so switches
// are irregular and never come in sequence. Nothing switches in the first
// 20 s. When a screen switches it skips any display another screen is
// already showing (same kind), so the wall never shows two alike.
export const SWAP = 0.3;
export const HOLDS = [[0, "Never"], [150, "Rarely"], [60, "Now and then"], [25, "Often"]];
export const HOLD_DEFAULT = 60;
const hashN = (x) => { const v = Math.sin(x * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
export function setsOnScreen(nSets, n, i) {
  const out = [];
  for (let k = i; k < nSets; k += n) out.push(k);
  return out;
}
// lists[i]: the sets screen i takes turns with; kinds[set]: what it shows
// (null never clashes). -> per screen { set, since (s since it came on, or
// null before the first switch), k (0..1, raster height during a switch),
// count, turn (how many times this screen has switched) }
let memo = null;
export function turns(lists, kinds, t, hold = HOLD_DEFAULT) {
  t = Math.max(0, t);
  const n = lists.length, key = JSON.stringify(lists) + "|" + kinds.join(",") + "|" + hold;
  const P = lists.map((_, i) => (hold > 0 ? hold * (1 + hashN(i + 1)) : Infinity));
  const off = P.map((p, i) => (isFinite(p) ? Math.max(0, p - 20) * hashN(i + 7.3) : 0));
  const at = (i, c) => c * P[i] - off[i];
  const clash = (ptr, i, s) => kinds[s] != null && lists.some((L, j) => j !== i && ptr[j] != null && kinds[L[ptr[j]]] === kinds[s]);
  if (!memo || memo.key !== key || memo.t > t) {
    const ptr = lists.map(() => null);
    lists.forEach((L, i) => { if (L.length) { const d = L.findIndex((s) => !clash(ptr, i, s)); ptr[i] = d < 0 ? 0 : d; } });
    memo = { key, t: 0, ptr, last: lists.map(() => null), turn: lists.map(() => 0), next: lists.map(() => 1) };
  }
  const m = memo;
  for (;;) {
    let bi = -1, bt = Infinity;
    for (let i = 0; i < n; i++) if (lists[i].length > 1) { const T = at(i, m.next[i]); if (T < bt) { bt = T; bi = i; } }
    if (bi < 0 || bt > t) break;
    // the next display nobody else is showing; if there is none, hold on
    const L = lists[bi]; let p = -1;
    for (let d = 1; d < L.length; d++) { const q = (m.ptr[bi] + d) % L.length; if (!clash(m.ptr, bi, L[q])) { p = q; break; } }
    m.next[bi]++;
    if (p >= 0) { m.ptr[bi] = p; m.last[bi] = bt; m.turn[bi]++; }
  }
  m.t = t;
  return lists.map((L, i) => {
    if (!L.length) return { set: -1, since: null, k: 1, count: 0, turn: 0 };
    if (L.length < 2) return { set: L[0], since: null, k: 1, count: 1, turn: 0 };
    const since = m.last[i] == null ? null : t - m.last[i];
    const goes = L.some((s, q) => q !== m.ptr[i] && !clash(m.ptr, i, s));
    const k = Math.min(1, goes ? (at(i, m.next[i]) - t) / SWAP : 1, since == null ? 1 : since / SWAP);
    return { set: L[m.ptr[i]], since, k, count: L.length, turn: m.turn[i] };
  });
}
