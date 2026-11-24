// HUD Studio: the studio controller. One project, one clock, two views.

import { createPost, SURFACE_DEFAULTS } from "./post.js";
import { DIALECTS, DIALECT_ORDER, FONT_LOADS } from "./dialects.js";
import { MODULES, LIBRARY_ORDER } from "./modules.js";
import "./modules3d.js";
import { TEMPLATES, TEMPLATE_GROUPS, templateById } from "./templates.js";
import { renderScene, layoutOf, shownIn, W, H } from "./scene.js";
import { startLive, SOURCES } from "./live.js";
import "./modulesLive.js";
import "./modulesSpace.js";
import { clamp, nextId } from "./util.js";
import { ambientUrl } from "./share.js";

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
const KEY = "hud-studio-project-v2";

// ------------------------------------------------------------------ state

const state = {
  templateId: "console", dialect: "mission", fields: {}, elements: [], images: {},
  data: { weather: null }, surface: {}, t: 0, playing: true, loop: true,
  view: "simple", sel: [], snap: true, previewDialect: null, recording: null,
  epoch: Date.now(), weatherState: "idle", transparent: false, frame: "none",
  rootFx: {}, rootTone: "deep", frameBox: null, previewFrame: null,
};
const frameNow = () => state.previewFrame || state.frame;
const frameBoxNow = () => state.frameBox || tpl().frameBox;
const tpl = () => templateById(state.templateId);
const activeDialect = () => state.previewDialect || state.dialect;
const surfaceFor = (d) => ({ ...SURFACE_DEFAULTS, ...DIALECTS[d].surface, ...(state.surface[d] || {}) });

function instantiate(T) {
  // tplIndex: where it came from, so Reset can bring back the original
  return T.elements.map((e, i) => ({ ...clone(e), id: nextId(e.type.slice(0, 3)), tplIndex: i }));
}

function loadTemplate(id, { keep = false } = {}) {
  const T = templateById(id);
  state.templateId = T.id;
  if (!keep) {
    state.fields = Object.fromEntries(T.fields.filter((f) => f.kind !== "image").map((f) => [f.key, f.value]));
    state.elements = instantiate(T);
    state.transparent = !!T.alpha;
    state.frame = T.frame || "none";
    state.rootFx = {}; state.rootTone = "deep"; state.frameBox = null;
  }
  state.loop = T.loop;
  state.t = 0; state.playing = true; state.sel = []; state.epoch = Date.now();
  startData();
  buildAll();
  save();
}

let saveTimer = 0;
function save() {
  $("#saveState").textContent = "Saving";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    store.set(KEY, { templateId: state.templateId, dialect: state.dialect, fields: state.fields, elements: state.elements.filter((e) => !e.__preview).map(({ __err, ...e }) => e), loop: state.loop, surface: state.surface, transparent: state.transparent, frame: state.frame, rootFx: state.rootFx, rootTone: state.rootTone, frameBox: state.frameBox });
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
const post = createPost(screen, { srcW: W, srcH: H, onReady: () => { dirty = true; if (!state.playing) prerollTo = state.t; } });

function sceneOpts(dialect, t, forExport) {
  const T = tpl();
  return {
    dialect, fields: state.fields, data: state.data, images: state.images,
    wall: T.live && !forExport ? (Date.now() - state.epoch) / 1000 : null,
    outro: T.outro && (state.loop || !!state.ambient), duration: T.duration, title: T.name,
    transparent: state.transparent, frame: frameNow(), frameBox: frameBoxNow(),
    rootFx: state.rootFx, rootTone: state.rootTone,
  };
}

function drawFrame(t, forExport = false) {
  const d = activeDialect();
  const surface = surfaceFor(d);
  const project = { elements: state.elements };
  if (prerollTo != null && post.ready && surface.persistence > 0) {
    for (let tp = Math.max(0, prerollTo - 0.5); tp < prerollTo; tp += 1 / 60) {
      const r = renderScene(srcG, project, tp, sceneOpts(d, tp, forExport));
      post.render(src, surface, tp, { alpha: state.transparent, mask: r && r.screens });
    }
    prerollTo = null;
  }
  const r = renderScene(srcG, project, t, sceneOpts(d, t, forExport));
  post.render(src, surface, t, { alpha: state.transparent, mask: r && r.screens });
}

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
    if (state.t >= T.duration) {
      if (state.loop || (state.ambient && !T.live)) state.t %= T.duration;
      else if (!T.live) { state.t = T.duration - 0.001; state.playing = false; updatePlay(); }
    }
    dirty = true;
  }
  if (T.live && now - lastLive > 200) { lastLive = now; dirty = true; }
  if (!dirty) return;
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
  const elements = isCurrent ? state.elements : (T.__els || (T.__els = instantiate(T)));
  const tt = T.beats[T.beats.length - 1][1] + 1.2;
  renderScene(g, { elements }, tt, { dialect, fields, data: isCurrent ? state.data : sampleDataFor(T), images: isCurrent ? state.images : {}, wall: null, outro: false, duration: T.duration, title: T.name, frame: isCurrent ? state.frame : T.frame || "none", frameBox: T.frameBox, scale: canvas.width / W });
}
let thumbTimer = 0;
function thumbsSoon() { clearTimeout(thumbTimer); thumbTimer = setTimeout(() => renderThumbs(true), 250); }
let thumbsDialect = null;
function renderThumbs(currentOnly) {
  if (thumbsDialect !== state.dialect) { currentOnly = false; thumbsDialect = state.dialect; }
  document.querySelectorAll("#templates canvas").forEach((c) => { if (!currentOnly || c.dataset.t === state.templateId) thumb(c, c.dataset.t, state.dialect); });
  document.querySelectorAll("#dialects canvas").forEach((c) => thumb(c, state.templateId, c.dataset.d));
}

// ------------------------------------------------------------ simple view

function buildTemplates() {
  const box = $("#templates");
  box.replaceChildren(...TEMPLATE_GROUPS.map(([gid, gname]) => el("div", { class: "tgroup" },
    el("div", { class: "tgroup-head" }, gname),
    el("div", { class: "tgroup-list" }, TEMPLATES.filter((T) => T.group === gid).map((T) => el("button", {
      class: "recipe", "aria-pressed": String(T.id === state.templateId), title: T.blurb,
      onclick: () => { if (T.id !== state.templateId) { checkpoint(); loadTemplate(T.id); } },
    }, el("canvas", { width: 144, height: 81, "data-t": T.id }),
      el("span", { class: "rt" }, el("span", { class: "rn" }, T.name), el("span", { class: "ru" }, T.use))))))));
  const cur = box.querySelector('[aria-pressed="true"]');
  if (cur) cur.scrollIntoView({ block: "nearest" });
}

function buildContent() {
  const T = tpl();
  const box = $("#content");
  const imgFields = T.fields.filter((f) => f.kind === "image");
  const txtFields = T.fields.filter((f) => f.kind !== "image");
  box.classList.toggle("no-image", !imgFields.length);
  $("#contentHint").textContent = T.source || T.blurb;
  const kids = [];
  if (imgFields.length) kids.push(el("div", { style: "display:grid;gap:8px;align-content:start" }, imgFields.map(dropZone)));
  kids.push(el("div", { class: "fields" }, txtFields.map((f) => {
    const input = el(f.long ? "textarea" : "input", { value: state.fields[f.key] ?? "", "aria-label": f.label, spellcheck: "false", rows: f.long ? 3 : null,
      oninput: (e) => { checkpointSoft(); state.fields[f.key] = e.target.value; dirty = true; thumbsSoon(); save();
        if (f.data) dataFieldChanged();
        if (f.key === "minutes") state.epoch = Date.now(); } });
    if (f.long) input.value = state.fields[f.key] ?? "";
    return el("div", { class: "fld" + ((f.value || "").length > 22 ? " wide" : "") + (f.long ? " long" : "") },
      el("label", {}, f.label),
      el("div", { class: "input" }, input, f.data ? el("span", { class: "st", "data-status": f.key }) : null));
  })));
  box.replaceChildren(...kids);
  updateFieldStatus();
}

function updateFieldStatus() {
  document.querySelectorAll("[data-status]").forEach((s) => {
    const i = ["city1", "city2", "city3"].indexOf(s.dataset.status);
    const src = (tpl().data || [])[0];
    const ls = (state.liveState || {})[i >= 0 ? "weather" : src];
    if (i >= 0) {
      const w = state.data.weather && state.data.weather[i];
      s.textContent = ls === "loading" ? "…" : w ? (w.live ? `${w.temp}°C` : "sample") : "";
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
  const z = el("button", { class: "drop", title: "Drop an image or click to choose", "aria-label": f.label,
    onclick: () => pickImage(slot),
    ondragover: (e) => { e.preventDefault(); z.classList.add("over"); },
    ondragleave: () => z.classList.remove("over"),
    ondrop: (e) => { e.preventDefault(); z.classList.remove("over"); const file = e.dataTransfer.files[0]; if (file) setImage(slot, file); },
  });
  if (img) z.append(el("img", { src: img.src, alt: "" }), el("span", { class: "file" }, el("span", {}, f.label), el("span", { role: "button", onclick: (e) => { e.stopPropagation(); delete state.images[slot]; dirty = true; buildContent(); thumbsSoon(); } }, "Clear")));
  else z.append(el("span", { class: "empty" }, icon("i-frame"), el("span", {}, f.label), el("span", { class: "num" }, "Drop or click")));
  return z;
}

let pickSlot = "image";
function pickImage(slot) { pickSlot = slot; $("#filePick").value = ""; $("#filePick").click(); }
$("#filePick").addEventListener("change", (e) => { const f = e.target.files[0]; if (f) setImage(pickSlot, f); });
let imgId = 0;
function setImage(slot, file) {
  if (!file.type.startsWith("image/")) { toast("That file isn't an image. Try a PNG, JPG or WebP."); return; }
  const img = new Image();
  img.onload = () => { img.__id = ++imgId; state.images[slot] = img; dirty = true; if (!state.playing) prerollTo = state.t; buildContent(); thumbsSoon(); };
  img.onerror = () => toast("Couldn't read that image. Try another file.");
  img.src = URL.createObjectURL(file);
}

function buildDialects() {
  $("#dialects").replaceChildren(...DIALECT_ORDER.map((id) => {
    const D = DIALECTS[id];
    return el("button", { class: "dcard", "aria-pressed": String(id === state.dialect), title: D.blurb,
      onclick: () => setDialect(id),
      onpointerenter: () => { if (id !== state.dialect) { state.previewDialect = id; dirty = true; updateMonitorLabels(); } },
      onpointerleave: () => { if (state.previewDialect) { state.previewDialect = null; dirty = true; updateMonitorLabels(); } },
    }, el("canvas", { width: 320, height: 180, "data-d": id }), el("span", { class: "nm" }, D.name, el("span", { class: "num" }, id === "mission" ? "Restrained" : "Heavy")));
  }));
}

function setDialect(id) {
  state.dialect = id; state.previewDialect = null; dirty = true;
  if (!state.playing) prerollTo = state.t;
  document.querySelectorAll(".dcard").forEach((b) => b.setAttribute("aria-pressed", String(b.querySelector("canvas").dataset.d === id)));
  updateMonitorLabels(); renderThumbs(); save();
  positionSel();
  if (state.view === "advanced") buildInspector();
}

function updateMonitorLabels() {
  $("#monName").textContent = tpl().name;
  $("#projName").textContent = tpl().name;
  const d = activeDialect();
  $("#monDialect").textContent = DIALECTS[d].name + (state.previewDialect ? " (preview)" : "");
}

// --------------------------------------------------------------- playback

function buildBeats() {
  const T = tpl();
  const box = $("#beatline");
  const beats = T.beats.map(([name, at], i) => {
    const end = i + 1 < T.beats.length ? T.beats[i + 1][1] : T.duration;
    return el("button", { class: "bt", style: `flex:${Math.max(0.1, end - at)}`, onclick: (e) => { e.stopPropagation(); seek(at + 0.001); } },
      el("span", { class: "lbl" }, name, el("span", { class: "num" }, at.toFixed(1))), el("span", { class: "bar" }, el("i")));
  });
  box.replaceChildren(...beats, el("span", { class: "ph" }));
  $("#tcDur").textContent = "/ " + fmtTc(T.duration);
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
  const lph = $("#lanes .ph");
  if (lph) lph.style.left = `calc(232px + (100% - 256px) * ${k})`;
  if (state.recording) $("#exportLbl").textContent = `Recording ${t.toFixed(1)} / ${state.recording.dur.toFixed(1)} s`;
}

function seek(t) { state.t = t; dirty = true; if (!state.playing) prerollTo = t; }
function updatePlay() {
  $("#playBtn").innerHTML = `<svg class="icon"><use href="#${state.playing ? "i-pause" : "i-play"}"/></svg>`;
  $("#playBtn").setAttribute("aria-label", state.playing ? "Pause" : "Play");
  $("#loopBtn").classList.toggle("on", state.loop);
  $("#loopBtn").setAttribute("aria-pressed", String(state.loop));
  $("#loopLbl").textContent = state.loop ? "Loop" : tpl().live ? "Hold live" : "Once";
  $("#monLed").className = "led" + (state.recording ? " rec" : state.playing ? " on" : "");
  $("#monState").textContent = state.recording ? "Recording" : state.playing ? (tpl().live ? "Live" : "Playing") : "Paused";
}
function togglePlay() {
  if (state.recording) return;
  if (!state.playing && state.t >= tpl().duration - 0.01 && !tpl().live) state.t = 0;
  state.playing = !state.playing; updatePlay();
}
$("#playBtn").addEventListener("click", togglePlay);
$("#loopBtn").addEventListener("click", () => { state.loop = !state.loop; updatePlay(); dirty = true; save(); });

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
    $("#exportVideo").disabled = false; $("#exportPng").disabled = false;
    $("#exportLbl").textContent = "Export video";
    updatePlay(); toast("Video saved: " + fileBase() + ".webm");
  };
  state.recording = { rec, start: performance.now(), dur: tpl().duration };
  state.t = 0;
  rec.start(250);
  $("#exportVideo").disabled = true; $("#exportPng").disabled = true;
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
function syncFrame() {
  document.querySelectorAll("#frameSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.f === state.frame)));
}
document.querySelectorAll("#frameSeg button").forEach((b) => b.addEventListener("click", () => {
  if (state.frame === b.dataset.f) return;
  checkpoint(); state.frame = b.dataset.f; syncFrame(); positionSel(); post.resetTrail(); dirty = true; save(); thumbsSoon();
}));
function syncAlpha() {
  $("#alphaBtn").setAttribute("aria-pressed", String(state.transparent));
  screen.classList.toggle("alpha", state.transparent);
  $("#exportMeta").textContent = state.transparent ? "WebM with alpha · PNG with alpha · 1920×1080 · 60 fps" : "WebM · 1920×1080 · 60 fps";
}
$("#alphaBtn").addEventListener("click", () => { state.transparent = !state.transparent; syncAlpha(); post.resetTrail(); dirty = true; save(); });
$("#exportVideo").addEventListener("click", exportVideo);
$("#exportPng").addEventListener("click", exportPng);

// ---------------------------------------------------- ambient and sharing

const project = () => ({ templateId: state.templateId, dialect: state.dialect, fields: state.fields, elements: state.elements, transparent: state.transparent, frame: state.frame });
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
  toast("Ambient. Esc leaves.");
}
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
$("#helpBtn").addEventListener("click", openHelp);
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
    mods.map((m) => el("button", { class: "mod", title: `Add ${m.label.toLowerCase()}`, onclick: () => addElement(m.type) }, el("span", {}, m.label), icon("i-plus"))))));
}

// ---- history: snapshots of the editable project, taken before each change
const history = { past: [], future: [] };
const snap = () => JSON.stringify({ frame: state.frame, templateId: state.templateId, fields: state.fields, elements: state.elements.filter((e) => !e.__preview).map(({ __err, ...e }) => e), rootFx: state.rootFx, rootTone: state.rootTone, frameBox: state.frameBox });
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
  state.templateId = o.templateId; state.fields = o.fields; state.elements = o.elements;
  if (o.frame) { state.frame = o.frame; syncFrame(); }
  state.rootFx = o.rootFx || {}; state.rootTone = o.rootTone || "deep"; state.frameBox = o.frameBox || null;
  state.sel = state.sel.filter((id) => state.elements.some((e) => e.id === id));
  coalesceUntil = 0;
  if (tplChanged) { state.loop = tpl().loop; buildAll(); } else { buildContent(); positionSel(); buildInspector(); buildLanes(); }
  dirty = true; if (!state.playing) prerollTo = state.t;
  save(); thumbsSoon(); updateHistory();
}
function undo() { if (!history.past.length) { toast("Nothing to undo"); return; } history.future.push(snap()); restore(history.past.pop()); }
function redo() { if (!history.future.length) { toast("Nothing to redo"); return; } history.past.push(snap()); restore(history.future.pop()); }

function addElement(type) {
  checkpoint();
  const m = MODULES[type];
  const e = { id: nextId(type.slice(0, 3)), type, x: Math.round((W - m.w) / 2 / 10) * 10, y: Math.round((H - m.h) / 2 / 10) * 10, w: m.w, h: m.h, at: 0, color: m.color, props: clone(m.props) };
  state.elements.push(e);
  select(e.id); changed();
  if (!state.playing) prerollTo = state.t;
}

function changed() { dirty = true; save(); buildLanes(); thumbsSoon(); }

// ---- selection: an ordered list of ids; the last one is the primary
const selEl = () => { const id = state.sel[state.sel.length - 1]; return state.elements.find((e) => e.id === id); };
const selEls = () => state.elements.filter((e) => state.sel.includes(e.id));
function select(id, add = false) {
  if (id == null) state.sel = [];
  else if (add) state.sel = state.sel.includes(id) ? state.sel.filter((x) => x !== id) : [...state.sel, id];
  else state.sel = [id];
  positionSel(); buildInspector(); buildLanes();
}
function selectMany(ids) { state.sel = ids; positionSel(); buildInspector(); buildLanes(); }
const bbox = (els) => {
  const x0 = Math.min(...els.map((e) => e.x)), y0 = Math.min(...els.map((e) => e.y));
  const x1 = Math.max(...els.map((e) => e.x + e.w)), y1 = Math.max(...els.map((e) => e.y + e.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};
// The overlay works in authored coordinates; a dialect's layout grammar
// (Cathode refits everything into its terminal frame) maps them to screen.
const lay = () => layoutOf(activeDialect(), frameNow(), frameBoxNow());
const pct = (r) => {
  const L = lay();
  const x = r.x * L.s + L.ox, y = r.y * L.s + L.oy, w = r.w * L.s, h = r.h * L.s;
  return { left: (x / W * 100) + "%", top: (y / H * 100) + "%", width: (w / W * 100) + "%", height: (h / H * 100) + "%" };
};

function positionSel() {
  const s = $("#sel"), els = selEls();
  const ghosts = $("#selMulti");
  document.documentElement.toggleAttribute("data-sel", els.length > 0);
  if (!els.length || state.ambient) {
    s.hidden = true; ghosts.replaceChildren();
    $("#selInfo").textContent = "Click to select, Shift-click or drag a box for several. Drag to move, corners to resize (Shift keeps proportions).";
    return;
  }
  s.hidden = false;
  const multi = els.length > 1;
  s.classList.toggle("multi", multi);
  const r = multi ? bbox(els) : els[0];
  Object.assign(s.style, pct(r));
  ghosts.replaceChildren(...(multi ? els.map((e) => { const d = el("div", { class: "ghost" }); Object.assign(d.style, pct(e)); return d; }) : []));
  $("#selTag").textContent = multi ? `${els.length} elements` : MODULES[els[0].type].label;
  $("#selInfo").textContent = `X ${Math.round(r.x)}  Y ${Math.round(r.y)}  W ${Math.round(r.w)}  H ${Math.round(r.h)}`;
}

// ---- smart snapping
const MARGIN_X = 96, MARGIN_Y = 64;
function snapTargets(exclude) {
  const xs = [0, MARGIN_X, W / 2, W - MARGIN_X, W], ys = [0, MARGIN_Y, H / 2, H - MARGIN_Y, H];
  for (const e of state.elements) {
    if (exclude.includes(e.id)) continue;
    xs.push(e.x, e.x + e.w / 2, e.x + e.w); ys.push(e.y, e.y + e.h / 2, e.y + e.h);
  }
  return { xs, ys };
}
// Find the best offset that brings one of `edges` onto a target line.
function bestSnap(edges, targets, tol) {
  let best = null;
  for (const v of edges) for (const t of targets) {
    const d = t - v;
    if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, line: t };
  }
  return best;
}
const tolerance = () => 7 * W / overlay.getBoundingClientRect().width / lay().s;
function showGuides(gx, gy) {
  const box = $("#guides");
  const kids = [];
  const L = lay();
  for (const x of gx) { const d = el("div", { class: "guide v" }); d.style.left = ((x * L.s + L.ox) / W * 100) + "%"; kids.push(d); }
  for (const y of gy) { const d = el("div", { class: "guide h" }); d.style.top = ((y * L.s + L.oy) / H * 100) + "%"; kids.push(d); }
  box.replaceChildren(...kids);
}

// ---- pointer editing on the monitor
const overlay = $("#overlay");
let drag = null;
const toCanvas = (ev) => {
  const r = overlay.getBoundingClientRect(), L = lay();
  return [((ev.clientX - r.left) / r.width * W - L.ox) / L.s, ((ev.clientY - r.top) / r.height * H - L.oy) / L.s];
};
const grid = (v) => (state.snap ? Math.round(v / 10) * 10 : Math.round(v));
const hitTest = (x, y) => { for (let i = state.elements.length - 1; i >= 0; i--) { const q = state.elements[i]; if (!shownIn(q, activeDialect())) continue; if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) return q; } return null; };

overlay.addEventListener("pointerdown", (ev) => {
  const [x, y] = toCanvas(ev);
  const handle = ev.target.dataset && ev.target.dataset.h;
  const add = ev.shiftKey || ev.ctrlKey || ev.metaKey;
  if (!handle) {
    const hit = hitTest(x, y);
    if (!hit) {
      // empty canvas: start a marquee
      if (!add) select(null);
      drag = { marquee: true, x0: x, y0: y, base: add ? [...state.sel] : [] };
      try { overlay.setPointerCapture(ev.pointerId); } catch {}
      return;
    }
    if (add) { select(hit.id, true); if (!state.sel.includes(hit.id)) return; }
    else if (!state.sel.includes(hit.id)) select(hit.id);
  }
  const els = selEls();
  if (!els.length) return;
  try { overlay.setPointerCapture(ev.pointerId); } catch {}
  drag = { handle: handle || null, x0: x, y0: y, orig: els.map((e) => ({ e, x: e.x, y: e.y, w: e.w, h: e.h })), box: bbox(els), moved: false };
  overlay.classList.add("drag");
});

overlay.addEventListener("pointermove", (ev) => {
  if (!drag) return;
  const [x, y] = toCanvas(ev);
  const dx = x - drag.x0, dy = y - drag.y0;
  if (drag.marquee) {
    const r = { x: Math.min(x, drag.x0), y: Math.min(y, drag.y0), w: Math.abs(dx), h: Math.abs(dy) };
    const m = $("#marquee"); m.hidden = false; Object.assign(m.style, pct(r));
    const hits = state.elements.filter((e) => shownIn(e, activeDialect()) && e.x < r.x + r.w && e.x + e.w > r.x && e.y < r.y + r.h && e.y + e.h > r.y).map((e) => e.id);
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
      const sx = bestSnap([b.x + mx, b.x + b.w / 2 + mx, b.x + b.w + mx], T.xs, tol);
      const sy = bestSnap([b.y + my, b.y + b.h / 2 + my, b.y + b.h + my], T.ys, tol);
      if (sx) { mx += sx.d; gx.push(sx.line); } else if (mx) mx = grid(b.x + mx) - b.x;
      if (sy) { my += sy.d; gy.push(sy.line); } else if (my) my = grid(b.y + my) - b.y;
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
      const snapEdge = (v, arr, list) => { const s = bestSnap([v], arr, tol); if (s) { list.push(s.line); return s.line; } return grid(v); };
      if (h.includes("e")) R = snapEdge(R, T.xs, gx); if (h.includes("w")) L = snapEdge(L, T.xs, gx);
      if (h.includes("s")) B = snapEdge(B, T.ys, gy); if (h.includes("n")) Tp = snapEdge(Tp, T.ys, gy);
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
const endDrag = () => {
  if (drag && drag.marquee) { $("#marquee").hidden = true; selectMany(state.sel); }
  else if (drag && drag.moved) changed();
  drag = null; overlay.classList.remove("drag"); showGuides([], []);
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
  for (const e of selEls()) { e.x += dx; e.y += dy; }
  dirty = true; positionSel(); syncGeom(); save();
}

// ---- align and distribute
function align(kind) {
  const els = selEls(); if (!els.length) return;
  checkpoint();
  const b = els.length > 1 ? bbox(els) : { x: 0, y: 0, w: W, h: H };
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
  const els = selEls(); if (els.length < 3) return;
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
  const n = selEls().length;
  return el("div", { class: "sect" },
    el("div", { class: "sect-head" }, el("span", { class: "legend" }, multi ? "Align" : "Align to screen")),
    el("div", { class: "alignbar" },
      ALIGN_BTNS.map(([k, lbl, ic]) => el("button", { class: "tbtn", title: multi ? lbl : lbl.replace("Align", "Align to screen:"), "aria-label": lbl, onclick: () => align(k) }, icon(ic))),
      multi ? el("span", { class: "vsep" }) : null,
      multi ? el("button", { class: "tbtn", title: "Distribute horizontally (3 or more)", "aria-label": "Distribute horizontally", disabled: n < 3, onclick: () => distribute("h") }, icon("i-dist-h")) : null,
      multi ? el("button", { class: "tbtn", title: "Distribute vertically (3 or more)", "aria-label": "Distribute vertically", disabled: n < 3, onclick: () => distribute("v") }, icon("i-dist-v")) : null));
}

// Inspector
let geomRefs = null;
function syncGeom() {
  const e = selEl(); if (!e || !geomRefs) return;
  for (const k of ["x", "y", "w", "h"]) if (document.activeElement !== geomRefs[k]) geomRefs[k].value = Math.round(e[k]);
}

function fieldControl(spec, get, set, preview) {
  const k = spec.kind || "text";
  if (k === "select" && spec.key === "tone") return glassSwatches(spec.options.map((o) => o[0]), get, set, preview);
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

function buildInspector() {
  const box = $("#inspector");
  const els = selEls();
  const e = selEl();
  geomRefs = null;
  if (els.length > 1) {
    $("#inspTitle").textContent = `${els.length} elements`;
    $("#inspId").textContent = "";
    const D = DIALECTS[state.dialect];
    box.replaceChildren(
      alignBar(true),
      el("div", { class: "sect" },
        el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Look"), el("span", { class: "aside" }, D.name + " palette")),
        el("div", { class: "row" }, el("span", { class: "lbl" }, "Color"), colorChips(els))),
      el("div", { class: "sect" },
        el("p", {}, "Drag to move them together, drag a corner to resize them together. Shift-click to add or remove one."),
        el("div", { class: "actions" },
          el("button", { class: "btn", onclick: duplicateSelected }, icon("i-dup"), "Duplicate"),
          el("button", { class: "btn danger", onclick: removeSelected }, icon("i-trash"), "Delete"))),
    );
    return;
  }
  if (!e) {
    $("#inspTitle").textContent = "Screen";
    $("#inspId").textContent = tpl().name;
    const d = state.dialect;
    const sf = surfaceFor(d);
    const sliders = [["bloomStrength", "Bloom", 0, 2], ["halationStrength", "Halation", 0, 1.5], ["persistence", "Persistence", 0, 0.97], ["scanStrength", "Scanlines", 0, 0.8], ["maskStrength", "RGB mask", 0, 0.8], ["curvature", "Curvature", 0, 0.15], ["aberration", "Aberration", 0, 4], ["vignette", "Vignette", 0, 1], ["grain", "Grain", 0, 0.2], ["flicker", "Flicker", 0, 0.15]];
    box.replaceChildren(
      el("div", { class: "sect" },
        el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Dialect")),
        el("div", { class: "seg", style: "display:flex" }, DIALECT_ORDER.map((id) => el("button", { style: "flex:1", "aria-pressed": String(id === d), onclick: () => setDialect(id) }, DIALECTS[id].name))),
        el("p", { style: "margin-top:10px" }, DIALECTS[d].blurb)),
      el("div", { class: "sect" },
        el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Surface"), el("button", { class: "btn", onclick: () => { delete state.surface[d]; dirty = true; save(); buildInspector(); } }, "Reset")),
        sliders.map(([k, lbl, mn, mx]) => el("div", { class: "row" }, el("span", { class: "lbl" }, lbl),
          slider({ label: lbl, min: mn, max: mx, step: (mx - mn) / 200, def: { ...SURFACE_DEFAULTS, ...DIALECTS[d].surface }[k],
            get: () => surfaceFor(d)[k], set: (v) => { (state.surface[d] ||= {})[k] = v; repaint(); save(); } })))),
      rootScreenSection(),
      el("div", { class: "sect" },
        el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Template")),
        el("p", {}, `${state.elements.length} elements. Text in {braces} pulls from the content fields in the Simple view.`),
        el("button", { class: "btn", onclick: () => { checkpoint(); loadTemplate(state.templateId, { keep: false }); toast("Template restored. Ctrl+Z undoes it."); } }, icon("i-reset"), "Restore template layout")),
      el("div", { class: "sect" },
        el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Shortcuts")),
        el("p", { class: "keys" }, "Ctrl+Z undo · Shift+Ctrl+Z redo · Arrows nudge (Shift 10) · Shift-drag resize keeps proportions · Ctrl+A all · Ctrl+D duplicate · Delete removes")),
    );
    return;
  }
  const m = MODULES[e.type];
  if (isScreen(e)) { buildScreenInspector(box, e); return; }
  $("#inspTitle").textContent = m.label;
  $("#inspId").textContent = e.id.toUpperCase().slice(0, 6);
  const D = DIALECTS[state.dialect];
  const geom = {};
  const gField = (k) => {
    const inp = el("input", { class: "num", type: "number", value: Math.round(e[k]), step: 10, "aria-label": k.toUpperCase(),
      oninput: (ev) => { const v = parseFloat(ev.target.value); if (!isNaN(v)) { checkpointSoft(); e[k] = k === "w" || k === "h" ? Math.max(20, v) : v; dirty = true; positionSel(); save(); } },
      onchange: () => changed() });
    geom[k] = inp;
    return el("div", { class: "field" }, el("span", { class: "unit" }, k.toUpperCase()), inp);
  };
  box.replaceChildren(
    el("div", { class: "sect" },
      el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Content")),
      m.fields.map((f) => el("div", { class: "row" + (f.kind === "textarea" ? " top" : "") }, el("span", { class: "lbl" }, f.label),
        fieldControl(f, () => e.props[f.key], (v) => { checkpointSoft(); e.props[f.key] = v; dirty = true; if (!state.playing) prerollTo = state.t; save(); thumbsSoon(); },
          (v) => { e.props[f.key] = v; dirty = true; if (!state.playing) prerollTo = state.t; }))),
      el("p", { class: "hint", style: "margin:8px 0 0" }, "{name} style text pulls from the content fields.")),
    el("div", { class: "sect" },
      el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Look"), el("span", { class: "aside" }, D.name + " palette")),
      el("div", { class: "row" }, el("span", { class: "lbl" }, "Color"), colorChips([e]))),
    el("div", { class: "sect" },
      el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Position")),
      el("div", { class: "quad" }, gField("x"), gField("y"), gField("w"), gField("h")),
      el("div", { class: "row", style: "margin-top:8px" }, el("span", { class: "lbl" }, "Builds at"),
        el("div", { class: "field" }, el("input", { class: "num", type: "number", value: e.at, step: 0.1, min: 0, "aria-label": "Build time in seconds",
          oninput: (ev) => { const v = parseFloat(ev.target.value); if (!isNaN(v)) { checkpointSoft(); e.at = Math.max(0, v); changed(); } } }), el("span", { class: "unit" }, "s")))),
    alignBar(false),
    el("div", { class: "sect" },
      el("div", { class: "actions" },
        el("button", { class: "btn", onclick: duplicateSelected }, icon("i-dup"), "Duplicate"),
        el("button", { class: "btn danger", onclick: removeSelected }, icon("i-trash"), "Delete element"))),
  );
  geomRefs = geom;
}

function buildLanes() {
  if (state.view !== "advanced") return;
  const T = tpl();
  $("#lanes").replaceChildren(...state.elements.map((e) => el("div", { class: "lane-row" + (state.sel.includes(e.id) ? " sel" : ""), onclick: (ev) => select(e.id, ev.shiftKey || ev.ctrlKey || ev.metaKey) },
    el("div", { class: "ln" }, MODULES[e.type].label, el("span", { class: "num" }, e.at.toFixed(1) + " s")),
    el("div", { class: "lt" }, el("i", { style: `left:${clamp(e.at / T.duration) * 100}%;right:0` })),
    el("div"))), el("span", { class: "ph" }));
  updateTime();
}

// -------------------------------------------------------------- top bar

function setMode(m) {
  document.documentElement.dataset.mode = m;
  document.querySelectorAll("#modeSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === m)));
  store.set("hud-studio-mode", m);
}
function setView(v) {
  state.view = v;
  document.documentElement.dataset.view = v;
  document.querySelectorAll("#viewSeg button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
  store.set("hud-studio-view", v);
  if (v === "advanced") { buildInspector(); buildLanes(); buildLibrary(); }
  else buildInspector();
  positionSel(); dirty = true;
  if (v === "simple") { buildContent(); thumbsSoon(); }
}
document.querySelectorAll("#modeSeg button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.m)));
document.querySelectorAll("#viewSeg button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.v)));
$("#snapBtn").addEventListener("click", (e) => { state.snap = !state.snap; e.currentTarget.classList.toggle("on", state.snap); e.currentTarget.setAttribute("aria-pressed", String(state.snap)); });

addEventListener("keydown", (e) => {
  if (state.ambient) { if (e.key === "Escape") exitAmbient(); return; }
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (typing) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
  if (e.code === "Space") { e.preventDefault(); togglePlay(); }
  if (e.key === "?" ) { startCoach(true); return; }
  const has = state.sel.length > 0;
  if (mod && e.key.toLowerCase() === "a") { e.preventDefault(); selectMany(state.elements.map((q) => q.id)); return; }
  if ((e.key === "Delete" || e.key === "Backspace") && has) { e.preventDefault(); removeSelected(); }
  if (e.key === "Escape") select(null);
  if (has && e.key.startsWith("Arrow")) {
    e.preventDefault();
    const st = e.shiftKey ? 10 : 1;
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

const isScreen = (e) => e && e.type === "pane" && e.props.tone !== "outline" && e.props.tone !== "bezel";
const GLASS = ["glass", "deep", "blue", "lilac", "rose", "periwinkle", "vermilion", "jade", "magenta", "cyan", "violet", "field"];
const GLASS_NAMES = { glass: "Teal glass", deep: "Dark glass", blue: "Blue glass", lilac: "Lilac glass", rose: "Rose glass", periwinkle: "Periwinkle glass", vermilion: "Vermilion glass", jade: "Jade glass", magenta: "Magenta glass", cyan: "Cyan glass", violet: "Violet glass", field: "Lit field", outline: "Outline only" };
const glassColor = (tone) => {
  const D = DIALECTS.mission, f = D.faces[tone];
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
  for (const k of D.swatches) {
    const b = el("button", { class: "chip", title: `${k[0].toUpperCase() + k.slice(1)} (hover to preview)`, "aria-label": k, "aria-pressed": String(els.every((q) => q.color === k)) }, el("i", { style: `background:${D.palette[k]}` }));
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
    const b = el("button", { class: "chip" + (tone === "outline" ? " outline" : ""), title: GLASS_NAMES[tone] || tone, "aria-label": GLASS_NAMES[tone] || tone, "aria-pressed": String(get() === tone) }, el("i", { style: `background:${glassColor(tone)}` }));
    previewable(b, () => { saved = get(); (preview || set)(tone); }, () => (preview || set)(saved),
      () => { set(tone); saved = tone; wrap.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(c === b))); });
    wrap.append(b);
  }
  return wrap;
}

function choiceButtons(spec, get, set, preview) {
  const wrap = el("div", { class: spec.options.length <= 3 ? "seg fill" : "choices", role: "group", "aria-label": spec.label });
  let saved = get();
  for (const [v, l] of spec.options) {
    const b = el("button", { "aria-pressed": String(String(get()) === v), title: `${l} (hover to preview)` }, l);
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
  const track = el("div", { class: "track", role: "slider", tabindex: "0", "aria-label": label, "aria-valuemin": min, "aria-valuemax": max, title: `${label}. Double-click resets; Shift-drag for fine control` }, el("b"), fill, tick, knob);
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

// ---- a screen's inspector: glass, surface amounts, frame
const FX = [["glow", "Glow"], ["tube", "Scanlines and tube"], ["noise", "Grain and flicker"]];
function fxSliders(get, set) {
  return FX.map(([k, l]) => el("div", { class: "row" }, el("span", { class: "lbl" }, l),
    slider({ label: l, min: 0, max: 2, step: 0.05, def: 1, get: () => get(k), set: (v) => { checkpointSoft(); set(k, v); repaint(); save(); } })));
}
function frameRow() {
  return el("div", { class: "row" }, el("span", { class: "lbl" }, "Frame"),
    choiceButtons({ label: "Frame", options: [["none", "None"], ["console", "Console"]] }, () => state.frame,
      (v) => { if (v !== state.frame) { checkpoint(); state.frame = v; syncFrame(); positionSel(); post.resetTrail(); save(); thumbsSoon(); buildInspector(); } repaint(); },
      (v) => { state.previewFrame = v === state.frame ? null : v; positionSel(); }));
}
function buildScreenInspector(box, e) {
  $("#inspTitle").textContent = "Screen";
  $("#inspId").textContent = GLASS_NAMES[e.props.tone] || "";
  const kids = e.props;
  box.replaceChildren(
    el("div", { class: "sect" },
      el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Glass")),
      glassSwatches([...GLASS, "outline"], () => e.props.tone,
        (v) => { checkpoint(); e.props.tone = v; $("#inspId").textContent = GLASS_NAMES[v] || ""; changed(); },
        (v) => { e.props.tone = v; })),
    el("div", { class: "sect" },
      el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Surface on this screen"), el("span", { class: "aside" }, "1 = as the dialect")),
      fxSliders((k) => kids[k] ?? 1, (k, v) => { kids[k] = v; })),
    el("div", { class: "sect" },
      el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Screen")),
      el("div", { class: "row" }, el("span", { class: "lbl" }, "Title"), fieldControl({ key: "title", label: "Title" }, () => e.props.title, (v) => { checkpointSoft(); e.props.title = v; repaint(); save(); })),
      frameRow()),
    el("div", { class: "sect" },
      el("p", {}, "Everything inside this screen is clipped to its glass. Right-click for more."),
      el("div", { class: "actions" },
        el("button", { class: "btn", onclick: duplicateSelected, title: "Duplicate (Ctrl+D)" }, icon("i-dup"), "Duplicate"),
        el("button", { class: "btn", onclick: resetSelected, title: "Reset to the template's original" }, icon("i-reset"), "Reset"),
        el("button", { class: "btn danger", onclick: removeSelected, title: "Delete (Del)" }, icon("i-trash"), "Delete"))),
  );
  geomRefs = null;
}
// The root screen (nothing selected): its glass in the console, its amounts
function rootScreenSection() {
  return el("div", { class: "sect" },
    el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Main screen"), el("span", { class: "aside" }, "Everything outside a glass pane")),
    frameRow(),
    state.frame === "console" ? el("div", { class: "row" }, el("span", { class: "lbl" }, "Glass"),
      glassSwatches(GLASS, () => state.rootTone, (v) => { checkpoint(); state.rootTone = v; repaint(); save(); }, (v) => { state.rootTone = v; })) : null,
    fxSliders((k) => state.rootFx[k] ?? 1, (k, v) => { state.rootFx = { ...state.rootFx, [k]: v }; }));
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
function resetSelected() {
  const els = selEls(); if (!els.length) return;
  checkpoint();
  const T = tpl();
  for (const e of els) {
    const o = e.tplIndex != null && T.elements[e.tplIndex] && T.elements[e.tplIndex].type === e.type ? T.elements[e.tplIndex] : null;
    if (o) Object.assign(e, { x: o.x, y: o.y, w: o.w, h: o.h, at: o.at, color: o.color, props: clone(o.props) });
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
  if (isScreen(e)) { buildInspector(); return; }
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
    openMenu(ev, [
      el("div", { class: "mh" }, "Main screen"),
      menuItem("Screen settings", null, () => { setView("advanced"); }),
      menuItem(state.frame === "console" ? "Frame: none" : "Frame: console", null, () => { checkpoint(); state.frame = state.frame === "console" ? "none" : "console"; syncFrame(); positionSel(); post.resetTrail(); repaint(); save(); buildInspector(); }),
      menuItem("Add an element", null, () => { setView("advanced"); $("#library").focus(); }),
      menuItem("Select all", "Ctrl+A", () => selectMany(state.elements.map((q) => q.id))),
    ]);
    return;
  }
  const scr = els.length === 1 && isScreen(e);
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
  if (!force && galDialect === state.dialect) return;
  galDialect = state.dialect;
  galQueue = [...document.querySelectorAll("#library canvas")];
  const step = (deadline) => {
    while (galQueue.length && (!deadline || deadline.timeRemaining() > 4)) {
      const c = galQueue.shift(), e = galleryElement(c.dataset.type);
      // render at full size on one shared canvas, then fit the element's box into the tile
      galCv ||= Object.assign(document.createElement("canvas"), { width: W, height: H });
      const gg = galCv.getContext("2d");
      try { renderScene(gg, { elements: [e] }, 5, { dialect: state.dialect, fields: state.fields, data: state.data, images: state.images, duration: 12, title: "" }); } catch {}
      const bw = e.w + 48, bh = e.h + 48, k = Math.min(c.width / bw, c.height / bh);
      const tg = c.getContext("2d");
      tg.fillStyle = DIALECTS[state.dialect].palette.bg; tg.fillRect(0, 0, c.width, c.height);
      tg.drawImage(galCv, 0, 0, bw, bh, (c.width - bw * k) / 2, (c.height - bh * k) / 2, bw * k, bh * k);
    }
    if (galQueue.length) (window.requestIdleCallback || setTimeout)(step);
  };
  (window.requestIdleCallback || setTimeout)(step);
}
function buildLibrary() {
  const groups = {};
  for (const type of LIBRARY_ORDER) { const m = MODULES[type]; if (m) (groups[m.group] ||= []).push(m); }
  const blank = el("div", { class: "group newlayout" },
    el("div", { class: "group-head legend" }, "New layout"),
    el("p", { class: "hint" }, "Start blank: pick screens, then add elements below."),
    el("div", { class: "layouts" }, [1, 2, 3].flatMap((n) => [false, true].map((con) => el("button", { class: "lay", title: `${n} screen${n > 1 ? "s" : ""}${con ? " in a console" : ""}. Replaces the current layout (Ctrl+Z undoes it)`, onclick: () => newLayout(n, con) },
      el("span", { class: "lay-pic" + (con ? " con" : "") }, Array.from({ length: n }, () => el("i"))), el("span", {}, `${n}${con ? " + console" : ""}`))))));
  $("#library").replaceChildren(blank, ...Object.entries(groups).map(([g, mods]) => el("div", { class: "group" },
    el("div", { class: "group-head legend" }, g),
    el("div", { class: "tiles" }, mods.map((m) => {
      const b = el("button", { class: "tile", title: `${m.label}. Hover to preview on the screen, click to add` }, el("canvas", { width: 160, height: 90, "data-type": m.type }), el("span", {}, m.label));
      let ghost = null;
      b.addEventListener("pointerenter", () => {
        const g = galleryElement(m.type);
        ghost = { ...clone(g), id: "preview", __preview: true, x: Math.round((W - m.w) / 2), y: Math.round((H - m.h) / 2), w: m.w, h: m.h, at: -2 };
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

// ---- blank layouts: 1, 2 or 3 screens, with or without the console
const LAYOUTS = {
  console: { box: [0, 190, 1920, 660], 1: [[20, 210, 1880, 620]], 2: [[20, 210, 920, 620], [980, 210, 920, 620]], 3: [[20, 210, 600, 620], [660, 210, 600, 620], [1300, 210, 600, 620]] },
  none: { 1: [[100, 100, 1720, 880]], 2: [[100, 160, 840, 760], [980, 160, 840, 760]], 3: [[100, 200, 540, 680], [690, 200, 540, 680], [1280, 200, 540, 680]] },
};
function newLayout(n, con) {
  checkpoint();
  const L = LAYOUTS[con ? "console" : "none"];
  const tones = ["glass", "deep", "blue"];
  state.templateId = "blank";
  state.fields = { title: "My console" };
  state.elements = L[n].map(([x, y, w, h], i) => ({ id: nextId("pan"), type: "pane", x, y, w, h, at: 0.1 + i * 0.15, color: "dim", props: { ...clone(MODULES.pane.props), tone: tones[i % 3] } }));
  state.frame = con ? "console" : "none"; state.frameBox = con ? L.box : null;
  state.rootFx = {}; state.transparent = false;
  state.t = 0; state.playing = true; state.sel = []; state.loop = true;
  startData(); buildAll(); save();
  toast(`${n} screen${n > 1 ? "s" : ""}${con ? " in a console" : ""}. Add elements from the gallery.`);
}
function updateEmpty() {
  const empty = !state.elements.some((e) => !isScreen(e) && !e.__preview);
  $("#emptyHint").hidden = !empty || !!state.ambient;
}

// ---- first run: three coach marks
const COACH = [
  ["#templates", "Pick a screen", "Each template is a finished screen. Hover the dialect cards to try another look.", "top"],
  ["#frameWrap", "Click anything to edit it", "Click text, a screen or a gauge: its controls appear beside it. Double-click text to type, right-click for more.", "left"],
  ["#exportVideo", "Export, or go Ambient", "Export a video or PNG, or play it fullscreen with Ambient, as a wallpaper or stream source.", "top"],
];
let coachAt = -1;
function startCoach(force) {
  if (!force && store.get("hud-studio-coached")) return;
  if (state.view !== "simple") setView("simple");
  coachAt = 0; showCoach();
}
function endCoach() { coachAt = -1; const c = $(".coach"); if (c) c.remove(); store.set("hud-studio-coached", true); }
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
        el("button", { class: "btn", onclick: endCoach, title: "Skip the tour (Esc). Press ? to see it again" }, "Skip"),
        el("button", { class: "btn primary", onclick: () => { coachAt++; showCoach(); } }, last ? "Done" : "Next"))));
  document.body.append(card);
  const ring = card.querySelector(".coach-ring"), cc = card.querySelector(".coach-card");
  Object.assign(ring.style, { left: r.left - 6 + "px", top: r.top - 6 + "px", width: r.width + 12 + "px", height: r.height + 12 + "px" });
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

// ---- tooltips on every control, with shortcuts
const tip = el("div", { class: "tip", role: "tooltip", hidden: true });
document.body.append(tip);
let tipTimer = 0, tipFor = null;
const KBD = { undoBtn: "Ctrl+Z", redoBtn: "Ctrl+Shift+Z", playBtn: "Space", snapBtn: null, exportVideo: null };
function tipText(n) {
  if (n.title) { n.dataset.tip = n.title; n.removeAttribute("title"); }
  return n.dataset.tip || n.getAttribute("aria-label") || "";
}
document.addEventListener("pointerover", (ev) => {
  const n = ev.target.closest("button, [role=slider], select, input, a.btn, .recipe, .dcard");
  if (n === tipFor) return;
  tipFor = n; clearTimeout(tipTimer); tip.hidden = true;
  if (!n || n.closest(".ctxmenu") || state.ambient) return;
  const text = tipText(n); if (!text) return;
  tipTimer = setTimeout(() => {
    const m = /\(([^)]*(Ctrl|Shift|Space|Del|Esc|Enter)[^)]*)\)\s*$/.exec(text);
    const k = KBD[n.id] || (m ? m[1] : null);
    tip.replaceChildren(el("span", {}, m ? text.slice(0, m.index).trim() : text), k ? el("kbd", {}, k) : null);
    tip.hidden = false;
    const r = n.getBoundingClientRect(), tr = tip.getBoundingClientRect();
    let y = r.bottom + 8; if (y + tr.height > innerHeight - 8) y = r.top - tr.height - 8;
    tip.style.left = Math.max(8, Math.min(innerWidth - tr.width - 8, r.left + r.width / 2 - tr.width / 2)) + "px";
    tip.style.top = y + "px";
  }, 450);
});
document.addEventListener("pointerdown", () => { clearTimeout(tipTimer); tip.hidden = true; }, true);

// ---- frame buttons preview on hover
document.querySelectorAll("#frameSeg button").forEach((b) => {
  b.addEventListener("pointerenter", () => { if (b.dataset.f !== state.frame) { state.previewFrame = b.dataset.f; positionSel(); repaint(); } });
  b.addEventListener("pointerleave", () => { if (state.previewFrame) { state.previewFrame = null; positionSel(); repaint(); } });
  b.addEventListener("click", () => { state.previewFrame = null; });
});

// a photo's on-device analysis finished: draw it (also while paused)
addEventListener("hud-vision", () => { repaint(); thumbsSoon(); });
addEventListener("hud-data", () => { repaint(); thumbsSoon(); });
setTimeout(() => startCoach(false), 900);
setInterval(updateEmpty, 500);

// -------------------------------------------------------------- startup

function buildAll() {
  buildTemplates(); buildContent(); buildDialects(); buildBeats(); buildLibrary();
  updateMonitorLabels(); updatePlay(); positionSel(); buildInspector(); buildLanes(); syncAlpha(); syncFrame(); updateHistory();
  dirty = true; renderThumbs();
}

const saved = store.get(KEY);
setMode(store.get("hud-studio-mode") || "dark");
const params = new URLSearchParams(location.search);
if (saved && saved.templateId && !params.has("template")) {
  Object.assign(state, { rootFx: saved.rootFx || {}, rootTone: saved.rootTone || "deep", frameBox: saved.frameBox || null });
  Object.assign(state, { frame: saved.frame || templateById(saved.templateId).frame || "none", transparent: !!saved.transparent, templateId: saved.templateId, dialect: saved.dialect || "mission", fields: saved.fields || {}, elements: saved.elements || [], loop: saved.loop ?? true, surface: saved.surface || {} });
  if (!state.elements.length) state.elements = instantiate(tpl());
  startData();
  buildAll();
} else {
  if (params.get("dialect") && DIALECTS[params.get("dialect")]) state.dialect = params.get("dialect");
  loadTemplate(params.get("template") || "console");
}
setView(params.get("view") || store.get("hud-studio-view") || "simple");
requestAnimationFrame(frame);
Promise.all(FONT_LOADS.map((f) => document.fonts.load(f))).then(() => { dirty = true; renderThumbs(); });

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
