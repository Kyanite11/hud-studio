// Renders a project at time t into a 2D context in the 1920x1080 frame.
// One clock drives everything, so playback, thumbnails and export match.

import { MODULES } from "./modules.js";
import { DIALECTS } from "./dialects.js";
import { hash1 } from "./util.js";

export const W = 1920, H = 1080;

const seedOf = (id) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 9973; return h; };

// Uppercase Latin letters only (keeps π, Δ, µ as written)
const upper = (s) => s.replace(/[a-zà-ÿ]/g, (ch) => ch.toUpperCase());

export function resolver(fields, data) {
  return (s) => String(s ?? "").replace(/\{([\w.]+)\}/g, (_, k) => {
    const m = /^w(\d)\.(\w+)$/.exec(k);
    if (m) {
      const w = data && data.weather && data.weather[+m[1]];
      const v = w ? w[m[2]] : null;
      return v == null ? "--" : String(v);
    }
    return fields[k] ?? "";
  });
}

function appear(D, lt, seed) {
  if (lt < 0) return 0;
  if (D.motion.on === "flicker" && lt < D.motion.onDur) {
    const f = Math.floor(lt * 60);
    return hash1(seed + f * 1.7) > 0.4 ? 0.45 + 0.55 * (lt / D.motion.onDur) : 0.07;
  }
  return 1;
}

function outro(D, rem, seed) {
  if (rem > 0.5) return 1;
  if (rem <= 0) return 0;
  if (D.motion.on === "flicker") {
    const k = rem / 0.5, f = Math.floor(rem * 60);
    return hash1(seed * 3 + f) > 0.35 ? k : k * 0.2;
  }
  return rem < 0.08 + hash1(seed) * 0.34 ? 0 : 1;
}

// opts: { dialect, fields, data, images, wall, outro, duration, selectedId, scale }
export function renderScene(g, project, t, opts) {
  const D = DIALECTS[opts.dialect] || DIALECTS.mission;
  const P = D.palette;
  const scale = opts.scale || 1;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.globalAlpha = 1;
  g.fillStyle = P.bg;
  g.fillRect(0, 0, W, H);
  const txt0 = resolver(opts.fields || {}, opts.data);
  const txt = D.type.upper ? (s) => upper(txt0(s)) : txt0;
  const image = (slot) => (opts.images && opts.images[slot]) || null;
  const rem = opts.outro ? opts.duration - t : 1;
  for (const el of project.elements) {
    const mod = MODULES[el.type];
    if (!mod) continue;
    for (const k in mod.props) if (!(k in el.props)) el.props[k] = mod.props[k];
    const seed = el.seed ?? (el.seed = seedOf(el.id));
    const lt = t - el.at;
    let a = appear(D, lt, seed);
    if (opts.outro) a *= outro(D, rem, seed);
    if (a <= 0) continue;
    g.save();
    g.translate(el.x, el.y);
    g.globalAlpha = a;
    g.lineCap = "butt"; g.lineJoin = "miter";
    const c = {
      g, D, P, el, w: el.w, h: el.h, lt, t, a, seed,
      wall: opts.wall, data: opts.data, txt, image,
      col: P[el.color] || P[mod.color] || P.signal,
    };
    try { mod.draw(c); } catch (e) { if (!el.__err) { el.__err = 1; console.error(el.type, e); } }
    g.restore();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
