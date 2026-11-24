# Night log

## Phase 1: templates named by use

**Changed**
- The template picker is grouped: For videos, For streams, For games and film, Live. Each card shows a plain name and a one-line "use it for".
- Renamed: Boot intro is now Channel intro, Data readout is now Stat callout. Ids stay `boot` and `readout`, so saved projects still load.
- New templates: Scan, Incoming message, Lower third, Starting soon, Be right back, Stream ending, Docking console. That makes 12 in all.
- New modules: Scanner (any photo gets a dialect treatment, a sweep, focus brackets, dimension lines and a verdict plate), Name plate (for the lower third), Data stream (scrolling codes).
- Terminal text can now word-wrap. Countdowns can be centered. Long content fields get a text area.
- Only the current template's thumbnail re-renders while you type. All of them re-render on a dialect change.

**Decisions**
- Stream screens (Starting soon, Be right back, Stream ending) are live: their countdowns run on the real clock and they hold instead of looping, so they work as a browser source.
- Scan shows a procedural mineral specimen until a photo is dropped in, so it never looks empty.
- Location lock now defaults to "Target: Tokyo".
- In Phase 1 the Docking console uses the existing ring-station wireframe. Phase 3 replaces it.

**Rough**
- Lower third sits on black. A transparent WebM is still on the later list.
- The Scan focus box is a fixed rectangle. It doesn't find the subject in the photo; it can be moved with Focus X/Y in Advanced.

## Phase 2: editing basics

**Changed**
- Undo and redo (Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z, Ctrl+Y) cover element edits, content fields, template switches and Restore template. Typing and nudging collapse into one step per burst, and history holds 120 steps.
- Smart snapping while moving or resizing: element edges and centers, the canvas center and edges, and the console margins (96 px sides, 64 px top and bottom). A pink guide shows each line you snap to. When nothing is close, it falls back to the 10 px grid. The snap button turns all of it off.
- Multi-select by Shift- or Ctrl-click, a drag box on empty canvas, or Ctrl+A. You can move, nudge, recolor, duplicate and delete a whole group.
- Shift while resizing keeps proportions. Shift while moving with snapping off locks to one axis.
- Arrow keys nudge 1 px, or 10 px with Shift.
- Align left, center, right, top, middle and bottom, plus distribute horizontally and vertically (3 or more). With one element selected, the same buttons align it to the screen.

**Decisions**
- History snapshots hold the project data (elements, fields, template). Dropped images aren't in history.

**Rough**
- Group resize isn't there yet; the handles only show for a single element.
- There's no undo button in the UI, only the shortcuts (listed in the Screen inspector).

## Phase 3: 3D wireframes and space graphics

**Changed**
- three.js r160 is vendored in `app/vendor/` (MIT, license file alongside). It's used for geometry, transforms and cameras only.
- New `vector.js` projects three.js line scenes and draws them as strokes into the 2D source canvas, so they go through the dialect surface like everything else.
  - Strokes are batched by role (line, mark, dim) and depth band, so each scene is a few draw calls.
  - Distant lines fade.
  - Spheres hide what's behind them (a planet's back face).
  - It clips the near plane and the element box.
  - In Mission it adds a soft phosphor glow under the nearest lines. In Cathode it snaps lines to a 3 px raster.
- New modules in a "Space" library group:
  - **Spacecraft**: a capsule with service module, engine bell, RCS quads, antenna and solar wings; or a deep-space probe with dish, magnetometer boom and RTGs. Callout leaders are optional.
  - **Planet and orbits**: a lat/long sphere with hidden-line fade, a parking orbit, a transfer ellipse, an approach arc with chevrons, a craft marker riding the orbit and periapsis labels.
  - **Terrain mesh**: a ridged height field flying toward the camera, with a landing-site marker and altitude readout.
  - **Docking alignment**: a station face with docking ring and guide petals, a standoff cross target (parallax shows the error), receding corridor gates and a fixed boresight reticle. It reads out range and lateral/vertical error, then turns ALIGNED.
  - **Schematic object**: a rocket engine or a reactor core, turning slowly, with lettered callouts.
  - **Star field and trajectory**: magnitude classes, sun and orbits, a transfer half-ellipse that draws on with tick marks, DEP/ARR/TCM labels and a craft marker.
- The original wireframe module (pod, ring station, globe, lattice) now renders through the same 3D path, so the 2001 pod and the weather globe get depth fade and glow.
- Where they're used:
  - Mission console: a true 3D terrain in the trajectory screen.
  - Docking console: docking alignment as the hero, planet approach on the side.
  - Be right back: the capsule.
  - Starting soon: the trajectory plot as the hero.
  - Channel intro: a small reactor core.

**Checks**: all touched templates hold 60 fps in both dialects (median 16.7 ms, p95 16.8 ms). Still one WebGL context.

**Decisions**
- No three.js WebGLRenderer. A second GL context per module would break the context cap and skip the surface pipeline. Drawing as 2D strokes keeps one context and makes thumbnails and export match.
- Callouts and labels are 2D, placed from projected 3D anchors.

**Rough**
- Hidden-line removal only knows spheres. Spacecraft lines show through their own hulls (it reads as a wireframe, which suits the look).
- Terrain is rewritten each frame (about 2,000 segments). That's cheap now, but it's the heaviest module.
