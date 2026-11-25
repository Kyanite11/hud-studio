// 3D vector modules: spacecraft, planet approach, terrain, docking,
// schematic objects and star fields. Geometry is built once per element with
// three.js; each frame only transforms move, then vector.js strokes it into
// the 2D source canvas so the dialect surface treats it like any other line.

import { MODULES, LIBRARY_ORDER, def, say, measure, fit, setFont, stepT, cross, ticks, shape as legacyShape } from "./modules.js";
import { THREE, V, polyline, segments, circle, edgesOf, lathe, gridRect, group, drawVector, sceneFor } from "./vector.js";
import { clamp, lerp, easeOut, easeInOut, hash1, vnoise, vnoise2, hexA, fmtNum, line } from "./util.js";

const camera = (fov = 34, pos = [0, 0, 5], look = [0, 0, 0]) => {
  const cam = new THREE.PerspectiveCamera(fov, 1, 0.05, 400);
  cam.position.set(...pos); cam.lookAt(...look);
  return cam;
};
const quantFor = (c) => (c.D.shape.pane === "box" ? 3 : 0);
// Cathode turns in mechanical steps, Mission glides
const turn = (c, t) => (c.D.motion.step ? Math.floor(t * 6) / 6 : t);

const GLOBE_RX0 = -0.35;

// Small 2D callout: a leader from an anchor to a label.
function callout(c, x, y, tx, ty, text, o = {}) {
  const { g, P, D } = c;
  // The label sits against the edge (tx); the leader meets it on its inner
  // side, the side facing the anchor, so the line never runs under the text.
  const size = o.size || 14, s = o.right ? -1 : 1;
  const tw = measure(c, String(text), "body", size);
  const tx0 = tx + s * 4;                  // the label's outer end
  const inner = tx0 + s * (tw + 8);        // a gap past its inner end
  g.strokeStyle = o.color || hexA(P.dim, 0.9); g.lineWidth = D.line.hair;
  g.beginPath(); g.moveTo(x, y);
  // anchor already beyond the label's inner side: come in from below it
  if ((o.right && x > inner) || (!o.right && x < inner)) g.lineTo(x, ty + 9), g.lineTo(tx0, ty + 9);
  else g.lineTo(inner, ty);
  g.stroke();
  g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.stroke();
  say(c, text, tx0, ty + 5, { size, color: o.textColor || P.signal, align: o.right ? "right" : "left" });
}

function def3d(type, spec) {
  def(type, {
    group: "Space", color: "vector", ...spec,
    draw(c) {
      const p = c.el.props;
      const kind = p.kind || spec.kinds?.[0]?.[0] || "default";
      const S = sceneFor(`${c.el.id}|${type}|${kind}|${spec.key ? spec.key(p) : ""}`, () => spec.build(kind, p));
      const t = stepT(c, c.lt);
      S.update && S.update(t, c, p);
      const reveal = clamp(t / (spec.buildTime || 1.4));
      const project = drawVector(c, S.root, S.camera, { reveal, occluders: S.occ ? S.occ() : null, quant: quantFor(c), bands: S.bands, hiddenAlpha: S.hiddenAlpha });
      S.overlay && S.overlay(c, project, t, p);
      if (p.label) say(c, c.txt(p.label), 0, 16, { size: 14, color: c.P.dim });
    },
  });
  LIBRARY_ORDER.push(type);
}

// ============================================================ spacecraft

function buildCapsule() {
  const craft = new THREE.Group();
  // crew module: a blunt cone
  craft.add(lathe([[0.001, 0.66], [0.09, 0.64], [0.42, 0.13], [0.47, 0.06], [0.47, 0]], 12, "line"));
  craft.add(circle(0.22, 32, "dim", "xz", 0.4));
  // service module
  const sm = lathe([[0.45, 0], [0.45, -0.12], [0.45, -0.42], [0.45, -0.7], [0.45, -0.78]], 16, "line", "line");
  craft.add(sm);
  // engine bell
  craft.add(lathe([[0.1, -0.78], [0.13, -0.86], [0.22, -0.98], [0.3, -1.12], [0.33, -1.16]], 16, "line"));
  // radiator panels: short vertical slats
  const slats = [];
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; if (i % 6 < 3) slats.push([[Math.cos(a) * 0.452, -0.18, Math.sin(a) * 0.452], [Math.cos(a) * 0.452, -0.38, Math.sin(a) * 0.452]]); }
  craft.add(segments(slats, "dim"));
  // RCS quads
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const b = edgesOf(new THREE.BoxGeometry(0.08, 0.12, 0.08), "line");
    b.position.set(Math.cos(a) * 0.5, -0.08, Math.sin(a) * 0.5);
    craft.add(b);
  }
  // high-gain antenna on a boom
  const ant = new THREE.Group();
  ant.add(polyline([[0, 0, 0], [0.32, -0.22, 0]], "line"));
  const dish = lathe([[0.001, 0], [0.06, 0.006], [0.12, 0.024], [0.17, 0.05]], 8, "line");
  dish.rotation.z = Math.PI / 2 + 0.6; dish.position.set(0.32, -0.22, 0);
  ant.add(dish);
  ant.position.set(0.45, -0.7, 0);
  craft.add(ant);
  // solar wings
  for (const s of [-1, 1]) {
    const wing = gridRect(0.36, 1.1, 2, 5, "line");
    wing.rotation.z = Math.PI / 2;
    wing.position.set(0, -0.45, s * (0.45 + 0.6));
    wing.rotation.x = Math.PI / 2;
    craft.add(wing);
    craft.add(polyline([[0, -0.45, s * 0.45], [0, -0.45, s * 0.5]], "line"));
  }
  return craft;
}

function buildProbe() {
  const craft = new THREE.Group();
  craft.add(edgesOf(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 6), "line"));
  craft.add(edgesOf(new THREE.CylinderGeometry(0.18, 0.18, 0.18, 6).translate(0, -0.22, 0), "line"));
  // dish
  const dish = lathe([[0.001, 0], [0.15, 0.014], [0.3, 0.055], [0.45, 0.12], [0.6, 0.21]], 16, "line");
  dish.position.y = 0.14;
  craft.add(dish);
  craft.add(segments([0, 1, 2].map((k) => { const a = (k / 3) * Math.PI * 2; return [[Math.cos(a) * 0.55, 0.32, Math.sin(a) * 0.55], [0, 0.62, 0]]; }), "line"));
  craft.add(circle(0.04, 12, "mark", "xz", 0.62));
  // magnetometer boom
  craft.add(polyline([[0.3, -0.05, 0], [1.5, -0.05, 0]], "dim"));
  const mag = edgesOf(new THREE.BoxGeometry(0.08, 0.08, 0.08), "line"); mag.position.set(1.5, -0.05, 0); craft.add(mag);
  // RTG on struts with fins
  for (const s of [-1, 1]) {
    const rtg = new THREE.Group();
    rtg.add(lathe([[0.07, -0.18], [0.07, 0.18]], 6, "line"));
    const fins = [];
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; fins.push([[Math.cos(a) * 0.07, -0.16, Math.sin(a) * 0.07], [Math.cos(a) * 0.16, -0.16, Math.sin(a) * 0.16]], [[Math.cos(a) * 0.16, -0.16, Math.sin(a) * 0.16], [Math.cos(a) * 0.16, 0.16, Math.sin(a) * 0.16]], [[Math.cos(a) * 0.16, 0.16, Math.sin(a) * 0.16], [Math.cos(a) * 0.07, 0.16, Math.sin(a) * 0.07]]); }
    rtg.add(segments(fins, "dim"));
    rtg.rotation.z = Math.PI / 2;
    rtg.position.set(-0.75, -0.1, s * 0.35);
    craft.add(rtg);
    craft.add(polyline([[-0.3, -0.05, s * 0.15], [-0.6, -0.1, s * 0.32]], "line"));
  }
  return craft;
}

// Original space hardware, drawn as engineering wireframes. Each reads as a
// real machine from its parts: structure, tanks, radiators, antennas,
// thrusters. Units: about 1 = a craft's half length.

// A box frame between two points along x (trusses, booms)
function truss(x0, x1, s, n, role = "line", braceRole = "dim") {
  const g = new THREE.Group();
  const corners = [[-s, -s], [s, -s], [s, s], [-s, s]];
  const longs = corners.map(([y, z]) => [[x0, y, z], [x1, y, z]]);
  g.add(segments(longs, role));
  const ribs = [], brace = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    for (let k = 0; k < 4; k++) { const [y0, z0] = corners[k], [y1, z1] = corners[(k + 1) % 4]; ribs.push([[x, y0, z0], [x, y1, z1]]); }
    if (i < n) {
      const xn = x0 + ((x1 - x0) * (i + 1)) / n;
      for (let k = 0; k < 4; k++) { const [y0, z0] = corners[k], [y1, z1] = corners[(k + 1) % 4]; brace.push([[x, y0, z0], [xn, y1, z1]]); }
    }
  }
  g.add(segments(ribs, role), segments(brace, braceRole));
  return g;
}
// A cylinder lying along x
function tankX(r, x0, x1, rings = 3, role = "line", mer = 8) {
  const prof = [];
  for (let i = 0; i <= rings; i++) prof.push([r, x0 + ((x1 - x0) * i) / rings]);
  const t = lathe(prof, mer, role);
  t.rotation.z = -Math.PI / 2;
  return t;
}
// Flat panel grid in the xz plane, centred at (x, y, z)
function panel(w, h, nx, nz, x, y, z, role = "line") {
  const p = gridRect(w, h, nx, nz, role);
  p.position.set(x, y, z);
  return p;
}
// Rocket nozzle along -y, mouth at y = y0 - len
function bell(r0, r1, len, y0, role = "line", mer = 12) {
  return lathe([[r0, y0], [r0 * 1.25, y0 - len * 0.2], [r1 * 0.75, y0 - len * 0.65], [r1, y0 - len]], mer, role);
}

// Wheel station: a pressurised ring on six spokes round a hub with a
// docking port at the top, a solar mast below.
function buildStation() {
  const s = new THREE.Group();
  const R = 1.05, tw = 0.11, th = 0.08;
  // the ring: a box-section torus (four rails, frames every 15 degrees)
  for (const [r, y] of [[R - tw, th], [R + tw, th], [R - tw, -th], [R + tw, -th]]) s.add(circle(r, 96, "line", "xz", y));
  const frames = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const P = (r, y) => [ca * r, y, sa * r];
    frames.push([P(R - tw, th), P(R + tw, th)], [P(R + tw, th), P(R + tw, -th)], [P(R + tw, -th), P(R - tw, -th)], [P(R - tw, -th), P(R - tw, th)]);
  }
  s.add(segments(frames, "dim"));
  // windows: a line of short ticks on the outer wall
  const win = [];
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2; if (i % 3) win.push([[Math.cos(a) * (R + tw), 0.02, Math.sin(a) * (R + tw)], [Math.cos(a) * (R + tw), -0.02, Math.sin(a) * (R + tw)]]); }
  s.add(segments(win, "mark"));
  // six spokes, each a pair of tubes, with a lift car halfway
  const sp = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), na = -sa, nc = ca;
    for (const o of [-0.025, 0.025]) sp.push([[ca * 0.2 + na * o, 0, sa * 0.2 + nc * o], [ca * (R - tw) + na * o, 0, sa * (R - tw) + nc * o]]);
    sp.push([[ca * 0.55 + na * 0.05, 0.04, sa * 0.55 + nc * 0.05], [ca * 0.55 - na * 0.05, 0.04, sa * 0.55 - nc * 0.05]]);
  }
  s.add(segments(sp, "line"));
  // hub: a drum with a docking cone and port ring on top
  s.add(lathe([[0.2, -0.22], [0.2, 0.22]], 12, "line"));
  s.add(lathe([[0.2, 0.22], [0.12, 0.34], [0.08, 0.42]], 8, "line"));
  s.add(circle(0.08, 24, "mark", "xz", 0.46), circle(0.05, 24, "mark", "xz", 0.46));
  // solar mast below, two wings, and a comms dish
  s.add(polyline([[0, -0.22, 0], [0, -0.95, 0]], "line"));
  s.add(panel(0.9, 0.22, 6, 1, 0.55, -0.82, 0, "dim"), panel(0.9, 0.22, 6, 1, -0.55, -0.82, 0, "dim"));
  const dish = lathe([[0.001, 0], [0.06, 0.008], [0.12, 0.03]], 8, "line"); dish.position.set(0, -0.98, 0); dish.rotation.x = Math.PI; s.add(dish);
  return s;
}

// Shuttle: a winged orbiter. Fuselage along y (nose up), double-delta wing,
// one fin, three engines, a payload bay with a docking adapter.
function buildShuttle() {
  const s = new THREE.Group();
  // fuselage: rounded box sections from nose to tail
  const prof = [[0.001, 1.0], [0.07, 0.94], [0.13, 0.84], [0.18, 0.68], [0.2, 0.5], [0.2, -0.75], [0.18, -0.82]];
  s.add(lathe(prof, 10, "line"));
  // cockpit windows: a short band of panes near the nose
  const wpts = [];
  for (let i = 0; i <= 6; i++) { const a = -0.9 + (i / 6) * 1.8; wpts.push([Math.sin(a) * 0.165, 0.74, Math.cos(a) * 0.165]); }
  s.add(polyline(wpts, "mark"));
  const wp2 = wpts.map(([x, , z]) => [x * 1.08, 0.66, z * 1.08]); s.add(polyline(wp2, "mark"));
  // wings in the x-y plane at the belly (z = -0.08): double delta
  for (const sg of [-1, 1]) {
    const w = [[sg * 0.2, 0.42], [sg * 0.32, 0.1], [sg * 0.88, -0.6], [sg * 0.9, -0.76], [sg * 0.2, -0.76]];
    s.add(polyline(w.map(([x, y]) => [x, y, -0.1]), "line", true));
    s.add(polyline([[sg * 0.34, -0.66, -0.1], [sg * 0.86, -0.66, -0.1]], "dim")); // elevon hinge
  }
  // vertical fin on the back (+z)
  s.add(polyline([[0, -0.4, 0.2], [0, -0.78, 0.66], [0, -0.9, 0.66], [0, -0.82, 0.2]], "line", true));
  // payload bay doors and the docking adapter in the bay
  s.add(segments([[[-0.12, 0.45, 0.17], [-0.12, -0.6, 0.17]], [[0.12, 0.45, 0.17], [0.12, -0.6, 0.17]]], "dim"));
  const ad = lathe([[0.1, 0.2], [0.1, 0.32]], 8, "line"); ad.rotation.x = Math.PI / 2; ad.position.set(0, 0.25, 0.05); s.add(ad);
  s.add(circle(0.1, 24, "mark", "xz", 0).rotateX(Math.PI / 2).translateY(0.25).translateZ(0.37));
  // engines
  for (const [x, z] of [[0, 0.1], [-0.1, -0.05], [0.1, -0.05]]) { const b = bell(0.05, 0.09, 0.18, -0.82, "line", 8); b.position.set(x, 0, z); s.add(b); }
  return s;
}

// Lander: an octagonal descent stage on four legs with footpads, a faceted
// crew cabin on top with a hatch, a docking tunnel, a dish and RCS quads.
function buildLander() {
  const s = new THREE.Group();
  s.add(edgesOf(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 8).rotateY(Math.PI / 8), "line"));
  // insulation lines on the descent stage
  s.add(circle(0.5, 8, "dim", "xz", 0.06).rotateY(Math.PI / 8), circle(0.5, 8, "dim", "xz", -0.08).rotateY(Math.PI / 8));
  s.add(bell(0.12, 0.24, 0.28, -0.18, "line", 10));
  // legs: primary strut, two secondaries, footpad, probe
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a), na = -sa, nc = ca;
    const top = [ca * 0.48, 0.12, sa * 0.48], foot = [ca * 1.0, -0.62, sa * 1.0];
    s.add(segments([[top, foot],
      [[ca * 0.5 + na * 0.2, -0.16, sa * 0.5 + nc * 0.2], [ca * 0.82, -0.36, sa * 0.82]],
      [[ca * 0.5 - na * 0.2, -0.16, sa * 0.5 - nc * 0.2], [ca * 0.82, -0.36, sa * 0.82]],
      [foot, [ca * 1.0, -0.78, sa * 1.0]]], "line"));
    const pad = circle(0.09, 16, "line", "xz", -0.64); pad.position.set(ca * 1.0, 0, sa * 1.0); s.add(pad);
  }
  // crew cabin: a faceted shape, wider at the front
  const cab = edgesOf(new THREE.CylinderGeometry(0.3, 0.36, 0.42, 6).rotateY(Math.PI / 6), "line");
  cab.position.y = 0.4; s.add(cab);
  // front windows (two triangles) and the hatch
  s.add(polyline([[-0.2, 0.52, 0.3], [-0.05, 0.52, 0.33], [-0.1, 0.42, 0.33]], "mark", true));
  s.add(polyline([[0.2, 0.52, 0.3], [0.05, 0.52, 0.33], [0.1, 0.42, 0.33]], "mark", true));
  s.add(polyline([[-0.08, 0.34, 0.34], [0.08, 0.34, 0.34], [0.08, 0.2, 0.36], [-0.08, 0.2, 0.36]], "line", true));
  // docking tunnel on top
  s.add(lathe([[0.1, 0.61], [0.1, 0.72]], 8, "line"));
  // dish on a mast
  s.add(polyline([[0.24, 0.6, -0.1], [0.36, 0.86, -0.16]], "line"));
  const d = lathe([[0.001, 0], [0.06, 0.01], [0.11, 0.035]], 8, "line"); d.position.set(0.36, 0.86, -0.16); d.rotation.z = -0.5; s.add(d);
  // RCS quads at the cabin corners
  for (const a of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
    const q = edgesOf(new THREE.BoxGeometry(0.06, 0.06, 0.06), "dim"); q.position.set(Math.cos(a) * 0.42, 0.46, Math.sin(a) * 0.42); s.add(q);
  }
  return s;
}

// Interplanetary ship: long and thin, built for months of coasting. Crew
// module and spinning habitat ring at the front, a truss spine, clustered
// propellant tanks, radiator wings, a shielded reactor and three engines.
function buildCruiser() {
  const s = new THREE.Group();
  // crew module and nose
  s.add(tankX(0.22, 1.25, 1.7, 3, "line", 10));
  const nose = lathe([[0.22, 0], [0.16, 0.14], [0.06, 0.24], [0.001, 0.26]], 10, "line"); nose.rotation.z = -Math.PI / 2; nose.position.x = 1.7; s.add(nose);
  // portholes
  const ph = []; for (let i = 0; i < 5; i++) { const x = 1.32 + i * 0.08; ph.push([[x, 0.2, 0.09], [x + 0.03, 0.2, 0.09]]); }
  s.add(segments(ph, "mark"));
  // habitat ring on four spokes, its own axis = the ship's
  const ring = new THREE.Group();
  ring.add(circle(0.6, 72, "line", "xz", 0.04), circle(0.6, 72, "line", "xz", -0.04), circle(0.52, 72, "dim", "xz", 0));
  const rs = []; for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; rs.push([[Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08], [Math.cos(a) * 0.52, 0, Math.sin(a) * 0.52]]); }
  ring.add(segments(rs, "line"));
  ring.name = "spin"; // turns about its own axis (the ship's)
  const mount = group(ring); mount.rotation.z = -Math.PI / 2; mount.position.x = 1.05;
  s.add(mount);
  // spine
  s.add(truss(-1.4, 1.25, 0.06, 18));
  // propellant tanks: four round the spine, two stations
  for (const x0 of [0.1, -0.55]) for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const tk = tankX(0.11, x0 - 0.25, x0 + 0.25, 2, "line", 8);
    tk.position.set(0, Math.cos(a) * 0.2, Math.sin(a) * 0.2); s.add(tk);
  }
  // radiator wings (edge-on they are just a line; tilted they show their ribs)
  for (const sg of [-1, 1]) {
    const r = panel(1.1, 0.5, 8, 2, -0.95, 0, sg * 0.36, "dim"); r.rotation.x = Math.PI / 2; r.position.set(-0.95, sg * 0.32, 0); s.add(r);
  }
  // shadow shield and reactor
  const sh = lathe([[0.04, 0], [0.18, 0.08]], 10, "line"); sh.rotation.z = Math.PI / 2; sh.position.x = -1.45; s.add(sh);
  s.add(tankX(0.08, -1.72, -1.5, 1, "line", 8));
  // three engines
  for (const [y, z] of [[0, 0], [0.12, 0.08], [-0.12, -0.08]]) { const b = bell(0.03, 0.08, 0.26, 0, "line", 8); b.rotation.z = Math.PI / 2; b.position.set(-1.72, y, z); s.add(b); }
  return s;
}

// Every craft: how to build it, its scale in frame, how it turns, and what
// the callouts point at.
const CRAFT = {
  capsule: { build: buildCapsule, pose: (o, r) => { o.rotation.z = -1.18; o.rotation.y = 0.5 + r * 1.1; },
    anchors: [["CREW MOD", V(0, 0.4, 0)], ["SVC MOD", V(0.45, -0.4, 0)], ["MAIN ENG", V(0, -1.05, 0)]] },
  probe: { build: buildProbe, pose: (o, r) => { o.rotation.z = 0.15; o.rotation.y = 0.5 + r * 1.1; },
    anchors: [["HGA", V(0, 0.4, 0)], ["MAG BOOM", V(1.5, -0.05, 0)], ["RTG 1", V(-0.75, -0.1, 0.35)]] },
  station: { build: buildStation, scale: 1.05, pose: (o, r) => { o.rotation.x = 0.55; o.rotation.y = r * 0.9; },
    anchors: [["HAB RING", V(1.16, 0, 0)], ["DOCK PORT", V(0, 0.46, 0)], ["SOLAR MAST", V(0.55, -0.82, 0)]] },
  shuttle: { build: buildShuttle, scale: 1.2, pose: (o, r, t) => { o.rotation.order = "ZYX"; o.rotation.z = -1.25; o.rotation.y = 0.35 + Math.sin(t * 0.12) * 0.6; o.rotation.x = -0.5; },
    anchors: [["FLIGHT DECK", V(0, 0.7, 0.16)], ["DOCK ADAPTER", V(0, 0.25, 0.37)], ["MAIN ENG", V(0, -0.95, 0)]] },
  lander: { build: buildLander, scale: 1.15, pose: (o, r) => { o.rotation.y = 0.4 + r * 0.9; },
    anchors: [["ASCENT STAGE", V(0, 0.62, 0)], ["DESCENT STAGE", V(0.46, 0, 0.19)], ["FOOTPAD", V(0.71, -0.64, 0.71)]] },
  ship: { build: buildCruiser, scale: 0.82, pose: (o, r, t) => { o.rotation.order = "YXZ"; o.rotation.y = 0.3 + Math.sin(t * 0.09) * 0.35; o.rotation.x = 0.2; o.rotation.z = 0.08; },
    anchors: [["HAB RING", V(1.05, 0.6, 0)], ["PROPELLANT", V(0.1, 0.31, 0)], ["RADIATOR", V(-0.95, 0.57, 0)], ["REACTOR", V(-1.61, 0, 0)]] },
};
const CRAFT_KINDS = [["station", "Wheel station"], ["shuttle", "Shuttle"], ["lander", "Lunar lander"], ["ship", "Interplanetary ship"], ["capsule", "Capsule"], ["probe", "Deep-space probe"]];

def3d("craft", {
  label: "Spacecraft", w: 620, h: 520,
  props: { kind: "capsule", label: "", callouts: true },
  kinds: CRAFT_KINDS,
  fields: [
    { key: "kind", label: "Craft", kind: "select", options: CRAFT_KINDS },
    { key: "label", label: "Label" },
    { key: "callouts", label: "Callouts", kind: "toggle" },
  ],
  build(kind) {
    const B = CRAFT[kind] || CRAFT.capsule;
    const craft = B.build();
    const holder = group(craft);
    holder.scale.setScalar(B.scale || 1);
    const cam = camera(30, [0, 0.9, 5.2], [0, -0.15, 0]);
    const anchors = B.anchors;
    const spin = craft.getObjectByName("spin");
    return {
      root: holder, camera: cam,
      update(t, c) {
        const tt = turn(c, t);
        craft.rotation.set(0, 0, 0);
        B.pose(craft, tt * c.D.motion.rot, tt);
        if (spin) spin.rotation.y = tt * 0.5;
        holder.rotation.x = 0.12 + Math.sin(tt * 0.21) * 0.06;
      },
      overlay(c, project, t, p) {
        if (!p.callouts || t < 1.6) return;
        const { w, h } = c;
        anchors.forEach(([name, local], i) => {
          const wv = local.clone().applyMatrix4(craft.matrixWorld);
          const [x, y, , vis] = project(wv);
          if (!vis && c.D.shape.pane === "box") return;
          const right = x > w / 2;
          const ty = 40 + i * 34;
          callout(c, x, y, right ? w - 6 : 6, ty, name, { right: right });
        });
      },
    };
  },
});

// ====================================================== planet, approach

def3d("planet", {
  label: "Planet and orbits", w: 640, h: 560,
  props: { label: "", body: "KEPLER IV", alt: "412" },
  fields: [
    { key: "body", label: "Body" },
    { key: "alt", label: "Orbit altitude (km)" },
    { key: "label", label: "Label" },
  ],
  buildTime: 1.8,
  build() {
    const planet = new THREE.Group();
    for (let lat = -75; lat <= 75; lat += 15) {
      const r = Math.cos((lat * Math.PI) / 180), y = Math.sin((lat * Math.PI) / 180);
      planet.add(circle(r, 72, lat === 0 ? "line" : "line", "xz", y));
    }
    for (let lon = 0; lon < 180; lon += 15) {
      const o = (lon * Math.PI) / 180, pts = [];
      for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2; pts.push(V(Math.cos(a) * Math.cos(o), Math.sin(a), Math.cos(a) * Math.sin(o))); }
      planet.add(polyline(pts, "line"));
    }
    const tilt = new THREE.Group();
    tilt.rotation.set(0.42, 0, 0.18);
    tilt.add(planet);
    // parking orbit and a transfer ellipse
    const orbits = new THREE.Group();
    orbits.rotation.set(0.32, 0, -0.08);
    orbits.add(circle(1.55, 128, "dim"));
    const ell = [];
    for (let i = 0; i <= 128; i++) { const a = (i / 128) * Math.PI * 2; ell.push(V(Math.cos(a) * 2.2 - 0.65, 0, Math.sin(a) * 1.85)); }
    orbits.add(polyline(ell, "dim"));
    // approach: a hyperbolic arc that bends into the parking orbit
    const appr = [];
    for (let i = 0; i <= 80; i++) {
      const k = i / 80;
      const a = lerp(-2.4, 0, k);
      const r = lerp(4.4, 1.55, easeOut(k));
      appr.push(V(Math.cos(a) * r, lerp(0.9, 0, easeOut(k)), Math.sin(a) * r));
    }
    const approach = polyline(appr, "mark");
    orbits.add(approach);
    // chevrons along the approach
    const chev = [];
    for (let i = 10; i < 80; i += 14) {
      const p0 = appr[i], p1 = appr[i + 1];
      const dir = p1.clone().sub(p0).normalize();
      const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(0.07);
      const back = dir.clone().multiplyScalar(-0.1);
      chev.push([p0.clone().add(back).add(side), p0], [p0.clone().add(back).sub(side), p0]);
    }
    orbits.add(segments(chev, "mark"));
    const root = group(tilt, orbits);
    const cam = camera(32, [0, 1.6, 7.4], [0.3, -0.1, 0]);
    return {
      root, camera: cam,
      occ: () => [{ c: new THREE.Vector3().setFromMatrixPosition(tilt.matrixWorld), r: 0.995 }],
      update(t, c) {
        const tt = turn(c, t);
        planet.rotation.y = tt * c.D.motion.rot * 0.6;
        root.rotation.y = Math.sin(tt * 0.05) * 0.2;
        approach.userData.reveal = clamp((t - 1.2) / 2.2);
      },
      overlay(c, project, t, p) {
        const { g, P, D, w } = c;
        if (t < 1.6) return;
        // the craft rides the parking orbit
        const a = t * 0.35;
        const local = V(Math.cos(a) * 1.55, 0, Math.sin(a) * 1.55).applyMatrix4(orbits.matrixWorld);
        const [x, y, , vis] = project(local);
        g.strokeStyle = vis ? P.mark : hexA(P.mark, 0.35); g.lineWidth = D.line.mark;
        g.beginPath(); cross(g, x, y, 9, "x"); g.stroke();
        if (vis) say(c, "PE " + c.txt(String(p.alt)) + " KM", x + 14, y - 12, { size: 13, color: P.mark });
        const pe = V(1.55, 0, 0).applyMatrix4(orbits.matrixWorld);
        const [ex, ey] = project(V(Math.cos(-2.4) * 4.4, 0.9, Math.sin(-2.4) * 4.4).applyMatrix4(orbits.matrixWorld));
        if (t > 2.6) say(c, "APPROACH", ex + 10, ey + 20, { size: 13, color: P.mark });
        const [bx, by] = project(V(0, 1.1, 0).applyMatrix4(tilt.matrixWorld));
        say(c, c.txt(p.body), bx, by - 10, { size: 15, color: P.signal, align: "center" });
        say(c, "SOI 66,100 KM", w - 4, c.h - 6, { size: 12, color: P.dim, align: "right" });
      },
    };
  },
});

// ================================================================ terrain

def3d("terrain", {
  label: "Terrain mesh", w: 820, h: 420,
  props: { label: "", site: "LZ 2", speed: 1 },
  fields: [
    { key: "site", label: "Site name" },
    { key: "speed", label: "Speed", kind: "number", min: 0, max: 4, step: 0.1 },
    { key: "label", label: "Label" },
  ],
  buildTime: 1.6,
  build() {
    const NX = 44, NZ = 30, X0 = -4, X1 = 4, Z0 = -1, Z1 = -14;
    const segCount = NZ * NX + NX * NZ + NZ;
    const pos = new Float32Array(segCount * 2 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mesh = new THREE.LineSegments(geo); mesh.userData.role = "line";
    const root = group(mesh);
    const cam = camera(46, [0, 1.9, 0.8], [0, -0.4, -7]);
    const height = (x, z) => {
      const ridge = 1 - Math.abs(vnoise2(x * 0.28 + 11, z * 0.28, 4) * 2 - 1);
      return ((vnoise2(x * 0.45, z * 0.45, 2) * 0.9 + ridge * ridge * 1.1 + vnoise2(x * 1.4, z * 1.4, 6) * 0.18) - 0.9) * 0.62;
    };
    let scroll = 0;
    return {
      root, camera: cam, bands: [0.78, 0.46, 0.2],
      update(t, c, p) {
        scroll = t * 0.55 * (+p.speed || 0);
        const dz = (Z1 - Z0) / NZ, off = scroll % Math.abs(dz);
        const zw = (j) => Z0 + j * dz + off;
        const Y = (i, j) => height(X0 + ((X1 - X0) * i) / NX, zw(j) - scroll);
        let k = 0;
        const put = (x, y, z) => { pos[k++] = x; pos[k++] = y; pos[k++] = z; };
        for (let j = 0; j <= NZ; j++) for (let i = 0; i < NX; i++) {
          const xa = X0 + ((X1 - X0) * i) / NX, xb = X0 + ((X1 - X0) * (i + 1)) / NX;
          put(xa, Y(i, j), zw(j)); put(xb, Y(i + 1, j), zw(j));
        }
        for (let i = 0; i <= NX; i += 2) for (let j = 0; j < NZ; j++) {
          const x = X0 + ((X1 - X0) * i) / NX;
          put(x, Y(i, j), zw(j)); put(x, Y(i, j + 1), zw(j + 1));
        }
        geo.setDrawRange(0, k / 3);
        geo.attributes.position.count = k / 3;
        cam.position.y = 1.9 + Math.sin(t * 0.3) * 0.08;
      },
      overlay(c, project, t, p) {
        const { g, P, D } = c;
        if (t < 1.8) return;
        // landing site rides the terrain toward the camera
        const z = -11 + ((t * 0.55 * (+p.speed || 0)) % 9);
        const x = 1.2;
        const y = height(x, z - t * 0.55 * (+p.speed || 0));
        const [sx, sy, , vis] = project(V(x, y, z));
        if (!vis) return;
        g.strokeStyle = P.mark; g.lineWidth = D.line.mark;
        g.beginPath(); cross(g, sx, sy, 10, "+"); g.stroke();
        ticks(c, sx - 20, sy - 20, 40, 40, 8);
        say(c, c.txt(p.site), sx + 28, sy - 14, { size: 13, color: P.mark });
        say(c, "ALT " + fmtNum(1200 + vnoise(t * 0.4, 3) * 60, 0) + " M", sx + 28, sy + 4, { size: 12, color: P.dim });
      },
    };
  },
});
// The terrain geometry is rewritten each frame; count must follow the draw range.

// ================================================================ docking

def3d("docking", {
  label: "Docking alignment", w: 900, h: 640,
  props: { label: "", port: "PORT 2", alignAt: 8, approach: 10, view: "boresight" },
  key: (p) => p.view,
  fields: [
    { key: "view", label: "View", kind: "select", options: [["boresight", "From the ship (boresight)"], ["external", "Outside: shuttle and port"]] },
    { key: "port", label: "Port name" },
    { key: "alignAt", label: "Aligned at (s)", kind: "number", min: 1, max: 30, step: 0.5 },
    { key: "approach", label: "Approach (s)", kind: "number", min: 2, max: 40, step: 0.5 },
    { key: "label", label: "Label" },
  ],
  buildTime: 1.2,
  build(kind, p) {
    if (p.view === "external") return buildApproach();
    const face = new THREE.Group();
    // station face: octagon, truss spokes, docking ring with guide petals
    const oct = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; oct.push(V(Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0)); }
    face.add(polyline(oct, "dim"));
    const oct2 = oct.map((v) => v.clone().multiplyScalar(0.92)); face.add(polyline(oct2, "dim"));
    const spokes = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; spokes.push([[Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0], [Math.cos(a) * 2.4, Math.sin(a) * 2.4, 0]]); }
    face.add(segments(spokes, "dim"));
    face.add(circle(0.95, 64, "line", "xy"), circle(0.62, 64, "line", "xy"), circle(0.5, 64, "line", "xy", 0.12));
    // three guide petals leaning out of the ring
    const pet = [];
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(a + 0.42), sb = Math.sin(a + 0.42), cc = Math.cos(a - 0.42), sc = Math.sin(a - 0.42);
      pet.push([[cb * 0.62, sb * 0.62, 0], [ca * 0.5, sa * 0.5, 0.36]], [[cc * 0.62, sc * 0.62, 0], [ca * 0.5, sa * 0.5, 0.36]]);
    }
    face.add(segments(pet, "line"));
    // alignment target: a cross on a standoff in front of a disc (parallax shows error)
    face.add(circle(0.22, 40, "line", "xy", 0.02));
    face.add(segments([[[-0.3, 0, 0.02], [-0.12, 0, 0.02]], [[0.12, 0, 0.02], [0.3, 0, 0.02]], [[0, -0.3, 0.02], [0, -0.12, 0.02]], [[0, 0.12, 0.02], [0, 0.3, 0.02]]], "line"));
    face.add(segments([[[0, 0, 0.02], [0, 0, 0.42]]], "dim"));
    face.add(segments([[[-0.14, 0, 0.42], [0.14, 0, 0.42]], [[0, -0.14, 0.42], [0, 0.14, 0.42]]], "mark"));
    // approach corridor: receding gates
    const gates = new THREE.Group();
    for (let i = 1; i <= 12; i++) {
      const s = 0.8;
      const z = i * 1.3;
      gates.add(polyline([[-s, -s, z], [s, -s, z], [s, s, z], [-s, s, z]], "dim", true));
    }
    const root = group(face, gates);
    const cam = camera(40, [0, 0, 16], [0, 0, 0]);
    let state = { range: 16, ex: 0, ey: 0, aligned: false };
    return {
      root, camera: cam,
      update(t, c, p) {
        const T = +p.approach || 10, A = +p.alignAt || 8, td = dockT(t, p);
        const k = easeInOut(clamp((td - 0.4) / T));
        const range = lerp(16.5, 2.4, k);
        const err = 1 - easeInOut(clamp((td - 0.4) / (A - 0.4)));
        const ex = (Math.sin(t * 0.7) * 0.55 + vnoise(t * 0.5, 2) * 0.25) * err;
        const ey = (Math.cos(t * 0.53) * 0.4 + vnoise(t * 0.4, 7) * 0.2) * err;
        cam.position.set(ex, ey, range);
        cam.up.set(Math.sin(err * 0.15 * Math.sin(t * 0.4)), 1, 0);
        cam.lookAt(ex * 0.15, ey * 0.15, 0);
        state = { range, ex, ey, aligned: err < 0.02, err };
      },
      overlay(c, project, t, p) {
        const { g, P, D, w, h } = c;
        const cx = w / 2, cy = h / 2;
        // our boresight reticle: fixed to the screen
        const ok = state.aligned;
        g.strokeStyle = ok ? P.mark : c.col; g.lineWidth = D.line.stroke;
        const r = Math.min(w, h) * 0.07;
        g.beginPath();
        g.moveTo(cx - r * 2.2, cy); g.lineTo(cx - r * 0.6, cy); g.moveTo(cx + r * 0.6, cy); g.lineTo(cx + r * 2.2, cy);
        g.moveTo(cx, cy - r * 2.2); g.lineTo(cx, cy - r * 0.6); g.moveTo(cx, cy + r * 0.6); g.lineTo(cx, cy + r * 2.2);
        g.stroke();
        g.beginPath(); g.arc(cx, cy, r * 0.6, 0, Math.PI * 2); g.stroke();
        // readouts
        const rng = Math.max(0, (state.range - 2.4) * 14.2);
        say(c, "RANGE " + fmtNum(rng, 1) + " M", 12, h - 40, { size: 15, color: c.col });
        say(c, "LAT " + (state.ex >= 0 ? "+" : "") + fmtNum(state.ex * 1.8, 2) + "  VRT " + (state.ey >= 0 ? "+" : "") + fmtNum(state.ey * 1.8, 2), 12, h - 16, { size: 13, color: P.dim });
        say(c, c.txt(p.port), w - 12, h - 40, { size: 15, color: c.col, align: "right" });
        const status = ok ? "ALIGNED" : "CORRECTING";
        if (ok || Math.floor(t * 2.5) % 2 === 0) {
          const box = D.shape.pane === "box";
          const tw = measure(c, status, "data", 15) + 16;
          if (ok) { g.fillStyle = box ? c.col : P.mark; g.fillRect(w - 12 - tw, h - 32, tw, 24); }
          say(c, status, w - 20, h - 14, { size: 15, color: ok ? (box ? P.bg : P.fieldInk) : P.dim, align: "right" });
        }
      },
    };
  },
});


// Outside view: a shuttle closes on a station's docking port along a
// corridor of alignment gates; its drift dies away as it lines up.
// Held live, docking never ends: approach, hold docked, back off, approach
// again, forever. Maps clock time to the story's time.
function dockT(t, p) {
  const T = +p.approach || 10, end = T + 0.4, H = 14, B = T * 0.7;
  if (t < end + H) return t;
  const u = (t - end - H) % (B + T + H);
  if (u < B) return end - (u / B) * T;
  if (u < B + T) return 0.4 + (u - B);
  return end + (u - B - T);
}
function approachState(t, p) {
  const T = +p.approach || 10, A = +p.alignAt || 8, td = dockT(t, p);
  const k = easeInOut(clamp((td - 0.4) / T));
  const err = 1 - easeInOut(clamp((td - 0.4) / (A - 0.4)));
  return {
    k, err,
    ex: (Math.sin(t * 0.7) * 0.55 + vnoise(t * 0.5, 2) * 0.25) * err,
    ey: (Math.cos(t * 0.53) * 0.4 + vnoise(t * 0.4, 7) * 0.2) * err,
    aligned: err < 0.02,
  };
}
function buildApproach() {
  // station: a pressurised module, port ring with guide petals, target
  const st = new THREE.Group();
  st.add(tankX(0.62, 0.18, 3.4, 4, "line", 12));
  st.add(lathe([[0.38, 0], [0.62, -0.18]], 12, "line").rotateZ(Math.PI / 2)); // cone from the port out to the module
  const port = new THREE.Group();
  port.add(circle(0.34, 48, "line", "xz", 0), circle(0.26, 48, "mark", "xz", 0));
  const pet = [];
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; pet.push([[Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3], [Math.cos(a) * 0.2, 0.16, Math.sin(a) * 0.2]]); }
  port.add(segments(pet, "line"));
  port.add(segments([[[0, 0.02, -0.12], [0, 0.02, 0.12]], [[-0.12, 0.02, 0], [0.12, 0.02, 0]]], "mark"));
  port.rotation.z = Math.PI / 2; port.position.x = 0.0;
  st.add(port);
  st.add(panel(2.2, 0.7, 10, 3, 1.8, 1.25, 0, "dim"), segments([[[1.8, 0.62, 0], [1.8, 1.25, 0]]], "line"));
  // corridor: square gates and a dashed centreline out to the approach
  const cor = new THREE.Group();
  for (let i = 1; i <= 7; i++) { const x = -i * 0.9, sz = 0.36 + i * 0.05; cor.add(polyline([[x, -sz, -sz], [x, sz, -sz], [x, sz, sz], [x, -sz, sz]], "faint", true)); }
  const dash = []; for (let i = 0; i < 28; i++) dash.push([[-0.2 - i * 0.24, 0, 0], [-0.32 - i * 0.24, 0, 0]]);
  cor.add(segments(dash, "dim"));
  // the shuttle, nose toward the port
  const sh = buildShuttle(); sh.scale.setScalar(1.0);
  const ship = group(sh); sh.rotation.z = -Math.PI / 2;
  const root = group(st, cor, ship);
  const cam = camera(32, [-2.2, 3.0, 6.4], [-1.7, 0.15, 0]);
  let S = null;
  return {
    root, camera: cam,
    update(t, c, p) {
      S = approachState(t, p);
      const x = lerp(-8.2, -1.0, S.k);
      ship.position.set(x, S.ey * 0.9, S.ex * 0.9);
      ship.rotation.set(S.ey * 0.12, 0, -S.ex * 0.08);
    },
    overlay(c, project, t, p) {
      const { g, P, D, w, h } = c;
      ship.updateMatrixWorld(true);
      const nose = V(0, 1, 0).applyMatrix4(sh.matrixWorld);
      const [nx, ny] = project(nose), [px, py] = project(V(0, 0, 0));
      // closing line from the nose to the port
      g.strokeStyle = S.aligned ? P.mark : hexA(c.col, 0.7); g.lineWidth = D.line.hair;
      g.setLineDash([6, 6]); g.beginPath(); g.moveTo(nx, ny); g.lineTo(px, py); g.stroke(); g.setLineDash([]);
      g.beginPath(); cross(g, px, py, 9, "x"); g.stroke();
      const rng = Math.max(0, (-1.0 - ship.position.x) * 26 + 0.4);
      say(c, "RANGE " + fmtNum(rng, 1) + " M", 12, h - 40, { size: 15, color: c.col });
      say(c, "LAT " + (S.ex >= 0 ? "+" : "") + fmtNum(S.ex * 1.8, 2) + "  VRT " + (S.ey >= 0 ? "+" : "") + fmtNum(S.ey * 1.8, 2), 12, h - 16, { size: 13, color: P.dim });
      say(c, c.txt(p.port), px, py - 26, { size: 14, color: c.col, align: "center" });
      const status = S.aligned ? "ALIGNED" : "CORRECTING";
      if (S.aligned || Math.floor(t * 2.5) % 2 === 0) {
        const box = D.shape.pane === "box";
        const tw = measure(c, status, "data", 15) + 16;
        if (S.aligned) { g.fillStyle = box ? c.col : P.mark; g.fillRect(w - 12 - tw, h - 32, tw, 24); }
        say(c, status, w - 20, h - 14, { size: 15, color: S.aligned ? (box ? P.bg : P.fieldInk) : P.dim, align: "right" });
      }
    },
  };
}

// ============================================================= schematic

function buildEngine() {
  const obj = new THREE.Group();
  obj.add(lathe([[0.001, 0.62], [0.16, 0.6], [0.26, 0.52], [0.3, 0.4]], 10, "line")); // injector dome
  obj.add(lathe([[0.3, 0.4], [0.3, 0.12], [0.2, 0.0], [0.14, -0.08]], 14, "line")); // chamber, throat
  obj.add(lathe([[0.14, -0.08], [0.22, -0.22], [0.34, -0.46], [0.46, -0.74], [0.54, -1.0]], 18, "line")); // bell
  // turbopump and feed lines
  const tp = edgesOf(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 10).rotateZ(Math.PI / 2), "line"); tp.position.set(0.55, 0.42, 0); obj.add(tp);
  const curve = (pts) => polyline(new THREE.CatmullRomCurve3(pts.map((q) => V(...q))).getPoints(32), "line");
  obj.add(curve([[0.55, 0.42, 0], [0.5, 0.62, 0.05], [0.2, 0.72, 0.05], [0.05, 0.62, 0]]));
  obj.add(curve([[0.7, 0.42, 0], [0.82, 0.2, 0], [0.5, 0.02, 0.12], [0.28, 0.1, 0.18]]));
  // gimbal ring
  obj.add(circle(0.36, 48, "dim", "xz", 0.66), circle(0.4, 48, "dim", "xz", 0.66));
  return { obj, anchors: [["A  INJECTOR", V(0, 0.6, 0)], ["B  TURBOPUMP", V(0.55, 0.42, 0)], ["C  THROAT", V(0.14, -0.08, 0)], ["D  NOZZLE EXT", V(0.5, -0.9, 0)]] };
}
function buildCore() {
  const obj = new THREE.Group();
  obj.add(edgesOf(new THREE.IcosahedronGeometry(0.38, 1), "line"));
  obj.add(edgesOf(new THREE.OctahedronGeometry(0.16, 0), "mark"));
  for (const [rx, rz] of [[0, 0], [Math.PI / 2.6, 0.3], [-Math.PI / 2.6, -0.3]]) {
    const ring = group(circle(0.78, 96, "line"), circle(0.84, 96, "dim"));
    ring.rotation.set(rx, 0, rz); obj.add(ring);
  }
  const studs = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; studs.push([[Math.cos(a) * 0.84, 0, Math.sin(a) * 0.84], [Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0]]); }
  obj.add(segments(studs, "dim"));
  return { obj, anchors: [["A  CORE", V(0, 0.38, 0)], ["B  FIELD RING", V(0.78, 0, 0)], ["C  MODERATOR", V(0, -0.16, 0)]] };
}

def3d("schematic", {
  label: "Schematic object", w: 620, h: 620,
  props: { kind: "engine", label: "", callouts: true },
  kinds: [["engine", "Engine"], ["core", "Reactor core"]],
  fields: [
    { key: "kind", label: "Object", kind: "select", options: [["engine", "Engine"], ["core", "Reactor core"]] },
    { key: "label", label: "Label" },
    { key: "callouts", label: "Callouts", kind: "toggle" },
  ],
  build(kind) {
    const { obj, anchors } = kind === "core" ? buildCore() : buildEngine();
    const root = group(obj);
    const cam = camera(30, [0, 0.8, 4.4], [0, -0.05, 0]);
    return {
      root, camera: cam,
      update(t, c) { obj.rotation.y = turn(c, t) * c.D.motion.rot * 1.4 + 0.4; obj.rotation.x = kind === "core" ? turn(c, t) * 0.07 : 0; },
      overlay(c, project, t, p) {
        if (!p.callouts || t < 1.5) return;
        anchors.forEach(([name, local], i) => {
          if (t < 1.5 + i * 0.25) return;
          const [x, y] = project(local.clone().applyMatrix4(obj.matrixWorld));
          const right = i % 2 === 1;
          callout(c, x, y, right ? c.w - 6 : 6, 46 + i * 40, name, { right });
        });
      },
    };
  },
});

// ======================================================= star field, arcs

def3d("starfield", {
  label: "Star field and trajectory", w: 900, h: 540,
  props: { label: "", from: "DEP", to: "ARR", stars: 700 },
  fields: [
    { key: "from", label: "Departure" },
    { key: "to", label: "Arrival" },
    { key: "stars", label: "Stars", kind: "number", min: 0, max: 3000, step: 50 },
    { key: "label", label: "Label" },
  ],
  key: (p) => p.stars,
  buildTime: 1.0,
  build(kind, p) {
    const n = Math.max(0, +p.stars || 0);
    const sp = new Float32Array(n * 3), bright = [];
    for (let i = 0; i < n; i++) {
      const u = hash1(i * 1.71) * 2 - 1, a = hash1(i * 3.13 + 1) * Math.PI * 2, r = 30 + hash1(i * 7.7) * 30;
      const s = Math.sqrt(1 - u * u);
      sp[i * 3] = Math.cos(a) * s * r; sp[i * 3 + 1] = u * r; sp[i * 3 + 2] = Math.sin(a) * s * r;
    }
    const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
    const stars = new THREE.Points(sgeo); stars.userData.role = "signal";
    const system = new THREE.Group();
    system.add(circle(0.12, 24, "signal"), circle(0.12, 24, "signal", "xy"));
    const r1 = 2, r2 = 3.4;
    system.add(circle(r1, 128, "dim"), circle(r2, 160, "dim"), circle(4.6, 160, "dim"));
    // Hohmann transfer: a half ellipse from the inner orbit to the outer one
    const a = (r1 + r2) / 2, e = (r2 - r1) / (r2 + r1), th0 = -0.6;
    const arc = [];
    for (let i = 0; i <= 120; i++) {
      const th = (i / 120) * Math.PI;
      const r = (a * (1 - e * e)) / (1 + e * Math.cos(th));
      arc.push(V(Math.cos(th + th0) * r, 0, Math.sin(th + th0) * r));
    }
    const transfer = polyline(arc, "mark");
    system.add(transfer);
    const tk = [];
    for (let i = 10; i < 120; i += 10) {
      const p0 = arc[i], d = arc[i + 1].clone().sub(arc[i - 1]).normalize();
      const nrm = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(0.08);
      tk.push([p0.clone().add(nrm), p0.clone().sub(nrm)]);
    }
    const tickObj = segments(tk, "mark");
    system.add(tickObj);
    const pA = arc[0], pB = arc[120];
    const bodies = [];
    for (const [pt, rr] of [[pA, 0.14], [pB, 0.2]]) {
      const b = group(circle(rr, 24, "line"), circle(rr, 24, "line", "xy"), polyline([[-rr, 0, 0], [rr, 0, 0]], "line"));
      b.position.copy(pt); system.add(b); bodies.push(b);
    }
    system.rotation.x = 0.08;
    const root = group(stars, system);
    const cam = camera(40, [0, 4.6, 8.4], [0.2, -0.3, 0.3]);
    return {
      root, camera: cam, bands: null,
      update(t, c) {
        const tt = turn(c, t);
        stars.rotation.y = tt * 0.012;
        system.rotation.y = Math.sin(tt * 0.06) * 0.25;
        transfer.userData.reveal = clamp((t - 0.8) / 3.2);
        tickObj.userData.reveal = clamp((t - 1.0) / 3.2);
      },
      overlay(c, project, t, p) {
        if (t < 1) return;
        const { P } = c;
        const [ax, ay] = project(pA.clone().applyMatrix4(system.matrixWorld));
        const [bx, by] = project(pB.clone().applyMatrix4(system.matrixWorld));
        say(c, c.txt(p.from), ax + 16, ay + 22, { size: 13, color: P.signal });
        if (t > 4) say(c, c.txt(p.to), bx + 20, by - 14, { size: 13, color: P.signal });
        const mid = arc[60].clone().applyMatrix4(system.matrixWorld);
        const [mx, my] = project(mid);
        if (t > 2.6) say(c, "TCM 1", mx + 12, my - 10, { size: 12, color: P.mark });
        // craft marker rides the arc once drawn
        if (t > 4) {
          const k = ((t - 4) * 0.05) % 1, i = Math.floor(k * 120);
          const [cx, cy] = project(arc[i].clone().applyMatrix4(system.matrixWorld));
          c.g.strokeStyle = P.mark; c.g.lineWidth = c.D.line.mark;
          c.g.beginPath(); cross(c.g, cx, cy, 8, "x"); c.g.stroke();
        }
      },
    };
  },
});

// ============================ the original wireframe module, now 3D-backed

{
  const legacy = MODULES.wireframe;
  const toObj = (L) => {
    const g = new THREE.Group();
    for (const pl of L) g.add(polyline(pl.map(([x, y, z]) => V(x, y, z)), "line"));
    return g;
  };
  legacy.draw = function (c) {
    const { el, w, h, P, D, lt } = c, p = el.props;
    const kind = p.shape || "pod";
    const S = sceneFor(`${el.id}|wire|${kind}`, () => {
      const inner = toObj(legacyShape(kind));
      const spin = new THREE.Group(); spin.add(inner);
      const flip = new THREE.Group(); flip.add(spin); flip.scale.y = -1;
      return { root: flip, spin, camera: camera(34, [0, 0, 3.2], [0, 0, 0]) };
    });
    const t = stepT(c, lt);
    const tt = turn(c, t);
    const ry = kind === "pod" ? 0.5 + Math.sin(tt * D.motion.rot * 1.6) * 0.55 : tt * D.motion.rot + 0.6;
    // globe: Tilt leans it toward the viewer (default shows more of the north)
    const rx = kind === "globe" ? GLOBE_RX0 + (+p.tilt || 0) + 0.55 : 0.42, rz = kind === "globe" ? 0 : +p.tilt || 0;
    S.spin.rotation.set(rx, ry, rz, "ZXY");
    // match the old framing: object scale S = min(w,h) * k at distance 3.2
    const Sz = Math.min(w, h) * (kind === "pod" ? 0.5 : 0.42);
    S.camera.fov = (2 * Math.atan(h / 2 / (Sz * 3.2)) * 180) / Math.PI;
    const project = drawVector(c, S.root, S.camera, { reveal: clamp(t / 1.3), quant: quantFor(c) });
    if (kind === "globe" && c.data && c.data.weather && t >= 1.4) {
      c.data.weather.forEach((wd) => {
        if (!wd || wd.lat == null) return;
        const la = (wd.lat * Math.PI) / 180, lo = (wd.lon * Math.PI) / 180;
        const v = V(Math.cos(la) * Math.cos(lo), -Math.sin(la), Math.cos(la) * Math.sin(lo));
        S.spin.updateMatrixWorld(true);
        const wv = v.applyMatrix4(S.spin.matrixWorld);
        const [x, y, d] = project(wv);
        const center = new THREE.Vector3().setFromMatrixPosition(S.spin.matrixWorld);
        if (wv.distanceTo(S.camera.position) > center.distanceTo(S.camera.position)) return; // back side
        c.g.strokeStyle = P.mark; c.g.lineWidth = D.line.mark;
        c.g.beginPath(); cross(c.g, x, y, 10, "x"); c.g.stroke();
        say(c, (wd.name || "").toUpperCase(), x + 16, y - 10, { size: 13, color: P.mark });
      });
    }
    if (p.label) say(c, c.txt(p.label), w / 2, h - 4, { size: 14, align: "center", color: P.dim });
  };
}
