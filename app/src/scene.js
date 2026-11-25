// Renders a project at time t into a 2D context in the 1920x1080 artboard.
// One clock drives everything, so playback, thumbnails and export match.
//
// The device is drawn first (Mission: housing or console with its glass
// screens; Cathode: one terminal tube with ruled panes), then every
// element inside the screen or pane it belongs to, clipped to it. Screens
// start as black glass and power on like a CRT: a dot opens into a line,
// the line opens into the raster, the phosphor warms up, then content
// builds. On the outro they collapse back to a line and a dot.

import { MODULES, say, measure, dotted, glassFace, cornerOf, plateBox, stripes } from "./modules.js";
import { DIALECTS } from "./dialects.js";
import { hash1, hexA, pad, rrect } from "./util.js";
import { consoleChrome, housing } from "./console.js";
import { DEVICES, deviceScreens, ownerOf, tintOf, turns, setsOnScreen, HOLD_DEFAULT } from "./devices.js";

export const W = 1920, H = 1080;

const seedOf = (id) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 9973; return h; };

// Uppercase Latin letters only (keeps π, Δ, µ as written)
const upper = (s) => s.replace(/[a-zà-ÿ]/g, (ch) => ch.toUpperCase());

const ALIAS = { w: "weather", l: "launches", q: "quakes", c: "clocks" };
export function resolver(fields, data) {
  return (s) => String(s ?? "").replace(/\{([\w.]+)\}/g, (_, k) => {
    // live data: {iss.alt}, {sky.sunrise}, {w0.temp}, {l0.tminus}, {q1.place}, {c2.time}
    const m = /^([a-z]+)(\d)?\.(\w+)$/.exec(k);
    if (m && data) {
      const src = ALIAS[m[1]] || m[1];
      const obj = data[src];
      if (obj !== undefined || ALIAS[m[1]]) {
        let v;
        if (m[2] != null) { const list = Array.isArray(obj) ? obj : obj && obj.list; const row = list && list[+m[2]]; v = row ? row[m[3]] : null; }
        else v = obj ? obj[m[3]] : null;
        return v == null ? "--" : String(v);
      }
    }
    return fields[k] ?? "";
  });
}

// The palette a device actually shows (Cathode: its phosphor; Siren: its scheme)
export function paletteOf(dialect, device) {
  const D = DIALECTS[dialect] || DIALECTS.mission;
  const ph = tintOf(dialect, device);
  return ph ? { ...D.palette, ...ph.pal } : D.palette;
}

function appear(D, lt, seed) {
  if (lt < 0) return 0;
  if (D.motion.on === "fade") return lt < D.motion.onDur ? lt / D.motion.onDur : 1;
  // two quick blinks, then on: the way a warning comes up
  if (D.motion.on === "blink" && lt < D.motion.onDur) return [1, 1, 0.08, 0.08, 1, 1, 0.08, 0.08][Math.floor(lt * 30)] ?? 1;
  if (D.motion.on === "flicker" && lt < D.motion.onDur) {
    const f = Math.floor(lt * 60);
    return hash1(seed + f * 1.7) > 0.4 ? 0.45 + 0.55 * (lt / D.motion.onDur) : 0.07;
  }
  return 1;
}

// ------------------------------------------------------------ power
// A CRT powering on: 0 → LINE s a dot stretches into a bright line, then
// over OPEN s the line opens into the full raster; the phosphor warms up
// over WARM s. Power-off (outro) runs it backwards in the last 0.5 s.
const LINE = 0.12, OPEN = 0.16, WARM = 0.6;
export const READY = LINE + OPEN; // content starts building after this
const ease = (v) => 1 - (1 - v) * (1 - v);
const cl = (v) => Math.max(0, Math.min(1, v));
function powerOf(lt, rem) {
  if (lt < 0) return { w: 0, h: 0, warm: 0, on: false };
  let w = ease(cl(lt / LINE)), h = ease(cl((lt - LINE) / OPEN)), warm = 0.3 + 0.7 * ease(cl((lt - LINE) / WARM));
  if (rem != null && rem < 0.5) {
    const k = Math.max(0, rem) / 0.5;
    h = Math.min(h, ease(cl((k - 0.45) / 0.55)));
    w = Math.min(w, ease(cl(k / 0.45)));
    warm = Math.max(warm, 1);
  }
  return { w, h, warm, on: w > 0 };
}
// the raster rect of a screen at a power state
function raster(s, p) {
  const w = s.w * p.w, h = Math.max(3, s.h * p.h);
  return { x: s.x + (s.w - w) / 2, y: s.y + (s.h - h) / 2, w, h };
}
function lineFlash(g, P, s, p) {
  // the bright line (and dot) before the raster opens
  if (p.h >= 0.98 || !p.on) return;
  const r = raster(s, p), k = 1 - p.h;
  const gr = g.createLinearGradient(r.x, 0, r.x + r.w, 0);
  gr.addColorStop(0, hexA(P.signal, 0)); gr.addColorStop(0.5, hexA(P.signal, 0.9 * k)); gr.addColorStop(1, hexA(P.signal, 0));
  g.fillStyle = gr; g.fillRect(r.x, s.y + s.h / 2 - 2, r.w, 4);
  g.fillStyle = hexA("#ffffff", 0.8 * k); g.fillRect(s.x + s.w / 2 - 3, s.y + s.h / 2 - 2, 6, 4);
}

// Black glass: what a screen looks like switched off. Dark, with a faint
// reflection of the room along the top.
function blackGlass(g, s) {
  const gr = g.createLinearGradient(0, s.y, 0, s.y + s.h);
  gr.addColorStop(0, "#0a0f11"); gr.addColorStop(0.5, "#040607"); gr.addColorStop(1, "#020303");
  rrect(g, s.x, s.y, s.w, s.h, s.r || 0); g.fillStyle = gr; g.fill();
  const sh = g.createLinearGradient(s.x, s.y, s.x + s.w * 0.6, s.y + s.h * 0.5);
  sh.addColorStop(0, "rgba(160,200,215,0.06)"); sh.addColorStop(1, "rgba(160,200,215,0)");
  g.fillStyle = sh; g.fill();
}

// Cathode prints its screen in reading order; late narrative beats keep
// their authored times.
// The Build control: the order elements come on in, and how fast.
// order: "design" (the template's own times, and each element's Starts at),
// "rows" (top to bottom), "screens" (screen by screen), "together".
export const BUILD_SPEED = { fast: 0.5, normal: 1, slow: 1.8 };
function buildTimes(els, screens, b) {
  const map = new Map(), f = BUILD_SPEED[b.speed] || 1, order = b.order || "design";
  if (order === "design") { if (f !== 1) for (const e of els) map.set(e.id, e.at * f); return map; }
  if (order === "together") { for (const e of els) map.set(e.id, 0.3 * f); return map; }
  const scr = (e) => (ownerOf(screens, e) || { i: 0 }).i;
  const key = order === "screens" ? (e) => [scr(e), Math.round(e.y / 60), e.x] : (e) => [Math.round(e.y / 60), e.x, 0];
  const sorted = [...els].sort((a, c) => { const A = key(a), C = key(c); return A[0] - C[0] || A[1] - C[1] || A[2] - C[2]; });
  sorted.forEach((e, i) => map.set(e.id, (0.3 + i * 0.14) * f));
  return map;
}

function printTimes(els, L) {
  const map = new Map();
  if (!L.print) return map;
  const early = els.filter((e) => e.at < L.print.keepAfter);
  const sorted = [...early].sort((a, b) => Math.round(a.y / 90) - Math.round(b.y / 90) || a.x - b.x);
  sorted.forEach((e, i) => map.set(e.id, Math.round((L.print.start + i * L.print.step) * 12) / 12));
  return map;
}

// The Cathode tube: frame, header line, rules, prompt.
export const TUBE = { x: 40, y: 40, w: W - 80, h: H - 80 };
function terminalChrome(g, D, P, t, opts) {
  const c = { g, D, P, col: P.signal, lt: t, t };
  g.save();
  g.strokeStyle = P.dim; g.lineWidth = D.line.stroke;
  g.strokeRect(40, 40, W - 80, H - 80);
  g.lineWidth = D.line.hair;
  g.strokeRect(50, 50, W - 100, H - 100);
  g.fillStyle = P.signal; g.fillRect(50, 50, 22, 48);
  const title = String(opts.title || "").toUpperCase();
  say(c, "INTERFACE 2037", 92, 86, { size: 22, color: P.signal });
  say(c, "//  " + title, 92 + measure(c, "INTERFACE 2037", "data", 22) + 20, 86, { size: 22, color: P.dim });
  const tt = Math.floor(t);
  say(c, "T+" + pad(Math.floor(tt / 60), 3) + ":" + pad(tt % 60, 2), W - 92, 86, { size: 22, color: P.signal, align: "right" });
  dotted(g, P.dim, 50, 108, W - 50, 108, 12, 3);
  dotted(g, P.dim, 50, H - 92, W - 50, H - 92, 12, 3);
  const prompt = "> READY";
  say(c, prompt, 92, H - 58, { size: 22, color: P.signal });
  if (Math.floor(t * 1.9) % 2 === 0) { g.fillStyle = P.signal; g.fillRect(92 + measure(c, prompt, "data", 22) + 10, H - 76, 14, 22); }
  say(c, "MEM 64K   LINK OK   DECK 4", W - 92, H - 58, { size: 22, color: P.dim, align: "right" });
  g.restore();
}
// A pane: a ruled box on the character grid, its title printed inverted
// into the top rule.
function paneBox(g, D, P, s, t) {
  const c = { g, D, P, col: P.signal, lt: t, t };
  g.strokeStyle = hexA(P.dim, 0.85); g.lineWidth = D.line.hair;
  g.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
  if (s.title) {
    const label = " " + String(s.title).toUpperCase() + " ";
    const tw = measure(c, label, "data", 20);
    g.fillStyle = P.dim; g.fillRect(s.x + 12, s.y - 1, tw + 4, 26);
    say(c, label, s.x + 14, s.y + 18, { size: 20, color: P.bg });
  }
}

// The Siren wall: a title plate and an alert clock in the header, a faint
// crosshair grid behind the panels, a signed ruler along the foot.
export const WALL = { x: 0, y: 0, w: W, h: H };
function sirenChrome(g, D, P, t, opts) {
  const c = { g, D, P, col: P.signal, lt: t, t };
  g.save();
  // crosshair grid, one path
  const gp = new Path2D();
  for (let x = 112; x < W - 60; x += 96) for (let y = 156; y < 948; y += 96) { gp.moveTo(x - 6, y); gp.lineTo(x + 6, y); gp.moveTo(x, y - 6); gp.lineTo(x, y + 6); }
  g.strokeStyle = hexA(P.dim, 0.2); g.lineWidth = 1.5; g.stroke(gp);
  // header, left: a bar, the title plate (title over a rule, the wall's
  // name under it), a bar
  const title = String(opts.title || "").toUpperCase() || "OPERATIONS";
  const sub = "OPERATIONS WALL 01 · PRIMARY";
  const pw = Math.min(900, Math.max(measure(c, title, "display", 30), measure(c, sub, "data", 12)) + 44);
  g.fillStyle = P.signal; g.fillRect(64, 36, 10, 72);
  plateBox(g, P.signal, 84, 36, pw, 72, D.line);
  say(c, title, 106, 73, { role: "display", size: 30 });
  g.strokeStyle = hexA(P.signal, 0.8); g.lineWidth = D.line.hair;
  g.beginPath(); g.moveTo(98, 80.5); g.lineTo(84 + pw - 14, 80.5); g.stroke();
  say(c, sub, 84 + pw - 22, 97, { size: 12, color: P.dim, align: "right" });
  g.fillStyle = P.signal; g.fillRect(84 + pw + 10, 36, 10, 72);
  // header, right: time since the alert in a plate, hazard stripes before it
  const sec = String(Math.max(0, Math.floor(t))).padStart(6, "0").slice(-6);
  const clock = sec.slice(0, 3) + "," + sec.slice(3);
  const uw = measure(c, "SEC.", "display", 20), cw = measure(c, "000,000", "display", 30);
  const rw = Math.max(cw + uw + 10, measure(c, "TIME SINCE ALERT", "data", 14)) + 40, rx = W - 64 - rw;
  plateBox(g, P.signal, rx, 36, rw, 72, D.line);
  say(c, "TIME SINCE ALERT", rx + 20, 57, { size: 14, color: P.dim });
  g.strokeStyle = hexA(P.signal, 0.8); g.lineWidth = D.line.hair;
  g.beginPath(); g.moveTo(rx + 14, 64.5); g.lineTo(rx + rw - 14, 64.5); g.stroke();
  say(c, clock, rx + rw - 20 - uw - 8, 98, { role: "display", size: 30, align: "right" });
  say(c, "SEC.", rx + rw - 20, 98, { role: "display", size: 20, align: "right" });
  if (rx - 160 > 84 + pw + 40) {
    stripes(g, P.mark, rx - 136, 54, 112, 36, 14);
    g.strokeStyle = P.mark; g.lineWidth = D.line.hair; g.strokeRect(rx - 135.5, 54.5, 111, 35);
  }
  // foot: a signed ruler in green with orange figures, and a cursor that drifts
  const y0 = 972, x0 = 64, x1 = W - 64, mid = W / 2;
  const tk = new Path2D();
  tk.moveTo(x0, y0); tk.lineTo(x1, y0);
  for (let x = mid - 16 * 56; x <= x1; x += 16) if (x >= x0) { const big = Math.round(x - mid) % 80 === 0; tk.moveTo(x, y0); tk.lineTo(x, y0 + (big ? 14 : 6)); }
  g.strokeStyle = P.vector; g.lineWidth = D.line.hair; g.stroke(tk);
  for (let k = -11; k <= 11; k++) {
    const x = mid + k * 80; if (x < x0 + 10 || x > x1 - 10) continue;
    const s = k === 0 ? "±0" : (k > 0 ? "+" : "-") + String(Math.abs(k)).padStart(2, "0");
    say(c, s, x, y0 + 36, { size: 14, color: k === 0 ? P.signal : P.dim, align: "center" });
  }
  const cx = mid + Math.sin(t * 0.37) * 300 + Math.sin(t * 1.3) * 40;
  g.fillStyle = P.signal; g.beginPath(); g.moveTo(cx, y0 - 3); g.lineTo(cx - 8, y0 - 15); g.lineTo(cx + 8, y0 - 15); g.closePath(); g.fill();
  g.restore();
}
// A panel: a thin frame with bright corners; its title in a plate set
// across the top rule, a bar before it.
function sirenPane(g, D, P, s, t) {
  const c = { g, D, P, col: P.signal, lt: t, t };
  g.strokeStyle = hexA(P.dim, 0.75); g.lineWidth = D.line.hair;
  g.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
  const k = Math.min(22, s.w / 6, s.h / 6);
  g.strokeStyle = P.signal; g.lineWidth = D.line.rule;
  g.beginPath();
  g.moveTo(s.x, s.y + k); g.lineTo(s.x, s.y); g.lineTo(s.x + k, s.y);
  g.moveTo(s.x + s.w - k, s.y); g.lineTo(s.x + s.w, s.y); g.lineTo(s.x + s.w, s.y + k);
  g.moveTo(s.x + s.w, s.y + s.h - k); g.lineTo(s.x + s.w, s.y + s.h); g.lineTo(s.x + s.w - k, s.y + s.h);
  g.moveTo(s.x + k, s.y + s.h); g.lineTo(s.x, s.y + s.h); g.lineTo(s.x, s.y + s.h - k);
  g.stroke();
  if (s.title) {
    const label = String(s.title).toUpperCase();
    const tw = Math.min(measure(c, label, "display", 19), s.w - 120);
    g.fillStyle = P.signal; g.fillRect(s.x + 24, s.y - 15, 7, 30);
    g.fillStyle = P.bg; g.fillRect(s.x + 36, s.y - 15, tw + 32, 30);
    plateBox(g, P.signal, s.x + 36, s.y - 15, tw + 32, 30, D.line, 5);
    say(c, label, s.x + 52, s.y + 9, { role: "display", size: 19 });
  }
}

// opts: { dialect, device, fields, data, images, wall, outro, duration,
//         title, scale, transparent, noPower }
export function renderScene(g, project, t, opts) {
  const D = DIALECTS[opts.dialect] || DIALECTS.mission;
  const cath = opts.dialect === "cathode", siren = opts.dialect === "siren";
  // one display divided into panes (Cathode's tube, Siren's wall) rather
  // than separate screens that each power on
  const one = !!(DEVICES[opts.dialect] || {}).one, FRAME = siren ? WALL : TUBE;
  const dev = opts.device || {};
  const P = paletteOf(opts.dialect, dev);
  const scale = opts.scale || 1;
  g.setTransform(scale, 0, 0, scale, 0, 0);
  g.globalAlpha = 1;
  // transparent: no backdrop and no hardware, only the screens' content
  if (opts.transparent) g.clearRect(0, 0, W, H);
  else { g.fillStyle = P.bg; g.fillRect(0, 0, W, H); }
  const txt0 = resolver(opts.fields || {}, opts.data);
  const txt = D.type.upper ? (s) => upper(txt0(s)) : txt0;
  const image = (slot) => (opts.images && opts.images[slot]) || null;
  const rem = opts.outro ? opts.duration - t : null;
  const screens = deviceScreens(opts.dialect, dev).map((s) => ({ ...s, r: one || s.clear ? 0 : cornerOf(D, s.w, s.h, 1) }));
  const clear = screens.some((s) => s.clear);
  const els = project.elements.filter((e) => !e.off && !e.hidden && MODULES[e.type]);
  const printed = printTimes(els, D.layout || {});
  const built = buildTimes(els, screens, opts.build || {});

  // power: Mission screens come on one after another; the Cathode tube once
  const onAt = (i) => (opts.noPower ? -10 : one ? 0.1 : 0.15 + i * 0.16);
  const pw = screens.map((s, i) => powerOf(t - onAt(one ? 0 : i), rem));
  const tubeP = pw[0] || powerOf(t, rem);

  // taking turns: which set each screen shows now (see devices.js). A
  // switching screen collapses to a line and opens again on the next set,
  // with that set's own glass (Mission) or title (Cathode).
  const setOf = (e) => (e.sets && e.sets[opts.dialect] != null ? e.sets[opts.dialect] : null);
  const nSets = clear ? 0 : els.reduce((m, e) => (setOf(e) != null ? Math.max(m, setOf(e) + 1) : m), 0);
  // what each set shows, so two screens never show the same kind at once.
  // An empty set (a layout's placeholder) is skipped: that screen stays put.
  // (title cards never clash: their words differ)
  const kinds = Array.from({ length: nSets }, () => []);
  for (const e of els) { const k = setOf(e); if (k != null && k < nSets) kinds[k].push(e.type === "titlecard" ? "*" + e.id : e.type + ":" + (e.props.shape || e.props.kind || "")); }
  const kindOf = kinds.map((a) => (a.some((x) => x[0] === "*") ? null : a.sort().join("+")));
  const tn = nSets ? turns(screens.map((s, i) => { const l = setsOnScreen(nSets, screens.length, i); const f = l.filter((k) => kinds[k].length); return f.length ? f : l; }), kindOf, t, dev.hold ?? HOLD_DEFAULT) : [];
  const sh = screens.map((s, i) => (!nSets ? null
    : opts.pin && opts.pin[i] != null ? { set: opts.pin[i], since: null, k: 1, count: 2, turn: tn[i].turn }
    : tn[i]));
  screens.forEach((s, i) => {
    const q = sh[i]; if (!q || q.set < 0) return;
    if (!one && !(dev.screens[i] || {}).picked && dev.setTones && dev.setTones[q.set]) s.tone = dev.setTones[q.set];
    if (one && dev.setTitles && q.count > 1) s.title = dev.setTitles[q.set] || "";
    if (q.k < 1) pw[i] = { ...pw[i], h: Math.min(pw[i].h, q.k * q.k), swap: true };
  });
  const hiddenIds = new Set();

  // ---- hardware
  if (!clear) {
    if (one) {
      if (!opts.transparent) {
        g.save();
        const r = raster(FRAME, tubeP);
        g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
        g.globalAlpha = tubeP.warm * (tubeP.on ? 1 : 0);
        if (siren) sirenChrome(g, D, P, t, opts); else terminalChrome(g, D, P, t, opts);
        g.restore();
        lineFlash(g, P, FRAME, tubeP);
      }
    } else if (!opts.transparent) {
      if (dev.console) {
        const pad = 22;
        const bank = { x: Math.min(...screens.map((b) => b.x)) - pad, y: Math.min(...screens.map((b) => b.y)) - pad };
        bank.w = Math.max(...screens.map((b) => b.x + b.w)) + pad - bank.x;
        bank.h = Math.max(...screens.map((b) => b.y + b.h)) + pad - bank.y;
        const lit = Math.max(...pw.map((p) => p.warm * (p.on ? 1 : 0)));
        consoleChrome(g, D, P, t, { ...opts, title: (opts.fields && opts.fields.title) ? txt(opts.fields.title) : opts.title }, bank, screens, lit);
      } else housing(g, P);
    }
    // the screens themselves
    screens.forEach((s, i) => {
      const p = pw[i];
      if (one) {
        if (p.h > 0.5) { g.save(); g.globalAlpha = p.warm; (siren ? sirenPane : paneBox)(g, D, P, s, t); g.restore(); }
        return;
      }
      blackGlass(g, s);
      if (!p.on) return;
      g.save();
      const r = raster(s, p);
      rrect(g, s.x, s.y, s.w, s.h, s.r); g.clip();
      g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
      g.globalAlpha = p.warm;
      glassFace(g, D, P, s);
      if (s.title && p.h > 0.9) {
        const c = { g, D, P, col: P.signal, lt: t, t };
        say(c, String(txt(s.title)), s.x + 40, s.y + 44, { size: 15, color: hexA(P.signal, 0.75) });
      }
      g.restore();
      lineFlash(g, P, s, p);
    });
  }

  // ---- content, each element inside its own screen or pane
  for (const el of els) {
    const mod = MODULES[el.type];
    for (const k in mod.props) if (!(k in el.props)) el.props[k] = mod.props[k];
    const seed = el.seed ?? (el.seed = seedOf(el.id));
    const own = ownerOf(screens, el) || screens[0];
    // an element of a set shows only while its screen shows that set
    const set = setOf(el), q = set != null && set % screens.length === own.i ? sh[own.i] : null;
    if (q && q.set !== set) { hiddenIds.add(el.id); continue; }
    const p = clear ? powerOf(10, rem) : pw[own.i];
    if (!p.on) continue;
    const ready = clear || opts.noPower ? 0 : onAt(one ? 0 : own.i) + READY;
    const at0 = built.has(el.id) ? built.get(el.id) : printed.has(el.id) ? printed.get(el.id) : el.at;
    const at = Math.max(at0, ready);
    // after a switch the set builds again, quickly, from the moment it came on
    const lt = q && q.since != null ? q.since - 0.3 - Math.min(1.4, (el.at || 0) * 0.4) : t - at;
    let a = appear(D, lt, seed) * p.warm;
    if (a <= 0) continue;
    g.save();
    if (!clear) {
      g.beginPath();
      if (own.r) g.roundRect(own.x, own.y, own.w, own.h, own.r); else g.rect(own.x, own.y, own.w, own.h);
      g.clip();
      if (p.h < 0.999 || p.w < 0.999) { const r = raster(one && !p.swap ? FRAME : own, p); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); }
    }
    g.translate(el.x, el.y);
    g.globalAlpha = a;
    g.lineCap = "butt"; g.lineJoin = "miter";
    const c = {
      // dense elements (scaleText) shrink their type when placed smaller than designed
      g, D, P, el, w: el.w, h: el.h, lt, t, a, seed, turn: q ? q.turn || 0 : 0, ts: mod.scaleText ? Math.max(0.55, Math.min(1, el.w / mod.w, el.h / mod.h)) : 1,
      wall: opts.wall, data: opts.data, txt, image,
      col: P[el.color] || P[mod.color] || P.signal,
      // the screen's left and right edge in the element's own units: text
      // that would run past them shrinks to fit (see say in modules.js)
      room: clear ? null : { lo: own.x - el.x + 6, hi: own.x + own.w - el.x - 6, base: g.getTransform() },
    };
    try { mod.draw(c); } catch (e) { if (!el.__err) { el.__err = 1; console.error(el.type, e); } }
    g.restore();
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  // what the surface pass treats as glass: Mission's screens (each with its
  // own glow), or the whole Cathode tube
  const glassOf = clear ? [{ x: 0, y: 0, w: W, h: H, r: 0, fx: { glow: 1, tube: 1, noise: 1 }, id: "s0" }]
    // Cathode "Fill" (the default): the glass runs to the edges of the frame,
    // so the terminal never floats in black; "Black" keeps the margin dark
    : one ? [{ ...(cath && dev.backdrop === "black" ? TUBE : { x: 0, y: 0, w: W, h: H }), r: 0, fx: { glow: 1, tube: 1, noise: 1 }, id: "tube" }]
    : screens.map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h, r: s.r, fx: { glow: s.glow, tube: 1, noise: 1 }, id: s.id }));
  return { screens: glassOf, device: screens, hiddenIds };
}
