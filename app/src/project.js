// The project model. Content (fields, images, each element's text and
// settings) is shared by both dialects; layout and hardware are not. Every
// element keeps one box per dialect in `lay` ({ mission: [x, y, w, h],
// cathode: [...] }); null means "not on this device". The active dialect's
// box is also mirrored in x, y, w, h, which is what the editor moves.

import { LAYOUTS } from "./layouts.js";
import { DEVICES, deviceScreens, flowScreens, ownerOf, remapBox, innerOf, layoutDef, snapOf } from "./devices.js";
import { nextId } from "./util.js";
import { DIALECTS } from "./dialects.js";

// default glass for new screens: a varied wall, like the film
const TONES = ["deep", "glass", "blue", "violet", "lilac", "jade", "vermilion", "periwinkle"];
export const DIALECT_IDS = ["mission", "cathode", "siren"];

// Siren's header plate names the wall, in the world of the show, not the
// template ("STANDBY", not "STARTING SOON"). The user can rename it.
const SIREN_HEADS = {
  boot: "System start", readout: "Status report", location: "Target acquisition", scan: "Analysis",
  message: "Communications", soon: "Standby", brb: "Maintenance", ending: "Shutdown sequence",
  console: "Flight operations", docking: "Approach control", weather: "Meteorology", iss: "Orbital tracking",
  launches: "Launch control", sky: "Astronomy", quakes: "Seismic watch", mclock: "Mission time",
  dsn: "Deep space network", orrery: "Solar system", spacewx: "Solar activity", passes: "Satellite watch",
  wall: "Central command", lowerthird: "Operations", idcheck: "Personnel records", asteroids: "Planetary defense", sun: "Solar observation",
};
export const sirenHead = (id) => SIREN_HEADS[id] || "Operations";
const clone = (o) => JSON.parse(JSON.stringify(o));

// A template's layout on one dialect's device. A dialect with no hand
// layout for a template borrows Mission's sets on its own first layout, so a
// new dialect works on day one (sets take turns or split to fit, as always).
// A device that declares `borrow` takes that dialect's design first when
// its layouts include the one used (Siren's panels follow Cathode's panes).
export function layoutFor(T, dialect) {
  const own = (LAYOUTS[T.id] || {})[dialect];
  if (own) return own;
  const b = DEVICES[dialect] && DEVICES[dialect].borrow, lent = b && (LAYOUTS[T.id] || {})[b];
  if (lent && DEVICES[dialect].layouts[lent.layout]) return lent;
  const m = (LAYOUTS[T.id] || {}).mission;
  if (!m || m.abs || !DEVICES[dialect]) return own;
  const D = DEVICES[dialect];
  return { layout: D.order[0], screens: m.screens, panes: m.screens.map((x) => x[1]) };
}

// A template's device for each dialect, as designed in layouts.js
export function templateDevices(T) {
  const L = LAYOUTS[T.id] || {};
  const m = L.mission || { layout: "1", screens: [["deep", null]] };
  const c = L.cathode || { layout: "full", panes: [null] };
  const s = layoutFor(T, "siren") || { layout: DEVICES.siren.order[0], panes: [null] };
  const titles = (x) => (x.panes || []).map((p) => (Array.isArray(p) && typeof p[0] === "string" ? p[0] : ""));
  return {
    mission: { layout: m.layout, console: !!m.console, screens: (m.screens || []).map(([tone]) => ({ tone, glow: 1, title: "" })), setTones: (m.screens || []).map(([tone]) => tone) },
    cathode: { layout: c.layout, phosphor: "green", screens: (c.panes || []).map((p) => ({ title: Array.isArray(p) && typeof p[0] === "string" ? p[0] : "" })), setTitles: (c.panes || []).map((p) => (Array.isArray(p) && typeof p[0] === "string" ? p[0] : "")) },
    siren: { layout: s.abs ? "overlay" : s.layout, scheme: "orange", head: sirenHead(T.id), sub: "Operations wall 01 · primary", screens: titles(s).map((title) => ({ title })), setTitles: titles(s) },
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
  const L = layoutFor(T, dialect);
  if (!L || L.abs) return null;
  const raw = DEVICES[dialect].panes ? L.panes.map((p) => (Array.isArray(p) && typeof p[0] === "string" ? p[1] : p)) : L.screens.map((s) => s[1]);
  const rows = quietRows(raw, T.elements, (DIALECTS[dialect].layout || {}).quiet);
  const setOf = new Map();
  const walk = (x, k) => { if (typeof x === "number") setOf.set(x, k); else if (Array.isArray(x)) x.forEach((y) => walk(y, k)); else if (x && x.col) walk(x.col, k); };
  rows.forEach((r, k) => walk(r, k));
  return { rows, setOf };
}

// On much smaller screens than a set was designed for (a full screen moved
// onto a wall of eight, say), a set is split into its pieces instead of being
// shrunk: each content row becomes a set of its own, with the text lines
// above it, and a row of several cards splits into its cards. The pieces
// then fill the screens and take turns like any other sets.
// -> { rows, setOf, origin (designed set of each new set) }
const TEXTY = new Set(["text"]);
function fitSets(T, dialect, sets, screens) {
  const L = layoutFor(T, dialect);
  if (!sets || !L || L.abs || !screens.length) return sets && { ...sets, origin: sets.rows.map((_, k) => k) };
  const isText = (c) => typeof c === "number" ? TEXTY.has(T.elements[c].type) : Array.isArray(c) ? c.every(isText) : c && c.col ? c.col.every((r) => (Array.isArray(r) ? r : [r]).every(isText)) : false;
  const cellsOf = (r) => (Array.isArray(r) ? r : [r]);
  const size = (c) => {
    if (typeof c === "number") return [T.elements[c].w, T.elements[c].h];
    if (Array.isArray(c)) { const z = c.map(size); return [Math.max(...z.map((q) => q[0])), Math.max(...z.map((q) => q[1]))]; }
    const z = c.col.map(rowSize); return [Math.max(...z.map((q) => q[0])), z.reduce((a, q) => a + q[1], 0) + 24 * (z.length - 1)];
  };
  const rowSize = (r) => { const z = cellsOf(r).map(size); return [z.reduce((a, q) => a + q[0], 0) + 24 * (z.length - 1), Math.max(...z.map((q) => q[1]))]; };
  const width = (c) => size(c)[0];
  // each set is judged against the screen it will land on (set j goes to
  // screen j % n), so a set designed for the big screen of a 1+2 stays whole
  const ins = screens.map((s) => innerOf(dialect, s));
  const rows = [], origin = [];
  // a set landing on a screen about as big as the one it was designed for is
  // never split: the template's own layout always opens as designed
  const dIns = deviceScreens(dialect, templateDevices(T)[dialect]).map((s) => innerOf(dialect, s));
  const roomy = (k, at) => { const d = dIns[k % dIns.length], r = ins[at % ins.length]; return !!d && r.w >= d.w * 0.9 && r.h >= d.h * 0.9; };
  // text lines fit their type to the width, so only their height counts
  // (flowRows keeps text at its height and shrinks the rest), so what must
  // hold is the scale left for the other rows
  const scaleOf = (set, at) => {
    const r = ins[at % ins.length], z = set.map(rowSize);
    const w = Math.max(1, ...z.map((q, i) => (isText(set[i]) ? 0 : q[0])));
    const th = z.reduce((a, q, i) => a + (isText(set[i]) ? q[1] : 0), 0), oh = z.reduce((a, q, i) => a + (isText(set[i]) ? 0 : q[1]), 0);
    const free = r.h - th - 24 * (z.length - 1);
    return Math.min(r.w / w, oh ? free / oh : free >= 0 ? 1 : 0);
  };
  const fits = (set, at = rows.length) => scaleOf(set, at) >= 0.65;
  sets.rows.forEach((set, k) => {
    // an empty set is a placeholder that keeps a designed screen from
    // switching; on any other number of screens it would be an empty screen
    if ((!set || !set.length) && screens.length !== dIns.length) return;
    if (!set || !set.length || roomy(k, rows.length) || fits(set)) { rows.push(set); origin.push(k); return; }
    // greedy: fill a piece while it still fits at half size or more; a
    // title line (text) that would end a piece moves to the next one, so
    // it stays with what it labels
    const emit = (x) => { rows.push(x); origin.push(k); };
    let cur = [];
    for (const row of set) {
      const cells = cellsOf(row);
      if (!fits([row]) && cells.length > 1) {
        if (cur.length) emit(cur); cur = [];
        cells.forEach((c) => emit([[c]]));
        continue;
      }
      if (!cur.length || fits([...cur, row])) { cur.push(row); continue; }
      let n = cur.length; while (n > 1 && isText(cur[n - 1])) n--;
      // a piece of only text stays whole (a title block), it doesn't hand
      // its lines on one by one
      if (cur.slice(0, n).every(isText)) n = cur.length;
      let carry = cur.slice(n), keep = cur.slice(0, n);
      // text that can't go with what follows stays with what came before
      if (carry.length && !fits([...carry, row], rows.length + 1) && fits([...keep, ...carry])) { keep = [...keep, ...carry]; carry = []; }
      emit(keep);
      cur = fits([...carry, row]) ? [...carry, row] : (carry.length && emit(carry), [row]);
    }
    // a last piece of only text joins the piece before when it fits
    const prev = rows.length && origin[origin.length - 1] === k ? rows[rows.length - 1] : null;
    if (cur.length && cur.every(isText) && prev && fits([...prev, ...cur], rows.length - 1)) rows[rows.length - 1] = [...prev, ...cur];
    else if (cur.length) emit(cur);
  });
  // On a layout the template wasn't designed for, a set that would leave
  // its screen nearly empty (a title line, a lone logo or gauge) joins a
  // neighbour instead: a heading goes on top of what follows it. A screen
  // freed this way gets an ambient display like any spare screen.
  const designed = ins.length === dIns.length && ins.every((r, i) => Math.abs(r.w - dIns[i].w) < 4 && Math.abs(r.h - dIns[i].h) < 4);
  let lightRows = null;
  if (!designed) {
    const light = (set, at) => {
      if (!set || !set.length) return false;
      if (set.every(isText)) return true;
      const r = ins[at % ins.length], z = set.map(rowSize);
      const w = Math.min(r.w, Math.max(...z.map((q) => q[0]))), h = Math.min(r.h, z.reduce((a, q) => a + q[1], 0) + 24 * (z.length - 1));
      return (w * h) / (r.w * r.h) < 0.12;
    };
    // how well a set sits where it lands: its scale, capped at 1
    const sc = (set, at) => (!set || !set.length ? 1 : Math.min(1, scaleOf(set, at)));
    // a merge holds if nothing ends up much smaller than it was (every set
    // after it moves up one screen)
    const ok = (cand, from, was) => cand.every((set, i) => i <= from || sc(set, i) >= Math.min(0.65, sc(was[i + 1], i + 1) * 0.85) - 1e-6);
    let merged = false;
    for (let j = 0; j < rows.length && rows.length > 1; j++) {
      if (!light(rows[j], j)) continue;
      const pv = rows[j - 1];
      // onto the top of a following set (the next one first) that keeps its
      // size, every set in between moving up one screen
      let done = false;
      for (let m = j + 1; m < rows.length && !done; m++) {
        if (!rows[m] || !rows[m].length) continue;
        const cand = [...rows.slice(0, j), ...rows.slice(j + 1)];
        cand[m - 1] = [...rows[j], ...rows[m]];
        if (sc(cand[m - 1], m - 1) < Math.min(0.65, sc(rows[m], m) * 0.75)) continue;
        if (!cand.every((set, i) => i < j || i === m - 1 || sc(set, i) >= Math.min(0.65, sc(rows[i + 1], i + 1) * 0.85) - 1e-6)) continue;
        const og = [...origin.slice(0, j), ...origin.slice(j + 1)];
        rows.splice(0, rows.length, ...cand); origin.splice(0, origin.length, ...og);
        merged = done = true;
      }
      if (done) { j--; continue; }
      if (pv && pv.length) {
        const cand = [...rows.slice(0, j - 1), [...pv, ...rows[j]], ...rows.slice(j + 1)];
        if (sc(cand[j - 1], j - 1) >= Math.min(0.65, sc(pv, j - 1) * 0.75) && ok(cand, j - 1, rows)) { rows.splice(0, rows.length, ...cand); origin.splice(j - 1, 2, origin[j - 1]); merged = true; j -= 2; }
      }
    }
    // placeholders kept a designed screen still; with sets merged they would
    // only leave a screen blank, so the screen gets ambient displays instead
    if (merged) for (let j = rows.length - 1; j >= 0; j--) if (!rows[j] || !rows[j].length) { rows.splice(j, 1); origin.splice(j, 1); }
    lightRows = rows.map((r, j) => light(r, j));
  }
  const setOf = new Map();
  const walk = (x, j) => { if (typeof x === "number") setOf.set(x, j); else if (Array.isArray(x)) x.forEach((y) => walk(y, j)); else if (x && x.col) walk(x.col, j); };
  rows.forEach((r, j) => walk(r, j));
  return { rows, setOf, origin, light: lightRows };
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
  const L = layoutFor(T, dialect);
  const out = new Map();
  if (!L) return out;
  if (L.abs) { for (const i of L.abs) { const e = T.elements[i]; out.set(i, { x: e.x, y: e.y, w: e.w, h: e.h }); } return out; }
  const scr = deviceScreens(dialect, dev);
  return setBoxes(T, dialect, scr, fitSets(T, dialect, templateSets(T, dialect), scr));
}

// Spare screens (more screens than the template has sets) get a quiet
// ambient display each, so a wall is never half empty.
const SPARES = [
  ["numtable", { rows: 18 }], ["polar", { label: "AE-35", lobes: 3 }], ["titlecard", { word: "COM NAV AUX EXT", code: "" }],
  ["orbit", { label: "TRAJ 7", craft: 3 }], ["wireframe", { shape: "globe" }], ["bars", { rows: 9, label: "" }],
  ["rings", { label: "SEQ 4", speed: 1 }], ["titlecard", { word: "PWR OXY CRY HIB", code: "" }],
  ["contour", { label: "SITE 12", levels: 7 }], ["notation", { lines: 14, every: 4 }], ["terrain", { site: "TRAJ 04", speed: 0.4 }],
];
const SQUARE = new Set(["radar", "wireframe", "polar", "orbit", "rings"]);
function spareFor(dialect, screen, k, rect) {
  const list = (DEVICES[dialect] && DEVICES[dialect].spares) || SPARES;
  const [type, props] = list[k % list.length];
  const r = rect || innerOf(dialect, screen), sq = SQUARE.has(type);
  const n = snapOf(dialect), q = n ? (v) => Math.round(v / n) * n : (v) => Math.round(v);
  const side = Math.min(r.w, r.h);
  const b = sq ? { x: r.x + (r.w - side) / 2, y: r.y + (r.h - side) / 2, w: side, h: side } : { x: r.x, y: r.y, w: r.w, h: r.h };
  const lay = Object.fromEntries(DIALECT_IDS.map((d) => [d, null]));
  lay[dialect] = [q(b.x), q(b.y), q(b.w), q(b.h)];
  return { type, at: 0.3 + (k % 4) * 0.15, color: sq || type === "contour" || type === "waveform" ? "vector" : "signal", props: clone(props), id: nextId(type.slice(0, 3)), spare: dialect, sets: { [dialect]: k }, lay, x: lay[dialect][0], y: lay[dialect][1], w: lay[dialect][2], h: lay[dialect][3] };
}

// A fresh project from a template: elements with a box per dialect
export function fromTemplate(T, dialect) {
  const devices = templateDevices(T);
  const boxes = Object.fromEntries(DIALECT_IDS.map((d) => [d, templateBoxes(T, d, devices[d])]));
  const tsets = Object.fromEntries(DIALECT_IDS.map((d) => [d, fitSets(T, d, templateSets(T, d), deviceScreens(d, devices[d]))]));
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
  // the same pass the studio makes on any layout change: alternates and pace
  relayout(p, dialect, {}, T);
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
  // screens beyond this layout's count are kept (unused), so going to fewer
  // screens and back restores their glass and titles
  next.screens = Array.from({ length: Math.max(n, dev.screens.length) }, (_, i) => dev.screens[i] || { tone: TONES[i % TONES.length], glow: 1, title: "" });
  const after = deviceScreens(dialect, next);
  // Template elements are re-flowed from the template's own design, set by
  // set, so switching layouts never compounds and never squeezes two
  // screens' worth into one: extra sets take turns on the screens.
  const sets = T ? fitSets(T, dialect, templateSets(T, dialect), after) : null;
  if (sets) {
    // a split set keeps its designed glass (Mission) or pane title (Cathode)
    const base = templateDevices(T)[dialect];
    // the first piece of a split set keeps its glass; the others vary, so a
    // wall isn't one colour
    if (base.setTones) { const seen = {}; next.setTones = sets.origin.map((k, j) => { const n = seen[k] = (seen[k] ?? -1) + 1; const b = base.setTones[k]; return n === 0 ? b : TONES.filter((t) => t !== b)[(k * 3 + n * 2) % (TONES.length - 1)]; }); }
    if (base.setTitles) next.setTitles = sets.origin.map((k) => base.setTitles[k]);
  }
  const designed = sets ? setBoxes(T, dialect, after, sets) : null;
  for (let i = p.elements.length - 1; i >= 0; i--) if (p.elements[i].spare === dialect) p.elements.splice(i, 1);
  // Every screen can take turns. Spare screens get two ambient displays; a
  // screen with only one of the template's displays gets an ambient one to
  // alternate with. Set k shows on screen k % n (setsOnScreen), so extra
  // sets are numbered from the next multiple of n.
  if (sets) {
    const N = after.length, S = sets.rows.length;
    for (let k = S; k < N; k++) p.elements.push(spareFor(dialect, after[k], k), spareFor(dialect, after[k], k + N));
    const count = Array(N).fill(0);
    sets.rows.forEach((r, k) => { if (r && r.length) count[k % N]++; });
    const base = N * Math.ceil(Math.max(S, N) / N) + N;
    for (let i = 0; i < N; i++) if (count[i] === 1) {
      // a set that still leaves its screen nearly empty (a heading the
      // layout couldn't put with anything) moves to the top, and an ambient
      // display fills the rest of the screen with it
      const k = sets.rows.findIndex((r, j) => r && r.length && j % N === i);
      if (sets.light && sets.light[k] && designed) {
        const ids = [...sets.setOf].filter(([ix, j]) => j === k && designed.has(ix)).map(([ix]) => ix);
        const inn = innerOf(dialect, after[i]);
        const top = Math.min(...ids.map((ix) => designed.get(ix).y)), bot = Math.max(...ids.map((ix) => designed.get(ix).y + designed.get(ix).h));
        const y0 = bot - top + inn.y + 32, hh = inn.y + inn.h - y0;
        if (ids.length && hh >= 160) {
          for (const ix of ids) { const b = designed.get(ix); designed.set(ix, { ...b, y: b.y - top + inn.y }); }
          const n = snapOf(dialect) || 1, q = (v) => Math.floor(v / n) * n;
          const sp = spareFor(dialect, after[i], base + i, { x: inn.x, y: Math.ceil(y0 / n) * n, w: inn.w, h: q(hh) });
          sp.sets = { [dialect]: k };
          p.elements.push(sp);
          continue;
        }
      }
      p.elements.push(spareFor(dialect, after[i], base + i));
    }
    // the default pace: where the template's own displays already take
    // turns, now and then; where they fit, never, so the template stays as
    // designed until you pick a pace (a pace you picked is kept)
    if (!dev.holdPicked) next.hold = count.some((c) => c > 1) || S < N ? 60 : 0;
  }
  let moved = 0;
  for (const e of p.elements) {
    if (e.off || e.spare) continue;
    if (designed && e.tplIndex != null && designed.has(e.tplIndex)) {
      const b = designed.get(e.tplIndex);
      (e.sets ||= {})[dialect] = sets.setOf.get(e.tplIndex);
      // placed by hand: keep its place, moved into the screen its set is on
      if (e.placed && e.placed[dialect]) {
        const src = ownerOf(before, e) || before[0], dst = ownerOf(after, b) || after[0];
        const nb = remapBox(e, src, dst, dialect);
        Object.assign(e, { x: nb.x, y: nb.y, w: nb.w, h: nb.h });
        e.lay[dialect] = [e.x, e.y, e.w, e.h];
        continue;
      }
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
  const n = snapOf(dialect) || 8, q = (v) => Math.round(v / n) * n;
  const ww = q(w * k), hh = q(h * k);
  return { x: q(r.x + (r.w - ww) / 2), y: q(r.y + (r.h - hh) / 2), w: ww, h: hh };
}

// A blank project on a device layout
export function blankDevices(dialect, layout, con) {
  const d = templateDevices({ id: "blank" });
  const n = DEVICES[dialect].layouts[layout].rects.length;
  d[dialect] = dialect === "cathode" ? { layout, phosphor: "green", screens: Array.from({ length: n }, () => ({ title: "" })) }
    : dialect === "siren" ? { layout, scheme: "orange", head: sirenHead(""), sub: "Operations wall 01 · primary", screens: Array.from({ length: n }, () => ({ title: "" })) }
    : { layout, console: !!con, screens: Array.from({ length: n }, (_, i) => ({ tone: TONES[i % TONES.length], glow: 1, title: "" })) };
  return d;
}
