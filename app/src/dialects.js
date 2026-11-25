// Dialects: complete visual languages, as plain data. Modules read every
// color, face, line weight, shape rule, motion rule and surface value from
// here and never hard-code style.

export const DIALECTS = {
  // Mission: the flight-dynamics consoles of a 1960s deep-space program.
  // Deep teal-blue CRT glass set into black bezels, cyan vector graphics,
  // red registration marks, thin rules, tiny labels, wide extended type for
  // the few big words. Calm and precise: one hero visual per screen.
  mission: {
    name: "Mission", tag: "Restrained",
    blurb: "Flat coloured glass, thin white linework, quiet notation. Calm and precise.",
    world: "Flight-dynamics console, deep-space transfer vehicle. Engineers, not pilots.",
    fonts: { display: "Michroma", data: "Azeret Mono" },
    // thin geometric data type; "1" printed as "I", as on the film's screens
    type: { displayScale: 0.82, dataScale: 0.9, displayTrack: 0.16, dataTrack: 0.04, upper: true, numFace: "display", weights: { data: 300 }, oneAsI: true },
    palette: {
      bg: "#010304",        // bezel black
      glassHi: "#1c5f75",   // bright glass, center glow
      glassLo: "#03121a",   // bright glass, edges
      deepHi: "#0a3140",    // dark glass (vector screens)
      deepLo: "#01080c",
      fieldHi: "#17739f",   // flat lit field (one per screen at most)
      fieldLo: "#0a3a58",
      fieldInk: "#e9fbff",
      signal: "#f3f7f8",    // white type, as on the 2001 screens
      vector: "#eaf2f4",    // white linework
      mark: "#ff5d55",      // registration red
      dim: "#c3cdd1",
      faint: "#8a979c",
      alert: "#ffb347",
      lamp: "#e3edf0",
      bezelHi: "#2c383d",   // machined housing
      bezelLo: "#12191c",
      bezelEdge: "#b4cfda",
      // console interior (Frame: console)
      panel: "#08090a", panelHi: "#141a1c", outline: "#8fb2ba", key: "#36a6e8", ring: "#3aa8ec", chrome: "#9aa8ad", emboss: "#6d8089",
    },
    // Glass faces: each screen is a little TV with its own phosphor colour,
    // after the 2001 consoles and the wall of screens around HAL. [center, edge]
    faces: {
      // flat mid-tone fields with a gentle falloff, like the film's screens
      glass: ["#2a7a8c", "#1b5866"], deep: ["#223f50", "#132a37"], field: ["#3473b3", "#22528a"],
      blue: ["#2b5d9b", "#1a3f70"], lilac: ["#776896", "#4f446f"], rose: ["#985a86", "#6a3c5f"],
      periwinkle: ["#5a6fb0", "#3a4980"], vermilion: ["#a2283b", "#6e1727"], jade: ["#2e8877", "#1d5e52"],
      magenta: ["#a44d8b", "#702e5e"], cyan: ["#2e8eaf", "#1c6381"], violet: ["#57499e", "#352c6d"],
    },
    // Colors a user may assign to an element (always from this palette)
    swatches: ["signal", "vector", "mark", "dim", "alert"],
    line: { hair: 1.25, rule: 1.6, stroke: 2, wire: 1.6, mark: 2.4 },
    shape: { pane: "glass", radius: 0.06, radiusPx: 24, frame: "hairline", marks: "cross", image: "duotone", cursor: "none", gauge: "hairline" },
    motion: { step: 0, on: "fade", onDur: 0.3, cps: 26, rot: 0.16, sweep: 4.5 },
    // The device (screens, housing, console) is in devices.js.
    // templates leave these fillers out on this device (still in the gallery)
    layout: { quiet: ["lamps", "datastream"] },
    surface: {
      // Crisp, like the film: no grain, noise, flicker, scanlines or mask.
      // Only a soft glass glow and a slight bloom on the vector lines.
      persistence: 0, blackLift: 0.01, blackTint: [0.25, 0.75, 1.0],
      bloomThreshold: 0.7, bloomKnee: 0.2, bloomStrength: 0.28, bloomRadius: 1.2,
      halationStrength: 0.8, halationRadius: 1.8, halationTint: [0.45, 0.88, 1.0],
      aberration: 0, maskType: 0, maskStrength: 0, maskScale: 1,
      scanStrength: 0, scanLines: 540, curvature: 0.0, corner: 0.0,
      vignette: 0, grain: 0, grainSize: 1.5, flicker: 0, hum: 0, uneven: 0,
    },
  },

  // Cathode: the mainframe of a working deep-space tug, built cheap and run
  // for decades. Cold green phosphor on black, wide blocky display type,
  // dotted rules, thick ruled boxes, very sparse. Everything prints in order
  // and moves in mechanical 1/12 s steps. Industrial, not cosy: no rounded
  // bezels, no amber, no friendly icons.
  cathode: {
    name: "Cathode", tag: "Heavy",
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
    // The device (one tube, ruled panes on a 12 px grid) is in devices.js.
    // Ornaments a terminal doesn't have are left out of its gallery;
    // elements print top to bottom.
    layout: {
      hide: ["lamps", "knobs", "datastream", "marks"],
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

  // Siren: the operations wall of an emergency headquarters, as drawn in
  // late-80s and 90s anime. Orange type and green traces on black, heavy
  // condensed capitals, labels set in double-outlined plates, signed rulers
  // (-01 ±0 +01), crosshair grids, hazard stripes and a segment timer. Loud
  // by design: things blink on, warnings go red. Projected, not a tube: film
  // grain and a hot glow, no mask, no curvature.
  siren: {
    name: "Siren", tag: "Loud",
    blurb: "Anime operations wall. Orange plates, green traces, hazard stripes, everything urgent.",
    world: "Operations wall of an emergency headquarters, wall 01. Operators, alarms, countdowns.",
    fonts: { display: "Anton", data: "Barlow Condensed", fallback: '"Arial Narrow", Arial, sans-serif' },
    // heavy condensed capitals; a segment display for clocks
    type: { displayScale: 0.98, dataScale: 1.18, displayTrack: 0.01, dataTrack: 0.02, upper: true, numFace: "display", weights: { data: 600 }, clock: "segment" },
    palette: {
      bg: "#040100",
      glassHi: "#3a1606", glassLo: "#0a0301",
      deepHi: "#1c0a03", deepLo: "#040100",
      // a lit field is a solid orange plate with black type
      fieldHi: "#ff8c24", fieldLo: "#2a0f03",
      fieldInk: "#120500",
      signal: "#ff8c24",    // orange type and plates
      vector: "#52f5a6",    // green traces, wireframes and rulers
      mark: "#ff3a24",      // warning red
      dim: "#c7611d",
      faint: "#3d1a07",
      alert: "#ff3a24",
      lamp: "#ff8c24",
      bezelHi: "#040100", bezelLo: "#040100", bezelEdge: "#c7611d",
    },
    swatches: ["signal", "vector", "mark", "dim"],
    line: { hair: 1.6, rule: 2.2, stroke: 2.6, wire: 1.8, mark: 3 },
    // plate: thin frames with bright corners; labels in double-outlined plates
    shape: { pane: "plate", radius: 0, frame: "plate", label: "plate", marks: "cross", image: "halftone", cursor: "none", gauge: "segments", moon: "lines" },
    // elements blink on twice, the way a warning comes up
    motion: { step: 0, on: "blink", onDur: 0.24, cps: 36, rot: 0.2, sweep: 4 },
    // The device (one wall with titled panels, header and ruler) is in devices.js.
    layout: { hide: ["lamps", "knobs"], quiet: ["lamps", "knobs"] },
    surface: {
      // projected film: a hot orange glow, a little smear, grain, soft edges
      persistence: 0.3, blackLift: 0.02, blackTint: [1.0, 0.45, 0.2],
      bloomThreshold: 0.45, bloomKnee: 0.2, bloomStrength: 0.9, bloomRadius: 1.5,
      halationStrength: 0.55, halationRadius: 2.0, halationTint: [1.0, 0.55, 0.25],
      aberration: 1.1, maskType: 0, maskStrength: 0, maskScale: 1,
      scanStrength: 0.12, scanLines: 540, curvature: 0, corner: 0,
      vignette: 0.45, grain: 0.06, grainSize: 2.2, flicker: 0.025, hum: 0, uneven: 0.08,
    },
  },
};

export const DIALECT_ORDER = ["mission", "cathode", "siren"];

export const FONT_LOADS = [
  '400 40px "Michroma"', '300 40px "Azeret Mono"', '400 40px "Share Tech Mono"', '400 40px "VT323"', '400 40px "Sixtyfour"',
  '400 40px "Anton"', '600 40px "Barlow Condensed"',
];
