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
