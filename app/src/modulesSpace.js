// Modules for the space screens: the Deep Space Network's antennas, an
// orrery, the aurora oval, the Kp index and a satellite sky plot. Data
// comes from c.data (see live.js); style from the dialect.

import { def, say, measure, fit, stepT, cross, dotted, plateBox, setFont, LIBRARY_ORDER } from "./modules.js";
import { clamp, hexA, easeOut, lerp, hash1 } from "./util.js";
import { LAND } from "./earth.js";
import { subsolar } from "./astro.js";

const box = (c) => c.D.shape.pane === "box";
const TAU = Math.PI * 2;

// --------------------------------------------------- deep space network
// One column per complex. Each dish: a small dish glyph tipped to its real
// elevation, the spacecraft it talks to, the downlink rate and light time,
// and pulses running down the link while it is live.
function dishGlyph(g, x, y, s, el, col, lw) {
  // pointing direction: 0° el = horizon (to the right), 90° = straight up
  const a = -(Math.max(5, Math.min(90, el)) * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a);
  g.strokeStyle = col; g.lineWidth = lw;
  g.beginPath();
  // pedestal and base
  g.moveTo(x, y); g.lineTo(x - s * 0.26, y + s * 0.5); g.moveTo(x, y); g.lineTo(x + s * 0.26, y + s * 0.5);
  g.moveTo(x - s * 0.36, y + s * 0.5); g.lineTo(x + s * 0.36, y + s * 0.5);
  // the bowl: a shallow arc, concave toward where it points
  const r = s * 0.62, cx = x + dx * r * 0.82, cy = y + dy * r * 0.82, back = Math.atan2(-dy, -dx);
  g.moveTo(cx + Math.cos(back - 0.78) * r, cy + Math.sin(back - 0.78) * r);
  g.arc(cx, cy, r, back - 0.78, back + 0.78);
  // feed on a tripod at the focus
  const fx = x + dx * s * 0.46, fy = y + dy * s * 0.46;
  g.moveTo(cx + Math.cos(back - 0.62) * r, cy + Math.sin(back - 0.62) * r); g.lineTo(fx, fy);
  g.lineTo(cx + Math.cos(back + 0.62) * r, cy + Math.sin(back + 0.62) * r);
  g.stroke();
}
def("dsn", {
  label: "Deep Space Network", group: "Space live", w: 1600, h: 560, color: "signal", scaleText: true,
  props: {},
  fields: [],
  draw(c) {
    const { g, w, h, P, D, lt } = c;
    const t = stepT(c, lt), d = c.data.dsn;
    if (!d) return;
    // on a narrow screen, one ground station at a time, taking turns
    const narrow = w / (d.sites.length || 3) < 420, CYC = 9;
    const shown = narrow ? [d.sites[Math.floor(t / CYC) % d.sites.length]] : d.sites;
    const tt = narrow ? (t < CYC ? t : t % CYC) : t;
    const cols = shown.length || 3, cw = w / cols;
    shown.forEach((site, i) => {
      const x0 = i * cw + (i ? 24 : 0), x1 = (i + 1) * cw - (narrow ? 0 : 24);
      const k = clamp((tt - i * 0.25) / 0.6);
      if (k <= 0) return;
      const nameW = say(c, site.name.toUpperCase(), x0, 30, { role: "display", size: fit(c, site.name.toUpperCase(), "display", 26, x1 - x0), color: c.col });
      const ll = `${Math.abs(site.lat).toFixed(1)}°${site.lat >= 0 ? "N" : "S"} ${Math.abs(site.lon).toFixed(1)}°${site.lon >= 0 ? "E" : "W"}`;
      // coordinates only when they fit beside the name
      if (nameW + measure(c, ll, "data", 13) + 16 < x1 - x0) say(c, ll, x1, 30, { size: 13, color: P.dim, align: "right" });
      if (box(c)) dotted(g, P.dim, x0, 48, x1, 48); else { g.strokeStyle = hexA(P.dim, 0.6); g.lineWidth = D.line.hair; g.beginPath(); g.moveTo(x0, 48.5); g.lineTo(x0 + (x1 - x0) * easeOut(k), 48.5); g.stroke(); }
      const rows = site.dishes.slice(0, 5), rh = Math.min(96, (h - 70) / 5);
      rows.forEach((dish, j) => {
        if (tt < 0.4 + i * 0.25 + j * 0.12) return;
        const y = 70 + j * rh, on = !!dish.target;
        const col = on ? c.col : hexA(P.dim, 0.7);
        dishGlyph(g, x0 + 22, y + rh * 0.36, 34, dish.el || 90, col, D.line.stroke);
        say(c, dish.name.replace("DSS", "DSS "), x0 + 56, y + 22, { size: 15, color: on ? c.col : P.dim });
        say(c, `AZ ${Math.round(dish.az)}°  EL ${Math.round(dish.el)}°`, x1, y + 22, { size: 12, color: P.dim, align: "right" });
        const tx = x0 + 56, tw = x1 - tx;
        if (on) {
          const name = String(dish.target).toUpperCase();
          say(c, name, tx, y + 46, { size: fit(c, name, "data", 17, tw), color: P.signal });
          say(c, `${dish.band ? dish.band + " BAND  " : ""}${dish.rate || ""}`, tx, y + 68, { size: 12, color: P.dim });
          say(c, `LIGHT ${dish.light}`, x1, y + 68, { size: 12, color: P.dim, align: "right" });
          // downlink pulses: little packets running along the link
          const ly = y + rh - 14;
          g.fillStyle = hexA(c.col, 0.25); g.fillRect(tx, ly, tw, 1);
          const sp = 0.25 + clamp(Math.log10((dish.down || 10) + 1) / 8) * 0.6;
          for (let q = 0; q < 6; q++) {
            const f = ((t * sp + q / 6 + hash1(j + i * 7)) % 1);
            const px = x1 - f * tw;
            g.fillStyle = hexA(c.col, 0.9 * (1 - f * 0.6));
            g.fillRect(box(c) ? Math.round(px / 12) * 12 : px, ly - (box(c) ? 3 : 1.5), box(c) ? 9 : 14, box(c) ? 6 : 3);
          }
        } else {
          say(c, (dish.activity || "IDLE").toUpperCase().slice(0, 34), tx, y + 46, { size: 13, color: P.dim });
        }
      });
    });
  },
});

// ------------------------------------------------------------- orrery
// Top-down, slightly tilted, distances on a log scale so the inner
// planets stay readable next to Neptune. Planets sit at today's positions.
def("orrery", {
  label: "Orrery", group: "Space live", w: 960, h: 820, color: "vector",
  props: { tilt: 0.62 },
  fields: [{ key: "tilt", label: "Tilt", kind: "range", min: 0.3, max: 1, step: 0.02, def: 0.62 }],
  draw(c) {
    const { g, w, h, P, D, el, lt } = c;
    const t = stepT(c, lt), d = c.data.planets;
    if (!d) return;
    const Pl = d.P, cx = w / 2, cy = h / 2, R = Math.min(w / 2, h / 2 / (+el.props.tilt || 0.62)) - 30, ty = +el.props.tilt || 0.62;
    const sc = (r) => (Math.log(1 + r * 4) / Math.log(1 + 30.2 * 4)) * R; // log scale: inner planets get room
    const pos = (p) => { const r = sc(p.r), a = Math.atan2(p.y, p.x); return [cx + Math.cos(a) * r, cy - Math.sin(a) * r * ty]; };
    const names = Object.keys(Pl);
    names.forEach((n, i) => {
      const p = Pl[n], k = easeOut(clamp((t - i * 0.12) / 0.8));
      if (k <= 0) return;
      const r = sc(p.a);
      g.strokeStyle = hexA(n === "Earth" ? c.col : P.dim, n === "Earth" ? 0.8 : 0.5); g.lineWidth = D.line.hair;
      if (box(c)) { g.setLineDash([3, 9]); }
      g.beginPath(); g.ellipse(cx, cy, r, r * ty, 0, -Math.PI / 2, -Math.PI / 2 + TAU * k); g.stroke();
      g.setLineDash([]);
    });
    // the Sun
    const sr = box(c) ? 10 : 7;
    if (box(c)) { g.fillStyle = c.col; g.fillRect(cx - sr, cy - sr, sr * 2, sr * 2); }
    else { const gr = g.createRadialGradient(cx, cy, 0, cx, cy, sr * 3.2); gr.addColorStop(0, hexA(P.signal, 1)); gr.addColorStop(0.35, hexA(P.signal, 0.7)); gr.addColorStop(1, hexA(P.signal, 0)); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, sr * 3.2, 0, TAU); g.fill(); }
    if (t < 1.2) return;
    // Earth to Mars: the line a transfer would take
    const [ex, ey] = pos(Pl.Earth), [mx, my] = pos(Pl.Mars);
    g.strokeStyle = hexA(P.mark, 0.7); g.lineWidth = D.line.hair; g.setLineDash([6, 6]);
    g.beginPath(); g.moveTo(ex, ey); g.lineTo(mx, my); g.stroke(); g.setLineDash([]);
    // a slow sweep from the Sun; planets brighten as it passes
    const sweep = (t * 0.25) % TAU;
    if (!box(c)) {
      // drawn in the orbit plane (squashed by the tilt), the same space as
      // the arm, so the glow's leading edge stays on the arm at every angle
      const gr = g.createConicGradient ? g.createConicGradient(-sweep, 0, 0) : null;
      if (gr) {
        gr.addColorStop(0, hexA(c.col, 0.16)); gr.addColorStop(0.08, hexA(c.col, 0)); gr.addColorStop(1, hexA(c.col, 0));
        g.save(); g.translate(cx, cy); g.scale(1, ty); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.restore();
      }
    }
    g.strokeStyle = hexA(c.col, 0.55); g.lineWidth = D.line.hair;
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(-sweep) * R, cy + Math.sin(-sweep) * R * ty); g.stroke();
    // one planet at a time gets a callout, taking turns
    const CYC = 6, fi = Math.floor(t / CYC) % names.length, ft = t % CYC;
    const big = Math.min(w, h) > 520 ? 1 : 0.8;
    names.forEach((n, i) => {
      if (t < 1.2 + i * 0.1) return;
      const p = Pl[n], [x, y] = pos(p), earth = n === "Earth";
      // the last 40 days of travel, as a fading trail along its orbit
      const a0 = Math.atan2(p.y, p.x), rr = sc(p.r), da = (40 / 365.25) * TAU / Math.pow(p.a, 1.5);
      g.strokeStyle = hexA(earth ? P.mark : c.col, 0.7); g.lineWidth = D.line.stroke;
      g.beginPath(); for (let q = 0; q <= 12; q++) { const aa = a0 - da * q / 12; const X = cx + Math.cos(aa) * rr, Y = cy - Math.sin(aa) * rr * ty; if (q) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke();
      const near = Math.abs(((Math.atan2(-(y - cy) / ty, x - cx) + sweep + TAU * 2) % TAU)) < 0.35 ? 1.6 : 1;
      const s = (earth ? 11 : 8 + Math.min(6, Math.sqrt(p.a) * 1.4)) * big * near;
      if (box(c)) { g.fillStyle = earth ? P.mark : c.col; g.fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s); }
      else { g.fillStyle = earth ? P.mark : c.col; g.beginPath(); g.arc(x, y, s / 2, 0, TAU); g.fill(); }
      const rt = x > cx + R * 0.55;
      say(c, n.toUpperCase(), rt ? x - 14 : x + 14, y - 10, { size: 17 * big, color: earth ? P.mark : P.signal, align: rt ? "right" : "left" });
      if (!earth && t > 2) say(c, `${p.dist.toFixed(2)} AU`, rt ? x - 14 : x + 14, y + 12, { size: 13 * big, color: P.dim, align: rt ? "right" : "left" });
      if (i === fi && t > 2.5) {
        // focus ring and a callout that types out in the top-left corner
        const k = easeOut(clamp(ft / 0.5));
        g.strokeStyle = P.mark; g.lineWidth = D.line.mark;
        if (box(c)) g.strokeRect(x - 16, y - 16, 32, 32); else { g.beginPath(); g.arc(x, y, 14 + (1 - k) * 30, 0, TAU); g.stroke(); }
        const lines = [n.toUpperCase(), `FROM SUN    ${p.r.toFixed(2)} AU`, earth ? "HOME" : `FROM EARTH  ${p.dist.toFixed(2)} AU`, `LIGHT TIME  ${earth ? "0 MIN" : p.light < 60 ? p.light.toFixed(1) + " MIN" : (p.light / 60).toFixed(2) + " H"}`, `YEAR  ${(Math.pow(p.a, 1.5)).toFixed(2)} Y`];
        const cs = Math.max(0, (ft - 0.3) * 40);
        let used = 0;
        lines.forEach((L, j) => { const shown = L.slice(0, Math.max(0, Math.floor(cs - used))); used += L.length; if (shown) say(c, shown, 0, 40 + j * 30 * big + (j ? 14 : 0), { size: (j ? 15 : 30) * big, role: j ? "data" : "display", color: j ? P.signal : P.mark }); });
        g.strokeStyle = hexA(P.mark, 0.5 * k); g.lineWidth = D.line.hair; g.setLineDash([4, 6]);
        g.beginPath(); g.moveTo(x, y); g.lineTo(lerp(x, 160, k), lerp(y, 52, k)); g.stroke(); g.setLineDash([]);
      }
    });
    // vernal equinox direction and the date
    g.strokeStyle = hexA(P.dim, 0.7); g.lineWidth = D.line.hair;
    g.beginPath(); g.moveTo(cx + R - 18, cy); g.lineTo(cx + R + 6, cy); g.stroke();
    say(c, "EQX 0°", cx + R + 6, cy - 10, { size: 13, color: P.dim, align: "right" });
    say(c, "HELIOCENTRIC  ·  " + d.date, 0, h - 8, { size: 14, color: P.dim });
  },
});

// ------------------------------------------------------- aurora oval
// North polar view out to 40°N with local midnight at the bottom; dots are
// the forecast chance of seeing aurora (NOAA OVATION), brighter = likelier.
function polarXY(cx, cy, R, lat, lon, rot) {
  const r = ((90 - lat) / 50) * R, a = ((lon + rot) * Math.PI) / 180;
  return [cx + Math.sin(a) * r, cy + Math.cos(a) * r];
}
def("aurora", {
  label: "Aurora oval", group: "Space live", w: 760, h: 760, color: "vector",
  props: {},
  fields: [],
  draw(c) {
    const { g, w, h, P, D, lt } = c;
    const t = stepT(c, lt), d = c.data.spacewx;
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 28;
    // rotate so the Sun is at the top (noon up, midnight down)
    const ss = subsolar(new Date()), rot = 180 - ss.lon;
    const k = easeOut(clamp(t / 1));
    g.strokeStyle = hexA(P.dim, 0.45); g.lineWidth = D.line.hair;
    g.beginPath();
    for (const lat of [80, 70, 60, 50]) { const r = ((90 - lat) / 50) * R * k; g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, TAU); }
    g.stroke();
    g.strokeStyle = hexA(P.dim, 0.7); g.beginPath(); g.arc(cx, cy, R * k, 0, TAU); g.stroke();
    if (t < 0.6) return;
    // coastlines
    g.strokeStyle = hexA(c.col, 0.55); g.lineWidth = D.line.hair;
    g.beginPath();
    for (const ring of LAND) {
      let pen = false;
      for (const [lon, lat] of ring) {
        if (lat < 38) { pen = false; continue; }
        const [x, y] = polarXY(cx, cy, R, lat, lon, rot);
        if (pen) g.lineTo(x, y); else g.moveTo(x, y);
        pen = true;
      }
    }
    g.stroke();
    if (t < 1.2) return;
    // the oval: three brightness bands, one fill each
    const bands = [new Path2D(), new Path2D(), new Path2D()], dot = box(c) ? 5 : 3.2;
    const kp = d ? +d.kpNow : 2;
    for (let lat = 41; lat <= 89; lat += 1) for (let lon = 0; lon < 360; lon += lat > 75 ? 4 : 2) {
      let v;
      if (d && d.aurora) v = d.aurora.grid[(lat + 90) * 360 + lon];
      else { const mlt = ((lon + rot) % 360) / 360 * TAU, mid = 67 - kp * 2.1 - 3 * Math.cos(mlt); v = 60 * Math.exp(-(((lat - mid) / (3 + kp * 0.5)) ** 2)) * (0.6 + 0.4 * Math.cos(mlt)); }
      if (v < 4) continue;
      const b = v > 40 ? 2 : v > 15 ? 1 : 0;
      const [x, y] = polarXY(cx, cy, R, lat, lon, rot);
      bands[b].rect(x - dot / 2, y - dot / 2, dot, dot);
    }
    const reveal = clamp((t - 1.2) / 0.8);
    [0.3, 0.6, 1].forEach((a, i) => { g.fillStyle = hexA(i === 2 ? P.signal : c.col, a * reveal); g.fill(bands[i]); });
    // labels
    say(c, "NOON", cx, cy - R - 8, { size: 11, color: P.dim, align: "center" });
    say(c, "MIDNIGHT", cx, cy + R + 20, { size: 11, color: P.dim, align: "center" });
    g.strokeStyle = P.mark; g.lineWidth = D.line.mark;
    g.beginPath(); cross(g, cx, cy, 7, "+"); g.stroke();
    if (d && d.aurora && d.aurora.time) say(c, "FORECAST " + d.aurora.time.slice(11, 16) + "Z", 0, h - 4, { size: 12, color: P.dim });
  },
});

// --------------------------------------------------------- Kp history
def("kpbars", {
  label: "Kp index", group: "Space live", w: 860, h: 300, color: "signal",
  props: { label: "PLANETARY K INDEX  ·  7 DAYS" },
  fields: [{ key: "label", label: "Label" }],
  draw(c) {
    const { g, w, h, P, D, el, lt } = c;
    const t = stepT(c, lt), d = c.data.spacewx;
    if (!d) return;
    const list = d.kp, top = 34, bot = h - 26, ch = bot - top;
    say(c, c.txt(el.props.label), 0, 16, { size: 13, color: P.dim });
    g.strokeStyle = hexA(P.dim, 0.5); g.lineWidth = D.line.hair;
    g.beginPath();
    for (const k of [0, 3, 6, 9]) { const y = bot - (k / 9) * ch; g.moveTo(28, y); g.lineTo(w, y); }
    g.stroke();
    for (const k of [0, 3, 6, 9]) say(c, String(k), 20, bot - (k / 9) * ch + 4, { size: 11, color: P.dim, align: "right" });
    // the storm line, Kp 5 (G1)
    const y5 = bot - (5 / 9) * ch;
    g.strokeStyle = hexA(P.mark, 0.8); g.setLineDash([5, 5]); g.beginPath(); g.moveTo(28, y5); g.lineTo(w, y5); g.stroke(); g.setLineDash([]);
    say(c, "G1", w, y5 - 6, { size: 11, color: P.mark, align: "right" });
    const n = list.length, bw = (w - 36) / Math.max(1, n);
    const shown = Math.floor(n * clamp(t / 1.4));
    const bars = [new Path2D(), new Path2D(), new Path2D()];
    for (let i = 0; i < shown; i++) {
      const v = list[i].kp, bh = Math.max(2, (v / 9) * ch);
      const b = v >= 5 ? 2 : v >= 4 ? 1 : 0;
      bars[b].rect(36 + i * bw + 1, bot - bh, Math.max(1, bw - 2), bh);
      if (i % 8 === 0) say(c, new Date(list[i].t).toUTCString().slice(5, 11).toUpperCase(), 36 + i * bw, h - 4, { size: 10, color: P.dim });
    }
    g.fillStyle = hexA(c.col, 0.45); g.fill(bars[0]);
    g.fillStyle = hexA(c.col, 0.95); g.fill(bars[1]);
    g.fillStyle = box(c) ? P.signal : P.mark; g.fill(bars[2]);
  },
});

// ----------------------------------------------------------- sky plot
// The sky over the place as a polar plot: horizon at the rim, zenith at the
// center, north up. The next visible passes are drawn as tracks (bright
// while the satellite is sunlit in a dark sky); every tracked satellite
// above the horizon now is a small dot.
def("skydome", {
  label: "Satellite sky", group: "Space live", w: 760, h: 760, color: "vector",
  props: { tracks: 3 },
  fields: [{ key: "tracks", label: "Passes drawn", kind: "number", min: 0, max: 6, step: 1 }],
  draw(c) {
    const { g, w, h, P, D, el, lt } = c;
    const t = stepT(c, lt), d = c.data.passes;
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) / 2 - 34;
    const xy = (az, elv) => { const r = ((90 - elv) / 90) * R, a = (az * Math.PI) / 180; return [cx + Math.sin(a) * r, cy - Math.cos(a) * r]; };
    const k = easeOut(clamp(t / 1));
    g.strokeStyle = hexA(P.dim, 0.5); g.lineWidth = D.line.hair;
    g.beginPath();
    for (const e of [60, 30]) { const r = ((90 - e) / 90) * R * k; g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, TAU); }
    for (let a = 0; a < 360; a += 45) { const [x, y] = xy(a, 0); g.moveTo(cx, cy); g.lineTo(cx + (x - cx) * k, cy + (y - cy) * k); }
    g.stroke();
    g.strokeStyle = hexA(c.col, 0.8); g.lineWidth = D.line.rule; g.beginPath(); g.arc(cx, cy, R * k, 0, TAU); g.stroke();
    for (const [lbl, a] of [["N", 0], ["E", 90], ["S", 180], ["W", 270]]) { const [x, y] = xy(a, -9); say(c, lbl, x, y + 5, { size: 14, color: c.col, align: "center" }); }
    for (const e of [30, 60]) { const [x, y] = xy(0, e); say(c, e + "°", x + 4, y - 4, { size: 10, color: P.dim }); }
    if (!d || t < 1) return;
    // tracks of the next passes
    const n = Math.min(+el.props.tracks || 0, d.list.length);
    for (let i = n - 1; i >= 0; i--) {
      const p = d.list[i], tr = p.track, show = Math.floor(tr.length * clamp((t - 1 - i * 0.3) / 1.2));
      if (show < 2) continue;
      for (const lit of [false, true]) {
        g.strokeStyle = lit ? (i === 0 ? P.mark : c.col) : hexA(c.col, 0.45);
        g.lineWidth = lit ? D.line.mark : D.line.rule;
        if (!lit) g.setLineDash([4, 6]);
        g.beginPath();
        let pen = false;
        for (let j = 0; j < show; j++) {
          const [az, elv, vis] = tr[j];
          if (vis !== lit && !(lit === false)) { pen = false; continue; }
          const [x, y] = xy(az, elv);
          if (pen) g.lineTo(x, y); else g.moveTo(x, y);
          pen = true;
        }
        g.stroke(); g.setLineDash([]);
      }
      const [x0, y0] = xy(tr[0][0], tr[0][1]);
      say(c, p.name, x0 + 8, y0 - 6, { size: 12, color: i === 0 ? P.mark : P.signal });
      // a marker runs along the first pass to show which way it goes
      if (i === 0 && show === tr.length) {
        const f = (t * 0.25) % 1, q = tr[Math.floor(f * (tr.length - 1))];
        const [mx, my] = xy(q[0], q[1]);
        g.strokeStyle = P.mark; g.lineWidth = D.line.mark; g.beginPath(); cross(g, mx, my, 8, "x"); g.stroke();
      }
    }
    // satellites up there right now
    if (t > 2.2) {
      const now = d.now ? d.now() : [];
      const dots = new Path2D(), s = box(c) ? 4 : 3;
      for (const q of now) { const [x, y] = xy(q.az, q.el); dots.rect(x - s / 2, y - s / 2, s, s); }
      g.fillStyle = hexA(P.signal, 0.75); g.fill(dots);
      say(c, `${now.length} ABOVE THE HORIZON`, 0, h - 4, { size: 12, color: P.dim });
    }
  },
});

LIBRARY_ORDER.push("dsn", "orrery", "aurora", "kpbars", "skydome");

// ---------------------------------------------------------- title card
// One big wide word on the glass with a small code above it, like the
// lettered screens on the ship's computer wall ("MRN: 80-EJ" over "ATM").
// Useful as a stream card: BRB, LIVE, a channel tag.
// a code in the film's manner: three letters, two figures, two letters
const LET = "ABCDEFGHJKLMNPRSTUVWXZ";
function madeCode(n) {
  const r = (i) => hash1(n * 1.31 + i * 9.7);
  const L = (i) => LET[Math.floor(r(i) * LET.length)];
  return `${L(1)}${L(2)}${L(3)}: ${10 + Math.floor(r(4) * 89)}-${L(5)}${L(6)}`;
}
def("titlecard", {
  label: "Title card", group: "Text", w: 600, h: 600, color: "signal",
  props: { word: "ATM", code: "MRN: 80-EJ" },
  fields: [
    { key: "word", label: "Word", tip: "Several words separated by spaces take turns: a new one each time the card comes up" },
    { key: "code", label: "Code above", tip: "Leave blank for a made-up code; several codes separated by commas go with the words in order" },
  ],
  draw(c) {
    const { w, h, P, el, lt, seed } = c, p = el.props;
    const t = stepT(c, lt);
    const words = String(c.txt(p.word) || "").toUpperCase().split(/[\s,]+/).filter(Boolean);
    const pick = words.length > 1 ? Math.floor(hash1(seed * 0.013 + (c.turn || 0) * 7.77) * words.length) : 0;
    const word = words[pick] || "";
    const codes = String(c.txt(p.code) || "").toUpperCase().split(",").map((x) => x.trim()).filter(Boolean);
    const code = codes.length ? codes[pick % codes.length] : madeCode(seed + pick * 31 + (c.turn || 0));
    const x = w * 0.1, size = fit(c, word, "display", h * 0.42, w * 0.8);
    const base = h * 0.5 + size * 0.36;
    if (code && t > 0.05) {
      const n = Math.floor(clamp((t - 0.05) / 0.5) * code.length);
      say(c, code.slice(0, n), x + 2, base - size * 0.95, { size: Math.max(12, size * 0.2), color: P.dim });
    }
    if (t > 0.35) say(c, word, x, base, { role: "display", size, color: c.col, alpha: clamp((t - 0.35) / 0.25) });
    // Siren boxes the word in its double-outlined plate
    if (t > 0.35 && c.D.shape.label === "plate" && word) {
      const { px } = setFont(c, "display", size), ww = measure(c, word, "display", size), m = px * 0.16;
      plateBox(c.g, c.col, x - m, base - px * 0.9 - m, ww + m * 2, px * 0.9 + m * 2, c.D.line, Math.max(6, px * 0.08));
    }
  },
});

// -------------------------------------------------------- number table
// Columns of figures under a rule, the way the ship's computer lists its
// telemetry: a short block above, a dense table below. Figures are seeded
// and a few change now and then, so the screen is never quite still.
def("numtable", {
  label: "Number table", group: "Data", w: 600, h: 600, color: "signal",
  props: { rows: 18, note: "" },
  fields: [
    { key: "rows", label: "Rows", kind: "number", min: 6, max: 30, step: 1 },
    { key: "note", label: "Note above", tip: "A line of text above the figures; blank for none" },
  ],
  draw(c) {
    const { g, w, h, P, D, el, lt, seed } = c, p = el.props;
    const t = stepT(c, lt);
    const body = clamp(Math.round(+p.rows || 18), 6, 30), head = Math.max(3, Math.round(body / 3));
    const note = String(c.txt(p.note) || "").toUpperCase();
    const lines = body + head + (note ? 2 : 0) + 1.5;
    const rh = h / lines, size = rh * 0.7;
    const r = (i) => hash1(i * 7.13 + seed * 0.37);
    // every so often a few cells roll over to new figures
    const tick = Math.floor(t * 1.5);
    const num = (i, digits) => {
      const roll = r(i * 3 + 1) < 0.12 ? tick : 0;
      return String(Math.floor(r(i + roll * 101) * 10 ** digits)).padStart(digits, "0");
    };
    const dec = (i) => { const v = r(i + 0.5); return v < 0.4 ? "." + String(Math.floor(v * 99)).padStart(2, "0") : (v * 9.9).toFixed(1); };
    let y = rh;
    const shown = Math.floor(clamp(t / 1.2) * (head + body + 2));
    let row = 0;
    if (note) { if (row++ < shown) say(c, note, 0, y, { size, color: c.col }); y += rh * 2; }
    for (let i = 0; i < head; i++, y += rh) {
      if (row++ >= shown) return;
      say(c, num(i * 11, 5), w * 0.62, y, { size, color: c.col, align: "right" });
      say(c, num(i * 11 + 5, 3), w, y, { size, color: c.col, align: "right" });
    }
    y += rh * 0.1;
    g.strokeStyle = hexA(c.col, 0.9); g.lineWidth = D.line.hair;
    g.beginPath(); g.moveTo(0, Math.round(y - rh * 0.55) + 0.5); g.lineTo(w * clamp(t / 0.8), Math.round(y - rh * 0.55) + 0.5); g.stroke();
    y += rh * 0.5;
    const cols = [[0.26, (i) => num(i, 7)], [0.38, (i) => num(i + 2, 2)], [0.58, (i) => num(i + 3, 4)], [0.8, (i) => dec(i + 4)], [1, (i) => num(i + 5, 2)]];
    for (let i = 0; i < body; i++, y += rh) {
      if (row++ >= shown) return;
      for (const [fx, f] of cols) say(c, f(100 + i * 13), w * fx, y, { size, color: c.col, align: "right" });
    }
  },
});
LIBRARY_ORDER.push("titlecard", "numtable");
