# HUD Studio (working title) — Spec

A browser studio for designing beautiful retrofuturist fictional interfaces (FUI): sci-fi screens, HUDs and readouts that people fill with their own content, then use for real. They export them as video and images for videos, games and films, or run them live with real data. Built for YouTubers, streamers, indie filmmakers, game devs and music-video makers who want this look without hiring a studio.

**Status (Nov 2026):** a working end-to-end prototype lives in `app/`. It is plain ES modules with three.js vendored, and runs with the `app` launch config on port 5179 (`tools/serve.py`, no-cache).
- **Templates:** 12, grouped by use.
- **Editing:** live text, image drop, a live dialect switch that changes structure as well as color, play/loop, and Advanced editing with undo, smart snapping, multi-select and align/distribute.
- **3D:** a vector wireframe system.
- **Export:** WebM and PNG.
- **Showcase:** `app/showcase.html` shows exports in use.

Night-run notes are in `NIGHT-LOG.md`. Look-dev for the original Scan screen is archived in `design/lookdev/`. Reference screenshots are in `refs/mission/`.

Portfolio project by Stefan Tilke (designer and AI creative technologist). Quality bar: it should feel like a finished, art-directed product, at the level of Phosphor FX Lab.

## Core idea

Three layers:

1. **Screen**: the canvas, at an output size (16:9, 9:16, 1:1, transparent overlay).
2. **Modules**: the pieces placed on the screen (brackets, readouts, waveforms, radar, terminal text...). Grouped by job, not by style.
3. **Dialect**: a complete visual language applied to the whole screen. Every module renders in the active dialect.

The key rule: **modules never hard-code style.** Every color, font, line weight, corner, texture and motion behavior comes from the active dialect. Switching dialect restyles the whole screen instantly. This switch is the signature moment of the product.

## Dialects

Every screen must be believable as a screen inside a film or game world: diegetic (an operator, a system, a job), one story beat readable in a second, data that follows a system's logic, engineering honesty, and a lived-in system. The rules are the **believability bible** in `design/DESIGN-SYSTEM.md`. Look-dev lives in `design/lookdev/`.

A dialect is a named visual language with its own grammar. Only one dialect is active per screen, so styles cannot mix. Users can fork a dialect to make their own, within the same set of parameters.

Each dialect defines:

- **Type**: primary and secondary faces (open-licensed fonts only), case, tracking, number style
- **Palette**: background, primary signal, secondary, alert, dim; strict count
- **Line**: stroke weights, dash patterns, end caps
- **Shape language**: angular, rounded, bevelled, hexagonal; corner treatment for frames
- **Density**: sparse and calm, or packed and busy
- **Surface**: the screen-and-camera treatment, all post-processing, all tunable: phosphor persistence, thresholded bloom, halation, chromatic aberration, RGB mask (grille or slot), scanlines, curvature, vignette, black lift, uneven phosphor, grain, flicker, hum. Even the cleanest dialect uses a little (see the believability bible in `design/DESIGN-SYSTEM.md`)
- **Motion character**: mechanical stepping, smooth easing, jittery, typewriter; default durations
- **Copy voice**: how labels read (codes like `SYS-04`, plain words, all caps), plus a word bank for auto-generated filler data
- **Signature details**: optional ornaments that only this dialect uses (e.g. hex grids, corner ticks, block bars)

### V1 dialects (original designs, inspired by references, never copied)

Two dialects ship in v1. They differ in structure, not only color: each has its own layout grammar, frame shapes, module variants, type and motion, so switching changes the whole feel. The difference lives in data (`layout`, `shape`, `motion` in `app/src/dialects.js`) and in per-dialect module variants.

1. **Mission** (default): the flight-dynamics consoles of a 1960s deep-space program, after 2001: A Space Odyssey.
   - **Layout grammar:** glass screens set in a physical console, composed as authored. One hero visual per screen, small instrument clusters, lots of dark space.
   - **Frames:** rounded CRT glass with a soft hot spot and edges that shade away, set into a machined bezel (wider at the top) with ring keys and framed key strips.
   - **Modules:** thin hairline rules and ticks; round radar with a soft sweep; smooth traces; arc gauges; 3D vector wireframes with depth fade and a soft phosphor glow; red X and + registration marks.
   - **Type:** Michroma (wide, extended) for the few big words, Share Tech Mono for data. Tiny dim labels.
   - **Motion:** flicker-on, CRT power-on (a raster opening from a line), smooth easing, slow rotation, staggered builds as authored.
   - **Surface:** soft glass glow, bloom on vectors, light scanlines, no curvature.
2. **Cathode**: the mainframe of a working deep-space tug, built cheap and run for decades. Cold industrial, after the Nostromo's screens in Alien.
   - **Layout grammar:** one terminal frame for the whole screen, with a header line (system name, screen title, stepping clock) and a prompt line. Content is refitted inside it on a 12 px character grid. Ornaments (indicator keys, ring keys, registration marks, data streams, bezels) are dropped, so it is very sparse.
   - **Frames:** thick ruled boxes with dotted inner rules, inverse title blocks.
   - **Modules:** dotted rules and dot leaders; bar gauges as rows of square dots, dials as dotted arcs; a square search scope with a dot grid and a 16-step sweep; waveforms as bar histograms; graphs as stepped traces; wireframes flat and snapped to a 3 px raster; countdowns signed (T-/T+).
   - **Type:** Sixtyfour (wide, blocky) for display, VT323 for data. All caps.
   - **Motion:** elements print in reading order (top to bottom, left to right) in 1/6 s steps; everything moves in 1/12 s mechanical steps; typed text with a block cursor.
   - **Surface:** cold green phosphor, heavy bloom and persistence, slot mask, light curvature.
   - **Not Fallout:** no amber, no rounded friendly UI, no icons or mascots, no heavy fisheye. Cold, blocky, dotted and sparse.

### Planned dialects (later, each built from its own references)

- **Siren**: high-alert command. Black with red/orange, huge condensed type, hex patterns, stark warning blocks, fast aggressive motion.
- **Tactical**: vector wireframe holo targeting, cyan and red, tunnel perspectives and range ladders.
- **Bunker**: friendly retro phosphor diagrams and instructional schematics.

None of these is built yet. Each starts with its own reference set in `refs/<name>/`, then look-dev, then data in `dialects.js`.

## Modules (prototype: 27)

Grouped by job. 2D modules live in `app/src/modules.js`; 3D vector modules in `app/src/modules3d.js`, drawn by `app/src/vector.js`.

- **Frames**: frame (bright glass, dark glass, lit field, console bezel, outline), indicator keys, ring keys
- **Text**: label (with type-on), terminal text (typed lines, optional rule, word wrap), name plate (lower third)
- **Readouts**: readout (big number that counts up, with label and unit), gauge (bar or ring)
- **Data**: data table (fits its box), graph (trajectory, surface mesh, hourly temperature), waveform (pulse, carrier, noise), data stream, weather card
- **Navigation**: radar sweep, map grid (procedural contours, slow zoom, optional map image)
- **Scanners**:
  - target lock
  - scanner: any photo gets a dialect treatment, a sweep, focus brackets, dimension lines and a verdict
  - wireframe object: survey pod, ring station, globe with live markers, lattice
  - registration marks
  - image (teal duotone or dithered raster)
- **Timing**: countdown (down or up; live wall clock on live screens)
- **Space** (3D vector):
  - spacecraft (capsule or deep-space probe, with callouts)
  - planet and orbits (hidden-line sphere, parking orbit, transfer ellipse, approach arc)
  - terrain mesh (flying height field with a landing site)
  - docking alignment (station face, standoff target, corridor gates, boresight, range and error)
  - schematic object (engine or reactor core, with lettered callouts)
  - star field and trajectory (magnitude classes, Hohmann transfer that draws on)

Each module has a variant per dialect where the structure differs (see Dialects). Still to come: bar spectrum, more Space objects (lander, station modules).

Every module:

- reads all styling from the active dialect
- has content props (text, numbers, image) and a data source (static, noise, timer, audio, later CSV)
- has three motion states: **in**, **loop**, **out**
- can be dragged, resized and snapped to a grid; supports a small set of in-dialect overrides (color from the dialect palette only, weight, size)

## Screens (templates named by use)

Users never start blank. A screen is a template: a finished-looking composition of modules plus a beat sequence, named by what the user wants to make, not by how it looks. Each template asks only for the fields it needs; element text pulls them in with `{field}` placeholders. **No faces or 3D heads anywhere.**

Built in the prototype (`app/src/templates.js`), grouped in the picker by use, each with a one-line "use it for":

| Group | Template | Asks for | What happens |
|---|---|---|---|
| For videos | **Channel intro** | channel name, tagline, logo (optional) | a boot log types out, load bar fills, a reactor core turns, the name boots letter by letter on a lit field |
| For videos | **Stat callout** | number, label, unit | one big number counts up and settles; two gauges, a ring dial, a trace and a trend fill in |
| For videos | **Location lock** | region, target, coordinates, map image (optional) | radar sweeps, the contour map zooms, brackets search and lock; "Target: Tokyo" settles |
| For videos | **Scan** | any photo, subject, category, verdict, match %, width, height | the photo rasters in with the dialect treatment, a sweep and grid pass over it, brackets lock, dimension lines draw, a verdict plate lands (a mineral specimen stands in until a photo is dropped) |
| For videos | **Incoming message** | sender, message, channel | the carrier locks, signal and decode gauges fill, the sender appears, the message types out word-wrapped |
| For videos | **Lower third** | name, title, tag | a rule draws, the name plate opens, the title settles |
| For streams | **Starting soon** | channel, title, minutes, status line | a transfer orbit draws over a star field; a live countdown runs on the real clock |
| For streams | **Be right back** | channel, minutes, status line | a capsule turns slowly with callouts; a live return timer |
| For streams | **Stream ending** | sign-off, host, mods, music, minutes | thanks types out, credits list, countdown to the next stream |
| For games and film | **Mission console** | console title, two equation lines, tracked object, status code | three CRT screens in a console bezel: an equation, the rotating survey pod in red registration marks, a 3D terrain, trajectory and data table |
| For games and film | **Docking console** | title, port, range, closing rate | a docking approach: corridor gates, standoff target and boresight close in until ALIGNED; range readout; planet approach on the side |
| Live | **Live weather** | three places, event name, minutes until it | real conditions from Open-Meteo (no key; sample data offline): temperature, 24 h curve, globe with markers, three place cards, a live countdown |

Every template works in both dialects. Stream screens and Live weather are live: they run on the wall clock and hold rather than loop.

## Live data

Live screens (Live weather and the three stream screens) run on the wall clock and real data rather than a fixed loop. Weather comes from Open-Meteo's free geocoding and forecast APIs, cached for 10 minutes. If the network fails, the screen shows labeled sample data. Later sources: CSV, audio level, webhooks.

## Beats (simple choreography, not keyframes)

Each screen has 3–6 named beats (e.g. boot → search → lock on → match → hold). Each module is assigned to beats: when it enters, loops, exits. The final beat can loop seamlessly. No keyframe timeline in v1.

- **Simple view** shows beats only as a play bar: play/pause, timecode, and the beat names laid out by duration with a playhead. Clicking a beat name jumps there.
- **Advanced view** adds the editing: reorder beats, change durations, and per-module lanes showing in / loop / out.

## Interface

Two views of the same project. The default is simple and result-first; the full editor is one toggle away. Goal: a first exported clip in under 2 minutes.

### Simple view (default): a console

- **Monitor** on top: large, the canvas at output size, playing live. Nothing else competes with it.
- **Play bar** under the monitor: play, timecode, beat names as a strip, loop.
- **Control deck** below, spacious, three numbered sections read left to right:
  1. **Pick a screen**: the recipe list with small previews.
  2. **Your content**: a photo drop (where the recipe uses one) plus that recipe's own text fields. Nothing else.
  3. **Dialect and export**: the dialect cards (hover previews on the monitor), output size, and one Export button.
- Fewer, larger controls. It must not read as a generic three-panel editor.

### Advanced view (toggle)

- Left: module library (grouped by job)
- Center: the monitor, with selection, multi-select (Shift/Ctrl-click, drag box, Ctrl+A), smart snapping to edges, centers, other elements and console margins with visible guides, Shift to keep proportions or lock an axis, arrow-key nudging
- Undo and redo for every edit (Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z), align and distribute for a selection, align to screen for one element
- The editor follows the active dialect's layout grammar (Cathode refits content into its terminal frame)
- Right: settings for the selected module (content, data source, in-dialect look, motion, position), then dialect surface settings and "fork dialect"
- Bottom: the play bar plus per-module beat lanes

Every change shows live in both views. Hovering a dialect previews it on the canvas.

### The app's own design system

The studio itself must be as art-directed as its output. Direction: **a precision instrument console**. Think high-end audio hardware or lab equipment, not a generic SaaS dashboard.

- Restrained chrome so the canvas stays the star. Tight monospace and grotesk type pairing, hairline rules, small caps legends, numeric readouts for every value.
- **Flat, graphic, not skeuomorphic.** No fake shadows, textures or 3D bevels. Hardware-inspired in layout and behavior (think Teenage Engineering), not in rendering.
- Controls feel precise in use: knobs and sliders that step and snap, segmented switches, crisp state changes. Subtle, optional UI sounds.
- Generous breathing room everywhere, especially in the simple view.
- **Studio color is independent of the dialect.** The chrome has its own fixed accent. Switching dialect changes only the canvas.
- Color modes: dark (graphite) and light (**cool instrument gray**, like lab equipment). The beige "Putty" mode is dropped.
- Decided: one system, two modes. **Dark** = vermilion on graphite (default), **light** = signal orange on cool instrument gray. Tokens in `design/tokens.css`.
- The studio opens on the **Mission** dialect by default.
- Motion in the chrome is quick and precise; nothing bouncy.
- Before slice 1 code: design system as tokens (color, type, spacing, radius, motion) plus static mockups of both views. Get approval, then build on it.

## Export

- **Prototype:** WebM (VP9, 1920×1080, 60 fps) recorded in real time from the surface canvas with MediaRecorder, and a 1920×1080 PNG of the current frame (with a persistence pre-roll so trails look like playback). Both go through the full surface pipeline.
- **Later:** frame-exact offline encoding via WebCodecs; MP4 (H.264); WebM with alpha for overlays; a PNG sequence (zip).
- Loops are seamless by construction: every element powers on in the build, holds, and flickers off in the last half second (Cathode blanks in stepped cuts).

## Technical direction (Claude to propose and confirm in plan mode)

- Local-first static web app, no accounts, no backend. Saves to browser storage; project export/import as a file.
- The prototype is plain ES modules with no build step. Its one dependency is three.js r160 (approved), vendored in `app/vendor/` under MIT. Modules render to a 1920×1080 Canvas 2D layer; then the WebGL2 surface pass (`app/src/post.js`, grown from look-dev) applies the dialect's surface. Moving to Vite + TypeScript remains an option once the prototype settles.
- 3D: three.js supplies geometry, transforms and cameras only. `vector.js` projects line scenes and strokes them into the 2D layer, batched by role and depth band, with sphere occlusion and near-plane clipping. There is no second WebGL context, so 3D goes through the dialect surface and the context cap holds.
- Layout grammar: `scene.js` applies a dialect's layout rules at render time (refit, character grid, hidden ornaments, print order). The editor maps pointer input through the same transform.
- Dialects are plain data files (JSON/TS) so new ones can be added without touching module code.
- Deterministic animation driven by a single clock (time → frame), so playback and export always match.
- Export via WebCodecs where supported, with fallbacks.
- Open-licensed fonts only. No copied film assets.

## Build slices (one at a time, commit after each)

The prototype in `app/` covers rough versions of slices 1 to 5 and part of 6: the template set is in, editing basics are done, and the 3D Space modules are in. The remaining work is to harden and polish each slice in order, rather than start from zero.

1. **Foundation**: simple-view console shell (monitor, play bar, deck), canvas at 16:9, dialect system, 3 modules (corner brackets, readout, waveform), 2 dialects (Mission default, Cathode), live dialect switch, post-processing pass. Prove the switch looks great before anything else.
2. **Beats**: clock, in/loop/out states, play bar with beat names, seamless loop.
3. **Editing**: Advanced view toggle; select, drag, resize, snap; module settings panel; in-dialect overrides; per-module beat lanes.
4. **Content and screens**: the recipe system (each recipe declares its fields), image drop, the v1 templates, live data sources.
5. **More modules**: fill out the v1 set; Siren, Tactical and Bunker come later, each from its own references.
6. **Export**: MP4, WebM alpha, PNG sequence.
7. **Polish**: fork dialect, audio-reactive data source, onboarding, performance.
8. **Demo mode**: a scripted demo that drives the real UI by itself for the portfolio case study. A visible synthetic cursor moves on smooth eased paths, with timed pauses, through the simple flow (pick a screen, drop a photo, type a name, play) and then a dialect switch. Scripts are plain data (steps with targets, timing and easing). A headless browser (Playwright) runs a script and records it automatically to video at fixed resolution and frame rate, so case-study clips can be re-shot after any design change.

## Definition of done for v1

- 2 dialects that differ in structure (Mission, Cathode), ~30 modules, 12 templates grouped by use, beats, simple and Advanced views with undo, all exports working in current Chrome
- A "Made with HUD Studio" page showing exports in use
- Switching dialect on any screen looks intentional and finished, never broken
- A first-time user makes and exports a clip in under 2 minutes
- Runs smoothly at 60fps at 1080p on a recent laptop

## Working rules for Claude

- Work one slice at a time. Plan first, then build, then verify in a browser with screenshots against the references in `/refs/<dialect>/`.
- Keep style out of module code. If a module needs a new style value, add it to the dialect schema.
- Ask before adding dependencies.
- Keep this spec updated if decisions change.
