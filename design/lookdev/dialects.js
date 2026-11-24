// Dialect data for look-dev. In the app these become one data file per
// dialect; modules read every color, face and surface value from here.

export const DIALECTS = {
  mission: {
    name: "Mission",
    world: {
      operator: "Duty officer at the airlock 2 security post, Meridian Station (lunar orbit). Trained, unhurried, on hour nine of a twelve-hour shift.",
      system: "PIS 4.2 personnel identification, a station-built system on the docking ring's sensor bus. Eleven years in service; camera 2-B has been flagged degraded for months.",
      job: "Confirm that the person in airlock 2 matches a crew record before the inner hatch is released.",
    },
    fonts: { display: "Jost", data: "Jost" },
    palette: {
      bg: "#04060a",
      field: "#0a0f18",     // flat panel field
      signal: "#e9eef6",    // primary white
      mid: "#8794aa",       // labels
      dim: "#3a465b",       // rules, axes
      faint: "#172030",     // grid, frames
      primary: "#2458ec",   // the one flat color field (the beat)
      alert: "#ffad2e",     // limits and faults
    },
    surface: {
      persistence: 0.35, blackLift: 0.018, blackTint: [0.55, 0.7, 1.0],
      bloomThreshold: 0.72, bloomKnee: 0.12, bloomStrength: 0.32, bloomRadius: 1.0,
      halationStrength: 0.18, halationRadius: 1.0, halationTint: [0.75, 0.85, 1.0],
      aberration: 0.9, maskType: 1, maskStrength: 0.16, maskScale: 1,
      scanStrength: 0.05, scanLines: 540, curvature: 0.0, corner: 0.0,
      vignette: 0.32, grain: 0.045, grainSize: 1.2, flicker: 0.012, hum: 0.012, uneven: 0.07,
    },
  },

  cathode: {
    name: "Cathode",
    world: {
      operator: "The chief officer of an ore hauler, at the lower-deck terminal, eight months into a fourteen-month run.",
      system: "CENTRAL DATA 2.1, the hauler's original 30-year-old mainframe on a monochrome vector-and-text terminal. The header has burned into the tube.",
      job: "Verify the crew member returning from EVA through quarantine lock B before the inner hatch opens.",
    },
    fonts: { display: "VT323", data: "VT323" },
    palette: {
      bg: "#020803",
      signal: "#6dff9a",    // P1-style green phosphor
      hot: "#d8ffe4",       // overdriven phosphor
      mid: "#36b862",
      dim: "#1d6b37",
      faint: "#0c2a16",
      alert: "#6dff9a",     // monochrome: alerts are inverse blocks, not a new color
    },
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

export const CONTENT = { name: "Kestrel, A.", detail: "Outpost 9", match: 97.4 };

export const BEATS = [["Boot", 0.8], ["Search", 2.4], ["Lock on", 1.2], ["Match", 1.6], ["Hold", 2.0]];
export const DURATION = 8;
