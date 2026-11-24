// Live weather from Open-Meteo (free, no key). Falls back to sample data
// when offline or when a place can't be found.

import { WMO } from "./modules.js";

const cache = new Map(); // name -> { at, data }
const TTL = 10 * 60 * 1000;

const SAMPLES = [
  { name: "Los Angeles", country: "United States", lat: 34.05, lon: -118.24, temp: 19, hi: 22, lo: 12, code: 1, wind: 9, hum: 48 },
  { name: "New York", country: "United States", lat: 40.71, lon: -74.01, temp: 6, hi: 8, lo: 2, code: 3, wind: 19, hum: 63 },
  { name: "Tokyo", country: "Japan", lat: 35.68, lon: 139.69, temp: 11, hi: 14, lo: 7, code: 61, wind: 12, hum: 70 },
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
