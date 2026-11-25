// Displays in the manner of late-60s film computer screens: thin white
// linework on flat glass, notation and figures. All original drawings.
//   polar     a polar plot with a degree ring and a measured trace
//   orbit     an orbit chart: thin ellipses, lettered craft, × marks
//   bars      a ladder of labelled bars that drift
//   rings     a rotating dial of segmented rings
//   notation  lines of computer notation, a new line now and then
//   contour   a contour plot that slowly shifts
// Line work is batched into one Path2D per style (one stroke each).

import { def, say, fit, stepT, LIBRARY_ORDER } from "./modules.js";
import { clamp, hexA, lerp, hash1 } from "./util.js";

const TAU = Math.PI * 2;
const LET = "ABCDEFGHJKLMNPRSTUVWXZ";
// a line of notation from a seed: REG(9907);(36)  COS4; TAN3  LIN: 86-QW
export function notation(n) {
  const r = (i) => hash1(n * 1.37 + i * 7.91);
  const L = (i) => LET[Math.floor(r(i) * LET.length)];
  const N = (i, d) => String(Math.floor(r(i) * 10 ** d)).padStart(d, "0");
  const word = ["REG", "TRIG", "COS", "TAN", "LIN", "SEQ", "VEC", "MRN", "RTE", "NAV", "CMP", "AUX"][Math.floor(r(0) * 12)];
  switch (Math.floor(r(1) * 6)) {
    case 0: return `${word}(${N(2, 4)});(${N(3, 2)})`;
    case 1: return `${word}${N(4, 1)}; ${L(5)}${L(6)}${N(7, 1)}; (${N(8, 3)}${L(9)})(${L(10)}${N(11, 3)})`;
    case 2: return `${word}: ${N(12, 2)}-${L(13)}${L(14)}`;
    case 3: return `${L(15)}${L(16)}${L(17)} ${N(18, 3)}.${N(19, 2)}  ${word}`;
    case 4: return `(${N(20, 2)}) ${word}/${L(21)}${N(22, 2)} = ${N(23, 1)}.${N(24, 3)}`;
    default: return `${word} ${L(25)}${N(26, 2)} ${L(27)}${N(28, 2)} ${L(29)}${N(30, 2)}`;
  }
}
const hair = (c) => c.D.line.hair;
const small = (c, k = 1) => Math.max(10, Math.min(c.w, c.h) * 0.034 * k);

// -------------------------------------------------------------- polar plot
def("polar", {
  label: "Polar plot", group: "Data", w: 600, h: 600, color: "vector",
  props: { label: "AE-35", lobes: 3 },
  fields: [
    { key: "label", label: "Label" },
    { key: "lobes", label: "Lobes", kind: "number", min: 1, max: 8, step: 1 },
  ],
  draw(c) {
    const { g, w, h, P, el, lt, seed } = c, p = el.props;
    const t = stepT(c, lt);
    const fs = small(c), r = Math.min(w, h) / 2 - fs * 2.6, cx = w / 2, cy = h / 2;
    const k = clamp(t / 1.2), lob = clamp(Math.round(+p.lobes || 3), 1, 8);
    // rings and spokes
    const faint = new Path2D();
    for (let i = 1; i <= 3; i++) { faint.moveTo(cx + r * i / 4, cy); faint.arc(cx, cy, r * i / 4, 0, TAU * k); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; faint.moveTo(cx, cy); faint.lineTo(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k); }
    g.strokeStyle = hexA(c.col, 0.32); g.lineWidth = hair(c); g.stroke(faint);
    const ring = new Path2D();
    ring.moveTo(cx + r, cy); ring.arc(cx, cy, r, 0, TAU * k);
    for (let i = 0; i < 72 * k; i++) {
      const a = (i / 72) * TAU - Math.PI / 2, l = i % 6 ? fs * 0.4 : fs * 0.8;
      ring.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ring.lineTo(cx + Math.cos(a) * (r + l), cy + Math.sin(a) * (r + l));
    }
    g.strokeStyle = c.col; g.lineWidth = hair(c); g.stroke(ring);
    // degree labels every 30
    if (t > 0.6) for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU - Math.PI / 2;
      say(c, String(i * 30).padStart(3, "0"), cx + Math.cos(a) * (r + fs * 1.7), cy + Math.sin(a) * (r + fs * 1.7) + fs * 0.35, { size: fs, color: P.dim, align: "center" });
    }
    // the measured trace
    if (t > 0.9) {
      const ph = seed * 0.01, tr = new Path2D();
      const n = 180, shown = Math.floor(clamp((t - 0.9) / 1.2) * n);
      for (let i = 0; i <= shown; i++) {
        const a = (i / n) * TAU;
        const rr = r * (0.52 + 0.26 * Math.sin(lob * a + ph) + 0.07 * Math.sin(7 * a + lt * 0.25 + ph));
        const x = cx + Math.cos(a - Math.PI / 2) * rr, y = cy + Math.sin(a - Math.PI / 2) * rr;
        i ? tr.lineTo(x, y) : tr.moveTo(x, y);
      }
      g.strokeStyle = c.col; g.lineWidth = c.D.line.stroke; g.stroke(tr);
      // a slow sweep with its bearing
      const a = (lt * 0.09 + ph) % TAU;
      g.strokeStyle = hexA(P.mark || c.col, 0.9); g.lineWidth = hair(c);
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a - Math.PI / 2) * r, cy + Math.sin(a - Math.PI / 2) * r); g.stroke();
      say(c, `${String(Math.floor((a / TAU) * 360)).padStart(3, "0")}°`, w - fs * 0.5, h - fs * 0.6, { size: fs, color: c.col, align: "right" });
    }
    const lab = String(c.txt(p.label) || "").toUpperCase();
    if (lab) say(c, lab, fs * 0.5, h - fs * 0.6, { size: fs, color: P.dim });
  },
});

// ------------------------------------------------------------- orbit chart
def("orbit", {
  label: "Orbit chart", group: "Data", w: 600, h: 600, color: "vector",
  props: { label: "TRAJ 7", craft: 3 },
  fields: [
    { key: "label", label: "Label" },
    { key: "craft", label: "Craft", kind: "number", min: 1, max: 5, step: 1 },
  ],
  draw(c) {
    const { g, w, h, P, el, lt, seed } = c, p = el.props;
    const t = stepT(c, lt);
    const fs = small(c), cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.42;
    const k = clamp(t / 1.4);
    const orbits = [[0.38, 0.3, 0.3], [0.68, 0.5, -0.5], [0.96, 0.62, 0.15]];
    const lines = new Path2D(), pos = [];
    orbits.forEach(([a, b, rot], i) => {
      const A = R * a, B = R * b * 1.0, cs = Math.cos(rot), sn = Math.sin(rot);
      const pt = (u) => { const x = Math.cos(u) * A, y = Math.sin(u) * B; return [cx + x * cs - y * sn, cy + x * sn + y * cs]; };
      for (let j = 0; j <= 96 * k; j++) { const [x, y] = pt((j / 96) * TAU); j ? lines.lineTo(x, y) : lines.moveTo(x, y); }
      pos.push(pt);
    });
    g.strokeStyle = c.col; g.lineWidth = hair(c); g.stroke(lines);
    // the body at the focus
    g.beginPath(); g.arc(cx, cy, Math.max(3, R * 0.06), 0, TAU); g.stroke();
    if (t < 1) return;
    // × marks: burns and fixes on the orbits
    const xs = new Path2D(), s = fs * 0.5;
    for (let i = 0; i < 4; i++) {
      const [x, y] = pos[i % 3](hash1(seed + i * 3.7) * TAU);
      xs.moveTo(x - s, y - s); xs.lineTo(x + s, y + s); xs.moveTo(x + s, y - s); xs.lineTo(x - s, y + s);
    }
    g.strokeStyle = hexA(P.mark || c.col, 0.95); g.lineWidth = hair(c); g.stroke(xs);
    // lettered craft, each at its own pace
    const n = clamp(Math.round(+p.craft || 3), 1, 5);
    for (let i = 0; i < n; i++) {
      const o = i % 3, sp = 0.05 + 0.04 * (2 - o) + hash1(seed + i) * 0.02;
      const [x, y] = pos[o](lt * sp + hash1(seed * 0.3 + i * 5.1) * TAU);
      g.fillStyle = c.col; g.fillRect(x - 3, y - 3, 6, 6);
      say(c, LET[i], x + fs * 0.5, y - fs * 0.4, { size: fs, color: c.col });
    }
    const lab = String(c.txt(p.label) || "").toUpperCase();
    if (lab) say(c, lab, fs * 0.5, fs * 1.3, { size: fs, color: P.dim });
    say(c, notation(seed + Math.floor(lt / 9)), fs * 0.5, h - fs * 0.6, { size: fs * 0.9, color: P.dim });
  },
});

// -------------------------------------------------------------- bar ladder
def("bars", {
  label: "Bar ladder", group: "Data", w: 600, h: 600, color: "signal",
  props: { rows: 9, label: "" },
  fields: [
    { key: "rows", label: "Bars", kind: "number", min: 3, max: 16, step: 1 },
    { key: "label", label: "Label", tip: "A line above the bars; blank for none" },
  ],
  draw(c) {
    const { g, w, h, P, el, lt, seed } = c, p = el.props;
    const t = stepT(c, lt);
    const n = clamp(Math.round(+p.rows || 9), 3, 16), lab = String(c.txt(p.label) || "").toUpperCase();
    const top = lab ? h * 0.12 : 0, rh = (h - top) / n, fs = Math.max(10, Math.min(rh * 0.42, w * 0.045));
    if (lab) say(c, lab, 0, fs * 1.2, { size: fs, color: P.dim });
    const x0 = w * 0.24, x1 = w * 0.84, frame = new Path2D();
    for (let i = 0; i < n; i++) {
      const y = top + i * rh + rh * 0.25, bh = rh * 0.42;
      const shown = clamp((t - 0.2 - i * 0.08) / 0.5);
      if (shown <= 0) continue;
      const v = clamp(0.25 + 0.55 * hash1(seed + i * 3.1) + 0.15 * Math.sin(lt * (0.07 + hash1(i + seed) * 0.08) + i));
      frame.rect(Math.round(x0) + 0.5, Math.round(y) + 0.5, Math.round(x1 - x0), Math.round(bh));
      g.fillStyle = hexA(c.col, 0.85); g.fillRect(x0, y, (x1 - x0) * v * shown, bh);
      say(c, `${LET[Math.floor(hash1(seed + i) * LET.length)]}${LET[Math.floor(hash1(seed + i * 2.3) * LET.length)]} ${i + 1}`, 0, y + bh * 0.85, { size: fs, color: c.col });
      say(c, (v * 100).toFixed(0).padStart(2, "0"), w, y + bh * 0.85, { size: fs, color: c.col, align: "right" });
    }
    g.strokeStyle = hexA(c.col, 0.6); g.lineWidth = hair(c); g.stroke(frame);
  },
});

// ----------------------------------------------------------- rotating dial
def("rings", {
  label: "Rotating dial", group: "Data", w: 600, h: 600, color: "vector",
  props: { label: "SEQ 4", speed: 1 },
  fields: [
    { key: "label", label: "Label" },
    { key: "speed", label: "Speed", kind: "number", min: 0, max: 4, step: 0.1 },
  ],
  draw(c) {
    const { g, w, h, P, el, lt, seed } = c, p = el.props;
    const t = stepT(c, lt);
    const fs = small(c), cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.44, sp = +p.speed || 0;
    const k = clamp(t / 1.2);
    const solid = new Path2D(), faint = new Path2D();
    for (let i = 0; i < 5; i++) {
      const r = R * (0.3 + i * 0.17), segs = 4 + ((seed + i * 3) % 5) * 2, dir = i % 2 ? -1 : 1;
      const rot = dir * lt * sp * (0.05 + i * 0.02) + hash1(seed + i) * TAU;
      for (let j = 0; j < segs; j++) {
        const a0 = rot + (j / segs) * TAU, a1 = a0 + (TAU / segs) * (0.55 + 0.3 * hash1(seed + i * 7 + j)) * k;
        const P2 = j % 3 === 0 ? faint : solid;
        P2.moveTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r); P2.arc(cx, cy, r, a0, a1);
      }
      // ticks on the outer ring
      if (i === 4) for (let j = 0; j < 60; j++) { const a = rot + (j / 60) * TAU; faint.moveTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6)); faint.lineTo(cx + Math.cos(a) * (r + (j % 5 ? 10 : 16)), cy + Math.sin(a) * (r + (j % 5 ? 10 : 16))); }
    }
    g.strokeStyle = c.col; g.lineWidth = c.D.line.stroke; g.stroke(solid);
    g.strokeStyle = hexA(c.col, 0.4); g.lineWidth = hair(c); g.stroke(faint);
    g.beginPath(); g.moveTo(cx - R * 0.12, cy); g.lineTo(cx + R * 0.12, cy); g.moveTo(cx, cy - R * 0.12); g.lineTo(cx, cy + R * 0.12);
    g.strokeStyle = c.col; g.lineWidth = hair(c); g.stroke();
    const lab = String(c.txt(p.label) || "").toUpperCase();
    if (lab && t > 0.8) say(c, lab, fs * 0.5, h - fs * 0.6, { size: fs, color: P.dim });
  },
});

// --------------------------------------------------------------- notation
def("notation", {
  label: "Notation", group: "Text", w: 600, h: 600, color: "signal",
  props: { lines: 12, every: 4 },
  fields: [
    { key: "lines", label: "Lines", kind: "number", min: 3, max: 30, step: 1 },
    { key: "every", label: "New line every", kind: "number", min: 1, max: 30, step: 1, unit: "s" },
  ],
  draw(c) {
    const { w, h, el, lt, seed } = c, p = el.props;
    const t = stepT(c, lt);
    const n = clamp(Math.round(+p.lines || 12), 3, 30), every = Math.max(1, +p.every || 4);
    const rh = h / n, fs = Math.min(rh * 0.6, w * 0.05);
    const head = Math.max(0, Math.floor((lt - 2) / every)), frac = clamp(((lt - 2) % every) / 0.8);
    const shown = Math.floor(clamp(t / 1.5) * n);
    for (let i = 0; i < Math.min(n, shown); i++) {
      const id = head + i, last = i === n - 1 && head > 0;
      let s = notation(seed * 0.01 + id);
      if (last) s = s.slice(0, Math.ceil(s.length * frac));
      say(c, s, 0, rh * (i + 0.75), { size: fs, color: c.col, alpha: i < n - 4 ? 0.75 : 1 });
    }
  },
});

// ------------------------------------------------------------ contour plot
def("contour", {
  label: "Contour plot", group: "Data", w: 600, h: 600, color: "vector",
  props: { label: "SITE 12", levels: 7 },
  fields: [
    { key: "label", label: "Label" },
    { key: "levels", label: "Levels", kind: "number", min: 3, max: 12, step: 1 },
  ],
  draw(c) {
    const { g, w, h, P, el, lt, seed } = c, p = el.props;
    const t = stepT(c, lt);
    const fs = small(c), n = clamp(Math.round(+p.levels || 7), 3, 12);
    const cx = w * (0.45 + 0.1 * hash1(seed)), cy = h * (0.5 + 0.08 * hash1(seed + 1)), R = Math.min(w, h) * 0.46;
    const lines = new Path2D(), k = clamp(t / 1.5);
    for (let i = 1; i <= Math.ceil(n * k); i++) {
      const r = (R * i) / n, m = 64;
      for (let j = 0; j <= m; j++) {
        const a = (j / m) * TAU;
        const wob = 1 + 0.18 * Math.sin(3 * a + seed + i * 0.6 + lt * 0.03) + 0.08 * Math.sin(5 * a - i + lt * 0.05);
        const x = cx + Math.cos(a) * r * wob * 1.1, y = cy + Math.sin(a) * r * wob * 0.8;
        j ? lines.lineTo(x, y) : lines.moveTo(x, y);
      }
    }
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    g.strokeStyle = c.col; g.lineWidth = hair(c); g.stroke(lines); g.restore();
    if (t > 1) {
      const s = fs * 0.6, x = cx + R * 0.18, y = cy - R * 0.1;
      g.strokeStyle = P.mark || c.col; g.beginPath(); g.moveTo(x - s, y - s); g.lineTo(x + s, y + s); g.moveTo(x + s, y - s); g.lineTo(x - s, y + s); g.stroke();
      say(c, `${(800 + hash1(seed) * 900).toFixed(0)} M`, x + s * 1.6, y + fs * 0.35, { size: fs, color: c.col });
    }
    const lab = String(c.txt(p.label) || "").toUpperCase();
    if (lab) say(c, lab, fs * 0.5, h - fs * 0.6, { size: fs, color: P.dim });
  },
});

LIBRARY_ORDER.push("polar", "orbit", "bars", "rings", "notation", "contour");
