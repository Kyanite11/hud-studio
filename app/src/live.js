// Live data for live templates. Each source has sample data (shown at once
// and kept when offline) and a loader for a free, keyless public feed.
// Templates list the sources they need in `data`; modules read them from
// c.data[<source>].

import { loadWeather, sampleWeather } from "./weather.js";

export const SOURCES = {
  weather: {
    every: 10 * 60 * 1000,
    key: (f) => [f.city1, f.city2, f.city3].join("|"),
    sample: (f) => sampleWeather([f.city1, f.city2, f.city3]),
    async load(f, prev) {
      const res = await loadWeather([f.city1, f.city2, f.city3]);
      if (!res.some(Boolean)) return null;
      return res.map((r, i) => r || prev[i]);
    },
    isLive: (d) => d && d.every((w) => w.live),
  },
};

// Keeps data[source] fresh for one template. Returns { refresh, stop, state }.
// onChange(source, status) is called when data lands; status is "live",
// "sample" or "loading".
export function startLive(T, getFields, data, onChange = () => {}) {
  const timers = [];
  const status = {};
  const names = (T.data || []).filter((s) => SOURCES[s]);
  async function refresh(name, force) {
    const S = SOURCES[name];
    const f = getFields();
    if (!data[name] || force === "reset") data[name] = S.sample(f);
    status[name] = "loading"; onChange(name, "loading");
    try {
      const r = await S.load(f, data[name]);
      if (r) data[name] = r;
    } catch (e) { /* offline: keep what we have */ }
    status[name] = S.isLive(data[name]) ? "live" : "sample";
    onChange(name, status[name]);
  }
  for (const n of names) {
    refresh(n);
    timers.push(setInterval(() => { if (!document.hidden) refresh(n); }, SOURCES[n].every));
  }
  return {
    status,
    refresh: (force) => names.forEach((n) => refresh(n, force)),
    stop: () => timers.forEach(clearInterval),
  };
}
