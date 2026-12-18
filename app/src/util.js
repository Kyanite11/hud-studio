// Small helpers shared by modules. Everything is deterministic in time so
// playback and export always match.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const ramp = (t, t0, dur) => clamp((t - t0) / dur);
export const easeOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
export const easeInOut = (k) => (k = clamp(k), k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

export function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
export function hash2(x, y) { return hash1(x * 17.13 + y * 91.7); }
export function vnoise(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(hash1(i + seed * 57.3), hash1(i + 1 + seed * 57.3), u) * 2 - 1;
}
export function vnoise2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  return lerp(lerp(corner(ix, iy, seed), corner(ix + 1, iy, seed), ux), lerp(corner(ix, iy + 1, seed), corner(ix + 1, iy + 1, seed), ux), uy);
}
// Neighboring samples share their grid corners, so each corner is remembered.
// Same values as hashing every time, several times faster.
const CN = new Float64Array(4096).fill(NaN), CV = new Float64Array(4096);
function corner(a, b, seed) {
  const n = a * 12.9898 + b * 78.233 + seed * 31.7, i = (a * 73 + b * 1949 + seed * 619) & 4095;
  if (CN[i] !== n) { CN[i] = n; CV[i] = hash1(n); }
  return CV[i];
}

export function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
export function hexMix(a, b, k) {
  const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
  const ch = (s) => Math.round(lerp((A >> s) & 255, (B >> s) & 255, k));
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

export function line(g, x0, y0, x1, y1) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }

export function rrect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Draw an image to cover a box.
export function cover(g, img, x, y, w, h) {
  const k = Math.max(w / img.width, h / img.height);
  const iw = img.width * k, ih = img.height * k;
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
}

export const pad = (v, n) => String(Math.floor(Math.abs(v))).padStart(n, "0");

export function fmtNum(v, dec = 0, group = true) {
  const s = Math.abs(v).toFixed(dec);
  let [i, f] = s.split(".");
  if (group) i = i.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (v < 0 ? "-" : "") + i + (f ? "." + f : "");
}

export function hms(sec) {
  sec = Math.max(0, Math.floor(sec));
  return `${pad(sec / 3600, 2)}:${pad((sec / 60) % 60, 2)}:${pad(sec % 60, 2)}`;
}

let uid = 0;
export const nextId = (p = "el") => `${p}${++uid}${Math.floor(Math.random() * 1e4).toString(36)}`;
