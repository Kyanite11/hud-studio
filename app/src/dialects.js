// Dialects: complete visual languages, as plain data. Modules read every
// color, face, line weight, shape rule, motion rule and surface value from
// here and never hard-code style.

export const DIALECTS = {
  // Mission: the flight-dynamics consoles of a 1960s deep-space program.
  // Deep teal-blue CRT glass set into black bezels, cyan vector graphics,
  // red registration marks, thin rules, tiny labels, wide extended type for
  // the few big words. Calm and precise: one hero visual per screen.
  mission: {
    name: "Mission",
    blurb: "Teal CRT glass, cyan vectors, red registration marks. Calm and precise.",
    world: "Flight-dynamics console, deep-space transfer vehicle. Engineers, not pilots.",
    fonts: { display: "Michroma", data: "Share Tech Mono" },
    type: { displayScale: 0.82, dataScale: 1, displayTrack: 0.16, dataTrack: 0.04, upper: true, numFace: "display" },
    palette: {
      bg: "#010304",        // bezel black
      glassHi: "#1a6f8a",   // bright glass, center glow
      glassLo: "#041820",   // bright glass, edges
      deepHi: "#0b3a4c",    // dark glass (vector screens)
      deepLo: "#01080c",
      fieldHi: "#17739f",   // flat lit field (one per screen at most)
      fieldLo: "#0a3a58",
      fieldInk: "#e9fbff",
      signal: "#dcf7ff",    // pale cyan-white type
      vector: "#74ecff",    // wireframe cyan
      mark: "#ff5d55",      // registration red
      dim: "#4b93a8",
      faint: "#16485a",
      alert: "#ffb347",
      lamp: "#5fe3ff",
    },
    // Colors a user may assign to an element (always from this palette)
    swatches: ["signal", "vector", "mark", "dim", "alert"],
    line: { hair: 1.25, rule: 1.6, stroke: 2, wire: 1.6, mark: 2.4 },
    shape: { pane: "glass", radius: 0.05, frame: "hairline", marks: "cross", image: "duotone", cursor: "none", gauge: "hairline" },
    motion: { step: 0, on: "flicker", onDur: 0.24, cps: 26, rot: 0.16, sweep: 4.5 },
    surface: {
      persistence: 0.55, blackLift: 0.016, blackTint: [0.25, 0.75, 1.0],
      bloomThreshold: 0.48, bloomKnee: 0.16, bloomStrength: 0.62, bloomRadius: 1.15,
      halationStrength: 0.34, halationRadius: 1.4, halationTint: [0.45, 0.88, 1.0],
      aberration: 1.1, maskType: 1, maskStrength: 0.2, maskScale: 1,
      scanStrength: 0.14, scanLines: 540, curvature: 0.0, corner: 0.0,
      vignette: 0.5, grain: 0.05, grainSize: 1.3, flicker: 0.02, hum: 0.02, uneven: 0.12,
    },
  },

  // Cathode: a 30-year-old monochrome mainframe terminal on a working ship.
  // Green phosphor on black, bitmap type, inverse blocks for alerts, heavy
  // bloom and persistence, everything moves in mechanical 1/12 s steps.
  cathode: {
    name: "Cathode",
    blurb: "Green phosphor terminal. Bitmap type, inverse blocks, heavy glow.",
    world: "Lower-deck terminal of an old ore hauler. CENTRAL DATA 2.1.",
    fonts: { display: "VT323", data: "VT323" },
    type: { displayScale: 1.45, dataScale: 1.45, displayTrack: 0, dataTrack: 0, upper: true, numFace: "display" },
    palette: {
      bg: "#020803",
      glassHi: "#041a0b", glassLo: "#020803",
      deepHi: "#031208", deepLo: "#020803",
      fieldHi: "#0d3a1b", fieldLo: "#082611",
      fieldInk: "#d8ffe4",
      signal: "#6dff9a",
      vector: "#6dff9a",
      mark: "#d8ffe4",      // monochrome: marks are overdriven phosphor, not a new hue
      dim: "#2f9e57",
      faint: "#0e3a1d",
      alert: "#d8ffe4",
      lamp: "#6dff9a",
    },
    swatches: ["signal", "mark", "dim"],
    line: { hair: 2, rule: 2.5, stroke: 3, wire: 2.6, mark: 3 },
    shape: { pane: "box", radius: 0, frame: "box", marks: "cross", image: "dither", cursor: "block", gauge: "blocks" },
    motion: { step: 1 / 12, on: "step", onDur: 0.17, cps: 40, rot: 0.24, sweep: 3.6 },
    surface: {
      persistence: 0.86, blackLift: 0.035, blackTint: [0.2, 0.55, 0.3],
      bloomThreshold: 0.32, bloomKnee: 0.18, bloomStrength: 1.05, bloomRadius: 1.4,
      halationStrength: 0.75, halationRadius: 1.8, halationTint: [0.45, 1.0, 0.6],
      aberration: 1.6, maskType: 2, maskStrength: 0.38, maskScale: 1.5,
      scanStrength: 0.42, scanLines: 300, curvature: 0.07, corner: 0.05,
      vignette: 0.62, grain: 0.07, grainSize: 1.6, flicker: 0.05, hum: 0.06, uneven: 0.16,
    },
  },
};

export const DIALECT_ORDER = ["mission", "cathode"];

export const FONT_LOADS = [
  '400 40px "Michroma"', '400 40px "Share Tech Mono"', '400 40px "VT323"',
];
