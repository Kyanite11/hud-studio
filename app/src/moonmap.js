// The real Moon, from NASA's public-domain lunar color map (LRO / LROC,
// CGI Moon Kit, NASA Scientific Visualization Studio). The equirectangular
// map is projected onto the near side and lit for the current phase, once
// per phase step and size, into a cached canvas. Mission draws it crisp in
// cool grey; Cathode as ordered-dither phosphor cells.

const MAP_URL = new URL("../assets/moon-lroc-1k.jpg", import.meta.url).href;
let map = null, loading = false;

function load() {
  if (loading) return;
  loading = true;
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    const cv = document.createElement("canvas");
    cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    const lum = new Float32Array(cv.width * cv.height);
    for (let i = 0; i < lum.length; i++) lum[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
    map = { w: cv.width, h: cv.height, lum };
  };
  img.onerror = () => { loading = false; };
  img.src = MAP_URL;
}

export const moonReady = () => { if (!map) load(); return !!map; };

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const cache = new Map(); // a few sizes at once (studio, thumbnails, showcase)
// size: diameter in output px. phase: 0 new, 0.5 full, 1 new.
// style: "crisp" | "dither". tint: hex color (dither ink, or crisp tint).
export function moonCanvas(size, phase, style, tint, cell = 4) {
  if (!moonReady()) return null;
  size = Math.max(16, Math.round(size));
  const key = `${size}|${Math.round(phase * 500)}|${style}|${tint}|${cell}`;
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement("canvas");
  cv.width = size; cv.height = size;
  const g = cv.getContext("2d");
  const img = g.createImageData(size, size), px = img.data;
  // sun direction in view space: x right, y up, z toward us
  const th = phase * Math.PI * 2, Lx = Math.sin(th), Lz = -Math.cos(th);
  const R = size / 2, [tr, tg, tb] = rgbOf(tint);
  const sample = (nx, ny) => {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const lon = Math.atan2(nx, nz), lat = Math.asin(Math.max(-1, Math.min(1, ny)));
    const u = Math.floor((0.5 + lon / (Math.PI * 2)) * map.w) % map.w;
    const v = Math.min(map.h - 1, Math.floor((0.5 - lat / Math.PI) * map.h));
    const alb = map.lum[v * map.w + u];
    // Lommel-Seeliger: the Moon is nearly flat-lit, with a soft terminator
    const mu0 = nx * Lx + nz * Lz, mu = nz;
    const lit = mu0 > 0 ? (2 * mu0) / (mu0 + mu + 1e-3) : 0;
    const soft = Math.max(0, Math.min(1, (mu0 + 0.02) / 0.06));
    return alb * (0.9 * Math.min(1.25, lit) * soft + 0.035); // + earthshine
  };
  if (style === "dither") {
    for (let cy = 0; cy < size; cy += cell) for (let cx = 0; cx < size; cx += cell) {
      const nx = (cx + cell / 2 - R) / R, ny = -(cy + cell / 2 - R) / R;
      if (nx * nx + ny * ny > 1) continue;
      const v = Math.min(1, sample(nx, ny) * 1.35);
      if (v <= BAYER[((cy / cell) & 3) * 4 + ((cx / cell) & 3)]) continue;
      for (let y = cy; y < Math.min(size, cy + cell - 1); y++) for (let x = cx; x < Math.min(size, cx + cell - 1); x++) {
        const i = (y * size + x) * 4; px[i] = tr; px[i + 1] = tg; px[i + 2] = tb; px[i + 3] = 255;
      }
    }
  } else {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const nx = (x + 0.5 - R) / R, ny = -(y + 0.5 - R) / R, d2 = nx * nx + ny * ny;
      if (d2 > 1) continue;
      const v = Math.min(1, sample(nx, ny) * 1.15);
      // antialiased limb
      const edge = Math.max(0, Math.min(1, (1 - Math.sqrt(d2)) * R));
      const i = (y * size + x) * 4;
      // cool grey, leaning toward the dialect's ink in the shadows
      px[i] = Math.round(255 * v * (0.82 + 0.18 * tr / 255));
      px[i + 1] = Math.round(255 * v * (0.86 + 0.14 * tg / 255));
      px[i + 2] = Math.round(255 * v * (0.9 + 0.1 * tb / 255));
      px[i + 3] = Math.round(255 * edge);
    }
  }
  g.putImageData(img, 0, 0);
  cache.set(key, cv);
  if (cache.size > 6) cache.delete(cache.keys().next().value);
  return cv;
}

// ---- the Moon as linework (Mission): contour lines traced from the same
// lunar map, so the maria outlines are the real ones; the seas hatched; the
// major craters as rings; a faint graticule. Local coords, center 0,0,
// radius R. Cached per size; null until the map has loaded.
const CRATERS = [ // name, lat, lon, diameter km
  ["Tycho", -43.3, -11.2, 85], ["Copernicus", 9.6, -20.1, 93], ["Kepler", 8.1, -38.0, 32], ["Aristarchus", 23.7, -47.4, 40],
  ["Plato", 51.6, -9.4, 101], ["Clavius", -58.4, -14.4, 225], ["Grimaldi", -5.2, -68.3, 173], ["Langrenus", -8.9, 61.0, 132],
  ["Petavius", -25.3, 60.4, 177], ["Theophilus", -11.4, 26.4, 100], ["Archimedes", 29.7, -4.0, 83], ["Ptolemaeus", -9.3, -1.9, 154],
];
const lineCache = new Map();
export function moonLines(R) {
  if (!moonReady()) return null;
  R = Math.max(20, Math.round(R));
  if (lineCache.has(R)) return lineCache.get(R);
  const lumAt = (nx, ny) => {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const lon = Math.atan2(nx, nz), lat = Math.asin(Math.max(-1, Math.min(1, ny)));
    const u = Math.floor((0.5 + lon / (Math.PI * 2)) * map.w) % map.w;
    const v = Math.min(map.h - 1, Math.floor((0.5 - lat / Math.PI) * map.h));
    return map.lum[v * map.w + u];
  };
  // a smoothed grid of albedo over the disk
  const N = 140, val = new Float32Array((N + 1) * (N + 1)), inDisk = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const nx = (i / N) * 2 - 1, ny = 1 - (j / N) * 2;
    let s = 0, n = 0;
    if (nx * nx + ny * ny < 0.995) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = nx + dx * 0.006, y = ny + dy * 0.006; if (x * x + y * y < 1) { s += lumAt(x, y); n++; } }
    }
    const v = n ? s / n : 1;
    val[j * (N + 1) + i] = v; if (n) inDisk.push(v);
  }
  inDisk.sort((a, b) => a - b);
  const q = (p) => inDisk[Math.floor(p * (inDisk.length - 1))];
  const thr = [q(0.3), q(0.14)];
  const P = (i, j) => [(i / N) * 2 * R - R, (j / N) * 2 * R - R];
  // marching squares
  const contour = (th) => {
    const path = new Path2D();
    const at = (i, j) => val[j * (N + 1) + i];
    const lerpP = (a, b, va, vb) => { const k = (th - va) / (vb - va || 1e-6); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const v0 = at(i, j), v1 = at(i + 1, j), v2 = at(i + 1, j + 1), v3 = at(i, j + 1);
      const c = (v0 < th) | ((v1 < th) << 1) | ((v2 < th) << 2) | ((v3 < th) << 3);
      if (c === 0 || c === 15) continue;
      const p0 = P(i, j), p1 = P(i + 1, j), p2 = P(i + 1, j + 1), p3 = P(i, j + 1);
      const e = [lerpP(p0, p1, v0, v1), lerpP(p1, p2, v1, v2), lerpP(p2, p3, v2, v3), lerpP(p3, p0, v3, v0)];
      const segs = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[0, 2]], 10: [[0, 1], [2, 3]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[0, 3]] }[c];
      for (const [a, b] of segs) { path.moveTo(e[a][0], e[a][1]); path.lineTo(e[b][0], e[b][1]); }
    }
    return path;
  };
  // hatching across the seas
  const hatch = new Path2D(), gap = Math.max(4, R / 34), step = Math.max(1.5, R / 160);
  for (let d = -2 * R; d < 2 * R; d += gap) {
    let on = null;
    for (let s = -1.5 * R; s <= 1.5 * R; s += step) {
      const x = (s + d) / Math.SQRT2, y = (s - d) / Math.SQRT2, nx = x / R, ny = -y / R;
      const inside = nx * nx + ny * ny < 0.98 && lumAt(nx, ny) < thr[0];
      if (inside && !on) on = [x, y];
      if (!inside && on) { hatch.moveTo(on[0], on[1]); hatch.lineTo(x, y); on = null; }
    }
  }
  // graticule and craters (orthographic)
  const grid = new Path2D(), craters = new Path2D(), rad = Math.PI / 180;
  const proj = (lat, lon) => [R * Math.cos(lat) * Math.sin(lon), -R * Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
  for (let lon = -60; lon <= 60; lon += 30) for (let k = 0; k <= 36; k++) { const [x, y] = proj((-90 + k * 5) * rad, lon * rad); k ? grid.lineTo(x, y) : grid.moveTo(x, y); }
  for (let lat = -60; lat <= 60; lat += 30) for (let k = 0; k <= 36; k++) { const [x, y] = proj(lat * rad, (-90 + k * 5) * rad); k ? grid.lineTo(x, y) : grid.moveTo(x, y); }
  for (const [, lat, lon, dkm] of CRATERS) {
    const [x, y, z] = proj(lat * rad, lon * rad); if (z <= 0.05) continue;
    const r = (dkm / 2 / 1737.4) * R, ang = Math.atan2(y, x);
    craters.moveTo(x + Math.cos(ang) * r * z, y + Math.sin(ang) * r * z);
    craters.ellipse(x, y, r * z, r, ang, 0, Math.PI * 2);
  }
  // ray systems: Tycho's and Copernicus's bright rays, the Moon's signature
  const rays = new Path2D();
  for (const [lat, lon, n, len] of [[-43.3, -11.2, 14, 0.75], [9.6, -20.1, 11, 0.38], [8.1, -38.0, 7, 0.22]]) {
    const [x, y] = proj(lat * rad, lon * rad);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.sin(k * 7.3) * 0.18, L = R * len * (0.45 + 0.55 * Math.abs(Math.sin(k * 3.7 + lat)));
      const r0 = R * 0.035;
      let X = x + Math.cos(a) * L, Y = y + Math.sin(a) * L;
      const d = Math.hypot(X, Y); if (d > R * 0.97) { X *= R * 0.97 / d; Y *= R * 0.97 / d; }
      rays.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); rays.lineTo(X, Y);
    }
  }
  // the seas' names, for an instrument read-out look
  const labels = [["MARE IMBRIUM", 34, -16], ["MARE SERENITATIS", 28, 17.5], ["MARE TRANQUILLITATIS", 8.5, 31], ["MARE CRISIUM", 17, 59],
    ["OCEANUS PROCELLARUM", 20, -57], ["MARE NUBIUM", -21, -17], ["MARE FECUNDITATIS", -8, 51], ["TYCHO", -43.3, -11.2], ["COPERNICUS", 9.6, -20.1]]
    .map(([nm, lat, lon]) => { const [x, y] = proj(lat * rad, lon * rad); return [nm, x, y]; });
  const out = { seas: contour(thr[0]), deep: contour(thr[1]), hatch, grid, craters, rays, labels };
  lineCache.set(R, out);
  if (lineCache.size > 6) lineCache.delete(lineCache.keys().next().value);
  return out;
}
