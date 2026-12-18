// HUD Studio: the studio controller. One project, one clock, two views.

import { createPost, SURFACE_DEFAULTS } from "./post.js";
import { DIALECTS, DIALECT_ORDER, FONT_LOADS } from "./dialects.js";
import { MODULES, LIBRARY_ORDER, readableFace } from "./modules.js";
import "./modules3d.js";
import "./modulesMachines.js";
import "./modulesId.js";
import "./modulesSolar.js";
import { TEMPLATES, TEMPLATE_GROUPS, templateById } from "./templates.js";
import { renderScene, paletteOf, W, H } from "./scene.js";
import { fromTemplate, enter, commit, elementsOn, relayout, placeNew, blankDevices, templateDevices, DIALECT_IDS, layoutFor, sirenHead } from "./project.js";
import { DEVICES, deviceScreens, ownerOf, innerOf, PHOSPHORS, PHOSPHOR_ORDER, SCHEMES, SCHEME_ORDER, tintOf, snapOf, HOLDS, HOLD_DEFAULT } from "./devices.js";
import { startLive, SOURCES } from "./live.js";
import "./modulesLive.js";
import "./modulesSpace.js";
import "./modulesFilm.js";
import { clamp, nextId } from "./util.js";
import { ambientUrl } from "./share.js";
import { initHelp } from "./help.js";
import { openWelcome } from "./welcome.js";

const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else if (v === true) n.setAttribute(k, "");
    else if (v != null && v !== false) n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null) n.append(c);
  return n;
};
const icon = (id) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("class", "icon"); s.innerHTML = `<use href="#${id}"/>`; return s; };
const clone = (o) => JSON.parse(JSON.stringify(o));
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const KEY = "hud-studio-project-v3";

// ------------------------------------------------------------------ state

const state = {
  templateId: "console", dialect: "mission", fields: {}, elements: [], images: {},
  data: { weather: null }, surface: {}, t: 0, playing: true, build: { speed: "normal", order: "design" }, clip: "once",
  view: "simple", sel: [], snap: true, previewDialect: null, recording: null,
  epoch: Date.now(), weatherState: "idle", transparent: false,
  devices: templateDevices({ id: "console" }), selScreen: null, preview: null,
};
const tpl = () => templateById(state.templateId);
// what is drawn: the project, or a hovered layout previewed in place
const shown = () => state.preview || state;
const deviceOf = (d) => (d === state.dialect ? shown() : state).devices[d];
const screensNow = () => deviceScreens(state.dialect, deviceOf(state.dialect));
const activeDialect = () => state.previewDialect || state.dialect;
// the surface pass, tinted by Cathode's phosphor or Siren's scheme
const surfaceFor = (d) => {
  const ph = tintOf(d, state.devices[d]);
  const tint = ph ? { halationTint: ph.tint, blackTint: ph.tint.map((v) => v * 0.6) } : {};
  return { ...SURFACE_DEFAULTS, ...DIALECTS[d].surface, ...tint, ...(state.surface[d] || {}) };
};

// tplIndex: where an element came from, so Reset can bring back the original
const tplCache = new Map();
function tplProject(T, d) { // a template as it sits on a dialect's device (for thumbnails)
  const k = T.id + ":" + d;
  if (!tplCache.has(k)) tplCache.set(k, fromTemplate(T, d));
  return tplCache.get(k);
}

function loadTemplate(id, { keep = false } = {}) {
  const T = templateById(id);
  state.templateId = T.id;
  if (!keep) {
    state.fields = Object.fromEntries(T.fields.filter((f) => f.kind !== "image").map((f) => [f.key, f.value]));
    const p = fromTemplate(T, state.dialect);
    state.elements = p.elements; state.devices = p.devices;
    state.transparent = !!T.alpha;
  }
  state.t = 0; state.playing = true; state.sel = []; state.selScreen = null; state.epoch = Date.now();
  startData();
  buildAll();
  save();
}

const cleanEls = () => { commit(state, state.dialect); return state.elements.filter((e) => !e.__preview).map(({ __err, seed, ...e }) => e); };
let saveTimer = 0;
function save() {
  $("#saveState").textContent = "Saving";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    store.set(KEY, { templateId: state.templateId, dialect: state.dialect, fields: state.fields, elements: cleanEls(), build: state.build, clip: state.clip, surface: state.surface, transparent: state.transparent, devices: state.devices });
    $("#saveState").textContent = "Saved";
  }, 400);
}

// -------------------------------------------------------------- live data

// One loader per open template keeps state.data fresh (see live.js).
let live = null, liveTimer = 0;
function startData() {
  if (live) live.stop();
  state.data = {}; state.liveState = {};
  live = startLive(tpl(), () => state.fields, state.data, (name, st) => {
    state.liveState[name] = st; updateFieldStatus(); dirty = true; if (st !== "loading") thumbsSoon();
  });
}
// Elements added from the gallery may need data the template doesn't load
// (a weather card in a countdown): they get each source's sample, so every
// element always draws. The template's own sources stay live.
const fallback = {}, merged = {};
function sampleSource(n) { if (!(n in fallback)) { try { fallback[n] = SOURCES[n].sample(state.fields); } catch { fallback[n] = null; } } }
function dataFor() {
  for (const n in SOURCES) if (!state.data[n]) sampleSource(n);
  for (const n in SOURCES) merged[n] = state.data[n] || fallback[n];
  return merged;
}
// A changed place name: show sample data at once, fetch after typing stops.
function dataFieldChanged() { clearTimeout(liveTimer); liveTimer = setTimeout(() => live && live.refresh(true), 900); }
// Thumbnails of other live templates draw from their sample data.
const sampleCache = new Map();
function sampleDataFor(T) {
  if (!T.data) return {};
  if (!sampleCache.has(T.id)) {
    const f = Object.fromEntries(T.fields.map((x) => [x.key, x.value]));
    sampleCache.set(T.id, Object.fromEntries(T.data.filter((n) => SOURCES[n]).map((n) => [n, SOURCES[n].sample(f)])));
  }
  return sampleCache.get(T.id);
}

// ---------------------------------------------------------------- render

const src = $("#src");
const srcG = src.getContext("2d");
const screen = $("#screen");
let dirty = true, prerollTo = null;
const post = createPost(screen, { srcW: W, srcH: H, wait: true, onReady: () => { dirty = true; if (!state.playing) prerollTo = state.t; } });

function sceneOpts(dialect, t, forExport) {
  const T = tpl();
  return {
    dialect, fields: state.fields, data: dataFor(), images: state.images,
    wall: T.live && !forExport ? (Date.now() - state.epoch) / 1000 : null,
    // held live: power-off only at the end of a "play once" video
    outro: forExport && state.recording && state.recording.once, duration: T.duration, title: T.name, build: state.build,
    transparent: state.transparent, device: deviceOf(dialect),
    // a selected element's screen shows its set while it is selected
    pin: dialect === state.dialect ? pinned(dialect) : null,
  };
}
function pinned(d) {
  const out = {}, n = screensNow().length;
  for (const e of selEls()) { const k = e.sets && e.sets[d]; if (k != null && n) out[k % n] = k; }
  return out;
}

function drawFrame(t, forExport = false) {
  const d = activeDialect();
  const surface = surfaceFor(d);
  const project = { elements: elementsOn(shown(), d, state.dialect) };
  if (prerollTo != null && post.ready) {
    // a seek or an edit while paused: rebuild the phosphor trail from just
    // before this moment (or clear it, when the dialect has none)
    post.resetTrail();
    if (surface.persistence > 0) for (let tp = Math.max(0, prerollTo - 0.5); tp < prerollTo; tp += 1 / 60) {
      const r = renderScene(srcG, project, tp, sceneOpts(d, tp, forExport));
      post.render(src, surface, tp, { alpha: state.transparent, mask: r && r.screens });
    }
    prerollTo = null;
  }
  const r = renderScene(srcG, project, t, sceneOpts(d, t, forExport));
  // elements whose screen is showing another set right now can't be clicked
  notShowing = (r && r.hiddenIds) || new Set();
  post.render(src, surface, t, { alpha: state.transparent, mask: r && r.screens });
}
let notShowing = new Set();

let last = performance.now(), lastLive = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // Ambient: capped at 30 fps; looping forever
  if (state.ambient && now - last < 1000 / 30 - 2) return;
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const T = tpl();
  const rec = state.recording;
  if (rec) {
    state.t = Math.min(rec.dur, (now - rec.start) / 1000);
    dirty = true;
  } else if (state.playing) {
    state.t += dt;
    dirty = true;
  }
  if (T.live && now - lastLive > 200) { lastLive = now; dirty = true; }
  if (!dirty) { if (!post.ready) post.poll(); return; }
  dirty = false;
  // Paused: content can still change (edits, live data). Clear the phosphor
  // trail so changes don't stack up as ghosts; seeks get a pre-roll instead.
  if (!state.playing && !rec && prerollTo == null) post.resetTrail();
  drawFrame(state.t, !!rec);
  updateTime();
  if (rec && state.t >= rec.dur && !rec.stopping) { rec.stopping = true; setTimeout(() => rec.rec.stop(), 120); }
}

// ---------------------------------------------------------- thumbnails

function thumb(canvas, templateId, dialect) {
  const T = templateById(templateId);
  const g = canvas.getContext("2d");
  const isCurrent = templateId === state.templateId;
  const fields = isCurrent ? state.fields : Object.fromEntries(T.fields.map((f) => [f.key, f.value]));
  const pr = isCurrent ? state : tplProject(T, dialect);
  const elements = isCurrent ? elementsOn(state, dialect, state.dialect) : pr.elements;
  const tt = T.beats[T.beats.length - 1][1] + 1.2;
  renderScene(g, { elements }, tt, { dialect, fields, data: isCurrent ? state.data : sampleDataFor(T), images: isCurrent ? state.images : {}, wall: null, outro: false, duration: T.duration, title: T.name, device: pr.devices[dialect], scale: canvas.width / W, noPower: true, transparent: isCurrent ? state.transparent : !!T.alpha });
}
// Thumbnails are drawn one at a time in idle moments, what's on screen first,
// so a list of them never holds up the page. Every template but the open one
// always looks the same, so its picture is kept and copied from then on.
const thumbKept = new Map(), thumbDrawn = new WeakSet(), thumbQ = new Map();
let thumbTimer = 0, thumbIdle = 0, thumbsOpen = false; // opened once the fonts are in
const keepKey = (c) => (c.dataset.t && c.dataset.t !== state.templateId ? c.dataset.t : "open") + "|" + (c.dataset.d || state.dialect) + "|" + c.width;
function thumbDone(c) { thumbDrawn.add(c); c.classList.add("drawn"); }
function copyThumb(c, key) {
  const k = thumbKept.get(key); if (!k) return false;
  c.getContext("2d").drawImage(k, 0, 0); thumbDone(c);
  return true;
}
function queueThumb(c) {
  if (!c.checkVisibility()) return; // drawn when its panel opens
  const key = keepKey(c), open = key.startsWith("open|");
  if (!thumbDrawn.has(c) || !open) {
    // a stand-in until the open template's own picture is drawn
    if (copyThumb(c, key) && !open) return;
    if (open && c.dataset.t) copyThumb(c, [c.dataset.t, state.dialect, c.width].join("|"));
  }
  const r = c.getBoundingClientRect();
  thumbQ.set(c, c.dataset.d ? 0 : open ? 1 : r.bottom > 0 && r.top < innerHeight ? 2 : 3);
  thumbsNext();
}
function thumbsNext() {
  if (thumbIdle || !thumbsOpen || !thumbQ.size) return;
  const run = (dl) => {
    thumbIdle = 0;
    do {
      const [c] = [...thumbQ].reduce((a, b) => (b[1] < a[1] ? b : a)); thumbQ.delete(c);
      if (!c.isConnected) continue;
      thumb(c, c.dataset.t || state.templateId, c.dataset.d || state.dialect); thumbDone(c);
      const key = keepKey(c), k = thumbKept.get(key) || Object.assign(document.createElement("canvas"), { width: c.width, height: c.height });
      const g = k.getContext("2d"); g.clearRect(0, 0, k.width, k.height); g.drawImage(c, 0, 0); thumbKept.set(key, k);
    } while (thumbQ.size && dl && dl.timeRemaining() > 8);
    thumbsNext();
  };
  thumbIdle = window.requestIdleCallback ? requestIdleCallback(run, { timeout: 120 }) : setTimeout(run, 16);
}
// a photo, map or font the pictures use has arrived: draw them again
let freshTimer = 0;
function thumbsFresh() { clearTimeout(freshTimer); freshTimer = setTimeout(() => { thumbKept.clear(); renderThumbs(); }, 250); }
function thumbsSoon() { clearTimeout(thumbTimer); thumbTimer = setTimeout(() => renderThumbs(true), 250); }
let thumbsDialect = null;
function renderThumbs(currentOnly) {
  if (thumbsDialect !== state.dialect) { currentOnly = false; thumbsDialect = state.dialect; }
  document.querySelectorAll("#templates canvas, #libTemplates canvas").forEach((c) => { if (!currentOnly || c.dataset.t === state.templateId) queueThumb(c); });
  document.querySelectorAll("#dialects canvas, #dialectBar canvas").forEach(queueThumb);
}

// ------------------------------------------------------------ simple view

function buildTemplates() {
  for (const box of [$("#templates"), $("#libTemplates")]) box.replaceChildren(...templateList());
  const cur = $("#templates").querySelector('[aria-pressed="true"]');
  if (cur) cur.scrollIntoView({ block: "nearest" });
}
function templateList() {
  return (TEMPLATE_GROUPS.map(([gid, gname]) => el("div", { class: "tgroup" },
    el("div", { class: "tgroup-head" }, gname),
    el("div", { class: "tgroup-list" }, TEMPLATES.filter((T) => T.group === gid).map((T) => el("button", {
      class: "recipe", "aria-pressed": String(T.id === state.templateId), "data-tip": T.blurb,
      onclick: () => { if (T.id !== state.templateId) { checkpoint(); loadTemplate(T.id); } },
    }, el("canvas", { width: 144, height: 81, "data-t": T.id }),
      el("span", { class: "rt" }, el("span", { class: "rn" }, T.name), el("span", { class: "ru" }, T.use))))))));
}

function buildContent() {
  const T = tpl();
  const box = $("#content");
  box.classList.toggle("no-image", !T.fields.some((f) => f.kind === "image"));
  $("#contentHint").textContent = T.source || T.blurb;
  box.replaceChildren(...contentNodes());
  updateFieldStatus();
  if (state.view === "advanced" && !state.sel.length && state.selScreen == null) buildInspector();
}

function updateFieldStatus() {
  document.querySelectorAll("[data-status]").forEach((s) => {
    const i = ["city1", "city2", "city3"].indexOf(s.dataset.status);
    const src = (tpl().data || [])[0];
    const ls = (state.liveState || {})[i >= 0 ? "weather" : src];
    if (i >= 0) {
      const w = state.data.weather && state.data.weather[i];
      s.textContent = ls === "loading" ? "…" : w ? (w.live ? (state.fields.units === "C" ? `${w.temp}°C` : `${Math.round(w.temp * 1.8 + 32)}°F`) : "sample") : "";
      s.classList.toggle("live", !!(w && w.live));
    } else {
      s.textContent = ls === "loading" ? "…" : ls === "live" ? "found" : ls ? "sample" : "";
      s.classList.toggle("live", ls === "live");
    }
  });
}

function dropZone(f) {
  const slot = f.slot;
  const img = state.images[slot];
  const z = el("button", { class: "drop", "data-tip": `Drop a picture here, or click to choose one`, "aria-label": f.label,
    onclick: () => pickImage(slot),
    ondragover: (e) => { e.preventDefault(); z.classList.add("over"); },
    ondragleave: () => z.classList.remove("over"),
    ondrop: (e) => { e.preventDefault(); z.classList.remove("over"); const file = e.dataTransfer.files[0]; if (file) setImage(slot, file); },
  });
  if (img) z.append(el("img", { src: img.src, alt: "" }), el("span", { class: "file" }, el("span", {}, f.label), el("span", { role: "button", onclick: (e) => { e.stopPropagation(); delete state.images[slot]; dirty = true; buildContent(); buildInspector(); thumbsSoon(); } }, "Clear")));
  else z.append(el("span", { class: "empty" }, icon("i-frame"), el("span", {}, isPhone() ? "Tap to add" : "Drop or click")));
  return el("div", { class: "fld img-fld" }, el("label", {}, f.label), z);
}

let pickSlot = "image";
function pickImage(slot) { pickSlot = slot; $("#filePick").value = ""; $("#filePick").click(); }
$("#filePick").addEventListener("change", (e) => { const f = e.target.files[0]; if (f) setImage(pickSlot, f); });
let imgId = 0;
function setImage(slot, file) {
  if (!file.type.startsWith("image/")) { toast("That file isn't an image. Try a PNG, JPG or WebP."); return; }
  const img = new Image();
  img.onload = () => { img.__id = ++imgId; state.images[slot] = img; dirty = true; if (!state.playing) prerollTo = state.t; buildContent(); buildInspector(); thumbsSoon(); };
  img.onerror = () => toast("Couldn't read that image. Try another file.");
  img.src = URL.createObjectURL(file);
}

// the dialect cards: big in the simple view's step 3, a small bar under the
// artboard in the advanced view
function buildDialects() {
  const card = (id, small) => {
    const D = DIALECTS[id];
    return el("button", { class: small ? "dchip" : "dcard", "aria-pressed": String(id === state.dialect), "data-tip": D.blurb + " Hover to preview.",
      onclick: () => setDialect(id),
      onpointerenter: () => { if (id !== state.dialect) { state.previewDialect = id; dirty = true; updateMonitorLabels(); } },
      onpointerleave: () => { if (state.previewDialect) { state.previewDialect = null; dirty = true; updateMonitorLabels(); } },
    }, el("canvas", { width: small ? 118 : 320, height: small ? 66 : 180, "data-d": id }), el("span", { class: "nm" }, D.name, el("span", { class: "num" }, D.tag || "")));
  };
  $("#dialects").replaceChildren(...DIALECT_ORDER.map((id) => card(id)));
  $("#dialectBar").replaceChildren(...DIALECT_ORDER.map((id) => card(id, true)));
}

function setDialect(id) {
  if (id !== state.dialect) {
    // content transfers; layout and hardware are the new device's own
    commit(state, state.dialect);
    const from = state.dialect;
    state.dialect = id;
    enter(state, id, from);
    state.sel = []; state.selScreen = null;
  }
  state.previewDialect = null; dirty = true;
  if (!state.playing) prerollTo = state.t;
  document.querySelectorAll(".dcard, .dchip").forEach((b) => b.setAttribute("aria-pressed", String(b.querySelector("canvas").dataset.d === id)));
  updateMonitorLabels(); renderThumbs(); save();
  positionSel(); buildInspector(); buildDeviceRow(); buildLanes();
  drawGalleryThumbs(); if (state.view === "advanced") buildLibrary();
  buildGridSizes(); drawGrid(); buildLayers();
}

function updateMonitorLabels() {
  $("#monName").textContent = tpl().name;
  $("#projName").textContent = tpl().name;
  const d = activeDialect();
  $("#monDialect").textContent = DIALECTS[d].name + (state.previewDialect ? " (preview)" : "");
}

// --------------------------------------------------------------- playback

// The beat strip shows only for templates that tell a story (video clips,
// the docking and tracking consoles). Everything else just builds and holds.
const hasStory = (T) => (T.group === "video" || T.group === "film") && T.id !== "wall";
function buildBeats() {
  const T = tpl();
  const box = $("#beatline");
  const story = hasStory(T);
  box.hidden = !story;
  const beats = !story ? [] : T.beats.map(([name, at], i) => {
    const end = i + 1 < T.beats.length ? T.beats[i + 1][1] : T.duration;
    return el("button", { class: "bt", style: `flex:${Math.max(0.1, end - at)}`, onclick: (e) => { e.stopPropagation(); seek(at + 0.001); } },
      el("span", { class: "lbl" }, name, el("span", { class: "num" }, at.toFixed(1))), el("span", { class: "bar" }, el("i")));
  });
  box.replaceChildren(...beats, el("span", { class: "ph" }));
  $("#tcDur").textContent = "live";
}
$("#beatline").addEventListener("pointerdown", (e) => {
  if (e.target.closest(".bt")) return;
  const r = e.currentTarget.getBoundingClientRect();
  seek(clamp((e.clientX - r.left) / r.width) * tpl().duration);
});

const fmtTc = (s) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
function updateTime() {
  const T = tpl();
  const t = state.t;
  $("#tcNow").textContent = fmtTc(t) + "." + Math.floor((t % 1) * 10);
  const k = clamp(t / T.duration);
  const ph = $("#beatline .ph");
  if (ph) ph.style.left = (k * 100) + "%";
  const bts = document.querySelectorAll("#beatline .bt");
  T.beats.forEach(([, at], i) => {
    const end = i + 1 < T.beats.length ? T.beats[i + 1][1] : T.duration;
    const b = bts[i]; if (!b) return;
    b.classList.toggle("now", t >= at && (t < end || (i === T.beats.length - 1)));
    b.querySelector(".bar i").style.width = (clamp((t - at) / (end - at)) * 100) + "%";
  });
  if (state.recording) $("#exportLbl").textContent = `Recording ${t.toFixed(1)} / ${state.recording.dur.toFixed(1)} s`;
}

function seek(t) { state.t = t; dirty = true; if (!state.playing) prerollTo = t; }
function updatePlay() {
  $("#playBtn").innerHTML = `<svg class="icon"><use href="#${state.playing ? "i-pause" : "i-play"}"/></svg>`;
  $("#playBtn").setAttribute("aria-label", state.playing ? "Pause" : "Play");
  $("#monLed").className = "led" + (state.recording ? " rec" : state.playing ? " on" : "");
  $("#monState").textContent = state.recording ? "Recording" : state.playing ? "Live" : "Paused";
}
function togglePlay() {
  if (state.recording) return;
  state.playing = !state.playing; updatePlay();
}
$("#playBtn").addEventListener("click", togglePlay);
// Replay the power-on and build; the screen then holds live again
$("#replayBtn").addEventListener("click", () => { seek(0); state.playing = true; post.resetTrail(); updatePlay(); });

// ----------------------------------------------------------------- export

function download(blob, name) {
  if (window.__hudCapture) { window.__hudCapture(blob, name); return; } // automated checks
  const a = el("a", { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const fileBase = () => `hud-studio_${state.templateId}_${state.dialect}`;

function exportVideo() {
  if (state.recording) return;
  if (!post.ready || !post.canvas || !window.MediaRecorder) { toast("Video export needs WebGL2 and MediaRecorder. Try current Chrome."); return; }
  const mime = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
  if (!mime) { toast("This browser can't record WebM. Try current Chrome."); return; }
  state.previewDialect = null;
  post.setFixedSize(W, H);
  post.resetTrail();
  const stream = post.canvas.captureStream(60);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 24_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  rec.onstop = () => {
    stream.getTracks().forEach((tr) => tr.stop());
    download(new Blob(chunks, { type: "video/webm" }), fileBase() + ".webm");
    post.setFixedSize(null);
    state.recording = null; state.t = 0; state.playing = true; dirty = true;
    $("#exportVideo").disabled = false;
    $("#exportLbl").textContent = "Export";
    updatePlay(); toast("Video saved: " + fileBase() + ".webm");
  };
  const once = state.clip === "once";
  state.recording = { rec, start: performance.now(), dur: once ? tpl().duration : 30, once };
  state.t = 0;
  rec.start(250);
  $("#exportVideo").disabled = true;
  updatePlay();
}

function exportPng() {
  if (state.recording) return;
  state.previewDialect = null;
  const usePost = post.ready && post.canvas;
  if (usePost) post.setFixedSize(W, H);
  prerollTo = state.t;
  drawFrame(state.t, true);
  const c = usePost ? post.canvas : src;
  c.toBlob((b) => {
    if (usePost) post.setFixedSize(null);
    dirty = true;
    if (b) { download(b, `${fileBase()}_${state.t.toFixed(2)}s.png`); toast("Frame saved as PNG"); }
    else toast("Couldn't capture the frame. Try again.");
  }, "image/png");
}
function syncAlpha() {
  $("#alphaBtn").setAttribute("aria-pressed", String(state.transparent));
  screen.classList.toggle("alpha", state.transparent);
  $("#exportMeta").textContent = state.transparent ? "WebM with alpha · PNG with alpha · 1920×1080 · 60 fps" : "WebM · 1920×1080 · 60 fps";
}
$("#alphaBtn").addEventListener("click", () => { state.transparent = !state.transparent; syncAlpha(); post.resetTrail(); dirty = true; save(); });
// one Export button; everything that leaves the studio is in its menu
$("#exportVideo").addEventListener("click", (ev) => {
  const r = ev.currentTarget.getBoundingClientRect();
  const at = { clientX: r.right - 260, clientY: r.bottom + 8 };
  const vid = (clip) => () => { state.clip = clip; save(); exportVideo(); };
  // phones: no screensaver, and video only where the browser records WebM
  const phone = isPhone(), webm = typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported?.("video/webm");
  if (phone) { at.clientX = Math.max(8, Math.min(at.clientX, innerWidth - 268)); }
  openMenu(at, [
    ...(!phone || webm ? [
      el("div", { class: "mh" }, "Video"),
      menuItem("Play once", "WebM", vid("once")),
      menuItem("Held for 30 seconds", "WebM", vid("hold")),
      el("div", { class: "msep" }),
    ] : []),
    el("div", { class: "mh" }, "Picture"),
    menuItem("This frame", "PNG", exportPng),
    el("div", { class: "msep" }),
    el("div", { class: "mh" }, "Live"),
    ...(phone ? [] : [menuItem("Screensaver…", null, openSaver)]),
    menuItem(phone ? "Link to this screen…" : "Wallpaper or stream link…", null, openHelp),
  ]);
  menu.classList.add("export-menu");
});

// ---------------------------------------------------- ambient and sharing

const project = () => ({ templateId: state.templateId, dialect: state.dialect, fields: state.fields, elements: cleanEls(), transparent: state.transparent, devices: state.devices });
let idleTimer = 0;
const wake = () => { document.documentElement.classList.remove("idle"); clearTimeout(idleTimer); if (state.ambient) idleTimer = setTimeout(() => document.documentElement.classList.add("idle"), 3000); };
function enterAmbient() {
  if (state.recording) return;
  state.ambient = { sel: state.sel, playing: state.playing };
  state.sel = []; state.previewDialect = null; state.playing = true;
  document.documentElement.classList.add("ambient");
  positionSel(); wake(); dirty = true;
  const fs = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
  if (fs) fs.catch(() => {});
  toast(isPhone() ? "Full screen. Tap to return." : "Ambient mode. Press Esc to return to the studio.");
}
// phones have no Esc (and iPhones no fullscreen): a tap leaves
addEventListener("pointerup", () => { if (state.ambient && isPhone()) exitAmbient(); });
function exitAmbient() {
  if (!state.ambient) return;
  const a = state.ambient; state.ambient = null;
  state.playing = a.playing; state.sel = a.sel;
  document.documentElement.classList.remove("ambient", "idle");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  positionSel(); updatePlay(); dirty = true;
}
$("#ambientBtn").addEventListener("click", enterAmbient);
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) exitAmbient(); });
addEventListener("pointermove", () => { if (state.ambient) wake(); });

async function openHelp() {
  const url = await ambientUrl(project(), tpl());
  $("#shareUrl").value = url; $("#openLink").href = url;
  $("#helpDlg").showModal();
}


// ---- Screensaver: a Windows .scr made for this screen, or the Mac route.
// The .scr is one prebuilt program (assets/hud-studio.scr); the screen's
// link is appended to its end, where the program looks for it.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) || location.protocol === "file:";
document.querySelectorAll(".local-note").forEach((n) => (n.hidden = !LOCAL));
async function openSaver() {
  $("#saverDlg").showModal();
}
async function downloadSaver() {
  const btn = $("#saverWin"); btn.disabled = true;
  try {
    const [bin, url] = await Promise.all([fetch("assets/hud-studio.scr").then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }), ambientUrl(project(), tpl())]);
    const tail = new TextEncoder().encode("\n#HUDSTUDIO-LINK#" + url + "#END#\n");
    const blob = new Blob([bin, tail], { type: "application/octet-stream" });
    const a = el("a", { href: URL.createObjectURL(blob), download: `HUD Studio - ${tpl().name}.scr` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast("Screensaver downloaded. Right-click it and choose Install.");
  } catch (e) { toast("The screensaver file couldn't be made. Try again."); }
  finally { btn.disabled = false; }
}

$("#saverClose").addEventListener("click", () => $("#saverDlg").close());
$("#saverWin").addEventListener("click", downloadSaver);
$("#saverCopy").addEventListener("click", async () => { try { await navigator.clipboard.writeText(await ambientUrl(project(), tpl())); toast("Link copied. Paste it into WebViewScreenSaver's options."); } catch { toast("Couldn't copy. Use Wallpaper and OBS to copy the link."); } });
$("#helpClose").addEventListener("click", () => $("#helpDlg").close());
$("#copyLink").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText($("#shareUrl").value); toast("Link copied"); }
  catch { $("#shareUrl").select(); toast("Press Ctrl+C to copy the selected link"); }
});

let toastTimer = 0;
function toast(msg) {
  let t = $(".toast");
  if (!t) { t = el("div", { class: "toast", role: "status" }); document.body.append(t); }
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3200);
}

// ------------------------------------------------------------ advanced view

function buildLibraryList() { // the old text list, kept for narrow screens
  const groups = {};
  for (const type of LIBRARY_ORDER) { const m = MODULES[type]; (groups[m.group] ||= []).push(m); }
  $("#library").replaceChildren(...Object.entries(groups).map(([g, mods]) => el("div", { class: "group" },
    el("div", { class: "group-head legend" }, g),
    mods.map((m) => el("button", { class: "mod", "data-tip": `Add ${m.label.toLowerCase()}`, onclick: () => addElement(m.type) }, el("span", {}, m.label), icon("i-plus"))))));
}

// ---- history: snapshots of the editable project, taken before each change
const history = { past: [], future: [] };
const snap = () => JSON.stringify({ templateId: state.templateId, dialect: state.dialect, fields: state.fields, elements: cleanEls(), devices: state.devices });
function checkpoint() {
  const s = snap();
  if (history.past[history.past.length - 1] === s) return;
  history.past.push(s);
  if (history.past.length > 120) history.past.shift();
  history.future.length = 0;
  updateHistory();
}
function updateHistory() {
  $("#undoBtn").disabled = !history.past.length;
  $("#redoBtn").disabled = !history.future.length;
}
$("#undoBtn").addEventListener("click", () => undo());
$("#redoBtn").addEventListener("click", () => redo());
let coalesceUntil = 0;
// Typing and nudging: one undo step per burst, not per keystroke.
function checkpointSoft() { const now = performance.now(); if (now > coalesceUntil) checkpoint(); coalesceUntil = now + 900; }
function restore(s) {
  const o = JSON.parse(s);
  const tplChanged = o.templateId !== state.templateId;
  state.templateId = o.templateId; state.fields = o.fields; state.elements = o.elements; state.devices = o.devices;
  const dChanged = o.dialect !== state.dialect;
  state.dialect = o.dialect;
  enter(state, state.dialect);
  state.sel = state.sel.filter((id) => state.elements.some((e) => e.id === id));
  if (state.selScreen != null && state.selScreen >= screensNow().length) state.selScreen = null;
  coalesceUntil = 0;
  if (tplChanged || dChanged) { buildAll(); } else { buildContent(); positionSel(); buildInspector(); buildLanes(); buildDeviceRow(); }
  dirty = true; if (!state.playing) prerollTo = state.t;
  save(); thumbsSoon(); updateHistory();
}
function undo() { if (!history.past.length) { toast("Nothing to undo"); return; } history.future.push(snap()); restore(history.past.pop()); }
function redo() { if (!history.future.length) { toast("Nothing to redo"); return; } history.past.push(snap()); restore(history.future.pop()); }

function addElement(type) {
  checkpoint();
  const m = MODULES[type];
  // into the selected screen (or the one holding the selection), else the first
  const si = state.selScreen ?? (selEl() ? (ownerOf(screensNow(), selEl()) || {}).i : 0) ?? 0;
  const b = placeNew(state, state.dialect, m.w, m.h, si || 0);
  const e = { id: nextId(type.slice(0, 3)), type, ...b, at: 0, color: m.color, props: clone(m.props), lay: { [state.dialect]: [b.x, b.y, b.w, b.h] } };
  state.elements.push(e);
  select(e.id); changed();
  if (!state.playing) prerollTo = state.t;
}

function changed() { dirty = true; save(); buildLanes(); buildLayers(); thumbsSoon(); }

// ---- selection: an ordered list of ids; the last one is the primary
const selEl = () => { const id = state.sel[state.sel.length - 1]; return state.elements.find((e) => e.id === id); };
const selEls = () => state.elements.filter((e) => state.sel.includes(e.id));
function select(id, add = false) {
  state.selScreen = null;
  if (id == null) state.sel = [];
  else if (add) state.sel = state.sel.includes(id) ? state.sel.filter((x) => x !== id) : [...state.sel, id];
  else state.sel = [id];
  positionSel(); buildInspector(); buildLanes(); buildLayers();
}
function selectMany(ids) { state.sel = ids; state.selScreen = null; positionSel(); buildInspector(); buildLanes(); buildLayers(); }
function selectScreen(i) { state.sel = []; state.selScreen = i; positionSel(); buildInspector(); buildLanes(); buildLayers(); }
const screenAt = (x, y) => screensNow().find((s) => x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) || null;
const bbox = (els) => {
  const x0 = Math.min(...els.map((e) => e.x)), y0 = Math.min(...els.map((e) => e.y));
  const x1 = Math.max(...els.map((e) => e.x + e.w)), y1 = Math.max(...els.map((e) => e.y + e.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};
// The overlay works in artboard px (1920×1080).
const pct = (r) => ({ left: (r.x / W * 100) + "%", top: (r.y / H * 100) + "%", width: (r.w / W * 100) + "%", height: (r.h / H * 100) + "%" });

// Coordinates shown to the user are relative to the element's own screen.
const relTo = (r) => { const s = ownerOf(screensNow(), r) || { x: 0, y: 0, name: "Artboard" }; return { s, x: Math.round(r.x - s.x), y: Math.round(r.y - s.y) }; };

function positionSel() {
  const s = $("#sel"), els = selEls();
  const ghosts = $("#selMulti");
  const so = $("#selScreen");
  const sc = state.selScreen != null && !state.ambient ? screensNow()[state.selScreen] : null;
  so.hidden = !sc;
  if (sc) { Object.assign(so.style, pct(sc)); so.querySelector(".tag").textContent = sc.name; }
  document.documentElement.toggleAttribute("data-sel", els.length > 0 || !!sc);
  if (!els.length || state.ambient) {
    s.hidden = true; ghosts.replaceChildren(); $("#selDim").hidden = true;
    $("#selInfo").textContent = sc ? `${sc.name} · ${Math.round(sc.w)} × ${Math.round(sc.h)}` : "";
    drawMeasure();
    return;
  }
  s.hidden = false;
  const multi = els.length > 1;
  s.classList.toggle("multi", multi);
  const r = multi ? bbox(els) : els[0];
  Object.assign(s.style, pct(r));
  ghosts.replaceChildren(...(multi ? els.map((e) => { const d = el("div", { class: "ghost" }); Object.assign(d.style, pct(e)); return d; }) : []));
  $("#selTag").textContent = multi ? `${els.length} elements` : MODULES[els[0].type].label;
  const p = relTo(r);
  $("#selInfo").textContent = `${p.s.name} · X ${p.x}  Y ${p.y}  W ${Math.round(r.w)}  H ${Math.round(r.h)}`;
  // live position or size beside the selection while dragging
  const dim = $("#selDim");
  dim.hidden = !(drag && drag.moved);
  if (!dim.hidden) dim.textContent = drag.handle ? `W ${Math.round(r.w)}  H ${Math.round(r.h)}` : `X ${p.x}  Y ${p.y}`;
  drawMeasure();
}

// Clicking the empty workspace round the artboard deselects
$(".mon-body").addEventListener("pointerdown", (ev) => { if (ev.target === ev.currentTarget || ev.target.classList.contains("ws-foot")) select(null); });

// ---- layout grid: per screen, from its inner bounds. Mission: 16 px by
// default; Cathode: its 12 px character cell.
const GRID_SIZES = { mission: [16, 32], cathode: [12, 24, 48], siren: [8, 16, 32] };
const gridSize = () => { const v = state.gridSize && state.gridSize[state.dialect]; return GRID_SIZES[state.dialect].includes(v) ? v : DEVICES[state.dialect].grid; };
const gridCv = $("#gridCv");
function drawGrid() {
  const r = overlay.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  const on = state.gridOn && !state.ambient;
  gridCv.hidden = !on;
  if (!on || !r.width) return;
  const cw = Math.round(r.width * dpr), ch = Math.round(r.height * dpr);
  if (gridCv.width !== cw || gridCv.height !== ch) { gridCv.width = cw; gridCv.height = ch; }
  const g = gridCv.getContext("2d"), k = cw / W;
  g.clearRect(0, 0, cw, ch);
  let step = gridSize();
  while (step * k < 5) step *= 2; // never denser than 5 device px
  // one path per weight, not one call per line
  const fine = new Path2D(), major = new Path2D();
  for (const s of screensNow()) {
    const b = s.clear ? s : innerOf(state.dialect, s);
    let i = 0;
    for (let x = b.x; x <= b.x + b.w + 0.5; x += step, i++) { const X = Math.round(x * k) + 0.5; (i % 4 ? fine : major).rect(X, b.y * k, 0, b.h * k); }
    i = 0;
    for (let y = b.y; y <= b.y + b.h + 0.5; y += step, i++) { const Y = Math.round(y * k) + 0.5; (i % 4 ? fine : major).rect(b.x * k, Y, b.w * k, 0); }
  }
  g.lineWidth = 1;
  g.strokeStyle = "rgba(255,255,255,0.05)"; g.stroke(fine);
  g.strokeStyle = "rgba(255,255,255,0.11)"; g.stroke(major);
}
function setGrid(on) {
  state.gridOn = on; $("#gridBtn").setAttribute("aria-pressed", String(on)); drawGrid(); store.set("hud-studio-grid", on);
}
function setSnap(on) {
  state.snap = on; $("#snapBtn").setAttribute("aria-pressed", String(on)); store.set("hud-studio-snap", on);
}
function buildGridSizes() {
  const sizes = GRID_SIZES[state.dialect];
  $("#gridSize").replaceChildren(...sizes.map((v) => el("button", { "aria-pressed": String(gridSize() === v), "data-tip": state.dialect === "cathode" ? `${v / 12} character cell${v > 12 ? "s" : ""} (${v} px)` : `${v} px grid`,
    onclick: () => { (state.gridSize ||= {})[state.dialect] = v; buildGridSizes(); drawGrid(); if (!state.gridOn) setGrid(true); } }, String(v))));
}
$("#gridBtn").addEventListener("click", () => setGrid(!state.gridOn));
$("#snapBtn").addEventListener("click", () => setSnap(!state.snap));
new ResizeObserver(() => { drawGrid(); drawMeasure(); }).observe($("#frameWrap"));

// ---- snapping: to the grid, to screen edges and centers, to other
// elements' edges and centers. Guides show what is being snapped to.
function snapTargets(exclude) {
  const xs = [], ys = [];
  for (const s of screensNow()) {
    const b = s.clear ? s : innerOf(state.dialect, s);
    for (const [v, lo, hi] of [[s.x, s.y, s.y + s.h], [s.x + s.w, s.y, s.y + s.h], [s.x + s.w / 2, s.y, s.y + s.h], [b.x, s.y, s.y + s.h], [b.x + b.w, s.y, s.y + s.h]]) xs.push({ v, lo, hi, kind: "screen" });
    for (const [v, lo, hi] of [[s.y, s.x, s.x + s.w], [s.y + s.h, s.x, s.x + s.w], [s.y + s.h / 2, s.x, s.x + s.w], [b.y, s.x, s.x + s.w], [b.y + b.h, s.x, s.x + s.w]]) ys.push({ v, lo, hi, kind: "screen" });
  }
  for (const e of state.elements) {
    if (exclude.includes(e.id) || e.off || e.hidden || e.__preview) continue;
    for (const v of [e.x, e.x + e.w / 2, e.x + e.w]) xs.push({ v, lo: e.y, hi: e.y + e.h, kind: "el" });
    for (const v of [e.y, e.y + e.h / 2, e.y + e.h]) ys.push({ v, lo: e.x, hi: e.x + e.w, kind: "el" });
  }
  return { xs, ys };
}
// Find the best offset that brings one of `edges` onto a target line.
function bestSnap(edges, targets, tol) {
  let best = null;
  for (const v of edges) for (const t of targets) {
    const d = t.v - v;
    if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, t };
  }
  return best;
}
const tolerance = () => 6 * W / overlay.getBoundingClientRect().width;
// grid snapping, from the inner origin of the screen the box is in
function gridSnap(v, axis, box) {
  if (!state.gridOn) return Math.round(v);
  const s = ownerOf(screensNow(), box) || screensNow()[0];
  const b = s.clear ? s : innerOf(state.dialect, s);
  const o = axis === "x" ? b.x : b.y, g = gridSize();
  return o + Math.round((v - o) / g) * g;
}
// guides: a line through the target, spanning the target and the moving box
function showGuides(gx, gy) {
  const kids = [];
  for (const { t, box } of gx) {
    const lo = Math.min(t.lo, box.y), hi = Math.max(t.hi, box.y + box.h);
    const d = el("div", { class: "guide v " + t.kind }); Object.assign(d.style, { left: (t.v / W * 100) + "%", top: (lo / H * 100) + "%", height: ((hi - lo) / H * 100) + "%" }); kids.push(d);
  }
  for (const { t, box } of gy) {
    const lo = Math.min(t.lo, box.x), hi = Math.max(t.hi, box.x + box.w);
    const d = el("div", { class: "guide h " + t.kind }); Object.assign(d.style, { top: (t.v / H * 100) + "%", left: (lo / W * 100) + "%", width: ((hi - lo) / W * 100) + "%" }); kids.push(d);
  }
  $("#guides").replaceChildren(...kids);
}

// ---- measuring: hold Alt with something selected to see distances to the
// neighbours on each side and to the screen's edges (hover another element
// to measure to it instead).
let altDown = false, altHover = null;
function drawMeasure() {
  const box = $("#measure");
  const e = selEls().length ? (selEls().length > 1 ? bbox(selEls()) : selEl()) : null;
  if (!altDown || !e || state.ambient) { box.replaceChildren(); return; }
  const scr = ownerOf(screensNow(), e); if (!scr) { box.replaceChildren(); return; }
  const others = state.elements.filter((q) => !q.off && !q.hidden && !q.__preview && !state.sel.includes(q.id) && ownerOf(screensNow(), q) === scr);
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  const lines = [];
  const overlapY = (q) => q.y < e.y + e.h && q.y + q.h > e.y, overlapX = (q) => q.x < e.x + e.w && q.x + q.w > e.x;
  const target = altHover && altHover !== e && !state.sel.includes(altHover.id) ? altHover : null;
  const pool = target ? [target] : others;
  // left, right, up, down: the nearest neighbour, else the screen edge
  const near = (dir) => {
    let best = null;
    for (const q of pool) {
      let d = null;
      if (dir === "l" && q.x + q.w <= e.x && (target || overlapY(q))) d = e.x - (q.x + q.w);
      if (dir === "r" && q.x >= e.x + e.w && (target || overlapY(q))) d = q.x - (e.x + e.w);
      if (dir === "u" && q.y + q.h <= e.y && (target || overlapX(q))) d = e.y - (q.y + q.h);
      if (dir === "d" && q.y >= e.y + e.h && (target || overlapX(q))) d = q.y - (e.y + e.h);
      if (d != null && (!best || d < best.d)) best = { d, q };
    }
    return best;
  };
  for (const dir of ["l", "r", "u", "d"]) {
    const n = near(dir);
    if (!n && target) continue;
    const d = n ? n.d : dir === "l" ? e.x - scr.x : dir === "r" ? scr.x + scr.w - (e.x + e.w) : dir === "u" ? e.y - scr.y : scr.y + scr.h - (e.y + e.h);
    if (d <= 0) continue;
    const y = n && (dir === "l" || dir === "r") ? Math.max(e.y, n.q.y) + (Math.min(e.y + e.h, n.q.y + n.q.h) - Math.max(e.y, n.q.y)) / 2 : cy;
    const x = n && (dir === "u" || dir === "d") ? Math.max(e.x, n.q.x) + (Math.min(e.x + e.w, n.q.x + n.q.w) - Math.max(e.x, n.q.x)) / 2 : cx;
    if (dir === "l") lines.push({ x: e.x - d, y, w: d, h: 0, d });
    if (dir === "r") lines.push({ x: e.x + e.w, y, w: d, h: 0, d });
    if (dir === "u") lines.push({ x, y: e.y - d, w: 0, h: d, d });
    if (dir === "d") lines.push({ x, y: e.y + e.h, w: 0, h: d, d });
  }
  box.replaceChildren(...lines.map((l) => {
    const n = el("div", { class: "mline " + (l.w ? "h" : "v") });
    Object.assign(n.style, pct({ x: l.x, y: l.y, w: l.w, h: l.h }));
    n.append(el("span", {}, String(Math.round(l.d))));
    return n;
  }), ...(target ? [Object.assign(el("div", { class: "mtarget" }), { style: Object.entries(pct(target)).map(([k, v]) => `${k}:${v}`).join(";") })] : []));
}
addEventListener("keydown", (ev) => { if (ev.key === "Alt" && !altDown) { ev.preventDefault(); altDown = true; drawMeasure(); } });
addEventListener("keyup", (ev) => { if (ev.key === "Alt") { altDown = false; altHover = null; drawMeasure(); } });
addEventListener("blur", () => { altDown = false; drawMeasure(); });

// ---- pointer editing on the artboard
const overlay = $("#overlay");
let drag = null;
const toCanvas = (ev) => {
  const r = overlay.getBoundingClientRect();
  return [(ev.clientX - r.left) / r.width * W, (ev.clientY - r.top) / r.height * H];
};
// hidden and locked layers can't be picked on the artboard (use the layers list)
const hitTest = (x, y) => { for (let i = state.elements.length - 1; i >= 0; i--) { const q = state.elements[i]; if (q.off || q.__preview || q.hidden || q.locked || notShowing.has(q.id)) continue; if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) return q; } return null; };

// Hover previews (a gallery ghost, a layout or dialect preview) end when the
// pointer leaves their button; if that never fired, a press on the artboard
// clears them, so a drag always moves what you see.
function clearPreviews() {
  if (state.elements.some((e) => e.__preview)) state.elements = state.elements.filter((e) => !e.__preview);
  if (state.preview) { state.preview = null; post.resetTrail(); }
  if (state.previewDialect) { state.previewDialect = null; updateMonitorLabels(); }
  dirty = true;
}
overlay.addEventListener("pointerdown", (ev) => {
  clearPreviews();
  const [x, y] = toCanvas(ev);
  const handle = ev.target.dataset && ev.target.dataset.h;
  const add = ev.shiftKey || ev.ctrlKey || ev.metaKey;
  if (!handle) {
    const hit = hitTest(x, y);
    if (!hit) {
      // empty glass selects its screen; the backdrop or housing deselects.
      // Either way a drag draws a selection box.
      if (!add) { const sc = screenAt(x, y); if (sc) selectScreen(sc.i); else select(null); }
      drag = { marquee: true, x0: x, y0: y, base: add ? [...state.sel] : [] };
      try { overlay.setPointerCapture(ev.pointerId); } catch {}
      return;
    }
    if (add) { select(hit.id, true); if (!state.sel.includes(hit.id)) return; }
    else if (!state.sel.includes(hit.id)) select(hit.id);
  }
  const els = selEls().filter((e) => !e.locked);
  if (!els.length) return;
  try { overlay.setPointerCapture(ev.pointerId); } catch {}
  drag = { handle: handle || null, x0: x, y0: y, orig: els.map((e) => ({ e, x: e.x, y: e.y, w: e.w, h: e.h })), box: bbox(els), moved: false };
  overlay.classList.add("drag");
});

overlay.addEventListener("pointermove", (ev) => {
  if (!drag) {
    // Alt-hover another element to measure to it
    if (altDown && state.sel.length) { const [x, y] = toCanvas(ev); const h = hitTest(x, y); if (h !== altHover) { altHover = h; drawMeasure(); } }
    return;
  }
  const [x, y] = toCanvas(ev);
  const dx = x - drag.x0, dy = y - drag.y0;
  if (drag.marquee) {
    if (!drag.boxed && Math.hypot(dx, dy) < 4) return;
    drag.boxed = true;
    const r = { x: Math.min(x, drag.x0), y: Math.min(y, drag.y0), w: Math.abs(dx), h: Math.abs(dy) };
    const m = $("#marquee"); m.hidden = false; Object.assign(m.style, pct(r));
    const hits = state.elements.filter((e) => !e.off && !e.hidden && !e.locked && e.x < r.x + r.w && e.x + e.w > r.x && e.y < r.y + r.h && e.y + e.h > r.y).map((e) => e.id);
    state.sel = [...new Set([...drag.base, ...hits])];
    positionSel();
    return;
  }
  if (!drag.moved && Math.hypot(dx, dy) < 3) return;
  if (!drag.moved) { checkpoint(); drag.moved = true; }
  const ids = drag.orig.map((o) => o.e.id);
  const tol = tolerance();
  const T = state.snap ? snapTargets(ids) : null;
  const gx = [], gy = [];
  if (!drag.handle) {
    const b = drag.box;
    let mx = dx, my = dy;
    if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) my = 0; else mx = 0; }
    if (T) {
      const moved = { x: b.x + mx, y: b.y + my, w: b.w, h: b.h };
      const sx = bestSnap([moved.x, moved.x + b.w / 2, moved.x + b.w], T.xs, tol);
      const sy = bestSnap([moved.y, moved.y + b.h / 2, moved.y + b.h], T.ys, tol);
      if (sx) mx += sx.d; else if (mx) mx = gridSnap(moved.x, "x", moved) - b.x;
      if (sy) my += sy.d; else if (my) my = gridSnap(moved.y, "y", moved) - b.y;
      const fin = { x: b.x + mx, y: b.y + my, w: b.w, h: b.h };
      if (sx) gx.push({ t: sx.t, box: fin }); if (sy) gy.push({ t: sy.t, box: fin });
    }
    for (const o of drag.orig) { o.e.x = Math.round(o.x + mx); o.e.y = Math.round(o.y + my); }
  } else {
    // resize the selection's box; every element scales inside it
    const o = drag.box, h = drag.handle;
    let L = o.x, R = o.x + o.w, Tp = o.y, B = o.y + o.h;
    if (h.includes("e")) R += dx; if (h.includes("w")) L += dx;
    if (h.includes("s")) B += dy; if (h.includes("n")) Tp += dy;
    if (ev.shiftKey) {
      // keep proportions: follow the larger change
      const ar = o.w / o.h;
      let nw = R - L, nh = B - Tp;
      if (Math.abs(nw - o.w) / o.w > Math.abs(nh - o.h) / o.h) nh = nw / ar; else nw = nh * ar;
      if (h.includes("w")) L = R - nw; else R = L + nw;
      if (h.includes("n")) Tp = B - nh; else B = Tp + nh;
    } else if (T) {
      const cur = { x: L, y: Tp, w: R - L, h: B - Tp };
      const snapEdge = (v, arr, list, axis) => { const s = bestSnap([v], arr, tol); if (s) { list.push({ t: s.t, box: cur }); return s.t.v; } return gridSnap(v, axis, cur); };
      if (h.includes("e")) R = snapEdge(R, T.xs, gx, "x"); if (h.includes("w")) L = snapEdge(L, T.xs, gx, "x");
      if (h.includes("s")) B = snapEdge(B, T.ys, gy, "y"); if (h.includes("n")) Tp = snapEdge(Tp, T.ys, gy, "y");
    }
    if (R - L < 20) { if (h.includes("w")) L = R - 20; else R = L + 20; }
    if (B - Tp < 20) { if (h.includes("n")) Tp = B - 20; else B = Tp + 20; }
    const sx = (R - L) / o.w, sy = (B - Tp) / o.h;
    for (const q of drag.orig) {
      const x0 = L + (q.x - o.x) * sx, y0 = Tp + (q.y - o.y) * sy;
      Object.assign(q.e, { x: Math.round(x0), y: Math.round(y0), w: Math.max(8, Math.round(q.w * sx)), h: Math.max(8, Math.round(q.h * sy)) });
    }
  }
  showGuides(gx, gy);
  dirty = true; positionSel(); syncGeom();
});
// After a move, each element sits wholly inside the screen (or pane) its
// center landed in: nothing is left on the housing or the backdrop.
function settleInScreens(els, orig) {
  const scr = screensNow();
  const n = snapOf(state.dialect), q = n ? (v) => Math.round(v / n) * n : Math.round;
  for (const e of els) {
    const s = ownerOf(scr, e); if (!s) continue;
    // moved into another screen that is too small for it: it shrinks to fit
    const o = orig && orig.find((z) => z.e === e);
    const from = o && ownerOf(scr, { x: o.x, y: o.y, w: o.w, h: o.h });
    const r = s.clear ? s : innerOf(state.dialect, s);
    if (from && from !== s && (e.w > r.w || e.h > r.h)) {
      const k = Math.min(r.w / e.w, r.h / e.h);
      e.w = q(e.w * k); e.h = q(e.h * k);
      if (typeof e.props.size === "number") e.props.size = Math.max(8, Math.round(e.props.size * k));
      e.x = r.x + (r.w - e.w) / 2;
    }
    const lim = (v, lo, len, size) => (size >= len ? lo : Math.max(lo, Math.min(lo + len - size, v)));
    e.x = q(lim(e.x, s.x, s.w, e.w)); e.y = q(lim(e.y, s.y, s.h, e.h));
  }
}
// an element moved or resized by hand keeps its place when the layout changes
const markPlaced = (e) => { (e.placed ||= {})[state.dialect] = true; };
const endDrag = () => {
  const d = drag; drag = null;
  overlay.classList.remove("drag"); showGuides([], []);
  if (d && d.marquee) { $("#marquee").hidden = true; if (d.boxed) selectMany(state.sel); }
  else if (d && d.moved) { if (!d.handle) settleInScreens(d.orig.map((o) => o.e), d.orig); d.orig.forEach((o) => markPlaced(o.e)); positionSel(); buildInspector(); changed(); }
  else positionSel();
};
overlay.addEventListener("pointerup", endDrag);
overlay.addEventListener("pointercancel", endDrag);

function removeSelected() {
  const els = selEls(); if (!els.length) return;
  checkpoint();
  state.elements = state.elements.filter((e) => !state.sel.includes(e.id));
  state.sel = []; positionSel(); buildInspector(); changed();
  toast(els.length > 1 ? `${els.length} elements removed. Ctrl+Z brings them back.` : `${MODULES[els[0].type].label} removed. Ctrl+Z brings it back.`);
}
function duplicateSelected() {
  const els = selEls(); if (!els.length) return;
  checkpoint();
  const copies = els.map((e) => { const c = { ...clone(e), id: nextId(e.type.slice(0, 3)), x: e.x + 30, y: e.y + 30 }; delete c.seed; delete c.__err; return c; });
  state.elements.push(...copies); selectMany(copies.map((c) => c.id)); changed();
}
function nudge(dx, dy) {
  checkpointSoft();
  for (const e of selEls()) { if (!e.locked) { e.x += dx; e.y += dy; } }
  dirty = true; positionSel(); syncGeom(); save();
}

// ---- align and distribute: relative to the element's screen by default;
// "Align to" can switch it to the selection (several) or the artboard.
function alignFrame(els) {
  const to = state.alignTo || (els.length > 1 ? "selection" : "screen");
  if (to === "selection" && els.length > 1) return bbox(els);
  if (to === "artboard") return { x: 0, y: 0, w: W, h: H };
  const s = ownerOf(screensNow(), els.length > 1 ? bbox(els) : els[0]) || screensNow()[0];
  return s.clear ? s : innerOf(state.dialect, s);
}
function align(kind) {
  const els = selEls().filter((e) => !e.locked); if (!els.length) return;
  checkpoint();
  const b = alignFrame(els);
  for (const e of els) {
    if (kind === "left") e.x = b.x;
    if (kind === "hcenter") e.x = Math.round(b.x + (b.w - e.w) / 2);
    if (kind === "right") e.x = b.x + b.w - e.w;
    if (kind === "top") e.y = b.y;
    if (kind === "vcenter") e.y = Math.round(b.y + (b.h - e.h) / 2);
    if (kind === "bottom") e.y = b.y + b.h - e.h;
  }
  positionSel(); syncGeom(); changed();
}
function distribute(axis) {
  const els = selEls().filter((e) => !e.locked); if (els.length < 3) return;
  checkpoint();
  const [p, s] = axis === "h" ? ["x", "w"] : ["y", "h"];
  const sorted = [...els].sort((a, b) => a[p] - b[p]);
  const first = sorted[0], last = sorted[sorted.length - 1];
  const span = last[p] + last[s] - first[p];
  const gap = (span - sorted.reduce((a, e) => a + e[s], 0)) / (sorted.length - 1);
  let at = first[p];
  for (const e of sorted) { e[p] = Math.round(at); at += e[s] + gap; }
  positionSel(); changed();
}
const ALIGN_BTNS = [["left", "Align left edges", "i-al-l"], ["hcenter", "Align centers horizontally", "i-al-hc"], ["right", "Align right edges", "i-al-r"], ["top", "Align top edges", "i-al-t"], ["vcenter", "Align centers vertically", "i-al-vc"], ["bottom", "Align bottom edges", "i-al-b"]];
function alignBar(multi) {
  const els = selEls(), n = els.length;
  const s = ownerOf(screensNow(), n > 1 ? bbox(els) : els[0]) || screensNow()[0];
  const opts = [...(multi ? [["selection", "Selection"]] : []), ["screen", s.name], ["artboard", "Artboard"]];
  const cur = state.alignTo && opts.some((o) => o[0] === state.alignTo) ? state.alignTo : opts[0][0];
  const seg = el("div", { class: "seg fill", role: "group", "aria-label": "Align to" }, opts.map(([v, l]) => el("button", { "aria-pressed": String(cur === v), "data-tip": v === "screen" ? `Align inside ${s.name}` : v === "artboard" ? "Align to the whole artboard" : "Align to each other",
    onclick: () => { state.alignTo = v; buildInspector(); } }, l)));
  return el("div", { class: "sect" },
    el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Align")),
    el("div", { class: "row" }, lblTip("Align to", "What the align buttons line things up with"), seg),
    el("div", { class: "alignbar", style: "margin-top:8px" },
      ALIGN_BTNS.map(([k, lbl, ic]) => el("button", { class: "tbtn", "data-tip": lbl, "aria-label": lbl, onclick: () => { state.alignTo = cur; align(k); } }, icon(ic))),
      multi ? el("span", { class: "vsep" }) : null,
      multi ? el("button", { class: "tbtn", "data-tip": "Distribute horizontally (3 or more)", "aria-label": "Distribute horizontally", disabled: n < 3, onclick: () => distribute("h") }, icon("i-dist-h")) : null,
      multi ? el("button", { class: "tbtn", "data-tip": "Distribute vertically (3 or more)", "aria-label": "Distribute vertically", disabled: n < 3, onclick: () => distribute("v") }, icon("i-dist-v")) : null));
}

// Inspector
let geomRefs = null;
function syncGeom() {
  const e = selEl(); if (!e || !geomRefs) return;
  for (const k of ["x", "y", "w", "h"]) if (document.activeElement !== geomRefs[k]) geomRefs[k].value = Math.round(e[k] - (+geomRefs[k].dataset.off || 0));
}

function fieldControl(spec, get, set, preview) {
  const k = spec.kind || "text";
  if (k === "select") return choiceButtons(spec, get, set, preview);
  if (k === "textarea") {
    return el("textarea", { class: "area", spellcheck: "false", "aria-label": spec.label, oninput: (ev) => set(ev.target.value) }, get());
  }
  if (k === "select") {
    const s = el("select", { "aria-label": spec.label, onchange: (ev) => set(ev.target.value) }, spec.options.map(([v, l]) => el("option", { value: v, selected: String(get()) === v }, l)));
    return el("div", { class: "field" }, s);
  }
  if (k === "toggle") {
    const b = el("button", { class: "toggle", "aria-pressed": String(!!get()), "aria-label": spec.label, onclick: () => { const v = !get(); set(v); b.setAttribute("aria-pressed", String(v)); } });
    return b;
  }
  if (k === "range") return slider({ label: spec.label, min: spec.min, max: spec.max, step: spec.step, def: spec.def ?? 1, get, set });
  if (k === "number") {
    return el("div", { class: "field" }, el("input", { class: "num", type: "number", value: get(), min: spec.min, max: spec.max, step: spec.step, "aria-label": spec.label,
      oninput: (ev) => { const v = parseFloat(ev.target.value); if (!isNaN(v)) set(v); } }));
  }
  return el("div", { class: "field" }, el("input", { value: get() ?? "", spellcheck: "false", "aria-label": spec.label, oninput: (ev) => set(ev.target.value) }));
}

// ---- what each dialect lets you change. Mission: glass per screen, the
// console, a crisp surface (glow, haze, vignette). Cathode: the phosphor and
// the tube's effects. Nothing else is shown, so every control does something.
const SURFACE_CONTROLS = {
  mission: [
    ["bloomStrength", "Glow", "Glow around bright lines and type", 0, 2],
    ["halationStrength", "Glass haze", "Soft light spreading across the glass", 0, 1.5],
    ["vignette", "Vignette", "Darker corners, like a camera lens", 0, 1],
  ],
  cathode: [
    ["bloomStrength", "Bloom", "Glow around bright lines and type", 0, 2],
    ["halationStrength", "Halation", "Wide haze around bright areas", 0, 1.5],
    ["persistence", "Persistence", "Trails behind moving light", 0, 0.97],
    ["scanStrength", "Scanlines", "Dark lines between the raster rows", 0, 0.8],
    ["maskStrength", "RGB mask", "The tube's color dot pattern", 0, 0.8],
    ["curvature", "Curvature", "How much the tube bulges", 0, 0.15],
    ["aberration", "Color fringe", "Red and blue split at the edges", 0, 4],
    ["vignette", "Vignette", "Darker corners", 0, 1],
    ["grain", "Grain", "Camera noise", 0, 0.2],
    ["flicker", "Flicker", "Brightness wobble", 0, 0.15],
  ],
  siren: [
    ["bloomStrength", "Glow", "Glow around bright lines and type", 0, 2],
    ["halationStrength", "Haze", "Soft light spreading round bright areas", 0, 1.5],
    ["persistence", "Smear", "Trails behind moving light", 0, 0.9],
    ["aberration", "Color fringe", "Red and blue split at the edges", 0, 4],
    ["scanStrength", "Scanlines", "Faint video lines", 0, 0.6],
    ["grain", "Film grain", "Grain over the picture", 0, 0.2],
    ["vignette", "Vignette", "Darker corners", 0, 1],
  ],
};
const lblTip = (text, tip) => el("span", { class: "lbl", "data-tip": tip }, text);
const sect = (legend, aside, ...kids) => el("div", { class: "sect" },
  el("div", { class: "sect-head" }, el("span", { class: "legend" }, legend), aside ? (typeof aside === "string" ? el("span", { class: "aside" }, aside) : aside) : null), ...kids);
const unitName = (d = state.dialect) => DEVICES[d].unit;

// Content: the template's own fields (and image drops). Simple shows it in
// the deck; Advanced shows the same thing in the inspector.
function contentNodes() {
  const T = tpl();
  const imgFields = T.fields.filter((f) => f.kind === "image");
  const txtFields = T.fields.filter((f) => f.kind !== "image");
  const kids = [];
  if (imgFields.length) kids.push(el("div", { class: "drops" }, imgFields.map(dropZone)));
  kids.push(el("div", { class: "fields" }, txtFields.map(fieldInput)));
  return kids;
}
function fieldInput(f) {
  if (f.kind === "select") return el("div", { class: "fld" }, el("label", {}, f.label),
    choiceButtons({ label: f.label, options: f.options }, () => state.fields[f.key] ?? f.value,
      (v) => { checkpoint(); state.fields[f.key] = v; dirty = true; thumbsSoon(); save(); },
      (v) => { state.fields[f.key] = v; }));
  const input = el(f.long ? "textarea" : "input", { value: state.fields[f.key] ?? "", "aria-label": f.label, spellcheck: "false", rows: f.long ? 3 : null,
    oninput: (e) => { checkpointSoft(); state.fields[f.key] = e.target.value; dirty = true; thumbsSoon(); save();
      if (f.data) dataFieldChanged();
      if (f.key === "minutes") state.epoch = Date.now(); } });
  if (f.long) input.value = state.fields[f.key] ?? "";
  return el("div", { class: "fld" + ((f.value || "").length > 22 ? " wide" : "") + (f.long ? " long" : "") },
    el("label", {}, f.label),
    el("div", { class: "input" }, input, f.data ? el("span", { class: "st", "data-status": f.key }) : null));
}
// the template fields an element's text pulls in ({name}, {subject} ...)
function boundFields(e) {
  const keys = new Set();
  for (const v of Object.values(e.props)) if (typeof v === "string") for (const m of v.matchAll(/\{(\w+)\}/g)) keys.add(m[1]);
  return tpl().fields.filter((f) => keys.has(f.key) && f.kind !== "image");
}

// ---- device controls: layouts of the active dialect only
function layoutPic(d, id, con) {
  const L = DEVICES[d].layouts[id];
  const rects = con && L.con ? L.con : L.rects;
  return el("span", { class: "lay-pic" + (DEVICES[d].one ? " tube" : "") + (con ? " con" : "") },
    rects.map(([x, y, w, h]) => el("i", { style: `left:${x / W * 100}%;top:${y / H * 100}%;width:${w / W * 100}%;height:${h / H * 100}%` })));
}
function previewChange(change) {
  const p = { elements: JSON.parse(JSON.stringify(state.elements.filter((e) => !e.__preview))), devices: JSON.parse(JSON.stringify(state.devices)) };
  relayout(p, state.dialect, change, templateById(state.templateId));
  state.preview = p; post.resetTrail(); repaint();
}
function endPreview() { if (state.preview) { state.preview = null; post.resetTrail(); repaint(); } }
function applyDevice(change, msg) {
  checkpoint();
  const moved = relayout(state, state.dialect, change, templateById(state.templateId));
  state.preview = null; state.selScreen = null;
  post.resetTrail(); positionSel(); changed(); buildInspector(); buildDeviceRow();
  toast(moved ? `${msg}. ${moved} element${moved > 1 ? "s" : ""} moved into ${unitName()} ${screensNow().length}. Ctrl+Z undoes it.` : msg + ".");
}
// part: "main" (layout, mount, phosphor), "more" (margin, backdrop,
// switching) or everything. The simple view shows main in step 3 and more
// in the right panel, so step 3 fits its column.
function deviceControls(part) {
  const d = state.dialect, dev = state.devices[d], DV = DEVICES[d];
  // overlays (the lower third) float over your video: no screens to arrange
  if ((layoutFor(tpl(), d) || {}).abs) return part === "more" ? [] : [el("p", { class: "hint" }, "This one floats over your video, so it has no screens to arrange. Turn on Transparent background to export it as an overlay.")];
  const tiles = el("div", { class: "layouts" }, DV.order.map((id) => {
    const b = el("button", { class: "lay", "aria-pressed": String(dev.layout === id), "data-tip": `${DV.layouts[id].name}: hover to preview, click to use` },
      layoutPic(d, id, dev.console), el("span", {}, DV.layouts[id].name));
    b.addEventListener("pointerenter", () => { if (dev.layout !== id) previewChange({ layout: id }); });
    b.addEventListener("pointerleave", endPreview);
    b.addEventListener("click", () => { if (dev.layout !== id) applyDevice({ layout: id }, DV.layouts[id].name); });
    return b;
  }));
  const more = [];
  const kids = [el("div", { class: "row top" }, lblTip("Layout", `How the ${DV.units.toLowerCase()} are arranged on this device`), tiles)];
  if (d === "mission") {
    const con = el("div", { class: "seg fill", role: "group", "aria-label": "Console" }, [[false, "Housing"], [true, "Console"]].map(([v, l]) => {
      const b = el("button", { "aria-pressed": String(!!dev.console === v), "data-tip": v ? "Set the screens into the console, with key strips and ring keys" : "Plain metal housing round the screens" }, l);
      b.addEventListener("pointerenter", () => { if (!!dev.console !== v) previewChange({ console: v }); });
      b.addEventListener("pointerleave", endPreview);
      b.addEventListener("click", () => { if (!!dev.console !== v) applyDevice({ console: v }, v ? "Console on" : "Console off"); });
      return b;
    }));
    // the console mount is a detail: Advanced only
    if (state.view === "advanced") kids.push(el("div", { class: "row" }, lblTip("Mount", "What the screens are set into"), con));
    if (!dev.console) more.push(el("div", { class: "row" }, lblTip("Margin", "How much metal shows round the screens"),
      choiceButtons({ label: "Margin", options: [["std", "Standard"], ["tight", "Tight"]] }, () => (dev.tight ? "tight" : "std"),
        (v) => { if (!!dev.tight !== (v === "tight")) applyDevice({ tight: v === "tight" }, v === "tight" ? "Tight margin" : "Standard margin"); },
        (v) => { if (!!dev.tight !== (v === "tight")) previewChange({ tight: v === "tight" }); else endPreview(); })));
  } else if (d === "siren") {
    // the wall's color scheme
    const wrap = el("div", { class: "chips" });
    for (const id of SCHEME_ORDER) {
      const sc = SCHEMES[id], col = { ...DIALECTS.siren.palette, ...sc.pal };
      const b = el("button", { class: "chip", "aria-label": sc.name, "data-tip": `${sc.name}`, "aria-pressed": String((dev.scheme || "orange") === id) },
        el("i", { style: `background:linear-gradient(135deg, ${col.signal} 0 55%, ${col.vector} 55%)` }));
      let saved = dev.scheme;
      previewable(b, () => { saved = dev.scheme; dev.scheme = id; }, () => { dev.scheme = saved; },
        () => { checkpoint(); dev.scheme = id; saved = id; wrap.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(c === b))); changed(); renderThumbs(); drawGalleryThumbs(); });
      wrap.append(b);
    }
    kids.push(el("div", { class: "row" }, lblTip("Scheme", "The colors the wall runs in"), wrap));
    // the header plate: the wall's name and the line under it
    const text = (key, label, tip) => el("div", { class: "row" }, lblTip(label, tip),
      el("div", { class: "field" }, el("input", { value: dev[key] ?? "", spellcheck: "false", "aria-label": label,
        onfocus: () => checkpoint(), oninput: (ev) => { dev[key] = ev.target.value; dirty = true; save(); thumbsSoon(); } })));
    more.push(text("head", "Wall title", "The name in the plate at the top left of the wall"),
      text("sub", "Subtitle", "The small line under the wall title"));
  } else {
    const wrap = el("div", { class: "chips" });
    for (const id of PHOSPHOR_ORDER) {
      const ph = PHOSPHORS[id], col = { ...DIALECTS.cathode.palette, ...ph.pal }.signal;
      const b = el("button", { class: "chip", "aria-label": ph.name, "data-tip": `${ph.name} phosphor`, "aria-pressed": String((dev.phosphor || "green") === id) }, el("i", { style: `background:${col}` }));
      let saved = dev.phosphor;
      previewable(b, () => { saved = dev.phosphor; dev.phosphor = id; }, () => { dev.phosphor = saved; },
        () => { checkpoint(); dev.phosphor = id; saved = id; wrap.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(c === b))); changed(); renderThumbs(); drawGalleryThumbs(); });
      wrap.append(b);
    }
    kids.push(el("div", { class: "row" }, lblTip("Phosphor", "The color the tube glows"), wrap));
    more.push(el("div", { class: "row" }, lblTip("Backdrop", "Fill: the tube's glass runs to the edges of the frame (best for wallpapers). Black: a dark margin round the tube"),
      choiceButtons({ label: "Backdrop", options: [["fill", "Fill"], ["black", "Black"]] }, () => dev.backdrop || "fill",
        (v) => { checkpoint(); dev.backdrop = v; post.resetTrail(); changed(); }, (v) => { dev.backdrop = v; post.resetTrail(); repaint(); })));
  }
  // Switching is always offered. It says so when nothing on this layout
  // takes turns (every screen has exactly one display).
  const n = screensNow().length, per = Array.from({ length: n }, () => new Set());
  for (const e of state.elements) { const k = e.sets && e.sets[d]; if (k != null && !e.off) per[k % n].add(k); }
  const turns = per.some((x) => x.size > 1);
  more.push(el("div", { class: "row" }, lblTip("Switching", `How often each ${unitName().toLowerCase()} changes to its next display. Each one keeps its own timing, so they never change together`),
    turns ? choiceButtons({ label: "Switching", options: HOLDS.map(([v, l]) => [String(v), l]) },
      () => String(dev.hold ?? HOLD_DEFAULT),
      (v) => { checkpoint(); dev.hold = +v; dev.holdPicked = true; changed(); },
      (v) => { dev.hold = +v; repaint(); })
    : el("p", { class: "hint row-note" }, `Each ${unitName().toLowerCase()} has one display on this layout, so nothing switches. Fewer ${unitName().toLowerCase()}s, or a wall, gives them turns.`)));
  return part === "main" ? kids : part === "more" ? more : [...kids, ...more];
}
function buildDeviceRow() {
  const box = $("#deviceRow"); if (!box) return;
  box.replaceChildren(...deviceControls("main"));
}

// Build: how the screen comes on after power-on. It then holds live.
function buildSection() {
  const b = state.build;
  const opt = (key, label, tip, options) => el("div", { class: "row" }, lblTip(label, tip),
    choiceButtons({ label, options }, () => b[key], (v) => { checkpoint(); b[key] = v; replayBuild(); save(); }, (v) => { b[key] = v; }));
  return sect("Build", "then holds live",
    opt("speed", "Speed", "How quickly the elements come on", [["fast", "Fast"], ["normal", "Normal"], ["slow", "Slow"]]),
    opt("order", "Order", "The order elements come on in. As designed uses each element's Starts at", [["design", "As designed"], ["rows", "Top to bottom"], ["screens", "By screen"], ["together", "All at once"]]));
}
function replayBuild() { seek(0); state.playing = true; post.resetTrail(); updatePlay(); }

function surfaceSection() {
  const d = state.dialect;
  const base = { ...SURFACE_DEFAULTS, ...DIALECTS[d].surface };
  return sect("Surface", el("button", { class: "btn sm", "data-tip": "Back to the dialect's own surface", onclick: () => { delete state.surface[d]; repaint(); save(); buildInspector(); } }, "Reset"),
    SURFACE_CONTROLS[d].map(([k, lbl, tip, mn, mx]) => el("div", { class: "row" }, lblTip(lbl, tip),
      slider({ label: lbl, min: mn, max: mx, step: (mx - mn) / 200, def: base[k],
        get: () => surfaceFor(d)[k], set: (v) => { (state.surface[d] ||= {})[k] = v; repaint(); save(); } }))));
}
const SHORTCUTS = "Click to select · Shift-click to add · Double-click text to type · Right-click for actions · Esc deselects · Arrows nudge (Shift ×10) · Alt shows distances · Ctrl+' grid · Ctrl+Z / Shift+Ctrl+Z undo, redo · Ctrl+D duplicate · Del removes · ] [ forward, backward · Sliders: double-click resets, Shift-drag for fine control";

// Every 3D object, in one list, so any one on a screen can become any
// other: spacecraft, schematics, the original wireframes, the machines.
function objectChoices() {
  const out = [];
  const add = (group, type, key, list) => { if (MODULES[type] && list) for (const [v, l] of list) out.push({ group, type, key, v, l }); };
  add("Spacecraft", "craft", "kind", MODULES.craft && MODULES.craft.kinds);
  add("Schematics", "schematic", "kind", MODULES.schematic && MODULES.schematic.kinds);
  add("Wireframes", "wireframe", "shape", MODULES.wireframe && MODULES.wireframe.fields[0].options);
  for (const t of LIBRARY_ORDER) if (MODULES[t] && MODULES[t].object) out.push({ group: MODULES[t].group, type: t, key: null, v: t, l: MODULES[t].label });
  return out;
}
const objectOf = (e, list) => list.find((o) => o.type === e.type && (!o.key || (e.props[o.key] ?? MODULES[o.type].props[o.key]) === o.v));
function objectPicker(e) {
  const list = objectChoices(), cur = objectOf(e, list);
  if (!cur) return null;
  // hovering an object shows it in place; leaving puts the original back
  let keep = null;
  const items = list.map((o, i) => ({ v: i, l: o.l, group: o.group }));
  const dd = dropdown({
    label: "Object", items, get: () => list.indexOf(objectOf(e, list)),
    preview: (i) => {
      if (!keep) keep = { type: e.type, props: e.props };
      const o = list[i]; e.type = o.type; e.props = { ...clone(MODULES[o.type].props), label: keep.props.label || "", ...("callouts" in keep.props ? { callouts: !!keep.props.callouts } : {}) };
      if (o.key) e.props[o.key] = o.v;
      dirty = true; repaint();
    },
    restore: () => { if (keep) { e.type = keep.type; e.props = keep.props; keep = null; dirty = true; repaint(); } },
    set: (i) => swapObject(e, list[i]),
  });
  return { key: cur.key, row: el("div", { class: "row" }, lblTip("Object", "Swap it for any other 3D object; it keeps its place, label and callouts. Hover to preview"), dd) };
}

// A dropdown in the studio's own style: a field that opens a menu like the
// context menu, grouped, with the current choice ticked. Hovering (or
// arrowing to) a choice previews it; leaving the menu, Esc or a click
// outside puts things back; a click commits.
function dropdown({ label, items, get, set, preview, restore }) {
  const curItem = () => items.find((o) => o.v === get());
  const val = el("span", { class: "dd-val" }, (curItem() || {}).l || "");
  const btn = el("button", { class: "field dd", type: "button", "aria-haspopup": "listbox", "aria-expanded": "false", "aria-label": label }, val, icon("i-chev"));
  let menu = null, previewing = false;
  const unpreview = () => { if (previewing) { previewing = false; restore && restore(); } };
  const close = (commit) => {
    if (!menu) return;
    if (commit == null) unpreview();
    menu.remove(); menu = null; btn.setAttribute("aria-expanded", "false");
    removeEventListener("pointerdown", outside, true); removeEventListener("keydown", keys, true);
  };
  const outside = (ev) => { if (menu && !menu.contains(ev.target) && !btn.contains(ev.target)) close(); };
  const choose = (o) => { unpreview(); close(true); set(o.v); val.textContent = o.l; };
  const show = (o) => { if (!preview) return; if (o.v === get() && !previewing) return; previewing = true; preview(o.v); };
  const keys = (ev) => {
    if (!menu) return;
    const its = [...menu.querySelectorAll(".mi")], i = its.indexOf(document.activeElement);
    if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); close(); btn.focus(); }
    else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") { ev.preventDefault(); ev.stopPropagation(); const n = its[(i + (ev.key === "ArrowDown" ? 1 : -1) + its.length) % its.length]; n.focus(); n.dispatchEvent(new Event("pointerenter")); }
    else if (ev.key === "Tab") close();
  };
  btn.addEventListener("click", () => {
    if (menu) { close(); return; }
    const cur = get();
    menu = el("div", { class: "ctxmenu dd-menu", role: "listbox", "aria-label": label });
    let group = null;
    for (const o of items) {
      if (o.group && o.group !== group) { group = o.group; menu.append(el("div", { class: "mh" }, group)); }
      const b = el("button", { class: "mi", type: "button", role: "option", "aria-selected": String(o.v === cur) }, el("span", {}, o.l), o.v === cur ? el("span", { class: "dd-tick" }) : null);
      b.addEventListener("pointerenter", () => show(o));
      b.addEventListener("click", () => choose(o));
      menu.append(b);
    }
    menu.addEventListener("pointerleave", unpreview);
    document.body.append(menu);
    const r = btn.getBoundingClientRect(), mh = Math.min(menu.scrollHeight, 420);
    const below = innerHeight - r.bottom - 8, top = below >= mh || below >= r.top ? r.bottom + 4 : Math.max(8, r.top - 4 - mh);
    Object.assign(menu.style, { left: Math.min(r.left, innerWidth - Math.max(r.width, 220) - 8) + "px", top: top + "px", width: Math.max(r.width, 220) + "px", maxHeight: Math.min(420, Math.max(below, r.top) - 12) + "px" });
    btn.setAttribute("aria-expanded", "true");
    const sel = menu.querySelector('[aria-selected="true"]') || menu.querySelector(".mi");
    sel.scrollIntoView({ block: "nearest" }); sel.focus({ preventScroll: true });
    addEventListener("pointerdown", outside, true); addEventListener("keydown", keys, true);
  });
  return btn;
}
function swapObject(e, o) {
  if (!o) return;
  checkpoint();
  const keep = { label: e.props.label || "" };
  if ("callouts" in e.props) keep.callouts = !!e.props.callouts;
  e.type = o.type;
  e.props = { ...clone(MODULES[o.type].props), ...keep };
  if (o.key) e.props[o.key] = o.v;
  delete e.__err;
  buildInspector(); changed();
}

function buildInspector() {
  const box = $("#inspector");
  const els = selEls();
  const e = selEl();
  geomRefs = null;
  const d = state.dialect, D = DIALECTS[d];
  if (els.length > 1) {
    $("#inspTitle").textContent = `${els.length} elements`;
    $("#inspId").textContent = "";
    box.replaceChildren(...[
      alignBar(true),
      D.swatches.length > 1 && els.some(usesColor) ? sect("Color", D.name + " palette", el("div", { class: "row" }, lblTip("Color", "The ink these elements draw in"), colorChips(els.filter(usesColor)))) : null,
      sect("Actions", null,
        el("div", { class: "actions" },
          el("button", { class: "btn", onclick: duplicateSelected, "data-tip": "Duplicate", "data-kbd": "Ctrl+D" }, icon("i-dup"), "Duplicate"),
          el("button", { class: "btn danger", onclick: removeSelected, "data-tip": "Delete", "data-kbd": "Del" }, icon("i-trash"), "Delete"))),
    ].filter(Boolean));
    return;
  }
  if (!e && state.selScreen != null) { buildScreenInspector(box, state.selScreen); return; }
  if (!e) {
    $("#inspTitle").textContent = DEVICES[d].name;
    $("#inspId").textContent = tpl().name;
    const adv = state.view === "advanced";
    box.replaceChildren(...[
      adv ? sect("Content", tpl().source ? "Live" : null, ...contentNodes()) : null,
      adv ? sect("Device", DEVICES[d].name, ...deviceControls())
        : sect("Edit", null, el("p", {}, `Click anything on the artboard to edit it: an element, or the empty glass of a ${unitName().toLowerCase()}. Double-click text to type. The device layout is in step 3 below.`)),
      !adv && deviceControls("more").length ? sect("Device", DEVICES[d].name, ...deviceControls("more")) : null,
      buildSection(),
      surfaceSection(),
      sect("Shortcuts", null, el("p", { class: "keys" }, SHORTCUTS)),
    ].filter(Boolean));
    updateFieldStatus();
    return;
  }
  const m = MODULES[e.type];
  const own = ownerOf(screensNow(), e) || screensNow()[0];
  $("#inspTitle").textContent = m.label;
  $("#inspId").textContent = `in ${own.name}`;
  const geom = {};
  const gField = (k) => {
    const off = k === "x" ? own.x : k === "y" ? own.y : 0;
    const inp = el("input", { class: "num", type: "number", value: Math.round(e[k] - off), step: 1, "aria-label": k.toUpperCase(),
      oninput: (ev) => { const v = parseFloat(ev.target.value); if (!isNaN(v)) { checkpointSoft(); e[k] = k === "w" || k === "h" ? Math.max(8, v) : v + off; markPlaced(e); dirty = true; positionSel(); save(); } },
      onchange: () => changed() });
    geom[k] = inp; inp.dataset.off = off;
    return el("div", { class: "field" }, el("span", { class: "unit" }, k.toUpperCase()), inp);
  };
  const bound = boundFields(e);
  const obj = objectPicker(e);
  const slot = e.props.slot;
  const slotField = slot && (tpl().fields.find((f) => f.slot === slot) || { key: slot, label: "Image", slot });
  box.replaceChildren(...[
    slotField || bound.length ? sect("Content", null,
      slotField ? el("div", { class: "drops one" }, dropZone(slotField)) : null,
      bound.length ? el("div", { class: "fields" }, bound.map(fieldInput)) : null) : null,
    m.fields.some((f) => !f.when || f.when(e.props)) ? sect(m.label, null,
      obj ? obj.row : null,
      m.fields.filter((f) => (!f.when || f.when(e.props)) && !(obj && f.key === obj.key)).map((f) => el("div", { class: "row" + (f.kind === "textarea" ? " top" : "") }, lblTip(f.label, f.tip || f.label),
        fieldControl(f, () => e.props[f.key], (v) => { checkpointSoft(); e.props[f.key] = v; dirty = true; if (!state.playing) prerollTo = state.t; save(); thumbsSoon(); },
          (v) => { e.props[f.key] = v; dirty = true; if (!state.playing) prerollTo = state.t; })))) : null,
    D.swatches.length > 1 && usesColor(e) ? sect("Color", D.name + " palette", el("div", { class: "row" }, lblTip("Ink", "The color this element draws in"), colorChips([e]))) : null,
    sect("Position", `in ${own.name}`,
      el("div", { class: "quad" }, gField("x"), gField("y"), gField("w"), gField("h")),
      el("div", { class: "row", style: "margin-top:8px" }, lblTip("Starts at", "When it comes on after power-on, in seconds. Used when Build order is As designed"),
        el("div", { class: "field" }, el("input", { class: "num", type: "number", value: e.at, step: 0.1, min: 0, "aria-label": "Build time in seconds",
          oninput: (ev) => { const v = parseFloat(ev.target.value); if (!isNaN(v)) { checkpointSoft(); e.at = Math.max(0, v); changed(); } } }), el("span", { class: "unit" }, "s")))),
    alignBar(false),
    sect("Actions", null,
      el("div", { class: "actions" },
        el("button", { class: "btn", onclick: duplicateSelected, "data-tip": "Duplicate", "data-kbd": "Ctrl+D" }, icon("i-dup"), "Duplicate"),
        el("button", { class: "btn", onclick: resetSelected, "data-tip": "Back to the template's original" }, icon("i-reset"), "Reset"),
        el("button", { class: "btn danger", onclick: removeSelected, "data-tip": "Delete", "data-kbd": "Del" }, icon("i-trash"), "Delete"))),
  ].filter(Boolean));
  geomRefs = geom;
  updateFieldStatus();
}

// the glass a Mission screen shows: the one picked for it, else its set's
function shownTone(i) {
  const dev = state.devices.mission, own = dev.screens[i] || {};
  return own.picked ? own.tone : (dev.setTones && dev.setTones[i]) || own.tone || screensNow()[i].tone;
}
// ---- a screen's (Mission) or pane's (Cathode) inspector
function buildScreenInspector(box, i) {
  const d = state.dialect, s = screensNow()[i], own = state.devices[d].screens[i] ||= {};
  const inside = state.elements.filter((q) => !q.off && !q.__preview && (ownerOf(screensNow(), q) || {}).i === i);
  $("#inspTitle").textContent = s.name;
  $("#inspId").textContent = d === "mission" ? GLASS_NAMES[shownTone(i)] || "" : "";
  box.replaceChildren(...[
    d === "mission" ? sect("Glass", null,
      glassSwatches(GLASS, () => shownTone(i), (v) => { checkpoint(); Object.assign(own, { tone: v, picked: true }); $("#inspId").textContent = GLASS_NAMES[v] || ""; changed(); }, (v) => { Object.assign(own, { tone: v, picked: true }); })) : null,
    d === "mission" ? sect("Surface", null, el("div", { class: "row" }, lblTip("Glow", "Glow on this screen only (1 = as the dialect)"),
      slider({ label: "Glow", min: 0, max: 2, step: 0.05, def: 1, get: () => own.glow ?? 1, set: (v) => { checkpointSoft(); own.glow = v; repaint(); save(); } }))) : null,
    sect(s.name, null,
      el("div", { class: "row" }, lblTip("Title", d === "mission" ? "A small caption in the screen's corner" : d === "siren" ? "A plate across the panel's top rule" : "Printed into the pane's top rule"),
        fieldControl({ key: "title", label: "Title" }, () => own.title || "", (v) => { checkpointSoft(); own.title = v; repaint(); save(); })),
      el("p", { class: "hint" }, inside.length ? `${inside.length} element${inside.length > 1 ? "s" : ""} in this ${unitName().toLowerCase()}, clipped to it.` : `Empty. Add elements from the gallery; they go into this ${unitName().toLowerCase()}.`)),
    sect("Device", DEVICES[d].name, el("p", { class: "hint" }, `${unitName()}s belong to the device. Change the layout to add or remove them.`), ...deviceControls()),
  ].filter(Boolean));
}

function buildLanes() {}

// -------------------------------------------------------------- top bar

function setMode(m) {
  document.documentElement.dataset.mode = m;
  document.querySelectorAll("#modeSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === m)));
  store.set("hud-studio-theme", m); // new key in round 24: light became the default, so an old saved "dark" no longer sticks
}
function phoneQuery() { return phoneQuery.mq || (phoneQuery.mq = matchMedia("(max-width: 759px), (max-height: 500px) and (pointer: coarse)")); }
function isPhone() { return phoneQuery().matches; }

function setView(v) {
  if (v === "advanced" && isPhone()) v = "simple"; // Advanced needs a desktop
  state.view = v;
  document.documentElement.dataset.view = v;
  document.querySelectorAll("#viewSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
  store.set("hud-studio-view", v);
  if (v === "advanced") { buildInspector(); buildLanes(); buildLibrary(); renderThumbs(); }
  else buildInspector();
  positionSel(); dirty = true;
  if (v === "simple") { buildContent(); renderThumbs(); } // they may be from another look: hidden ones aren't redrawn
  buildDeviceRow();
}
document.querySelectorAll("#modeSeg button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.m)));
document.querySelectorAll("#viewSeg button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.v)));

addEventListener("keydown", (e) => {
  if (state.ambient) { if (e.key === "Escape") exitAmbient(); return; }
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (typing) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
  if (e.code === "Space") { e.preventDefault(); togglePlay(); }
  if (mod && (e.key === "'" || e.code === "Quote")) { e.preventDefault(); setGrid(!state.gridOn); return; }
  if (e.key === "?" ) { startCoach(); return; }
  const has = state.sel.length > 0;
  if (mod && e.key.toLowerCase() === "a") { e.preventDefault(); selectMany(state.elements.map((q) => q.id)); return; }
  if ((e.key === "Delete" || e.key === "Backspace") && has) { e.preventDefault(); removeSelected(); }
  if (e.key === "Escape") { select(null); closeMenu(); }
  if (has && e.key.startsWith("Arrow")) {
    e.preventDefault();
    const st = e.shiftKey ? (state.gridOn ? gridSize() : 10) : 1;
    nudge(e.key === "ArrowLeft" ? -st : e.key === "ArrowRight" ? st : 0, e.key === "ArrowUp" ? -st : e.key === "ArrowDown" ? st : 0);
  }
  if (has && mod && e.key.toLowerCase() === "d") { e.preventDefault(); duplicateSelected(); }
  if (has && !mod && (e.key === "]" || e.key === "[")) { e.preventDefault(); reorder(e.key === "]" ? 1 : -1); }
  if (has && e.key === "Enter") { e.preventDefault(); editInline(selEl()); }
});

// ================================================= one editing model
// Simple and Advanced share one canvas model: click anything to select it,
// the inspector shows only that thing's controls, right-click gives the same
// key actions everywhere. Simple keeps the template deck below; Advanced adds
// the gallery and the timing lanes. Visual choices preview on hover and
// commit on click.

// Elements whose drawing ignores the ink color (they use the dialect's
// fixed colors); the Color control is hidden for them.
const NO_COLOR = new Set(["pane", "lamps", "knobs"]);
const usesColor = (e) => !NO_COLOR.has(e.type);
const GLASS = ["glass", "deep", "blue", "lilac", "rose", "periwinkle", "vermilion", "jade", "magenta", "cyan", "violet", "field"];
const GLASS_NAMES = { glass: "Teal glass", deep: "Dark glass", blue: "Blue glass", lilac: "Lilac glass", rose: "Rose glass", periwinkle: "Periwinkle glass", vermilion: "Vermilion glass", jade: "Jade glass", magenta: "Magenta glass", cyan: "Cyan glass", violet: "Violet glass", field: "Lit field", outline: "Outline only" };
const glassColor = (tone) => {
  const D = DIALECTS.mission, f = D.faces[tone] && readableFace(D.faces[tone], D.palette.signal, D.palette.dim);
  return f ? `radial-gradient(circle at 50% 35%, ${f[0]}, ${f[1]})` : tone === "outline" ? "transparent" : "#222";
};
const repaint = () => { dirty = true; if (!state.playing) prerollTo = state.t; };

// Hover preview: apply on enter, restore on leave unless the click committed.
function previewable(btn, apply, restore, commit) {
  let committed = false;
  btn.addEventListener("pointerenter", () => { committed = false; apply(); repaint(); });
  btn.addEventListener("pointerleave", () => { if (!committed) { restore(); repaint(); } });
  btn.addEventListener("click", () => { committed = true; restore(); commit(); repaint(); });
  return btn;
}

function colorChips(els) {
  const D = DIALECTS[state.dialect];
  const wrap = el("div", { class: "chips" });
  const orig = () => els.map((q) => q.color);
  let saved = orig();
  const P = paletteOf(state.dialect, state.devices[state.dialect]);
  const ink = (q) => P[q.color] || P.signal;
  const NAMES = { signal: "Bright", vector: "Vector", mark: "Mark", dim: "Dim", alert: "Alert" };
  for (const k of D.swatches) {
    const b = el("button", { class: "chip", "data-tip": NAMES[k] || k, "aria-label": NAMES[k] || k, "aria-pressed": String(els.every((q) => ink(q) === P[k])) }, el("i", { style: `background:${P[k]}` }));
    previewable(b, () => { saved = orig(); for (const q of els) q.color = k; }, () => els.forEach((q, i) => (q.color = saved[i])),
      () => { checkpoint(); for (const q of els) q.color = k; saved = orig(); wrap.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(c === b))); changed(); });
    wrap.append(b);
  }
  return wrap;
}

function glassSwatches(tones, get, set, preview) {
  const wrap = el("div", { class: "chips glass" });
  let saved = get();
  for (const tone of tones) {
    const b = el("button", { class: "chip" + (tone === "outline" ? " outline" : ""), "data-tip": GLASS_NAMES[tone] || tone, "aria-label": GLASS_NAMES[tone] || tone, "aria-pressed": String(get() === tone) }, el("i", { style: `background:${glassColor(tone)}` }));
    previewable(b, () => { saved = get(); (preview || set)(tone); }, () => (preview || set)(saved),
      () => { set(tone); saved = tone; wrap.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(c === b))); });
    wrap.append(b);
  }
  return wrap;
}

function choiceButtons(spec, get, set, preview) {
  // a segmented control only when every label fits its share; long labels
  // get a stacked list so nothing is cut off
  const n = spec.options.length, longest = Math.max(...spec.options.map((o) => String(o[1]).length));
  const cls = n <= 3 && longest * n <= 30 ? "seg fill" : longest > 16 ? "choices stack" : "choices";
  const wrap = el("div", { class: cls, role: "group", "aria-label": spec.label });
  let saved = get();
  for (const [v, l] of spec.options) {
    const b = el("button", { "aria-pressed": String(String(get()) === v) }, l);
    previewable(b, () => { saved = get(); (preview || set)(v); }, () => (preview || set)(saved),
      () => { set(v); saved = v; wrap.querySelectorAll("button").forEach((c) => c.setAttribute("aria-pressed", String(c === b))); });
    wrap.append(b);
  }
  return wrap;
}

// Sliders: thin track, a tick at the default, double-click resets, the value
// is editable, Shift-drag moves at a tenth of the speed.
function slider({ label, min, max, step, def, get, set, fmt = (v) => v.toFixed(2) }) {
  const span = max - min, st = step || span / 200;
  const pctOf = (v) => ((v - min) / span) * 100;
  const fill = el("i", { class: "fill" }), knob = el("i", { class: "knob" }), tick = el("i", { class: "tick", style: `left:${pctOf(def)}%` });
  const track = el("div", { class: "track", role: "slider", tabindex: "0", "aria-label": label, "aria-valuemin": min, "aria-valuemax": max }, el("b"), fill, tick, knob);
  const out = el("input", { class: "val num", value: fmt(+get()), "aria-label": label + " value", spellcheck: "false" });
  const show = (v) => { const p = pctOf(v); fill.style.width = p + "%"; knob.style.left = p + "%"; track.setAttribute("aria-valuenow", v); if (document.activeElement !== out) out.value = fmt(v); };
  const put = (v) => { v = Math.max(min, Math.min(max, Math.round(v / st) * st)); set(v); show(v); };
  show(+get());
  let drag = null;
  track.addEventListener("pointerdown", (ev) => {
    const r = track.getBoundingClientRect();
    drag = { x: ev.clientX, v: ev.shiftKey ? +get() : min + ((ev.clientX - r.left) / r.width) * span, w: r.width };
    if (!ev.shiftKey) put(drag.v);
    drag.v = +get();
    track.setPointerCapture(ev.pointerId); track.classList.add("on");
  });
  track.addEventListener("pointermove", (ev) => {
    if (!drag) return;
    const k = ev.shiftKey ? 0.1 : 1;
    drag.v += ((ev.clientX - drag.x) / drag.w) * span * k; drag.x = ev.clientX;
    put(drag.v);
  });
  const end = () => { drag = null; track.classList.remove("on"); };
  track.addEventListener("pointerup", end); track.addEventListener("pointercancel", end);
  track.addEventListener("dblclick", () => put(def));
  track.addEventListener("keydown", (ev) => {
    const k = ev.shiftKey ? st : span / 20;
    if (ev.key === "ArrowRight" || ev.key === "ArrowUp") { ev.preventDefault(); put(+get() + k); }
    if (ev.key === "ArrowLeft" || ev.key === "ArrowDown") { ev.preventDefault(); put(+get() - k); }
    if (ev.key === "Home") put(min); if (ev.key === "End") put(max);
  });
  out.addEventListener("change", () => { const v = parseFloat(out.value); if (!isNaN(v)) put(v); else show(+get()); });
  out.addEventListener("keydown", (ev) => { if (ev.key === "Enter") out.blur(); });
  return el("div", { class: "slider" }, track, out);
}

// ---- order, reset
function reorder(dir) {
  const els = selEls(); if (!els.length) return;
  checkpoint();
  const list = state.elements;
  const ids = new Set(els.map((e) => e.id));
  if (dir > 0) for (let i = list.length - 2; i >= 0; i--) { if (ids.has(list[i].id) && !ids.has(list[i + 1].id)) [list[i], list[i + 1]] = [list[i + 1], list[i]]; }
  else for (let i = 1; i < list.length; i++) { if (ids.has(list[i].id) && !ids.has(list[i - 1].id)) [list[i], list[i - 1]] = [list[i - 1], list[i]]; }
  changed(); buildInspector();
  toast(dir > 0 ? "Brought forward" : "Sent backward");
}
// the template as it opens, moved onto the current layout
function laidOut(T) {
  const d = state.dialect, p = fromTemplate(T, d), dv = state.devices[d];
  relayout(p, d, { layout: dv.layout, console: !!dv.console }, T);
  return p.elements;
}
function resetSelected() {
  const els = selEls(); if (!els.length) return;
  checkpoint();
  const T = tpl();
  for (const e of els) {
    const t0 = e.tplIndex != null ? T.elements[e.tplIndex] : null;
    // the same element, or a 3D object swapped for another (it swaps back)
    const o = t0 && (t0.type === e.type || (objectOf(t0, objectChoices()) && objectOf(e, objectChoices()))) ? t0 : null;
    if (o) {
      // its box as the template lays it out on this layout, not the
      // template's raw coordinates (those belong to no particular device)
      const f = laidOut(T).find((x) => x.tplIndex === e.tplIndex);
      const b = f && !f.off ? f : e;
      Object.assign(e, { type: o.type, x: b.x, y: b.y, w: b.w, h: b.h, at: o.at, color: o.color, props: clone(o.props) });
      if (e.lay) e.lay[state.dialect] = [e.x, e.y, e.w, e.h];
      if (e.placed) delete e.placed[state.dialect];
    }
    else e.props = clone(MODULES[e.type].props);
    delete e.__err;
  }
  positionSel(); buildInspector(); changed();
  toast("Reset. Ctrl+Z undoes it.");
}

// ---- inline text editing on the canvas (double-click or Enter)
function textKeyOf(e) {
  const p = e.props, k = ["text", "lines", "name", "value", "label"].find((q) => typeof p[q] === "string");
  if (!k) return null;
  // text that is only content fields, one per line, edits those fields
  const lines = p[k].trim().split("\n").map((l) => /^\{(\w+)\}$/.exec(l.trim()));
  if (lines.every((m) => m && state.fields[m[1]] != null)) return { fields: lines.map((m) => m[1]) };
  return { prop: k };
}
function editInline(e) {
  if (!e) return;
  // a photo element: double-click (or Enter) picks the picture
  if (e.props && e.props.slot && ["image", "scan", "map"].includes(e.type)) { pickImage(e.props.slot); return; }
  const key = textKeyOf(e);
  if (!key) { const f = $("#inspector input, #inspector textarea"); if (f) f.focus(); return; }
  const get = () => (key.fields ? key.fields.map((f) => state.fields[f]).join("\n") : e.props[key.prop]);
  const put = (v) => { if (key.fields) { const ls = v.split("\n"); key.fields.forEach((f, i) => (state.fields[f] = i < key.fields.length - 1 ? (ls[i] ?? "") : ls.slice(i).join(" "))); } else e.props[key.prop] = v; };
  const multi = key.fields ? key.fields.length > 1 || !!(tpl().fields.find((f) => f.key === key.fields[0]) || {}).long : key.prop === "lines" || String(get()).includes("\n");
  const box = el(multi ? "textarea" : "input", { class: "inline-edit", spellcheck: "false", "aria-label": "Edit text" });
  box.value = get();
  const before = get();
  Object.assign(box.style, pct(e));
  const done = (keep) => {
    if (!box.isConnected) return;
    if (keep && box.value !== before) {
      put(before); checkpoint();
      put(box.value); if (key.fields) buildContent();
      repaint(); save(); thumbsSoon(); buildInspector();
    }
    box.remove();
  };
  box.addEventListener("keydown", (ev) => {
    ev.stopPropagation();
    if (ev.key === "Escape") { put(before); repaint(); done(false); }
    if (ev.key === "Enter" && (!multi || ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); done(true); }
  });
  box.addEventListener("input", () => { put(box.value); repaint(); });
  box.addEventListener("blur", () => { const v = box.value; put(before); box.value = v; done(true); });
  $("#frameWrap").append(box);
  box.focus(); box.select();
}
overlay.addEventListener("dblclick", (ev) => {
  const [x, y] = toCanvas(ev);
  const hit = hitTest(x, y);
  if (hit) { select(hit.id); editInline(hit); }
});

// ---- images dropped straight onto the canvas
overlay.addEventListener("dragover", (ev) => { ev.preventDefault(); });
overlay.addEventListener("drop", (ev) => {
  ev.preventDefault();
  const file = ev.dataTransfer.files[0]; if (!file) return;
  const [x, y] = toCanvas(ev);
  const hit = hitTest(x, y);
  const slot = (hit && hit.props.slot) || (tpl().images || [])[0];
  if (!slot) { toast("This screen has no image. Add an Image from the gallery in Advanced."); return; }
  setImage(slot, file);
});

// ---- context menu: the same key actions on every element and screen
let menu = null;
function closeMenu() { if (menu) { menu.remove(); menu = null; } }
function menuItem(label, kbd, fn, opts = {}) {
  return el("button", { class: "mi" + (opts.danger ? " danger" : ""), role: "menuitem", disabled: opts.disabled, onclick: () => { closeMenu(); fn(); } },
    el("span", {}, label), kbd ? el("kbd", {}, kbd) : null);
}
function openMenu(ev, items) {
  closeMenu();
  menu = el("div", { class: "ctxmenu", role: "menu" }, items.filter(Boolean));
  document.body.append(menu);
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.min(ev.clientX, innerWidth - r.width - 8) + "px";
  menu.style.top = Math.min(ev.clientY, innerHeight - r.height - 8) + "px";
  const first = menu.querySelector(".mi:not(:disabled)"); if (first) first.focus();
}
addEventListener("pointerdown", (ev) => { if (menu && !menu.contains(ev.target)) closeMenu(); }, true);
addEventListener("keydown", (ev) => {
  if (!menu) return;
  const list = [...menu.querySelectorAll(".mi:not(:disabled), .chip")];
  const i = list.indexOf(document.activeElement);
  if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); closeMenu(); }
  if (ev.key === "ArrowDown") { ev.preventDefault(); list[(i + 1) % list.length].focus(); }
  if (ev.key === "ArrowUp") { ev.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
}, true);
overlay.addEventListener("contextmenu", (ev) => {
  ev.preventDefault();
  const [x, y] = toCanvas(ev);
  const hit = hitTest(x, y);
  if (hit && !state.sel.includes(hit.id)) select(hit.id);
  if (!hit) select(null);
  const els = selEls(), e = selEl();
  if (!els.length) {
    const si = state.selScreen;
    const sc = si != null ? screensNow()[si] : null;
    openMenu(ev, [
      el("div", { class: "mh" }, sc ? sc.name : DEVICES[state.dialect].name),
      sc && state.dialect === "mission" ? el("div", { class: "mlbl" }, "Glass") : null,
      sc && state.dialect === "mission" ? el("div", { class: "mrow" }, glassSwatches(GLASS, () => shownTone(si), (v) => { checkpoint(); Object.assign(state.devices.mission.screens[si], { tone: v, picked: true }); changed(); buildInspector(); closeMenu(); }, (v) => { Object.assign(state.devices.mission.screens[si], { tone: v, picked: true }); })) : null,
      menuItem(sc ? `Add an element to ${sc.name}` : "Add an element", null, () => { if (state.view !== "advanced") setView("advanced"); libTab("gallery"); }),
      state.dialect === "mission" ? menuItem(state.devices.mission.console ? "Console off" : "Console on", null, () => applyDevice({ console: !state.devices.mission.console }, state.devices.mission.console ? "Console off" : "Console on")) : null,
      menuItem("Select all", "Ctrl+A", () => selectMany(state.elements.filter((q) => !q.off).map((q) => q.id))),
    ]);
    return;
  }
  const scr = false;
  const D = DIALECTS[state.dialect];
  const swatchRow = scr
    ? el("div", { class: "mrow" }, glassSwatches(GLASS, () => e.props.tone, (v) => { checkpoint(); e.props.tone = v; changed(); buildInspector(); closeMenu(); }, (v) => { e.props.tone = v; }))
    : el("div", { class: "mrow" }, colorChips(els));
  openMenu(ev, [
    el("div", { class: "mh" }, els.length > 1 ? `${els.length} elements` : scr ? "Screen" : MODULES[e.type].label),
    menuItem(scr ? "Edit screen" : "Edit", scr ? null : "Enter", () => (scr ? buildInspector() : editInline(e)), { disabled: els.length > 1 }),
    el("div", { class: "mlbl" }, scr ? "Glass" : "Color"), swatchRow,
    menuItem("Duplicate", "Ctrl+D", duplicateSelected),
    menuItem("Bring forward", "]", () => reorder(1)),
    menuItem("Send backward", "[", () => reorder(-1)),
    menuItem("Reset", null, resetSelected),
    el("div", { class: "msep" }),
    menuItem("Delete", "Del", removeSelected, { danger: true }),
  ]);
});

// ---- gallery: every element with a live thumbnail, grouped by type
const galEls = {};
function galleryElement(type) {
  if (galEls[type]) return galEls[type];
  const m = MODULES[type];
  // at its own default size, so type and line weights read as they will
  return (galEls[type] = { id: "gal" + type, type, x: 24, y: 24, w: m.w, h: m.h, at: 0, color: m.color, props: clone(m.props) });
}
let galDialect = null, galQueue = [], galCv = null;
function drawGalleryThumbs(force) {
  const dv = state.devices[state.dialect] || {};
  const key = state.dialect + (dv.phosphor || "") + (dv.scheme || "");
  if (!force && galDialect === key) return;
  galDialect = key;
  galQueue = [...document.querySelectorAll("#library canvas")];
  const step = (deadline) => {
    while (galQueue.length && (!deadline || deadline.timeRemaining() > 4)) {
      const c = galQueue.shift(), e = galleryElement(c.dataset.type);
      // render at full size on one shared canvas, then fit the element's box into the tile
      galCv ||= Object.assign(document.createElement("canvas"), { width: W, height: H });
      const gg = galCv.getContext("2d");
      try { renderScene(gg, { elements: [e] }, 5, { dialect: state.dialect, device: { layout: "overlay", phosphor: dv.phosphor, scheme: dv.scheme }, noPower: true, fields: state.fields, data: dataFor(), images: state.images, duration: 12, title: "" }); } catch {}
      const bw = e.w + 48, bh = e.h + 48, k = Math.min(c.width / bw, c.height / bh);
      const tg = c.getContext("2d");
      tg.fillStyle = paletteOf(state.dialect, dv).bg; tg.fillRect(0, 0, c.width, c.height);
      tg.drawImage(galCv, 0, 0, bw, bh, (c.width - bw * k) / 2, (c.height - bh * k) / 2, bw * k, bh * k);
    }
    if (galQueue.length) (window.requestIdleCallback || setTimeout)(step);
  };
  (window.requestIdleCallback || setTimeout)(step);
}
function buildLibrary() {
  const groups = {};
  const hide = (DIALECTS[state.dialect].layout || {}).hide || [];
  for (const type of LIBRARY_ORDER) { const m = MODULES[type]; if (m && !hide.includes(type)) (groups[m.group] ||= []).push(m); }
  // New layout: the active device's own layouts, empty
  const dv = DEVICES[state.dialect], mis = state.dialect === "mission";
  const blank = el("div", { class: "group newlayout" },
    el("div", { class: "group-head legend" }, "New layout"),
    el("p", { class: "hint" }, `Start blank on the ${dv.name}. Replaces the current screen (Ctrl+Z undoes it).`),
    el("div", { class: "layouts" }, dv.order.flatMap((id) => [false].map((con) => el("button", { class: "lay", "data-tip": `${dv.layouts[id].name}${con ? " in the console" : ""}, empty`, onclick: () => newLayout(id, con) },
      layoutPic(state.dialect, id, con), el("span", {}, dv.layouts[id].name + (con ? " +C" : "")))))));
  $("#library").replaceChildren(blank, ...Object.entries(groups).map(([g, mods]) => el("div", { class: "group" },
    el("div", { class: "group-head legend" }, g),
    el("div", { class: "tiles" }, mods.map((m) => {
      const b = el("button", { class: "tile", "data-tip": `Add ${m.label.toLowerCase()} (hover to preview)` }, el("canvas", { width: 160, height: 90, "data-type": m.type }), el("span", {}, m.label));
      let ghost = null;
      b.addEventListener("pointerenter", () => {
        const g = galleryElement(m.type);
        const si = state.selScreen ?? (selEl() ? (ownerOf(screensNow(), selEl()) || {}).i : 0) ?? 0;
        state.elements = state.elements.filter((q) => !q.__preview);
        ghost = { ...clone(g), id: "preview", __preview: true, ...placeNew(state, state.dialect, m.w, m.h, si || 0), at: -2 };
        state.elements.push(ghost); repaint();
      });
      const drop = () => { if (ghost) { state.elements = state.elements.filter((q) => q !== ghost); ghost = null; repaint(); } };
      b.addEventListener("pointerleave", drop);
      b.addEventListener("click", () => { drop(); addElement(m.type); });
      return b;
    })))));
  galDialect = null;
  drawGalleryThumbs();
}

// ---- left panel tabs (Advanced): templates, gallery, layers
function libTab(tab) {
  state.libTab = tab;
  document.querySelectorAll("#libTabs button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
  $("#library").hidden = tab !== "gallery"; $("#libTemplates").hidden = tab !== "templates"; $("#layers").hidden = tab !== "layers";
  if (tab === "templates") renderThumbs();
  if (tab === "layers") buildLayers();
  store.set("hud-studio-libtab", tab);
}
document.querySelectorAll("#libTabs button").forEach((b) => b.addEventListener("click", () => libTab(b.dataset.tab)));
// ---- layers: everything on the device, grouped by screen or pane, top
// layer first. Click selects (Shift adds), drag reorders, the eye hides,
// the lock stops it being picked or moved on the artboard.
function layerName(e) {
  const p = e.props, t = ["text", "label", "name", "header", "lines"].map((k) => p[k]).find((v) => typeof v === "string" && v.trim());
  return t ? String(t).split("\n")[0].replace(/\{(\w+)\}/g, (_, k) => state.fields[k] || k).slice(0, 28) : "";
}
let layerDrag = null;
function buildLayers() {
  const box = $("#layers"); if (!box || box.hidden) return;
  const scr = screensNow();
  const groups = scr.map((s) => ({ s, items: [] }));
  const offDevice = [];
  for (const e of [...state.elements].reverse()) {
    if (e.__preview) continue;
    if (e.off) { offDevice.push(e); continue; }
    const o = ownerOf(scr, e); if (o) groups[o.i].items.push(e);
  }
  const row = (e) => {
    const r = el("div", { class: "layer" + (state.sel.includes(e.id) ? " sel" : "") + (e.hidden ? " is-hidden" : "") + (e.locked ? " is-locked" : ""), draggable: "true", "data-id": e.id,
      onclick: (ev) => { if (ev.target.closest("button")) return; select(e.id, ev.shiftKey || ev.ctrlKey || ev.metaKey); buildLayers(); } },
      el("span", { class: "ln" }, el("b", {}, MODULES[e.type].label), el("span", {}, layerName(e))),
      el("button", { class: "tbtn" + (e.hidden ? " on" : ""), "aria-label": e.hidden ? "Show" : "Hide", "aria-pressed": String(!!e.hidden), "data-tip": e.hidden ? "Show it again" : "Hide it (not drawn or exported)",
        onclick: () => { checkpoint(); e.hidden = !e.hidden; if (e.hidden) state.sel = state.sel.filter((id) => id !== e.id); positionSel(); changed(); buildLayers(); } }, icon("i-eye")),
      el("button", { class: "tbtn" + (e.locked ? " on" : ""), "aria-label": e.locked ? "Unlock" : "Lock", "aria-pressed": String(!!e.locked), "data-tip": e.locked ? "Unlock" : "Lock: can't be picked or moved on the artboard",
        onclick: () => { checkpoint(); e.locked = !e.locked; changed(); buildLayers(); } }, icon("i-lock")));
    r.addEventListener("dragstart", (ev) => { layerDrag = e.id; ev.dataTransfer.effectAllowed = "move"; r.classList.add("dragging"); });
    r.addEventListener("dragend", () => { layerDrag = null; r.classList.remove("dragging"); box.querySelectorAll(".drop-above,.drop-below").forEach((n) => n.classList.remove("drop-above", "drop-below")); });
    r.addEventListener("dragover", (ev) => {
      if (!layerDrag || layerDrag === e.id) return;
      ev.preventDefault();
      const above = ev.offsetY < r.offsetHeight / 2;
      r.classList.toggle("drop-above", above); r.classList.toggle("drop-below", !above);
    });
    r.addEventListener("dragleave", () => r.classList.remove("drop-above", "drop-below"));
    r.addEventListener("drop", (ev) => {
      ev.preventDefault();
      const above = ev.offsetY < r.offsetHeight / 2;
      const moving = state.elements.find((q) => q.id === layerDrag); if (!moving || moving === e) return;
      checkpoint();
      state.elements = state.elements.filter((q) => q !== moving);
      // the list runs top layer first, so "above" means later in the array
      const at = state.elements.indexOf(e) + (above ? 1 : 0);
      state.elements.splice(at, 0, moving);
      changed(); buildLayers();
    });
    return r;
  };
  box.replaceChildren(...[
    ...groups.map(({ s, items }) => el("div", { class: "lgroup" },
      el("button", { class: "lhead" + (state.selScreen === s.i ? " sel" : ""), onclick: () => { selectScreen(s.i); buildLayers(); }, "data-tip": `Select ${s.name}` },
        el("span", { class: "legend" }, s.name), el("span", { class: "num" }, String(items.length))),
      items.length ? items.map(row) : el("p", { class: "hint lempty" }, `Empty. Select it, then add from the gallery.`))),
    offDevice.length ? el("div", { class: "lgroup" },
      el("div", { class: "lhead off" }, el("span", { class: "legend" }, `Not on the ${DEVICES[state.dialect].name}`), el("span", { class: "num" }, String(offDevice.length))),
      offDevice.map((e) => el("div", { class: "layer is-off" },
        el("span", { class: "ln" }, el("b", {}, MODULES[e.type].label), el("span", {}, layerName(e))),
        el("button", { class: "btn sm plain", "data-tip": `Put it on this device, in ${scr[0].name}`, onclick: () => {
          checkpoint(); const b = placeNew(state, state.dialect, e.w, e.h, 0); Object.assign(e, b, { off: false }); e.lay[state.dialect] = [b.x, b.y, b.w, b.h]; select(e.id); changed(); buildLayers();
        } }, "Add")))) : null,
  ].filter(Boolean));
}

// ---- blank layouts: the active device's layouts, empty
function newLayout(layout, con) {
  checkpoint();
  const d = state.dialect;
  if (!DEVICES[d].layouts[layout]) layout = DEVICES[d].order[0];
  state.templateId = "blank";
  state.fields = { title: "My console" };
  state.elements = [];
  state.devices = blankDevices(d, layout, con);
  state.transparent = false;
  state.t = 0; state.playing = true; state.sel = []; state.selScreen = null;
  startData(); buildAll(); save();
  toast(`${DEVICES[d].layouts[layout].name}${con ? " in the console" : ""}. Add elements from the gallery.`);
}
function updateEmpty() {
  const empty = !state.elements.some((e) => !e.off && !e.__preview);
  $("#emptyHint").hidden = !empty || !!state.ambient;
  if (empty) $("#emptyText").textContent = state.view === "advanced" ? `Add elements from the gallery. They go into the selected ${DEVICES[state.dialect].unit.toLowerCase()}.` : "Pick a template below, or switch to Advanced to build from the gallery.";
}

// ---- the tour: three coach marks. Only on request (Welcome, Help, ?)
const COACH = [
  [".step:has(#templates)", "Pick a screen", "Each template is a finished screen. Hover the dialect cards to try another look.", "top"],
  ["#frameWrap", "Click anything to edit it", "Click text, a screen or a gauge: its controls appear beside it. Double-click text to type, right-click for more.", "left"],
  ["#exportVideo", "Export, or go Ambient", "Export a video or PNG, or play it fullscreen with Ambient, as a wallpaper or stream source.", "top"],
];
let coachAt = -1;
function startCoach() {
  if (isPhone()) return; // the tour points at the desktop layout
  if (state.view !== "simple") setView("simple");
  coachAt = 0; showCoach();
}
function endCoach() { coachAt = -1; const c = $(".coach"); if (c) c.remove(); }
function showCoach() {
  const old = $(".coach"); if (old) old.remove();
  if (coachAt < 0 || coachAt >= COACH.length) { endCoach(); return; }
  const [sel, title, body] = COACH[coachAt];
  const target = $(sel); if (!target) { endCoach(); return; }
  const r = target.getBoundingClientRect();
  const last = coachAt === COACH.length - 1;
  const card = el("div", { class: "coach", role: "dialog", "aria-label": title },
    el("div", { class: "coach-ring" }),
    el("div", { class: "coach-card" },
      el("div", { class: "coach-step num" }, `${coachAt + 1} of ${COACH.length}`),
      el("h3", {}, title), el("p", {}, body),
      el("div", { class: "coach-act" },
        el("button", { class: "btn", onclick: endCoach, "data-tip": "Skip the tour. Press ? to see it again", "data-kbd": "Esc" }, "Skip"),
        el("button", { class: "btn primary", onclick: () => { coachAt++; showCoach(); } }, last ? "Done" : "Next"))));
  document.body.append(card);
  const ring = card.querySelector(".coach-ring"), cc = card.querySelector(".coach-card");
  // the ring sits 6 px outside its target, and never past the window edge
  const x0 = Math.max(4, r.left - 6), y0 = Math.max(4, r.top - 6), x1 = Math.min(innerWidth - 4, r.right + 6), y1 = Math.min(innerHeight - 4, r.bottom + 6);
  Object.assign(ring.style, { left: x0 + "px", top: y0 + "px", width: x1 - x0 + "px", height: y1 - y0 + "px" });
  const cw = 300, ch = cc.getBoundingClientRect().height;
  let x = r.left + r.width / 2 - cw / 2, y = r.top - ch - 18;
  if (y < 12) y = r.bottom + 18;
  if (sel === "#frameWrap") { x = r.left + 24; y = r.top + 24; }
  cc.style.left = Math.max(12, Math.min(innerWidth - cw - 12, x)) + "px";
  cc.style.top = Math.max(12, Math.min(innerHeight - ch - 12, y)) + "px";
  cc.querySelector(".btn.primary").focus();
}
addEventListener("keydown", (ev) => { if (coachAt >= 0 && ev.key === "Escape") endCoach(); }, true);
addEventListener("resize", () => { if (coachAt >= 0) showCoach(); });

// ---- tooltips: one short line saying what the control does, and the
// keyboard shortcut on a muted second line where there is one. Sliders and
// fields are explained by their label word, not by the control itself.
const tip = el("div", { class: "tip", role: "tooltip", hidden: true });
document.body.append(tip);
let tipTimer = 0, tipFor = null;
const KBD = { playBtn: "Space", replayBtn: null };
function tipText(n) {
  if (n.title) { n.dataset.tip = n.title; n.removeAttribute("title"); }
  return n.dataset.tip || (n.matches("button, a.btn") ? n.getAttribute("aria-label") : "") || "";
}
document.addEventListener("pointerover", (ev) => {
  const n = ev.target.closest("[data-tip], [title], button, a.btn");
  if (n === tipFor) return;
  tipFor = n; clearTimeout(tipTimer); tip.hidden = true;
  if (!n || n.closest(".ctxmenu") || state.ambient || coachAt >= 0 || n.matches("[role=slider], input, textarea")) return;
  let text = tipText(n); if (!text) return;
  // an old-style "(Ctrl+Z)" at the end moves to the second line
  const m = /\s*\(([^)]*(Ctrl|Shift|Space|Del|Esc|Enter)[^)]*)\)\s*$/.exec(text);
  if (m) text = text.slice(0, m.index);
  const k = n.dataset.kbd || KBD[n.id] || (m ? m[1] : null);
  tipTimer = setTimeout(() => {
    tip.replaceChildren(...[el("span", { class: "t1" }, text), k ? el("span", { class: "t2" }, k) : null].filter(Boolean));
    tip.hidden = false;
    const r = n.getBoundingClientRect(), tr = tip.getBoundingClientRect();
    let y = r.bottom + 8; if (y + tr.height > innerHeight - 8) y = r.top - tr.height - 8;
    tip.style.left = Math.max(8, Math.min(innerWidth - tr.width - 8, r.left + r.width / 2 - tr.width / 2)) + "px";
    tip.style.top = y + "px";
  }, 450);
});
document.addEventListener("pointerdown", () => { clearTimeout(tipTimer); tip.hidden = true; }, true);

// a photo's on-device analysis finished: draw it (also while paused)
addEventListener("hud-vision", () => { repaint(); thumbsFresh(); });
addEventListener("hud-data", () => { repaint(); thumbsSoon(); });
setInterval(updateEmpty, 500);

// -------------------------------------------------------------- startup

function buildAll() {
  buildTemplates(); buildContent(); buildDialects(); buildBeats(); if (state.view === "advanced") buildLibrary();
  updateMonitorLabels(); updatePlay(); positionSel(); buildInspector(); buildLanes(); syncAlpha(); buildDeviceRow(); updateHistory();
  buildGridSizes(); drawGrid(); buildLayers();
  dirty = true; renderThumbs();
}

// A project saved before a dialect existed gets that dialect's device and
// the template's own boxes for it (matched by template index), so a newer
// dialect opens as designed, not squeezed from another device.
function addMissingDialects() {
  if (!DIALECTS[state.dialect]) state.dialect = "mission";
  // missing, or on a layout its device no longer has (Siren's first layouts)
  const miss = DIALECT_IDS.filter((d) => !state.devices[d] || !DEVICES[d].layouts[state.devices[d].layout]);
  if (!miss.length) return;
  const T = tpl(), fresh = T && T.id !== "blank" ? fromTemplate(T, state.dialect) : null;
  const byIdx = new Map(fresh ? fresh.elements.filter((e) => e.tplIndex != null && !e.spare).map((e) => [e.tplIndex, e]) : []);
  for (const d of miss) {
    state.devices[d] = fresh ? fresh.devices[d] : blankDevices(d, DEVICES[d].order[0])[d];
    // the old device's spare displays go; the active device gets the new ones
    state.elements = state.elements.filter((e) => e.spare !== d);
    if (fresh && d === state.dialect) state.elements.push(...fresh.elements.filter((e) => e.spare === d));
    for (const e of state.elements) {
      if (e.spare) continue;
      const f = e.tplIndex != null ? byIdx.get(e.tplIndex) : null;
      if (f && f.lay) { (e.lay ||= {})[d] = f.lay[d]; if (f.sets && f.sets[d] != null) (e.sets ||= {})[d] = f.sets[d]; else if (e.sets) delete e.sets[d]; }
      else if (e.lay && e.lay[d]) delete e.lay[d]; // placed by hand: placed afresh
    }
  }
}

const saved = store.get(KEY);
setMode(store.get("hud-studio-theme") || "light");
const params = new URLSearchParams(location.search);
if (saved && saved.templateId && !params.has("template")) {
  Object.assign(state, { transparent: !!saved.transparent, templateId: saved.templateId, dialect: saved.dialect || "mission", fields: saved.fields || {}, elements: saved.elements || [], devices: saved.devices || templateDevices(tpl()), build: saved.build || { speed: "normal", order: "design" }, clip: saved.clip || "once", surface: saved.surface || {} });
  addMissingDialects();
  // saved before the wall had its own title
  if (state.devices.siren && state.devices.siren.head == null) Object.assign(state.devices.siren, { head: sirenHead(state.templateId), sub: "Operations wall 01 · primary" });
  // saved before weather had units: its text named metric units outright
  for (const e of state.elements) for (const [k, v] of Object.entries(e.props || {})) {
    if (typeof v !== "string") continue;
    const nv = v.replace(/\{w(\d)\.wind\} KM\/H/g, "{w$1.wind} {w$1.windu}").replace(/^°C$/, e.type === "readout" && /\{w\d\.temp\}/.test(e.props.value) ? "{w0.tu}" : "°C");
    if (nv !== v) e.props[k] = nv;
  }
  enter(state, state.dialect);
  startData();
  buildAll();
} else {
  if (params.get("dialect") && DIALECTS[params.get("dialect")]) state.dialect = params.get("dialect");
  loadTemplate(params.get("template") || "console");
}
setView(params.get("view") || store.get("hud-studio-view") || "simple");

// ---- Phones: Simple view only, laid out as an app. The screen stays on top;
// the three steps become tabs under it (CSS: html.phone in studio.css).
{
  const deck = $(".deck"), steps = [...deck.querySelectorAll(":scope > .step")];
  const tabs = el("div", { class: "ph-tabs", role: "tablist", "aria-label": "Steps" });
  const show = (i) => {
    deck.dataset.step = i;
    steps.forEach((s, k) => s.classList.toggle("ph-on", k === i));
    tabs.querySelectorAll("button").forEach((b, k) => b.setAttribute("aria-selected", String(k === i)));
    deck.scrollTop = 0;
  };
  ["Screen", "Words", "Look"].forEach((n, i) => { const b = el("button", { role: "tab", type: "button" }, n); b.addEventListener("click", () => show(i)); tabs.append(b); });
  deck.prepend(tabs);
  deck.append(el("p", { class: "ph-desk" }, "Open on desktop for the full editor: the gallery, layers and every setting."));
  show(0);
  const sync = () => {
    document.documentElement.classList.toggle("phone", isPhone());
    $("#ambientBtn").textContent = isPhone() ? "Full screen" : "Ambient";
    if (isPhone() && state.view !== "simple") setView("simple");
    dirty = true;
  };
  phoneQuery().addEventListener("change", sync); sync();
}
libTab(store.get("hud-studio-libtab") || "gallery");
setGrid(!!store.get("hud-studio-grid")); setSnap(store.get("hud-studio-snap") ?? true);
// the interface is on screen first, then WebGL starts, then the first frame
const breathe = () => new Promise((r) => setTimeout(r)); // lets the browser paint and answer clicks
requestAnimationFrame(async () => {
  const html = document.documentElement.classList; // the panels are filled: fade them in
  html.replace("loading", "arriving"); setTimeout(() => html.remove("arriving"), 320);
  await breathe(); post.start();
  // the samples take a moment to work out (satellite passes), so one at a time
  for (const n in SOURCES) if (!state.data[n]) { await breathe(); sampleSource(n); }
  last = performance.now(); requestAnimationFrame(frame);
});
{
  const open = () => { thumbsOpen = true; thumbsNext(); };
  const slow = setTimeout(open, 1500); // slow fonts: draw now, and again when they land
  const css = $("#fontCss"); // the font list itself loads without blocking the page
  const listed = css.media === "all" ? Promise.resolve() : new Promise((r) => { css.addEventListener("load", r); css.addEventListener("error", r); });
  listed.then(() => Promise.all(FONT_LOADS.map((f) => document.fonts.load(f)))).catch(() => {}).then(() => { clearTimeout(slow); dirty = true; if (thumbsOpen) thumbsFresh(); open(); });
}

// For automated checks and the scripted demo mode
// Inspect at source resolution: __hud.inspect(3, 0.5, 0.5); __hud.inspect(0) resets
function inspect(z, ox = 0.5, oy = 0.5) {
  if (!z) { post.setFixedSize(null); screen.style.transform = ""; dirty = true; return; }
  post.setFixedSize(W, H);
  screen.style.transformOrigin = `${ox * 100}% ${oy * 100}%`;
  screen.style.transform = `scale(${z})`;
  dirty = true;
}
window.__hud = { newLayout, startCoach, reorder, resetSelected, editInline, enterAmbient, exitAmbient, shareUrl: () => ambientUrl(project(), tpl()), inspect, state, seek, setDialect, loadTemplate, setView, get ready() { return post.ready; }, select, selectMany, undo, redo, align, distribute, drawFrame };

// ---- Simple view: drag the handle above the play bar to make the bottom
// panel (play bar and deck) taller or shorter. Remembered per browser.
{
  const studio = document.querySelector(".studio"), bar = document.querySelector(".playbar");
  const h = el("div", { class: "deck-grip simple-only", role: "separator", "aria-orientation": "horizontal", "aria-label": "Resize the bottom panel", tabindex: "0", "data-tip": "Drag to resize the panel", "data-kbd": "Double-click resets" });
  bar.append(h);
  const clamp = (v) => Math.max(200, Math.min(innerHeight - 52 - 60 - 380, v));
  const setH = (v) => { studio.style.setProperty("--deck-h", v == null ? "" : Math.round(clamp(v)) + "px"); };
  const saved = store.get("hud-studio-deck-h"); if (saved) setH(saved);
  const cur = () => parseFloat(getComputedStyle(studio).getPropertyValue("--deck-h")) || 330;
  h.addEventListener("pointerdown", (ev) => {
    ev.preventDefault(); h.setPointerCapture(ev.pointerId);
    const y0 = ev.clientY, d0 = cur(); h.classList.add("on");
    const move = (e) => setH(d0 + (y0 - e.clientY));
    const up = () => { h.classList.remove("on"); h.removeEventListener("pointermove", move); store.set("hud-studio-deck-h", cur()); dispatchEvent(new Event("resize")); };
    h.addEventListener("pointermove", move); h.addEventListener("pointerup", up, { once: true });
  });
  h.addEventListener("dblclick", () => { setH(null); store.set("hud-studio-deck-h", null); });
  h.addEventListener("keydown", (e) => { const s = e.key === "ArrowUp" ? 24 : e.key === "ArrowDown" ? -24 : 0; if (s) { e.preventDefault(); setH(cur() + s); store.set("hud-studio-deck-h", cur()); } });
}

// ---- Ambient: an exit button that shows while the mouse moves and fades
// with the cursor after 3 s of stillness.
{
  const b = el("button", { class: "amb-exit", "aria-label": "Back to the studio", "data-kbd": "Esc" }, "Back to the studio");
  b.addEventListener("click", () => exitAmbient());
  document.body.append(b);
}

initHelp({ button: $("#helpOpen"), template: tpl, dialect: () => state.dialect, tour: startCoach });

// ---- Welcome: boot.js shows it on a first visit, before this file is even
// loaded; the logo opens it after that. Behind a first visit's card the
// studio holds one finished frame, and powers on when they start.
export function hold() {
  const b = tpl().beats;
  state.playing = false; seek(b[b.length - 1][1] + 1.2); updatePlay();
}
export function begin(tour) {
  store.set("hud-studio-welcomed", true);
  replayBuild();
  if (tour) startCoach();
}
$("#brandBtn").addEventListener("click", () => openWelcome({ tour: startCoach }));
