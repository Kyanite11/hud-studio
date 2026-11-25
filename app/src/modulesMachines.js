// Machines and creatures: a giant robot, a work mech, a spider tank, a giant
// creature, an anomaly, an arcology tower, a city block, a rail cannon, a
// gunship and a motorbike. Original designs in the manner of late-80s and
// 90s anime mecha and city sci-fi, drawn as engineering wireframes. Every
// dialect has them in the gallery; Siren's templates use them by default.
// Each model fits itself to its box, turns slowly and has a motion of its
// own (a gait, rotors, a scan, a charge running up the rails).

import { THREE, V, polyline, segments, circle, edgesOf, group } from "./vector.js";
import { def3d, camera, callout, turn } from "./modules3d.js";
import { hash1 } from "./util.js";

const TAU = Math.PI * 2;
const SIDES = [-1, 1];

// ------------------------------------------------------------ builders

// The corners of one section round centre c, in the plane of unit vectors
// u and v: 4 is a box, 8 a box with chamfered corners, anything else round.
function ringPts(c, u, v, rx, ry, n) {
  const out = [];
  if (n === 4 || n === 8) {
    const k = 0.62;
    const q = n === 8 ? [[1, -k], [1, k], [k, 1], [-k, 1], [-1, k], [-1, -k], [-k, -1], [k, -1]] : [[1, -1], [1, 1], [-1, 1], [-1, -1]];
    for (const [a, b] of q) out.push(c.clone().addScaledVector(u, a * rx).addScaledVector(v, b * ry));
  } else {
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; out.push(c.clone().addScaledVector(u, Math.cos(a) * rx).addScaledVector(v, Math.sin(a) * ry)); }
  }
  return out;
}
// A body lofted through sections along a path: pts [[x, y, z]], sz
// [[across, up]] per point. A ring at every section, a line along every
// corner. The path may run any way; vertical paths put `across` on x.
function loft(pts, sz, n = 8, role = "line", ringRole) {
  const P = pts.map((p) => V(...p));
  const rings = P.map((p, i) => {
    const d = (i === 0 ? P[1].clone().sub(P[0]) : i === P.length - 1 ? P[i].clone().sub(P[i - 1]) : P[i + 1].clone().sub(P[i - 1])).normalize();
    const up = Math.abs(d.y) > 0.9 ? V(0, 0, 1) : V(0, 1, 0);
    const u = new THREE.Vector3().crossVectors(d, up).normalize();
    const v = new THREE.Vector3().crossVectors(u, d).normalize();
    return ringPts(p, u, v, sz[i][0], sz[i][1], n);
  });
  const g = new THREE.Group();
  for (const r of rings) g.add(polyline(r, ringRole || role, true));
  for (let k = 0; k < rings[0].length; k++) g.add(polyline(rings.map((r) => r[k]), role));
  return g;
}
// A flat plate cut to an outline (x, y in its own plane), d thick, placed
// at `at` and turned by `rot`
function plate(poly, d, at = [0, 0, 0], rot = [0, 0, 0], role = "line") {
  const f = poly.map(([x, y]) => V(x, y, d / 2)), b = poly.map(([x, y]) => V(x, y, -d / 2));
  const g = group(polyline(f, role, true), polyline(b, role, true), segments(f.map((p, i) => [p, b[i]]), "dim"));
  g.position.set(...at); g.rotation.set(...rot);
  return g;
}
function box(w, h, d, at = [0, 0, 0], rot = [0, 0, 0], role = "line") {
  const b = edgesOf(new THREE.BoxGeometry(w, h, d), role);
  b.position.set(...at); b.rotation.set(...rot);
  return b;
}
// A ring standing across the x axis (a coil, a wheel seen from the front)
function hoop(r, x, y, z, n = 24, role = "line") {
  return polyline(ringPts(V(x, y, z), V(0, 1, 0), V(0, 0, 1), r, r, n), role, true);
}
const flipX = (poly, s) => poly.map(([x, y]) => [x * s, y]);

// -------------------------------------------------------------- models

// Giant robot: tall and lean, armoured plates over a slim frame, block
// pylons standing above the shoulders, a single raked horn, a visor slit.
function buildMech() {
  const s = new THREE.Group();
  s.add(loft([[0, -0.25, 0], [0, 0.05, 0]], [[0.32, 0.2], [0.36, 0.22]]));                       // pelvis
  s.add(plate([[-0.12, 0], [0.12, 0], [0.06, -0.3], [-0.06, -0.3]], 0.05, [0, -0.08, 0.24]));    // codpiece
  s.add(loft([[0, 0.05, 0], [0, 0.3, 0]], [[0.22, 0.16], [0.24, 0.17]]));                        // waist
  s.add(loft([[0, 0.3, 0], [0, 0.7, 0.02], [0, 1.05, 0.02], [0, 1.25, 0]], [[0.3, 0.2], [0.44, 0.28], [0.46, 0.3], [0.34, 0.22]])); // chest
  const vent = []; for (const y of [0.74, 0.82, 0.9]) for (const sg of SIDES) vent.push([[sg * 0.12, y, 0.31], [sg * 0.3, y - 0.03, 0.29]]);
  s.add(segments(vent, "dim"));
  s.add(box(0.5, 0.45, 0.22, [0, 0.85, -0.36]));                                                  // backpack
  for (const sg of SIDES) s.add(loft([[sg * 0.14, 0.62, -0.42], [sg * 0.16, 0.5, -0.5]], [[0.07, 0.07], [0.09, 0.09]], 10));
  s.add(loft([[0, 1.25, 0], [0, 1.38, 0]], [[0.08, 0.08], [0.07, 0.07]]));                        // neck
  s.add(loft([[0, 1.36, 0.02], [0, 1.5, 0.04], [0, 1.63, 0.02]], [[0.1, 0.12], [0.13, 0.14], [0.08, 0.1]])); // head
  s.add(polyline([[-0.11, 1.53, 0.14], [0, 1.49, 0.19], [0.11, 1.53, 0.14]], "mark"));            // visor
  s.add(plate([[0, 0], [0.035, 0.06], [0, 0.46], [-0.035, 0.06]], 0.03, [0, 1.6, 0.1], [-0.55, 0, 0])); // horn
  for (const sg of SIDES) {
    s.add(plate(flipX([[0, 0], [0.24, 0.07], [0.3, 0.13], [0, 0.07]], sg), 0.02, [sg * 0.12, 1.53, -0.02], [0, -sg * 0.5, 0])); // ear fins
    s.add(plate(flipX([[0, 0], [0.32, 0], [0.38, 0.25], [0.3, 0.64], [0.08, 0.52], [0, 0.2]], sg), 0.42, [sg * 0.42, 0.98, 0])); // pylon
    s.add(loft([[sg * 0.6, 1.0, 0], [sg * 0.66, 0.46, 0.02]], [[0.11, 0.11], [0.1, 0.1]]));         // upper arm
    s.add(loft([[sg * 0.66, 0.44, 0.02], [sg * 0.7, -0.15, 0.1]], [[0.13, 0.13], [0.15, 0.14]]));   // forearm
    s.add(box(0.12, 0.18, 0.12, [sg * 0.71, -0.29, 0.11]));                                         // hand
    s.add(loft([[sg * 0.18, -0.15, 0], [sg * 0.22, -0.9, 0.03]], [[0.15, 0.15], [0.12, 0.12]]));   // thigh
    s.add(plate([[-0.08, 0], [0.08, 0], [0.06, 0.22], [0, 0.3], [-0.06, 0.22]], 0.04, [sg * 0.22, -1.08, 0.17], [-0.15, 0, 0])); // knee
    s.add(loft([[sg * 0.22, -0.95, 0.02], [sg * 0.24, -1.4, 0], [sg * 0.25, -1.75, -0.02]], [[0.13, 0.14], [0.17, 0.18], [0.14, 0.15]])); // shin
    s.add(plate([[-0.18, 0], [0.34, 0], [0.3, 0.08], [0.04, 0.16], [-0.18, 0.14]], 0.22, [sg * 0.25, -1.96, 0], [0, -Math.PI / 2, 0])); // foot
  }
  return { obj: s, anchors: [["HEAD UNIT", V(0, 1.52, 0.16)], ["SHOULDER PYLON", V(0.66, 1.5, 0)], ["KNEE ARMOUR", V(0.22, -1.0, 0.2)]] };
}

// Work mech: a stocky industrial walker, a cab with a wide window, a claw
// on one arm, exhaust stacks behind, warning stripes on the hip.
function buildLabor() {
  const s = new THREE.Group();
  s.add(loft([[0, 0, 0], [0, 0.55, 0.05], [0, 0.85, 0]], [[0.45, 0.4], [0.55, 0.48], [0.45, 0.38]])); // cab
  s.add(polyline([[-0.32, 0.42, 0.5], [0.32, 0.42, 0.5], [0.26, 0.72, 0.4], [-0.26, 0.72, 0.4]], "mark", true)); // window
  s.add(box(0.32, 0.16, 0.24, [0, 0.95, 0.1]));                                                    // sensor head
  s.add(segments([[[-0.12, 1.04, 0.22], [0.12, 1.04, 0.22]]], "mark"));                            // light bar
  s.add(box(0.64, 0.2, 0.42, [0, -0.12, 0]));                                                      // hip
  const st = []; for (let i = 0; i < 6; i++) st.push([[-0.28 + i * 0.1, -0.21, 0.215], [-0.2 + i * 0.1, -0.03, 0.215]]);
  s.add(segments(st, "mark"));
  for (const sg of SIDES) {
    s.add(loft([[sg * 0.32, -0.2, 0], [sg * 0.38, -0.7, 0.08]], [[0.16, 0.16], [0.15, 0.15]]));     // thigh
    s.add(loft([[sg * 0.38, -0.7, 0.08], [sg * 0.4, -1.25, 0]], [[0.2, 0.2], [0.23, 0.23]]));       // shin
    s.add(box(0.34, 0.14, 0.58, [sg * 0.4, -1.34, 0.07]));                                          // foot
    s.add(box(0.24, 0.28, 0.32, [sg * 0.66, 0.6, 0]));                                              // shoulder
    s.add(loft([[sg * 0.25, 0.45, -0.45], [sg * 0.25, 1.1, -0.45]], [[0.06, 0.06], [0.06, 0.06]], 10)); // stack
  }
  s.add(loft([[0.72, 0.5, 0], [0.82, 0.02, 0.15], [0.84, -0.3, 0.36]], [[0.12, 0.12], [0.14, 0.14], [0.11, 0.11]])); // claw arm
  for (const sg of SIDES) s.add(plate([[0, 0], [0.05, -0.04], [0.1, -0.3], [0.04, -0.34], [0.02, -0.1]], 0.05, [0.84 + sg * 0.05, -0.38, 0.38], [0, 0, sg * 0.25]));
  s.add(loft([[-0.72, 0.5, 0], [-0.78, 0.05, 0.12], [-0.8, -0.22, 0.24]], [[0.12, 0.12], [0.13, 0.13], [0.12, 0.12]])); // other arm
  s.add(box(0.16, 0.2, 0.16, [-0.8, -0.36, 0.26]));
  return { obj: s, anchors: [["CAB", V(0, 0.6, 0.48)], ["CLAW", V(0.84, -0.5, 0.38)], ["EXHAUST", V(0.25, 1.1, -0.45)]] };
}

// Giant creature: a hunched biped leaning forward, ridge plates down the
// back and tail, small forelimbs, heavy legs. The tail sways.
function buildKaiju() {
  const s = new THREE.Group();
  const spine = [[-0.5, 0.0, 0], [-0.2, 0.35, 0], [0.1, 0.75, 0], [0.3, 1.1, 0], [0.5, 1.35, 0], [0.75, 1.5, 0], [1.05, 1.52, 0], [1.3, 1.45, 0]];
  s.add(loft(spine, [[0.45, 0.42], [0.55, 0.5], [0.5, 0.46], [0.36, 0.34], [0.26, 0.24], [0.24, 0.22], [0.19, 0.16], [0.06, 0.05]], 10));
  s.add(loft([[0.8, 1.36, 0], [1.24, 1.28, 0]], [[0.15, 0.05], [0.05, 0.03]], 8));                // jaw
  s.add(segments(SIDES.map((sg) => [[1.02, 1.6, sg * 0.12], [1.12, 1.58, sg * 0.1]]), "mark"));    // eyes
  const ridge = (at, h, lean) => plate([[-0.08, 0], [0.08, 0], [0.01, h]], 0.02, at, [0, 0, lean]);
  [[-0.24, 0.84], [0.04, 1.2], [0.26, 1.48], [0.48, 1.66]].forEach(([x, y], i) => s.add(ridge([x - 0.14, y - 0.05, 0], 0.26 + (i % 2) * 0.08, 0.55)));
  const tail = new THREE.Group(); tail.position.set(-0.5, 0, 0);
  const tp = [[0, 0, 0], [-0.5, -0.25, 0], [-1.0, -0.45, 0], [-1.5, -0.55, 0], [-2.0, -0.55, 0], [-2.4, -0.5, 0]];
  tail.add(loft(tp, [[0.42, 0.4], [0.33, 0.3], [0.24, 0.22], [0.16, 0.14], [0.09, 0.08], [0.02, 0.02]], 10));
  [[-0.45, 0.1, 0.22], [-0.95, -0.17, 0.18], [-1.45, -0.32, 0.14], [-1.95, -0.39, 0.1]].forEach(([x, y, h]) => tail.add(ridge([x, y, 0], h, 1.1)));
  s.add(tail);
  for (const sg of SIDES) {
    s.add(loft([[-0.3, 0.1, sg * 0.38], [0.0, -0.55, sg * 0.46], [-0.25, -1.15, sg * 0.42]], [[0.3, 0.3], [0.22, 0.22], [0.14, 0.14]], 10)); // leg
    s.add(loft([[-0.25, -1.15, sg * 0.42], [0.12, -1.28, sg * 0.42]], [[0.16, 0.08], [0.2, 0.06]], 8)); // foot
    s.add(segments([-0.1, 0, 0.1].map((dz) => [[0.12, -1.28, sg * 0.42 + dz], [0.24, -1.32, sg * 0.42 + dz * 1.4]]), "line"));
    s.add(loft([[0.45, 1.1, sg * 0.3], [0.7, 0.75, sg * 0.42], [0.95, 0.7, sg * 0.36]], [[0.1, 0.1], [0.08, 0.08], [0.06, 0.06]], 8)); // arm
    s.add(segments([-0.04, 0, 0.04].map((dz) => [[0.95, 0.7, sg * 0.36 + dz], [1.05, 0.6, sg * 0.36 + dz * 1.5]]), "line"));
  }
  return {
    obj: s, parts: { tail },
    animate: (P, t) => { P.tail.rotation.y = Math.sin(t * 0.7) * 0.28; P.tail.rotation.z = Math.sin(t * 0.5 + 1) * 0.05; },
    anchors: [["HEAD", V(1.05, 1.56, 0)], ["DORSAL RIDGE", V(0.2, 1.5, 0)], ["HIND LIMB", V(0, -0.55, 0.46)]],
  };
}

// Anomaly: a faceted spindle hanging in the air, a core inside it, three
// rings of shards turning round it at different rates, a halo below.
function buildAnomaly() {
  const s = new THREE.Group();
  const body = loft([[0, -1.3, 0], [0, -0.55, 0], [0, 0, 0], [0, 0.55, 0], [0, 1.3, 0]], [[0.002, 0.002], [0.32, 0.32], [0.46, 0.46], [0.32, 0.32], [0.002, 0.002]], 6);
  const spindle = group(body); s.add(spindle);
  s.add(edgesOf(new THREE.OctahedronGeometry(0.13, 0), "mark"));
  const rings = [0.95, 1.2, 1.45].map((r, k) => {
    const g = new THREE.Group();
    g.add(circle(r, 96, k === 1 ? "line" : "dim", "xz", 0));
    const n = 6 + k * 3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, sh = plate([[0, -0.08], [0.05, 0], [0, 0.12 + 0.05 * (i % 2)], [-0.05, 0]], 0.02, [Math.cos(a) * r, 0, Math.sin(a) * r], [0, -a, 0]);
      g.add(sh);
    }
    const tilt = group(g); tilt.rotation.set([0.35, -0.6, 1.2][k], 0, [0.2, 0.5, -0.3][k]);
    s.add(tilt);
    return g;
  });
  const halo = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, b = a + TAU / 48; halo.push([[Math.cos(a) * 0.6, -1.7, Math.sin(a) * 0.6], [Math.cos(b) * 0.6, -1.7, Math.sin(b) * 0.6]]); }
  s.add(segments(halo, "dim"));
  const beam = []; for (let y = -1.62; y < -1.35; y += 0.06) beam.push([[0, y, 0], [0, y + 0.03, 0]]);
  s.add(segments(beam, "dim"));
  return {
    obj: s, parts: { spindle, rings },
    animate: (P, t) => { P.spindle.rotation.y = t * 0.25; P.rings.forEach((g, k) => { g.rotation.y = t * [0.4, -0.28, 0.18][k]; }); P.spindle.position.y = Math.sin(t * 0.6) * 0.05; },
    anchors: [["CORE", V(0, 0.13, 0)], ["SHELL", V(0.46, 0, 0)], ["FIELD RING", V(1.2, 0, 0)]],
  };
}

// Arcology tower: a city in one building. Tiers stepping back as it
// rises, floor lines all the way up, fins at the base, a sky pad on the
// first setback, a spire with a warning light.
function buildArcology() {
  const s = new THREE.Group();
  const tiers = [[-2, -1.0, 0.72, 0.62, 0.66, 0.56], [-0.95, -0.1, 0.55, 0.47, 0.51, 0.43], [-0.05, 0.8, 0.42, 0.36, 0.38, 0.32], [0.85, 1.5, 0.3, 0.26, 0.26, 0.22], [1.55, 1.9, 0.16, 0.14, 0.12, 0.1]];
  const floors = [];
  for (const [y0, y1, ax, az, bx, bz] of tiers) {
    s.add(loft([[0, y0, 0], [0, y1, 0]], [[ax, az], [bx, bz]]));
    for (let y = y0 + 0.1; y < y1 - 0.03; y += 0.1) {
      const k = (y - y0) / (y1 - y0), r = ringPts(V(0, y, 0), V(1, 0, 0), V(0, 0, 1), ax + (bx - ax) * k, az + (bz - az) * k, 8);
      for (let i = 0; i < 8; i++) floors.push([r[i], r[(i + 1) % 8]]);
    }
  }
  s.add(segments(floors, "dim"));
  for (const sg of SIDES) {
    s.add(plate([[0, 0], [0.22, 0], [0.04, 0.9], [0, 0.9]], 0.03, [sg * 0.72, -2, 0], [0, sg > 0 ? 0 : Math.PI, 0]));
    s.add(plate([[0, 0], [0.2, 0], [0.04, 0.8], [0, 0.8]], 0.03, [0, -2, sg * 0.62], [0, -sg * Math.PI / 2, 0]));
  }
  s.add(box(1.9, 0.22, 1.7, [0, -2.11, 0]));                                                       // podium
  const pad = circle(0.13, 32, "mark", "xz", -0.93); pad.position.set(0.42, 0, 0.3); s.add(pad);
  s.add(polyline([[0, 1.9, 0], [0, 2.7, 0]], "line"));
  s.add(segments([[[-0.1, 2.1, 0], [0.1, 2.1, 0]], [[-0.06, 2.3, 0], [0.06, 2.3, 0]], [[0, 2.2, -0.08], [0, 2.2, 0.08]]], "line"));
  const lamp = circle(0.03, 12, "mark", "xz", 2.72); s.add(lamp);
  return {
    obj: s, parts: { lamp },
    animate: (P, t) => { P.lamp.visible = (t % 1.6) < 0.5; },
    anchors: [["SPIRE", V(0, 2.5, 0)], ["SKY PAD", V(0.42, -0.93, 0.3)], ["PODIUM", V(0.95, -2.05, 0.85)]],
  };
}

// City block: four by four blocks of buildings on a street grid, one of
// them marked as the target, and a scan plane sweeping across.
function buildCity() {
  const s = new THREE.Group();
  const N = 4, B = 0.8, R = 0.22, span = N * B + (N - 1) * R, o = -span / 2;
  s.add(polyline([[o - 0.1, 0, o - 0.1], [-o + 0.1, 0, o - 0.1], [-o + 0.1, 0, -o + 0.1], [o - 0.1, 0, -o + 0.1]], "dim", true));
  const dash = [];
  for (let k = 1; k < N; k++) {
    const m = o + k * (B + R) - R / 2;
    for (let u = o; u < -o; u += 0.16) { dash.push([[m, 0, u], [m, 0, u + 0.07]], [[u, 0, m], [u + 0.07, 0, m]]); }
  }
  s.add(segments(dash, "dim"));
  const floors = [];
  let target = null, i = 0;
  for (let bx = 0; bx < N; bx++) for (let bz = 0; bz < N; bz++) {
    const x0 = o + bx * (B + R), z0 = o + bz * (B + R);
    // two to four buildings per block, seeded so the city never changes
    const split = hash1(bx * 7 + bz * 13) > 0.5;
    const lots = split ? [[0, 0, B, B / 2], [0, B / 2, B / 2, B / 2], [B / 2, B / 2, B / 2, B / 2]] : [[0, 0, B / 2, B], [B / 2, 0, B / 2, B]];
    for (const [lx, lz, lw, ld] of lots) {
      const hv = hash1(i++ * 3.7 + 1.3), tall = hv > 0.88;
      const h = tall ? 1.3 + hv * 0.8 : 0.15 + hv * 0.7;
      const w = lw - 0.08, d = ld - 0.08, cx = x0 + lx + lw / 2, cz = z0 + lz + ld / 2;
      const isT = bx === 2 && bz === 1 && !target;
      s.add(box(w, h, d, [cx, h / 2, cz], [0, 0, 0], isT ? "mark" : "line"));
      if (isT) target = V(cx, h, cz);
      if (tall) { s.add(box(w * 0.6, 0.25, d * 0.6, [cx, h + 0.125, cz])); s.add(polyline([[cx, h + 0.25, cz], [cx, h + 0.55, cz]], "line")); }
      for (let y = 0.12; y < h - 0.04; y += 0.12) floors.push([[cx - w / 2, y, cz + d / 2], [cx + w / 2, y, cz + d / 2]], [[cx + w / 2, y, cz - d / 2], [cx + w / 2, y, cz + d / 2]]);
    }
  }
  s.add(segments(floors, "dim"));
  const scan = group(polyline([[0, 0, o - 0.1], [0, 1.4, o - 0.1], [0, 1.4, -o + 0.1], [0, 0, -o + 0.1]], "mark", true));
  s.add(scan);
  return {
    obj: s, parts: { scan, o },
    animate: (P, t) => { const k = (t * 0.12) % 2, f = k < 1 ? k : 2 - k; P.scan.position.x = P.o - 0.1 + f * (-2 * P.o + 0.2); },
    anchors: [["TARGET", target], ["SECTOR B-4", V(o, 0, -o)]],
  };
}

// Spider tank: a low armoured hull on four legs, a turret with twin guns,
// a cluster of sensor eyes. It walks on the spot, one leg at a time.
function buildWalker() {
  const s = new THREE.Group();
  const hull = new THREE.Group(); s.add(hull);
  hull.add(loft([[-0.7, 0, 0], [-0.3, 0.08, 0], [0.4, 0.08, 0], [0.8, -0.02, 0]], [[0.3, 0.2], [0.5, 0.3], [0.5, 0.28], [0.25, 0.16]]));
  const turret = new THREE.Group(); hull.add(turret);
  turret.add(loft([[0, 0.3, 0], [0, 0.52, 0]], [[0.3, 0.3], [0.25, 0.25]]));
  for (const sg of SIDES) turret.add(loft([[0.25, 0.42, sg * 0.09], [1.25, 0.42, sg * 0.09]], [[0.04, 0.04], [0.035, 0.035]], 6));
  for (const [y, z] of [[0.05, 0], [0.12, 0.08], [0.12, -0.08]]) { const e = circle(0.035, 12, "mark", "xy", 0); e.rotation.y = Math.PI / 2; e.position.set(0.81, y - 0.04, z); hull.add(e); }
  const legs = [];
  [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4].forEach((a) => {
    const leg = new THREE.Group();
    leg.position.set(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.32);
    leg.add(loft([[0, 0, 0], [0.6, 0.45, 0]], [[0.08, 0.08], [0.07, 0.07]]));
    leg.add(loft([[0.6, 0.45, 0], [1.05, -0.78, 0]], [[0.07, 0.07], [0.03, 0.03]]));
    leg.add(hoop(0.09, 0.6, 0.45, 0, 12, "dim"));
    leg.userData.a = a; legs.push(leg); hull.add(leg);
  });
  return {
    obj: s, parts: { hull, turret, legs },
    animate: (P, t) => {
      P.legs.forEach((leg, i) => {
        const ph = t * 1.3 + i * (Math.PI / 2);
        leg.rotation.set(0, -leg.userData.a + Math.sin(ph) * 0.22, Math.max(0, Math.cos(ph)) * 0.18, "YZX");
      });
      P.hull.position.y = Math.sin(t * 2.6) * 0.02;
      P.turret.rotation.y = Math.sin(t * 0.25) * 0.6;
    },
    anchors: [["TURRET", V(0, 0.52, 0)], ["SENSOR", V(0.81, 0.06, 0)], ["LEG 2", V(-0.75, 0.3, 0.55)]],
  };
}

// Rail cannon: a fortress gun. Two long rails through a row of charge
// coils on a turret; a charge runs up the coils and the barrel lifts.
function buildRailgun() {
  const s = new THREE.Group();
  s.add(loft([[0, -1.0, 0], [0, -0.7, 0]], [[1.1, 1.1], [0.95, 0.95]]));
  s.add(circle(1.25, 64, "dim", "xz", -1.0));
  const yaw = new THREE.Group(); s.add(yaw);
  yaw.add(loft([[0, -0.7, 0], [0, -0.3, 0]], [[0.55, 0.55], [0.45, 0.45]]));
  for (const sg of SIDES) yaw.add(box(0.5, 0.5, 0.08, [0, -0.1, sg * 0.36]));
  const gun = new THREE.Group(); gun.position.set(0, -0.1, 0); yaw.add(gun);
  gun.add(box(0.65, 0.5, 0.5, [-0.5, 0, 0]));
  for (const sg of SIDES) gun.add(box(3.0, 0.1, 0.06, [0.95, 0, sg * 0.13]));
  for (let x = 0.0; x <= 2.3; x += 0.3) gun.add(hoop(0.25, x, 0, 0, 8, "dim"));
  const charge = hoop(0.3, 0, 0, 0, 8, "mark"); gun.add(charge);
  const cable = (pts) => polyline(new THREE.CatmullRomCurve3(pts.map((q) => V(...q))).getPoints(24), "dim");
  for (const sg of SIDES) yaw.add(cable([[-0.4, -0.65, sg * 0.4], [-0.75, -0.4, sg * 0.45], [-0.85, -0.1, sg * 0.3], [-0.82, -0.1, sg * 0.18]]));
  return {
    obj: s, parts: { yaw, gun, charge },
    animate: (P, t) => {
      P.yaw.rotation.y = Math.sin(t * 0.15) * 0.5;
      P.gun.rotation.z = 0.32 + Math.sin(t * 0.2) * 0.1;
      P.charge.position.x = ((t * 0.5) % 1) * 2.3;
    },
    anchors: [["CHARGE COILS", V(1.5, 0.25, 0)], ["BREECH", V(-0.5, 0.25, 0)], ["MOUNT", V(1.1, -0.85, 0)]],
  };
}

// Gunship: a hovering tiltrotor with two ducted fans on stub wings, a
// stepped canopy, twin tail fins and a chin gun. The fans spin.
function buildGunship() {
  const s = new THREE.Group();
  s.add(loft([[-1.3, 0.1, 0], [-0.6, 0.05, 0], [0, 0, 0], [0.6, 0, 0], [1.0, -0.05, 0], [1.3, -0.12, 0]], [[0.05, 0.08], [0.14, 0.16], [0.26, 0.24], [0.28, 0.25], [0.2, 0.18], [0.06, 0.06]]));
  s.add(polyline([[0.55, 0.22, -0.14], [0.95, 0.12, -0.1], [1.12, 0.0, 0], [0.95, 0.12, 0.1], [0.55, 0.22, 0.14], [0.6, 0.27, 0]], "mark", true));
  s.add(loft([[1.05, -0.2, 0], [1.4, -0.24, 0]], [[0.03, 0.03], [0.02, 0.02]], 6));
  const fans = [];
  for (const sg of SIDES) {
    s.add(plate([[0.25, 0], [-0.2, 0], [-0.3, 0.95], [0.1, 0.95]], 0.04, [0, 0.02, 0], [sg * -Math.PI / 2, 0, 0]));
    const duct = new THREE.Group(); duct.position.set(-0.05, 0.02, sg * 1.3);
    duct.add(circle(0.4, 48, "line", "xz", 0.08), circle(0.4, 48, "line", "xz", -0.08), circle(0.34, 48, "dim", "xz", 0.08));
    const blades = new THREE.Group();
    blades.add(segments([0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * TAU; return [[0, 0, 0], [Math.cos(a) * 0.33, 0, Math.sin(a) * 0.33]]; }), "dim"));
    duct.add(blades); s.add(duct); fans.push(blades);
    s.add(plate([[0, 0], [0.28, 0], [0.2, 0.36], [0.1, 0.36]], 0.03, [-1.28, 0.1, sg * 0.12], [0, 0, 0]));
  }
  return {
    obj: s, parts: { fans },
    animate: (P, t) => { P.fans.forEach((b, i) => { b.rotation.y = t * 9 * (i ? 1 : -1); }); },
    anchors: [["DUCTED FAN", V(-0.05, 0.1, 1.3)], ["CANOPY", V(0.8, 0.2, 0)], ["CHIN GUN", V(1.4, -0.24, 0)]],
  };
}

// Motorbike: a long low fairing between two big wheels, a canopy screen,
// a headlight. The wheels turn.
function buildBike() {
  const s = new THREE.Group();
  const wheels = [];
  for (const x of [-0.85, 0.85]) {
    const w = new THREE.Group(); w.position.set(x, 0, 0);
    for (const z of [-0.08, 0.08]) { w.add(circle(0.4, 48, "line", "xy", z)); w.add(circle(0.3, 48, "dim", "xy", z)); }
    const ticks = []; for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; ticks.push([[Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.09], [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.09]]); }
    w.add(segments(ticks, "dim"), circle(0.07, 16, "line", "xy", 0.09));
    s.add(w); wheels.push(w);
  }
  s.add(loft([[-1.08, 0.25, 0], [-0.6, 0.36, 0], [0, 0.3, 0], [0.6, 0.42, 0], [1.0, 0.3, 0], [1.18, 0.14, 0]], [[0.08, 0.1], [0.18, 0.2], [0.22, 0.25], [0.2, 0.24], [0.14, 0.16], [0.05, 0.06]]));
  s.add(polyline([[-0.6, 0.56, -0.12], [-0.1, 0.5, -0.12], [-0.1, 0.5, 0.12], [-0.6, 0.56, 0.12]], "line", true));      // seat
  s.add(plate([[0, 0], [0.32, 0], [0.12, 0.2]], 0.24, [0.42, 0.62, 0], [0, 0, 0], "mark"));                            // screen
  s.add(circle(0.05, 16, "mark", "xy", 0)); s.children[s.children.length - 1].rotation.y = Math.PI / 2; s.children[s.children.length - 1].position.set(1.18, 0.16, 0);
  s.add(segments([[[-0.85, 0, 0], [-0.3, 0.12, 0]], [[0.85, 0, 0], [0.62, 0.42, 0]]], "line"));
  return {
    obj: s, parts: { wheels },
    animate: (P, t) => { P.wheels.forEach((w) => { w.rotation.z = -t * 3; }); },
    anchors: [["FRONT WHEEL", V(0.85, 0.4, 0)], ["SCREEN", V(0.5, 0.75, 0)], ["DRIVE", V(-0.85, 0, 0)]],
  };
}

// -------------------------------------------------------------- modules

// id, gallery label, builder, camera elevation, how it turns (yaw of t)
const MACHINES = [
  ["mech", "Giant robot", buildMech, 0.12, (t, r) => 0.45 + Math.sin(t * r * 2) * 0.45],
  ["labor", "Work mech", buildLabor, 0.18, (t, r) => 0.55 + Math.sin(t * r * 2) * 0.4],
  ["walker", "Spider tank", buildWalker, 0.42, (t, r) => 0.7 + t * r],
  ["kaiju", "Giant creature", buildKaiju, 0.1, (t, r) => -0.5 + Math.sin(t * r * 1.6) * 0.7],
  ["anomaly", "Anomaly", buildAnomaly, 0.2, () => 0],
  ["arcology", "Arcology tower", buildArcology, 0.08, (t, r) => t * r * 0.8],
  ["cityblock", "City block", buildCity, 0.62, (t, r) => 0.6 + t * r * 0.5],
  ["railgun", "Rail cannon", buildRailgun, 0.22, (t, r) => -0.6 + Math.sin(t * r) * 0.3],
  ["gunship", "Gunship", buildGunship, 0.3, (t, r) => 0.5 + Math.sin(t * r * 1.5) * 0.35],
  ["bike", "Motorbike", buildBike, 0.18, (t, r) => 0.4 + Math.sin(t * r * 1.5) * 0.3],
];
export const MACHINE_TYPES = MACHINES.map((m) => m[0]);

for (const [id, label, build, elev, yaw] of MACHINES) {
  def3d(id, {
    label, group: "Machines", w: 560, h: 560, object: true,
    props: { label: "", callouts: false },
    fields: [
      { key: "label", label: "Label" },
      { key: "callouts", label: "Callouts", kind: "toggle" },
    ],
    buildTime: 1.6,
    build() {
      const M = build();
      // centre it on its bounds and remember its size, so any box fits it
      M.obj.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(M.obj), size = bb.getSize(V(0, 0, 0));
      M.obj.position.sub(bb.getCenter(V(0, 0, 0)));
      const spin = group(M.obj), root = group(spin);
      const hy = size.y / 2, hr = Math.hypot(size.x, size.z) / 2;
      const dist = 4 * Math.max(hy, hr);
      const cam = camera(30, [0, Math.sin(elev) * dist, Math.cos(elev) * dist], [0, 0, 0]);
      return {
        root, camera: cam,
        update(t, c) {
          const tt = turn(c, t);
          spin.rotation.y = yaw(tt, c.D.motion.rot);
          if (M.animate) M.animate(M.parts, tt);
          // fit: the taller of its height and its turning width, in this box
          const a = c.w / c.h, half = Math.max(hy * Math.cos(elev) + hr * Math.sin(elev), hr / a) * 1.22;
          cam.fov = (2 * Math.atan(half / (dist - hr)) * 180) / Math.PI;
        },
        overlay(c, project, t, p) {
          if (!p.callouts || t < 1.8) return;
          cam.updateMatrixWorld();
          const cz = V(0, 0, 0).applyMatrix4(cam.matrixWorldInverse).z;
          M.anchors.forEach(([name, local], i) => {
            if (!local) return;
            const wv = local.clone().applyMatrix4(M.obj.matrixWorld);
            if (wv.clone().applyMatrix4(cam.matrixWorldInverse).z < cz - hr * 0.3) return; // round the back
            const [x, y] = project(wv);
            const right = x > c.w / 2;
            callout(c, x, y, right ? c.w - 6 : 6, 40 + i * 34, name, { right });
          });
        },
      };
    },
  });
}
