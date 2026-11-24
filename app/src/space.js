// Orbital mechanics for the live space screens, computed locally:
// planet positions (JPL approximate Keplerian elements, Standish, valid
// 1800-2050), satellite positions from public two-line elements, and
// visible passes over a place.
//
// Satellites use a simplified propagator: Kepler's equation on the TLE's
// mean elements, with the mean-motion derivative and J2's secular drift of
// the node and perigee. That is not full SGP4: over a day it is good to tens
// of kilometres for low orbits, which moves a pass by well under a minute.

import { sunPosition } from "./astro.js";

const RAD = Math.PI / 180, DEG = 180 / Math.PI;
const jd = (ms) => ms / 86400000 + 2440587.5;
const norm360 = (a) => ((a % 360) + 360) % 360;

// ------------------------------------------------------------- planets
// a (AU), e, I, L, long. perihelion, long. node; then rates per century
const EL = {
  Mercury: [0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593, 0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081],
  Venus: [0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255, 0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418],
  Earth: [1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0, 0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0],
  Mars: [1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891, 0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343],
  Jupiter: [5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909, -0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106],
  Saturn: [9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448, -0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794],
  Uranus: [19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503, -0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589],
  Neptune: [30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574, 0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664],
};
export const PLANETS = Object.keys(EL);

function kepler(M, e) {
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 8; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return E;
}

// Heliocentric ecliptic position (AU) of each planet at a time (ms)
export function planetPositions(ms) {
  const T = (jd(ms) - 2451545) / 36525;
  const out = {};
  for (const [name, q] of Object.entries(EL)) {
    const a = q[0] + q[6] * T, e = q[1] + q[7] * T, I = (q[2] + q[8] * T) * RAD;
    const L = q[3] + q[9] * T, wbar = q[4] + q[10] * T, node = (q[5] + q[11] * T) * RAD;
    const w = wbar * RAD - node, M = norm360(L - wbar) * RAD;
    const E = kepler(M, e);
    const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    const cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(node), sO = Math.sin(node), cI = Math.cos(I), sI = Math.sin(I);
    const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
    const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
    const z = sw * sI * xp + cw * sI * yp;
    out[name] = { name, x, y, z, r: Math.hypot(x, y, z), lon: norm360(Math.atan2(y, x) * DEG), a, e };
  }
  const E = out.Earth;
  for (const p of Object.values(out)) {
    p.dist = Math.hypot(p.x - E.x, p.y - E.y, p.z - E.z);
    p.light = p.dist * 499.005 / 60; // minutes
  }
  return out;
}

// ---------------------------------------------------------- satellites
const MU = 398600.4418, RE = 6378.137, J2 = 0.00108263;

export function parseTLE(text) {
  const L = String(text).split(/\r?\n/).map((s) => s.trimEnd()).filter(Boolean);
  const out = [];
  for (let i = 0; i + 2 < L.length + 1; i++) {
    if (!L[i + 1] || !L[i + 2] || L[i + 1][0] !== "1" || L[i + 2][0] !== "2") continue;
    const l1 = L[i + 1], l2 = L[i + 2];
    const yy = +l1.slice(18, 20), day = +l1.slice(20, 32);
    const epoch = Date.UTC(yy < 57 ? 2000 + yy : 1900 + yy, 0, 1) + (day - 1) * 86400000;
    out.push({
      name: L[i].trim(), epoch, ndot: +l1.slice(33, 43),
      inc: +l2.slice(8, 16) * RAD, raan: +l2.slice(17, 25) * RAD, ecc: +("0." + l2.slice(26, 33).trim()),
      argp: +l2.slice(34, 42) * RAD, M: +l2.slice(43, 51) * RAD, n: +l2.slice(52, 63),
    });
    i += 2;
  }
  return out;
}

// Earth-centred inertial position (km) at a time (ms)
export function satECI(s, ms) {
  const dt = (ms - s.epoch) / 86400000; // days
  const revs = s.n * dt + s.ndot * dt * dt;
  const nRad = (s.n + 2 * s.ndot * dt) * 2 * Math.PI / 86400; // rad/s
  const a = Math.cbrt(MU / (nRad * nRad)), e = s.ecc;
  const p = a * (1 - e * e), k = 1.5 * J2 * (RE / p) ** 2 * nRad * 86400 * dt;
  const raan = s.raan - k * Math.cos(s.inc);
  const argp = s.argp + k * (2 - 2.5 * Math.sin(s.inc) ** 2);
  const M = s.M + revs * 2 * Math.PI;
  const E = kepler(M % (2 * Math.PI), e);
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(argp), sw = Math.sin(argp), cO = Math.cos(raan), sO = Math.sin(raan), cI = Math.cos(s.inc), sI = Math.sin(s.inc);
  return [
    (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
    (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
    sw * sI * xp + cw * sI * yp,
  ];
}
const gmst = (ms) => norm360(280.46061837 + 360.98564736629 * (jd(ms) - 2451545)) * RAD;
// The Sun's direction in the same frame (unit vector)
function sunECI(ms) {
  const n = jd(ms) - 2451545, L = (280.46 + 0.9856474 * n) * RAD, g = (357.528 + 0.9856003 * n) * RAD;
  const lam = L + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, eps = 23.439 * RAD;
  return [Math.cos(lam), Math.cos(eps) * Math.sin(lam), Math.sin(eps) * Math.sin(lam)];
}
// Azimuth / elevation of a satellite from a place, and whether it is sunlit
export function lookAngles(s, ms, place) {
  const r = satECI(s, ms), th = gmst(ms);
  const lat = place.lat * RAD, lon = place.lon * RAD + th;
  const o = [RE * Math.cos(lat) * Math.cos(lon), RE * Math.cos(lat) * Math.sin(lon), RE * Math.sin(lat)];
  const d = [r[0] - o[0], r[1] - o[1], r[2] - o[2]];
  // topocentric south-east-zenith
  const sl = Math.sin(lat), cl = Math.cos(lat), so = Math.sin(lon), co = Math.cos(lon);
  const S = sl * co * d[0] + sl * so * d[1] - cl * d[2];
  const Ea = -so * d[0] + co * d[1];
  const Z = cl * co * d[0] + cl * so * d[1] + sl * d[2];
  const range = Math.hypot(S, Ea, Z);
  const el = Math.asin(Z / range) * DEG, az = norm360(Math.atan2(Ea, -S) * DEG);
  const sun = sunECI(ms), proj = r[0] * sun[0] + r[1] * sun[1] + r[2] * sun[2];
  const perp = Math.hypot(r[0] - proj * sun[0], r[1] - proj * sun[1], r[2] - proj * sun[2]);
  return { az, el, range, lit: proj > 0 || perp > RE };
}

const compass = (az) => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(az / 45) % 8];

// Visible passes over a place in the next `hours`: above 10°, the
// satellite sunlit while the sky is dark (Sun below -6°). Runs in slices
// so the page never stalls.
export async function findPasses(sats, place, fromMs, hours = 24, step = 30) {
  const out = [], end = fromMs + hours * 3600e3;
  const dark = new Map();
  const isDark = (ms) => { const k = Math.floor(ms / 300e3); if (!dark.has(k)) dark.set(k, sunPosition(new Date(k * 300e3), place.lat, place.lon).alt < -6); return dark.get(k); };
  for (let i = 0; i < sats.length; i++) {
    const s = sats[i];
    if (s.n < 11) continue; // low orbits only
    let cur = null;
    for (let ms = fromMs; ms <= end; ms += step * 1000) {
      const la = lookAngles(s, ms, place);
      if (la.el > 10) {
        if (!cur) cur = { name: s.name, start: ms, max: la.el, maxAt: ms, az0: la.az, track: [], visible: false };
        cur.track.push([la.az, la.el, la.lit && isDark(ms)]);
        if (la.el > cur.max) { cur.max = la.el; cur.maxAt = ms; }
        if (la.lit && isDark(ms)) cur.visible = true;
        cur.az1 = la.az; cur.end = ms;
      } else if (cur) { if (cur.visible) out.push(cur); cur = null; }
    }
    if (cur && cur.visible) out.push(cur);
    if (i % 12 === 11) await new Promise((r) => setTimeout(r, 0));
  }
  out.sort((a, b) => a.start - b.start);
  for (const p of out) { p.from = compass(p.az0); p.to = compass(p.az1); p.mins = Math.max(1, Math.round((p.end - p.start) / 60000)); }
  return out;
}
