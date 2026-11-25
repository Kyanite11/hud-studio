// Shareable screen links. A screen (template, dialect, content, edited
// layout, transparency) is packed into the URL hash, so a link opens the
// same screen anywhere: a fullscreen tab, a web wallpaper, an OBS browser
// source. Nothing is uploaded; the link is the whole project.
//
// Format: #s1.<base64url(deflate-raw(JSON))>, with a plain base64url JSON
// fallback (#j1.) for browsers without CompressionStream. Dropped images are
// not included (too large for a URL); image slots fall back to their stand-ins.

import { MODULES } from "./modules.js";
import { fromTemplate } from "./project.js";

const b64u = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64u = (s) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
async function pipe(bytes, stream) {
  const res = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

// Strip what a template already knows, so links stay short.
// Modules fill in default props as they draw, so compare with defaults applied.
const strip = (els) => els.map(({ id, seed, __err, off, x, y, w, h, ...e }) => ({ ...e, props: { ...((MODULES[e.type] || {}).props || {}), ...e.props } }));

export async function encodeShare({ templateId, dialect, fields, elements, transparent, devices, build }, T) {
  const o = { t: templateId, d: dialect };
  const defaults = Object.fromEntries(T.fields.filter((f) => f.kind !== "image").map((f) => [f.key, f.value]));
  const f = {};
  for (const k in fields) if (fields[k] !== defaults[k]) f[k] = fields[k];
  if (Object.keys(f).length) o.f = f;
  const fresh = fromTemplate(T, dialect);
  if (JSON.stringify(strip(elements)) !== JSON.stringify(strip(fresh.elements))) o.e = elements.map(({ id, seed, __err, off, x, y, w, h, ...e }) => e);
  if (JSON.stringify(devices) !== JSON.stringify(fresh.devices)) o.dv = devices;
  if (transparent) o.a = 1;
  if (build && (build.speed !== "normal" || build.order !== "design")) o.b = build;
  const json = new TextEncoder().encode(JSON.stringify(o));
  if (window.CompressionStream) {
    try { return "#s1." + b64u(await pipe(json, new CompressionStream("deflate-raw"))); } catch {}
  }
  return "#j1." + b64u(json);
}

export async function decodeShare(hash) {
  try {
    if (hash.startsWith("#s1.")) {
      const bytes = await pipe(unb64u(hash.slice(4)), new DecompressionStream("deflate-raw"));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    if (hash.startsWith("#j1.")) return JSON.parse(new TextDecoder().decode(unb64u(hash.slice(4))));
  } catch (e) { console.warn("share: couldn't read this link", e); }
  return null;
}

// The ambient player URL for a screen. Absolute, so it can be pasted into
// wallpaper apps and OBS.
export async function ambientUrl(project, T, extra = "") {
  const base = new URL("ambient.html", location.href);
  if (extra) base.search = extra;
  return base.href + (await encodeShare(project, T));
}
