// Each template's layout per device, designed for that device. Numbers are
// indexes into the template's elements (templates.js); an element a device
// doesn't list is not shown on it. Rows run top to bottom inside a screen
// or pane; a row's cells sit side by side; [a, b] draws a and b over each
// other; { col: rows } stacks rows inside one cell. devices.js flows them.
//
// mission: { layout, console, screens: [[tone, rows], ...] }
// cathode: { layout, panes: [rows | [title, rows]] }

export const LAYOUTS = {
  boot: {
    mission: { layout: "12", screens: [["blue", [[6], [7], [8], [9], [10]]], ["deep", [[0], [1]]], ["vermilion", [[{ col: [[2], [3]] }, 4]]]] },
    cathode: { layout: "sidebar", panes: [[[0], [1], [3]], [[6], [7], [8], [10]]] },
  },
  readout: {
    mission: { layout: "2", screens: [["glass", [[0], [1], [2], [{ col: [[3], [4]] }, 5]]], ["violet", [[7], [8]]]] },
    cathode: { layout: "sidebar", panes: [["Trend", [[7], [8]]], [[0], [1], [2], [{ col: [[3], [4]] }, 5]]] },
  },
  location: {
    mission: { layout: "2", screens: [["deep", [[0, 1], [[3, 4]]]], ["jade", [[5], [6], [7], [8]]]] },
    cathode: { layout: "sidebar", panes: [["Track", [[5], [6], [7]]], [[0, 1], [[3, 4]]]] },
  },
  scan: {
    mission: { layout: "2", screens: [["periwinkle", [[0], [1], [3]]], ["glass", [[4], [5], [6, 7], [8], [9], [10]]]] },
    cathode: { layout: "sidebar", panes: [["Readings", [[4], [5], [6], [7], [10]]], [[0], [1], [3]]] },
  },
  message: {
    mission: { layout: "12", screens: [["violet", [[{ col: [[6], [7], [8]] }, 9]]], ["deep", [[0], [1], [2]]], ["blue", [[10], [3], [4], [12]]]] },
    cathode: { layout: "sidebar", panes: [["Link", [[0], [1], [2], [3], [4]]], ["Message", [[6], [7], [8, 9], [12]]]] },
  },
  lowerthird: {
    mission: { layout: "overlay", abs: [0] },
    cathode: { layout: "overlay", abs: [0] },
  },
  wall: {
    // 24 sets on 8 screens: each screen takes turns with three displays
    mission: { layout: "wall8", screens: [["blue", [[0]]], ["cyan", [[1]]], ["lilac", [[2]]], ["vermilion", [[3]]], ["violet", [[4]]], ["field", [[5]]], ["deep", [[6]]], ["glass", [[7]]],
      ["vermilion", [[8]]], ["violet", [[9]]], ["blue", [[10]]], ["jade", [[11]]], ["deep", [[12]]], ["glass", [[13]]], ["rose", [[14]]], ["periwinkle", [[15]]],
      ["blue", [[16]]], ["deep", [[17]]], ["glass", [[18]]], ["lilac", [[19]]], ["vermilion", [[20]]], ["jade", [[21]]], ["violet", [[22]]], ["cyan", [[23]]]] },
    cathode: { layout: "header3", panes: [[[3]], [[1]], [[2]], [[4]], [[8]], [[10]], [[13]], [[15]]] },
  },
  soon: {
    mission: { layout: "2", screens: [["blue", [[0], [3]]], ["glass", [[1], [4], [5], [6], [7], [8], [9]]]] },
    cathode: { layout: "split", panes: [[[0], [3]], ["Standby", [[4], [5], [6], [7], [8]]]] },
  },
  brb: {
    mission: { layout: "2", screens: [["glass", [[0], [3], [4], [5], [6]]], ["vermilion", [[2]]]] },
    cathode: { layout: "split", panes: [[[0], [3], [4], [5]], [[2]]] },
  },
  ending: {
    mission: { layout: "2", screens: [["lilac", [[0], [1], [3]]], ["blue", [[4], [5], [7], [6]]]] },
    cathode: { layout: "split", panes: [[[0], [1], [3]], ["Next", [[4], [5], [7]]]] },
  },
  console: {
    mission: { layout: "3", console: false, screens: [["glass", [[1]]], ["deep", [[[3, 4]]]], ["blue", [[6], [7], [8], [9]]]] },
    cathode: { layout: "header3", panes: [[[9]], ["Burn", [[1]]], ["Craft", [[3]]], ["Trajectory", [[6], [7], [8]]]] },
  },
  docking: {
    mission: { layout: "12", console: false, screens: [["deep", [[1]]], ["glass", [[3]]], ["violet", [[5], [6]]]] },
    cathode: { layout: "sidebar", panes: [["Approach", [[3], [5], [6]]], [[1]]] },
  },
  weather: {
    mission: { layout: "12", screens: [["glass", [[0], [1], [{ col: [[4], [5]] }, 7], [6]]], ["periwinkle", [[2], [9]]], ["deep", [[11], [12], [13]]], ["deep", []], ["jade", [[14], [15]]], ["lilac", [[16], [17]]]] },
    cathode: { layout: "header3", panes: [[[0], [1]], ["Now", [[4], [5], [6]]], ["Stations", [[2], [9]]], ["Cities", [[11], [12], [13]]]] },
  },
  iss: {
    mission: { layout: "12", screens: [["deep", [[0], [1], [4]]], ["jade", [[6]]], ["blue", [[2], [7], [8, 9]]], ["deep", []], ["violet", [[11], [12]]], ["periwinkle", [[13], [14]]]] },
    cathode: { layout: "sidebar", panes: [["Position", [[2], [7], [8], [9]]], [[0], [1], [4]]] },
  },
  launches: {
    mission: { layout: "12", screens: [["violet", [[0], [1], [2], [3], [4], [5], [6]]], ["deep", [[10]]], ["blue", [[11], [8]]], ["deep", []], ["jade", [[13], [14]]], ["lilac", [[15], [16]]]] },
    cathode: { layout: "sidebar", panes: [["Next launch", [[2], [3], [4], [5]]], [[0], [1], [6], [8]]] },
  },
  sky: {
    mission: { layout: "12", screens: [["deep", [[0, 2], [1], [4], [5]]], ["vermilion", [[7]]], ["glass", [[8, 9], [10]]], ["deep", []], ["violet", [[11], [12]]], ["periwinkle", [[13], [14]]]] },
    cathode: { layout: "header3", panes: [[[0, 2], [1]], ["Moon", [[5]]], ["Sun", [[7]]], ["Tables", [[8], [9]]]] },
  },
  quakes: {
    mission: { layout: "12", screens: [["deep", [[0], [1], [3]]], ["jade", [[5]]], ["periwinkle", [[6, 7], [8], [9]]], ["deep", []], ["vermilion", [[10], [11]]], ["blue", [[12], [13]]]] },
    cathode: { layout: "sidebar", panes: [["Largest", [[6], [7], [8], [9]]], [[0], [1], [5]]] },
  },
  mclock: {
    mission: { layout: "2s", screens: [["lilac", [[0], [1], [3]]], ["deep", [[5]]], ["deep", []], ["violet", [[6], [7]]]] },
    cathode: { layout: "full", panes: [[[0], [1], [3], [5]]] },
  },
  dsn: {
    mission: { layout: "12", screens: [["deep", [[0], [1], [3]]], ["blue", [[5], [6]]], ["glass", [[8], [9], [10]]], ["deep", []], ["jade", [[11], [12]]], ["lilac", [[13], [14]]]] },
    cathode: { layout: "sidebar", panes: [["Links", [[5], [6], [8], [9], [10]]], [[0], [1], [3]]] },
  },
  orrery: {
    mission: { layout: "12", screens: [["deep", [[0], [1], [3]]], ["violet", [[5], [6], [7]]], ["glass", [[9]]], ["deep", []], ["jade", [[10], [11]]], ["lilac", [[12], [13]]]] },
    cathode: { layout: "sidebar", panes: [["Mars", [[5], [6], [7], [9]]], [[0], [1], [3]]] },
  },
  spacewx: {
    mission: { layout: "12", screens: [["deep", [[0], [1], [3], [4]]], ["blue", [[6]]], ["lilac", [[7, 8, 9], [10], [11], [12]]], ["deep", []], ["violet", [[13], [14]]], ["jade", [[15], [16]]]] },
    cathode: { layout: "header3", panes: [[[0], [1], [10]], ["Aurora", [[4]]], ["Kp", [[6], [11]]], ["Wind", [[7], [8], [9], [12]]]] },
  },
  passes: {
    mission: { layout: "12", screens: [["deep", [[0, 2], [1], [4]]], ["periwinkle", [[6], [7], [8], [9]]], ["glass", [[11]]], ["deep", []], ["lilac", [[12], [13]]], ["jade", [[14], [15]]]] },
    cathode: { layout: "header3", panes: [[[0, 2], [1]], ["Sky", [[4]]], ["Next pass", [[6], [7], [8], [9]]], ["Passes", [[11]]]] },
  },
};
