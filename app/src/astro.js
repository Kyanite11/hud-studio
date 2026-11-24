// Sun, moon and orbit math for the live screens, computed locally.
// Sun and moon follow the published low-precision formulas (Astronomical
// Algorithms / the SunCalc approach): good to about a minute for rise and
// set times, which is plenty for a display.

const PI = Math.PI, rad = PI / 180, dayMs = 864e5, J1970 = 2440588, J2000 = 2451545;
const toDays = (date) => date / dayMs - 0.5 + J1970 - J2000;
const fromJulian = (j) => new Date((j + 0.5 - J1970) * dayMs);
const e = rad * 23.4397;
const ra = (l, b) => Math.atan2(Math.sin(l) * Math.cos(e) - Math.tan(b) * Math.sin(e), Math.cos(l));
const decl = (l, b) => Math.asin(Math.sin(b) * Math.cos(e) + Math.cos(b) * Math.sin(e) * Math.sin(l));
const sidereal = (d, lw) => rad * (280.16 + 360.9856235 * d) - lw;
const meanAnomaly = (d) => rad * (357.5291 + 0.98560028 * d);
const eclLon = (M) => M + rad * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + rad * 102.9372 + PI;
function sunCoords(d) { const L = eclLon(meanAnomaly(d)); return { dec: decl(L, 0), ra: ra(L, 0) }; }

// Sun altitude and azimuth (degrees) at a place and time.
export function sunPosition(date, lat, lon) {
  const lw = rad * -lon, phi = rad * lat, d = toDays(+date), c = sunCoords(d);
  const H = sidereal(d, lw) - c.ra;
  return {
    alt: Math.asin(Math.sin(phi) * Math.sin(c.dec) + Math.cos(phi) * Math.cos(c.dec) * Math.cos(H)) / rad,
    az: (Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(c.dec) * Math.cos(phi)) / rad + 180) % 360,
  };
}

// Sunrise, sunset and solar noon for the day containing `date` at a place.
// rise/set are null during polar day or night.
export function sunTimes(date, lat, lon) {
  const J0 = 0.0009, lw = rad * -lon, phi = rad * lat, d = toDays(+date);
  const n = Math.round(d - J0 - lw / (2 * PI));
  const ds = J0 + lw / (2 * PI) + n;
  const M = meanAnomaly(ds), L = eclLon(M), dec = decl(L, 0);
  const Jnoon = J2000 + ds + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
  const at = (h) => {
    const cosw = (Math.sin(h * rad) - Math.sin(phi) * Math.sin(dec)) / (Math.cos(phi) * Math.cos(dec));
    if (cosw < -1 || cosw > 1) return null;
    const Jset = J2000 + (J0 + (Math.acos(cosw) + lw) / (2 * PI) + n) + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * L);
    return [fromJulian(Jnoon - (Jset - Jnoon)), fromJulian(Jset)];
  };
  const s = at(-0.833), tw = at(-6);
  return { noon: fromJulian(Jnoon), rise: s && s[0], set: s && s[1], dawn: tw && tw[0], dusk: tw && tw[1], polar: s ? null : (Math.sin(phi) * Math.sin(dec) > 0 ? "day" : "night") };
}

// Point on Earth where the sun is overhead (degrees).
export function subsolar(date) {
  const d = toDays(+date), c = sunCoords(d);
  let lon = (c.ra - sidereal(d, 0)) / rad;
  lon = ((lon + 540) % 360) - 180;
  return { lat: c.dec / rad, lon };
}

function moonCoords(d) {
  const L = rad * (218.316 + 13.176396 * d), M = rad * (134.963 + 13.064993 * d), F = rad * (93.272 + 13.22935 * d);
  const l = L + rad * 6.289 * Math.sin(M), b = rad * 5.128 * Math.sin(F);
  return { ra: ra(l, b), dec: decl(l, b), dist: 385001 - 20905 * Math.cos(M) };
}

// Moon: illuminated fraction, phase (0 new, .25 first quarter, .5 full,
// .75 last quarter), age in days.
export function moonPhase(date) {
  const d = toDays(+date), s = sunCoords(d), m = moonCoords(d), sdist = 149598000;
  const phi = Math.acos(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra));
  const inc = Math.atan2(sdist * Math.sin(phi), m.dist - sdist * Math.cos(phi));
  const angle = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
  const phase = 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / PI;
  return { fraction: (1 + Math.cos(inc)) / 2, phase, age: phase * 29.530588, dist: m.dist };
}
const PHASES = ["New moon", "Waxing crescent", "First quarter", "Waxing gibbous", "Full moon", "Waning gibbous", "Last quarter", "Waning crescent"];
export const phaseName = (p) => PHASES[Math.floor(((p + 1 / 16) % 1) * 8)];
// Next time the phase crosses `target` (0 new, 0.5 full), searched hourly.
export function nextPhase(date, target) {
  let t = +date, prev = (moonPhase(t).phase - target + 1) % 1;
  for (let i = 0; i < 24 * 31; i++) {
    t += 3600e3;
    const k = (moonPhase(t).phase - target + 1) % 1;
    if (k < prev - 0.5) return new Date(t);
    prev = k;
  }
  return null;
}

// ---------------------------------------------------------------- orbits

// A circular-orbit model of the space station, anchored to one fix. Good
// for a few hours either side of the fix; the live feed re-anchors it.
const INC = 51.64 * rad, PERIOD = 92.68 * 60, WE = 7.2921159e-5;
export function orbitFrom(fix) {
  const sinU = Math.max(-1, Math.min(1, Math.sin(fix.lat * rad) / Math.sin(INC)));
  let u0 = Math.asin(sinU);
  if (!fix.ascending) u0 = PI - u0;
  const node = fix.lon * rad - Math.atan2(Math.cos(INC) * Math.sin(u0), Math.cos(u0));
  return { u0, node, t0: fix.t, alt: fix.alt, vel: fix.vel };
}
export function orbitAt(o, t) {
  const dt = t - o.t0, u = o.u0 + (2 * PI * dt) / PERIOD;
  const lat = Math.asin(Math.sin(INC) * Math.sin(u)) / rad;
  let lon = (o.node + Math.atan2(Math.cos(INC) * Math.sin(u), Math.cos(u)) - WE * dt) / rad;
  lon = ((lon % 360) + 540) % 360 - 180;
  return { lat, lon };
}
export const ORBIT_PERIOD = PERIOD;
