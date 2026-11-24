// Live data for live templates. Each source has sample data (shown at once
// and kept when offline) and a loader for a free, keyless public feed.
// Templates list the sources they need in `data`; modules read them from
// c.data[<source>], and text reads them as {source.key} or {l0.key}.
//
// Feeds: Open-Meteo (weather, place lookup), wheretheiss.at (station
// position), Launch Library 2 free tier (launches), USGS GeoJSON
// (earthquakes). Sun, moon and world clocks are computed locally.

import { loadWeather, sampleWeather } from "./weather.js";
import { orbitFrom, orbitAt, ORBIT_PERIOD, sunTimes, sunPosition, moonPhase, phaseName, nextPhase } from "./astro.js";
import { hms } from "./util.js";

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

// ------------------------------------------------------------ registry
export const SOURCES = {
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
