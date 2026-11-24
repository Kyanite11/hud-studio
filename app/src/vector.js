// Vector renderer: 3D line scenes built with three.js (geometry, transforms,
// cameras), drawn as strokes into the 2D source canvas so they pass through
// the dialect surface pipeline like every other module. No extra WebGL
// context: three.js is used for math and geometry only.
//
// Strokes are batched by role and depth band into Path2D objects, so a scene
// costs a handful of draw calls however many segments it has.

import * as THREE from "../vendor/three.module.min.js";
export { THREE };

export const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------- builders --

const tag = (obj, role) => { obj.userData.role = role || "line"; return obj; };

export function polyline(pts, role, closed = false) {
  const arr = pts.map((p) => (Array.isArray(p) ? V(p[0], p[1], p[2]) : p));
  if (closed) arr.push(arr[0].clone());
  return tag(new THREE.Line(new THREE.BufferGeometry().setFromPoints(arr)), role);
}
export function segments(pairs, role) {
  const arr = [];
  for (const [a, b] of pairs) arr.push(Array.isArray(a) ? V(...a) : a, Array.isArray(b) ? V(...b) : b);
  return tag(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(arr)), role);
}
// Circle in the XZ plane (y up), or XY when plane === "xy"
export function circle(r, n = 64, role, plane = "xz", y = 0) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push(plane === "xy" ? V(Math.cos(a) * r, Math.sin(a) * r, y) : V(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return polyline(pts, role);
}
export function edgesOf(geom, role, angle = 1) {
  return tag(new THREE.LineSegments(new THREE.EdgesGeometry(geom, angle)), role);
}
// A surface of revolution drawn as rings plus meridians (y is the axis).
export function lathe(profile, meridians = 12, role, ringRole) {
  const g = new THREE.Group();
  for (const [r, y] of profile) if (r > 0.001) g.add(circle(r, 48, ringRole || role, "xz", y));
  for (let i = 0; i < meridians; i++) {
    const a = (i / meridians) * Math.PI * 2;
    g.add(polyline(profile.map(([r, y]) => V(Math.cos(a) * r, y, Math.sin(a) * r)), role));
  }
  return g;
}
export function gridRect(w, h, nx, ny, role) {
  const pairs = [];
  for (let i = 0; i <= nx; i++) { const x = -w / 2 + (w * i) / nx; pairs.push([[x, 0, -h / 2], [x, 0, h / 2]]); }
  for (let j = 0; j <= ny; j++) { const z = -h / 2 + (h * j) / ny; pairs.push([[-w / 2, 0, z], [w / 2, 0, z]]); }
  return segments(pairs, role);
}
export function group(...kids) { const g = new THREE.Group(); for (const k of kids) if (k) g.add(k); return g; }

// ---------------------------------------------------------- renderer --

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Vector3();
const _wa = new THREE.Vector3(), _wb = new THREE.Vector3(), _cam = new THREE.Vector3();
const _mv = new THREE.Matrix4();

function hiddenBy(p, cam, occ) {
  for (const o of occ) {
    const dx = p.x - cam.x, dy = p.y - cam.y, dz = p.z - cam.z;
    const L = Math.hypot(dx, dy, dz);
    const ox = o.c.x - cam.x, oy = o.c.y - cam.y, oz = o.c.z - cam.z;
    const tca = (ox * dx + oy * dy + oz * dz) / L;
    if (tca < 0) continue;
    const d2 = ox * ox + oy * oy + oz * oz - tca * tca;
    if (d2 > o.r * o.r) continue;
    const t0 = tca - Math.sqrt(o.r * o.r - d2);
    if (t0 < L - o.r * 0.03) return true;
  }
  return false;
}

// Draw `root` seen by `camera` into c's box. Options:
//   reveal  0..1, draws each object progressively (build-on)
//   occluders [{c: Vector3 (world), r}] spheres that hide what is behind them
//   quant   snap screen coordinates to this many px (Cathode raster feel)
// Returns project(Vector3 world) -> [x, y, depth, visible].
export function drawVector(c, root, camera, o = {}) {
  const { g, w, h, P, D } = c;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  root.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  _cam.setFromMatrixPosition(camera.matrixWorld);
  const view = camera.matrixWorldInverse, proj = camera.projectionMatrix;
  const near = camera.near;
  const occ = o.occluders || [];
  const q = o.quant || 0;
  const snapq = (v) => (q ? Math.round(v / q) * q : v);
  const toScreen = (v) => [snapq((v.x * 0.5 + 0.5) * w), snapq((0.5 - v.y * 0.5) * h)];
  const segs = []; // [x1,y1,x2,y2,depth,role,hidden]
  const dots = []; // [x,y,depth,role]
  let dmin = Infinity, dmax = -Infinity;
  root.traverseVisible((obj) => {
    if (!obj.isLine && !obj.isPoints) return;
    const pos = obj.geometry.attributes.position;
    if (!pos) return;
    const role = obj.userData.role || "line";
    _mv.multiplyMatrices(view, obj.matrixWorld);
    if (obj.isPoints) {
      for (let i = 0; i < pos.count; i++) {
        _a.fromBufferAttribute(pos, i).applyMatrix4(_mv);
        if (_a.z > -near) continue;
        const d = -_a.z;
        _a.applyMatrix4(proj);
        if (Math.abs(_a.x) > 1.05 || Math.abs(_a.y) > 1.05) continue;
        const [x, y] = toScreen(_a);
        dots.push(x, y, i, role);
      }
      return;
    }
    const pairs = obj.isLineSegments;
    const nSeg = pairs ? pos.count >> 1 : pos.count - 1;
    const rv = obj.userData.reveal ?? o.reveal ?? 1;
    const lim = Math.ceil(nSeg * Math.min(1, Math.max(0, rv)));
    for (let s = 0; s < lim; s++) {
      const i0 = pairs ? s * 2 : s, i1 = i0 + 1;
      _wa.fromBufferAttribute(pos, i0).applyMatrix4(obj.matrixWorld);
      _wb.fromBufferAttribute(pos, i1).applyMatrix4(obj.matrixWorld);
      _a.copy(_wa).applyMatrix4(view); _b.copy(_wb).applyMatrix4(view);
      // clip against the near plane
      if (_a.z > -near && _b.z > -near) continue;
      if (_a.z > -near) _a.lerp(_b, (_a.z + near) / (_a.z - _b.z));
      else if (_b.z > -near) _b.lerp(_a, (_b.z + near) / (_b.z - _a.z));
      const d = -(_a.z + _b.z) / 2;
      let hidden = false;
      if (occ.length) { _m.addVectors(_wa, _wb).multiplyScalar(0.5); hidden = hiddenBy(_m, _cam, occ); }
      _a.applyMatrix4(proj);
      _b.applyMatrix4(proj);
      if ((_a.x < -1.2 && _b.x < -1.2) || (_a.x > 1.2 && _b.x > 1.2) || (_a.y < -1.2 && _b.y < -1.2) || (_a.y > 1.2 && _b.y > 1.2)) continue;
      const [x1, y1] = toScreen(_a), [x2, y2] = toScreen(_b);
      segs.push(x1, y1, x2, y2, d, role, hidden);
      if (d < dmin) dmin = d; if (d > dmax) dmax = d;
    }
  });

  // depth bands: near lines bright, far lines dim (aerial perspective of a CRT)
  const glassy = D.shape.pane === "glass";
  const bands = o.bands || (glassy ? [1, 0.62, 0.34] : [1, 0.6]);
  const nb = bands.length;
  const span = Math.max(1e-6, dmax - dmin);
  const bandOf = (d) => Math.min(nb - 1, Math.floor(((d - dmin) / span) * nb));
  const buckets = new Map();
  const bucket = (k) => { let p = buckets.get(k); if (!p) buckets.set(k, (p = new Path2D())); return p; };
  for (let i = 0; i < segs.length; i += 7) {
    const role = segs[i + 5];
    const key = segs[i + 6] ? `${role}|h` : `${role}|${o.flat ? 0 : bandOf(segs[i + 4])}`;
    const p = bucket(key);
    p.moveTo(segs[i], segs[i + 1]); p.lineTo(segs[i + 2], segs[i + 3]);
  }
  const colOf = (role) => (role === "mark" ? P.mark : role === "dim" || role === "faint" ? P.dim : role === "signal" ? P.signal : role === "alert" ? P.alert : c.col);
  const widthOf = (role) => (role === "mark" ? D.line.mark : role === "dim" || role === "faint" ? D.line.hair : D.line.wire);
  const a0 = g.globalAlpha;
  g.save();
  if (!o.noClip) { g.beginPath(); g.rect(0, 0, w, h); g.clip(); }
  g.lineCap = "round"; g.lineJoin = "round";
  for (const [key, path] of buckets) {
    const [role, band] = key.split("|");
    const alpha = (band === "h" ? (o.hiddenAlpha ?? (glassy ? 0.1 : 0)) : bands[+band]) * (role === "faint" ? 0.45 : 1);
    if (alpha <= 0) continue;
    g.strokeStyle = colOf(role);
    // Mission: a soft wide pass under the nearest lines reads as phosphor glow
    if (glassy && band === "0" && role !== "dim" && role !== "faint" && !o.noGlow) {
      g.globalAlpha = a0 * 0.13; g.lineWidth = widthOf(role) * 4; g.stroke(path);
    }
    g.globalAlpha = a0 * alpha; g.lineWidth = widthOf(role); g.stroke(path);
  }
  if (dots.length) {
    const dp = new Map();
    for (let i = 0; i < dots.length; i += 4) {
      // stars: three magnitude classes from a stable per-point hash
      const hv = Math.sin(dots[i + 2] * 12.9898) * 43758.5453, mag = hv - Math.floor(hv);
      const band = mag > 0.93 ? 0 : mag > 0.6 ? 1 : 2;
      const key = `${dots[i + 3]}|${band}`;
      let p = dp.get(key); if (!p) dp.set(key, (p = new Path2D()));
      const s = (glassy ? 2 : 3) * (band === 0 ? 1.6 : 1);
      p.rect(dots[i] - s / 2, dots[i + 1] - s / 2, s, s);
    }
    for (const [key, path] of dp) {
      const [role, band] = key.split("|");
      g.globalAlpha = a0 * [1, 0.6, 0.32][+band]; g.fillStyle = colOf(role); g.fill(path);
    }
  }
  g.restore();
  g.globalAlpha = a0; g.lineCap = "butt"; g.lineJoin = "miter";

  const pv = new THREE.Vector3(), pw = new THREE.Vector3();
  return (world) => {
    pv.copy(world).applyMatrix4(view);
    const d = -pv.z;
    const vis = d > near && !(occ.length && hiddenBy(pw.copy(world), _cam, occ));
    pv.applyMatrix4(proj);
    const [x, y] = toScreen(pv);
    return [x, y, d, vis];
  };
}

// Per-element scene cache, so geometry is built once and only transforms
// change per frame.
const cache = new Map();
export function sceneFor(key, build) {
  let s = cache.get(key);
  if (!s) {
    if (cache.size > 80) cache.clear();
    s = build();
    cache.set(key, s);
  }
  return s;
}
