// Identity check: a person looked up in a database. Three elements:
//   idphoto   the photo through the dialect's own treatment (dither, halftone,
//             duotone) in a digitizer frame, with markers on the face
//   headscan  a biometric head model: contour slices, a bright profile
//             line, landmark points, turning slowly
//   roster    candidates compared one by one, a match bar each, the best
//             one picked out and a verdict plate (IDENTITY CONFIRMED)
// The photo is the template's image slot; without one, a sample portrait.

import { def, say, measure, fit, setFont, stepT, treated, cross } from "./modules.js";
import { THREE, V, polyline, segments, group } from "./vector.js";
import { def3d, camera, turn } from "./modules3d.js";
import { visionFor } from "./vision.js";
import { clamp, easeOut, hexA, hash1 } from "./util.js";

// ------------------------------------------------------------ sample photo
let sample = null;
function samplePortrait() {
  if (!sample) {
    sample = new Image();
    sample.__id = "sample-face";
    sample.onload = () => window.dispatchEvent(new Event("hud-vision"));
    sample.src = new URL("../assets/sample-face.webp", import.meta.url).href;
  }
  return sample.complete && sample.naturalWidth ? sample : null;
}

// Face points in the image (0..1): from the face model when it has run,
// else a fair guess from where faces usually sit in a portrait
const LM = { reye: [33, 133], leye: [362, 263], nose: [1], mouthR: [61], mouthL: [291], chin: [152] };
function facePoints(img) {
  const v = visionFor(img);
  if (v && v.kind === "face" && v.points && v.points.length > 400) {
    const at = (ids) => ids.reduce((a, i) => [a[0] + v.points[i][0] / ids.length, a[1] + v.points[i][1] / ids.length], [0, 0]);
    return { box: v.box, pts: Object.values(LM).map(at), real: true };
  }
  const box = { x: 0.3, y: 0.22, w: 0.4, h: 0.48 };
  const P = (x, y) => [box.x + box.w * x, box.y + box.h * y];
  return { box, pts: [P(0.3, 0.38), P(0.7, 0.38), P(0.5, 0.58), P(0.36, 0.76), P(0.64, 0.76), P(0.5, 0.98)], real: false };
}

// The photo cut to the face (about twice its width), at the box's shape
const crops = new WeakMap();
function cropTo(img, F, aspect) {
  const key = `${aspect.toFixed(3)}|${F.real}`, hit = crops.get(img);
  if (hit && hit.key === key) return hit;
  const W = img.width, H = img.height;
  let cw = Math.min(W, F.box.w * W * 2.1), ch = cw / aspect;
  if (ch > H) { ch = H; cw = ch * aspect; }
  const fx = (F.box.x + F.box.w / 2) * W, fy = (F.box.y + F.box.h * 0.58) * H;
  const x0 = clamp(fx - cw / 2, 0, W - cw), y0 = clamp(fy - ch / 2, 0, H - ch);
  const cv = document.createElement("canvas"); cv.width = Math.max(1, Math.round(cw)); cv.height = Math.max(1, Math.round(ch));
  cv.getContext("2d").drawImage(img, x0, y0, cw, ch, 0, 0, cv.width, cv.height);
  cv.__id = `${img.__id || "img"}|crop|${key}|${Math.round(x0)},${Math.round(y0)}`;
  const out = { key, cv, x0, y0, cw, ch };
  crops.set(img, out);
  return out;
}

def("idphoto", {
  label: "ID photo", group: "Scanners", w: 460, h: 560, color: "signal",
  props: { slot: "photo", caption: "", marks: true, lockAt: 1.6 },
  fields: [
    { key: "caption", label: "Caption" },
    { key: "marks", label: "Face markers", kind: "toggle" },
    { key: "lockAt", label: "Lock at (s)", kind: "number", min: 0, max: 20, step: 0.1 },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const t = stepT(c, lt);
    const box = D.shape.pane === "box";
    const img = c.image(p.slot) || samplePortrait();
    g.strokeStyle = hexA(c.col, 0.75); g.lineWidth = D.line.hair;
    g.strokeRect(0.5, 0.5, w - 1, h - 1);
    if (!img) { say(c, "NO SIGNAL", w / 2, h / 2, { size: 16, align: "center", color: P.dim }); return; }
    const F = facePoints(img);
    // framed on the face, head and shoulders, like an ID camera
    const cr = cropTo(img, F, w / h);
    const pic = treated(c, cr.cv, w, h, { x: 0.5, y: 0.5 });
    const mx = (nx) => ((nx * img.width - cr.x0) / cr.cw) * w, my = (ny) => ((ny * img.height - cr.y0) / cr.ch) * h;
    // rasters in, top to bottom
    const k = D.motion.on === "step" ? clamp(Math.floor(t * 10) / 8) : easeOut(clamp(t / 1.1));
    const rh = Math.round(h * k);
    if (rh > 0) g.drawImage(pic, 0, 0, w, rh, 0, 0, w, rh);
    if (k < 1) { g.fillStyle = hexA(c.col, 0.8); g.fillRect(0, rh - 1, w, 2); }
    // the face box closes in, then the markers land one by one
    const L = +p.lockAt || 1.6;
    if (t > L - 0.6) {
      const q = easeOut(clamp((t - (L - 0.6)) / 0.6));
      const bx = mx(F.box.x), by = my(F.box.y), bw = mx(F.box.x + F.box.w) - bx, bh = my(F.box.y + F.box.h) - by;
      const pad = 0.16 * Math.max(bw, bh), grow = (1 - q) * Math.min(w, h) * 0.25;
      const x0 = bx - pad - grow, y0 = by - pad - grow, x1 = bx + bw + pad + grow, y1 = by + bh + pad + grow;
      const s = Math.min(36, (x1 - x0) * 0.16);
      g.strokeStyle = c.col; g.lineWidth = D.line.rule;
      g.beginPath();
      g.moveTo(x0, y0 + s); g.lineTo(x0, y0); g.lineTo(x0 + s, y0);
      g.moveTo(x1 - s, y0); g.lineTo(x1, y0); g.lineTo(x1, y0 + s);
      g.moveTo(x1, y1 - s); g.lineTo(x1, y1); g.lineTo(x1 - s, y1);
      g.moveTo(x0 + s, y1); g.lineTo(x0, y1); g.lineTo(x0, y1 - s);
      g.stroke();
    }
    if (p.marks && t > L) {
      const n = Math.min(F.pts.length, Math.floor((t - L) / 0.18) + 1);
      g.strokeStyle = box ? c.col : P.signal; g.lineWidth = D.line.rule;
      g.beginPath();
      for (let i = 0; i < n; i++) cross(g, mx(F.pts[i][0]), my(F.pts[i][1]), 11, "+");
      g.stroke();
    }
    if (p.caption) say(c, c.txt(p.caption), 0, h + 22, { size: 14, color: P.dim });
  },
});

// ---------------------------------------------------------------- head

// Piecewise-linear lookup
const lerpT = (xs, ys, x) => {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) { const k = (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[i - 1] + (ys[i] - ys[i - 1]) * k; }
  return ys[ys.length - 1];
};
// A head, y up, facing +z. Width and back depth by height; the front
// follows a face profile (chin, lips, nose, brow, forehead).
const HY = [-1.25, -1.0, -0.8, -0.65, -0.5, -0.3, -0.1, 0.1, 0.3, 0.5, 0.7, 0.85, 0.95, 1.02];
const HX = [0.36, 0.38, 0.42, 0.5, 0.58, 0.64, 0.68, 0.7, 0.71, 0.69, 0.6, 0.45, 0.3, 0.1];
const HZ = [0.4, 0.42, 0.5, 0.62, 0.72, 0.8, 0.86, 0.9, 0.9, 0.86, 0.74, 0.56, 0.36, 0.1];
const FY = [-1.25, -0.95, -0.8, -0.68, -0.56, -0.46, -0.39, -0.31, -0.2, -0.08, 0.06, 0.18, 0.26, 0.36, 0.6, 0.8, 0.95, 1.02];
const FZ = [0.44, 0.5, 0.64, 0.98, 0.93, 1.01, 0.96, 1.03, 0.99, 1.2, 1.04, 0.97, 0.99, 1.05, 1.0, 0.85, 0.5, 0.1];
function headPoint(y, a) {
  const rx = lerpT(HY, HX, y), rz = lerpT(HY, HZ, y), fz = lerpT(FY, FZ, y);
  const s = Math.sin(a), cz = Math.cos(a);
  let z = rz * s;
  if (s > 0) { const wgt = Math.pow(s, 6); z += wgt * (fz - rz); }
  return V(rx * cz, y, z);
}

def3d("headscan", {
  label: "Head scan", group: "Scanners", w: 520, h: 560, object: true,
  props: { label: "", readout: true },
  fields: [
    { key: "label", label: "Label" },
    { key: "readout", label: "Angle readout", kind: "toggle" },
  ],
  buildTime: 1.8,
  build() {
    const head = new THREE.Group();
    const N = 64;
    // contour slices, the way a biometric field model draws a head
    for (let y = -1.2; y <= 1.0; y += 0.085) {
      const pts = []; for (let i = 0; i < N; i++) pts.push(headPoint(y, (i / N) * Math.PI * 2));
      head.add(polyline(pts, "line", true));
    }
    // a few meridians, faint
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, pts = [];
      for (let y = -1.2; y <= 1.02; y += 0.05) pts.push(headPoint(y, a));
      head.add(polyline(pts, "faint"));
    }
    // the profile line down the face, bright
    const prof = []; for (let y = -1.0; y <= 1.0; y += 0.02) prof.push(headPoint(y, Math.PI / 2));
    head.add(polyline(prof, "signal"));
    // landmarks: eyes, nose tip, mouth corners, chin
    const marks = [V(-0.27, 0.22, 0.86), V(0.27, 0.22, 0.86), headPoint(-0.08, Math.PI / 2), V(-0.22, -0.38, 0.86), V(0.22, -0.38, 0.86), headPoint(-0.68, Math.PI / 2)];
    const root = group(head);
    const cam = camera(30, [0, 0.35, 6.2], [0, -0.05, 0]);
    let yaw = 0;
    return {
      root, camera: cam,
      update(t, c) {
        const tt = turn(c, t);
        yaw = 0.95 + Math.sin(tt * 0.32) * 0.5;
        head.rotation.y = yaw;
        const a = c.w / c.h; cam.fov = (2 * Math.atan((1.25 * Math.max(1, 0.95 / a)) / 6.2) * 180) / Math.PI;
      },
      overlay(c, project, t, p) {
        const { g, P, D } = c;
        if (t > 1.6) {
          const n = Math.min(marks.length, Math.floor((t - 1.6) / 0.2) + 1);
          g.fillStyle = D.shape.pane === "box" ? c.col : P.signal;
          for (let i = 0; i < n; i++) { const [x, y] = project(marks[i].clone().applyMatrix4(head.matrixWorld)); g.fillRect(x - 4, y - 4, 8, 8); }
        }
        if (p.readout && t > 1.8) {
          const deg = Math.round((yaw * 180) / Math.PI), elv = 17;
          const s = `YAW ${deg >= 0 ? "+" : "-"}${String(Math.abs(deg)).padStart(2, "0")}   ELV ${elv}   PTS ${Math.min(6, Math.floor((t - 1.6) / 0.2) + 1)}/6`;
          say(c, s, c.w / 2, c.h - 6, { size: 15, align: "center" });
        }
      },
    };
  },
});

// -------------------------------------------------------------- roster

def("roster", {
  label: "Match roster", group: "Scanners", w: 560, h: 420, color: "signal",
  props: { title: "Identity", verdict: "Confirmed", rows: "VOSS, H.\nOKAFOR, D.\nLINDQVIST, M.\nKESTREL, A.\nTAMURA, S.\nMARSH, J.\nBELL, R.", match: 4, score: "0.974", threshold: "0.900", at: 1.2 },
  fields: [
    { key: "title", label: "Plate title" },
    { key: "verdict", label: "Verdict" },
    { key: "rows", label: "Names", kind: "textarea", hint: "One per line" },
    { key: "match", label: "Matching row", kind: "number", min: 1, max: 20, step: 1 },
    { key: "score", label: "Match score" },
    { key: "threshold", label: "Threshold" },
    { key: "at", label: "Compare from (s)", kind: "number", min: 0, max: 20, step: 0.1 },
  ],
  draw(c) {
    const { g, el, w, h, P, D, lt } = c, p = el.props;
    const t = stepT(c, lt);
    const box = D.shape.pane === "box";
    const names = c.txt(p.rows).split("\n").map((s) => s.trim()).filter(Boolean);
    const m = clamp((+p.match || 1) - 1, 0, names.length - 1);
    const scores = names.map((_, i) => (i === m ? c.txt(p.score) : (0.14 + hash1(i * 7.3 + 2) * 0.2).toFixed(3)));
    const t0 = +p.at || 1.2, per = 0.32, done = t0 + names.length * per;
    // the verdict plate across the top, once every row is compared
    const plateH = Math.min(110, h * 0.26);
    const fill = box ? c.col : P.fieldHi, ink = box ? P.bg : P.fieldInk;
    if (t > done) {
      const on = D.motion.on === "step" ? 1 : easeOut(clamp((t - done) / 0.3));
      g.fillStyle = hexA(fill, on); g.fillRect(0, 0, w, plateH);
      const ts = Math.min(18, plateH * 0.2);
      say({ ...c, col: ink }, c.txt(p.title), 14, ts + 10, { size: ts });
      const vs = fit(c, c.txt(p.verdict), "display", plateH * 0.42, w - 28);
      say({ ...c, col: ink }, c.txt(p.verdict), 14, plateH - plateH * 0.16, { role: "display", size: vs });
    } else {
      g.strokeStyle = hexA(c.col, 0.5); g.lineWidth = D.line.hair; g.strokeRect(0.5, 0.5, w - 1, plateH - 1);
      say(c, t > t0 ? `COMPARING ${Math.min(names.length, Math.floor((t - t0) / per) + 1)} OF ${names.length}` : "AWAITING SAMPLE", 14, plateH / 2 + 6, { size: 16, color: P.dim });
    }
    // the rows: number, name, score, a bar
    const top = plateH + 16, rows = names.length, lh = Math.min(40, (h - top - 30) / rows);
    const size = Math.min(22, lh * 0.62);
    const { px } = setFont(c, "data", size);
    const barW = Math.min(150, w * 0.26), barX = w - barW, scoreR = barX - 14;
    const cur = t > t0 && t < done ? Math.floor((t - t0) / per) : -1;
    names.forEach((name, i) => {
      if (t < t0 * 0.5 + i * 0.08) return;
      const y = top + lh * i + lh * 0.7;
      const hl = (t > done && i === m) || i === cur;
      if (hl) { g.fillStyle = i === m && t > done ? fill : hexA(c.col, box ? 0.5 : 0.2); g.fillRect(-6, y - px * 0.92, w + 12, px * 1.25); }
      const col = hl && t > done ? ink : c.col;
      say({ ...c, col }, String(i + 1).padStart(2, "0"), 0, y, { size, alpha: hl ? 1 : 0.55 });
      say({ ...c, col }, name.toUpperCase(), measure(c, "00", "data", size) + 18, y, { size });
      const compared = t > t0 + (i + 1) * per;
      if (compared) {
        say({ ...c, col }, scores[i], scoreR, y, { size, align: "right" });
        const v = +scores[i] || 0, segs = 10, sw = barW / segs;
        for (let s = 0; s < segs; s++) {
          g.fillStyle = s < Math.round(v * segs) ? col : hexA(col, 0.18);
          g.fillRect(barX + s * sw + 1, y - px * 0.62, sw - 3, px * 0.62);
        }
      }
    });
    if (p.threshold) say(c, `THRESHOLD ${c.txt(p.threshold)}`, 0, h - 4, { size: Math.min(17, size), color: P.dim });
  },
});
