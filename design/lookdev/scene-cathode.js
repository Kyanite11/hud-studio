// Scan a subject, Cathode dialect.
// Operator: chief officer of the ore hauler ORPHEUS 12, lower-deck terminal.
// System: CENTRAL DATA 2.1, the ship's 30-year-old mainframe on a monochrome
// vector-and-text tube. Job: verify the crew member returning from EVA
// through quarantine lock B before the inner hatch opens.
// Beat: IDENTITY CONFIRMED (inverse block).

import { LANDMARKS } from "./subject.js";
import { clamp, ramp, vnoise, hash1, font, line, rect } from "./draw.js";

const T_CONFIRM = 4.4;
const THRESH = 0.9;
const STEP = 1 / 12;                     // the terminal updates in mechanical steps
const q = (t) => Math.floor(t / STEP) * STEP;

// ---- character grid ----
const CW = 19.2, RH = 34, X0 = 64, Y0 = 78;   // 96 x 28 cells inside the tube margin
let ADV = null;
function cell(c, r) { return [X0 + c * CW, Y0 + r * RH]; }
function put(g, s, c, r, color, size = 38, alpha = 1) {
  if (!ADV) { font(g, "VT323", 38); ADV = g.measureText("0").width; }
  font(g, "VT323", size);
  g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.fillStyle = color;
  const a = g.globalAlpha; g.globalAlpha = a * alpha;
  const [x, y] = cell(c, r);
  // lay glyphs on the cell grid, the way a character generator does
  const adv = CW * size / 38;
  for (let i = 0; i < s.length; i++) if (s[i] !== " ") g.fillText(s[i], x + i * adv, y);
  g.globalAlpha = a;
}
// typewriter: characters revealed at `cps` from t0, stepped
function typed(s, t, t0, cps = 38) { return s.slice(0, Math.max(0, Math.floor((t - t0) * cps))); }

// ---- digitised subject, cached per portrait ----
let digCache = { src: null, can: null };
function digitised(portrait, P) {
  if (digCache.src === portrait) return digCache.can;
  const w = 96, h = 112;
  const tmp = document.createElement("canvas"); tmp.width = w; tmp.height = h;
  const tg = tmp.getContext("2d");
  const k = Math.max(w / portrait.width, h / portrait.height) * 1.45;
  tg.filter = "contrast(1.35) brightness(1.1)";
  tg.drawImage(portrait, (w - portrait.width * k) / 2, (h - portrait.height * k) * 0.3, portrait.width * k, portrait.height * k);
  const img = tg.getImageData(0, 0, w, h), d = img.data;
  const lv = [0, 0.18, 0.38, 0.62, 1];
  const ph = [109, 255, 154];
  // 5-level quantise with ordered dither, then map to phosphor green
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    let v = d[i] / 255 + (bayer[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * 0.22;
    const L = lv[Math.max(0, Math.min(4, Math.round(v * 4)))];
    d[i] = ph[0] * L; d[i + 1] = ph[1] * L; d[i + 2] = ph[2] * L; d[i + 3] = 255;
  }
  tg.putImageData(img, 0, 0);
  digCache = { src: portrait, can: tmp };
  return tmp;
}

// ---- wireframe head model, built from a profile the way a head scan samples it ----
// Tables: [height (-1 chin/neck .. 1 crown), value]. Front depth on the centre line
// (PROF), front depth off-centre (BASE), back of skull (BACK), half-width (WID).
const PROF = [[-1, .42], [-.78, .5], [-.62, .9], [-.5, .8], [-.4, .93], [-.33, .87], [-.26, .95], [-.16, .87], [-.04, 1.16], [.12, .86], [.2, .89], [.28, .95], [.45, .87], [.7, .68], [.88, .42], [1, .04]];
const BASE = [[-1, .42], [-.78, .48], [-.62, .74], [-.3, .8], [0, .82], [.28, .86], [.45, .83], [.7, .65], [.88, .4], [1, .04]];
const BACK = [[-1, .46], [-.6, .52], [-.3, .78], [0, .98], [.3, 1.04], [.6, .9], [.85, .56], [1, .04]];
const WID = [[-1, .34], [-.62, .42], [-.3, .62], [0, .72], [.3, .74], [.6, .64], [.85, .42], [1, .04]];
function lut(tab, y) {
  for (let i = 1; i < tab.length; i++) if (y <= tab[i][0]) {
    const [y0, v0] = tab[i - 1], [y1, v1] = tab[i];
    const k = (y - y0) / (y1 - y0), u = k * k * (3 - 2 * k);
    return v0 + (v1 - v0) * u;
  }
  return tab[tab.length - 1][1];
}
const g1 = (x, m, w) => Math.exp(-((x - m) ** 2) / w);
function headPoint(y, a) {
  const s = Math.sin(a), c = Math.cos(a);
  const x = lut(WID, y) * s;
  let z;
  if (c >= 0) {
    z = (lut(BASE, y) + (lut(PROF, y) - lut(BASE, y)) * c ** 16) * c;
    z -= 0.09 * g1(y, 0.17, 0.004) * g1(Math.abs(s), 0.36, 0.012);  // eye sockets
  } else z = lut(BACK, y) * c;
  return [x, -y * 1.2, z];
}

const ROSTER = [
  ["VOSS, H.", 0.212], ["OKAFOR, D.", 0.188], ["LINDQVIST, M.", 0.301], [null, null],
  ["TAMURA, S.", 0.245], ["MARSH, J.", 0.167], ["BELL, R.", 0.229],
];

export function drawCathode(g, t, D, content, portrait) {
  const P = D.palette;
  const tq = q(t);
  const final = clamp(content.match / 100, 0.5, 0.999);
  const name = content.name.toUpperCase();
  rect(g, 0, 0, 1920, 1080, P.bg);

  // Burn-in: a navigation header and frame that sat on this tube for years
  g.globalAlpha = 0.07;
  put(g, "NAV-COM  ORBIT PLOT   HAULER ORPHEUS 12", 52, 1, P.signal);
  g.strokeStyle = P.signal; g.lineWidth = 3; g.strokeRect(X0 + 52 * CW, Y0 + 2.3 * RH, 40 * CW, 13 * RH);
  g.globalAlpha = 1;

  // Power-on: the tube warms up, then lines come up in steps
  const warm = clamp(t / 0.5);
  g.globalAlpha = 0.25 + 0.75 * warm;
  const on = (r) => tq >= 0.15 + r * 0.04;

  // ---- header ----
  if (on(0)) {
    put(g, "ORPHEUS 12", 0, 0, P.hot);
    put(g, "CENTRAL DATA 2.1", 12, 0, P.signal);
    const st = 3 * 3600 + 47 * 60 + 22 + Math.floor(t);
    const hh = String(Math.floor(st / 3600)).padStart(2, "0"), mm = String(Math.floor(st / 60) % 60).padStart(2, "0"), ss = String(st % 60).padStart(2, "0");
    put(g, `DAY 241  ${hh}:${mm}:${ss}`, 77, 0, P.signal);
  }
  if (on(1)) put(g, "CREW VERIFICATION  /  QUARANTINE LOCK B  /  TERMINAL 3", 0, 1, P.mid);
  if (on(2)) { const [x, y] = cell(0, 1.55); rect(g, x, y, 95 * CW, 3, P.dim); }

  // ---- digitiser (left) ----
  const DX = 0, DR = 3;
  if (on(3)) {
    put(g, "DIGITIZER  CAM 4", DX, DR, P.signal);
    put(g, "96X112 5LV", DX + 20, DR, P.dim);
  }
  const [ix, iy] = cell(DX, DR + 0.6);
  const IW = 27 * CW, IH = IW * 112 / 96;
  g.strokeStyle = P.dim; g.lineWidth = 3;
  if (on(4)) g.strokeRect(ix - 6, iy - 6, IW + 12, IH + 12);
  if (portrait) {
    const rows = Math.floor(clamp((tq - 0.8) / 1.2) * 112);   // raster builds row by row
    if (rows > 0) {
      const can = digitised(portrait, P);
      g.imageSmoothingEnabled = false;
      g.drawImage(can, 0, 0, 96, rows, ix, iy, IW, IH * rows / 112);
      g.imageSmoothingEnabled = true;
      if (rows < 112) rect(g, ix, iy + IH * rows / 112, IW, 4, P.hot);
    }
    // landmark crosses: vector marks plotted over the raster
    const lmA = ramp(tq, 2.1, 0.01);
    if (lmA) {
      // map portrait coordinates into the digitised crop
      const k = Math.max(96 / portrait.width, 112 / portrait.height) * 1.45;
      const ox = (96 - portrait.width * k) / 2, oy = (112 - portrait.height * k) * 0.3;
      const L = (key) => [ix + (ox + LANDMARKS[key][0] * portrait.width * k) / 96 * IW, iy + (oy + LANDMARKS[key][1] * portrait.height * k) / 112 * IH];
      const pts = ["eyeL", "eyeR", "noseTip", "mouthL", "mouthR", "menton"];
      pts.forEach((key, i) => {
        if (tq < 2.1 + i * STEP) return;
        const [x, y] = L(key);
        line(g, x - 12, y, x + 12, y, P.hot, 3); line(g, x, y - 12, x, y + 12, P.hot, 3);
      });
      // lock frame closes in steps
      const fb = LANDMARKS.face;
      const [ax, ay] = L("eyeL");
      const k2 = clamp((tq - 3.0) / 0.6);
      const padd = 60 * (1 - k2) + 14;
      const x0 = ix + (ox + fb[0] * portrait.width * k) / 96 * IW - padd, y0 = iy + (oy + fb[1] * portrait.height * k) / 112 * IH - padd;
      const x1 = ix + (ox + fb[2] * portrait.width * k) / 96 * IW + padd, y1 = iy + (oy + fb[3] * portrait.height * k) / 112 * IH + padd;
      if (tq > 2.6) {
        g.strokeStyle = P.hot; g.lineWidth = 4;
        const c = 30;
        g.beginPath();
        g.moveTo(x0, y0 + c); g.lineTo(x0, y0); g.lineTo(x0 + c, y0);
        g.moveTo(x1 - c, y0); g.lineTo(x1, y0); g.lineTo(x1, y0 + c);
        g.moveTo(x1, y1 - c); g.lineTo(x1, y1); g.lineTo(x1 - c, y1);
        g.moveTo(x0 + c, y1); g.lineTo(x0, y1); g.lineTo(x0, y1 - c);
        g.stroke();
      }
    }
  }
  if (on(5)) {
    put(g, "SAMPLE 0447", DX, DR + 20.4, P.mid);
    put(g, tq > 2.0 ? "GAIN 1.8  FOCUS OK" : "GAIN 1.8  FOCUS --", DX, DR + 21.4, P.dim);
  }

  // ---- field model (centre): rotating vector wireframe ----
  const MC = 32;
  if (on(6)) { put(g, "BIOMETRIC FIELD MODEL", MC, DR, P.signal); }
  if (tq > 1.0) {
    const [cx0, cy0] = cell(MC + 10, DR + 8.6);
    const S = 215;
    const rot = 1.05 + Math.sin(t * 0.6) * 0.28, el = 0.22;
    const cr = Math.cos(rot), sr = Math.sin(rot), ce = Math.cos(el), se = Math.sin(el);
    const proj = ([x, y, z]) => {
      const X = x * cr + z * sr, Z = -x * sr + z * cr;
      const Y = y * ce - Z * se, Z2 = y * se + Z * ce;
      const f = 3.2 / (3.2 + Z2 * 0.6);
      return [cx0 + X * S * f, cy0 + Y * S * f, Z2];
    };
    const build = clamp((tq - 1.0) / 1.4);
    const LATS = 26, LONS = 8;
    g.lineWidth = 2.2; g.lineJoin = "round";
    // latitude rings
    for (let i = 1; i < LATS; i++) {
      if (i / LATS > build + 0.001) break;
      const lat = -1 + 2 * i / LATS;
      // draw only the near half of each slice: a contour scan, not a cage
      g.beginPath();
      let pen = false;
      for (let j = 0; j <= 48; j++) {
        const p = proj(headPoint(lat, j / 48 * Math.PI * 2));
        if (p[2] > -0.25) { pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; } else pen = false;
      }
      g.strokeStyle = i % 4 === 0 ? P.signal : P.mid; g.stroke();
    }
    // meridians
    if (build > 0.5) for (let j = 0; j < LONS; j++) {
      const lon = j / LONS * Math.PI * 2;
      g.beginPath();
      for (let i = 0; i <= 24; i++) {
        const p = proj(headPoint(-0.98 + 1.96 * i / 24, lon));
        i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
      }
      g.strokeStyle = P.faint; g.stroke();
    }
    // the facial profile: the centre-line meridian, traced bright
    if (build > 0.7) {
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const p = proj(headPoint(-0.96 + 1.86 * i / 60, 0));
        i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]);
      }
      g.strokeStyle = P.hot; g.lineWidth = 3; g.stroke(); g.lineWidth = 2.2;
    }
    // matched landmark points on the model
    if (tq > 2.4) {
      [[0.17, 0.4], [0.17, -0.4], [-0.04, 0], [-0.33, 0.28], [-0.33, -0.28], [-0.62, 0]].forEach(([lat, lon]) => {
        const p = proj(headPoint(lat, lon));
        if (p[2] > -0.1) rect(g, p[0] - 5, p[1] - 5, 10, 10, P.hot);
      });
    }
    const deg = Math.round(rot * 180 / Math.PI);
    put(g, `YAW ${(deg < 0 ? "-" : "+") + String(Math.abs(deg)).padStart(2, "0")}  ELV 17  PTS 6/6`.slice(0, tq > 2.4 ? 99 : 16), MC, DR + 20.4, P.mid);
  }

  // ---- roster compare (right) ----
  const RC = 63;
  if (on(7)) { put(g, "CREW ROSTER", RC, DR, P.signal); put(g, "7 ENTRIES", RC + 23, DR, P.dim); }

  // The beat: inverse block, blinks in like an old terminal alarm, then holds
  const [bx, by] = cell(RC, DR + 0.8);
  const BW = 32 * CW, BH = 3.4 * RH;
  const since = t - T_CONFIRM;
  const blinkOn = since >= 0 && (since > 0.5 || Math.floor(since / 0.125) % 2 === 0);
  if (blinkOn) {
    rect(g, bx - 6, by, BW + 12, BH, P.hot);
    put(g, "IDENTITY", RC + 0.2, DR + 2.0, P.bg, 46);
    put(g, "CONFIRMED", RC + 0.2, DR + 3.75, P.bg, 76);
  } else if (tq > 1.1) {
    g.strokeStyle = P.dim; g.lineWidth = 3; g.strokeRect(bx - 6, by, BW + 12, BH);
    const label = tq < 3.6 ? "SEARCHING" : "VERIFYING";
    if (Math.floor(t * 2) % 2 === 0) put(g, label, RC + 1, DR + 2.6, P.mid, 46);
  }

  // roster rows: each comparison completes in turn; the match is computed last
  const order = [0, 1, 2, 4, 5, 6, 3];
  ROSTER.forEach((row, i) => {
    const r = DR + 5.6 + i;
    if (!on(8 + i)) return;
    const nm = row[0] ?? name.slice(0, 14);
    const sc = row[1] ?? final;
    const done = tq >= 1.3 + order.indexOf(i) * 0.38;
    const isMatch = row[0] == null;
    const hl = isMatch && t >= T_CONFIRM;
    if (hl) { const [x, y] = cell(RC - 0.3, r - 0.78); rect(g, x, y, 32.6 * CW, RH * 0.98, P.signal); }
    const col = hl ? P.bg : done ? P.signal : P.dim;
    put(g, String(i + 1).padStart(2, "0"), RC, r, hl ? P.bg : P.dim);
    put(g, nm, RC + 3, r, col);
    if (done) {
      put(g, sc.toFixed(3), RC + 18, r, col);
      // bar: 10 cells, one per 0.1
      const [x, y] = cell(RC + 24, r - 0.55);
      const n = Math.round(sc * 10);
      for (let k = 0; k < 10; k++) rect(g, x + k * CW * 0.8, y, CW * 0.62, RH * 0.45, k < n ? col : (hl ? P.bg : P.faint));
    } else if (tq > 1.1) {
      put(g, ".....".slice(0, 1 + Math.floor(t * 8) % 5), RC + 18, r, P.dim);
    }
  });
  if (on(15)) {
    const [x, y] = cell(RC, DR + 12.9);
    line(g, x, y, x + 32 * CW, y, P.dim, 2, [6, 6]);
    put(g, `THRESHOLD ${THRESH.toFixed(3)}`, RC, DR + 13.8, P.mid);
  }

  // ---- log (bottom right), typed ----
  const LOG = [
    [0.9, "> EVA RETURN  LOCK B  CYCLE 2 OF 2"],
    [1.5, "> BIOMETRIC SAMPLE ACQUIRED"],
    [2.2, "> COMPARING 7 CREW RECORDS"],
    [3.9, `> BEST MATCH  04  ${name.slice(0, 14)}  ${final.toFixed(3)}`],
    [4.5, `> ${final.toFixed(3)} > ${THRESH.toFixed(3)}  PASS`],
    [5.2, "> INNER HATCH B  RELEASE AUTHORISED"],
  ];
  let lastRow = 0, lastLen = 0;
  LOG.forEach(([t0, s], i) => {
    const r = DR + 16.6 + i;
    const shown = typed(s, tq, t0);
    if (shown) { put(g, shown, RC, r, i >= 3 ? P.hot : P.signal, 34); lastRow = r; lastLen = shown.length; }
  });
  // block cursor, blinking at the terminal's rate
  if (Math.floor(t * 2.5) % 2 === 0 && tq > 0.9) {
    const [x, y] = cell(RC + lastLen * (34 / 38), lastRow - 0.72);
    rect(g, x + 2, y, CW * 0.8, RH * 0.72, P.hot);
  }

  // ---- status line ----
  const [sx, sy] = cell(0, 26.2);
  rect(g, sx, sy, 95 * CW, 2, P.dim);
  if (on(20)) {
    const o2 = (20.9 + vnoise(t * 0.4, 2) * 0.05).toFixed(1);
    put(g, `O2 ${o2}`, 0, 27.1, P.mid);
    put(g, "P 101 KPA", 10, 27.1, P.mid);
    put(g, "LOCK B", 22, 27.1, P.mid);
    put(g, t > 5.2 ? "INNER RELEASED" : "INNER SEALED", 29, 27.1, t > 5.2 ? P.hot : P.signal);
    // lived-in: an intermittent sync fault nobody has chased down
    const fault = hash1(Math.floor(t * 3) + 0.5) > 0.35;
    if (fault) put(g, "ERR 1F  CAM 2 SYNC", 63, 27.1, P.signal);
    put(g, "MAINT 6611", 85, 27.1, P.dim);
  }
  g.globalAlpha = 1;
}
