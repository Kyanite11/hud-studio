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
      glassHi: "#1c5f75",   // bright glass, center glow
      glassLo: "#03121a",   // bright glass, edges
      deepHi: "#0a3140",    // dark glass (vector screens)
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
      lamp: "#4fc4f2",
      bezelHi: "#2c383d",   // machined housing
      bezelLo: "#12191c",
      bezelEdge: "#b4cfda",
      // console interior (Frame: console)
      panel: "#08090a", panelHi: "#141a1c", outline: "#8fb2ba", key: "#36a6e8", ring: "#3aa8ec", chrome: "#9aa8ad", emboss: "#6d8089",
    },
    // Glass faces: each screen is a little TV with its own phosphor colour,
    // after the 2001 consoles and the wall of screens around HAL. [center, edge]
    faces: {
      glass: ["#1a5a7c", "#08222f"], deep: ["#10262d", "#04090b"], field: ["#17739f", "#0a3a58"],
      blue: ["#1a3856", "#081625"], lilac: ["#957f9c", "#4e3a55"], rose: ["#e98a9a", "#a2465a"],
      periwinkle: ["#6f86c8", "#34437a"], vermilion: ["#f2583a", "#a3261a"], jade: ["#54ac96", "#25665a"],
      magenta: ["#e45aa2", "#93285f"], cyan: ["#3fb4c8", "#126a80"], violet: ["#5a4cc4", "#251c66"],
    },
    // Colors a user may assign to an element (always from this palette)
    swatches: ["signal", "vector", "mark", "dim", "alert"],
    line: { hair: 1.25, rule: 1.6, stroke: 2, wire: 1.6, mark: 2.4 },
    shape: { pane: "glass", radius: 0.07, radiusPx: 30, frame: "hairline", marks: "cross", image: "duotone", cursor: "none", gauge: "hairline" },
    motion: { step: 0, on: "fade", onDur: 0.3, cps: 26, rot: 0.16, sweep: 4.5 },
    // Layout grammar: glass screens set in a console, composed as authored.
    // Frame: console wraps the screens in the console interior: a white
    // outline round the screen bank, key strips below, ring keys either side.
    layout: { grammar: "console", frame: { inset: [210, 104, 210, 196] } },
    surface: {
      // Crisp, like the film: no grain, noise, flicker, scanlines or mask.
      // Only a soft glass glow and a slight bloom on the vector lines.
      persistence: 0, blackLift: 0.01, blackTint: [0.25, 0.75, 1.0],
      bloomThreshold: 0.6, bloomKnee: 0.2, bloomStrength: 0.5, bloomRadius: 1.3,
      halationStrength: 0.2, halationRadius: 1.8, halationTint: [0.45, 0.88, 1.0],
      aberration: 0, maskType: 0, maskStrength: 0, maskScale: 1,
      scanStrength: 0, scanLines: 540, curvature: 0.0, corner: 0.0,
      vignette: 0.3, grain: 0, grainSize: 1.5, flicker: 0, hum: 0, uneven: 0,
    },
  },

  // Cathode: the mainframe of a working deep-space tug, built cheap and run
  // for decades. Cold green phosphor on black, wide blocky display type,
  // dotted rules, thick ruled boxes, very sparse. Everything prints in order
  // and moves in mechanical 1/12 s steps. Industrial, not cosy: no rounded
  // bezels, no amber, no friendly icons.
  cathode: {
    name: "Cathode",
    blurb: "Cold mainframe terminal. Blocky type, dotted rules, sparse and mechanical.",
    world: "Engineering deck mainframe of a deep-space tug. INTERFACE 2037.",
    fonts: { display: "Sixtyfour", data: "VT323" },
    type: { displayScale: 0.6, dataScale: 1.45, displayTrack: 0.05, dataTrack: 0, upper: true, numFace: "display" },
    palette: {
      bg: "#010604",
      glassHi: "#03160e", glassLo: "#010604",
      deepHi: "#021009", deepLo: "#010604",
      fieldHi: "#0c3a26", fieldLo: "#072818",
      fieldInk: "#e2fff1",
      signal: "#7dffc0",
      vector: "#7dffc0",
      mark: "#e2fff1",      // monochrome: marks are overdriven phosphor, not a new hue
      dim: "#34a57d",
      faint: "#0d3a2a",
      alert: "#e2fff1",
      lamp: "#7dffc0",
      bezelHi: "#010604", bezelLo: "#010604", bezelEdge: "#34a57d",
    },
    swatches: ["signal", "mark", "dim"],
    line: { hair: 2, rule: 2.5, stroke: 3, wire: 2.6, mark: 3 },
    shape: { pane: "box", radius: 0, frame: "box", marks: "cross", image: "dither", cursor: "block", gauge: "blocks" },
    motion: { step: 1 / 12, on: "step", onDur: 0.17, cps: 40, rot: 0.24, sweep: 3.6 },
    // Layout grammar: one terminal frame with a header and a prompt line;
    // content is refitted inside it on a 12 px character grid; ornaments
    // are dropped; elements print top to bottom.
    layout: {
      grammar: "terminal", inset: [72, 124, 72, 104], cell: 12,
      hide: ["lamps", "knobs", "datastream", "marks"], hideTones: ["bezel", "outline"],
      print: { start: 0.2, step: 1 / 6, keepAfter: 2.5 },
    },
    surface: {
      persistence: 0.86, blackLift: 0.035, blackTint: [0.2, 0.6, 0.45],
      bloomThreshold: 0.32, bloomKnee: 0.18, bloomStrength: 1.05, bloomRadius: 1.4,
      halationStrength: 0.75, halationRadius: 1.8, halationTint: [0.45, 1.0, 0.75],
      aberration: 1.4, maskType: 2, maskStrength: 0.3, maskScale: 1.5,
      scanStrength: 0.32, scanLines: 360, curvature: 0.03, corner: 0.03,
      vignette: 0.62, grain: 0.07, grainSize: 1.6, flicker: 0.05, hum: 0.06, uneven: 0.16,
    },
  },
};

export const DIALECT_ORDER = ["mission", "cathode"];

export const FONT_LOADS = [
  '400 40px "Michroma"', '400 40px "Share Tech Mono"', '400 40px "VT323"', '400 40px "Sixtyfour"',
];
