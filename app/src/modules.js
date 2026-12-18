// HUD Studio modules. Each module draws one element into a 2D context, in
// the element's own box (0,0)-(w,h), reading every style value from the
// active dialect. Modules never hard-code color, face, weight or motion.
//
// c = { g, D, P, el, w, h, lt, t, wall, a, col, txt(), data, images, seed }

import { visionFor } from "./vision.js";
import { clamp, lerp, easeOut, easeInOut, hash1, vnoise, vnoise2, hexA, hexMix, rrect, cover, fmtNum, hms, line } from "./util.js";

export const MODULES = {};
const def = (type, spec) => (MODULES[type] = { type, ...spec });

// ---------------------------------------------------------------- type --

export function setFont(c, role, size) {
  const { g, D } = c;
  const scale = role === "display" ? D.type.displayScale : D.type.dataScale;
  // c.ts: text scale from the layout grammar (Cathode refits boxes, so
  // type shrinks with them and never spills out of its box)
  const px = size * scale * (c.ts || 1);
  const tr = (role === "display" ? D.type.displayTrack : D.type.dataTrack) * px;
  // glyphs the face lacks (Greek, symbols) fall back to the dialect's choice
  g.font = `${(D.type.weights && D.type.weights[role]) || 400} ${px}px "${D.fonts[role]}"${D.fonts.fallback ? ", " + D.fonts.fallback : ""}`;
  g.letterSpacing = `${tr}px`;
  return { px, tr };
}

// Draw text; returns its width (trailing tracking removed).
export function say(c, s, x, y, o = {}) {
  const { g } = c;
  const role = o.role || "data";
  let { tr } = setFont(c, role, o.size || 16);
  s = glyphs(c, s, role);
  if (c.room && s) ({ tr } = roomFor(c, s, x, role, o, tr));
  g.textAlign = o.align || "left";
  g.textBaseline = o.baseline || "alphabetic";
  g.fillStyle = o.color || c.col;
  const dx = o.align === "right" ? tr : o.align === "center" ? tr / 2 : 0;
  const a = g.globalAlpha;
  if (o.alpha != null) g.globalAlpha = a * o.alpha;
  g.fillText(s, x + dx, y);
  g.globalAlpha = a;
  return g.measureText(s).width - tr;
}
// Shrink text that would run past its screen's edge. Only for plain
// (unrotated) drawing; the element's base transform maps local units.
function roomFor(c, s, x, role, o, tr) {
  const { g, room } = c, m = g.getTransform(), b = room.base;
  if (m.b || m.c || !b.a) return { tr };
  const wd = g.measureText(s).width - tr;
  if (wd <= 0) return { tr };
  const ax = (m.a * x + m.e - b.e) / b.a, sw = wd * m.a / b.a;
  const L = o.align === "right" ? ax - sw : o.align === "center" ? ax - sw / 2 : ax, R = L + sw;
  if (L >= room.lo - 1 && R <= room.hi + 1) return { tr };
  if (ax < room.lo - 2 || ax > room.hi + 2) return { tr }; // drawn off its screen on purpose
  const side = o.align === "right" ? ax - room.lo : o.align === "center" ? 2 * Math.min(ax - room.lo, room.hi - ax) : room.hi - ax;
  const k = Math.max(0.45, Math.min(1, side / sw));
  return setFont(c, role, (o.size || 16) * k);
}
// The film's data type prints "1" as "I"
function glyphs(c, s, role) {
  return role !== "display" && c.D.type.oneAsI && typeof s === "string" ? s.replace(/1/g, "I") : s;
}
export function measure(c, s, role, size) {
  const { tr } = setFont(c, role, size);
  return c.g.measureText(glyphs(c, s, role || "data")).width - tr;
}
// Shrink a size so the string fits a width.
export function fit(c, s, role, size, maxW) {
  const w = measure(c, s, role, size);
  return w > maxW && w > 0 ? size * maxW / w : size;
}
// Largest size whose rendered px stays within maxPx.
export function fitPx(c, role, size, maxPx) {
  const scale = (role === "display" ? c.D.type.displayScale : c.D.type.dataScale) * (c.ts || 1);
  return Math.min(size, Math.max(4, maxPx) / scale);
}
// Cut a string to a width with an ellipsis.
export function clip(c, s, role, size, maxW) {
  if (measure(c, s, role, size) <= maxW) return s;
  let lo = 0, hi = s.length;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (measure(c, s.slice(0, m) + "…", role, size) <= maxW) lo = m; else hi = m - 1; }
  return s.slice(0, lo).trimEnd() + "…";
}
// Word-wrap lines to a width (measured in the given face and size).
export function wrapLines(c, lines, role, size, maxW) {
  const out = [];
  for (const ln of lines) {
    const words = ln.split(" ");
    let cur = "";
    for (const wd of words) {
      const next = cur ? cur + " " + wd : wd;
      if (cur && measure(c, next, role, size) > maxW) { out.push(cur); cur = wd; } else cur = next;
    }
    out.push(cur);
  }
  return out;
}

// Fixed-advance digits so ticking numbers never jitter.
export function sayNum(c, s, x, y, o = {}) {
  const { g } = c;
  const role = o.role || "display";
  const { tr } = setFont(c, role, o.size || 40);
  g.letterSpacing = "0px";
  const adv = g.measureText("0").width + tr * 0.6;
  const narrow = (ch) => ch === ":" || ch === "." || ch === "," || ch === "°" || ch === " ";
  let w = 0;
  for (const ch of s) w += narrow(ch) ? adv * 0.5 : adv;
  let x0 = o.align === "right" ? x - w : o.align === "center" ? x - w / 2 : x;
  g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = o.color || c.col;
  const px = parseFloat(g.font.split("px")[0].split(" ").pop());
  for (const ch of s) {
    const a = narrow(ch) ? adv * 0.5 : adv;
    if (ch === "°") {
      // drawn, not typed: display faces often lack a proper degree sign
      g.save(); g.strokeStyle = g.fillStyle; g.lineWidth = Math.max(1.5, px * 0.05);
      g.beginPath(); g.arc(x0 + a * 0.45, y - px * 0.62, px * 0.09, 0, Math.PI * 2); g.stroke(); g.restore();
    } else g.fillText(ch, x0 + a / 2, y);
    x0 += a;
  }
  return w;
}

const stepT = (c, t) => (c.D.motion.step ? Math.floor(t / c.D.motion.step) * c.D.motion.step : t);
const typed = (c, s, t, cps) => s.slice(0, Math.max(0, Math.floor(stepT(c, t) * (cps || c.D.motion.cps))));

function cursor(c, x, y, size) {
  if (c.D.shape.cursor !== "block") return;
  if (Math.floor(c.lt * 1.9) % 2) return;
  const { px } = setFont(c, "data", size);
  c.g.fillStyle = c.col;
  c.g.fillRect(x + 4, y - px * 0.62, px * 0.42, px * 0.72);
}

// ------------------------------------------------------------ surfaces --

// The glass of one screen. Mission: a rounded CRT face with a center glow.
// Cathode: the black tube with a ruled box.
// The console bezel: a machined housing, wider at the top, with a lit top
// edge and a recessed black panel. Cathode has no bezel, just a ruled box.
function bezel(c, x, y, w, h) {
  const { g, P, D } = c;
  const inset = w * 0.035, r = Math.min(w, h) * 0.07;
  const path = () => {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w - inset * 0.15, y + r);
    g.lineTo(x + w - inset, y + h - r);
    g.quadraticCurveTo(x + w - inset * 1.05, y + h, x + w - inset - r, y + h);
    g.lineTo(x + inset + r, y + h);
    g.quadraticCurveTo(x + inset * 1.05, y + h, x + inset, y + h - r);
    g.lineTo(x + inset * 0.15, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  };
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, P.bezelHi); gr.addColorStop(0.5, P.bezelLo); gr.addColorStop(1, P.bezelHi);
  path(); g.fillStyle = gr; g.fill();
  g.strokeStyle = hexA(P.bezelEdge, 0.5); g.lineWidth = 3; g.stroke();
  // specular top edge
  const hl = g.createLinearGradient(x, 0, x + w, 0);
  hl.addColorStop(0, hexA(P.bezelEdge, 0)); hl.addColorStop(0.5, hexA(P.bezelEdge, 0.9)); hl.addColorStop(1, hexA(P.bezelEdge, 0));
  g.strokeStyle = hl; g.lineWidth = 2;
  g.beginPath(); g.moveTo(x + r, y + 2); g.lineTo(x + w - r, y + 2); g.stroke();
  // recessed panel
  const pi = 34;
  g.fillStyle = P.bg;
  rrect(g, x + inset + pi, y + pi, w - 2 * (inset + pi), h - 2 * pi - 8, 10); g.fill();
  g.strokeStyle = hexA(P.dim, 0.22); g.lineWidth = D.line.hair; g.stroke();
}

// One corner radius for every screen in a dialect (Mission: 30 px at 1080p).
// s: the layout scale (the console frame shrinks screens a little).
export function cornerOf(D, w, h, s = 1) {
  const r = (D.shape.radiusPx || 0) * Math.max(0.6, Math.min(1, s));
  return Math.min(r, Math.min(w, h) / 2);
}

// A screen's glass face drawn straight from a screen region (output px).
export function glassFace(g, D, P, sc) {
  glass({ g, D, P, ts: 1, rr: sc.r }, sc.x, sc.y, sc.w, sc.h, sc.tone || "deep");
}

// Ink is always lighter than the glass. A light glass (rose, jade...) is
// deepened, keeping its hue, until the ink reads on its brightest spot at
// 4.5:1 or better, so every glass colour stays readable.
const faceCache = new Map();
const relLum = (hex) => {
  const n = parseInt(hex.slice(1, 7), 16), f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * f(n >> 16) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
};
const scaleHex = (hex, k) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("");
export function readableFace(face, ink, dim) {
  if (!ink || ink[0] !== "#" || face[0][0] !== "#") return face;
  const key = face.join() + ink + dim;
  if (faceCache.has(key)) return faceCache.get(key);
  // glass that already reads (teal, dark, blue...) is left exactly as designed
  if (relLum(face[0]) <= (relLum(ink) + 0.05) / 4.5 - 0.05) { faceCache.set(key, face); return face; }
  // the glow lifts the glass later, so aim for 7:1 on text and 3.5:1 on dim lines
  let max = (relLum(ink) + 0.05) / 7 - 0.05;
  if (dim && dim[0] === "#") max = Math.min(max, (relLum(dim) + 0.05) / 3.5 - 0.05);
  max = Math.max(max, 0.004);
  let k = 1;
  while (k > 0.2 && relLum(scaleHex(face[0], k)) > max) k *= 0.95;
  const out = k === 1 ? face : [scaleHex(face[0], k), scaleHex(face[1], k)];
  faceCache.set(key, out);
  return out;
}

function glass(c, x, y, w, h, tone) {
  const { g, P, D } = c;
  if (tone === "bezel" && D.shape.pane === "glass") { bezel(c, x, y, w, h); return; }
  if ((tone === "outline" || tone === "bezel") && D.shape.pane !== "plate") {
    if (D.shape.pane === "glass") {
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, "rgba(255,255,255,0.028)"); gr.addColorStop(1, "rgba(255,255,255,0.008)");
      rrect(g, x, y, w, h, cornerOf(D, w, h, c.ts || 1)); g.fillStyle = gr; g.fill();
    }
    g.strokeStyle = hexA(P.dim, D.shape.pane === "glass" ? 0.28 : 0.5);
    g.lineWidth = D.line.hair;
    rrect(g, x, y, w, h, D.shape.pane === "glass" ? cornerOf(D, w, h, c.ts || 1) : 0); g.stroke();
    return;
  }
  if (D.shape.pane === "glass") {
    // A little TV: the phosphor face is the whole screen, edge to edge, with
    // a soft hot spot above center falling off to darker edges. No stroke
    // and no mask ring: the glass simply ends against the panel.
    const F = D.faces || {};
    const [hi, lo] = readableFace(F[tone] || (tone === "field" ? [P.fieldHi, P.fieldLo] : tone === "deep" ? [P.deepHi, P.deepLo] : [P.glassHi, P.glassLo]), P.signal, P.dim);
    const r = c.rr ?? cornerOf(D, w, h, c.ts || 1);
    const gr = g.createRadialGradient(x + w * 0.5, y + h * 0.34, 0, x + w * 0.5, y + h * 0.52, Math.hypot(w, h) * 0.62);
    gr.addColorStop(0, hi); gr.addColorStop(0.42, hexMix(hi, lo, 0.32)); gr.addColorStop(0.78, hexMix(hi, lo, 0.74)); gr.addColorStop(1, lo);
    rrect(g, x, y, w, h, r); g.fillStyle = gr; g.fill();
    // the tube face bulges: a faint sheen across the top, darker lower corners
    g.save(); g.clip();
    const sh = g.createLinearGradient(0, y, 0, y + h);
    sh.addColorStop(0, "rgba(255,255,255,0.045)"); sh.addColorStop(0.3, "rgba(255,255,255,0)"); sh.addColorStop(0.8, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,0.18)");
    g.fillStyle = sh; g.fillRect(x, y, w, h);
    g.restore();
  } else if (D.shape.pane === "plate") {
    // Siren: a black panel in a thin frame with bright corners; a lit field
    // is a dark orange plate in a double outline
    g.fillStyle = tone === "field" ? P.fieldLo : tone === "deep" ? P.deepHi : P.bg;
    g.fillRect(x, y, w, h);
    if (tone === "field") { plateBox(g, P.signal, x, y, w, h, D.line, 8); return; }
    g.strokeStyle = hexA(P.dim, 0.7); g.lineWidth = D.line.hair;
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    if (tone === "deep") return; // a dark inset: no bright corners
    g.strokeStyle = P.signal; g.lineWidth = D.line.rule;
    ticks(c, x, y, w, h, Math.min(20, w / 6, h / 6));
  } else {
    // Cathode: a thick ruled box, dotted rules inside top and bottom
    g.fillStyle = tone === "field" ? P.fieldLo : P.bg;
    g.fillRect(x, y, w, h);
    g.strokeStyle = tone === "field" ? P.signal : P.dim; g.lineWidth = D.line.stroke;
    g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    dotted(g, P.dim, x + 12, y + h - 12, x + w - 12, y + h - 12);
    if (tone === "field") dotted(g, P.dim, x + 12, y + 12, x + w - 12, y + 12);
  }
}

// Label plate: Mission small type, Cathode an inverse block.
function tag(c, s, x, y, size = 14) {
  const { g, P, D } = c;
  if (D.shape.pane === "box") {
    const { px } = setFont(c, "data", size);
    const w = measure(c, s, "data", size);
    g.fillStyle = P.signal; g.fillRect(x - 6, y - px * 0.78, w + 12, px * 0.92);
    say(c, s, x, y, { size, color: P.bg });
    return w + 12;
  }
  if (D.shape.label === "plate") {
    const { px } = setFont(c, "data", size);
    const w = measure(c, s, "data", size), ph = Math.round(px * 1.45);
    g.fillStyle = P.bg; g.fillRect(x - 10, y - px * 0.72 - ph * 0.2, w + 20, ph);
    plateBox(g, c.col === P.vector ? P.vector : P.signal, x - 10, y - px * 0.72 - ph * 0.2, w + 20, ph, D.line, 4);
    say(c, s, x, y, { size, color: c.col === P.vector ? P.vector : P.signal });
    return w + 20;
  }
  return say(c, s, x, y, { size, color: P.dim });
}

// Siren's label plate: a rounded box drawn twice, a hairline inside a rule,
// the way warning labels are boxed on an operations wall.
export function plateBox(g, color, x, y, w, h, L, r = 6) {
  g.strokeStyle = color;
  g.lineWidth = (L && L.rule) || 2;
  rrect(g, x + 1, y + 1, w - 2, h - 2, r); g.stroke();
  g.lineWidth = (L && L.hair * 0.75) || 1;
  rrect(g, x + 4.5, y + 4.5, w - 9, h - 9, Math.max(1, r - 3)); g.stroke();
}
// Hazard stripes: diagonal bars in a box, one fill.
export function stripes(g, color, x, y, w, h, step = 14) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const p = new Path2D();
  for (let i = -h; i < w + h; i += step) { p.moveTo(x + i, y + h); p.lineTo(x + i + h, y); p.lineTo(x + i + h + step / 2, y); p.lineTo(x + i + step / 2, y + h); p.closePath(); }
  g.fillStyle = color; g.fill(p);
  g.restore();
}

// A rule made of square dots, one fill call (Cathode's dotted rules).
export function dotted(g, color, x0, y0, x1, y1, gap = 12, size = 3) {
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.floor(len / gap));
  const p = new Path2D();
  for (let i = 0; i <= n; i++) { const k = i / n; p.rect(x0 + (x1 - x0) * k - size / 2, y0 + (y1 - y0) * k - size / 2, size, size); }
  g.fillStyle = color; g.fill(p);
}

// Corner ticks around a box.
function ticks(c, x, y, w, h, len = 14) {
  const { g } = c;
  g.beginPath();
  g.moveTo(x, y + len); g.lineTo(x, y); g.lineTo(x + len, y);
  g.moveTo(x + w - len, y); g.lineTo(x + w, y); g.lineTo(x + w, y + len);
  g.moveTo(x + w, y + h - len); g.lineTo(x + w, y + h); g.lineTo(x + w - len, y + h);
  g.moveTo(x + len, y + h); g.lineTo(x, y + h); g.lineTo(x, y + h - len);
  g.stroke();
}

function cross(g, x, y, s, kind) {
  if (kind === "x") { g.moveTo(x - s, y - s); g.lineTo(x + s, y + s); g.moveTo(x + s, y - s); g.lineTo(x - s, y + s); }
  else { g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); }
}

// ================================================================ modules

def("pane", {
  // A panel drawn on a screen: an outline box, a lit field or a dark inset.
  // Screens themselves are part of the device (devices.js), not elements.
  label: "Panel", group: "Borders", w: 520, h: 600, color: "dim",
  props: { tone: "outline", title: "" },
  fields: [
    { key: "title", label: "Title", tip: "A small caption on the panel" },
    { key: "tone", label: "Style", kind: "select", tip: "How the panel is drawn", options: [["outline", "Outline"], ["field", "Lit field"], ["deep", "Dark inset"]] },
  ],
  draw(c) {
    const { g, w, h, el, D, lt } = c;
    const p = el.props;
    // CRT power-on: the raster opens from a line (Mission); a hard cut (Cathode)
    let k = 1;
    if (D.motion.on === "flicker" && p.tone !== "outline" && p.tone !== "bezel") k = easeOut(lt / 0.32);
    g.save();
    if (D.motion.on === "fade") g.globalAlpha *= easeOut(clamp(lt / 0.3));
    if (k < 1) { const hh = Math.max(3, h * k); g.beginPath(); g.rect(-4, (h - hh) / 2, w + 8, hh); g.clip(); }
    glass(c, 0, 0, w, h, p.tone);
    if (k < 1) { g.fillStyle = hexA(c.P.signal, 0.5 * (1 - k)); g.fillRect(0, h / 2 - 2, w, 4); }
    g.restore();
    const title = c.txt(p.title);
    if (title && lt > 0.2) tag(c, title, D.shape.pane === "glass" ? Math.max(22, w * 0.045) : D.shape.pane === "plate" ? 30 : 20, D.shape.pane === "glass" ? 34 : D.shape.pane === "plate" ? 36 : 30, 14);
  },
});

def("text", {
  label: "Label", group: "Text", w: 600, h: 60, color: "signal",
  props: { text: "LABEL", size: 22, role: "data", align: "left", typing: false, fit: true },
  fields: [
    { key: "text", label: "Text" },
    { key: "size", label: "Size", kind: "number", min: 8, max: 240, step: 1 },
    { key: "role", label: "Face", kind: "select", options: [["data", "Data"], ["display", "Display"]] },
    { key: "align", label: "Align", kind: "select", options: [["left", "Left"], ["center", "Center"], ["right", "Right"]] },
    { key: "typing", label: "Type on", kind: "toggle" },
  ],
  draw(c) {
    const { w, h, el } = c, p = el.props;
    let s = c.txt(p.text);
    let size = +p.size || 22;
    if (p.fit) size = fit(c, s, p.role, size, w);
    const shown = p.typing ? typed(c, s, c.lt, p.role === "display" ? c.D.motion.cps * 0.5 : 0) : s;
    const { px } = setFont(c, p.role, size);
    const x = p.align === "center" ? w / 2 : p.align === "right" ? w : 0;
    const y = h / 2 + px * 0.36;
    const tw = say(c, shown, x, y, { role: p.role, size, align: p.align });
    if (p.typing && shown.length < s.length) cursor(c, x + (p.align === "center" ? tw / 2 : p.align === "right" ? 0 : tw), y, size);
  },
});

def("terminal", {
  label: "Terminal text", group: "Text", w: 640, h: 260, color: "signal",
  props: { lines: "READY.", size: 22, rule: -1, cps: 0, gap: 1.5 },
  fields: [
    { key: "lines", label: "Lines", kind: "textarea" },
    { key: "size", label: "Size", kind: "number", min: 8, max: 120, step: 1 },
    { key: "rule", label: "Rule under", kind: "number", min: -1, max: 20, step: 1 },
    { key: "wrap", label: "Wrap", kind: "toggle" },
  ],
  draw(c) {
    const { g, el, w, D } = c, p = el.props;
    let size = +p.size || 22;
    const src = c.txt(p.lines).split("\n");
    const gap = +p.gap || 1.5;
    // Fit the block to its box: wrap (or shrink to the widest line), then
    // shrink until every line fits the height; cut what still overflows.
    let lines;
    for (let i = 0; i < 6; i++) {
      if (p.wrap) lines = wrapLines(c, src, "data", size, w);
      else { lines = src; const mw = Math.max(...lines.map((l) => measure(c, l, "data", size))); if (mw > w) size = Math.max(size * 0.7, size * w / mw); }
      const { px } = setFont(c, "data", size);
      if (px * (1 + gap * (lines.length - 1)) <= c.h + px * 0.3 || i === 5) break;
      size *= 0.88;
    }
    lines = lines.map((l) => clip(c, l, "data", size, w));
    const { px } = setFont(c, "data", size);
    const lh = px * gap;
    const maxLines = Math.max(1, Math.floor((c.h - px * 0.7) / lh) + 1);
    if (lines.length > maxLines) lines = lines.slice(0, maxLines);
    let budget = Math.floor(stepT(c, c.lt) * (+p.cps || D.motion.cps * 1.6));
    let y = px;
    for (let i = 0; i < lines.length; i++) {
      const full = lines[i];
      const s = full.slice(0, Math.max(0, budget));
      budget -= full.length + 4; // a short pause at each line end
      const tw = say(c, s, 0, y, { size });
      if (i === +p.rule && s.length) {
        g.strokeStyle = c.col; g.lineWidth = D.line.stroke;
        const lw = measure(c, full, "data", size) * (s.length / full.length);
        line(g, 0, y + px * 0.32, Math.min(w, lw), y + px * 0.32);
      }
      if (budget < 0) { cursor(c, tw, y, size); break; }
      y += lh;
    }
    if (budget >= 0) cursor(c, measure(c, lines[lines.length - 1], "data", size), y - lh, size);
  },
});

def("readout", {
  label: "Readout", group: "Readouts", w: 900, h: 260, color: "signal",
  props: { label: "VALUE", value: "1200", unit: "", decimals: 0, size: 150, count: 2.2 },
  fields: [
    { key: "label", label: "Label" },
    { key: "value", label: "Value" },
    { key: "unit", label: "Unit" },
    { key: "decimals", label: "Decimals", kind: "number", min: 0, max: 4, step: 1 },
    { key: "size", label: "Size", kind: "number", min: 20, max: 360, step: 2 },
  ],
  draw(c) {
    const { g, el, w, h, P, D } = c, p = el.props;
    const label = c.txt(p.label);
    const raw = c.txt(String(p.value));
    const num = parseFloat(raw.replace(/[^0-9.\-]/g, ""));
    const dec = +p.decimals || 0;
    if (D.shape.pane === "box") { if (label) tag(c, label, 6, 24, 17); dotted(g, P.dim, 0, 42, w * clamp(stepT(c, c.lt) / 0.6), 42); }
    else if (D.shape.label === "plate") {
      const rw = w * clamp(c.lt / 0.6);
      g.strokeStyle = hexA(P.dim, 0.8); g.lineWidth = D.line.hair;
      const tk = new Path2D(); tk.moveTo(0, 44); tk.lineTo(rw, 44);
      for (let x = 0; x <= rw; x += 12) { tk.moveTo(x, 44); tk.lineTo(x, x % 60 ? 40 : 36); }
      g.stroke(tk);
      if (label) tag(c, label, 10, 22, 15);
    }
    else {
      say(c, label, 0, 22, { size: 17, color: P.dim });
      g.strokeStyle = hexA(P.dim, 0.6); g.lineWidth = D.line.hair;
      line(g, 0, 38, w * clamp(c.lt / 0.6), 38);
    }
    let s;
    if (isNaN(num)) s = typed(c, raw, c.lt - 0.2, 0);
    else {
      const k = easeOut(stepT(c, c.lt - 0.2) / (+p.count || 2));
      s = fmtNum(num * k, dec);
    }
    const unit = c.txt(p.unit || "");
    const unitSize = Math.max(16, (+p.size || 150) * 0.2);
    const uw = unit ? measure(c, unit, "data", unitSize) + 18 : 0;
    // size from the final string so the number never rescales while counting
    const finalS = isNaN(num) ? raw : fmtNum(num, dec);
    let size = fit(c, finalS, "display", +p.size || 150, (w - uw) * 0.94);
    size = fitPx(c, "display", size, (h - 56) / 0.86);
    const { px } = setFont(c, "display", size);
    const base = Math.min(h - 6, 52 + px * 0.86);
    const vw = sayNum(c, s, 0, base, { size, role: "display" });
    if (unit) say(c, unit, vw + 18, base, { size: unitSize, color: P.dim });
  },
});

def("gauge", {
  label: "Gauge", group: "Readouts", w: 520, h: 54, color: "signal",
  props: { label: "LEVEL", value: 72, kind: "bar" },
  fields: [
    { key: "label", label: "Label" },
    { key: "value", label: "Value %", kind: "number", min: 0, max: 100, step: 1 },
    { key: "kind", label: "Kind", kind: "select", options: [["bar", "Bar"], ["ring", "Ring"]] },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const target = clamp((+c.txt(String(p.value)) || 0) / 100);
    const settle = easeOut(stepT(c, lt - 0.15) / 1.4);
    const live = settle >= 1 ? vnoise(lt * 0.7, c.seed) * 0.012 : 0;
    const v = clamp(target * settle + live);
    const label = c.txt(p.label);
    if (p.kind === "ring") {
      const r = Math.max(2, Math.min(w, h) / 2 - 18), cx = w / 2, cy = h / 2 + r * 0.08;
      const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
      if (D.shape.gauge === "blocks") {
        const n = 28, on = new Path2D(), off = new Path2D(), sz = Math.max(7, r * 0.08);
        for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / (n - 1)); (i / (n - 1) <= v + 1e-6 && v > 0 ? on : off).rect(cx + Math.cos(a) * (r - 4) - sz / 2, cy + Math.sin(a) * (r - 4) - sz / 2, sz, sz); }
        g.fillStyle = c.col; g.fill(on); g.fillStyle = P.faint; g.fill(off);
        const size = r * 0.46;
        sayNum(c, fmtNum(v * 100, 0), cx, cy + size * 0.32, { size, align: "center" });
        say(c, label, cx, cy + r * 0.62, { size: 15, align: "center", color: P.dim });
        return;
      }
      g.lineWidth = D.line.hair;
      g.strokeStyle = hexA(P.dim, 0.7);
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const a = lerp(a0, a1, i / 40), l = i % 5 ? 8 : 16;
        g.moveTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6));
        g.lineTo(cx + Math.cos(a) * (r + 6 + l), cy + Math.sin(a) * (r + 6 + l));
      }
      g.stroke();
      g.strokeStyle = hexA(P.dim, 0.35); g.lineWidth = D.shape.gauge === "blocks" ? 14 : 4;
      g.beginPath(); g.arc(cx, cy, Math.max(1, r - 8), a0, a1); g.stroke();
      g.strokeStyle = c.col; g.lineWidth = D.shape.gauge === "blocks" ? 14 : 6;
      if (D.shape.gauge === "blocks") g.setLineDash([10, 5]);
      g.beginPath(); g.arc(cx, cy, Math.max(1, r - 8), a0, lerp(a0, a1, v)); g.stroke();
      g.setLineDash([]);
      const vs = fmtNum(v * 100, 0);
      const size = r * 0.42;
      sayNum(c, vs, cx, cy + size * 0.32, { size, align: "center" });
      say(c, label, cx, cy + r * 0.62, { size: 15, align: "center", color: P.dim });
      return;
    }
    say(c, label, 0, 16, { size: 15, color: P.dim });
    sayNum(c, fmtNum(v * 100, 0) + "%", w, 16, { size: 15, role: "data", align: "right" });
    const y = h - 16, th = Math.min(12, h * 0.22);
    if (D.shape.gauge === "segments") {
      const n = Math.max(10, Math.floor(w / 16)), bw = w / n, bwid = Math.max(3, bw * 0.6), bh = Math.max(8, Math.min(30, h - 26));
      const lit = Math.round(v * n), on = new Path2D(), hot = new Path2D(), off = new Path2D();
      for (let i = 0; i < n; i++) (i < lit ? (i >= n * 0.8 ? hot : on) : off).roundRect(i * bw, h - bh, bwid, bh, Math.min(3, bwid / 2));
      g.fillStyle = c.col; g.fill(on); g.fillStyle = P.mark; g.fill(hot);
      g.strokeStyle = hexA(P.dim, 0.55); g.lineWidth = 1.2; g.stroke(off);
      return;
    }
    if (D.shape.gauge === "blocks") {
      const n = Math.max(8, Math.floor(w / 18)), bw = w / n, sz = Math.min(11, bw * 0.62);
      const lit = Math.round(v * n);
      const on = new Path2D(), off = new Path2D();
      for (let i = 0; i < n; i++) (i < lit ? on : off).rect(i * bw, y - sz, sz, sz);
      g.fillStyle = c.col; g.fill(on); g.fillStyle = P.faint; g.fill(off);
      return;
    }
    g.strokeStyle = hexA(P.dim, 0.55); g.lineWidth = D.line.hair;
    g.beginPath(); g.moveTo(0, y); g.lineTo(w, y);
    for (let i = 0; i <= 20; i++) { const x = Math.round(w * i / 20); g.moveTo(x, y); g.lineTo(x, y + (i % 5 ? 4 : 8)); }
    g.stroke();
    g.fillStyle = c.col;
    g.fillRect(0, y - th, w * v, th - 3);
    g.fillRect(w * v - 1, y - th - 6, 2, th + 12);
  },
});

// Cathode's search scope: a square tube face with a dot grid and a
// sweep that advances in 16 hard steps.
function squareScope(c) {
  const { g, el, w, h, P, D, lt } = c, p = el.props;
  const s = Math.min(w, h - 50), x0 = (w - s) / 2, y0 = 26, cx = x0 + s / 2, cy = y0 + s / 2;
  g.strokeStyle = c.col; g.lineWidth = D.line.stroke; g.strokeRect(x0, y0, s, s);
  const dp = new Path2D(), n = 8;
  for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) dp.rect(x0 + (s * i) / n - 1.5, y0 + (s * j) / n - 1.5, 3, 3);
  g.fillStyle = P.dim; g.fill(dp);
  g.lineWidth = D.line.hair; g.strokeStyle = P.dim;
  g.beginPath(); g.moveTo(cx, y0); g.lineTo(cx, y0 + s); g.moveTo(x0, cy); g.lineTo(x0 + s, cy); g.stroke();
  say(c, c.txt(p.label), x0, 16, { size: 15, color: P.dim });
  if (lt < 0.3) return;
  const steps = 16;
  const k = Math.floor((lt / D.motion.sweep) * steps);
  const a = (k / steps) * Math.PI * 2 - Math.PI / 2;
  g.save(); g.beginPath(); g.rect(x0, y0, s, s); g.clip();
  g.strokeStyle = c.col; g.lineWidth = D.line.stroke;
  line(g, cx, cy, cx + Math.cos(a) * s, cy + Math.sin(a) * s);
  const nb = +p.blips || 0;
  for (let i = 0; i < nb; i++) {
    const bx = x0 + s * (0.12 + 0.76 * hash1(c.seed + i * 3.1)), by = y0 + s * (0.12 + 0.76 * hash1(c.seed + i * 7.7));
    const th = Math.atan2(by - cy, bx - cx);
    const age = (((a - th) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    if (age > Math.PI * 1.2) continue;
    const sz = i === 0 ? 14 : 9;
    g.fillStyle = i === 0 ? P.mark : c.col;
    g.fillRect(Math.round(bx / 3) * 3 - sz / 2, Math.round(by / 3) * 3 - sz / 2, sz, sz);
  }
  g.restore();
  say(c, "BRG " + String(Math.round(((a + Math.PI / 2) * 180) / Math.PI) % 360).padStart(3, "0"), x0, y0 + s + 22, { size: 15, color: P.dim });
  say(c, c.txt(p.range), x0 + s, y0 + s + 22, { size: 15, color: P.dim, align: "right" });
}

def("radar", {
  label: "Radar", group: "Navigation", w: 420, h: 420, color: "vector",
  props: { label: "SEARCH", range: "40 KM", blips: 7 },
  fields: [
    { key: "label", label: "Label" },
    { key: "range", label: "Range" },
    { key: "blips", label: "Contacts", kind: "number", min: 0, max: 20, step: 1 },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    if (D.shape.pane === "box") { squareScope(c); return; }
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) / 2 - 26;
    const build = easeOut(lt / 0.8);
    g.lineWidth = D.line.hair;
    g.strokeStyle = hexA(c.col, 0.35);
    g.beginPath();
    for (let i = 1; i <= 4; i++) { g.moveTo(cx + r * i / 4 * build, cy); g.arc(cx, cy, r * i / 4 * build, 0, Math.PI * 2); }
    g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r);
    g.stroke();
    g.strokeStyle = hexA(c.col, 0.7);
    g.beginPath();
    for (let i = 0; i < 72; i++) {
      const a = i / 72 * Math.PI * 2, l = i % 9 ? 6 : 14;
      g.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      g.lineTo(cx + Math.cos(a) * (r + l), cy + Math.sin(a) * (r + l));
    }
    g.stroke();
    if (lt < 0.3) return;
    const per = D.motion.sweep;
    const a = (stepT(c, lt) / per) * Math.PI * 2 - Math.PI / 2;
    const tail = 1.1;
    const cg = g.createConicGradient(a - tail, cx, cy);
    cg.addColorStop(0, hexA(c.col, 0));
    cg.addColorStop(tail / (Math.PI * 2), hexA(c.col, D.shape.pane === "glass" ? 0.3 : 0.4));
    cg.addColorStop(tail / (Math.PI * 2) + 0.001, hexA(c.col, 0));
    cg.addColorStop(1, hexA(c.col, 0));
    g.fillStyle = cg;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = c.col; g.lineWidth = D.line.stroke;
    line(g, cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    // contacts brighten as the sweep passes and fade over a revolution
    const n = +p.blips || 0;
    for (let i = 0; i < n; i++) {
      const th = hash1(c.seed + i * 3.1) * Math.PI * 2 - Math.PI / 2;
      const rr = (0.2 + 0.75 * hash1(c.seed + i * 7.7)) * r;
      let age = ((a - th) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      const k = Math.exp(-age * 0.9);
      const bx = cx + Math.cos(th) * rr, by = cy + Math.sin(th) * rr;
      g.globalAlpha = c.a * (0.15 + 0.85 * k);
      g.fillStyle = i === 0 ? P.mark : c.col;
      const s = i === 0 ? 9 : 6;
      g.fillRect(bx - s / 2, by - s / 2, s, s);
      if (i === 0) { g.strokeStyle = P.mark; g.lineWidth = D.line.hair; g.strokeRect(bx - 14, by - 14, 28, 28); }
    }
    g.globalAlpha = c.a;
    say(c, c.txt(p.label), 0, 14, { size: 14, color: P.dim });
    say(c, c.txt(p.range), w, h - 2, { size: 14, color: P.dim, align: "right" });
    say(c, "BRG " + fmtNum(((a + Math.PI / 2) * 180 / Math.PI + 360) % 360, 0).padStart(3, "0"), 0, h - 2, { size: 14, color: P.dim });
  },
});

def("waveform", {
  label: "Waveform", group: "Data", w: 520, h: 160, color: "vector",
  props: { label: "SIGNAL", kind: "pulse", amp: 0.7 },
  fields: [
    { key: "label", label: "Label" },
    { key: "kind", label: "Kind", kind: "select", options: [["pulse", "Pulse"], ["sine", "Carrier"], ["noise", "Noise"]] },
    { key: "amp", label: "Amplitude", kind: "number", min: 0, max: 1, step: 0.05 },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const top = 26, H = h - top - 4, mid = top + H / 2;
    if (D.shape.pane === "box") dotted(g, P.dim, 0, top + H + 2, w, top + H + 2, 12, 3);
    else {
      g.strokeStyle = hexA(P.dim, 0.35); g.lineWidth = D.line.hair;
      g.beginPath();
      for (let i = 0; i <= 10; i++) { const x = w * i / 10; g.moveTo(x, top); g.lineTo(x, top + H); }
      g.moveTo(0, mid); g.lineTo(w, mid);
      g.stroke();
    }
    say(c, c.txt(p.label), 0, 16, { size: 14, color: P.dim });
    const t = stepT(c, lt);
    const amp = (+p.amp || 0.7) * H / 2 * easeOut(lt / 0.6);
    const reveal = clamp(lt / 0.9);
    const sample = (x) => {
      if (p.kind === "sine") return Math.sin(x * 18 - t * 4) * (0.7 + 0.3 * Math.sin(x * 3 + t));
      if (p.kind === "noise") return vnoise(x * 40 + t * 9, c.seed) * 0.8 + vnoise(x * 130 - t * 20, c.seed + 2) * 0.2;
      const ph = (x * 3.2 - t * 0.8) % 1, q = ph < 0 ? ph + 1 : ph;
      return Math.exp(-Math.pow((q - 0.3) * 30, 2)) * 1.0 - Math.exp(-Math.pow((q - 0.36) * 40, 2)) * 0.45 + Math.exp(-Math.pow((q - 0.6) * 12, 2)) * 0.18 + vnoise(x * 60 + t * 5, c.seed) * 0.03;
    };
    if (D.shape.pane === "box") {
      // Cathode: a bar histogram rising from the baseline
      const n = Math.max(8, Math.floor(w / 18)), bw = w / n, bars = new Path2D();
      for (let i = 0; i < Math.floor(n * reveal); i++) {
        const v = Math.abs(sample((i + 0.5) / n));
        const bh = Math.max(3, Math.round((v * amp * 1.8) / 6) * 6);
        bars.rect(i * bw + 2, top + H - bh, bw - 6, bh);
      }
      g.fillStyle = c.col; g.fill(bars);
      return;
    }
    const N = Math.round(w / 3);
    g.strokeStyle = c.col; g.lineWidth = D.line.stroke;
    g.beginPath();
    for (let i = 0; i <= N * reveal; i++) {
      const x = i / N, X = x * w, y = sample(x);
      i ? g.lineTo(X, mid - y * amp) : g.moveTo(X, mid - y * amp);
    }
    g.stroke();
  },
});

// ------------------------------------------------------------- graphs --

function weatherFor(c, slot) {
  const ws = c.data && c.data.weather;
  return ws && ws[slot | 0];
}

def("graph", {
  label: "Graph", group: "Data", w: 460, h: 200, color: "signal",
  props: { label: "TRAJECTORY", kind: "line", slot: 0 },
  fields: [
    { key: "label", label: "Label" },
    { key: "kind", label: "Kind", kind: "select", options: [["line", "Trajectory"], ["surface", "Surface mesh"], ["hourly", "Hourly temperature"]] },
    { key: "slot", label: "City", kind: "number", min: 0, max: 2, step: 1, tip: "Which of the template's cities", when: (p) => p.kind === "hourly" },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const t = stepT(c, lt);
    say(c, c.txt(p.label), 0, 14, { size: 13, color: P.dim });
    const top = 26, H = h - top;
    if (p.kind === "surface") {
      // perspective mesh, rows build in from the back
      const rows = 9, cols = 22;
      const P3 = (u, v) => {
        const z = (Math.sin(u * 7 + t * 0.5) * 0.5 + Math.sin(u * 13 - v * 4 + 1.3) * 0.25 + vnoise2(u * 4, v * 3, c.seed) * 0.6) * (0.4 + v * 0.6);
        const depth = lerp(0.42, 1, v);
        const x = w / 2 + (u - 0.5) * w * depth;
        const y = top + H * (0.1 + v * 0.8) - z * H * 0.22 * depth;
        return [x, y];
      };
      const built = clamp(lt / 1.4) * rows;
      g.lineWidth = D.line.hair;
      g.strokeStyle = hexA(c.col, 0.75);
      g.beginPath();
      for (let r = 0; r < Math.min(rows, Math.ceil(built)); r++) {
        const v = r / (rows - 1);
        for (let i = 0; i <= cols; i++) { const [x, y] = P3(i / cols, v); i ? g.lineTo(x, y) : g.moveTo(x, y); }
      }
      g.stroke();
      g.strokeStyle = hexA(c.col, 0.35);
      g.beginPath();
      const rmax = Math.min(rows - 1, Math.floor(built));
      for (let i = 0; i <= cols; i += 2) {
        for (let r = 0; r <= rmax; r++) { const [x, y] = P3(i / cols, r / (rows - 1)); r ? g.lineTo(x, y) : g.moveTo(x, y); }
      }
      g.stroke();
      return;
    }
    // axes
    const L = 34, B = h - 18, R = w;
    g.strokeStyle = hexA(P.dim, 0.5); g.lineWidth = D.line.hair;
    g.beginPath();
    for (let i = 0; i <= 4; i++) { const y = lerp(B, top + 6, i / 4); g.moveTo(L, y); g.lineTo(R, y); }
    for (let i = 0; i <= 8; i++) { const x = lerp(L, R, i / 8); g.moveTo(x, B); g.lineTo(x, B + 5); }
    g.stroke();
    let ys, lo, hi, labels;
    if (p.kind === "hourly") {
      const wd = weatherFor(c, p.slot);
      ys = wd && wd.hourly && wd.hourly.length ? wd.hourly.slice(0, 25) : Array.from({ length: 25 }, (_, i) => 12 + 6 * Math.sin((i - 9) / 24 * Math.PI * 2));
      lo = Math.floor(Math.min(...ys) - 1); hi = Math.ceil(Math.max(...ys) + 1);
      labels = [hi + "°", lo + "°"];
      for (let i = 0; i <= 8; i++) say(c, String(i * 3).padStart(2, "0"), lerp(L, R, i / 8), h, { size: 11, color: P.dim, align: i === 8 ? "right" : i ? "center" : "left" });
    } else {
      ys = Array.from({ length: 60 }, (_, i) => { const x = i / 59; return 0.15 + 0.7 * x * x * (1.2 - 0.4 * x) + vnoise(x * 9, c.seed) * 0.05; });
      lo = 0; hi = 1; labels = ["1.0", "0"];
      g.setLineDash([6, 6]); g.strokeStyle = hexA(P.mark, 0.8);
      line(g, L, lerp(B, top + 6, 0.8), R, lerp(B, top + 6, 0.8));
      g.setLineDash([]);
    }
    say(c, labels[0], L - 6, top + 12, { size: 11, color: P.dim, align: "right" });
    say(c, labels[1], L - 6, B, { size: 11, color: P.dim, align: "right" });
    const boxy = D.shape.pane === "box";
    if (boxy) { const src = ys; ys = Array.from({ length: 24 }, (_, i) => src[Math.round((i * (src.length - 1)) / 23)]); }
    const n = ys.length, reveal = easeInOut(t / 1.8);
    const X = (i) => lerp(L, R, i / (n - 1)), Y = (v) => lerp(B, top + 6, (v - lo) / (hi - lo || 1));
    g.strokeStyle = c.col; g.lineWidth = D.line.stroke;
    g.beginPath();
    const last = (n - 1) * reveal;
    if (boxy) {
      // Cathode: a stepped trace, one tread per sample
      for (let i = 0; i <= Math.floor(last); i++) { if (!i) g.moveTo(X(0), Y(ys[0])); else { g.lineTo(X(i), Y(ys[i - 1])); g.lineTo(X(i), Y(ys[i])); } }
    } else {
      for (let i = 0; i <= Math.floor(last); i++) i ? g.lineTo(X(i), Y(ys[i])) : g.moveTo(X(i), Y(ys[i]));
      const fi = Math.floor(last), ff = last - fi;
      if (fi < n - 1) g.lineTo(lerp(X(fi), X(fi + 1), ff), lerp(Y(ys[fi]), Y(ys[fi + 1]), ff));
    }
    g.stroke();
    // a marker rides the curve once drawn
    if (reveal >= 1) {
      const m = p.kind === "hourly" ? 0 : ((t - 1.8) * 0.12) % 1;
      const mi = m * (n - 1), i0 = Math.floor(mi), k = mi - i0;
      const mx = lerp(X(i0), X(Math.min(n - 1, i0 + 1)), k), my = lerp(Y(ys[i0]), Y(ys[Math.min(n - 1, i0 + 1)]), k);
      g.strokeStyle = P.mark; g.lineWidth = D.line.hair;
      g.beginPath(); cross(g, mx, my, 9, "x"); g.stroke();
    }
  },
});

def("table", {
  label: "Data table", group: "Data", w: 440, h: 170, color: "signal",
  props: { header: "TABLE", rows: "A  1\nB  2", highlight: -1 },
  fields: [
    { key: "header", label: "Header" },
    { key: "rows", label: "Rows", kind: "textarea", hint: "Columns: two spaces" },
    { key: "highlight", label: "Highlight row", kind: "number", min: -1, max: 30, step: 1 },
  ],
  draw(c) {
    const { g, el, w, P, D, lt } = c, p = el.props;
    const rows = c.txt(p.rows).split("\n").map((r) => r.trim().split(/\s{2,}|\s*\|\s*/));
    // shrink to fit the box, so dialects with larger data faces still fit
    const header = c.txt(p.header);
    const need = (rows.length + (header ? 1.4 : 0.2)) * 17 * D.type.dataScale * 1.45;
    let size = need > c.h ? Math.max(10, (17 * c.h) / need) : 17;
    // and to its width: long live names (rockets, payloads) never run out
    const ncol0 = Math.max(...rows.map((r) => r.length));
    const wAt = (sz) => { const ws = Array(ncol0).fill(0); for (const r of rows) r.forEach((s, i) => (ws[i] = Math.max(ws[i], measure(c, s, "data", sz)))); return ws.reduce((a, b) => a + b, 0) + 16 * Math.max(0, ncol0 - 1); };
    const wide = wAt(size);
    if (wide > w) size = Math.max(7, size * w / wide);
    const { px } = setFont(c, "data", size);
    const lh = px * 1.45;
    let y = 0;
    if (header) {
      say(c, header, 0, px * 0.8, { size: size * 0.88, color: P.dim });
      g.strokeStyle = hexA(P.dim, 0.5); g.lineWidth = D.line.hair;
      line(g, 0, px * 1.25, w * clamp(lt / 0.4), px * 1.25);
      y = px * 1.25 + lh * 0.95;
    } else y = px;
    const ncol = Math.max(...rows.map((r) => r.length));
    const widths = Array(ncol).fill(0);
    for (const r of rows) r.forEach((s, i) => (widths[i] = Math.max(widths[i], measure(c, s, "data", size))));
    const total = widths.reduce((a, b) => a + b, 0);
    const gap = ncol > 1 ? Math.max(16, (w - total) / (ncol - 1)) : 0;
    const isNum = (s) => /^[-+]?[\d.,:]+%?$/.test(s);
    rows.forEach((r, ri) => {
      if (stepT(c, lt) < 0.25 + ri * 0.14) return;
      const hl = ri === +p.highlight;
      if (hl) { g.fillStyle = hexA(c.col, D.shape.pane === "box" ? 1 : 0.18); g.fillRect(-6, y - px * 0.85, w + 12, px * 1.15); }
      let x = 0;
      if (D.shape.pane === "box" && r.length > 1 && !hl) dotted(g, hexA(P.dim, 0.8), widths[0] + 12, y - px * 0.18, widths[0] + gap - 12, y - px * 0.18, 10, 2.5);
      r.forEach((s, i) => {
        const right = isNum(s) && i > 0;
        say(c, s, right ? x + widths[i] : x, y, { size, align: right ? "right" : "left", color: hl && D.shape.pane === "box" ? P.bg : i === 0 ? c.col : hexMix(c.col, P.dim, 0.25) });
        x += widths[i] + gap;
      });
      y += lh;
    });
  },
});

// ---------------------------------------------------------- wireframe --

const SHAPES = {};
function shape(kind) {
  if (SHAPES[kind]) return SHAPES[kind];
  const L = [];
  const ring = (n, f) => { const a = []; for (let i = 0; i <= n; i++) a.push(f(i / n * Math.PI * 2, i / n)); return a; };
  if (kind === "pod") {
    // an elongated survey pod: a rounded-box hull drawn as stacked outlines
    const prof = (s, inset = 0) => {
      const a = 0.34 - inset, b = 0.92 - inset, r = 0.2;
      const pts = [];
      const corners = [[a - r, b - r, 0], [-(a - r), b - r, Math.PI / 2], [-(a - r), -(b - r), Math.PI], [a - r, -(b - r), Math.PI * 1.5]];
      for (const [cx, cy, a0] of corners) for (let i = 0; i <= 6; i++) { const t = a0 + i / 6 * Math.PI / 2; pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
      pts.push(pts[0]);
      return pts.map(([x, y]) => [x * s, y * s]);
    };
    for (let k = 0; k < 7; k++) { const z = lerp(-0.3, 0.3, k / 6); L.push(prof(1 - Math.abs(z) * 0.35).map(([x, y]) => [x, y, z])); }
    const front = prof(0.86, 0.02);
    for (const i of [0, 7, 14, 21]) L.push([[front[i][0] / 0.86 * 0.9, front[i][1] / 0.86 * 0.9, -0.3], [front[i][0] / 0.86 * 0.9, front[i][1] / 0.86 * 0.9, 0.3]]);
    for (const y of [-0.62, -0.36, -0.1, 0.16, 0.42, 0.66]) L.push([[-0.2, y, 0.32], [0.2, y, 0.32]]);
    for (const x of [-0.12, 0, 0.12]) L.push([[x, -0.7, 0.32], [x, 0.7, 0.32]]);
    L.push(ring(16, (a) => [Math.cos(a) * 0.09, 0.78 + Math.sin(a) * 0.05, 0.32]));
  } else if (kind === "globe") {
    for (let lat = -60; lat <= 60; lat += 30) { const r = Math.cos(lat * Math.PI / 180), y = Math.sin(lat * Math.PI / 180); L.push(ring(40, (a) => [Math.cos(a) * r, -y, Math.sin(a) * r])); }
    for (let lon = 0; lon < 180; lon += 20) { const o = lon * Math.PI / 180; L.push(ring(40, (a) => [Math.cos(a) * Math.cos(o), -Math.sin(a), Math.cos(a) * Math.sin(o)])); }
  } else if (kind === "station") {
    for (let i = 0; i < 24; i++) { const o = i / 24 * Math.PI * 2; L.push(ring(10, (a) => { const R = 0.85 + Math.cos(a) * 0.11; return [Math.cos(o) * R, Math.sin(a) * 0.11, Math.sin(o) * R]; })); }
    for (const k of [0, 0.25, 0.5, 0.75]) L.push(ring(48, (o) => { const a = k * Math.PI * 2; const R = 0.85 + Math.cos(a) * 0.11; return [Math.cos(o) * R, Math.sin(a) * 0.11, Math.sin(o) * R]; }));
    for (let i = 0; i < 4; i++) { const o = i / 4 * Math.PI * 2 + 0.4; L.push([[Math.cos(o) * 0.12, 0, Math.sin(o) * 0.12], [Math.cos(o) * 0.74, 0, Math.sin(o) * 0.74]]); }
    L.push(ring(16, (a) => [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0]), ring(16, (a) => [Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12]));
    L.push([[0, -0.5, 0], [0, 0.5, 0]]);
  } else {
    // lattice: a 3x3x3 cube frame
    const n = 3;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const a = i / n * 1.2 - 0.6, b = j / n * 1.2 - 0.6;
      L.push([[a, b, -0.6], [a, b, 0.6]], [[a, -0.6, b], [a, 0.6, b]], [[-0.6, a, b], [0.6, a, b]]);
    }
  }
  return (SHAPES[kind] = L);
}

def("wireframe", {
  label: "Wireframe object", group: "Scanners", w: 420, h: 460, color: "vector",
  props: { shape: "pod", label: "", tilt: -0.55, markers: false },
  fields: [
    { key: "shape", label: "Object", kind: "select", options: [["pod", "Survey pod"], ["station", "Ring station"], ["globe", "Globe"], ["lattice", "Lattice"]] },
    { key: "label", label: "Label" },
    { key: "tilt", label: "Tilt", kind: "number", min: -1.6, max: 1.6, step: 0.05 },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const L = shape(p.shape);
    const t = stepT(c, lt);
    const ry = p.shape === "pod" ? 0.5 + Math.sin(t * D.motion.rot * 1.6) * 0.55 : t * D.motion.rot + 0.6, rx = p.shape === "globe" ? 0.32 : 0.42, rz = p.shape === "globe" ? 0 : +p.tilt || 0;
    const cyy = Math.cos(ry), syy = Math.sin(ry), cxx = Math.cos(rx), sxx = Math.sin(rx), czz = Math.cos(rz), szz = Math.sin(rz);
    const S = Math.min(w, h) * (p.shape === "pod" ? 0.5 : 0.42), cx = w / 2, cy = h / 2;
    const proj = ([x, y, z]) => {
      let X = x * cyy + z * syy, Z = -x * syy + z * cyy, Y = y;
      const Y2 = Y * cxx - Z * sxx, Z2 = Y * sxx + Z * cxx;
      const X3 = X * czz - Y2 * szz, Y3 = X * szz + Y2 * czz;
      const k = 3.2 / (3.2 - Z2);
      return [cx + X3 * S * k, cy + Y3 * S * k, Z2];
    };
    const build = clamp(t / 1.3);
    const count = Math.ceil(L.length * build);
    const near = new Path2D(), far = new Path2D();
    for (let i = 0; i < count; i++) {
      const pl = L[i];
      let prev = proj(pl[0]);
      for (let j = 1; j < pl.length; j++) {
        const q = proj(pl[j]);
        const path = prev[2] + q[2] > -0.05 ? near : far;
        path.moveTo(prev[0], prev[1]); path.lineTo(q[0], q[1]);
        prev = q;
      }
    }
    g.lineWidth = D.line.wire;
    g.strokeStyle = hexA(c.col, D.shape.pane === "glass" ? 0.28 : 0.35); g.stroke(far);
    g.strokeStyle = c.col; g.stroke(near);
    // markers (globe): places from live data, front side only
    if (p.shape === "globe" && c.data && c.data.weather) {
      c.data.weather.forEach((wd, i) => {
        if (!wd || wd.lat == null) return;
        const la = wd.lat * Math.PI / 180, lo = wd.lon * Math.PI / 180;
        const q = proj([Math.cos(la) * Math.cos(lo), -Math.sin(la), Math.cos(la) * Math.sin(lo)]);
        if (q[2] < 0 || t < 1.4) return;
        g.strokeStyle = P.mark; g.lineWidth = D.line.mark;
        g.beginPath(); cross(g, q[0], q[1], 10, "x"); g.stroke();
        say(c, (wd.name || "").toUpperCase(), q[0] + 16, q[1] - 10, { size: 13, color: P.mark });
      });
    }
    if (p.label) say(c, c.txt(p.label), w / 2, h - 4, { size: 14, align: "center", color: P.dim });
  },
});

def("marks", {
  label: "Registration marks", group: "Scanners", w: 480, h: 560, color: "mark",
  props: { diagonal: true },
  fields: [{ key: "diagonal", label: "Diagonal", kind: "toggle" }],
  draw(c) {
    const { g, el, w, h, D, lt } = c;
    const cx = w / 2, cy = h / 2;
    const k = 1 + (1 - easeOut(stepT(c, lt) / 0.8)) * 0.6;
    const s = Math.min(w, h) * 0.07;
    g.strokeStyle = c.col; g.lineWidth = D.line.mark; g.lineCap = "butt";
    g.beginPath();
    for (const [dx, dy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) cross(g, cx + dx * w * 0.37 * k, cy + dy * h * 0.37 * k, s, "x");
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) cross(g, cx + dx * w * 0.46 * k, cy + dy * h * 0.46 * k, s * 0.5, "+");
    g.stroke();
    if (el.props.diagonal && lt > 0.8) {
      g.setLineDash([3, 9]); g.lineWidth = D.line.hair;
      g.globalAlpha = c.a * 0.7;
      line(g, cx - w * 0.3, cy - h * 0.3, cx + w * 0.3, cy + h * 0.3);
      g.setLineDash([]); g.globalAlpha = c.a;
      g.beginPath(); cross(g, cx, cy, s * 0.3, "x"); g.stroke();
    }
  },
});

// ---------------------------------------------------------------- map --

const mapCache = new Map();
function contourMap(w, h, seed) {
  const key = `${Math.round(w / 40)}|${Math.round(h / 40)}|${seed}`;
  if (mapCache.has(key)) return mapCache.get(key);
  const N = 110, M = Math.round(N * h / w);
  const f = (x, y) => vnoise2(x * 3.2, y * 3.2, seed) * 0.62 + vnoise2(x * 8, y * 8, seed + 3) * 0.28 + vnoise2(x * 20, y * 20, seed + 7) * 0.1;
  const F = []; for (let j = 0; j <= M; j++) { F[j] = []; for (let i = 0; i <= N; i++) F[j][i] = f(i / N, j / N); }
  const levels = [0.38, 0.44, 0.5, 0.56, 0.62, 0.68];
  const out = levels.map((lv) => {
    const segs = [];
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const a = F[j][i], b = F[j][i + 1], cc = F[j + 1][i + 1], d = F[j + 1][i];
      const pts = [];
      const e = (v0, v1, x0, y0, x1, y1) => { if ((v0 < lv) !== (v1 < lv)) { const t = (lv - v0) / (v1 - v0); pts.push([lerp(x0, x1, t) / N, lerp(y0, y1, t) / M]); } };
      e(a, b, i, j, i + 1, j); e(b, cc, i + 1, j, i + 1, j + 1); e(d, cc, i, j + 1, i + 1, j + 1); e(a, d, i, j, i, j + 1);
      if (pts.length >= 2) segs.push(pts[0], pts[1]);
      if (pts.length === 4) segs.push(pts[2], pts[3]);
    }
    return { lv, segs };
  });
  const res = { levels: out, land: F, N, M };
  mapCache.set(key, res);
  return res;
}

def("map", {
  label: "Map grid", group: "Navigation", w: 1000, h: 640, color: "vector",
  props: { place: "SECTOR 7", tx: 0.62, ty: 0.45, zoom: 0.6 },
  fields: [
    { key: "place", label: "Place" },
    { key: "tx", label: "Target X", kind: "number", min: 0, max: 1, step: 0.01 },
    { key: "ty", label: "Target Y", kind: "number", min: 0, max: 1, step: 0.01 },
    { key: "zoom", label: "Zoom", kind: "number", min: 0, max: 2, step: 0.05 },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const t = stepT(c, lt);
    const tx = (+p.tx || 0.5) * w, ty = (+p.ty || 0.5) * h;
    const z = 1 + (+p.zoom || 0) * easeInOut(t / 7);
    g.save();
    g.beginPath(); g.rect(0, 0, w, h); g.clip();
    const img = c.image("map");
    g.translate(tx, ty); g.scale(z, z); g.translate(-tx, -ty);
    if (img) { g.globalAlpha = c.a * 0.55; g.drawImage(treated(c, img, w, h), 0, 0, w, h); g.globalAlpha = c.a; }
    const map = contourMap(w, h, c.seed % 97);
    const build = clamp(t / 1.2);
    map.levels.forEach((L, li) => {
      const coast = L.lv === 0.5;
      g.strokeStyle = coast ? c.col : hexA(c.col, 0.22 + li * 0.05);
      g.lineWidth = (coast ? D.line.stroke : D.line.hair) / z;
      g.beginPath();
      const n = Math.floor(L.segs.length / 2 * build) * 2;
      for (let i = 0; i < n; i += 2) { g.moveTo(L.segs[i][0] * w, L.segs[i][1] * h); g.lineTo(L.segs[i + 1][0] * w, L.segs[i + 1][1] * h); }
      g.stroke();
    });
    // graticule
    g.strokeStyle = hexA(P.dim, 0.4); g.lineWidth = D.line.hair / z;
    g.beginPath();
    for (let i = 1; i < 10; i++) { g.moveTo(w * i / 10, 0); g.lineTo(w * i / 10, h); }
    for (let j = 1; j < 7; j++) { g.moveTo(0, h * j / 7); g.lineTo(w, h * j / 7); }
    g.stroke();
    g.restore();
    for (let i = 1; i < 10; i++) say(c, `${(12 + i * 0.25).toFixed(2)}E`, w * i / 10 + 4, 16, { size: 11, color: P.dim });
    for (let j = 1; j < 7; j++) say(c, `${(48 - j * 0.25).toFixed(2)}N`, 4, h * j / 7 - 4, { size: 11, color: P.dim });
    g.strokeStyle = hexA(P.dim, 0.7); g.lineWidth = D.line.hair; g.strokeRect(0.5, 0.5, w - 1, h - 1);
    say(c, c.txt(p.place), 12, h - 12, { size: 16, color: c.col });
    say(c, "SCALE 1:" + fmtNum(250000 / z, 0), w - 12, h - 12, { size: 13, color: P.dim, align: "right" });
  },
});

def("lock", {
  label: "Target lock", group: "Scanners", w: 1000, h: 640, color: "mark",
  props: { name: "TARGET", sub: "52.37N 4.89E", tx: 0.62, ty: 0.45, lockAt: 4 },
  fields: [
    { key: "name", label: "Target" },
    { key: "sub", label: "Detail" },
    { key: "tx", label: "Target X", kind: "number", min: 0, max: 1, step: 0.01 },
    { key: "ty", label: "Target Y", kind: "number", min: 0, max: 1, step: 0.01 },
    { key: "lockAt", label: "Lock at (s)", kind: "number", min: 0, max: 20, step: 0.1 },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const t = stepT(c, lt);
    const lockAt = +p.lockAt || 4;
    const TX = (+p.tx || 0.5) * w, TY = (+p.ty || 0.5) * h;
    const k = easeInOut(clamp(t / lockAt));
    const locked = t >= lockAt;
    const wander = (1 - k) * 0.9;
    const x = TX + vnoise(t * 0.6, c.seed) * w * 0.25 * wander;
    const y = TY + vnoise(t * 0.5, c.seed + 4) * h * 0.25 * wander;
    const half = lerp(Math.min(w, h) * 0.3, 46, k);
    g.strokeStyle = locked ? c.col : hexA(c.col, 0.85); g.lineWidth = D.line.mark;
    ticks(c, x - half, y - half, half * 2, half * 2, Math.max(14, half * 0.35));
    g.beginPath(); cross(g, x, y, locked ? 12 : 7, "+"); g.stroke();
    // search crosshair lines across the box
    g.strokeStyle = hexA(P.dim, 0.5); g.lineWidth = D.line.hair;
    g.setLineDash([4, 8]);
    line(g, 0, y, x - half - 10, y); line(g, x + half + 10, y, w, y);
    line(g, x, 0, x, y - half - 10); line(g, x, y + half + 10, x, h);
    g.setLineDash([]);
    const sub = c.txt(p.sub);
    if (!locked) {
      if (Math.floor(t * 3) % 2 === 0) say(c, "SEARCHING", x + half + 12, y - half + 14, { size: 14, color: c.col });
      // digits tick until the lock
      const scr = sub.replace(/\d/g, (d, i) => String(Math.floor(hash1(Math.floor(t * 12) + i * 7.3) * 10)));
      say(c, scr, x + half + 12, y - half + 36, { size: 14, color: P.dim });
      return;
    }
    // locked: a leader to the name plate
    const lk = easeOut((t - lockAt) / 0.35);
    const px = Math.min(w - 380, x + 110), py = Math.max(70, y - 130);
    g.strokeStyle = c.col; g.lineWidth = D.line.hair;
    g.beginPath(); g.moveTo(x + half * 0.7, y - half * 0.7); g.lineTo(lerp(x + half * 0.7, px, lk), lerp(y - half * 0.7, py, lk)); g.lineTo(lerp(x + half * 0.7, px + 300, lk), lerp(y - half * 0.7, py, lk)); g.stroke();
    if (lk < 1) return;
    const name = c.txt(p.name);
    const ns = fit(c, name, "display", 34, 360);
    say(c, name, px, py - 14, { role: "display", size: ns, color: P.signal });
    say(c, sub, px, py + 28, { size: 16, color: P.dim });
    const blink = t - lockAt < 1.2 ? Math.floor((t - lockAt) * 6) % 2 : 0;
    if (!blink) {
      const lw = measure(c, "LOCKED", "data", 15) + 16;
      g.fillStyle = c.col; g.fillRect(px, py + 40, lw, 26);
      say(c, "LOCKED", px + 8, py + 59, { size: 15, color: D.shape.pane === "box" ? P.bg : P.fieldInk });
    }
  },
});

// ---------------------------------------------------------- countdown --

def("countdown", {
  label: "Countdown", group: "Timing", w: 560, h: 140, color: "signal",
  props: { label: "COUNTDOWN", minutes: "45", mode: "down", align: "right", size: 96 },
  fields: [
    { key: "label", label: "Label" },
    { key: "minutes", label: "Minutes" },
    { key: "mode", label: "Mode", kind: "select", options: [["down", "Count down"], ["up", "Count up"]] },
    { key: "align", label: "Align", kind: "select", options: [["left", "Left"], ["center", "Center"], ["right", "Right"]] },
    // the digits fill the box: resize the element to change their size
  ],
  draw(c) {
    const { g, el, w, h, P, D } = c, p = el.props;
    const mins = parseFloat(c.txt(String(p.minutes))) || 0;
    const clock = c.wall != null ? c.wall : c.lt;
    const sec = p.mode === "up" ? mins * 60 + clock : mins * 60 - clock;
    const s = (D.shape.pane === "box" ? (p.mode === "up" ? "+" : "-") : "") + hms(sec);
    const al = p.align === "right" || p.align === "center" ? p.align : "left";
    const X = al === "right" ? w : al === "center" ? w / 2 : 0;
    say(c, c.txt(p.label), X, 18, { size: 15, color: P.dim, align: al });
    if (D.type.clock === "segment") {
      // a seven-segment clock, unlit segments faintly showing
      const room = h - (p.ticker === false ? 0 : 14) - 40;
      const H = Math.max(8, Math.min(room, (w * 0.98) / segWidth(s, 1), (+p.size || 96) * 1.15));
      segText(g, s, X, 34 + H, H, al, c.col);
    } else {
    let size = fit(c, "00:00:00", "display", +p.size || 96, w);
    size = fitPx(c, "display", size, (h - (p.ticker === false ? 0 : 14) - 34) / 0.86);
    const { px } = setFont(c, "display", size);
    const base = Math.min(h - 14, 34 + px * 0.86);
    sayNum(c, s, X, base, { size, align: al });
    }
    if (p.ticker === false) return;
    // seconds ticker
    g.strokeStyle = hexA(P.dim, 0.6); g.lineWidth = D.line.hair;
    const frac = ((sec % 60) + 60) % 60 / 60;
    const tw = Math.min(w, 300), x0 = al === "right" ? w - tw : al === "center" ? (w - tw) / 2 : 0;
    line(g, x0, h - 4, x0 + tw, h - 4);
    g.fillStyle = c.col; g.fillRect(x0 + tw * (p.mode === "up" ? frac : 1 - frac) - 1, h - 10, 3, 12);
  },
});

// Seven-segment digits (Siren's clocks): slanted bars, unlit ones faint.
// H: digit height. Widths in units of H.
const SEG = { 0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg", "-": "g" };
const segAdv = (ch) => (ch === ":" || ch === "." ? 0.3 : 0.66);
export const segWidth = (s, H) => [...s].reduce((a, ch) => a + segAdv(ch), 0) * H - 0.12 * H;
export function segText(g, s, x, base, H, align, col) {
  const tw = segWidth(s, H), t = H * 0.11, k = 0.1;
  let lx = align === "right" ? x - tw : align === "center" ? x - tw / 2 : x;
  const lit = new Path2D(), off = new Path2D();
  const sk = (px, py) => [px + (base - py) * k, py];
  const poly = (path, pts) => { pts.forEach(([px, py], i) => { const [X, Y] = sk(px, py); i ? path.lineTo(X, Y) : path.moveTo(X, Y); }); path.closePath(); };
  const hs = (path, x0, x1, y) => poly(path, [[x0, y], [x0 + t / 2, y - t / 2], [x1 - t / 2, y - t / 2], [x1, y], [x1 - t / 2, y + t / 2], [x0 + t / 2, y + t / 2]]);
  const vs = (path, xx, y0, y1) => poly(path, [[xx, y0], [xx + t / 2, y0 + t / 2], [xx + t / 2, y1 - t / 2], [xx, y1], [xx - t / 2, y1 - t / 2], [xx - t / 2, y0 + t / 2]]);
  for (const ch of s) {
    const dw = H * 0.54;
    if (ch === ":" || ch === ".") {
      const cx = lx + H * 0.06;
      const dots = ch === ":" ? [base - H * 0.3, base - H * 0.72] : [base - t / 2];
      for (const yy of dots) poly(lit, [[cx, yy - t / 2], [cx + t, yy - t / 2], [cx + t, yy + t / 2], [cx, yy + t / 2]]);
    } else {
      const on = SEG[ch] || "";
      const L = lx + t / 2, R = lx + dw - t / 2, T = base - H + t / 2, B = base - t / 2, M = (T + B) / 2, q = t * 0.62;
      const parts = { a: [hs, L + q, R - q, T], g: [hs, L + q, R - q, M], d: [hs, L + q, R - q, B], f: [vs, L, T + q, M - q], b: [vs, R, T + q, M - q], e: [vs, L, M + q, B - q], c: [vs, R, M + q, B - q] };
      for (const [id, [fn, a1, a2, a3]] of Object.entries(parts)) fn(on.includes(id) ? lit : off, a1, a2, a3);
    }
    lx += segAdv(ch) * H;
  }
  g.fillStyle = hexA(col, 0.09); g.fill(off);
  g.fillStyle = col; g.fill(lit);
  return tw;
}

// -------------------------------------------------------------- image --

const treatCache = new Map();
// Dialect treatment of a picture: Mission a teal duotone; Cathode a dithered raster.
// Cover crop that keeps a focus point (0..1) as central as the image allows
export function coverFit(iw, ih, w, h, fx = 0.5, fy = 0.5) {
  const k = Math.max(w / iw, h / ih), dw = iw * k, dh = ih * k;
  return { k, ox: clamp(w / 2 - fx * dw, w - dw, 0), oy: clamp(h / 2 - fy * dh, h - dh, 0) };
}
export function treated(c, img, w, h, focus) {
  const f = focus || { x: 0.5, y: 0.5 };
  const P = c.P;
  // the palette is in the key: a new phosphor or scheme recolors the picture
  const key = `${img.__id}|${c.D.name}|${P.signal}|${Math.round(w)}x${Math.round(h)}|${f.x.toFixed(3)},${f.y.toFixed(3)}`;
  if (treatCache.has(key)) return treatCache.get(key);
  if (treatCache.size > 24) treatCache.clear();
  if (c.D.shape.image === "halftone") { const out = halftone(img, w, h, f, P); treatCache.set(key, out); return out; }
  const dither = c.D.shape.image === "dither";
  const sw = Math.max(8, Math.round(w / (dither ? 5 : 2))), sh = Math.max(8, Math.round(h / (dither ? 5 : 2)));
  const cv = document.createElement("canvas"); cv.width = sw; cv.height = sh;
  const x = cv.getContext("2d", { willReadFrequently: true });
  const cf = coverFit(img.width, img.height, sw, sh, f.x, f.y);
  x.drawImage(img, cf.ox, cf.oy, img.width * cf.k, img.height * cf.k);
  const d = x.getImageData(0, 0, sw, sh), a = d.data;
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const lo = rgb(dither ? P.bg : P.deepLo), hi = rgb(dither ? P.signal : P.vector), mid = rgb(dither ? P.dim : P.glassHi);
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let i = 0; i < a.length; i += 4) {
    let l = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 255;
    const px = (i / 4) % sw, py = Math.floor(i / 4 / sw);
    if (dither) {
      l = clamp((l - 0.08) * 1.25);
      const lv = Math.floor(l * 4 + bayer[(py % 4) * 4 + (px % 4)] / 16);
      const q = clamp(lv / 4);
      const A = q < 0.5 ? lo : mid, B = q < 0.5 ? mid : hi, u = q < 0.5 ? q * 2 : (q - 0.5) * 2;
      a[i] = A[0] + (B[0] - A[0]) * u; a[i + 1] = A[1] + (B[1] - A[1]) * u; a[i + 2] = A[2] + (B[2] - A[2]) * u;
    } else {
      l = Math.pow(clamp(l * 1.1), 1.2);
      const scan = py % 2 ? 0.86 : 1;
      const A = l < 0.5 ? lo : mid, B = l < 0.5 ? mid : hi, u = l < 0.5 ? l * 2 : (l - 0.5) * 2;
      a[i] = (A[0] + (B[0] - A[0]) * u) * scan; a[i + 1] = (A[1] + (B[1] - A[1]) * u) * scan; a[i + 2] = (A[2] + (B[2] - A[2]) * u) * scan;
    }
  }
  x.putImageData(d, 0, 0);
  const out = document.createElement("canvas"); out.width = Math.round(w); out.height = Math.round(h);
  const o = out.getContext("2d");
  o.imageSmoothingEnabled = !dither;
  o.drawImage(cv, 0, 0, out.width, out.height);
  treatCache.set(key, out);
  return out;
}

// Siren: a print halftone in the wall's color, dots on a staggered grid,
// two inks (dim for shadows, signal for light). Two fills in all.
function halftone(img, w, h, f, P) {
  const cell = Math.max(5, Math.round(Math.min(w, h) / 70));
  const sw = Math.max(4, Math.ceil(w / cell)), sh = Math.max(4, Math.ceil(h / cell));
  const cv = document.createElement("canvas"); cv.width = sw; cv.height = sh;
  const x = cv.getContext("2d", { willReadFrequently: true });
  const cf = coverFit(img.width, img.height, sw, sh, f.x, f.y);
  x.drawImage(img, cf.ox, cf.oy, img.width * cf.k, img.height * cf.k);
  const a = x.getImageData(0, 0, sw, sh).data;
  const out = document.createElement("canvas"); out.width = Math.round(w); out.height = Math.round(h);
  const o = out.getContext("2d");
  o.fillStyle = P.bg; o.fillRect(0, 0, out.width, out.height);
  const lo = new Path2D(), hi = new Path2D();
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
    const n = (j * sw + i) * 4;
    const l = Math.pow(clamp(((a[n] * 0.3 + a[n + 1] * 0.59 + a[n + 2] * 0.11) / 255 - 0.06) * 1.2), 0.9);
    const r = cell * 0.62 * Math.sqrt(l);
    if (r < 0.5) continue;
    const cx = (i + 0.5 + (j % 2) * 0.5) * cell, cy = (j + 0.5) * cell;
    const pth = l > 0.45 ? hi : lo;
    pth.moveTo(cx + r, cy); pth.arc(cx, cy, r, 0, Math.PI * 2);
  }
  o.fillStyle = P.dim; o.fill(lo);
  o.fillStyle = P.signal; o.fill(hi);
  return out;
}

def("image", {
  label: "Image", group: "Scanners", w: 360, h: 360, color: "signal",
  props: { slot: "image", label: "", emblem: false },
  fields: [
    // the picture itself is chosen with the photo drop in the inspector
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const img = c.image(p.slot);
    const t = stepT(c, lt);
    if (!img) {
      g.strokeStyle = c.col; g.lineWidth = D.line.stroke;
      if (p.emblem) {
        // a default station emblem so the template reads finished without a logo
        const r = Math.min(w, h) / 2 - 6, cx = w / 2, cy = h / 2, k = easeOut(t / 0.9);
        g.beginPath(); g.arc(cx, cy, r * k, 0, Math.PI * 2); g.moveTo(cx + r * 0.62 * k, cy); g.arc(cx, cy, r * 0.62 * k, 0, Math.PI * 2); g.stroke();
        g.lineWidth = D.line.hair; g.beginPath();
        for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; g.moveTo(cx + Math.cos(a) * r * 0.66 * k, cy + Math.sin(a) * r * 0.66 * k); g.lineTo(cx + Math.cos(a) * r * (i % 4 ? 0.74 : 0.82) * k, cy + Math.sin(a) * r * (i % 4 ? 0.74 : 0.82) * k); }
        g.stroke();
        g.lineWidth = D.line.stroke; g.beginPath(); cross(g, cx, cy, r * 0.3 * k, "+"); g.stroke();
        return;
      }
      g.strokeStyle = hexA(c.col, 0.5); g.lineWidth = D.line.hair;
      ticks(c, 0, 0, w, h, 18);
      g.beginPath(); cross(g, w / 2, h / 2, 14, "+"); g.stroke();
      say(c, "NO SIGNAL", w / 2, h / 2 + 40, { size: 14, color: P.dim, align: "center" });
      return;
    }
    const pic = treated(c, img, w, h);
    const k = D.motion.on !== "step" ? easeOut(t / 0.9) : clamp(Math.floor(t * 12) / 10);
    const rh = Math.round(h * k);
    g.drawImage(pic, 0, 0, w, rh, 0, 0, w, rh);
    if (k < 1) { g.fillStyle = c.col; g.fillRect(0, rh - 2, w, 3); }
    g.strokeStyle = hexA(c.col, 0.8); g.lineWidth = D.line.hair;
    ticks(c, -8, -8, w + 16, h + 16, 18);
    if (p.label) say(c, c.txt(p.label), 0, h + 30, { size: 14, color: P.dim });
  },
});

// ------------------------------------------------------------ weather --

export const WMO = (code) => {
  if (code == null) return ["clear", "NO DATA"];
  if (code === 0) return ["clear", "Clear sky"];
  if (code <= 2) return ["partly", "Partly cloudy"];
  if (code === 3) return ["cloud", "Overcast"];
  if (code <= 48) return ["fog", "Fog"];
  if (code <= 57) return ["rain", "Drizzle"];
  if (code <= 67) return ["rain", "Rain"];
  if (code <= 77) return ["snow", "Snow"];
  if (code <= 82) return ["rain", "Rain showers"];
  if (code <= 86) return ["snow", "Snow showers"];
  return ["storm", "Thunderstorm"];
};

function weatherGlyph(c, kind, x, y, s) {
  const { g, D } = c;
  g.lineWidth = D.line.stroke; g.strokeStyle = c.col; g.lineCap = "round";
  const cloud = (ox, oy, k) => {
    g.beginPath();
    g.moveTo(ox - s * 0.42 * k, oy + s * 0.18 * k);
    g.arc(ox - s * 0.24 * k, oy + s * 0.02 * k, s * 0.17 * k, Math.PI * 0.6, Math.PI * 1.55);
    g.arc(ox + s * 0.02 * k, oy - s * 0.08 * k, s * 0.24 * k, Math.PI * 1.15, Math.PI * 1.95);
    g.arc(ox + s * 0.28 * k, oy + s * 0.04 * k, s * 0.15 * k, Math.PI * 1.5, Math.PI * 0.5);
    g.lineTo(ox - s * 0.42 * k, oy + s * 0.19 * k);
    g.stroke();
  };
  const sun = (ox, oy, r) => {
    g.beginPath(); g.arc(ox, oy, r, 0, Math.PI * 2);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.moveTo(ox + Math.cos(a) * r * 1.5, oy + Math.sin(a) * r * 1.5); g.lineTo(ox + Math.cos(a) * r * 2.05, oy + Math.sin(a) * r * 2.05); }
    g.stroke();
  };
  if (kind === "clear") sun(x, y, s * 0.2);
  else if (kind === "partly") { sun(x - s * 0.16, y - s * 0.12, s * 0.13); cloud(x + s * 0.06, y + s * 0.06, 0.85); }
  else if (kind === "fog") { g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(x - s * 0.4 + (i % 2) * 8, y - s * 0.2 + i * s * 0.14); g.lineTo(x + s * 0.4 - (i % 2) * 8, y - s * 0.2 + i * s * 0.14); } g.stroke(); }
  else {
    cloud(x, y - s * 0.08, 1);
    g.beginPath();
    if (kind === "rain") for (let i = 0; i < 3; i++) { const ox = x - s * 0.2 + i * s * 0.2; g.moveTo(ox, y + s * 0.22); g.lineTo(ox - 5, y + s * 0.38); }
    if (kind === "snow") for (let i = 0; i < 3; i++) { const ox = x - s * 0.2 + i * s * 0.2; g.moveTo(ox + 2, y + s * 0.3); g.arc(ox, y + s * 0.3, 2, 0, Math.PI * 2); }
    if (kind === "storm") { g.moveTo(x + 4, y + s * 0.16); g.lineTo(x - 6, y + s * 0.32); g.lineTo(x + 4, y + s * 0.32); g.lineTo(x - 6, y + s * 0.48); }
    g.stroke();
  }
  g.lineCap = "butt";
}

def("weather", {
  label: "Weather card", group: "Data", w: 540, h: 180, color: "signal",
  props: { slot: 0, caption: "ORIGIN", highlight: false },
  fields: [
    { key: "caption", label: "Caption" },
    { key: "slot", label: "Location slot", kind: "number", min: 0, max: 2, step: 1 },
    { key: "highlight", label: "Highlight", kind: "toggle" },
  ],
  draw(c) {
    const { g, el, w, P, D, lt } = c, p = el.props;
    // the caption sits inside the box, on its own line above the card, so
    // stacked cards never crowd each other's captions
    const cap = c.txt(p.caption || ""), top = cap ? Math.min(30, c.h * 0.2) : 0, h = c.h - top;
    const wd = weatherFor(c, p.slot) || {};
    const t = stepT(c, lt);
    const hl = !!p.highlight;
    const box = D.shape.pane === "box";
    if (cap) say(c, cap, 0, top - 10, { size: 14, color: hl ? c.col : P.dim });
    g.save(); g.translate(0, top);
    try { drawCard(); } finally { g.restore(); }
    function drawCard() {
    const ink = hl && !box ? P.fieldInk : c.col;
    const left = Math.min(220, w * 0.38);
    if (hl && !box) { g.fillStyle = P.fieldHi; rrect(g, 0, 0, left, h, 6); g.fill(); }
    g.strokeStyle = hl ? c.col : hexA(c.col, 0.45); g.lineWidth = hl && box ? D.line.rule : D.line.hair;
    if (box) { g.strokeRect(1, 1, w - 2, h - 2); if (hl) g.strokeRect(6, 6, w - 12, h - 12); line(g, left, 0, left, h); }
    else { rrect(g, 0.5, 0.5, w - 1, h - 1, 6); g.stroke(); line(g, left, 0, left, h); }
    const name = (wd.name || "—").toUpperCase();
    const ns = fit(c, name, "display", 22, left - 36);
    const cc = { ...c, col: ink };
    say(cc, typed(c, name, t, 0), 18, h * 0.44, { role: "display", size: ns });
    say(cc, (wd.country || "").toUpperCase(), 18, h * 0.44 + Math.min(32, h * 0.24), { size: Math.min(15, h * 0.11), alpha: 0.75 });
    if (wd.live === false && h > 130) say(cc, "SAMPLE DATA", 18, h - 14, { size: 11, alpha: 0.6 });
    if (t < 0.3) return;
    const [kind, desc] = WMO(wd.code);
    weatherGlyph(c, kind, left + h * 0.42, h * 0.46, h * 0.5);
    const k = easeOut((t - 0.3) / 1.2);
    const tx = left + h * 0.84;
    const hi = wd.hi != null ? Math.round(wd.hi * k) + "°" : "--";
    const lo = wd.lo != null ? Math.round(wd.lo * k) + "°" : "--";
    const big = fit(c, "-00°", "display", 42, (w - tx) * 0.5);
    const hw = sayNum(c, hi, tx, h * 0.64, { size: big });
    const sx = tx + Math.max(hw, measure(c, "00°", "display", big)) + 10;
    say(c, "/", sx, h * 0.64, { size: big * 0.6, color: P.dim, role: "display" });
    const lx = sx + measure(c, "/", "display", big * 0.6) + 10;
    sayNum(c, lo, lx, h * 0.64, { size: big * 0.6, color: P.dim });
    say(c, "DAY", tx, h * 0.26, { size: 11, color: P.dim });
    say(c, "NIGHT", lx, h * 0.26, { size: 11, color: P.dim });
    say(c, c.txt(desc), tx, h * 0.86, { size: 14, color: P.dim });
    }
  },
});

// -------------------------------------------------------------- lamps --

def("lamps", {
  label: "Indicator keys", group: "Borders", w: 520, h: 36, color: "signal",
  props: { count: 8 },
  fields: [{ key: "count", label: "Keys", kind: "number", min: 1, max: 32, step: 1 }],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c;
    const n = +el.props.count || 8;
    const s = Math.min(h, (w / n) * 0.62);
    const gap = (w - n * s) / Math.max(1, n - 1);
    const t = stepT(c, lt);
    const on = [], off = [];
    for (let i = 0; i < n; i++) {
      if (t < i * 0.05) continue;
      const lit = hash1(c.seed + i * 4.7 + Math.floor((t + i * 0.37) / 2.3) * 13.1) > 0.55;
      (lit ? on : off).push(i * (s + gap));
    }
    const y = (h - s) / 2;
    if (D.shape.pane === "glass") {
      if (el.props.frame !== false) { g.strokeStyle = hexA(P.dim, 0.35); g.lineWidth = D.line.hair; g.strokeRect(-12, -7, w + 24, h + 14); }
      g.fillStyle = hexA(P.faint, 0.6); for (const x of off) { rrect(g, x, y, s, s, 2); g.fill(); }
      g.fillStyle = P.lamp; for (const x of on) { rrect(g, x, y, s, s, 2); g.fill(); }
      g.fillStyle = hexA(P.signal, 0.45); for (const x of on) g.fillRect(x + s * 0.22, y + s * 0.22, s * 0.56, s * 0.56);
    } else {
      g.fillStyle = c.col; for (const x of on) g.fillRect(x, y, s, s);
      g.strokeStyle = P.dim; g.lineWidth = D.line.hair; for (const x of off) g.strokeRect(x + 1, y + 1, s - 2, s - 2);
    }
  },
});

// --------------------------------------------------------------- scan --

// A stand-in subject so Scan reads finished before a photo is dropped in:
// a lumpy mineral specimen, lit from the upper left.
let specimen = null;
function sampleSpecimen() {
  if (specimen) return specimen;
  const S = 512, cv = document.createElement("canvas"); cv.width = cv.height = S;
  const x = cv.getContext("2d", { willReadFrequently: true }) /* read back by treated() */;
  const d = x.createImageData(S, S), a = d.data;
  const craters = Array.from({ length: 7 }, (_, k) => [(hash1(k * 3.3) - 0.5) * 1.1, (hash1(k * 7.1) - 0.5) * 1.1, 0.07 + hash1(k * 1.9) * 0.12]);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const u = (i / S - 0.5) * 2.2, v = (j / S - 0.52) * 2.2;
    const ang = Math.atan2(v, u);
    const R = 0.72 + vnoise(ang * 2.2 + 9, 3) * 0.08 + vnoise(ang * 6 + 2, 5) * 0.03;
    const r = Math.hypot(u, v) / R;
    let l = 0.04 + vnoise2(i / 40, j / 40, 2) * 0.03;
    if (r < 1) {
      const nz = Math.sqrt(1 - r * r), nx = u / R, ny = v / R;
      const lam = Math.max(0, -nx * 0.55 - ny * 0.6 + nz * 0.58);
      const tex = vnoise2(i / 18, j / 18, 7) * 0.5 + vnoise2(i / 6, j / 6, 9) * 0.25;
      let crater = 0;
      for (let k = 0; k < 7; k++) { const [cx, cy, cr] = craters[k]; const q = Math.hypot(u - cx, v - cy) / cr; if (q < 1) crater += (q - 0.7) * 0.5 * (1 - q); }
      l = 0.08 + lam * 0.85 * (0.75 + tex * 0.5) + crater;
    }
    const n = (j * S + i) * 4; const c8 = clamp(l) * 255;
    a[n] = c8; a[n + 1] = c8 * 0.97; a[n + 2] = c8 * 0.92; a[n + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  cv.__id = "specimen";
  return (specimen = cv);
}


// ---- Scan with real image understanding (results from vision.js)
const FACE_SETS = ["oval", "leye", "reye", "lbrow", "rbrow", "lips"];
function visionSweep(c, V, mx, my, sk, h, box) {
  const { g, P } = c, gy = h * sk;
  if (V.kind === "face") {
    // landmark points, every second one, as the sweep line passes them
    const dots = new Path2D(), s = box ? 3 : 2.2;
    for (let i = 0; i < V.points.length; i += 2) {
      const y = my(V.points[i][1]); if (y > gy) continue;
      const x = mx(V.points[i][0]);
      if (box) dots.rect(Math.round(x) - 1.5, Math.round(y) - 1.5, s, s); else { dots.moveTo(x + s / 2, y); dots.arc(x, y, s / 2, 0, Math.PI * 2); }
    }
    g.fillStyle = hexA(c.col, 0.85); g.fill(dots);
  } else {
    // the subject's edge contour, drawn down the image with the sweep
    g.strokeStyle = hexA(P.vector || c.col, 0.9); g.lineWidth = c.D.line.stroke;
    g.beginPath();
    let pen = false;
    for (const [nx, ny] of [...V.contour, V.contour[0]]) {
      const x = mx(nx), y = my(ny);
      if (y > gy) { pen = false; continue; }
      if (pen) g.lineTo(x, y); else g.moveTo(x, y);
      pen = true;
    }
    g.stroke();
  }
}
function measureLine(c, x0, y0, x1, y1, label, k) {
  const { g, P, D } = c;
  const xe = lerp(x0, x1, k), ye = lerp(y0, y1, k);
  g.strokeStyle = P.mark; g.lineWidth = D.line.hair;
  const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * 7, ny = Math.cos(a) * 7;
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(xe, ye);
  g.moveTo(x0 - nx, y0 - ny); g.lineTo(x0 + nx, y0 + ny);
  if (k >= 1) { g.moveTo(x1 - nx, y1 - ny); g.lineTo(x1 + nx, y1 + ny); }
  g.stroke();
  if (k >= 1) say(c, label, (x0 + x1) / 2 + nx * 2.2, (y0 + y1) / 2 + ny * 2.2 + 5, { size: 13, color: P.mark, align: "center" });
}
function visionLocked(c, V, mx, my, lt, w, h, box) {
  const { g, P, D } = c;
  const k = easeOut(clamp(lt / 0.6));
  if (V.kind === "face") {
    // the face's features traced as line work
    g.strokeStyle = hexA(c.col, 0.75 * k); g.lineWidth = D.line.hair;
    g.beginPath();
    for (const set of FACE_SETS) for (const [a, b] of V.lines[set] || []) {
      const p = V.points[a], q = V.points[b];
      g.moveTo(mx(p[0]), my(p[1])); g.lineTo(mx(q[0]), my(q[1]));
    }
    g.stroke();
    const K = V.keys, pt = (i) => [mx(V.points[i][0]), my(V.points[i][1])];
    const m = clamp((lt - 0.3) / 0.5);
    if (m > 0) {
      const [lx, ly] = pt(K.leye), [rx, ry] = pt(K.reye);
      measureLine(c, lx, ly, rx, ry, "IPD 63.0 MM", m);
      const [ax, ay] = pt(K.lcheek), [bx, by] = pt(K.rcheek);
      measureLine(c, ax, ay + 30, bx, by + 30, `${fmtNum(V.measure.width, 1)} MM`, clamp((lt - 0.6) / 0.5));
      const [tx, ty] = pt(K.brow), [cx, cy] = pt(K.chin);
      measureLine(c, Math.max(tx, cx) + 60, ty, Math.max(tx, cx) + 60, cy, `${fmtNum(V.measure.height, 1)} MM`, clamp((lt - 0.9) / 0.5));
    }
    // ID-match sequence: candidate records flick past, then one locks
    const it = lt - 0.5;
    if (it > 0) {
      const done = it > 1.8, pw = 250, px = w - pw - 18, py = 18;
      g.fillStyle = hexA(P.bg, 0.78); g.fillRect(px, py, pw, 92);
      g.strokeStyle = hexA(c.col, 0.6); g.lineWidth = D.line.hair; g.strokeRect(px + 0.5, py + 0.5, pw, 92);
      say(c, "ID MATCH", px + 14, py + 24, { size: 13, color: P.dim });
      const n = done ? 0 : Math.floor(it * 14);
      const id = done ? "REC 0001-" + String(c.seed % 1000).padStart(3, "0") : "REC " + String(Math.floor(hash1(n + c.seed) * 9000) + 1000) + "-" + String(Math.floor(hash1(n * 3.1) * 900) + 100);
      const pc = done ? 97.2 : 40 + 55 * clamp(it / 1.8) * (0.85 + 0.15 * hash1(n * 7.7));
      say(c, id, px + 14, py + 52, { size: 17, color: done ? c.col : P.dim });
      say(c, fmtNum(pc, 1) + "%", px + pw - 14, py + 52, { size: 17, color: done ? P.mark : P.dim, align: "right" });
      g.fillStyle = hexA(done ? P.mark : c.col, 0.8); g.fillRect(px + 14, py + 68, (pw - 28) * pc / 100, box ? 6 : 3);
      if (done) say(c, "CONFIRMED", px + 14, py + 86, { size: 11, color: P.mark });
    }
  } else {
    // dominant colors as swatches with their hex codes
    const sw = 26, x0 = 18, y0 = 18;
    V.colors.slice(0, 5).forEach((col, i) => {
      if (lt < 0.2 + i * 0.12) return;
      const y = y0 + i * (sw + 8);
      // Cathode is monochrome: a color reads as its brightness in phosphor
      const n = parseInt(col.hex.slice(1), 16), lum = (((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255;
      g.fillStyle = box ? hexA(c.col, 0.15 + 0.85 * lum) : col.hex; g.fillRect(x0, y, sw, sw);
      g.strokeStyle = hexA(c.col, 0.6); g.lineWidth = D.line.hair; g.strokeRect(x0 + 0.5, y + 0.5, sw, sw);
      g.fillStyle = hexA(P.bg, 0.7); g.fillRect(x0 + sw + 6, y + 4, 118, 18);
      say(c, col.hex.toUpperCase() + "  " + Math.round(col.share * 100) + "%", x0 + sw + 12, y + 18, { size: 12, color: P.signal });
    });
  }
}

def("scan", {
  label: "Scanner", group: "Scanners", w: 900, h: 760, color: "signal",
  props: { slot: "photo", verdict: "MATCH", m1: "W 412.6", m2: "H 288.1", tx: 0.5, ty: 0.5, tw: 0.58, th: 0.64, lockAt: 2.8 },
  fields: [
    { key: "verdict", label: "Verdict" },
    { key: "m1", label: "Width label" },
    { key: "m2", label: "Height label" },
    { key: "tx", label: "Focus X", kind: "number", min: 0, max: 1, step: 0.01 },
    { key: "ty", label: "Focus Y", kind: "number", min: 0, max: 1, step: 0.01 },
    { key: "tw", label: "Focus width", kind: "number", min: 0.1, max: 1, step: 0.01 },
    { key: "th", label: "Focus height", kind: "number", min: 0.1, max: 1, step: 0.01 },
    { key: "lockAt", label: "Lock at (s)", kind: "number", min: 0, max: 20, step: 0.1 },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const t = stepT(c, lt);
    const box = D.shape.pane === "box";
    const real = c.image(p.slot);
    const img = real || sampleSpecimen();
    // a dropped photo is really analysed (vision.js): a face gets landmarks,
    // anything else a contour, colors and size. The sample stays scripted.
    const V = real ? visionFor(real) : null;
    // the crop follows the subject (a face sits a little above center)
    const focus = V ? { x: V.box.x + V.box.w / 2, y: V.box.y + V.box.h * (V.kind === "face" ? 0.45 : 0.5) } : null;
    const pic = treated(c, img, w, h, focus);
    const cf = coverFit(img.width, img.height, w, h, focus ? focus.x : 0.5, focus ? focus.y : 0.5);
    const mapX = (nx) => cf.ox + nx * img.width * cf.k, mapY = (ny) => cf.oy + ny * img.height * cf.k;
    // picture rasters in
    const k = D.motion.on !== "step" ? easeOut(t / 0.9) : clamp(Math.floor(t * 12) / 10);
    const rh = Math.round(h * k);
    g.drawImage(pic, 0, 0, w, rh, 0, 0, w, rh);
    g.strokeStyle = hexA(c.col, 0.7); g.lineWidth = D.line.hair;
    if (box) g.strokeRect(-10, -10, w + 20, h + 20); else ticks(c, -12, -12, w + 24, h + 24, 26);
    // analysis grid and sweep
    const s0 = 0.7, s1 = 2.3, sk = clamp((t - s0) / (s1 - s0));
    if (t > s0) {
      const gy = h * sk;
      g.fillStyle = hexA(c.col, 0.55);
      const step = box ? 48 : 40;
      for (let y = step; y < Math.min(gy, h); y += step) for (let x = step; x < w; x += step) g.fillRect(x - 1, y - 1, 2, 2);
      if (sk < 1) {
        const gr = g.createLinearGradient(0, gy - 60, 0, gy);
        gr.addColorStop(0, hexA(c.col, 0)); gr.addColorStop(1, hexA(c.col, box ? 0.35 : 0.22));
        g.fillStyle = gr; g.fillRect(0, gy - 60, w, 60);
        g.fillStyle = c.col; g.fillRect(0, gy - 1, w, 2);
      }
    }
    // focus brackets search, then lock to the subject
    const lockAt = +p.lockAt || 2.8;
    const lk = easeInOut(clamp((t - 0.9) / (lockAt - 0.9)));
    let fx = (+p.tx || 0.5) * w, fy = (+p.ty || 0.5) * h, fw = (+p.tw || 0.5) * w, fh = (+p.th || 0.5) * h;
    if (V) {
      const pad = V.kind === "face" ? 0.12 : 0.04;
      const x0 = mapX(V.box.x - V.box.w * pad), x1 = mapX(V.box.x + V.box.w * (1 + pad)), y0 = mapY(V.box.y - V.box.h * pad), y1 = mapY(V.box.y + V.box.h * (1 + pad));
      fx = clamp((x0 + x1) / 2, 0, w); fy = clamp((y0 + y1) / 2, 0, h); fw = Math.min(w, x1 - x0); fh = Math.min(h, y1 - y0);
      // landmarks or the contour appear as the sweep passes
      if (t > s0) visionSweep(c, V, mapX, mapY, sk, h, box);
    }
    if (t > 0.9) {
      const wob = (1 - lk);
      const bx = fx + vnoise(t * 0.8, c.seed) * w * 0.18 * wob, by = fy + vnoise(t * 0.7, c.seed + 5) * h * 0.18 * wob;
      const bw = lerp(fw * 0.45, fw, lk), bh = lerp(fh * 0.45, fh, lk);
      g.strokeStyle = P.mark; g.lineWidth = D.line.mark;
      ticks(c, bx - bw / 2, by - bh / 2, bw, bh, Math.min(bw, bh) * 0.14);
      g.beginPath(); cross(g, bx, by, 10, "+"); g.stroke();
    }
    if (t < lockAt || (real && !V)) {
      if (Math.floor(t * 3) % 2 === 0 && t > 0.9) say(c, real && !V && t >= lockAt ? "ANALYSING ON DEVICE" : "ANALYSING", 16, h - 16, { size: 15, color: c.col });
      return;
    }
    if (V) visionLocked(c, V, mapX, mapY, t - lockAt, w, h, box);
    // dimension lines with end ticks
    const dk = easeOut((t - lockAt) / 0.6);
    const L = fx - fw / 2, R = fx + fw / 2, T = fy - fh / 2, B = fy + fh / 2;
    g.strokeStyle = c.col; g.lineWidth = D.line.hair;
    const dy = Math.min(h - 26, B + 30), dx = Math.min(w - 26, R + 30);
    g.beginPath();
    g.moveTo(fx - fw / 2 * dk, dy); g.lineTo(fx + fw / 2 * dk, dy);
    g.moveTo(L, dy - 9); g.lineTo(L, dy + 9); g.moveTo(R, dy - 9); g.lineTo(R, dy + 9);
    g.moveTo(dx, fy - fh / 2 * dk); g.lineTo(dx, fy + fh / 2 * dk);
    g.moveTo(dx - 9, T); g.lineTo(dx + 9, T); g.moveTo(dx - 9, B); g.lineTo(dx + 9, B);
    g.stroke();
    if (dk >= 1) {
      const sz = V && V.kind === "object" ? [V.box.w * V.size.w, V.box.h * V.size.h] : null;
      const m1 = V ? (V.kind === "face" ? `W ${fmtNum(V.measure.width, 1)} MM` : `W ${fmtNum(sz[0], 0)} PX`) : c.txt(p.m1);
      const m2 = V ? (V.kind === "face" ? `H ${fmtNum(V.measure.height, 1)} MM` : `H ${fmtNum(sz[1], 0)} PX`) : c.txt(p.m2);
      const mw = measure(c, m1, "data", 15) + 16;
      g.fillStyle = P.bg; g.fillRect(fx - mw / 2, dy - 11, mw, 22);
      say(c, m1, fx, dy + 5, { size: 15, align: "center" });
      say(c, m2, Math.min(dx + 14, w - 4), fy + 5, { size: 15, align: dx + 14 + measure(c, m2, "data", 15) > w ? "right" : "left" });
    }
    // verdict plate
    const vt = t - lockAt - 0.9;
    if (vt < 0) return;
    const verdict = c.txt(p.verdict);
    const vs = fit(c, verdict, "display", 40, w * 0.6);
    const { px } = setFont(c, "display", vs);
    const vw = measure(c, verdict, "display", vs) + 48, vh = px * 1.1 + 46;
    const vx = 24, vy = h - vh - 24;
    const blink = box && vt < 1 && Math.floor(vt * 6) % 2;
    if (blink) return;
    g.fillStyle = box ? c.col : hexA(P.fieldHi, 0.92);
    if (box) g.fillRect(vx, vy, vw, vh); else { rrect(g, vx, vy, vw, vh, 6); g.fill(); }
    const ink = box ? P.bg : P.fieldInk;
    say(c, "VERDICT", vx + 24, vy + 26, { size: 13, color: ink, alpha: 0.75 });
    say(c, typed(c, verdict, vt, box ? 0 : c.D.motion.cps * 0.8), vx + 24, vy + 32 + px * 0.95, { role: "display", size: vs, color: ink });
  },
});

// -------------------------------------------------------------- plate --

// Name plate for a lower third: a rule draws, the plate opens, name and
// title settle. Mission: a glass plate with a red index mark. Cathode: an
// inverse bar with the title on a bracketed line beneath.
// Scan's analysis (brackets, measure lines, the ID-match panel) stays on
// the photo: it is clipped to the element's own box (plus its corner ticks),
// inside the screen it already belongs to.
{
  const drawScan = MODULES.scan.draw;
  MODULES.scan.draw = (c) => {
    c.g.save(); c.g.beginPath(); c.g.rect(-14, -14, c.w + 28, c.h + 28); c.g.clip();
    try { drawScan(c); } finally { c.g.restore(); }
  };
}

def("plate", {
  label: "Name plate", group: "Text", w: 820, h: 170, color: "signal",
  props: { name: "NAME", title: "TITLE", code: "ID 07" },
  fields: [
    { key: "name", label: "Name" },
    { key: "title", label: "Title" },
    { key: "code", label: "Tag" },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const t = stepT(c, lt);
    const name = c.txt(p.name), title = c.txt(p.title), code = c.txt(p.code);
    const box = D.shape.pane === "box";
    const nh = h * 0.58;
    if (D.shape.label === "plate") {
      // a bar, the name in a double-outlined plate with hazard stripes at
      // its end, a rule under it, the title and tag below
      const sw = w > 520 ? Math.min(120, w * 0.14) : 0;
      const ns = fit(c, name, "display", nh * 0.66 / D.type.displayScale, w - 80 - sw);
      if (t < 0.04) return;
      g.fillStyle = c.col; g.fillRect(0, 0, 12, nh);
      const open = easeOut((t - 0.04) / 0.3);
      g.save(); g.beginPath(); g.rect(0, -4, 22 + (w - 22) * open, nh + 8); g.clip();
      plateBox(g, c.col, 22, 0, w - 22, nh, D.line, 10);
      if (sw) { stripes(g, P.mark, w - 14 - sw, 12, sw, nh - 24, 16); }
      const { px } = setFont(c, "display", ns);
      say(c, name, 48, nh / 2 + px * 0.36, { role: "display", size: ns });
      g.restore();
      if (t < 0.35) return;
      g.strokeStyle = c.col; g.lineWidth = D.line.rule;
      line(g, 22, nh + 14, 22 + (w - 22) * easeOut((t - 0.35) / 0.35), nh + 14);
      if (t > 0.55) say(c, title, 22, nh + 52, { size: 26, color: P.signal });
      if (t > 0.7 && code) say(c, code, w, nh + 52, { size: 20, color: P.dim, align: "right" });
      return;
    }
    const ns = fit(c, name, "display", box ? nh * 0.8 / D.type.displayScale : nh * 0.74, w - 80);
    if (box) {
      const open = clamp(Math.floor(t * 12) / 4);
      const bw = (w) * open;
      g.fillStyle = c.col; g.fillRect(0, 0, bw, nh);
      if (open < 1) return;
      const { px } = setFont(c, "display", ns);
      say(c, typed(c, name, t - 0.35, 0), 24, nh / 2 + px * 0.34, { role: "display", size: ns, color: P.bg });
      const tt = "> " + title;
      say(c, typed(c, tt, t - 0.6, 0), 0, nh + 44, { size: 26 });
      if (code) say(c, "[" + code + "]", w, nh + 44, { size: 22, color: P.dim, align: "right" });
      return;
    }
    const rk = easeOut(t / 0.45);
    g.strokeStyle = c.col; g.lineWidth = D.line.rule;
    line(g, 0, nh + 10, w * rk, nh + 10);
    if (t < 0.25) return;
    const ok = easeOut((t - 0.25) / 0.5);
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, hexA(P.glassHi, 0.85)); gr.addColorStop(1, hexA(P.glassLo, 0.35));
    g.save(); g.beginPath(); g.rect(0, nh * (1 - ok), w, nh * ok); g.clip();
    rrect(g, 0, 0, w, nh, 6); g.fillStyle = gr; g.fill();
    g.strokeStyle = hexA(P.signal, 0.12); g.lineWidth = 1.5; g.stroke();
    const { px } = setFont(c, "display", ns);
    say(c, name, 34, nh / 2 + px * 0.36, { role: "display", size: ns, color: P.fieldInk });
    g.restore();
    g.strokeStyle = P.mark; g.lineWidth = D.line.mark;
    g.beginPath(); cross(g, w - 26, 24, 8, "x"); g.stroke();
    if (t > 0.7) say(c, title, 34, nh + 50, { size: 22, color: P.signal });
    if (t > 0.9 && code) say(c, code, w, nh + 50, { size: 16, color: P.dim, align: "right" });
  },
});

// --------------------------------------------------------- data stream --

// Columns of codes scrolling past: ambient "the machine is working".
def("datastream", {
  label: "Data stream", group: "Data", w: 360, h: 300, color: "dim",
  props: { cols: 3, speed: 1 },
  fields: [
    { key: "cols", label: "Columns", kind: "number", min: 1, max: 8, step: 1 },
    { key: "speed", label: "Speed", kind: "number", min: 0, max: 4, step: 0.1 },
  ],
  draw(c) {
    const { g, el, w, h, D, lt } = c, p = el.props;
    const size = 14;
    const { px } = setFont(c, "data", size);
    const lh = px * 1.5;
    const cols = Math.max(1, +p.cols || 3), cw = w / cols;
    const t = stepT(c, lt) * 3.5 * (+p.speed || 1);
    const rows = Math.floor(h / lh);
    g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip();
    g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = c.col;
    for (let ci = 0; ci < cols; ci++) {
      const off = Math.floor(t * (1 + ci * 0.3));
      for (let r = 0; r < rows; r++) {
        const n = off + r;
        const v = Math.floor(hash1(c.seed + ci * 101 + n * 7.31) * 0xffffff);
        const s = v.toString(16).toUpperCase().padStart(6, "0") + (hash1(n + ci) > 0.8 ? " *" : "");
        g.globalAlpha = c.a * (r === rows - 1 ? 1 : 0.35 + 0.5 * (r / rows));
        g.fillText(s, ci * cw, (r + 1) * lh);
      }
    }
    g.restore();
  },
});

def("knobs", {
  label: "Ring keys", group: "Borders", w: 90, h: 250, color: "signal",
  props: { count: 2 },
  fields: [{ key: "count", label: "Keys", kind: "number", min: 1, max: 8, step: 1 }],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c;
    const n = +el.props.count || 2;
    const r = Math.min(w / 2 - 4, h / n / 2 - 8);
    for (let i = 0; i < n; i++) {
      const cx = w / 2, cy = (h / n) * (i + 0.5);
      if (D.shape.pane === "glass") {
        g.fillStyle = "#000"; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        const lit = lt > 0.3 + i * 0.15;
        g.strokeStyle = lit ? P.lamp : P.faint; g.lineWidth = r * 0.22;
        g.beginPath(); g.arc(cx, cy, r * 0.68, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = hexA(P.bezelEdge, 0.6); g.lineWidth = 1.5;
        g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
      } else {
        g.strokeStyle = c.col; g.lineWidth = D.line.stroke;
        g.strokeRect(cx - r, cy - r, r * 2, r * 2);
        if (lt > 0.3 + i * 0.15) { g.fillStyle = c.col; g.fillRect(cx - r * 0.5, cy - r * 0.5, r, r); }
      }
    }
  },
});

export const LIBRARY_ORDER = ["knobs", "pane", "text", "terminal", "plate", "readout", "gauge", "table", "graph", "waveform", "datastream", "radar", "map", "lock", "scan", "wireframe", "marks", "image", "countdown", "weather", "lamps"];

export { def, stepT, typed, cross, ticks, shape, glass, tag };
