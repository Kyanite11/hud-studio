// Live data for live templates. Each source has sample data (shown at once
// and kept when offline) and a loader for a free, keyless public feed.
// Templates list the sources they need in `data`; modules read them from
// c.data[<source>], and text reads them as {source.key} or {l0.key}.
//
// Feeds: Open-Meteo (weather, place lookup), wheretheiss.at (station
// position), Launch Library 2 free tier (launches), USGS GeoJSON
// (earthquakes), NASA DSN Now (antennas), NOAA SWPC (space weather),
// CelesTrak (satellite elements), NASA NeoWs (asteroids, demo key). Sun, moon, planets, world clocks and
// satellite passes are computed locally.

import { loadWeather, sampleWeather } from "./weather.js";
import { orbitFrom, orbitAt, ORBIT_PERIOD, sunTimes, sunPosition, moonPhase, phaseName, nextPhase } from "./astro.js";
import { hms } from "./util.js";
import { planetPositions, parseTLE, findPasses, lookAngles } from "./space.js";

const now = () => Date.now();
const pad = (n) => String(n).padStart(2, "0");
const getJSON = async (url, ms = 9000) => {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error(r.status); return await r.json(); }
  finally { clearTimeout(timer); }
};
const cacheGet = (k, ttl) => { try { const o = JSON.parse(localStorage.getItem(k)); return o && now() - o.at < ttl ? o.v : null; } catch { return null; } };
const cacheSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify({ at: now(), v })); } catch {} };

// "2 h 14 m", "3 d 4 h", "T-00:04:12" style helpers
function until(ms) {
  const s = Math.round(ms / 1000);
  const sign = s < 0 ? "+" : "-";
  const a = Math.abs(s);
  if (a >= 86400) return `T${sign}${Math.floor(a / 86400)}D ${hms(a % 86400)}`;
  return `T${sign}${hms(a)}`;
}
function ago(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (m < 60) return `${m} MIN AGO`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h} H AGO` : `${Math.floor(h / 24)} D AGO`;
}

// ------------------------------------------------------- place lookups
const placeCache = new Map();
const KNOWN = {
  "los angeles": [34.05, -118.24, "America/Los_Angeles"], "new york": [40.71, -74.01, "America/New_York"],
  tokyo: [35.68, 139.69, "Asia/Tokyo"], london: [51.51, -0.13, "Europe/London"], paris: [48.86, 2.35, "Europe/Paris"],
  berlin: [52.52, 13.4, "Europe/Berlin"], sydney: [-33.87, 151.21, "Australia/Sydney"], houston: [29.76, -95.37, "America/Chicago"],
  "cape canaveral": [28.39, -80.6, "America/New_York"], baikonur: [45.62, 63.31, "Asia/Almaty"], moscow: [55.76, 37.62, "Europe/Moscow"],
  "hong kong": [22.32, 114.17, "Asia/Hong_Kong"], singapore: [1.35, 103.82, "Asia/Singapore"], dubai: [25.2, 55.27, "Asia/Dubai"],
  "mexico city": [19.43, -99.13, "America/Mexico_City"], "sao paulo": [-23.55, -46.63, "America/Sao_Paulo"], reykjavik: [64.15, -21.94, "Atlantic/Reykjavik"],
  utc: [0, 0, "UTC"], "san francisco": [37.77, -122.42, "America/Los_Angeles"], chicago: [41.88, -87.63, "America/Chicago"],
  seoul: [37.57, 126.98, "Asia/Seoul"], mumbai: [19.08, 72.88, "Asia/Kolkata"], kourou: [5.16, -52.65, "America/Cayenne"],
};
export function knownPlace(name) {
  const k = String(name || "").trim().toLowerCase();
  const p = KNOWN[k];
  return p ? { name: name.trim(), lat: p[0], lon: p[1], tz: p[2] } : null;
}
async function lookup(name) {
  const k = String(name || "").trim().toLowerCase();
  if (!k) return null;
  if (placeCache.has(k)) return placeCache.get(k);
  const geo = await getJSON(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name.trim())}&count=1&language=en&format=json`);
  const p = geo.results && geo.results[0];
  const v = p ? { name: p.name, lat: p.latitude, lon: p.longitude, tz: p.timezone || "UTC" } : null;
  placeCache.set(k, v);
  return v;
}
const timeIn = (d, tz, secs) => { try { return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", ...(secs ? { second: "2-digit" } : {}), hour12: false, timeZone: tz }).format(d); } catch { return "--:--"; } };
const dateIn = (d, tz) => { try { return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: tz }).format(d).toUpperCase(); } catch { return ""; } };

// ------------------------------------------------------------- station
function stationData(o, live) {
  const d = {
    live, orbit: o, period: ORBIT_PERIOD,
    at(t) { return orbitAt(o, t); },
    get pos() { return orbitAt(o, now() / 1000); },
    get lat() { const v = this.pos.lat; return `${Math.abs(v).toFixed(2)}°${v >= 0 ? "N" : "S"}`; },
    get lon() { const v = this.pos.lon; return `${Math.abs(v).toFixed(2)}°${v >= 0 ? "E" : "W"}`; },
    get alt() { return (o.alt || 418).toFixed(1); },
    get vel() { return Math.round(o.vel || 27580).toLocaleString("en-US"); },
    get rev() { return Math.floor((now() / 1000 - Date.UTC(1998, 10, 20) / 1000) / ORBIT_PERIOD).toLocaleString("en-US"); },
    vis: o.vis || "daylight",
    status: live ? "LIVE  ·  WHERETHEISS.AT  ·  MODEL BETWEEN FIXES" : "SAMPLE ORBIT  ·  OFFLINE",
  };
  return d;
}

// ---------------------------------------------------------- launches
// Fictional vehicles and payloads at plausible sites, clearly marked as sample.
const SAMPLE_LAUNCHES = [
  ["Kestrel 9", "Relay Sat 14", "Coastal Launch Complex 2", 2.4, "LEO", 28.5, -80.6],
  ["Heron Heavy", "Deep Survey 3", "Equatorial Pad 1", 27, "GTO", 5.2, -52.8],
  ["Kestrel 9", "Crew Rotation 8", "Coastal Launch Complex 2", 75, "ISS", 28.5, -80.6],
  ["Tern", "Cubesat Rideshare", "Island Pad B", 130, "SSO", -39.3, 177.9],
  ["Albatross 2", "Weather Watch 6", "Northern Range 4", 220, "MEO", 62.9, 40.6],
  ["Heron", "Lunar Lander 2", "Desert Range 3", 300, "TLI", 40.9, 100.3],
];
function launchRow(r) {
  return {
    ...r,
    get tminus() { return until(r.netMs - now()); },
    get net() { return new Date(r.netMs).toISOString(); },
    get when() { const d = new Date(r.netMs); return `${pad(d.getUTCDate())} ${d.toUTCString().slice(8, 11).toUpperCase()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}Z`; },
  };
}
const sampleLaunches = () => {
  const t0 = Math.floor(now() / 3600e3) * 3600e3;
  const list = SAMPLE_LAUNCHES.map(([rocket, payload, site, h, orbit, lat, lon]) => launchRow({ rocket, payload, site, orbit, lat, lon, status: "GO", netMs: t0 + h * 3600e3 }));
  return { live: false, list, status: "SAMPLE MANIFEST  ·  OFFLINE" };
};
function parseLaunches(j) {
  const list = (j.results || []).map((r) => {
    const [rocket, payload] = String(r.name || "").split("|").map((s) => s.trim());
    const pad = r.pad && typeof r.pad === "object" ? r.pad : null;
    return launchRow({
      rocket: (rocket || "").replace(/ Block \d+/i, ""), payload: payload || r.mission?.name || "",
      site: (pad && (pad.location?.name || pad.name)) || r.location || (typeof r.pad === "string" ? r.pad : ""),
      orbit: r.mission?.orbit?.abbrev || r.orbit || "",
      lat: pad && pad.latitude != null ? +pad.latitude : null, lon: pad && pad.longitude != null ? +pad.longitude : null,
      status: (r.status && (r.status.abbrev || r.status.name)) || "TBD",
      netMs: Date.parse(r.net),
    });
  }).filter((r) => r.netMs && r.netMs > now() - 3600e3);
  return list.length ? { live: true, list, status: "LIVE  ·  LAUNCH LIBRARY 2" } : null;
}

// ------------------------------------------------------------- quakes
const SAMPLE_QUAKES = [
  [5.8, "Off the coast of Honshu, Japan", 38.3, 142.4, 30, 1.2], [4.9, "Southern Peru", -15.6, -74.1, 45, 3.5],
  [4.4, "Tonga Islands", -20.1, -174.5, 110, 5], [3.1, "Central California", 36.2, -120.8, 8, 6.2],
  [6.1, "Banda Sea", -6.9, 129.6, 160, 9], [4.6, "Aegean Sea", 38.6, 25.9, 12, 11], [3.4, "Southern Alaska", 61.3, -150.1, 40, 13],
  [5.2, "Northern Chile", -21.4, -68.9, 100, 16], [2.8, "Puerto Rico region", 18.9, -66.4, 20, 19], [4.1, "Mindanao, Philippines", 7.1, 126.6, 60, 22],
];
function quakeData(list, live) {
  list.sort((a, b) => b.time - a.time);
  const max = list.reduce((m, q) => (q.mag > m.mag ? q : m), list[0] || { mag: 0, place: "" });
  const row = (q) => q && ({ ...q, get ago() { return ago(now() - q.time); }, m: q.mag.toFixed(1), depthKm: Math.round(q.depth) + " KM" });
  const rows = list.map(row);
  return {
    live, list: rows, count: list.length, max: row(max), maxMag: max ? max.mag.toFixed(1) : "-",
    big: list.filter((q) => q.mag >= 4.5).length, maxPlace: max ? String(max.place || "").toUpperCase() : "",
    status: live ? "LIVE  ·  USGS  ·  M2.5+ PAST 24 H" : "SAMPLE DATA  ·  OFFLINE",
  };
}
const shortPlace = (s) => String(s || "").replace(/^\d+ ?km [NSEW]{1,3} of /i, "").replace(/, (CA|California)$/, ", California").slice(0, 34);

// ---------------------------------------------------------------- sky
function skyData(place, live) {
  const memo = { key: 0 };
  const calc = () => {
    const minute = Math.floor(now() / 60000);
    if (memo.key === minute) return memo;
    const d = new Date();
    const st = sunTimes(d, place.lat, place.lon), sp = sunPosition(d, place.lat, place.lon), mp = moonPhase(d);
    const len = st.rise && st.set ? (st.set - st.rise) / 1000 : st.polar === "day" ? 86400 : 0;
    Object.assign(memo, {
      key: minute, st, sp, mp,
      sunrise: st.rise ? timeIn(st.rise, place.tz) : "--:--", sunset: st.set ? timeIn(st.set, place.tz) : "--:--",
      noon: timeIn(st.noon, place.tz), dawn: st.dawn ? timeIn(st.dawn, place.tz) : "--:--", dusk: st.dusk ? timeIn(st.dusk, place.tz) : "--:--",
      daylen: `${Math.floor(len / 3600)} H ${pad(Math.floor((len % 3600) / 60))} M`,
      sunalt: `${sp.alt.toFixed(1)}°`, sunaz: `${sp.az.toFixed(0)}°`,
      illum: Math.round(mp.fraction * 100), phase: phaseName(mp.phase).toUpperCase(), age: mp.age.toFixed(1),
      full: (() => { const n = nextPhase(d, 0.5); return n ? dateIn(n, place.tz) : "-"; })(),
      newm: (() => { const n = nextPhase(d, 0); return n ? dateIn(n, place.tz) : "-"; })(),
    });
    return memo;
  };
  const o = {
    live, place, name: place.name.toUpperCase(),
    coords: `${Math.abs(place.lat).toFixed(2)}°${place.lat >= 0 ? "N" : "S"}  ${Math.abs(place.lon).toFixed(2)}°${place.lon >= 0 ? "E" : "W"}`,
    get local() { return timeIn(new Date(), place.tz, true); },
    status: live ? "COMPUTED LOCALLY  ·  PLACE FROM OPEN-METEO" : "COMPUTED LOCALLY",
  };
  for (const k of ["sunrise", "sunset", "noon", "dawn", "dusk", "daylen", "sunalt", "sunaz", "illum", "phase", "age", "full", "newm", "st", "sp", "mp"]) {
    Object.defineProperty(o, k, { get: () => calc()[k], enumerable: true });
  }
  return o;
}

// -------------------------------------------------------------- clocks
function clockData(places, live) {
  return { live, list: places.filter(Boolean).map((p) => ({ ...p, get time() { return timeIn(new Date(), p.tz); }, get secs() { return timeIn(new Date(), p.tz, true); } })) };
}
const clockNames = (f) => String(f.clocks || "").split(/\n|,/).map((s) => s.trim()).filter(Boolean).slice(0, 6);


// ------------------------------------------------------ deep space network
const DSN_SITES = { gdscc: ["Goldstone", 35.43, -116.89], mdscc: ["Madrid", 40.43, -4.25], cdscc: ["Canberra", -35.4, 148.98] };
let dsnNames = null;
async function dsnFriendly() {
  if (dsnNames) return dsnNames;
  dsnNames = {};
  try {
    const x = new DOMParser().parseFromString(await (await fetch("https://eyes.nasa.gov/dsn/config.xml")).text(), "text/xml");
    for (const s of x.querySelectorAll("spacecraftMap > spacecraft")) dsnNames[s.getAttribute("name").toLowerCase()] = s.getAttribute("friendlyName");
  } catch {}
  return dsnNames;
}
const fmtRate = (bps) => (bps >= 1e6 ? (bps / 1e6).toFixed(1) + " MB/S" : bps >= 1e3 ? (bps / 1e3).toFixed(1) + " KB/S" : bps > 0 ? Math.round(bps) + " B/S" : "--");
const fmtLight = (s) => (s <= 0 ? "--" : s < 120 ? s.toFixed(1) + " S" : s < 7200 ? (s / 60).toFixed(1) + " MIN" : (s / 3600).toFixed(1) + " H");
function dsnData(sites, live) {
  const dishes = sites.flatMap((s) => s.dishes);
  for (const x of dishes) { x.rate = fmtRate(x.down); x.light = fmtLight(x.rtlt / 2); }
  const talking = dishes.filter((d) => d.target);
  const far = [...talking].sort((a, b) => b.rtlt - a.rtlt)[0];
  return {
    live, sites, list: talking.map((d) => ({ ...d, site: d.site, dish: d.name, craft: d.target, rate: fmtRate(d.down), light: fmtLight(d.rtlt / 2), band: d.band })),
    count: talking.length, dishes: dishes.length,
    farthest: far ? far.target : "--", farLight: far ? fmtLight(far.rtlt / 2) : "--",
    status: live ? "LIVE  ·  NASA DSN NOW" : "SAMPLE SNAPSHOT  ·  OFFLINE",
  };
}
const SAMPLE_DSN = [
  ["gdscc", [["DSS14", 132, 31, "Voyager 1", 21.6e9 * 2 / 299792, 160, "X"], ["DSS24", 178, 37, "Solar and Heliospheric Observatory", 8.3, 245800, "S"], ["DSS25", 158, 22, "Europa Clipper", 60.6, 31250, "X"], ["DSS26", 0, 90, null]]],
  ["mdscc", [["DSS63", 220, 18, "Mars Reconnaissance Orbiter", 1210, 2.2e6, "X"], ["DSS65", 105, 50, "Lunar Reconnaissance Orbiter", 2.6, 1.1e5, "S"], ["DSS56", 250, 41, "James Webb Space Telescope", 10.1, 2.8e7, "K"], ["DSS55", 0, 90, null]]],
  ["cdscc", [["DSS43", 70, 24, "Voyager 2", 18.2e9 * 2 / 299792, 160, "X"], ["DSS34", 300, 55, "Parker Solar Probe", 820, 6.4e4, "X"], ["DSS35", 40, 33, "Mars 2020 Perseverance", 1210, 1.3e5, "X"], ["DSS36", 0, 90, null]]],
];
const sampleDsn = () => dsnData(SAMPLE_DSN.map(([id, ds]) => ({ id, name: DSN_SITES[id][0], lat: DSN_SITES[id][1], lon: DSN_SITES[id][2],
  dishes: ds.map(([name, az, el, target, rtlt, down, band]) => ({ name, site: DSN_SITES[id][0], az, el, target, rtlt: rtlt || 0, down: down || 0, band: band || "", up: !!target })) })), false);
async function loadDsn() {
  const names = await dsnFriendly();
  const x = new DOMParser().parseFromString(await (await fetch("https://eyes.nasa.gov/dsn/data/dsn.xml?r=" + Math.floor(now() / 5000))).text(), "text/xml");
  const sites = [];
  let cur = null;
  for (const n of x.documentElement.children) {
    if (n.tagName === "station") {
      const id = n.getAttribute("name"), S = DSN_SITES[id] || [n.getAttribute("friendlyName"), 0, 0];
      cur = { id, name: S[0], lat: S[1], lon: S[2], dishes: [] }; sites.push(cur);
    } else if (n.tagName === "dish" && cur) {
      const down = [...n.querySelectorAll("downSignal")].find((q) => q.getAttribute("active") === "true");
      const up = [...n.querySelectorAll("upSignal")].find((q) => q.getAttribute("active") === "true");
      const tg = [...n.querySelectorAll("target")].find((q) => +q.getAttribute("rtlt") > 0 && +q.getAttribute("id") !== 99);
      const code = tg ? tg.getAttribute("name").toLowerCase() : null;
      cur.dishes.push({
        name: n.getAttribute("name"), site: cur.name, az: +n.getAttribute("azimuthAngle"), el: +n.getAttribute("elevationAngle"),
        activity: n.getAttribute("activity") || "", target: code ? (names[code] || code.toUpperCase()) : null,
        rtlt: tg ? +tg.getAttribute("rtlt") : 0, down: down ? +down.getAttribute("dataRate") || 0 : 0, band: (down || up) ? (down || up).getAttribute("band") : "", up: !!up,
      });
    }
  }
  return sites.length ? dsnData(sites, true) : null;
}

// ------------------------------------------------------------- planets
const AU_KM = 149597870.7;
function planetData() {
  const memo = { key: -1 };
  const calc = () => {
    const k = Math.floor(now() / 600000);
    if (memo.key === k) return memo;
    const P = planetPositions(now());
    Object.assign(memo, { key: k, P, list: Object.values(P).filter((p) => p.name !== "Earth").map((p) => ({ name: p.name.toUpperCase(), au: p.dist.toFixed(2), light: p.light < 60 ? p.light.toFixed(1) + " MIN" : (p.light / 60).toFixed(2) + " H", lon: p.lon.toFixed(1) + "°", r: p.r.toFixed(2) })) });
    return memo;
  };
  const o = { live: true, status: "COMPUTED LOCALLY  ·  JPL ELEMENTS", get date() { return new Date().toISOString().slice(0, 10); } };
  for (const k of ["P", "list"]) Object.defineProperty(o, k, { get: () => calc()[k], enumerable: true });
  Object.defineProperty(o, "marsAU", { get: () => calc().P.Mars.dist.toFixed(2), enumerable: true });
  Object.defineProperty(o, "marsLight", { get: () => calc().list.find((q) => q.name === "MARS").light, enumerable: true });
  return o;
}

// ------------------------------------------------------- space weather
const KP_WORDS = ["QUIET", "QUIET", "QUIET", "UNSETTLED", "ACTIVE", "MINOR STORM", "MODERATE STORM", "STRONG STORM", "SEVERE STORM", "EXTREME STORM"];
function swxData(o, live) {
  const kp = o.kp.length ? o.kp[o.kp.length - 1].kp : 0;
  return {
    live, ...o, kpNow: kp.toFixed(1), kpWord: KP_WORDS[Math.min(9, Math.floor(kp + 0.34))],
    speed: o.speed != null ? Math.round(o.speed) : "--", bz: o.bz != null ? (o.bz > 0 ? "+" : "") + o.bz.toFixed(1) : "--", bt: o.bt != null ? o.bt.toFixed(1) : "--",
    scales: o.scales || "R0  S0  G0",
    // how far south the oval reaches, roughly: 66.5° at Kp 0, ~2° per Kp step
    edge: (66.5 - kp * 2.1).toFixed(0) + "°",
    status: live ? "LIVE  ·  NOAA SWPC" : "SAMPLE  ·  OFFLINE",
  };
}
function sampleSwx() {
  const t0 = Math.floor(now() / 10800e3) * 10800e3;
  const kp = Array.from({ length: 56 }, (_, i) => ({ t: t0 - (55 - i) * 10800e3, kp: Math.max(0, Math.min(9, 2 + 1.6 * Math.sin(i * 0.31) + 1.2 * Math.sin(i * 1.7 + 1) + (i > 44 ? 1.8 : 0))) }));
  return swxData({ kp, speed: 468, bz: -3.2, bt: 6.1, scales: "R0  S0  G1", aurora: null }, false);
}
async function loadSwx(prev) {
  const [kpj, sp, mag, sc] = await Promise.all([
    getJSON("https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json"),
    getJSON("https://services.swpc.noaa.gov/products/summary/solar-wind-speed.json").catch(() => null),
    getJSON("https://services.swpc.noaa.gov/products/summary/solar-wind-mag-field.json").catch(() => null),
    getJSON("https://services.swpc.noaa.gov/products/noaa-scales.json").catch(() => null),
  ]);
  const kp = (Array.isArray(kpj) ? kpj : []).map((r) => Array.isArray(r) ? { t: Date.parse(r[0] + "Z"), kp: +r[1] } : { t: Date.parse(r.time_tag + "Z"), kp: +r.Kp }).filter((r) => !isNaN(r.kp));
  const s0 = sc && sc["0"];
  let aurora = prev && prev.aurora;
  // the aurora grid is about 1 MB: fetched at most every 30 minutes
  if (!aurora || now() - (prev.auroraAt || 0) > 1800e3) {
    try {
      const a = await getJSON("https://services.swpc.noaa.gov/json/ovation_aurora_latest.json", 20000);
      const grid = new Uint8Array(360 * 181);
      for (const [lon, lat, v] of a.coordinates) grid[(lat + 90) * 360 + (lon % 360)] = v;
      aurora = { grid, time: a["Forecast Time"] };
    } catch {}
  }
  const out = swxData({
    kp: kp.slice(-56), speed: sp && sp[0] ? sp[0].proton_speed : null, bz: mag && mag[0] ? mag[0].bz_gsm : null, bt: mag && mag[0] ? mag[0].bt : null,
    scales: s0 ? `R${s0.R.Scale}  S${s0.S.Scale}  G${s0.G.Scale}` : null, aurora,
  }, true);
  out.auroraAt = aurora === (prev && prev.aurora) ? prev.auroraAt : now();
  return kp.length ? out : null;
}

// ---------------------------------------------------- satellite passes
const SAMPLE_TLE = `ISS (ZARYA)
1 25544U 98067A   26327.91294507  .00005691  00000+0  10921-3 0  9993
2 25544  51.6322 229.6520 0007379  58.6021 301.5689 15.49568558596519
CSS (TIANHE)
1 48274U 21035A   26327.77997630  .00012171  00000+0  15174-3 0  9996
2 48274  41.4704  72.0861 0010100 281.0100  78.9602 15.59671015318098
HST
1 20580U 90037B   26327.65764942  .00004502  00000+0  13248-3 0  9998
2 20580  28.4730  69.3048 0002512 119.0345 241.0503 15.32403853813049`;
function passRow(p, tz) {
  return { ...p, name: p.name.replace(/\s*\(.*\)$/, "").slice(0, 18), get when() { return timeIn(new Date(p.start), tz); }, maxEl: Math.round(p.max) + "°", dur: p.mins + " MIN",
    get tminus() { return until(p.start - now()); } };
}
function passData(place, sats, passes, live) {
  const list = passes.map((p) => passRow(p, place.tz));
  return {
    live, place, sats, list, name: place.name.toUpperCase(), count: list.length,
    next: list[0] ? list[0].name : "NONE", nextIn: list[0] ? list[0].tminus : "--",
    get local() { return timeIn(new Date(), place.tz, true); },
    // where every tracked satellite is right now, for the sky plot
    now() { return sats.slice(0, 160).map((s) => ({ name: s.name, ...lookAngles(s, now(), place) })).filter((q) => q.el > 0); },
    status: live ? `LIVE ELEMENTS  ·  CELESTRAK  ·  ${sats.length} BRIGHT SATELLITES` : "SAMPLE ELEMENTS  ·  OFFLINE",
  };
}
const passPlace = (f) => knownPlace(f.place) || { name: f.place || "Los Angeles", lat: 34.05, lon: -118.24, tz: "America/Los_Angeles" };
function samplePasses(f) {
  const place = passPlace(f), sats = parseTLE(SAMPLE_TLE);
  const d = passData(place, sats, [], false);
  findPasses(sats, place, now(), 48).then((ps) => { const n = passData(place, sats, ps, false); Object.assign(d, { list: n.list, count: n.count, next: n.next, nextIn: n.nextIn }); dispatchEvent(new Event("hud-data")); });
  return d;
}
async function loadPasses(f) {
  const place = knownPlace(f.place) || (await lookup(f.place)) || passPlace(f);
  let tle = cacheGet("hud-tle-visual", 6 * 3600e3);
  if (!tle) { const r = await fetch("https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=tle"); if (!r.ok) throw new Error(r.status); tle = await r.text(); cacheSet("hud-tle-visual", tle); }
  const sats = parseTLE(tle);
  // the bright crewed stations first, so they are listed even when other passes crowd them
  const passes = await findPasses(sats, place, now(), 24);
  return passData(place, sats, passes.slice(0, 40), true);
}

// ---------------------------------------------------------- asteroids
// Near-Earth objects passing in the next seven days (NASA NeoWs, the public
// demo key: refreshed every six hours, well inside its limits).
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const stamp = (t) => { const d = new Date(t); return `${MONTHS[d.getUTCMonth()]} ${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`; };
const SAMPLE_NEO = [
  ["2026 WK3", 0.6, 3.1, 24, 9.4, false], ["2019 VB7", 1.4, 11.8, 160, 14.2, false], ["2024 BX1", 2.1, 0.9, 7, 18.6, false],
  ["2003 SD220", 2.9, 28.4, 1100, 21.3, true], ["2026 VR4", 3.6, 6.2, 41, 7.8, false], ["2018 XS4", 4.4, 17.5, 310, 12.1, false],
  ["2026 WA", 5.2, 2.4, 15, 10.9, false], ["2011 AG5", 6.1, 39.7, 140, 9.9, true], ["2020 RD2", 6.7, 8.8, 55, 16.4, false],
];
function neoRow(o) {
  return {
    ...o, ld: o.ldN < 10 ? o.ldN.toFixed(1) : String(Math.round(o.ldN)), km: Math.round(o.ldN * 384.4).toLocaleString("en-US") + "K KM",
    size: o.diaN < 1000 ? Math.round(o.diaN) + " M" : (o.diaN / 1000).toFixed(1) + " KM", v: o.vN.toFixed(1), haz: o.hazN ? "PHA" : "",
    when: stamp(o.t), get in() { return until(o.t - now()); },
  };
}
function neoData(list, live) {
  list.sort((a, b) => a.t - b.t);
  const rows = list.map(neoRow);
  const by = (f) => rows.reduce((m, r) => (f(r) > f(m) ? r : m), rows[0]);
  const closest = by((r) => -r.ldN), biggest = by((r) => r.diaN), fastest = by((r) => r.vN);
  const next = rows.find((r) => r.t > now()) || rows[rows.length - 1];
  return {
    live, list: rows, count: rows.length, near: rows.filter((r) => r.ldN < 10).length, pha: rows.filter((r) => r.hazN).length,
    closest, biggest, fastest, next,
    // flat, for text: {neo.closestName}, {neo.nextIn}
    closestName: closest ? closest.name : "--", closestLd: closest ? closest.ld : "--", closestWhen: closest ? closest.when : "", closestSize: closest ? closest.size : "",
    closestKm: closest ? closest.km : "", biggestName: biggest ? biggest.name : "--", biggestSize: biggest ? biggest.size : "--",
    fastestV: fastest ? fastest.v : "--", fastestName: fastest ? fastest.name : "", nextName: next ? next.name : "--",
    get nextIn() { return next ? until(next.t - now()) : "--"; },
    status: live ? "LIVE  ·  NASA NEOWS  ·  NEXT 7 DAYS" : "SAMPLE DATA  ·  OFFLINE",
  };
}
function sampleNeo() {
  const t0 = now();
  return neoData(SAMPLE_NEO.map(([name, d, ld, dia, v, haz]) => ({ name, t: t0 + d * 864e5, ldN: ld, diaN: dia, vN: v, hazN: haz })), false);
}
async function loadNeo() {
  const day = (t) => new Date(t).toISOString().slice(0, 10);
  const j = await getJSON(`https://api.nasa.gov/neo/rest/v1/feed?start_date=${day(now())}&end_date=${day(now() + 6 * 864e5)}&api_key=DEMO_KEY`, 15000);
  const list = [];
  for (const day of Object.values(j.near_earth_objects || {})) for (const a of day) {
    const ca = (a.close_approach_data || []).find((c) => c.orbiting_body === "Earth"); if (!ca) continue;
    const d = a.estimated_diameter && a.estimated_diameter.meters;
    list.push({ name: String(a.name || "").replace(/^\d+\s+/, "").replace(/[()]/g, "").replace(/\s+/g, " ").trim(), t: +ca.epoch_date_close_approach, ldN: +ca.miss_distance.lunar, diaN: d ? (d.estimated_diameter_min + d.estimated_diameter_max) / 2 : 0, vN: +ca.relative_velocity.kilometers_per_second, hazN: !!a.is_potentially_hazardous_asteroid });
  }
  return list.length ? neoData(list, true) : null;
}

// ------------------------------------------------------------ the sun
// The Sun right now: NOAA's GOES SUVI 195 Å image, the X-ray flux (flare
// class) and today's numbered sunspot regions, all from NOAA SWPC.
const flareClass = (f) => {
  if (!(f > 0)) return "--";
  const L = [["X", 1e-4], ["M", 1e-5], ["C", 1e-6], ["B", 1e-7], ["A", 1e-8]];
  const [c, b] = L.find(([, b]) => f >= b) || L[L.length - 1];
  return c + (f / b).toFixed(1);
};
function sunData(o, live) {
  const f = o.flux.length ? o.flux[o.flux.length - 1].f : 0;
  const peak = o.flux.reduce((m, q) => Math.max(m, q.f), 0);
  const regions = o.regions.map((r) => ({ ...r, ar: "AR " + r.region, spots: String(r.number_spots ?? "--"), mag: (r.mag_class || "-").toUpperCase(), size: (r.area ?? 0) + " MH" }));
  return {
    live, ...o, list: regions, regions, count: regions.length, cls: flareClass(f), peak: flareClass(peak),
    spots: regions.reduce((a, r) => a + (+r.number_spots || 0), 0),
    status: live ? "LIVE  ·  NOAA SWPC  ·  GOES SUVI 195 Å" : "SAMPLE DATA  ·  OFFLINE",
  };
}
function sampleSun() {
  const t0 = now();
  const flux = Array.from({ length: 360 }, (_, i) => ({ t: t0 - (359 - i) * 60e3, f: 2.2e-7 * Math.exp(0.5 * Math.sin(i / 40) + (i > 250 && i < 300 ? 2.4 * Math.exp(-(((i - 262) / 12) ** 2)) : 0)) }));
  const regions = [[4581, -7, -48, 120, 9, "B"], [4583, 14, 12, 340, 22, "BG"], [4584, -18, 36, 60, 4, "B"], [4586, 9, 61, 30, 2, "A"]]
    .map(([region, latitude, longitude, area, number_spots, mag_class]) => ({ region, latitude, longitude, area, number_spots, mag_class, location: `${latitude < 0 ? "S" : "N"}${pad(Math.abs(latitude))}${longitude < 0 ? "W" : "E"}${pad(Math.abs(longitude))}` }));
  return sunData({ flux, regions, img: null }, false);
}
function loadImage(url, ms = 20000) {
  return new Promise((res) => {
    const i = new Image(); i.crossOrigin = "anonymous";
    const timer = setTimeout(() => res(null), ms);
    i.onload = () => { clearTimeout(timer); i.__id = url + "|" + now(); res(i); };
    i.onerror = () => { clearTimeout(timer); res(null); };
    i.src = url;
  });
}
async function loadSun(prev) {
  const [x, r, img] = await Promise.all([
    getJSON("https://services.swpc.noaa.gov/json/goes/primary/xrays-6-hour.json"),
    getJSON("https://services.swpc.noaa.gov/json/solar_regions.json").catch(() => []),
    loadImage("https://services.swpc.noaa.gov/images/animations/suvi/primary/195/latest.png"),
  ]);
  const flux = (x || []).filter((q) => q.energy === "0.1-0.8nm" && q.flux > 0).map((q) => ({ t: Date.parse(q.time_tag), f: q.flux }));
  const last = (r || []).reduce((m, q) => (q.observed_date > m ? q.observed_date : m), "");
  const regions = (r || []).filter((q) => q.observed_date === last && Math.abs(q.longitude) <= 90).sort((a, b) => (b.area || 0) - (a.area || 0));
  if (!flux.length) return null;
  return sunData({ flux, regions, img: img || (prev && prev.img) || null }, true);
}

// ------------------------------------------------------------ registry
export const SOURCES = {
  dsn: { every: 10 * 1000, sample: sampleDsn, load: loadDsn, isLive: (d) => d && d.live },
  planets: { every: 10 * 60 * 1000, sample: planetData, async load() { return planetData(); }, isLive: () => true },
  spacewx: { every: 5 * 60 * 1000, sample: sampleSwx, load: (f, prev) => loadSwx(prev), isLive: (d) => d && d.live },
  passes: { every: 60 * 60 * 1000, sample: samplePasses, load: loadPasses, isLive: (d) => d && d.live },
  weather: {
    every: 10 * 60 * 1000,
    sample: (f) => sampleWeather([f.city1, f.city2, f.city3]),
    async load(f, prev) {
      const res = await loadWeather([f.city1, f.city2, f.city3]);
      if (!res.some(Boolean)) return null;
      return res.map((r, i) => r || prev[i]);
    },
    isLive: (d) => d && d.every((w) => w.live),
  },
  neo: { every: 6 * 3600 * 1000, sample: sampleNeo, load: loadNeo, isLive: (d) => d && d.live },
  sun: { every: 10 * 60 * 1000, sample: sampleSun, load: (f, prev) => loadSun(prev), isLive: (d) => d && d.live },
  iss: {
    every: 2 * 60 * 1000,
    sample: () => {
      // a plausible ascending pass anchored to the top of the current hour
      const t = Math.floor(now() / 3600e3) * 3600;
      return stationData(orbitFrom({ lat: 0, lon: -40, t, ascending: true, alt: 418.2, vel: 27586 }), false);
    },
    async load() {
      const t = Math.floor(now() / 1000);
      const j = await getJSON(`https://api.wheretheiss.at/v1/satellites/25544/positions?timestamps=${t},${t + 30}&units=kilometers`);
      if (!Array.isArray(j) || j.length < 2) return null;
      const [a, b] = j;
      return Object.assign(stationData(orbitFrom({ lat: a.latitude, lon: a.longitude, t: a.timestamp, ascending: b.latitude > a.latitude, alt: a.altitude, vel: a.velocity, vis: a.visibility }), true), { vis: a.visibility });
    },
    isLive: (d) => d && d.live,
  },
  launches: {
    every: 30 * 60 * 1000,
    sample: sampleLaunches,
    async load() {
      // free tier: 15 calls an hour, so share one cached copy across tabs
      let j = cacheGet("hud-ll2", 25 * 60 * 1000);
      if (!j) { j = await getJSON("https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=8&mode=normal&hide_recent_previous=true"); cacheSet("hud-ll2", { results: (j.results || []).map((r) => ({ name: r.name, net: r.net, status: r.status, pad: r.pad && { name: r.pad.name, latitude: r.pad.latitude, longitude: r.pad.longitude, location: r.pad.location && { name: r.pad.location.name } }, mission: r.mission && { name: r.mission.name, orbit: r.mission.orbit && { abbrev: r.mission.orbit.abbrev } } })) }); }
      return parseLaunches(j);
    },
    isLive: (d) => d && d.live,
  },
  quakes: {
    every: 5 * 60 * 1000,
    sample: () => quakeData(SAMPLE_QUAKES.map(([mag, place, lat, lon, depth, h]) => ({ mag, place, lat, lon, depth, time: now() - h * 3600e3 })), false),
    async load() {
      const j = await getJSON("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson");
      const list = (j.features || []).map((f) => ({ mag: +f.properties.mag || 0, place: shortPlace(f.properties.place), lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], depth: f.geometry.coordinates[2] || 0, time: f.properties.time }));
      return list.length ? quakeData(list, true) : null;
    },
    isLive: (d) => d && d.live,
  },
  sky: {
    every: 60 * 60 * 1000,
    sample: (f) => skyData(knownPlace(f.place) || { name: f.place || "Los Angeles", ...{ lat: 34.05, lon: -118.24, tz: "America/Los_Angeles" } }, false),
    async load(f) { const p = knownPlace(f.place) || (await lookup(f.place)); return p ? skyData(p, true) : null; },
    isLive: (d) => d && d.live,
  },
  clocks: {
    every: 6 * 60 * 60 * 1000,
    sample: (f) => clockData(clockNames(f).map((n) => knownPlace(n) || { name: n, lat: 0, lon: 0, tz: "UTC" }), false),
    async load(f) {
      const out = [];
      for (const n of clockNames(f)) out.push(knownPlace(n) || (await lookup(n).catch(() => null)) || { name: n, lat: 0, lon: 0, tz: "UTC" });
      return clockData(out, true);
    },
    isLive: (d) => d && d.live,
  },
};

// Keeps data[source] fresh for one template. Returns { refresh, stop, status }.
// onChange(source, status) fires when data lands: "live", "sample" or "loading".
export function startLive(T, getFields, data, onChange = () => {}) {
  const timers = [];
  const status = {};
  const names = (T.data || []).filter((s) => SOURCES[s]);
  let gen = 0;
  async function refresh(name, reset) {
    const S = SOURCES[name];
    const f = getFields();
    const my = gen;
    if (!data[name] || reset) data[name] = S.sample(f);
    status[name] = "loading"; onChange(name, "loading");
    try {
      const r = await S.load(f, data[name]);
      if (r && my === gen) data[name] = r;
    } catch (e) { /* offline or blocked: keep the sample */ }
    status[name] = S.isLive(data[name]) ? "live" : "sample";
    onChange(name, status[name]);
  }
  for (const n of names) {
    refresh(n);
    timers.push(setInterval(() => { if (!document.hidden) refresh(n); }, SOURCES[n].every));
  }
  return {
    status,
    // reset: fields changed (new places), so show matching samples at once
    refresh: (reset) => { if (reset) gen++; names.forEach((n) => refresh(n, reset)); },
    stop: () => { gen++; timers.forEach(clearInterval); },
  };
}
