// Scan a subject, Mission dialect.
// Operator: airlock 2 duty officer, Meridian Station. System: PIS 4.2.
// Job: confirm the person in the airlock matches a crew record before the
// inner hatch is released. Beat: IDENTITY CONFIRMED.

import { LANDMARKS } from "./subject.js";
import { clamp, lerp, ramp, easeOut, vnoise, text, tnum, line, rect, strokeRect, cover, fmt, pad } from "./draw.js";

const T_LOCK = 3.6;     // score crosses the acceptance threshold
const T_CONFIRM = 4.4;  // the beat
const ACCEPT = 0.92;

// The match score is an estimator: it climbs, crosses ACCEPT exactly at
// T_LOCK, settles on the final value by T_CONFIRM and is then reported final.
const LO = 0.42;
function score(tau, final) {
  if (tau < 0.8) return LO;
  if (tau >= T_CONFIRM) return final;
  let v;
  if (tau < T_LOCK) {
    const u = (tau - 0.8) / (T_LOCK - 0.8);
    v = LO + (ACCEPT - LO) * (1 - Math.pow(1 - u, 2.4));
  } else {
    v = ACCEPT + (final - ACCEPT) * (1 - Math.exp(-(tau - T_LOCK) / 0.22));
  }
  const settle = clamp((T_CONFIRM - tau) / (T_CONFIRM - 0.8));
  return v + vnoise(tau * 9, 3) * 0.012 * settle;
}

// Live vs record measurements (mm). Deltas are computed, never typed.
const MEAS = [
  ["IPD", 63.2, 63.0],
  ["NASION–MENTON", 118.4, 118.9],
  ["BIZYGOMATIC", 139.1, 138.6],
  ["ALAR WIDTH", 34.8, 35.1],
  ["MOUTH WIDTH", 51.7, 51.2],
];

export function drawMission(g, t, D, content, portrait) {
  const P = D.palette, F = D.fonts.display;
  const W = 1920, H = 1080, M = 80;
  const final = clamp(content.match / 100, 0.5, 0.999);
  const boot = (i) => easeOut(ramp(t, 0.05 + i * 0.07, 0.35)); // staggered power-on

  rect(g, 0, 0, W, H, P.bg);

  // ---------------- Header ----------------
  g.globalAlpha = boot(0);
  rect(g, M, 80, 14, 14, P.primary);
  text(g, "MERIDIAN STATION", M + 30, 94, { font: F, size: 22, weight: 500, track: 5, color: P.signal });
  text(g, "PERSONNEL IDENTIFICATION", 480, 94, { font: F, size: 18, weight: 400, track: 3.5, color: P.mid });
  text(g, "AIRLOCK 2", 858, 94, { font: F, size: 18, weight: 500, track: 3.5, color: P.signal });
  const met = 7 * 3600 + 33 * 60 + 12 + Math.floor(t);
  text(g, "MET", 1530, 94, { font: F, size: 16, weight: 400, track: 3, color: P.mid });
  tnum(g, `214:${pad(met / 3600 % 24, 2)}:${pad(met / 60 % 60, 2)}:${pad(met % 60, 2)}`, W - M, 94, { font: F, size: 22, weight: 400, color: P.signal, align: "right", adv: 13.2 });
  g.globalAlpha = 1;
  // rule draws left to right
  const rw = (W - 2 * M) * easeOut(ramp(t, 0.1, 0.6));
  line(g, M, 124, M + rw, 124, P.dim, 1.5);
  rect(g, M, 123, Math.min(rw, 240), 3, P.primary);

  // ---------------- Live capture ----------------
  const LX = M, LY = 196, LW = 720, LH = 704;
  g.globalAlpha = boot(1);
  text(g, "CAM 2-A", LX, 168, { font: F, size: 17, weight: 500, track: 3.4, color: P.signal });
  text(g, "LIVE", LX + 104, 168, { font: F, size: 17, weight: 400, track: 3.4, color: P.mid });
  text(g, "1/60   F2.8   ISO 1600", LX + LW, 168, { font: F, size: 15, weight: 400, track: 2.4, color: P.mid, align: "right" });
  g.globalAlpha = 1;
  rect(g, LX, LY, LW, LH, P.field);

  // Image reveals top to bottom behind a calm scan line
  const rev = easeOut(ramp(t, 0.8, 0.9));
  let img = null;
  if (rev > 0) {
    g.save();
    g.beginPath(); g.rect(LX, LY, LW, LH * rev); g.clip();
    g.filter = "contrast(1.1) brightness(.92)";
    img = cover(g, portrait, LX, LY, LW, LH, 1.08, 0.5, 0.42);
    g.filter = "none";
    // cool monochrome, like a station camera feed
    g.globalCompositeOperation = "multiply"; rect(g, LX, LY, LW, LH, "#a9bddf");
    g.globalCompositeOperation = "source-over";
    g.restore();
    if (rev < 1) line(g, LX, LY + LH * rev, LX + LW, LY + LH * rev, P.signal, 2);
  } else {
    img = cover({ drawImage() {} }, portrait, LX, LY, LW, LH, 1.08, 0.5, 0.42);
  }
  strokeRect(g, LX, LY, LW, LH, P.dim, 1.5);
  const LP = (k) => [img.x + LANDMARKS[k][0] * img.iw, img.y + LANDMARKS[k][1] * img.ih];

  // Landmarks appear one by one, then measurement lines
  const marks = ["eyeL", "eyeR", "nasion", "noseTip", "alarL", "alarR", "mouthL", "mouthR", "menton", "zygL", "zygR", "jawL", "jawR"];
  g.save(); g.beginPath(); g.rect(LX, LY, LW, LH); g.clip();
  marks.forEach((k, i) => {
    const a = ramp(t, 1.35 + i * 0.09, 0.12);
    if (!a) return;
    const [x, y] = LP(k);
    g.globalAlpha = a;
    strokeRect(g, x - 5, y - 5, 10, 10, P.signal, 1.5);
  });
  g.globalAlpha = 1;
  const m = ramp(t, 2.6, 0.5);
  if (m > 0) {
    g.globalAlpha = m;
    const [ax, ay] = LP("eyeL"), [bx, by] = LP("eyeR");
    // IPD
    line(g, ax, ay - 46, bx, by - 46, P.signal, 1.5);
    line(g, ax, ay - 54, ax, ay - 12, P.signal, 1); line(g, bx, by - 54, bx, by - 12, P.signal, 1);
    text(g, "IPD  " + fmt(MEAS[0][1] + vnoise(t * 5, 1) * 0.3 * (1 - ramp(t, 3.2, 0.4))), (ax + bx) / 2, ay - 60, { font: F, size: 16, weight: 500, track: 2, color: P.signal, align: "center" });
    // Nasion to menton, on the right
    const [nx, ny] = LP("nasion"), [mx, my] = LP("menton"), [zx] = LP("zygR");
    const vx = zx + 40;
    line(g, vx, ny, vx, my, P.signal, 1.5);
    line(g, vx - 8, ny, vx + 8, ny, P.signal, 1); line(g, vx - 8, my, vx + 8, my, P.signal, 1);
    line(g, nx + 10, ny, vx - 10, ny, P.dim, 1, [3, 5]); line(g, mx + 10, my, vx - 10, my, P.dim, 1, [3, 5]);
    text(g, "N–M", vx + 16, (ny + my) / 2 - 4, { font: F, size: 15, weight: 500, track: 2, color: P.mid });
    text(g, fmt(MEAS[1][1]), vx + 16, (ny + my) / 2 + 18, { font: F, size: 16, weight: 500, track: 1, color: P.signal });
    // Bizygomatic width, low and quiet
    const [zlx, zly] = LP("zygL");
    line(g, zlx, zly + 2, zx, zly + 2, P.dim, 1, [2, 4]);
    // Mesh: a few honest construction lines, not a web
    g.globalAlpha = m * 0.32;
    const tri = [["eyeL", "noseTip"], ["eyeR", "noseTip"], ["noseTip", "mouthL"], ["noseTip", "mouthR"], ["mouthL", "menton"], ["mouthR", "menton"]];
    tri.forEach(([p, q]) => { const [x0, y0] = LP(p), [x1, y1] = LP(q); line(g, x0, y0, x1, y1, P.signal, 1); });
    g.globalAlpha = 1;
  }
  // Face box: wide while searching, settles onto the face at lock
  const fb = LANDMARKS.face;
  const lk = easeOut(ramp(t, 3.2, 0.5));
  if (t > 1.2) {
    const pad0 = 70, pad1 = 18, pp = lerp(pad0, pad1, lk);
    const x0 = img.x + fb[0] * img.iw - pp, y0 = img.y + fb[1] * img.ih - pp;
    const x1 = img.x + fb[2] * img.iw + pp, y1 = img.y + fb[3] * img.ih + pp;
    const L = 34, col = lk > 0.99 ? P.signal : P.mid;
    g.beginPath();
    g.moveTo(x0, y0 + L); g.lineTo(x0, y0); g.lineTo(x0 + L, y0);
    g.moveTo(x1 - L, y0); g.lineTo(x1, y0); g.lineTo(x1, y0 + L);
    g.moveTo(x1, y1 - L); g.lineTo(x1, y1); g.lineTo(x1 - L, y1);
    g.moveTo(x0 + L, y1); g.lineTo(x0, y1); g.lineTo(x0, y1 - L);
    g.strokeStyle = col; g.lineWidth = 2; g.stroke();
    text(g, lk > 0.99 ? "FACE 01   LOCKED" : "FACE 01   TRACKING", x0, y0 - 14, { font: F, size: 15, weight: 500, track: 2.4, color: col });
    text(g, "Q " + fmt(0.91 + vnoise(t * 3, 4) * 0.01, 2), x1, y0 - 14, { font: F, size: 15, weight: 400, track: 2, color: P.mid, align: "right" });
  }
  g.restore();
  // Timestamp burned into the feed
  if (rev > 0.98) {
    rect(g, LX, LY + LH - 34, 250, 34, "rgba(4,6,10,.72)");
    tnum(g, `214:${pad(met / 3600 % 24, 2)}:${pad(met / 60 % 60, 2)}:${pad(met % 60, 2)}.${pad((t * 30) % 30, 2)}`, LX + 14, LY + LH - 11, { font: F, size: 15, color: P.mid, adv: 9.2 });
  }

  // ---------------- Record ----------------
  const RX = 852, RY = 196, RW = 420, RH = 470;
  g.globalAlpha = boot(2);
  text(g, "RECORD", RX, 168, { font: F, size: 17, weight: 500, track: 3.4, color: P.signal });
  text(g, "0447-K", RX + 118, 168, { font: F, size: 17, weight: 400, track: 3.4, color: P.mid });
  g.globalAlpha = 1;
  rect(g, RX, RY, RW, RH, P.field);
  const rec = ramp(t, 2.3, 0.4);
  if (t > 1.5 && rec < 1) {
    const dots = ".".repeat(1 + Math.floor(t * 4) % 3);
    text(g, "RETRIEVING" + dots, RX + RW / 2, RY + RH / 2 + 6, { font: F, size: 16, weight: 500, track: 3.5, color: P.mid, align: "center", alpha: 1 - rec });
  }
  if (rec > 0) {
    g.save(); g.globalAlpha = rec;
    g.beginPath(); g.rect(RX, RY, RW, RH); g.clip();
    // An older ID photo: flatter, lower contrast, a little warmer, slightly different crop
    // An older ID print: tighter crop, flatter tone, a fine print screen
    g.filter = "contrast(1.25) brightness(.8) grayscale(1)";
    const ri = cover(g, portrait, RX, RY, RW, RH, 1.3, 0.47, 0.38);
    g.filter = "none";
    g.globalCompositeOperation = "multiply"; rect(g, RX, RY, RW, RH, "#b9c2d2");
    g.globalAlpha = rec * 0.35;
    for (let y = RY; y < RY + RH; y += 4) rect(g, RX, y, RW, 1, "#000");
    g.globalAlpha = rec;
    g.globalCompositeOperation = "source-over";
    ["eyeL", "eyeR", "noseTip", "mouthL", "mouthR", "menton"].forEach((k) => {
      const x = ri.x + LANDMARKS[k][0] * ri.iw, y = ri.y + LANDMARKS[k][1] * ri.ih;
      rect(g, x - 3, y - 3, 6, 6, P.primary);
    });
    g.restore();
  }
  strokeRect(g, RX, RY, RW, RH, P.dim, 1.5);
  g.globalAlpha = boot(2);
  text(g, "ISSUED MET 088:14", RX, RY + RH + 30, { font: F, size: 14, weight: 400, track: 2.4, color: P.mid });
  text(g, "ROSTER 07 / 12", RX + RW, RY + RH + 30, { font: F, size: 14, weight: 400, track: 2.4, color: P.mid, align: "right" });

  // Measurement table
  const TY = 740;
  text(g, "LANDMARK", RX, TY, { font: F, size: 13, weight: 500, track: 2.6, color: P.mid });
  ["LIVE", "REC", "Δ MM"].forEach((h, i) => text(g, h, RX + 250 + i * 85, TY, { font: F, size: 13, weight: 500, track: 2.6, color: P.mid, align: "right" }));
  g.globalAlpha = 1;
  line(g, RX, TY + 12, RX + RW, TY + 12, P.dim, 1);
  MEAS.forEach(([lab, live, recv], i) => {
    const y = TY + 46 + i * 32;
    const vis = ramp(t, 1.6 + i * 0.15, 0.2);
    if (!vis) return;
    const settle = ramp(t, 3.0 + i * 0.08, 0.5);
    const lv = live + vnoise(t * 6 + i * 3, 7 + i) * 0.9 * (1 - settle);
    const d = Math.round((lv - recv) * 10) / 10 || 0;
    g.globalAlpha = vis;
    text(g, lab, RX, y, { font: F, size: 15, weight: 400, track: 1.6, color: P.signal });
    tnum(g, fmt(lv), RX + 250, y, { font: F, size: 16, color: P.signal, align: "right", adv: 9.6 });
    tnum(g, rec > 0.5 ? fmt(recv) : "—", RX + 335, y, { font: F, size: 16, color: P.mid, align: "right", adv: 9.6 });
    tnum(g, rec > 0.5 ? (d >= 0 ? "+" : "−") + fmt(Math.abs(d)) : "", RX + 420, y, { font: F, size: 16, color: Math.abs(d) > 1 ? P.alert : P.signal, align: "right", adv: 9.6 });
    g.globalAlpha = 1;
  });

  // ---------------- Verification ----------------
  const VX = 1336, VW = W - M - VX;
  g.globalAlpha = boot(3);
  text(g, "VERIFICATION", VX, 168, { font: F, size: 17, weight: 500, track: 3.4, color: P.signal });
  text(g, "PIS 4.2", VX + VW, 168, { font: F, size: 15, weight: 400, track: 2.4, color: P.mid, align: "right" });
  g.globalAlpha = 1;

  // The beat: one flat color field, cut in (not faded) at T_CONFIRM
  const BY = 196, BH = 236;
  if (t >= T_CONFIRM) {
    rect(g, VX, BY, VW, BH, P.primary);
    text(g, "IDENTITY", VX + 32, BY + 56, { font: F, size: 20, weight: 500, track: 6, color: P.signal });
    text(g, "CONFIRMED", VX + 28, BY + 148, { font: F, size: 78, weight: 500, track: 2, color: P.signal });
    text(g, "MATCH", VX + 32, BY + 206, { font: F, size: 16, weight: 500, track: 3, color: P.signal, alpha: 0.75 });
    tnum(g, fmt(content.match) + " %", VX + 116, BY + 206, { font: F, size: 18, weight: 500, color: P.signal, adv: 11 });
    text(g, "ACCEPT ≥ " + fmt(ACCEPT * 100) + " %", VX + VW - 32, BY + 206, { font: F, size: 16, weight: 400, track: 2, color: P.signal, align: "right", alpha: 0.75 });
  } else {
    strokeRect(g, VX, BY, VW, BH, P.dim, 1.5);
    const phase = t < T_LOCK ? "COMPARING" : "VERIFYING";
    text(g, phase, VX + 32, BY + 56, { font: F, size: 20, weight: 500, track: 6, color: P.mid, alpha: boot(3) });
    const k = clamp((t - 0.8) / (T_CONFIRM - 0.8));
    rect(g, VX + 32, BY + BH - 44, (VW - 64) * k, 4, P.mid);
    rect(g, VX + 32, BY + BH - 44, VW - 64, 1, P.dim);
  }

  // Subject
  const nm = ramp(t, T_CONFIRM + 0.15, 0.35);
  if (nm > 0) {
    g.globalAlpha = nm;
    text(g, content.name.toUpperCase(), VX, 506, { font: F, size: 46, weight: 500, track: 2, color: P.signal });
    text(g, content.detail.toUpperCase(), VX, 548, { font: F, size: 18, weight: 400, track: 3.6, color: P.mid });
    g.globalAlpha = 1;
  } else if (t > 1) {
    text(g, "SUBJECT UNVERIFIED", VX, 506, { font: F, size: 18, weight: 500, track: 3.6, color: P.dim });
  }

  // Score against threshold, with real axes
  const GX = VX + 44, GY = 640, GW = VW - 44, GH = 196;
  const y01 = (v) => GY + GH - (clamp(v, 0.4, 1) - 0.4) / 0.6 * GH;
  const x01 = (tau) => GX + tau / 8 * GW;
  rect(g, VX, 628, VW, GH + 52, P.field);
  g.globalAlpha = boot(4);
  text(g, "MATCH SCORE", VX, 612, { font: F, size: 13, weight: 500, track: 2.6, color: P.mid });
  [0.4, 0.6, 0.8, 1.0].forEach((v) => {
    line(g, GX, y01(v), GX + GW, y01(v), P.faint, 1);
    tnum(g, v.toFixed(1), GX - 12, y01(v) + 5, { font: F, size: 13, color: P.mid, align: "right", adv: 8 });
  });
  line(g, GX, GY, GX, GY + GH, P.dim, 1.5);
  line(g, GX, GY + GH, GX + GW, GY + GH, P.dim, 1.5);
  for (let s = 0; s <= 8; s++) line(g, x01(s), GY + GH, x01(s), GY + GH + (s % 2 ? 4 : 8), P.dim, 1);
  text(g, "0", x01(0), GY + GH + 26, { font: F, size: 12, color: P.mid, align: "center" });
  text(g, "8 S", x01(8), GY + GH + 26, { font: F, size: 12, track: 1.5, color: P.mid, align: "right" });
  g.globalAlpha = 1;
  line(g, GX, y01(ACCEPT), GX + GW, y01(ACCEPT), P.alert, 1.5, [8, 6]);
  text(g, "ACCEPT " + ACCEPT.toFixed(3), GX + 12, y01(ACCEPT) - 10, { font: F, size: 13, weight: 500, track: 2, color: P.alert });
  if (t > 0.8) {
    g.beginPath();
    for (let tau = 0.8; tau <= t; tau += 1 / 30) {
      const x = x01(tau), y = y01(score(tau, final));
      tau === 0.8 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.strokeStyle = P.signal; g.lineWidth = 2; g.stroke();
    const cur = score(t, final);
    rect(g, x01(t) - 4, y01(cur) - 4, 8, 8, P.signal);
    tnum(g, cur.toFixed(3), VX + VW, 612, { font: F, size: 16, weight: 500, color: P.signal, align: "right", adv: 10 });
    text(g, t >= T_CONFIRM ? "FINAL" : "EST", VX + VW - 74, 612, { font: F, size: 13, weight: 500, track: 2.6, color: P.mid, align: "right" });
    if (t >= T_LOCK) {
      line(g, x01(T_LOCK), y01(ACCEPT), x01(T_LOCK), GY + GH, P.dim, 1, [2, 4]);
      text(g, "LOCK 3.6", x01(T_LOCK) + 8, GY + GH - 10, { font: F, size: 12, weight: 500, track: 1.8, color: P.mid });
    }
  }

  // ---------------- Footer: the airlock this screen guards ----------------
  const FY = 964;
  line(g, M, 932, W - M, 932, P.dim, 1.5);
  g.globalAlpha = boot(5);
  text(g, "AIRLOCK 2", M, FY + 22, { font: F, size: 14, weight: 500, track: 2.8, color: P.mid });
  // schematic: outer door | chamber with occupant | inner door
  const SX = M + 150, SW = 200, SY = FY + 4;
  const released = t > 5.0;
  rect(g, SX, SY, 6, 24, P.signal);                                  // outer door: sealed
  strokeRect(g, SX + 10, SY, SW, 24, P.dim, 1.5);                    // chamber
  rect(g, SX + 10 + SW / 2 - 4, SY + 6, 8, 12, P.signal);            // occupant
  rect(g, SX + SW + 14, SY, 6, 24, released ? P.primary : P.alert);  // inner door
  text(g, released ? "INNER RELEASED" : "INNER HELD", SX + SW + 34, SY + 18, { font: F, size: 13, weight: 500, track: 2.4, color: released ? P.signal : P.alert });
  const kpa = 101.2 + vnoise(t * 0.7, 9) * 0.04;
  text(g, "P", 690, FY + 22, { font: F, size: 14, weight: 500, track: 2.8, color: P.mid });
  tnum(g, fmt(kpa) + " KPA", 712, FY + 22, { font: F, size: 16, color: P.signal, adv: 9.8 });
  text(g, "Δ STATION", 900, FY + 22, { font: F, size: 14, weight: 500, track: 2.8, color: P.mid });
  tnum(g, (kpa - 101.3 >= 0 ? "+" : "−") + fmt(Math.abs(kpa - 101.3)), 1040, FY + 22, { font: F, size: 16, color: P.signal, adv: 9.8 });
  text(g, "O2", 1140, FY + 22, { font: F, size: 14, weight: 500, track: 2.8, color: P.mid });
  tnum(g, "20.9 %", 1176, FY + 22, { font: F, size: 16, color: P.signal, adv: 9.8 });

  // Lived-in: a degraded sensor nobody has fixed, and a counter that never stops
  rect(g, 1336, FY + 7, 10, 10, P.alert);
  text(g, "CAM 2-B DEGRADED   SVC OVERDUE 41 D", 1356, FY + 18, { font: F, size: 13, weight: 500, track: 2, color: P.alert });
  tnum(g, "FR " + pad(4118 + t * 30, 6), W - M, FY + 46, { font: F, size: 13, color: P.mid, align: "right", adv: 8.4 });
  g.globalAlpha = 1;
}
