// Ambient player: one screen, fullscreen, no UI, looping forever with the
// full dialect surface. Opened from the studio's Ambient button or a shared
// link (ambient.html#s1....). Query options:
//   fps=30     frame cap (5-60, default 30: ambient screens don't need 60)
//   fit=cover  fill the window and crop, for wallpapers on odd aspect ratios
//   quiet      no fullscreen hint
// Light by design: the frame rate is capped, drawing stops while the tab is
// hidden (and the WebGL context is released, see post.js).

import { createPost, SURFACE_DEFAULTS } from "./post.js";
import { DIALECTS, FONT_LOADS } from "./dialects.js";
import "./modules3d.js";
import "./modulesMachines.js";
import "./modulesId.js";
import "./modulesSolar.js";
import "./modulesLive.js";
import "./modulesSpace.js";
import "./modulesFilm.js";
import { templateById } from "./templates.js";
import { renderScene, W, H } from "./scene.js";
import { decodeShare } from "./share.js";
import { startLive } from "./live.js";
import { nextId } from "./util.js";
import { fromTemplate, enter, templateDevices } from "./project.js";
import { tintOf } from "./devices.js";

const q = new URLSearchParams(location.search);
const fps = Math.min(60, Math.max(5, +q.get("fps") || 30));
if (q.get("fit") === "cover") document.body.classList.add("cover");
if (q.has("quiet")) document.body.classList.add("quiet");

const cfg = (await decodeShare(location.hash)) || { t: q.get("template") || "console", d: q.get("dialect") || "mission" };
const T = templateById(cfg.t);
const dialect = DIALECTS[cfg.d] ? cfg.d : "mission";
const fields = { ...Object.fromEntries(T.fields.filter((f) => f.kind !== "image").map((f) => [f.key, f.value])), ...(cfg.f || {}) };
// the screen as it sits on its dialect's device
const proj = cfg.e ? { elements: cfg.e.map((e) => ({ ...JSON.parse(JSON.stringify(e)), id: nextId(e.type.slice(0, 3)) })), devices: cfg.dv || templateDevices(T) } : fromTemplate(T, dialect);
if (cfg.e) enter(proj, dialect);
if (cfg.dv && !cfg.e) proj.devices = cfg.dv;
const elements = proj.elements;
proj.build = cfg.b || null;
const transparent = !!cfg.a || q.has("alpha");
if (transparent) document.body.classList.add("alpha");
document.title = `${T.name} · HUD Studio`;

const src = document.querySelector(".src");
const g = src.getContext("2d");
const post = createPost(document.getElementById("screen"), { srcW: W, srcH: H });
// tinted by Cathode's phosphor or Siren's scheme, as in the studio
const tint = tintOf(dialect, proj.devices[dialect]);
const surface = { ...SURFACE_DEFAULTS, ...DIALECTS[dialect].surface, ...(tint ? { halationTint: tint.tint, blackTint: tint.tint.map((v) => v * 0.6) } : {}) };
const data = {};
startLive(T, () => fields, data);

const start = performance.now();
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (now - last < 1000 / fps - 2) return;
  last = now;
  const t = (now - start) / 1000;
  // Every screen powers on, builds, then holds live forever.
  const tt = t;
  const r = renderScene(g, { elements }, tt, {
    dialect, fields, data, images: {}, wall: T.live ? t : null,
    outro: false, build: proj.build, duration: T.duration, title: T.name, transparent, device: proj.devices[dialect],
  });
  post.render(src, surface, tt, { alpha: transparent, mask: r && r.screens });
}

// Fullscreen on double-click or F; the cursor hides after 3 s still.
const fs = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
addEventListener("dblclick", fs);
addEventListener("keydown", (e) => { if (e.key === "f" || e.key === "F") fs(); });
let idle = 0;
const wake = () => { document.body.classList.remove("idle"); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add("idle"), 3000); };
addEventListener("pointermove", wake); wake();
addEventListener("hashchange", () => location.reload());

await Promise.all(FONT_LOADS.map((f) => document.fonts.load(f))).catch(() => {});
requestAnimationFrame(frame);
