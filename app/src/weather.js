// Live weather from Open-Meteo (free, no key). Falls back to sample data
// when offline or when a place can't be found.

import { WMO } from "./modules.js";

const cache = new Map(); // name -> { at, data }
const TTL = 10 * 60 * 1000;

const SAMPLES = [
  { name: "Reykjavik", country: "Iceland", lat: 64.15, lon: -21.94, temp: 4, hi: 6, lo: 1, code: 3, wind: 22, hum: 81 },
  { name: "Nairobi", country: "Kenya", lat: -1.29, lon: 36.82, temp: 23, hi: 26, lo: 14, code: 1, wind: 11, hum: 52 },
  { name: "Ushuaia", country: "Argentina", lat: -54.8, lon: -68.3, temp: 7, hi: 10, lo: 3, code: 61, wind: 31, hum: 74 },
];

function sample(name, i) {
  const s = { ...SAMPLES[i % 3] };
  if (name) s.name = name;
  s.live = false;
  s.hourly = Array.from({ length: 25 }, (_, h) => Math.round((s.lo + (s.hi - s.lo) * (0.5 + 0.5 * Math.sin((h - 9) / 24 * Math.PI * 2))) * 10) / 10);
  return finish(s);
}

function finish(s) {
  s.desc = WMO(s.code)[1].toUpperCase();
  s.status = s.live ? "LIVE  ·  OPEN-METEO  ·  UPDATED " + new Date().toTimeString().slice(0, 5) : "SAMPLE DATA  ·  OFFLINE";
  return s;
}

async function fetchOne(name, i, signal) {
  const key = name.trim().toLowerCase();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  const geo = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name.trim())}&count=1&language=en&format=json`, { signal }).then((r) => r.json());
  const p = geo.results && geo.results[0];
  if (!p) return sample(name, i);
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}` +
    `&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m` +
    `&hourly=temperature_2m&daily=temperature_2m_max,temperature_2m_min&forecast_days=2&timezone=auto`;
  const f = await fetch(url, { signal }).then((r) => r.json());
  const now = f.current || {};
  const nowIdx = Math.max(0, (f.hourly.time || []).findIndex((t) => t >= (now.time || "").slice(0, 13)));
  const data = finish({
    name: p.name, country: p.country || "", lat: p.latitude, lon: p.longitude, live: true,
    temp: Math.round(now.temperature_2m), code: now.weather_code,
    wind: Math.round(now.wind_speed_10m), hum: Math.round(now.relative_humidity_2m),
    hi: Math.round(f.daily.temperature_2m_max[0]), lo: Math.round(f.daily.temperature_2m_min[0]),
    hourly: f.hourly.temperature_2m.slice(nowIdx, nowIdx + 25),
  });
  cache.set(key, { at: Date.now(), data });
  return data;
}

let ctrl = null;
export async function loadWeather(names) {
  if (ctrl) ctrl.abort();
  ctrl = new AbortController();
  const signal = ctrl.signal;
  return Promise.all(names.map((n, i) => (n && n.trim() ? fetchOne(n, i, signal).catch((e) => (e.name === "AbortError" ? null : sample(n, i))) : Promise.resolve(sample("", i)))));
}

export const sampleWeather = (names) => names.map((n, i) => sample(n, i));
