// Live sky elements:
//   flyby     near-Earth objects passing this week, seen from above Earth:
//             each passes at its real miss distance (log scale, in lunar
//             distances) and moves along its path toward closest approach
//   sundisk   the Sun right now (GOES SUVI 195 Å) in the dialect's treatment,
//             a heliographic grid and the numbered sunspot regions
//   fluxplot  six hours of solar X-ray flux on the flare-class scale

import { def, say, measure, stepT, treated, cross } from "./modules.js";
import { clamp, easeOut, hexA, hash1, vnoise2 } from "./util.js";

const TAU = Math.PI * 2;

// ------------------------------------------------------------- flyby
def("flyby", {
  label: "Asteroid flybys", group: "Space live", w: 640, h: 640, color: "vector",
  props: { label: "", names: 5, maxLd: 0 },
  fields: [
    { key: "label", label: "Label" },
    { key: "names", label: "Names shown", kind: "number", min: 0, max: 12, step: 1 },
    { key: "maxLd", label: "Outer ring, LD (0 fits all)", kind: "number", min: 0, max: 400, step: 5 },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const t = stepT(c, lt);
    const neo = c.data && c.data.neo;
    const list = (neo && neo.list) || [];
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 18;
    // the outer ring fits the farthest pass, at a round number
    const far = list.reduce((m, a) => Math.max(m, a.ldN), 0);
    const maxLd = +p.maxLd > 0 ? Math.max(5, +p.maxLd) : [10, 25, 50, 100, 200, 400, 800].find((v) => v >= far) || 800;
    const rad = (ld) => (R * Math.log10(1 + ld)) / Math.log10(1 + maxLd);
    const k = easeOut(clamp(t / 1.2));
    // distance rings, labelled in lunar distances; the Moon's orbit brighter
    const rings = new Path2D();
    for (const ld of [5, 10, 25, 50, 100, 200, 400, 800]) if (ld <= maxLd) rings.arc(cx, cy, rad(ld) * k, 0, TAU), rings.moveTo(cx + rad(ld) * k + 1, cy);
    g.strokeStyle = hexA(P.dim, 0.45); g.lineWidth = D.line.hair; g.stroke(rings);
    g.strokeStyle = hexA(c.col, 0.8); g.beginPath(); g.arc(cx, cy, rad(1) * k, 0, TAU); g.stroke();
    if (t > 0.8) for (const ld of [1, 5, 10, 25, 50, 100, 200, 400, 800]) if (ld <= maxLd) say(c, ld === 1 ? "MOON" : ld + " LD", cx + 4, cy - rad(ld) - 4, { size: 11, color: P.dim });
    // a slow sweep, for life
    const sa = (t * 0.35) % TAU;
    g.strokeStyle = hexA(c.col, 0.35); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(sa) * R, cy + Math.sin(sa) * R); g.stroke();
    // Earth and the Moon on its orbit
    g.strokeStyle = c.col; g.lineWidth = D.line.rule;
    g.beginPath(); g.arc(cx, cy, 7, 0, TAU); g.stroke();
    const ma = (Date.now() / (27.32 * 864e5)) * TAU;
    g.fillStyle = c.col; g.beginPath(); g.arc(cx + Math.cos(ma) * rad(1), cy + Math.sin(ma) * rad(1), 3.5, 0, TAU); g.fill();
    if (t > 0.6) say(c, "EARTH", cx + 12, cy + 16, { size: 11, color: P.dim });
    // each object: its path past Earth, where it is now, where it comes closest
    const nowT = Date.now(), span = 3 * 864e5;
    const order = list.map((a, i) => [a, i]).sort((x, y) => x[0].ldN - y[0].ldN);
    const named = new Set(order.slice(0, Math.max(0, +p.names || 0)).map(([, i]) => i));
    const paths = new Path2D(), past = new Path2D();
    const dots = [];
    list.forEach((a, i) => {
      if (t < 0.9 + i * 0.05) return;
      const ld = Math.min(a.ldN, maxLd), r = rad(ld);
      const phi = hash1(i * 13.7 + a.ldN) * TAU;
      const px = cx + Math.cos(phi) * r, py = cy + Math.sin(phi) * r, dx = -Math.sin(phi), dy = Math.cos(phi);
      const L = R * 0.55;
      const s = clamp((nowT - a.t) / span, -1, 1) * L;
      paths.moveTo(px - dx * L, py - dy * L); paths.lineTo(px + dx * L, py + dy * L);
      past.moveTo(px - dx * L, py - dy * L); past.lineTo(px + dx * s, py + dy * s);
      dots.push([px + dx * s, py + dy * s, px, py, a, named.has(i)]);
    });
    g.save(); g.beginPath(); g.arc(cx, cy, R + 2, 0, TAU); g.clip();
    g.strokeStyle = hexA(P.dim, 0.35); g.lineWidth = D.line.hair; g.setLineDash([3, 5]); g.stroke(paths); g.setLineDash([]);
    g.strokeStyle = hexA(c.col, 0.7); g.stroke(past);
    g.restore();
    const ca = new Path2D();
    for (const [x, y, px, py, a] of dots) { ca.moveTo(px - 4, py); ca.lineTo(px + 4, py); ca.moveTo(px, py - 4); ca.lineTo(px, py + 4); }
    g.strokeStyle = hexA(c.col, 0.6); g.stroke(ca);
    for (const [x, y, px, py, a, nm] of dots) {
      const col = a.hazN ? P.mark : c.col;
      if (Math.hypot(x - cx, y - cy) <= R) { g.fillStyle = col; g.fillRect(x - 3, y - 3, 6, 6); }
      if (nm && t > 1.6) {
        const right = px >= cx;
        g.strokeStyle = hexA(col, 0.7); g.beginPath(); g.moveTo(px, py); g.lineTo(px + (right ? 14 : -14), py - 14); g.stroke();
        say(c, `${a.name}  ${a.ld} LD`, px + (right ? 18 : -18), py - 16, { size: 12, color: col, align: right ? "left" : "right" });
      }
    }
    if (!list.length && t > 1) say(c, "NO DATA", cx, cy + 40, { size: 14, align: "center", color: P.dim });
    if (p.label) say(c, c.txt(p.label), 0, 14, { size: 14, color: P.dim });
  },
});

// ------------------------------------------------------------- the Sun

// SUVI frames: the disk is centred, its radius 0.30 of the frame. The
// middle 0.8 is cut out (no caption), so the radius is 0.375 of the crop.
const DISK = 0.375;
const crops = new Map();
function sunCrop(img) {
  const key = img.__id || img.src;
  if (crops.has(key)) return crops.get(key);
  if (crops.size > 4) crops.clear();
  const S = Math.round(img.width * 0.8), cv = document.createElement("canvas");
  cv.width = cv.height = Math.min(S, 768);
  cv.getContext("2d", { willReadFrequently: true }).drawImage(img, (img.width - S) / 2, (img.height - S) / 2, S, S, 0, 0, cv.width, cv.height);
  cv.__id = key + "|crop";
  crops.set(key, cv);
  return cv;
}
// Offline: a drawn Sun, mottled, limb-brightened, with bright regions where
// the sample's sunspot groups are
let drawnSun = null;
function sampleSun(regions) {
  if (drawnSun) return drawnSun;
  const N = 384, cv = document.createElement("canvas"); cv.width = cv.height = N;
  const x = cv.getContext("2d", { willReadFrequently: true }), im = x.createImageData(N, N), d = im.data, Rp = N * DISK;
  const hot = (regions || []).map((r) => [Math.sin((-r.longitude * Math.PI) / 180) * Math.cos((r.latitude * Math.PI) / 180), -Math.sin((r.latitude * Math.PI) / 180)]);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = (i - N / 2) / Rp, v = (j - N / 2) / Rp, r = Math.hypot(u, v);
    let b;
    if (r < 1) {
      b = 0.42 + 0.25 * vnoise2(u * 9, v * 9) + 0.1 * vnoise2(u * 31, v * 31) + 0.18 * r * r;
      for (const [hx, hy] of hot) b += 0.9 * Math.exp(-((u - hx) ** 2 + (v - hy) ** 2) / 0.006);
    } else b = 0.5 * Math.exp(-(r - 1) * 7) * (0.7 + 0.3 * vnoise2(Math.atan2(v, u) * 4, r * 3));
    const q = (j * N + i) * 4, val = Math.round(clamp(b) * 255);
    d[q] = val; d[q + 1] = Math.round(val * 0.75); d[q + 2] = Math.round(val * 0.4); d[q + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  cv.__id = "sample-sun";
  return (drawnSun = cv);
}

def("sundisk", {
  label: "The Sun now", group: "Space live", w: 620, h: 620, color: "signal",
  props: { label: "", grid: true, regions: true },
  fields: [
    { key: "label", label: "Label" },
    { key: "grid", label: "Latitude grid", kind: "toggle" },
    { key: "regions", label: "Sunspot regions", kind: "toggle" },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const t = stepT(c, lt);
    const sun = (c.data && c.data.sun) || {};
    const src = sun.img ? sunCrop(sun.img) : sampleSun(sun.regions);
    const m = Math.min(w, h), ox = (w - m) / 2, oy = (h - m) / 2;
    const pic = treated(c, src, m, m, { x: 0.5, y: 0.5 });
    const k = D.motion.on === "step" ? clamp(Math.floor(t * 10) / 8) : easeOut(clamp(t / 1.2));
    const rh = Math.round(m * k);
    if (rh > 0) g.drawImage(pic, 0, 0, m, rh, ox, oy, m, rh);
    const cx = w / 2, cy = h / 2, R = m * DISK;
    // the limb, and a heliographic grid (seen with the poles upright)
    if (t > 0.9) {
      g.strokeStyle = hexA(c.col, 0.8); g.lineWidth = D.line.hair;
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
      if (p.grid) {
        const gp = new Path2D();
        for (let lat = -60; lat <= 60; lat += 30) { const y = cy - Math.sin((lat * Math.PI) / 180) * R, hw = Math.cos((lat * Math.PI) / 180) * R; gp.moveTo(cx - hw, y); gp.lineTo(cx + hw, y); }
        for (let lon = -60; lon <= 60; lon += 30) for (let lat = -90; lat <= 90; lat += 5) {
          const x = cx + Math.sin((lon * Math.PI) / 180) * Math.cos((lat * Math.PI) / 180) * R, y = cy - Math.sin((lat * Math.PI) / 180) * R;
          lat === -90 ? gp.moveTo(x, y) : gp.lineTo(x, y);
        }
        g.strokeStyle = hexA(c.col, 0.3); g.stroke(gp);
      }
      // ticks round the limb, every 10°
      const tk = new Path2D();
      for (let a = 0; a < 36; a++) { const an = (a / 36) * TAU, L = a % 9 === 0 ? 14 : 6; tk.moveTo(cx + Math.cos(an) * (R + 4), cy + Math.sin(an) * (R + 4)); tk.lineTo(cx + Math.cos(an) * (R + 4 + L), cy + Math.sin(an) * (R + 4 + L)); }
      g.strokeStyle = hexA(c.col, 0.7); g.stroke(tk);
      say(c, "N", cx, cy - R - 24, { size: 12, align: "center", color: P.dim });
      say(c, "W", cx + R + 26, cy + 4, { size: 12, align: "left", color: P.dim });
    }
    // numbered regions, one by one
    if (p.regions && sun.regions && t > 1.4) {
      const n = Math.min(sun.regions.length, Math.floor((t - 1.4) / 0.25) + 1);
      g.strokeStyle = P.mark; g.lineWidth = D.line.rule;
      for (let i = 0; i < n; i++) {
        const r = sun.regions[i], la = (r.latitude * Math.PI) / 180, lo = (-r.longitude * Math.PI) / 180;
        const x = cx + Math.sin(lo) * Math.cos(la) * R, y = cy - Math.sin(la) * R, s = 10;
        g.beginPath();
        g.moveTo(x - s, y - s + 4); g.lineTo(x - s, y - s); g.lineTo(x - s + 4, y - s);
        g.moveTo(x + s - 4, y + s); g.lineTo(x + s, y + s); g.lineTo(x + s, y + s - 4);
        g.stroke();
        say(c, String(r.region), x + s + 4, y - s + 2, { size: 12, color: P.mark });
      }
    }
    if (!sun.img && t > 1) say(c, "SAMPLE IMAGE", ox + 4, oy + m - 6, { size: 11, color: P.dim });
    if (p.label) say(c, c.txt(p.label), 0, 14, { size: 14, color: P.dim });
  },
});

// ------------------------------------------------------- X-ray flux
def("fluxplot", {
  label: "Solar X-ray flux", group: "Space live", w: 620, h: 260, color: "signal",
  props: { label: "GOES X-RAY 0.1-0.8 NM" },
  fields: [{ key: "label", label: "Label" }],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const t = stepT(c, lt);
    const flux = ((c.data && c.data.sun) || {}).flux || [];
    const top = p.label ? 24 : 4, L = 26, B = h - 18, Rr = w;
    if (p.label) say(c, c.txt(p.label), 0, 14, { size: 13, color: P.dim });
    // the class bands: A B C M X, a decade each
    const lo = -8, hi = -3, yOf = (f) => B - ((Math.log10(Math.max(f, 1e-9)) - lo) / (hi - lo)) * (B - top);
    const bands = new Path2D();
    ["A", "B", "C", "M", "X"].forEach((cl, i) => {
      const y0 = yOf(10 ** (lo + i)), y1 = yOf(10 ** (lo + i + 1));
      bands.moveTo(L, y0); bands.lineTo(Rr, y0);
      say(c, cl, 8, (y0 + y1) / 2 + 5, { size: 13, align: "center", color: i >= 3 ? P.mark : P.dim });
    });
    bands.moveTo(L, top); bands.lineTo(Rr, top);
    g.strokeStyle = hexA(P.dim, 0.35); g.lineWidth = D.line.hair; g.stroke(bands);
    g.strokeStyle = hexA(P.dim, 0.7); g.beginPath(); g.moveTo(L, top); g.lineTo(L, B); g.lineTo(Rr, B); g.stroke();
    for (let i = 0; i <= 6; i++) say(c, i === 6 ? "NOW" : `-${6 - i}H`, L + ((Rr - L) * i) / 6, h, { size: 11, color: P.dim, align: i === 6 ? "right" : i ? "center" : "left" });
    if (!flux.length) return;
    const t1 = flux[flux.length - 1].t, t0 = t1 - 6 * 3600e3;
    const k = clamp((t - 0.4) / 1.4);
    const path = new Path2D();
    let first = true, lastX = L, lastY = B;
    for (const q of flux) {
      if (q.t < t0) continue;
      const x = L + ((q.t - t0) / (t1 - t0)) * (Rr - L);
      if (x > L + (Rr - L) * k) break;
      const y = yOf(q.f);
      first ? path.moveTo(x, y) : path.lineTo(x, y); first = false; lastX = x; lastY = y;
    }
    g.strokeStyle = c.col; g.lineWidth = D.line.rule; g.stroke(path);
    if (k >= 1) { g.fillStyle = c.col; g.fillRect(lastX - 3, lastY - 3, 6, 6); }
  },
});
