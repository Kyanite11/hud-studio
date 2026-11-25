// Modules for the live screens: a ground-track map, an earth globe with
// live layers, the moon's phase, the sun's path, world clocks and a date
// clock. Like every module they read style from the dialect and draw in
// their own box; data comes from c.data (see live.js).

import { moonCanvas, moonLines } from "./moonmap.js";
import { def, say, measure, fit, fitPx, setFont, sayNum, stepT, cross, dotted, tag, LIBRARY_ORDER } from "./modules.js";
import { THREE, V, polyline, circle, group, drawVector, sceneFor } from "./vector.js";
import { clamp, hexA, line, easeOut, lerp, hash1 } from "./util.js";
import { LAND, toXYZ, densify } from "./earth.js";
import { subsolar, sunPosition, ORBIT_PERIOD } from "./astro.js";

const box = (c) => c.D.shape.pane === "box";
const now = () => Date.now();

// --------------------------------------------------------- ground track

// Equirectangular map: graticule, coastlines, night side, live layers.
function mapXY(w, h, lon, lat) { return [((lon + 180) / 360) * w, ((90 - lat) / 180) * h]; }
const coastCache = new Map();
function coastPath(w, h) {
  const k = `${w}x${h}`;
  if (coastCache.has(k)) return coastCache.get(k);
  const p = new Path2D(), pts = [];
  for (const ring of LAND) {
    ring.forEach(([lon, lat], i) => {
      let L = lon > 180 ? lon - 360 : lon;
      const [x, y] = mapXY(w, h, L, lat);
      const prev = ring[i - 1];
      const jump = prev && Math.abs((prev[0] > 180 ? prev[0] - 360 : prev[0]) - L) > 180;
      if (i === 0 || jump) p.moveTo(x, y); else p.lineTo(x, y);
    });
    for (const [lon, lat] of densify(ring, 1.6)) { const L = lon > 180 ? lon - 360 : lon; pts.push(mapXY(w, h, L, lat)); }
  }
  const v = { p, pts };
  coastCache.set(k, v);
  return v;
}

// A polyline on the map, split where it wraps across the date line.
function trackPath(g, pts, w, h) {
  g.beginPath();
  let prev = null;
  for (const [lon, lat] of pts) {
    const [x, y] = mapXY(w, h, lon, lat);
    if (!prev || Math.abs(prev - lon) > 180) g.moveTo(x, y); else g.lineTo(x, y);
    prev = lon;
  }
}

def("groundtrack", {
  label: "Ground-track map", group: "Live", w: 1100, h: 560, color: "signal",
  props: { layer: "iss", night: true, label: "" },
  fields: [
    { key: "layer", label: "Shows", kind: "select", options: [["iss", "Space station"], ["quakes", "Earthquakes"], ["launches", "Launch sites"], ["none", "Map only"]] },
    { key: "night", label: "Night side", kind: "toggle" },
    { key: "label", label: "Label" },
  ],
  draw(c) {
    const { g, w, h, P, D, el, lt } = c, p = el.props;
    const t = stepT(c, lt);
    const reveal = easeOut(t / 1.2);
    // graticule
    g.strokeStyle = hexA(P.dim, box(c) ? 0.35 : 0.22); g.lineWidth = D.line.hair;
    g.beginPath();
    for (let lon = -180; lon <= 180; lon += 30) { const [x] = mapXY(w, h, lon, 0); g.moveTo(x, 0); g.lineTo(x, h * reveal); }
    for (let lat = -60; lat <= 60; lat += 30) { const [, y] = mapXY(w, h, 0, lat); g.moveTo(0, y); g.lineTo(w * reveal, y); }
    g.stroke();
    g.strokeStyle = hexA(P.dim, 0.5);
    line(g, 0, h / 2, w * reveal, h / 2);
    // night side: the sun's terminator, shaded
    if (p.night && t > 0.6) {
      const ss = subsolar(now());
      const R = Math.PI / 180;
      g.beginPath();
      const pts = [];
      for (let lon = -180; lon <= 180; lon += 4) {
        // latitude where the sun is on the horizon at this longitude
        const H = (lon - ss.lon) * R;
        const lat = Math.atan(-Math.cos(H) / Math.tan(ss.lat * R || 1e-6)) / R;
        pts.push(mapXY(w, h, lon, lat));
      }
      const darkY = ss.lat > 0 ? h : 0; // the pole in winter darkness
      g.moveTo(pts[0][0], darkY);
      for (const [x, y] of pts) g.lineTo(x, y);
      g.lineTo(pts[pts.length - 1][0], darkY); g.closePath();
      if (box(c)) {
        g.save(); g.clip();
        const dots = new Path2D();
        for (let y = 6; y < h; y += 12) for (let x = (y / 12) % 2 ? 6 : 12; x < w; x += 12) dots.rect(x - 1, y - 1, 2, 2);
        g.fillStyle = hexA(P.dim, 0.45); g.fill(dots);
        g.restore();
      } else { g.fillStyle = hexA("#000000", 0.32); g.fill(); }
      g.strokeStyle = hexA(P.alert, box(c) ? 0 : 0.35); g.lineWidth = D.line.hair;
      g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke();
    }
    // coastlines: Mission hairlines, Cathode dotted
    const cp = coastPath(w, h);
    g.save();
    g.beginPath(); g.rect(0, 0, w * reveal, h); g.clip();
    if (box(c)) {
      const dots = new Path2D();
      cp.pts.forEach(([x, y], i) => { if (i % 2 === 0) dots.rect(Math.round(x / 3) * 3 - 1.5, Math.round(y / 3) * 3 - 1.5, 3, 3); });
      g.fillStyle = c.col; g.fill(dots);
    } else {
      g.strokeStyle = hexA(c.col, 0.85); g.lineWidth = D.line.rule; g.lineJoin = "round";
      g.stroke(cp.p);
    }
    g.restore();
    if (t < 1) return;
    const layer = p.layer;
    if (layer === "iss" && c.data.iss) drawIssTrack(c, c.data.iss, t);
    if (layer === "quakes" && c.data.quakes) drawQuakes(c, c.data.quakes.list, t, (lon, lat) => mapXY(w, h, lon, lat));
    if (layer === "launches" && c.data.launches) drawSites(c, c.data.launches.list, (lon, lat) => [...mapXY(w, h, lon, lat), true]);
    if (p.label) say(c, c.txt(p.label), 0, -10, { size: 14, color: P.dim });
  },
});

function drawIssTrack(c, iss, t) {
  const { g, w, h, P, D } = c;
  const T = now() / 1000;
  const past = [], next = [];
  for (let s = -ORBIT_PERIOD * 0.55; s <= 0; s += 30) { const q = iss.at(T + s); past.push([q.lon, q.lat]); }
  for (let s = 0; s <= ORBIT_PERIOD * 1.5; s += 30) { const q = iss.at(T + s); next.push([q.lon, q.lat]); }
  const k = clamp((t - 1) / 1.6);
  g.lineWidth = D.line.stroke;
  g.strokeStyle = hexA(c.col, 0.95); trackPath(g, past, w, h); g.stroke();
  g.setLineDash(box(c) ? [3, 9] : [10, 8]); g.strokeStyle = hexA(P.mark, 0.85);
  trackPath(g, next.slice(0, Math.max(2, Math.floor(next.length * k))), w, h); g.stroke();
  g.setLineDash([]);
  const pos = iss.pos;
  const [x, y] = mapXY(w, h, pos.lon, pos.lat);
  // footprint: what the station can see (about 2,200 km radius)
  g.strokeStyle = hexA(c.col, 0.5); g.lineWidth = D.line.hair;
  g.beginPath();
  const rLat = 20, rLon = 20 / Math.max(0.2, Math.cos((pos.lat * Math.PI) / 180));
  g.ellipse(x, y, (rLon / 360) * w, (rLat / 180) * h, 0, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = P.mark; g.lineWidth = D.line.mark;
  g.beginPath(); cross(g, x, y, 11, "x"); g.stroke();
  if (box(c)) { g.fillStyle = P.signal; g.fillRect(x - 3, y - 3, 6, 6); }
  else { g.beginPath(); g.arc(x, y, 4 + 2 * Math.sin(c.t * 4), 0, Math.PI * 2); g.strokeStyle = P.signal; g.lineWidth = 1.5; g.stroke(); }
  const right = x < w - 220;
  say(c, "STATION", x + (right ? 22 : -22), y - 14, { size: 14, color: P.mark, align: right ? "left" : "right" });
  say(c, `${iss.alt} KM`, x + (right ? 22 : -22), y + 6, { size: 12, color: P.dim, align: right ? "left" : "right" });
}

function drawQuakes(c, list, t, proj) {
  const { g, P, D } = c;
  const n = Math.min(list.length, Math.floor((t - 1) * 30));
  for (let i = n - 1; i >= 0; i--) {
    const q = list[i];
    const r = proj(q.lon, q.lat);
    if (!r || r[2] === false) continue;
    const [x, y] = r;
    const rad = 3 + Math.max(0, q.mag - 2) * 4.2;
    const big = q.mag >= 4.5;
    g.strokeStyle = big ? P.mark : hexA(c.col, 0.8); g.lineWidth = big ? D.line.stroke : D.line.hair;
    if (box(c)) { const s = Math.round(rad / 3) * 3; g.strokeRect(Math.round(x - s), Math.round(y - s), s * 2, s * 2); }
    else { g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.stroke(); }
    // the newest one rings outward
    if (i === 0) {
      const k = (c.t * 0.6) % 1;
      g.strokeStyle = hexA(P.mark, 1 - k); g.lineWidth = D.line.hair;
      g.beginPath(); g.arc(x, y, rad + k * 40, 0, Math.PI * 2); g.stroke();
    }
    if (i < 3 || q.mag >= 5.5) say(c, `M${q.mag.toFixed(1)}`, x + rad + 6, y - rad, { size: 12, color: big ? P.mark : P.dim });
  }
}

function drawSites(c, list, proj) {
  const { g, P, D } = c;
  const seen = new Set();
  list.forEach((l, i) => {
    if (l.lat == null || seen.has(l.site)) return;
    seen.add(l.site);
    const r = proj(l.lon, l.lat);
    if (!r || r[2] === false) return;
    const [x, y] = r;
    g.strokeStyle = i === 0 ? P.mark : hexA(c.col, 0.8); g.lineWidth = i === 0 ? D.line.mark : D.line.hair;
    g.beginPath(); cross(g, x, y, i === 0 ? 11 : 6, i === 0 ? "x" : "+"); g.stroke();
    if (i === 0) { const rt = x > c.w * 0.5; say(c, String(l.site || "").toUpperCase().slice(0, 28), rt ? x - 16 : x + 16, y - 12, { size: 13, color: P.mark, align: rt ? "right" : "left" }); }
  });
}

// ---------------------------------------------------------------- globe

def("earth", {
  label: "Earth globe", group: "Live", w: 520, h: 520, color: "vector",
  props: { layer: "iss", follow: true, label: "" },
  fields: [
    { key: "layer", label: "Shows", kind: "select", options: [["iss", "Space station"], ["quakes", "Earthquakes"], ["launches", "Launch sites"], ["none", "Globe only"]] },
    { key: "follow", label: "Follow the subject", kind: "toggle" },
    { key: "label", label: "Label" },
  ],
  draw(c) {
    const { g, w, h, P, D, el, lt } = c, p = el.props;
    const S = sceneFor(`${el.id}|earth`, () => {
      const earth = new THREE.Group();
      for (let lat = -60; lat <= 60; lat += 30) {
        const r = Math.cos((lat * Math.PI) / 180), y = Math.sin((lat * Math.PI) / 180);
        earth.add(circle(r, 96, lat === 0 ? "dim" : "faint", "xz", y));
      }
      for (let lon = 0; lon < 180; lon += 30) {
        const pts = [];
        for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push(V(Math.cos(a) * Math.sin((lon * Math.PI) / 180), Math.sin(a), Math.cos(a) * Math.cos((lon * Math.PI) / 180))); }
        earth.add(polyline(pts, "faint"));
      }
      for (const ring of LAND) earth.add(polyline(densify(ring, 2.5).map(([lo, la]) => toXYZ(lo, la, 1.002)), "line"));
      const tilt = new THREE.Group(); tilt.add(earth);
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 0, 4.6); cam.lookAt(0, 0, 0);
      return { root: group(tilt), earth, tilt, camera: cam, lon: null };
    });
    const t = stepT(c, lt);
    // where to look: follow the station, the newest quake, the next launch site, or spin
    let target = null;
    if (p.follow) {
      if (p.layer === "iss" && c.data.iss) { const q = c.data.iss.pos; target = { lon: q.lon + 18, lat: clamp(q.lat * 0.6, -35, 35) }; }
      if (p.layer === "quakes" && c.data.quakes && c.data.quakes.list[0]) { const q = c.data.quakes.list[0]; target = { lon: q.lon, lat: clamp(q.lat * 0.6, -30, 30) }; }
      if (p.layer === "launches" && c.data.launches) { const l = c.data.launches.list.find((x) => x.lat != null); if (l) target = { lon: l.lon, lat: clamp(l.lat * 0.6, -30, 30) }; }
    }
    const spin = (D.motion.step ? Math.floor(t * 6) / 6 : t) * 4;
    let lon = target ? target.lon : -100 + spin;
    if (target && p.layer === "quakes") lon = target.lon + Math.sin(t * 0.07) * 40; // drift around the newest event
    // ease toward the target so data updates glide instead of jumping
    if (S.lon == null || !target) S.lon = lon; else { let d = ((lon - S.lon + 540) % 360) - 180; S.lon += d * 0.04; }
    const lat = target ? target.lat : 18;
    S.earth.rotation.set(0, (-S.lon * Math.PI) / 180, 0);
    S.tilt.rotation.set((lat * Math.PI) / 180, 0, 0);
    S.camera.fov = 2 * Math.atan(1.08 / 4.6 / Math.min(1, w / h)) * 180 / Math.PI;
    const project = drawVector(c, S.root, S.camera, { reveal: clamp(t / 1.6), quant: box(c) ? 3 : 0, occluders: [{ c: new THREE.Vector3(0, 0, 0), r: 0.998 }], hiddenAlpha: 0.08 });
    // limb
    const [cx, cy] = project(V(0, 0, 0));
    const [ex] = project(V(1, 0, 0).applyMatrix4(new THREE.Matrix4()));
    g.strokeStyle = hexA(c.col, box(c) ? 0.9 : 0.55); g.lineWidth = D.line.stroke;
    const rr = Math.abs(ex - cx) * 1.02 || Math.min(w, h) * 0.4;
    g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2 * clamp(t / 1.2)); g.stroke();
    if (t < 1.4) return;
    S.earth.updateMatrixWorld(true);
    const m = S.earth.matrixWorld;
    const camZ = S.camera.position.z;
    const proj = (lo, la, r = 1.0) => {
      const v = V(...toXYZ(lo, la, r)).applyMatrix4(m);
      const [x, y] = project(v);
      // facing the camera?
      const facing = v.z > 1 / camZ;
      return [x, y, facing];
    };
    if (p.layer === "iss" && c.data.iss) {
      const iss = c.data.iss, T = now() / 1000;
      const alt = 1 + 0.065;
      g.lineWidth = D.line.stroke;
      let prevF = null;
      const seg = (from, to, step, color, dash) => {
        g.setLineDash(dash || []); g.strokeStyle = color; g.beginPath();
        prevF = null;
        for (let s = from; s <= to; s += step) {
          const q = iss.at(T + s);
          const [x, y, f] = proj(q.lon, q.lat, alt);
          if (f && prevF) g.lineTo(x, y); else if (f) g.moveTo(x, y);
          prevF = f;
        }
        g.stroke(); g.setLineDash([]);
      };
      seg(-ORBIT_PERIOD * 0.5, 0, 20, hexA(c.col, 0.95));
      seg(0, ORBIT_PERIOD, 20, hexA(P.mark, 0.8), box(c) ? [3, 9] : [8, 7]);
      const q = iss.pos;
      const [x, y, f] = proj(q.lon, q.lat, alt);
      if (f) {
        g.strokeStyle = P.mark; g.lineWidth = D.line.mark;
        g.beginPath(); cross(g, x, y, 12, "x"); g.stroke();
        // a leader down to the ground point
        const [gx, gy] = proj(q.lon, q.lat, 1);
        g.strokeStyle = hexA(P.mark, 0.6); g.lineWidth = D.line.hair; line(g, x, y, gx, gy);
        say(c, "STATION", x > w * 0.6 ? x - 18 : x + 18, y - 12, { size: 14, color: P.mark, align: x > w * 0.6 ? "right" : "left" });
      }
    }
    if (p.layer === "quakes" && c.data.quakes) drawQuakes(c, c.data.quakes.list, t - 0.4, (lo, la) => proj(lo, la));
    if (p.layer === "launches" && c.data.launches) drawSites(c, c.data.launches.list, (lo, la) => proj(lo, la));
    if (p.label) say(c, c.txt(p.label), w / 2, h - 4, { size: 14, align: "center", color: P.dim });
  },
});

// ----------------------------------------------------------------- moon

// The moon's face at its current phase: lit side hatched with scanlines
// (Mission) or dots (Cathode), the terminator drawn as a curve.
function litPath(cx, cy, r, phase) {
  const waxing = phase < 0.5;
  const k = Math.cos(2 * Math.PI * phase); // 1 new, 0 quarter, -1 full
  const s = waxing ? 1 : -1;
  const path = new Path2D();
  const N = 48;
  for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + (i / N) * Math.PI; path[i ? "lineTo" : "moveTo"](cx + s * r * Math.cos(a), cy + r * Math.sin(a)); }
  for (let i = N; i >= 0; i--) { const a = -Math.PI / 2 + (i / N) * Math.PI; path.lineTo(cx + s * k * r * Math.cos(a), cy + r * Math.sin(a)); }
  path.closePath();
  return { path, k, s };
}
const MARIA = [[-0.25, -0.3, 0.22], [0.1, -0.35, 0.16], [0.28, -0.05, 0.2], [-0.05, 0.12, 0.13], [-0.38, 0.15, 0.12], [0.18, 0.38, 0.1], [-0.15, 0.45, 0.07]];
def("moon", {
  label: "Moon phase", group: "Live", w: 520, h: 520, color: "signal",
  props: { label: "" },
  fields: [],
  draw(c) {
    const { g, w, h, P, D, lt } = c;
    const t = stepT(c, lt);
    const sky = c.data.sky;
    const phase = sky ? sky.mp.phase : 0.3;
    const r = Math.min(w, h) * 0.4, cx = w / 2, cy = h * 0.48;
    const k = easeOut(t / 1.4);
    // limb
    g.strokeStyle = hexA(c.col, 0.5); g.lineWidth = D.line.rule;
    if (box(c)) dottedCircle(g, hexA(c.col, 0.7), cx, cy, r, 96 * k);
    else { g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.stroke(); }
    if (t < 0.8) return;
    const a = clamp((t - 0.8) / 0.8);
    // the real Moon from NASA's lunar map, lit for tonight's phase: Cathode
    // prints it as phosphor dither; Mission draws it as linework traced from
    // the same map (seas, craters, graticule), the dark side faint
    const scl = Math.abs(g.getTransform().a) || 1;
    const real = box(c) ? moonCanvas(r * 2 * scl, phase, "dither", c.col, Math.max(2, Math.round(4 * scl))) : null;
    const ml = !box(c) ? moonLines(r) : null;
    if (ml) {
      const lit = litPath(cx, cy, r, phase).path;
      // under the linework, the real Moon faintly shaded (seas dark,
      // highlands pale, tonight's terminator), so it reads as the Moon
      // (Siren draws the Moon as linework only: shape.moon "lines")
      const shade = D.shape.moon === "lines" ? null : moonCanvas(Math.min(640, Math.round(r * 2 * scl / 16) * 16), phase, "shade", c.col);
      if (shade) { g.save(); g.globalAlpha *= a * 0.42; g.globalCompositeOperation = "screen"; g.drawImage(shade, cx - r, cy - r, r * 2, r * 2); g.restore(); }
      const draw = (alpha) => {
        g.save(); g.translate(cx, cy);
        g.lineWidth = D.line.hair;
        g.strokeStyle = hexA(c.col, 0.32 * alpha); g.stroke(ml.rays);
        g.strokeStyle = hexA(c.col, 0.22 * alpha); g.stroke(ml.grid);
        g.strokeStyle = hexA(c.col, 0.45 * alpha); g.stroke(ml.hatch);
        g.strokeStyle = hexA(c.col, 0.95 * alpha); g.stroke(ml.seas);
        g.strokeStyle = hexA(c.col, 0.6 * alpha); g.stroke(ml.deep);
        g.strokeStyle = hexA(c.col, 0.85 * alpha); g.stroke(ml.craters);
        g.restore();
      };
      g.save(); g.clip(lit); draw(a); g.restore();
      // the night side, faint
      const night = new Path2D(); night.rect(cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4); night.addPath(lit);
      g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip(); g.clip(night, "evenodd"); draw(a * 0.25); g.restore();
      // the seas' names, typed in one by one on a big enough moon
      if (r > 150 && t > 2) {
        const nShow = Math.min(ml.labels.length, Math.floor((t - 2) * 2));
        ml.labels.slice(0, nShow).forEach(([nm, x, y]) => {
          g.fillStyle = hexA(c.col, 0.9); g.fillRect(cx + x - 1.5, cy + y - 1.5, 3, 3);
          say(c, nm, cx + x + 7, cy + y + 4, { size: Math.max(9, r / 26), color: c.col, alpha: 0.8 * a });
        });
      }
    }
    if (real) {
      g.save();
      // Cathode prints it top to bottom in rows
      if (box(c)) { const k2 = Math.max(0.01, Math.floor(clamp((t - 0.8) / 0.6) * 12) / 12); g.drawImage(real, 0, 0, real.width, real.height * k2, cx - r, cy - r, r * 2, r * 2 * k2); }
      else { g.globalAlpha *= a; g.drawImage(real, cx - r, cy - r, r * 2, r * 2); }
      g.restore();
    }
    const { path, k: tk, s } = litPath(cx, cy, r, phase);
    g.save(); g.clip(path);
    if (real || ml) { /* drawn above */ } else if (box(c)) {
      const dots = new Path2D();
      for (let y = cy - r; y < cy + r; y += 9) for (let x = cx - r + ((y / 9) % 2 ? 4.5 : 0); x < cx + r; x += 9) dots.rect(Math.round(x) - 1.5, Math.round(y) - 1.5, 3, 3);
      g.globalAlpha *= a; g.fillStyle = c.col; g.fill(dots);
    } else {
      const gr = g.createRadialGradient(cx - s * r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r * 1.1);
      gr.addColorStop(0, hexA(c.col, 0.42 * a)); gr.addColorStop(1, hexA(c.col, 0.12 * a));
      g.fillStyle = gr; g.fillRect(cx - r, cy - r, r * 2, r * 2);
      g.strokeStyle = hexA(c.col, 0.5 * a); g.lineWidth = 1;
      g.beginPath();
      for (let y = cy - r; y < cy + r; y += 5) { g.moveTo(cx - r, y); g.lineTo(cx + r, y); }
      g.stroke();
      // maria: darker seas, so it reads as the moon and not a ball
      for (const [mx, my, mr] of MARIA) {
        const x = cx + mx * r, y = cy + my * r, rr = mr * r * 1.25;
        const mg = g.createRadialGradient(x, y, 0, x, y, rr);
        mg.addColorStop(0, hexA("#000000", 0.2 * a)); mg.addColorStop(0.6, hexA("#000000", 0.12 * a)); mg.addColorStop(1, hexA("#000000", 0));
        g.fillStyle = mg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
    }
    g.restore();
    // terminator curve (the drawn moon only; the real one shows its own)
    if (!real && phase > 0.02 && phase < 0.98) {
      g.strokeStyle = hexA(P.mark, 0.8); g.lineWidth = D.line.hair;
      g.beginPath(); g.ellipse(cx, cy, Math.abs(tk) * r, r, 0, -Math.PI / 2, Math.PI / 2, (tk * s) < 0); g.stroke();
    }
    // registration ticks at the four quarters
    g.strokeStyle = hexA(P.dim, 0.8); g.lineWidth = D.line.hair;
    g.beginPath();
    for (let i = 0; i < 4; i++) { const an = (i * Math.PI) / 2; g.moveTo(cx + Math.cos(an) * (r + 10), cy + Math.sin(an) * (r + 10)); g.lineTo(cx + Math.cos(an) * (r + 24), cy + Math.sin(an) * (r + 24)); }
    g.stroke();
    if (t > 1.6 && sky) {
      say(c, sky.phase, cx, cy + r + 52, { size: 16, color: c.col, align: "center" });
      say(c, `${sky.illum}% LIT  ·  AGE ${sky.age} D`, cx, cy + r + 76, { size: 13, color: P.dim, align: "center" });
    }
  },
});
function dottedCircle(g, color, cx, cy, r, n) {
  const p = new Path2D();
  for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (i / 96) * Math.PI * 2; p.rect(Math.round((cx + Math.cos(a) * r) / 3) * 3 - 1.5, Math.round((cy + Math.sin(a) * r) / 3) * 3 - 1.5, 3, 3); }
  g.fillStyle = color; g.fill(p);
}

// -------------------------------------------------------------- sun path

def("sunpath", {
  label: "Sun path", group: "Live", w: 900, h: 320, color: "signal",
  props: { label: "SUN ELEVATION  ·  TODAY" },
  fields: [{ key: "label", label: "Label" }],
  draw(c) {
    const { g, w, h, P, D, lt } = c;
    const t = stepT(c, lt);
    const sky = c.data.sky;
    if (!sky) return;
    const place = sky.place;
    say(c, c.txt(c.el.props.label), 0, 16, { size: 14, color: P.dim });
    const top = 40, bot = h - 34, hz = top + (bot - top) * 0.62;
    const yOf = (alt) => hz - (alt / 90) * (hz - top) * 1.55;
    // the local day, midnight to midnight in the place's zone
    const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: place.tz });
    const parts = fmt.format(new Date()).split(":").map(Number);
    const minsNow = parts[0] * 60 + parts[1];
    const day0 = now() - minsNow * 60000;
    const k = easeOut(t / 1.4);
    // twilight band and horizon
    g.fillStyle = hexA(P.dim, box(c) ? 0.12 : 0.08); g.fillRect(0, hz, w * k, yOf(-18) - hz);
    g.strokeStyle = hexA(P.dim, 0.7); g.lineWidth = D.line.rule;
    if (box(c)) dotted(g, P.dim, 0, hz, w * k, hz, 12, 3); else line(g, 0, hz, w * k, hz);
    // hour ticks
    g.strokeStyle = hexA(P.dim, 0.5); g.lineWidth = D.line.hair;
    g.beginPath();
    for (let hr = 0; hr <= 24; hr += 3) { const x = (hr / 24) * w; g.moveTo(x, bot); g.lineTo(x, bot - (hr % 6 ? 6 : 12)); }
    g.stroke();
    for (let hr = 0; hr < 24; hr += 6) say(c, String(hr).padStart(2, "0"), (hr / 24) * w + 4, bot + 22, { size: 12, color: P.dim });
    // the sun's altitude through the day
    g.strokeStyle = c.col; g.lineWidth = D.line.stroke;
    g.beginPath();
    const N = Math.floor(96 * k);
    for (let i = 0; i <= N; i++) {
      const alt = sunPosition(day0 + (i / 96) * 864e5, place.lat, place.lon).alt;
      const x = (i / 96) * w, y = Math.min(yOf(alt), bot - 2);
      if (box(c)) { const q = (v) => Math.round(v / 6) * 6; i ? g.lineTo(q(x), q(y)) : g.moveTo(q(x), q(y)); }
      else i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
    if (t < 1.4) return;
    // rise and set
    const st = sky.st;
    for (const [d, lbl] of [[st.rise, "RISE " + sky.sunrise], [st.set, "SET " + sky.sunset]]) {
      if (!d) continue;
      const x = ((d - day0) / 864e5) * w;
      g.strokeStyle = hexA(c.col, 0.8); g.lineWidth = D.line.hair; line(g, x, hz - 14, x, hz + 14);
      say(c, lbl, x, hz + 34, { size: 13, color: c.col, align: "center" });
    }
    // now
    const alt = sky.sp.alt;
    const x = (minsNow / 1440) * w, y = Math.min(yOf(alt), bot - 2);
    g.strokeStyle = hexA(P.dim, 0.6); g.lineWidth = D.line.hair; line(g, x, top, x, bot);
    g.fillStyle = c.col;
    if (box(c)) g.fillRect(x - 6, y - 6, 12, 12);
    else { g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); g.strokeStyle = hexA(c.col, 0.4); g.beginPath(); g.arc(x, y, 14 + 2 * Math.sin(c.t * 2), 0, Math.PI * 2); g.stroke(); }
    say(c, `${sky.sunalt}  AZ ${sky.sunaz}`, x + (x < w - 200 ? 18 : -18), y - 16, { size: 13, color: c.col, align: x < w - 200 ? "left" : "right" });
  },
});

// ---------------------------------------------------------- world clocks

function zoneHM(tz) {
  try {
    const p = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "numeric", second: "numeric", hour12: false, timeZone: tz }).formatToParts(new Date());
    const v = (k) => +(p.find((x) => x.type === k) || {}).value || 0;
    return [v("hour") % 24, v("minute"), v("second") + (now() % 1000) / 1000];
  } catch { return [0, 0, 0]; }
}
def("clocks", {
  label: "World clocks", group: "Live", w: 1400, h: 320, color: "signal",
  props: {},
  fields: [],
  draw(c) {
    const { g, w, h, P, D, lt } = c;
    const t = stepT(c, lt);
    const list = (c.data.clocks && c.data.clocks.list) || [];
    if (!list.length) return;
    const n = list.length, cw = w / n;
    const r = Math.max(4, Math.min(cw * 0.34, (h - 90) / 2));
    list.forEach((z, i) => {
      const k = easeOut((t - i * 0.12) / 0.8);
      if (k <= 0) return;
      const cx = cw * (i + 0.5), cy = r + 8;
      let [hh, mm, ss] = zoneHM(z.tz);
      if (D.motion.step) ss = Math.floor(ss);
      // face
      if (box(c)) { dottedCircle(g, hexA(c.col, 0.8), cx, cy, r, 96 * k); }
      else { g.strokeStyle = hexA(c.col, 0.55); g.lineWidth = D.line.rule; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); g.stroke(); }
      g.strokeStyle = hexA(P.dim, 0.9); g.lineWidth = D.line.hair;
      g.beginPath();
      for (let j = 0; j < 12; j++) { const a = (j / 12) * Math.PI * 2; const r0 = j % 3 ? r * 0.88 : r * 0.8; g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0); g.lineTo(cx + Math.sin(a) * r * 0.96, cy - Math.cos(a) * r * 0.96); }
      g.stroke();
      if (k < 1) return;
      const hand = (a, len, wd, col) => { g.strokeStyle = col; g.lineWidth = wd; line(g, cx, cy, cx + Math.sin(a) * len, cy - Math.cos(a) * len); };
      hand(((hh % 12) + mm / 60) / 12 * Math.PI * 2, r * 0.5, D.line.stroke * 1.6, c.col);
      hand((mm + ss / 60) / 60 * Math.PI * 2, r * 0.78, D.line.stroke, c.col);
      hand((ss / 60) * Math.PI * 2, r * 0.86, D.line.hair, P.mark);
      g.fillStyle = P.mark; g.fillRect(cx - 2.5, cy - 2.5, 5, 5);
      // night: a small dim tag
      const night = hh < 6 || hh >= 20;
      say(c, String(z.name || "").toUpperCase(), cx, cy + r + 34, { size: 15, color: c.col, align: "center" });
      say(c, z.time + (night ? "  ·  NIGHT" : ""), cx, cy + r + 58, { size: 13, color: P.dim, align: "center" });
    });
  },
});

// ------------------------------------------------------------ date clock

// Days, hours, minutes and seconds to or since a date: a mission elapsed
// time, or a launch countdown.
def("epoch", {
  label: "Date clock", group: "Live", w: 1200, h: 220, color: "signal",
  props: { label: "MISSION ELAPSED TIME", target: "2026-01-01 00:00", mode: "up", size: 150, align: "left" },
  fields: [
    { key: "label", label: "Label" },
    { key: "target", label: "Date (YYYY-MM-DD HH:MM)" },
    // T+ after the date, T- before it; the digits fill the box
    { key: "align", label: "Align", kind: "select", options: [["left", "Left"], ["center", "Center"], ["right", "Right"]] },
  ],
  draw(c) {
    const { g, w, h, P, D, el, lt } = c, p = el.props;
    const raw = c.txt(p.target).trim();
    const ms = Date.parse(/^\d{4}-\d\d-\d\d \d/.test(raw) ? raw.replace(" ", "T") : raw);
    let sec = isNaN(ms) ? 0 : (now() - ms) / 1000;
    if (p.mode === "down") sec = -sec;
    const neg = sec < 0;
    sec = Math.floor(Math.abs(sec));
    const d = Math.floor(sec / 86400), hh = Math.floor(sec / 3600) % 24, mm = Math.floor(sec / 60) % 60, ss = sec % 60;
    const pad = (v) => String(v).padStart(2, "0");
    const prefix = p.mode === "up" ? (neg ? "T-" : "T+") : (neg ? "T+" : "T-");
    const s = `${String(d).padStart(3, "0")}:${pad(hh)}:${pad(mm)}:${pad(ss)}`;
    const al = p.align || "left";
    const X = al === "right" ? w : al === "center" ? w / 2 : 0;
    say(c, c.txt(p.label), X, 18, { size: 15, color: P.dim, align: al });
    let size = fit(c, prefix + " 000:00:00:00", "display", +p.size || 150, w);
    size = fitPx(c, "display", size, (h - 70) / 0.86);
    const { px } = setFont(c, "display", size);
    const base = 34 + px * 0.86;
    // reveal: digits roll in
    const shown = stepT(c, lt) < 0.6 ? s.replace(/\d/g, (ch, i) => String(Math.floor(hash1(i + Math.floor(lt * 30)) * 10))) : s;
    const pw = measure(c, prefix + " ", "display", size);
    const total = pw + measure(c, "000:00:00:00", "display", size);
    const x0 = al === "right" ? w - total : al === "center" ? (w - total) / 2 : 0;
    say(c, prefix, x0, base, { role: "display", size, color: P.mark });
    const numW = sayNum(c, shown, x0 + pw, base, { size });
    // unit labels under each group
    // sayNum: digits one advance, colons half (3 + .5 + 2 + .5 + 2 + .5 + 2)
    const adv = numW / 10.5;
    [["DAYS", 0], ["HRS", 3.5], ["MIN", 6], ["SEC", 8.5]].forEach(([u, at]) => say(c, u, x0 + pw + adv * at, base + 30, { size: 12, color: P.dim }));
    if (isNaN(ms)) say(c, "CHECK THE DATE", X, h - 4, { size: 13, color: P.alert, align: al });
  },
});

LIBRARY_ORDER.push("groundtrack", "earth", "moon", "sunpath", "clocks", "epoch");
