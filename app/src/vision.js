// Real image understanding for Scan, on the device. Nothing is uploaded.
//
// Faces: MediaPipe Face Landmarker (Apache-2.0), loaded on first use from a
// pinned CDN build; the model file comes from Google's public model bucket.
// The photo itself never leaves the page.
// Anything else (products, objects, pets): a quick local analysis on a
// small copy: subject box against the background, an edge contour, the
// dominant colors and the pixel size.
//
// visionFor(img) returns the result when ready, or null while it runs (and
// starts it). When a result lands, a "hud-vision" event asks for a repaint.

const MP = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

const results = new WeakMap();
let landmarker = null, loadingFace = null;

async function faceModel() {
  if (landmarker) return landmarker;
  if (!loadingFace) loadingFace = (async () => {
    const mp = await import(/* @vite-ignore */ MP + "/vision_bundle.mjs");
    const fileset = await mp.FilesetResolver.forVisionTasks(MP + "/wasm");
    landmarker = await mp.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL, delegate: "CPU" },
      runningMode: "IMAGE", numFaces: 1,
    });
    landmarker.__conn = {
      oval: mp.FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, lips: mp.FaceLandmarker.FACE_LANDMARKS_LIPS,
      leye: mp.FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, reye: mp.FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE,
      lbrow: mp.FaceLandmarker.FACE_LANDMARKS_LEFT_EYEBROW, rbrow: mp.FaceLandmarker.FACE_LANDMARKS_RIGHT_EYEBROW,
    };
    return landmarker;
  })();
  return loadingFace;
}

// A small copy of the image to analyse (longest side 192 px)
function small(img, side = 192) {
  const k = side / Math.max(img.width, img.height);
  const w = Math.max(8, Math.round(img.width * k)), h = Math.max(8, Math.round(img.height * k));
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  return { w, h, d: g.getImageData(0, 0, w, h).data };
}

const hex = (r, g, b) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

// k-means on sampled pixels: the five colors that cover the most of it
function dominant(S, k = 5) {
  const px = [];
  for (let i = 0; i < S.w * S.h; i += Math.max(1, Math.floor((S.w * S.h) / 2400))) px.push([S.d[i * 4], S.d[i * 4 + 1], S.d[i * 4 + 2]]);
  let cs = Array.from({ length: k }, (_, j) => px[Math.floor(((j + 0.5) / k) * px.length)].slice());
  let count = new Array(k).fill(0);
  for (let it = 0; it < 8; it++) {
    const sum = cs.map(() => [0, 0, 0]); count = new Array(k).fill(0);
    for (const p of px) {
      let b = 0, bd = Infinity;
      for (let j = 0; j < k; j++) { const d = (p[0] - cs[j][0]) ** 2 + (p[1] - cs[j][1]) ** 2 + (p[2] - cs[j][2]) ** 2; if (d < bd) { bd = d; b = j; } }
      sum[b][0] += p[0]; sum[b][1] += p[1]; sum[b][2] += p[2]; count[b]++;
    }
    cs = cs.map((c, j) => (count[j] ? sum[j].map((v) => v / count[j]) : c));
  }
  return cs.map((c, j) => ({ hex: hex(...c), share: count[j] / px.length })).sort((a, b) => b.share - a.share);
}

// Subject against the background: the border's median color is the
// background; pixels far from it are the subject.
function objectAnalysis(img) {
  const S = small(img), { w, h, d } = S;
  const border = [];
  for (let x = 0; x < w; x++) border.push(x, x + (h - 1) * w);
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
  const med = [0, 1, 2].map((c) => { const v = border.map((i) => d[i * 4 + c]).sort((a, b) => a - b); return v[v.length >> 1]; });
  const dist = new Float32Array(w * h);
  let mean = 0;
  for (let i = 0; i < w * h; i++) { const v = Math.hypot(d[i * 4] - med[0], d[i * 4 + 1] - med[1], d[i * 4 + 2] - med[2]); dist[i] = v; mean += v; }
  mean /= w * h;
  const thr = Math.max(28, mean * 0.9);
  const xs = [], ys = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (dist[y * w + x] > thr) { xs.push(x); ys.push(y); }
  let box = { x: 0.2, y: 0.2, w: 0.6, h: 0.6 };
  if (xs.length > w * h * 0.01) {
    xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
    const q = (arr, f) => arr[Math.min(arr.length - 1, Math.floor(arr.length * f))];
    const x0 = q(xs, 0.02), x1 = q(xs, 0.98), y0 = q(ys, 0.02), y1 = q(ys, 0.98);
    box = { x: x0 / w, y: y0 / h, w: Math.max(0.05, (x1 - x0) / w), h: Math.max(0.05, (y1 - y0) / h) };
  }
  // edge contour: from the box center, the last subject pixel along 64 rays
  const cx = (box.x + box.w / 2) * w, cy = (box.y + box.h / 2) * h, R = Math.hypot(w, h) / 2;
  const contour = [];
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    let last = 0.15 * Math.min(box.w * w, box.h * h);
    for (let r = 2; r < R; r += 1) {
      const x = Math.round(cx + ca * r), y = Math.round(cy + sa * r);
      if (x < 0 || y < 0 || x >= w || y >= h) break;
      if (dist[y * w + x] > thr) last = r;
    }
    contour.push([(cx + ca * last) / w, (cy + sa * last) / h]);
  }
  // edge density: how much detail the subject has
  let edges = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = (y * w + x) * 4, l = (j) => d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11;
    if (Math.abs(l(i + 4) - l(i - 4)) + Math.abs(l(i + w * 4) - l(i - w * 4)) > 60) edges++;
  }
  return { kind: "object", box, contour, colors: dominant(S), size: { w: img.width, h: img.height }, detail: edges / (w * h) };
}

async function faceAnalysis(img) {
  const L = await faceModel();
  const r = L.detect(img);
  const lm = r.faceLandmarks && r.faceLandmarks[0];
  if (!lm) return null;
  const pts = lm.map((p) => [p.x, p.y]);
  let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const lines = {};
  for (const [k, conn] of Object.entries(L.__conn)) lines[k] = conn.map((e) => [e.start, e.end]);
  // measurements in the image's own pixels, scaled to mm by a 63 mm pupil distance
  const P = (i) => [lm[i].x * img.width, lm[i].y * img.height];
  const D = (a, b) => { const p = P(a), q = P(b); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
  const ipd = lm.length > 473 ? D(468, 473) : D(33, 263) * 0.68;
  const mm = 63 / Math.max(1, ipd);
  return {
    kind: "face", box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, points: pts, lines,
    keys: { leye: lm.length > 468 ? 468 : 33, reye: lm.length > 473 ? 473 : 263, nose: 1, chin: 152, brow: 10, lcheek: 234, rcheek: 454, lmouth: 61, rmouth: 291 },
    measure: { ipd: 63, width: D(234, 454) * mm, height: D(10, 152) * mm, mouth: D(61, 291) * mm },
    colors: dominant(small(img)), size: { w: img.width, h: img.height },
  };
}

// The sample portrait's analysis, saved once from the model below, so the model
// is only downloaded when someone drops in a photo of their own.
async function savedAnalysis() {
  const r = await fetch(new URL("../assets/sample-face.json", import.meta.url));
  if (!r.ok) throw new Error("no saved analysis");
  return r.json();
}

function analyse(img) {
  const rec = { state: "running", result: null };
  results.set(img, rec);
  (async () => {
    let res = null;
    if (img.__id === "sample-face") res = await savedAnalysis().catch(() => null);
    if (!res) try { res = await faceAnalysis(img); } catch (e) { console.warn("Face model unavailable, using object analysis:", e && e.message); }
    if (!res) res = objectAnalysis(img);
    rec.result = res; rec.state = "done";
    dispatchEvent(new Event("hud-vision"));
  })();
  return rec;
}

// The analysis for a dropped photo, or null while it runs.
export function visionFor(img) {
  if (!img || !img.width) return null;
  const rec = results.get(img) || analyse(img);
  return rec.result;
}
export const visionBusy = (img) => !!img && (results.get(img) || {}).state === "running";
