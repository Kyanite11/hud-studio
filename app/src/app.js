// HUD Studio: the studio controller. One project, one clock, two views.

import { createPost, SURFACE_DEFAULTS } from "./post.js";
import { DIALECTS, DIALECT_ORDER, FONT_LOADS } from "./dialects.js";
import { MODULES, LIBRARY_ORDER } from "./modules.js";
import { TEMPLATES, TEMPLATE_GROUPS, templateById } from "./templates.js";
import { renderScene, W, H } from "./scene.js";
import { loadWeather, sampleWeather } from "./weather.js";
import { clamp, nextId } from "./util.js";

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
  view: "simple", selected: null, snap: true, previewDialect: null, recording: null,
  epoch: Date.now(), weatherState: "idle",
};
const tpl = () => templateById(state.templateId);
const activeDialect = () => state.previewDialect || state.dialect;
const surfaceFor = (d) => ({ ...SURFACE_DEFAULTS, ...DIALECTS[d].surface, ...(state.surface[d] || {}) });

function instantiate(T) {
  return T.elements.map((e) => ({ ...clone(e), id: nextId(e.type.slice(0, 3)) }));
}

function loadTemplate(id, { keep = false } = {}) {
  const T = templateById(id);
  state.templateId = T.id;
  if (!keep) {
    state.fields = Object.fromEntries(T.fields.filter((f) => f.kind !== "image").map((f) => [f.key, f.value]));
    state.elements = instantiate(T);
  }
  state.loop = T.loop;
  state.t = 0; state.playing = true; state.selected = null; state.epoch = Date.now();
  if (T.data && T.data.includes("weather")) refreshWeather(true);
  buildAll();
  save();
}

let saveTimer = 0;
function save() {
  $("#saveState").textContent = "Saving";
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    store.set(KEY, { templateId: state.templateId, dialect: state.dialect, fields: state.fields, elements: state.elements.map(({ __err, ...e }) => e), loop: state.loop, surface: state.surface });
    $("#saveState").textContent = "Saved";
  }, 400);
}

// ---------------------------------------------------------------- weather

let weatherTimer = 0;
function cityNames() { return ["city1", "city2", "city3"].map((k) => state.fields[k] || ""); }
async function refreshWeather(now) {
  clearTimeout(weatherTimer);
  if (!state.data.weather) state.data.weather = sampleWeather(cityNames());
  const run = async () => {
    state.weatherState = "loading"; updateFieldStatus();
    const res = await loadWeather(cityNames());
    if (!res.some((r) => r)) return;
    state.data.weather = res.map((r, i) => r || state.data.weather[i]);
    state.weatherState = state.data.weather.every((w) => w.live) ? "live" : "sample";
    updateFieldStatus(); dirty = true; thumbsSoon();
  };
  if (now) run(); else weatherTimer = setTimeout(run, 900);
}
setInterval(() => { if (tpl().data && !document.hidden) refreshWeather(true); }, 10 * 60 * 1000);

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
    outro: T.outro && state.loop, duration: T.duration,
  };
}

function drawFrame(t, forExport = false) {
  const d = activeDialect();
  const surface = surfaceFor(d);
  const project = { elements: state.elements };
  if (prerollTo != null && post.ready && surface.persistence > 0) {
    for (let tp = Math.max(0, prerollTo - 0.5); tp < prerollTo; tp += 1 / 60) {
      renderScene(srcG, project, tp, sceneOpts(d, tp, forExport));
      post.render(src, surface, tp);
    }
    prerollTo = null;
  }
  renderScene(srcG, project, t, sceneOpts(d, t, forExport));
  post.render(src, surface, t);
}

let last = performance.now(), lastLive = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  const T = tpl();
  const rec = state.recording;
  if (rec) {
    state.t = Math.min(rec.dur, (now - rec.start) / 1000);
    dirty = true;
  } else if (state.playing) {
    state.t += dt;
    if (state.t >= T.duration) {
      if (state.loop) state.t %= T.duration;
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
  renderScene(g, { elements }, tt, { dialect, fields, data: state.data, images: isCurrent ? state.images : {}, wall: null, outro: false, duration: T.duration, scale: canvas.width / W });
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
      onclick: () => { if (T.id !== state.templateId) loadTemplate(T.id); },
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
  $("#contentHint").textContent = T.live ? "Live data from Open-Meteo" : T.blurb;
  const kids = [];
  if (imgFields.length) kids.push(el("div", { style: "display:grid;gap:8px;align-content:start" }, imgFields.map(dropZone)));
  kids.push(el("div", { class: "fields" }, txtFields.map((f) => {
    const input = el(f.long ? "textarea" : "input", { value: state.fields[f.key] ?? "", "aria-label": f.label, spellcheck: "false", rows: f.long ? 3 : null,
      oninput: (e) => { state.fields[f.key] = e.target.value; dirty = true; thumbsSoon(); save();
        if (f.data) refreshWeather(false);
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
    const w = state.data.weather && state.data.weather[i];
    const st = state.weatherState === "loading" ? "…" : w ? (w.live ? `${w.temp}°C` : "sample") : "";
    s.textContent = st; s.classList.toggle("live", !!(w && w.live));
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
$("#exportVideo").addEventListener("click", exportVideo);
$("#exportPng").addEventListener("click", exportPng);

let toastTimer = 0;
function toast(msg) {
  let t = $(".toast");
  if (!t) { t = el("div", { class: "toast", role: "status" }); document.body.append(t); }
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3200);
}

// ------------------------------------------------------------ advanced view

function buildLibrary() {
  const groups = {};
  for (const type of LIBRARY_ORDER) { const m = MODULES[type]; (groups[m.group] ||= []).push(m); }
  $("#library").replaceChildren(...Object.entries(groups).map(([g, mods]) => el("div", { class: "group" },
    el("div", { class: "group-head legend" }, g),
    mods.map((m) => el("button", { class: "mod", title: `Add ${m.label.toLowerCase()}`, onclick: () => addElement(m.type) }, el("span", {}, m.label), icon("i-plus"))))));
}

function addElement(type) {
  const m = MODULES[type];
  const e = { id: nextId(type.slice(0, 3)), type, x: Math.round((W - m.w) / 2 / 10) * 10, y: Math.round((H - m.h) / 2 / 10) * 10, w: m.w, h: m.h, at: 0, color: m.color, props: clone(m.props) };
  state.elements.push(e);
  select(e.id); changed();
  if (!state.playing) prerollTo = state.t;
}

function changed() { dirty = true; save(); buildLanes(); thumbsSoon(); }

const selEl = () => state.elements.find((e) => e.id === state.selected);
function select(id) {
  state.selected = id;
  positionSel(); buildInspector(); buildLanes();
}

function positionSel() {
  const s = $("#sel"), e = selEl();
  if (!e || state.view !== "advanced") { s.hidden = true; $("#selInfo").textContent = "Click an element to select it. Drag to move, corners to resize, Delete to remove."; return; }
  s.hidden = false;
  Object.assign(s.style, { left: (e.x / W * 100) + "%", top: (e.y / H * 100) + "%", width: (e.w / W * 100) + "%", height: (e.h / H * 100) + "%" });
  $("#selTag").textContent = MODULES[e.type].label;
  $("#selInfo").textContent = `X ${Math.round(e.x)}  Y ${Math.round(e.y)}  W ${Math.round(e.w)}  H ${Math.round(e.h)}`;
}

// Pointer editing on the monitor
const overlay = $("#overlay");
let drag = null;
const toCanvas = (ev) => { const r = overlay.getBoundingClientRect(); return [(ev.clientX - r.left) / r.width * W, (ev.clientY - r.top) / r.height * H]; };
const snapV = (v) => (state.snap ? Math.round(v / 10) * 10 : Math.round(v));
overlay.addEventListener("pointerdown", (ev) => {
  const [x, y] = toCanvas(ev);
  const handle = ev.target.dataset && ev.target.dataset.h;
  let e = selEl();
  if (!handle) {
    e = null;
    for (let i = state.elements.length - 1; i >= 0; i--) {
      const q = state.elements[i];
      if (x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h) { e = q; break; }
    }
    if (!e) { select(null); return; }
    if (e.id !== state.selected) select(e.id);
  }
  try { overlay.setPointerCapture(ev.pointerId); } catch {}
  drag = { handle, x0: x, y0: y, e: { x: e.x, y: e.y, w: e.w, h: e.h }, moved: false };
  overlay.classList.add("drag");
});
overlay.addEventListener("pointermove", (ev) => {
  if (!drag) return;
  const e = selEl(); if (!e) return;
  const [x, y] = toCanvas(ev);
  const dx = x - drag.x0, dy = y - drag.y0, o = drag.e;
  if (!drag.moved && Math.hypot(dx, dy) < 3) return;
  drag.moved = true;
  if (!drag.handle) { e.x = snapV(o.x + dx); e.y = snapV(o.y + dy); }
  else {
    const h = drag.handle;
    let { x: nx, y: ny, w: nw, h: nh } = o;
    if (h.includes("e")) nw = Math.max(20, snapV(o.w + dx));
    if (h.includes("s")) nh = Math.max(20, snapV(o.h + dy));
    if (h.includes("w")) { nx = snapV(o.x + dx); nw = Math.max(20, o.x + o.w - nx); }
    if (h.includes("n")) { ny = snapV(o.y + dy); nh = Math.max(20, o.y + o.h - ny); }
    Object.assign(e, { x: nx, y: ny, w: nw, h: nh });
  }
  dirty = true; positionSel(); syncGeom();
});
const endDrag = () => { if (drag && drag.moved) changed(); drag = null; overlay.classList.remove("drag"); };
overlay.addEventListener("pointerup", endDrag);
overlay.addEventListener("pointercancel", endDrag);

function removeSelected() {
  const i = state.elements.findIndex((e) => e.id === state.selected);
  if (i < 0) return;
  const [gone] = state.elements.splice(i, 1);
  state.selected = null; positionSel(); buildInspector(); changed();
  toast(`${MODULES[gone.type].label} removed`);
}
function duplicateSelected() {
  const e = selEl(); if (!e) return;
  const c = { ...clone(e), id: nextId(e.type.slice(0, 3)), x: e.x + 30, y: e.y + 30 };
  delete c.seed; delete c.__err;
  state.elements.push(c); select(c.id); changed();
}

// Inspector
let geomRefs = null;
function syncGeom() {
  const e = selEl(); if (!e || !geomRefs) return;
  for (const k of ["x", "y", "w", "h"]) if (document.activeElement !== geomRefs[k]) geomRefs[k].value = Math.round(e[k]);
}

function fieldControl(spec, get, set) {
  const k = spec.kind || "text";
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
  if (k === "number") {
    return el("div", { class: "field" }, el("input", { class: "num", type: "number", value: get(), min: spec.min, max: spec.max, step: spec.step, "aria-label": spec.label,
      oninput: (ev) => { const v = parseFloat(ev.target.value); if (!isNaN(v)) set(v); } }));
  }
  return el("div", { class: "field" }, el("input", { value: get() ?? "", spellcheck: "false", "aria-label": spec.label, oninput: (ev) => set(ev.target.value) }));
}

function buildInspector() {
  if (state.view !== "advanced") return;
  const box = $("#inspector");
  const e = selEl();
  geomRefs = null;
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
        sliders.map(([k, lbl, mn, mx]) => {
          const out = el("span", { class: "num" }, sf[k].toFixed(2));
          return el("div", { class: "row" }, el("span", { class: "lbl" }, lbl), el("div", { class: "slider" },
            el("input", { type: "range", min: mn, max: mx, step: (mx - mn) / 200, value: sf[k], "aria-label": lbl,
              oninput: (ev) => { (state.surface[d] ||= {})[k] = +ev.target.value; out.textContent = (+ev.target.value).toFixed(2); dirty = true; if (!state.playing) prerollTo = state.t; save(); } }), out));
        })),
      el("div", { class: "sect" },
        el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Template")),
        el("p", {}, `${state.elements.length} elements. Text in {braces} pulls from the content fields in the Simple view.`),
        el("button", { class: "btn", onclick: () => { loadTemplate(state.templateId, { keep: false }); toast("Template restored"); } }, icon("i-reset"), "Restore template layout")),
    );
    return;
  }
  const m = MODULES[e.type];
  $("#inspTitle").textContent = m.label;
  $("#inspId").textContent = e.id.toUpperCase().slice(0, 6);
  const D = DIALECTS[state.dialect];
  const geom = {};
  const gField = (k) => {
    const inp = el("input", { class: "num", type: "number", value: Math.round(e[k]), step: 10, "aria-label": k.toUpperCase(),
      oninput: (ev) => { const v = parseFloat(ev.target.value); if (!isNaN(v)) { e[k] = k === "w" || k === "h" ? Math.max(20, v) : v; dirty = true; positionSel(); save(); } },
      onchange: () => changed() });
    geom[k] = inp;
    return el("div", { class: "field" }, el("span", { class: "unit" }, k.toUpperCase()), inp);
  };
  box.replaceChildren(
    el("div", { class: "sect" },
      el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Content")),
      m.fields.map((f) => el("div", { class: "row" + (f.kind === "textarea" ? " top" : "") }, el("span", { class: "lbl" }, f.label),
        fieldControl(f, () => e.props[f.key], (v) => { e.props[f.key] = v; dirty = true; if (!state.playing) prerollTo = state.t; save(); thumbsSoon(); }))),
      el("p", { class: "hint", style: "margin:8px 0 0" }, "{name} style text pulls from the content fields.")),
    el("div", { class: "sect" },
      el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Look"), el("span", { class: "aside" }, D.name + " palette")),
      el("div", { class: "row" }, el("span", { class: "lbl" }, "Color"), el("div", { class: "chips" }, D.swatches.map((k) => el("button", { class: "chip", title: k, "aria-label": k, "aria-pressed": String(e.color === k),
        onclick: (ev) => { e.color = k; ev.currentTarget.parentNode.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", String(c === ev.currentTarget))); changed(); } }, el("i", { style: `background:${D.palette[k]}` })))))),
    el("div", { class: "sect" },
      el("div", { class: "sect-head" }, el("span", { class: "legend" }, "Position")),
      el("div", { class: "quad" }, gField("x"), gField("y"), gField("w"), gField("h")),
      el("div", { class: "row", style: "margin-top:8px" }, el("span", { class: "lbl" }, "Builds at"),
        el("div", { class: "field" }, el("input", { class: "num", type: "number", value: e.at, step: 0.1, min: 0, "aria-label": "Build time in seconds",
          oninput: (ev) => { const v = parseFloat(ev.target.value); if (!isNaN(v)) { e.at = Math.max(0, v); changed(); } } }), el("span", { class: "unit" }, "s")))),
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
  $("#lanes").replaceChildren(...state.elements.map((e) => el("div", { class: "lane-row" + (e.id === state.selected ? " sel" : ""), onclick: () => select(e.id) },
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
  if (v === "advanced") { buildInspector(); buildLanes(); }
  positionSel(); dirty = true;
  if (v === "simple") { buildContent(); thumbsSoon(); }
}
document.querySelectorAll("#modeSeg button").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.m)));
document.querySelectorAll("#viewSeg button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.v)));
$("#snapBtn").addEventListener("click", (e) => { state.snap = !state.snap; e.currentTarget.classList.toggle("on", state.snap); e.currentTarget.setAttribute("aria-pressed", String(state.snap)); });

addEventListener("keydown", (e) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
  if (typing) return;
  if (e.code === "Space") { e.preventDefault(); togglePlay(); }
  if (state.view !== "advanced") return;
  const s = selEl();
  if ((e.key === "Delete" || e.key === "Backspace") && s) { e.preventDefault(); removeSelected(); }
  if (e.key === "Escape") select(null);
  if (s && e.key.startsWith("Arrow")) {
    e.preventDefault();
    const st = e.shiftKey ? 10 : 1;
    if (e.key === "ArrowLeft") s.x -= st; if (e.key === "ArrowRight") s.x += st;
    if (e.key === "ArrowUp") s.y -= st; if (e.key === "ArrowDown") s.y += st;
    dirty = true; positionSel(); syncGeom(); save();
  }
  if (s && (e.ctrlKey || e.metaKey) && e.key === "d") { e.preventDefault(); duplicateSelected(); }
});

// -------------------------------------------------------------- startup

function buildAll() {
  buildTemplates(); buildContent(); buildDialects(); buildBeats(); buildLibrary();
  updateMonitorLabels(); updatePlay(); positionSel(); buildInspector(); buildLanes();
  dirty = true; renderThumbs();
}

const saved = store.get(KEY);
setMode(store.get("hud-studio-mode") || "dark");
const params = new URLSearchParams(location.search);
if (saved && saved.templateId && !params.has("template")) {
  Object.assign(state, { templateId: saved.templateId, dialect: saved.dialect || "mission", fields: saved.fields || {}, elements: saved.elements || [], loop: saved.loop ?? true, surface: saved.surface || {} });
  if (!state.elements.length) state.elements = instantiate(tpl());
  if (tpl().data) refreshWeather(true);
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
window.__hud = { inspect, state, seek, setDialect, loadTemplate, setView, get ready() { return post.ready; }, select, drawFrame };
