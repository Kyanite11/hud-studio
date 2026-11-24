# Night log

## How HUD Studio works now (run 4)

**Each dialect is a device, not a skin.** Picking Mission or Cathode picks a piece of hardware. Your content moves with you; the layout and the hardware don't.

- **Mission** is a console: one to three glass TV screens set into a dark metal housing. You can also set them into the console interior with its key strips and ring keys. Each screen has its own glass color.
- **Cathode** is one green terminal tube split into ruled panes on a character grid. It has no console and no glass, just the tube and its phosphor.

Every template stores what it says (titles, numbers, photos, live data), not where things sit. It has a layout designed for each device. Switching dialect lays the same content out again on the other device. If you move something on one device, it stays where you put it when you come back.

**The words**, used the same way everywhere:
- **Workspace:** the gray area round everything.
- **Artboard:** the 1920×1080 frame you export.
- **Backdrop:** the part of the artboard outside the device. Nothing can be placed there.
- **Device:** the hardware (the Mission console, the Cathode terminal).
- **Screens** (Mission) and **panes** (Cathode): where elements live. Each element belongs to one, is clipped to it, and moves there when you drag it in.

## Summary, run 4

**Done.** Five phases, each checked in the browser, committed and pushed to `main`.
1. **Device model.** Devices and their layouts (`devices.js`), a designed layout per template per device (`layouts.js`), and one box per element per dialect (`project.js`). The renderer draws the hardware first, then each element clipped to its own screen. The layout picker shows only the active dialect's layouts. There is no Frame switch any more; Console on and off is Mission-only. The Frames gallery group is now Borders.
2. **Controls only where they apply.** Mission: glass and glow per screen, Housing or Console, Glow, Glass haze, Vignette. Cathode: the phosphor (five tubes) and the tube effects. An audit page changed every element control in both dialects (435 checks). Eight dead controls were removed or fixed; what's left in the audit are test artifacts. Gallery thumbnails follow the dialect and phosphor.
3. **Screens behave like screens.** Black glass, then a dot, a line, the raster opening, the phosphor warming, and only then the content. The Mission housing is visible and unlit first. Dropped elements settle inside their screen, and shrink when moved into a smaller one. Also fixed: paused edits left the old frame on screen in Mission.
4. **Precise placement.** A grid per screen (8 px in Mission, the 12 px cell in Cathode) with a size picker, and a floating toolbar under the artboard: undo, redo, grid (Ctrl+'), snap, size. Snapping to the grid, screen edges and centers, and other elements, with guides. Alt shows distances; X/Y and W/H show live. Align to Screen or Artboard. Layers grouped by screen, with select, reorder, hide and lock.
5. **UX fixes.** Advanced now has everything Simple has: templates, content fields and photo drop in the inspector, and Export in the top bar. Selecting Scan's photo shows its drop; double-clicking it opens the picker. Scan's overlays stay on the photo. Esc or a workspace click deselects. The empty hint sits beside the toolbar, and Simple's inspector is docked beside the artboard. Hover contrast was measured for every button in both modes; the one failure is fixed. Tooltips are one plain line, with the shortcut on a second line.

**Verified at the end**: 21 templates plus a blank 3-screen console, on both devices, at three moments each: no module errors. Steady frames at most 12 ms. The first frame after loading a template can take up to 165 ms, one-time (3D builds, the moon map).

**Rough**
- Some flowed layouts are plain. Cathode's Channel intro side pane is sparse, and a few Mission side screens stack a lot into a small screen. The flow is designed per template, but the boxes come from a simple row algorithm, so a hand pass per template would make each one sing.
- Screens can't be resized by dragging; layouts are fixed presets per device. A template can set its own screen geometry in code, but the editor can't yet.
- An element that exists on only one device is listed in Layers under "Not on this device", with Add. It isn't flagged anywhere else.
- Older saved projects (before this run) open as the Mission console template, because the save format changed.
- Share links carry the per-dialect layouts and devices. A link made before this run opens with the template's default layout.
- Not run: the cold-cache incognito check from the graphics standards.

**Recommended next**
1. Open a few templates and switch between Mission and Cathode. Say which device layouts feel wrong; they're quick to redesign in `layouts.js`.
2. Try building from blank: Advanced, New layout, then the gallery into a selected screen, with the grid on and Alt to measure.
3. Let screens be resized and split on the artboard (still within the device's rules).
4. A hand pass on Cathode's sparser panes.

## Summary, run 3

**Done.** Six phases, each checked in the browser with screenshots, committed and pushed to `main` (one commit per phase, then this one).
1. **Screens and the console.** Every glass pane is a screen; every element belongs to one screen and is clipped to it, so nothing draws on the housing. The surface pass gets per-screen glow, tube and noise amounts, and glow only comes from glass. Mission is now crisp (no grain, flicker, scanlines or mask; a soft glow and slight bloom only) and fades up instead of flickering. One 30 px corner radius on every Mission screen.
2. **Hardware and the Moon.** Four original craft (wheel station, shuttle, lunar lander, interplanetary ship) used across Mission console, Docking console, Be right back and Incoming message; Docking gained an outside view of the shuttle closing on a port along alignment gates. The Moon is NASA's LRO map, lit for the real phase (crisp in Mission, dithered in Cathode).
3. **One editing model.** Click anything in either view for a contextual inspector (floating in Simple); screens have their own (glass, surface amounts, frame). Right-click menu everywhere, double-click text to type in place, drop images on the canvas, hover to preview every visual choice. Advanced: blank layouts (1–3 screens, with or without console) and a gallery with live thumbnails. Three coach marks on first run, tooltips with shortcuts everywhere.
4. **Control polish.** Minimal sliders (default tick, double-click reset, editable value, Shift for fine). A soft accent for every active state and fill; full vermilion only on Export. Spacing audited onto the 4 px grid.
5. **Scan understands photos**, on the device: MediaPipe face landmarks, traced features, measurements and an ID-match sequence for faces; contour, dominant colors and size for anything else. The crop follows the subject. The mineral specimen stays the default.
6. **Four more live screens:** Deep Space Network (NASA DSN Now), Orrery (computed locally), Space weather (NOAA SWPC, aurora oval, Kp, solar wind), Satellite passes (CelesTrak, computed locally). All live in the browser, sample data offline, both dialects.

Also fixed: the ambient page had been failing to load since run 2's console commit (a duplicate `frame` name). It works again.

**Verified at the end**
- 22 templates (21 listed plus the blank layout) × 2 dialects × 2 frames: no module errors. Steady frames at most 10 ms (most under 5 ms); one-time costs (moon map, first 3D build) up to 35 ms.
- All four new feeds returned real data in the browser; face and object analysis ran on real and generated images.

**Rough**
- **Satellite passes** use a simplified propagator (Kepler plus J2 drift), not full SGP4. Fine to under a minute per pass over a day, but not for precise work. The list is chronological, so rocket bodies can come before the space station.
- **Face model** loads from a CDN on first use (about 14 MB of model code, never the photo). Offline, Scan falls back to the object analysis. Face measurements assume a 63 mm pupil distance.
- **Gallery thumbnails** of small text elements (Label) read as nearly empty at tile size.
- **Share links** don't carry the new per-screen root settings (main-screen glass and amounts) or a blank layout's frame box yet.
- **The floating inspector** in Simple covers the right edge of the monitor while open (by design, to avoid layout shift), which can hide a right-hand screen.
- **Light mode** pressed segments looked heavier than intended in one check; not investigated.
- Still not run: the cold-cache incognito check from the graphics standards.

**Recommended next**
1. Look at Mission's crisp surface and the 30 px radius on the console and a few templates; say if any glow should come back.
2. Try the new editing model on a template you know: click, right-click, double-click text, hover the glass swatches. Then build a 3-screen console from blank with the gallery.
3. Prefer the space station in Satellite passes (and offer a filter), and add a "use my location" button.
4. Carry root-screen settings and blank layouts in share links; host the app so ambient links work without the local server.
5. Swap the pass propagator for full SGP4 if precision matters (a small dependency, needs your OK).

## Summary, run 2

**Done.** Five phases. Each was checked in the browser with screenshots, committed and pushed to `main`, one commit per phase.
1. **Rough spots fixed.**
   - Cathode type scales with its boxes and always fits (wrap, shrink, then cut).
   - A multi-selection resizes as a group.
   - Undo and redo buttons in the top bar.
   - Transparent background toggle: WebM (and PNG) with alpha, with glow kept as light. Tested end to end by decoding the exported file: empty pixels are alpha 0.
2. **Ambient mode.**
   - The Ambient button takes the monitor fullscreen with no UI, looping, at a 30 fps cap.
   - Every screen has a shareable link (`ambient.html#…`) that carries the whole screen, for fullscreen tabs, Lively Wallpaper, Wallpaper Engine, Plash and OBS.
   - A "Wallpaper and OBS" help dialog explains the three uses.
3. **Five live templates**, all on free keyless feeds with offline samples, in both dialects:
   - Station tracker (wheretheiss.at)
   - Launch watch (Launch Library 2)
   - Sun and moon (computed locally)
   - Seismic monitor (USGS)
   - Mission clock
   New Live modules: ground-track map, earth globe, moon, sun path, world clocks, date clock.
4. **Console frame, redone from your notes.**
   - Frame: none or console.
   - The console is now its interior only: little-TV glass faces with no stroke, a thin pale outline round the screen bank, outlined key strips with lit keys, and ring keys placed as in ref 03 (top of the screens and just above their middle).
   - CRT effects only on the glass, never the metal.
   - Eleven glass colors from the 2001 consoles and HAL's screen wall; several templates now carry one colored screen.
   - Three rounds against `refs/mission/03` and `04`.
5. **Showcase**: the station tracker as a desktop wallpaper, and the Seismic monitor on an always-on second monitor beside a work screen.

Also: Live weather now defaults to Los Angeles, New York and Tokyo.

**Verified at the end**
- 17 templates × 2 dialects, with Frame: console forced on: no module errors, at most 5 ms CPU per frame.
- All five new live feeds returned real data in the browser.

**Rough**
- The coastline is hand-traced and coarse (no Baltic, Black Sea or Caspian).
- Bright glass colors (periwinkle, cyan) bloom a lot, and pale text on them has less contrast.
- With Frame: console on non-console templates, small labels get small.
- Ambient links point at the local studio until the app is hosted, and browsers need a click for true fullscreen.
- The second-monitor desk in the showcase is flat-on, so it reads as a mock-up.
- The cold-cache incognito check from the graphics standards still needs a manual run.

**Recommended next**
1. Look at the console interior and say what's still off. It now follows ref 03 closely (outline, strips, ring placement, glass faces), but it's your eye that matters here.
2. Host the app (any static host), so wallpaper and OBS links work without the local server. Then add a "Copy OBS link" preset with transparency on.
3. A HAL-wall template: a grid of eight square colored screens with big wide letters (COM, DMG, NUC style) and line drawings. The new glass colors make it nearly free.
4. Frame-exact WebCodecs export, and a demo-mode clip of the dialect switch for the case study.

## Summary, run 1

**Done.** All six phases are built, checked in the browser with screenshots, committed and pushed to `main`, one commit per phase.
1. **Templates by use.** The picker is grouped into For videos, For streams, For games and film, and Live, with a one-line "use it for" on each card. There are 12 templates. New ones: Scan (any photo), Incoming message, Lower third, Starting soon, Be right back, Stream ending, Docking console.
2. **Editing basics.** Undo and redo, smart snapping with visible guides, multi-select, Shift to keep proportions, arrow-key nudging, align and distribute.
3. **3D wireframes.** three.js geometry is drawn as vector strokes through the dialect surface, with depth fade and sphere occlusion. Six new Space modules (spacecraft, planet approach, terrain, docking, schematic, star field) are used across templates. The 2001 pod and the globe now run on the same 3D path.
4. **Mission polish.** Three rounds against `refs/mission`: a machined console bezel with ring keys, softer CRT glass, bloom on vectors, a less saturated teal, and more dark space and restraint.
5. **Structural dialects.** Cathode is now a terminal grammar:
   - one frame with a header and prompt
   - content refitted on a character grid, ornaments dropped
   - elements print in reading order
   - dotted rules, square scope, histogram and stepped-trace variants
   - Sixtyfour blocky type and a colder phosphor

   Mission keeps its console grammar. Siren, Tactical and Bunker are listed in SPEC as planned.
6. **Showcase.** `app/showcase.html`, linked from the studio, shows a Channel intro in a video player, Starting soon in a stream layout, the console built into a film-set wall and Live weather as a desktop wallpaper. All four are rendered live through one shared WebGL context.

**Verified at the end:**
- All 24 template/dialect combinations run at 60 fps (p95 at most 16.9 ms) with no module render errors.
- PNG export is still 1920×1080. WebM wasn't re-recorded tonight; that code path is unchanged.

**Rough:**
- Cathode refits boxes but not type, so dense layouts get tight. Tables now shrink to fit; long text can still crowd.
- There's no group resize, and no undo button (shortcuts only).
- Hidden-line removal only knows spheres.
- The Lower third sits on black until WebM with alpha exists.
- The showcase turns phosphor persistence off, because four scenes share one pipeline.
- The incognito cold-start check from the graphics standards still needs a manual run in desktop Chrome.

**Recommended next:**
1. Export with alpha (a transparent WebM) for the Lower third and overlays, and frame-exact WebCodecs export.
2. Per-template Cathode overrides for the three densest screens (Mission console, Weather, Scan), using the layout-rule hook that's already in place.
3. Run the cold-cache incognito check, then record a demo-mode clip of the dialect switch for the case study.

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

## Phase 4: Mission polish against the references

Three rounds, each checked in screenshots against `refs/mission/03` (pod console), `05` (HAL wall), `08` (hibernation panel) and `10` (modern CRT graph).

**Round 1, the physical console**
- New "Console bezel" frame tone: a machined housing, wider at the top like the 2001 console, with a lit top edge and a recessed black panel. Mission only; Cathode falls back to a ruled outline.
- New "Ring keys" module: the glowing ring buttons at the bezel sides.
- Indicator keys sit in thin framed strips and glow a softer blue.
- Softer CRT glass: a broader hot spot, the face shading off at the tube edges, a dark mask around each tube, larger corner radius.
- Surface:
  - more bloom (0.62 to 0.82) with a wider radius, a lower threshold so vector lines bloom, more halation
  - fewer visible scanlines (0.14 to 0.08) and a weaker mask, since 2001's screens were back-projected film rather than raster
  - a bit more grain and vignette

**Round 2, color and space**
- The glass is less saturated and deeper (glassHi #1c5f75), which is closer to the film's teal.
- The bezel is brighter so it reads as metal against black. The console sits lower with dark space above.
- The console title, a stencil plate ("FDC 7") and the clock moved onto the bezel as small dim type. The screens carry only their content, as in the reference.
- Docking console uses the same bezel.

**Round 3, restraint**
- Terrain in the trajectory screen fades faster with depth, so it reads like the reference's fine graph grid rather than a hero object.
- Stat callout lost a gauge, the key strip and a status line: one number, two gauges, one trace, one dial.

**Tooling**
- `tools/serve.py` replaces `python -m http.server` in the launch configs. It sends `Cache-Control: no-store`, because the browser was holding stale ES modules between checks. It's also threaded, which stops the connection resets.

**Rough**
- The ring keys are static. They could pulse on beats.
- The console text plate is an invented stencil. A real logo slot for the bezel would be good.

## Phase 5: Mission and Cathode differ in structure

**Changed**
- Dialects carry a **layout grammar** as data.
  - Mission is "console": glass screens in a bezel, composed as authored.
  - Cathode is "terminal": one terminal frame per screen.
    - A header line shows INTERFACE 2037, the screen title and a stepping T+ clock. A prompt line shows READY, a block cursor and status words.
    - Every element is refitted inside that frame on a 12 px character grid.
    - Ornaments (indicator keys, ring keys, registration marks, data streams, bezels) are dropped, which makes it sparse.
    - Elements print in reading order in 1/6 s steps. Late narrative beats keep their authored times.
- **Frames**: Mission has rounded glass in a machined bezel. Cathode has thick ruled boxes with dotted inner rules and inverse title blocks.
- **Module variants in Cathode**: square dot-row gauges, dotted-arc dials, a square search scope with a dot grid and a 16-step sweep, bar-histogram waveforms, stepped graph traces, dot leaders in tables, inverse label blocks on readouts, signed countdowns (T-/T+), flatter 3D wireframes.
- **Type**: Cathode's display face is now Sixtyfour (open-licensed, wide and blocky, close to the Nostromo lettering), with VT323 for data.
- **Palette and surface**: Cathode's phosphor is colder (#7dffc0), with less curvature (0.07 to 0.03) and lighter scanlines, which keeps it away from the Fallout look.
- The editor follows the layout grammar. Selection, hit testing, snapping guides and the drag box map through the same transform, and hidden ornaments can't be grabbed.
- Data tables shrink their type to fit their box, so larger data faces never overflow.
- SPEC: the dialect section describes both grammars. Siren, Tactical and Bunker are listed as planned, each to be built from its own references.

**Decisions**
- Cathode's structure comes from rules (refit, grid, drop ornaments, print order), not a second hand-made layout per template. Every template, including new ones, gets the terminal grammar automatically.
- Ornaments are hidden, not deleted. Switching back to Mission brings them back.

**Rough**
- Refitting scales boxes but not type, so dense Mission layouts get tighter in Cathode. The tables handle this; long text elements can still crowd.
- There are no per-template Cathode overrides yet, though the hook (layout rules in data) is there.

## Phase 6: Made with HUD Studio

**Changed**
- New page `app/showcase.html`, linked from the studio's top bar. It shows four exports in context, all rendered live by the studio engine:
  1. **Channel intro in a video**: a generic video player (no brand marks) with progress bar, time, channel row and a Subscribe button. Mission.
  2. **Starting soon on a stream**: a stream layout with an OFFLINE pill, title bar and a mock chat with original handles. The countdown runs on the real clock. Cathode.
  3. **A console on a set**: a drawn engineering bay. The Mission console is built into the wall, its light spills onto the wall and desk, with a mug, an out-of-focus chair back, film grain, a 2.39:1 letterbox and a slate line.
  4. **Live weather as a wallpaper**: a desktop with generic icons and a taskbar with a live clock, over real Open-Meteo data. Cathode.
- All four scenes share one 2D source canvas and one surface pipeline (one WebGL context). Only scenes in view are drawn (IntersectionObserver), and each restarts its loop when it scrolls into view.

**Decisions**
- Phosphor persistence is off on the showcase, because the trail buffer would bleed between the four scenes that share one pipeline. Everything else in the surface is on.
- Scenes render at 960×540 for the page, not 1920×1080.
- No real logos, platforms, people or brands. The player, stream chrome, desktop and set are original mock-ups.

**Rough**
- The set is drawn in Canvas 2D. It sells the idea but isn't a 3D scene.
- The page isn't tuned for light mode; it's a dark showcase by design.

---

# Run 2

## Phase 1: rough spots and transparent export

**Changed**
- Cathode type now scales with the layout grammar: the module context carries a text scale (`c.ts`), so when Cathode shrinks a box, its type shrinks with it.
  - Terminal text fits its box: it wraps (or shrinks to the widest line), then steps down until the lines fit the height, then cuts with an ellipsis.
  - Readouts and countdowns also fit their height now.
- Resizing several elements together: a multi-selection shows corner handles, and dragging one scales every selected element inside the group box (Shift keeps proportions, snapping still applies). One undo step.
- Undo and redo buttons in the top bar, greyed out when there's nothing to undo or redo.
- Transparent background toggle under the export buttons (on by default for Lower third). The monitor shows a checkerboard.
  - The scene skips its background fill.
  - The surface pipeline runs premultiplied with an alpha output: content alpha, plus glow as alpha, so bloom still shows over footage.
  - Black lift and grain are masked to the content, so empty areas stay fully clear.
  - WebM export records the alpha.
- Live weather defaults to Los Angeles, New York and Tokyo (sample data matches).

**Verified**
- End to end, exported the Lower third with alpha from the real Export button (a test hook catches the blob instead of downloading it). The file is 1920×1080 VP9 WebM, about 17 MB for 8 s.
- Decoded the file in a `<video>`: corner and empty pixels have alpha 0, and the name plate has alpha 178.
- Cathode Incoming message, Live weather and Stream ending: all text stays inside its boxes.
- Group resize, then undo: positions are restored exactly, and the button states update.

**Decisions**
- Glow counts as alpha. Over footage, bloom reads as light rather than a black box.
- Transparency is a per-project toggle rather than a per-template rule. Any template can export with alpha; only Lower third starts with it on.

**Rough**
- A transparent export keeps each glass pane's own dark face. That's intended (the screens stay solid), but a template with a big pane will look like a panel over the footage.

## Phase 2: Ambient mode, shareable links, wallpaper and OBS help

**Changed**
- **Ambient button** in the monitor bar. The monitor alone goes fullscreen with no interface and loops forever: looping screens replay with their outro, live screens hold on the wall clock. It runs at a 30 fps cap with the full dialect surface. The cursor hides after 3 s still, and Esc (or leaving fullscreen) returns to the studio as it was.
- **Shareable link for every screen**: `ambient.html#s1.…`.
  - The hash holds template, dialect, changed fields, the layout if edited, and the transparent flag, as deflate-raw plus base64url. Nothing is uploaded.
  - A default screen is about 80 characters; an edited one about 750.
  - Options:
    - `?fit=cover` fills ultrawide screens
    - `?fps=` sets the frame cap (5–60, default 30)
    - `?quiet` hides the fullscreen hint
  - Double-click or F toggles fullscreen.
  - Drawing stops while hidden, and post.js releases the WebGL context.
- **"Wallpaper and OBS" help dialog** with the link, Copy and Open. It explains three uses:
  - a fullscreen tab or screensaver
  - a desktop wallpaper (Lively Wallpaper, Wallpaper Engine, Plash, plus `fit=cover`)
  - an OBS browser source at 1920×1080, with the transparent toggle for keying
- New `src/live.js`: one place that keeps live data fresh for a template (sample data first, keyless feed after, refresh while visible). The ambient player uses it; Phase 3 adds sources.

**Verified**
- Changed a Starting soon screen (Cathode, a custom channel name, a moved element), copied its link and opened it. The ambient page showed exactly that screen with no UI, post pipeline ready.
- Studio Ambient: fullscreen monitor with no chrome, loop on, Esc restores the studio.

**Decisions**
- The link is the project itself (in the hash, which the browser never sends to a server) rather than a stored project ID. There's no backend, and links keep working offline.
- Dropped images stay out of links, so they stay pasteable. Image slots use their stand-ins.

**Rough**
- Links point at wherever the studio runs (localhost for now), so a wallpaper only works while the studio's server is up. Hosting the app fixes that.
- The browser only allows fullscreen after a click, so a shared link opens as a full window and needs a double-click or F for true fullscreen. Wallpaper apps and OBS don't need it.

## Phase 3: five more live templates

**Changed**
- Five new templates in the Live group, each with offline sample data and a status line saying which you're seeing.
  - **Station tracker**: live position from wheretheiss.at.
    - Equirectangular ground-track map with the night side shaded, the past orbit solid, the next 1.5 orbits dashed, and a footprint ring.
    - A wireframe earth that follows the station.
    - Altitude, velocity, lat/lon, daylight or eclipse, and orbit count.
    - Between fixes (every 2 min) a circular-orbit model moves it smoothly every frame.
  - **Launch watch**: the next launches from Launch Library 2 (free tier).
    - Next rocket, payload, site, orbit and status, with a days:hours:min:sec T-minus.
    - A manifest of the next four with live countdowns.
    - A globe that turns to the next launch site.
    - Responses are cached in localStorage for 25 min to stay under the 15 calls an hour limit.
  - **Sun and moon**, computed locally (SunCalc-style formulas in `astro.js`):
    - the moon at its real phase (hatched lit side, soft seas, terminator curve)
    - today's sun elevation curve with rise, set, twilight and the sun's current position
    - sun and moon tables, with next full and new moon
    - The place comes from a built-in list or Open-Meteo geocoding; times show in that place's time zone.
  - **Seismic monitor**: USGS M2.5+ past day on a globe and a world map. The newest event rings outward and events of M4.5+ are marked red. Shows largest magnitude, event count and the latest four.
  - **Mission clock**: days:hours:min:sec since any date, plus five analog world clocks (any city names).
- New modules (group Live): ground-track map, earth globe, moon phase, sun path, world clocks, date clock.
  - Each has a Cathode variant: dotted coastlines and night side, a dotted moon and clock faces, a stepped sun curve, square quake markers, and stepped second hands.
- `earth.js`: a coarse hand-traced world outline (about 900 points, roughly 2–3° accurate). No dataset dependency.
- `live.js` is now the one loader for all live data, used by the studio, the ambient player and thumbnails (other templates' thumbnails draw from their sample data).
  - Text reads any source: `{iss.alt}`, `{l0.tminus}`, `{q1.place}`, `{sky.sunrise}`, `{c2.time}`.
- Weather defaults: Los Angeles, New York and Tokyo.

**Verified**
- All five fetched live data in the browser: the station near 8°S 3°E at 418.7 km; next launch Soyuz 2.1b from Baikonur; 46 quakes, largest M5.3; sunrise 06:35 and sunset 16:46 in Los Angeles with a full moon; clocks in five zones.
- Every template (17) renders in both dialects with no module errors.
- Screenshots of the station tracker and Sun and moon in Cathode.

**Decisions**
- The station's track is a local orbit model re-anchored to each live fix, rather than polling the feed every second: smooth motion, about 30 requests an hour.
- Sample launches use fictional vehicles and payloads, so offline data can't be mistaken for a real schedule.
- The world outline is hand-traced to keep the app dependency-free. At HUD scale it reads as Earth, but it isn't cartography.

**Rough**
- The coastline is coarse: no Baltic, Black Sea or Caspian, and no small islands.
- Launch Library sometimes returns long pad names. The manifest truncates to fit, but very long payload names crowd the table.
- The mission clock's date field expects YYYY-MM-DD HH:MM in local time. An unreadable date shows "CHECK THE DATE".

## Phase 4: console frame, redone from your notes

Your notes after the last run changed the brief: don't build the whole physical console, build its interior. That's the screens, the white outlines round the screen bank and key strips, the lit keys, and the ring keys in the right place, as little TVs in a physical panel, with the CRT look only on the screens. I followed the notes over the original "trapezoid housing" wording.

**Changed**
- **Frame: None / Console**, a project setting under the export buttons. It's in share links, undo history and ambient. It defaults to Console for Mission console and Docking console, and None for everything else, including all overlay templates.
- **The console interior** (`src/console.js`), drawn by the scene behind the screens:
  - a dark brushed-metal panel (batched streaks, one cached image)
  - a thin pale outline round the screen bank
  - an embossed maker's plate above it, reading the screen's own title, where the 2001 console has its maker's logo
  - separate outlined key strips below, one per screen when they stand in a row, with small lit keys, one blinking slowly
  - two ring keys each side: chrome bezel, glowing blue torus hotter on the right, dark well, tiny engraved labels
- **Ring key placement**, measured from ref 03: the upper ring is level with the top of the screens (13% down) and the lower one just above their middle (47%), a hand's width outside the outline. Their size scales with the screens, about a quarter of a screen's width across.
- **The screens are little TVs.** The pane's dark outer stroke and inner shade ring are gone. Each face is the screen edge to edge: a soft hot spot above center falling to darker edges, a faint sheen at the top, and nothing round it.
- **Colored glass after the HAL wall:**
  - Panes take teal, dark, blue, lilac, rose, periwinkle, vermilion, jade, magenta, cyan or violet glass.
  - The console uses teal, dark and navy like ref 03; the docking console adds a violet planet screen.
  - Stat callout, Live weather, Sun and moon (vermilion sun screen), Seismic monitor, Launch watch and Mission clock (big lilac elapsed time) each get one colored screen.
- **CRT effects only on glass.** The scene reports where the screens are, and the post pass masks aberration, scanlines, phosphor mask, uneven phosphor, hum, flicker and black lift to them, so the metal, outlines and keys stay physical. Bloom stays everywhere so lit keys glow. Grain is lighter off-screen.
- **The template sets the fit.** The console and docking templates give a `frameBox`, so the screen bank fills the console. Any other template with Frame: console is fitted whole.
- **Calmer surface.** Bloom threshold up to 0.56 and halation down to 0.32, so bright faces don't wash out.

**Rounds against `refs/mission/03` and `04`**
1. First pass: the middle dark screen vanished into the panel, the left glass was too cyan, the rings were too small and the console sat too small in the frame.
2. Fit the bank to the frame with `frameBox`, a visible dark-screen face, rings sized to the screens, navy right screen.
3. Darker teal glass so bloom doesn't push it cyan, plus a bigger embossed plate. Then checked the frame on a non-console template (Live weather): the outline now wraps every element, so nothing lands on the metal.

**Verified**
- 17 templates × 2 dialects with Frame: console forced on: no module errors, and at most 5 ms CPU per frame.
- Cathode ignores the frame and keeps its terminal grammar.

**Rough**
- Bright faces (periwinkle, cyan) still bloom a lot, and pale text on them is lower contrast than on teal.
- The frame refits by scaling, so on non-console templates small labels get small.
- Mask edges are 480×270 resolution. Fine at 1080p, slightly soft at 4K.

## Phase 5: live screens on the showcase

**Changed**
- **The space station as a wallpaper**: Station tracker (Mission, live position) on a mock desktop, with a generic notes window open over it and a taskbar clock. A line explains setting it from the screen's link with `fit=cover`.
- **An always-on second monitor**: a desk at night, two monitors on stands. The left one shows generic work (an editor drawn as colored text blocks, no real app). The right one runs the Seismic monitor live from USGS, and its light falls on the wall and desk. Keyboard, mouse and mug as silhouettes, plus film grain.
- The showcase's live data now goes through `live.js` for every case (weather, station, quakes) instead of its own weather code.
- Six cases now, still one shared WebGL context, and only scenes on screen draw.
- The film-set case now shows the new console interior automatically, since the template defaults to Frame: console.

**Verified**
- Scrolled through the page in the browser. Both new cases render live: the station at 414.3 km, the latest quakes with M5.3 largest. The set case shows the new console.

**Rough**
- The second-monitor desk is flat-on, with no perspective on the monitors. It reads as a mock-up rather than a photo.

# Run 3

## Phase 1: screens and the console

- **Screen regions.** `scene.js` now has `screensOf()`. Every glass pane is a screen. Everything else belongs to the root screen: the whole frame, or with Frame: console, one glass screen round the layout (tone "deep"). Each element is assigned to the smallest screen that holds its center and is clipped to it, so nothing draws on the housing.
  - Decision: screens stay derived from panes rather than a separate `screens` list. Saved projects, share links and all 17 templates keep working, and a pane is already "a window of glass" in the editor.
  - In Frame: console, an element outside every screen goes to the nearest screen (only possible after manual edits). Templates are authored so this never happens; an audit found no element sticking out of its screen or overlapping a pane it doesn't belong to.
- **Housing vs. glass.** The post pass's mask now carries per-screen amounts in three channels: tube effects (scanlines, RGB mask, aberration, hum, uneven), noise (grain, flicker) and glow. The bloom and halation passes read the glow channel at the source, so glow only comes from glass. The housing is zero on all three.
- **Per screen settings.** Panes gained Glow, Scanlines and tube, and Grain and flicker (0 to 2, 1 = as the dialect), next to the glass color.
- **Crisp Mission.** Grain, flicker, hum, uneven, scanlines, mask, aberration and persistence are all 0. Bloom 0.5 at threshold 0.6, halation 0.2, vignette 0.3. Screens fade up in 0.3 s instead of flickering on, and fade out on the outro. Cathode is unchanged.
- **One corner radius.** `radiusPx: 30` in the Mission dialect, used by every screen, the root screen and outline panes through `cornerOf()` (shrinks with the console scale, never below 60%).
- Checked: 17 templates × 2 dialects × 2 frames, no errors, at most 9 ms per frame. Screenshots of Mission console, Stat callout (none and console), Cathode weather.

## Phase 2: hardware and the Moon

- **Four original craft**, added to the Spacecraft module (`CRAFT` table in `modules3d.js`: builder, scale, pose, callout anchors):
  - Wheel station: box-section ring on six twin-tube spokes with lift cars, a lit window band, hub with docking cone, solar mast and dish.
  - Shuttle: double-delta orbiter with a fin, cockpit glazing, bay doors, a docking adapter in the bay and three engines.
  - Lunar lander: octagonal descent stage on four braced legs with footpads, a faceted crew cabin with two windows, hatch, docking tunnel, dish and RCS quads.
  - Interplanetary ship: crew module with a spinning habitat ring, truss spine, eight clustered tanks, radiator wings, a shadow shield, reactor and three engines.
  - All are my own designs built from generic parts (trusses, tanks, bells), not copies of film or real vehicles.
- **Docking, outside view.** Docking alignment gained View: boresight or outside. Outside shows the shuttle closing on a station module's port along a corridor of square gates and a dashed centreline, with a dashed closing line to the port, range and drift, and ALIGNED when the drift dies. It shares its timing with the boresight view.
- **Where they're used.** Mission console tracks the lander (instead of the pill wireframe). Docking console has the outside view as its hero and the boresight view in the violet screen. Be right back turns the wheel station. Incoming message shows the ship beside the message (sender now "Survey ship Calder").
- **The real Moon.** `moonmap.js` projects NASA's public-domain LRO color map (CGI Moon Kit, SVS, 1024×512, 139 KB, `app/assets/moon-lroc-1k.jpg`) onto the near side, lit with a Lommel-Seeliger law for the actual phase, plus faint earthshine. Mission draws it crisp in cool grey; Cathode as 4×4 ordered-dither phosphor cells that print top to bottom. Cached per phase step and size (one-time cost about 20 ms). The drawn moon stays as the fallback until the map loads.
- Checked: crescent and full phases, both dialects; all templates × dialects × frames with no errors; steady frames at most 10 ms.

## Phase 3: one editing model

- **Click anything, in both views.** The canvas overlay is live in Simple too. Selecting shows a contextual inspector: in Simple it floats over the monitor's right side while something is selected (no layout shift); in Advanced it's the right column. With nothing selected, Advanced shows the dialect, surface and the main screen (frame, its console glass, glow, tube, noise).
  - Decision: kept the names Simple and Advanced (now with tooltips explaining them) rather than renaming the toggle.
- **Screens have their own inspector**: glass swatches (12 colors plus outline), per-screen Glow, Scanlines and tube, Grain and flicker, title, frame, and Duplicate, Reset, Delete.
- **Right-click menu** on every element, screen and the empty canvas: Edit, Color (or Glass) swatches, Duplicate, Bring forward, Send backward, Reset, Delete, with shortcuts shown. Arrow keys move through it, Esc closes. New shortcuts: `]` forward, `[` backward, Enter to edit text, `?` replays the tour.
- **Editing on the canvas.** Double-click (or Enter) edits text in place. Text made only of content fields (for example `{eq1}` and `{eq2}` on two lines) edits those fields, so the deck stays in sync. Images can be dropped straight onto an image element or the screen. Reset brings back the template's original element (instances remember `tplIndex`).
- **Advanced = build your own.** The library is now a gallery: every element with a live thumbnail rendered at its real size, grouped by type, re-rendered per dialect in idle time. Hovering a tile places a preview on the canvas; click adds it. New layout: 1, 2 or 3 screens, with or without the console (a hidden `blank` template plus a per-project frame box). Empty layouts show a hint on the canvas.
- **Hover to preview, everywhere visual**: color chips, glass swatches, frame (None/Console), dialect cards, gallery tiles, and every choice that used to be a dropdown (now segmented buttons or chips, for example the craft type and docking view).
- **First run**: three coach marks (pick a screen, click anything to edit, export or go Ambient), skippable, remembered, replay with `?`.
- **Tooltips** on every control (styled, shown after 450 ms, with the shortcut in a key cap when there is one). Controls without a title use their accessible name.
- Checked in the browser: coach marks, floating inspector, context menu, inline edit, gallery thumbnails, a blank 3-screen console with a hover preview clipped to its screen. Error sweep over all templates with selections: none.

## Phase 4: control polish

- **Sliders** (`slider()` in app.js, used by the surface, per-screen and every range field): no outline box, a 2 px track with a fill, a 1 px tick at the default, a round knob with a focus ring. Double-click resets to the default; Shift-drag moves at a tenth of the speed; the value is an editable number (Enter commits); arrow keys step (Shift for fine), Home and End jump.
- **Soft accent.** New token `--accent-soft`: the accent's hue at L 0.72 and about half the chroma in dark mode (L 0.58, 0.62× chroma in light). Selection, handles, the selection tag, pressed segments, chips, toggles, the current beat, lanes, focus rings, the marquee and every wash or line derived from the accent now use it. Full-strength vermilion is left only on Export.
- **Spacing audit.** Every padding, gap and margin in `studio.css` is now on the 4 px scale (`3→4, 5→4, 6→8, 10→12, 14→12, 18→16, 20→24, 22→24`). Fixed sizes (control heights, the 26 px compact row) were left as the design system defines them.
- Checked: dark and light, the screen inspector, slider value edit (1.5) and double-click reset (back to 1).

## Phase 5: Scan understands the photo

- **`vision.js`.** A dropped photo is analysed on the device; nothing is uploaded.
  - **Faces:** MediaPipe Face Landmarker (approved), loaded on first use from a pinned build (`@mediapipe/tasks-vision@0.10.14` on jsDelivr, CPU delegate) with Google's public float16 model. Decision: load it lazily from the CDN rather than vendoring about 14 MB of wasm and model into the repo; only the model code comes over the network, never the image.
  - **Anything else** (no face found, or the model can't load): a local analysis on a 192 px copy. The background is the border's median color; the subject box is the 2nd–98th percentile of pixels far from it; the contour is the last subject pixel along 64 rays from its center; dominant colors come from k-means (k = 5); plus pixel size and edge density.
  - Results are cached per image; a `hud-vision` event repaints when one lands (also while paused).
- **Face in Scan:** the crop follows the face (new `coverFit()` focus crop in `treated()`). 478 landmarks (every second one drawn) appear as the sweep passes, then the face oval, eyes, brows and lips are traced; three measurement lines land in turn (IPD as the 63 mm reference, face width and height in mm scaled from it); an ID-match panel flicks through candidate records with a rising percentage, then locks on one at 97.2 % with CONFIRMED.
- **Objects in Scan:** brackets lock to the detected subject, its edge contour draws with the sweep, five dominant colors appear as swatches with hex codes and shares, and the dimension labels show the subject's measured size in pixels. In Cathode the swatches show each color's brightness in phosphor, so the dialect stays monochrome.
- **The mineral specimen** stays the default and scripted (no analysis when no photo is dropped).
- Checked: MediaPipe's public sample portrait (face found, landmarks, measures and ID sequence), and a generated object image (contour, swatches, size) in Mission and Cathode.

## Phase 6: four more live screens

All keyless, all with sample data shown at once and kept when offline, all in both dialects. 22 templates now.
- **Deep Space Network** (`dsn`): NASA DSN Now (`eyes.nasa.gov/dsn/data/dsn.xml`, every 10 s; spacecraft names from its `config.xml`). Goldstone, Madrid and Canberra each get a column. Every dish shows a dish glyph tipped to its real elevation, az/el, the spacecraft, band and downlink rate, one-way light time, and packets running down the link (faster for higher rates). Idle dishes show their activity. Below: spacecraft in contact, dish count, the farthest spacecraft and its light time.
- **Orrery** (`orrery`): planet positions computed locally from JPL's approximate Keplerian elements (`space.js`), drawn top-down with a tilt on a log distance scale so the inner planets have room, with today's positions, distances from Earth, an Earth–Mars line, and a table of distance and light time for every planet.
- **Space weather** (`spacewx`): NOAA SWPC. Kp index (7 days, bars with the G1 line), solar wind speed and Bz (summary products), NOAA scales, and the OVATION aurora forecast (about 1 MB, fetched at most every 30 min) drawn as a north-polar oval, noon up, over coastlines.
  - The `solar-wind/plasma-1-day` and `mag-1-day` products block cross-origin requests, so the summary products are used instead.
- **Satellite passes** (`passes`): CelesTrak's "visual" group (about 156 bright satellites, cached 6 h), propagated locally and searched for visible passes in the next 24 h over the place field (default Los Angeles): above 10°, sunlit while the sky is dark (Sun below −6°). Sky plot with the next three tracks (bright where visible), a marker showing direction, and every tracked satellite above the horizon now; the next pass with a live countdown and a table of six.
  - Decision: a simplified propagator (Kepler plus the mean-motion derivative and J2 drift of node and perigee) instead of adding an SGP4 dependency. Good to tens of km over a day, which moves a pass by well under a minute. Logged as rough.
  - The list is chronological, so rocket bodies and old satellites can come before the space station.
- **Bug fixed from run 2:** `ambient.js` declared `frame` twice (a constant and the draw loop) since the console-frame commit, so `ambient.html` failed to load. Renamed to `frameMode`; checked an ambient link of the Space weather screen.
- Checked: 22 templates × 2 dialects × 2 frames (176 frames), no errors; steady frames under 2.5 ms for the new screens; live data from all four feeds in the browser.

# Run 4: the device model

## Phase 1: each dialect is its own device

What changed:
- **Devices** (`devices.js`). Mission is a console: one to three glass screens set into a metal housing, with or without the console interior. Its layouts are 1 screen, 2 screens, 2 stacked, 3 screens and 1 + 2, each with or without the console. Cathode is one terminal tube divided into ruled panes on its 12 px cell. Its layouts are full terminal, two panes, sidebar + main, and header + three columns. Screens and panes are hardware now, not elements.
- **Templates keep content, not positions.** Each template has a layout per device (`layouts.js`), written as which screen or pane each element goes in and how the elements stack. A flow in `devices.js` turns that into boxes. Every element keeps one box per dialect (`lay`). Switching dialect saves the boxes on the old device and loads them on the new one; text, numbers, images and settings are shared. An element added on one device goes into the same-numbered screen on the other.
- **The renderer draws the device first** (housing or console, then black glass, or the Cathode tube), then each element clipped to its own screen. Cathode no longer squeezes the Mission layout into a terminal frame.
- **Layouts belong to the device.** The layout picker (in the deck, the inspector and the gallery's New layout) shows only the active dialect's layouts. A hovered layout previews on the artboard. Console on and off is a Mission-only control. The Frame switch is gone. The gallery's Frames group is now Borders, and the old glass pane element is now a plain Panel (outline, lit field or dark inset).
- **Advanced has everything Simple has.** Export moved to the top bar for both views. In Advanced, the inspector (with nothing selected) shows the template's content (photo drop and fields), the dialect, the device and the surface. The left panel has Templates, Gallery and Layers tabs. Selecting Scan's photo element shows its photo drop.
- `sheet.html` is a dev contact sheet: every template on each device (`?d=cathode`). I used it to check all 21 layouts on both devices.

Decisions:
- Kept absolute artboard coordinates and derived ownership from the element's center (smallest screen holding it, else the nearest). Dragging an element into another screen moves it there, and it is clipped to that screen.
- Lower third uses a hidden "Overlay" layout on both devices: no hardware, the plate where it was designed.
- Saves use a new key (`hud-studio-project-v3`), so older saved projects open as the console template.

## Phase 2: controls only where they apply

What changed:
- **Each dialect declares its controls.** Mission: glass color and glow per screen, Housing or Console, and a crisp surface with three sliders (Glow, Glass haze, Vignette). Cathode: the phosphor (P1 green, P31 mint, P4 white, P7 blue-white, P3 amber) and the tube's ten effects. Panes have only a title. The per-screen "Scanlines and tube" and "Grain and flicker" sliders are gone: Mission has no scanlines or grain to scale, and Cathode is one tube.
- **The phosphor changes the whole tube**: palette, halation and black-lift tint, the gallery and the template thumbnails.
- **Audit of every element control in both dialects.** `audit.html` draws each element alone on each device, changes each control, and counts the pixels that change. That is 435 checks. Before the fixes, these did nothing:
  - Ring keys, Indicator keys and Panel ignore the ink color. The Color control is now hidden for them.
  - Date clock's Mode drew the same thing both ways (T+ after the date, T- before it, whichever was set). Removed.
  - Date clock's and Countdown's Size did nothing, because the digits already fill the box. Removed; resizing the element sizes the digits.
  - Image's Label and Moon's Label were never drawn. Removed.
  - Image's "slot" picker was plumbing, not a choice. Removed; an image element now shows a photo drop in its inspector instead.
  - Graph's Weather slot only matters for the hourly graph. It now shows only then, as "City".
  - In Cathode, Bright and Vector are the same ink, so the chips now mark whichever matches the element's ink.
- What's left in the audit is three test artifacts, not dead controls. Type-on only shows while text builds. Terminal's Rule under and Wrap need text with several long lines. Satellite sky's track count needs a whole number.
- Surface and device controls (WebGL) were checked with before and after screenshots. Mission's Glow, Glass haze and Vignette at 0 and at maximum; one screen's glow at 0 beside another at 1; Cathode in amber.
- Gallery thumbnails are drawn in the active dialect and phosphor, and they redraw when either changes. The gallery leaves out what the device doesn't have (Cathode has no ring keys, indicator keys, data stream or registration marks).

Decision: Cathode's design notes say "no amber", but a phosphor choice was asked for, and amber (P3) is the classic terminal phosphor, so it is offered. Green stays the default.

## Phase 3: screens behave like screens

What changed:
- **Power-on.** Every screen starts as black glass, dark with a faint reflection along the top. Then it powers on like a CRT: a dot stretches into a bright line (0.12 s), the line opens into the raster (0.16 s), and the phosphor warms from 30 % to full brightness (0.6 s). Content builds only once its screen is open. Mission's screens come on one after another, 0.16 s apart. Cathode's tube comes on once, then its panes print. On the outro the raster collapses back to a line and a dot.
- **In Mission the housing is there before power-on.** The metal, the outline and the keys are drawn unlit; the keys and ring keys light up with the screens.
- **Elements belong to their screen and are clipped to it** (Phase 1). A dragged element now lands wholly inside the screen its center was dropped in. An element moved into a screen too small for it shrinks to fit, its text size with it. Nothing is left on the housing or the backdrop.
- **Fixed a paused-redraw bug.** With Mission's zero persistence, a pending "pre-roll" never cleared, so the phosphor trail was held: while paused, an edit left the old frame on screen under the new one. The trail is now cleared on every paused redraw.

Checked: Mission console at 0.05, 0.24, 0.42 and 1.1 s (unlit housing, then a line, then a raster, one screen at a time); Cathode at 0.24 and 0.75 s; and a drag from screen 1 into the smaller screen 2.

## Phase 4: grid, snapping, measuring

What changed:
- **Layout grid per screen or pane**, starting from the screen's inner bounds (clear of Mission's rounded corners, inside Cathode's rule). Mission defaults to 8 px (choices 4, 8, 16, 32); Cathode uses its 12 px character cell (choices of 1, 2 or 4 cells). Every fourth line is stronger. It's drawn on one overlay canvas with two strokes in all, and never denser than 5 device px.
- **A floating toolbar centered under the artboard**, always visible: Undo, Redo, Grid (Ctrl+'), Snap, the grid size, and the selection's position in its screen. On and off are clear: a lit icon with an underline.
- **Snapping** to the grid (when it's shown), to screen edges, inner edges and centers, and to other elements' edges and centers. Thin guides show what is being snapped to: cyan for a screen, magenta for an element, each spanning the target and the moving box.
- **Measuring.** Hold Alt with something selected to see the distances to the nearest neighbour on each side, or to the screen edge where there is none. Alt-hover another element to measure to it. X and Y (moving) or W and H (resizing) show live under the selection. All positions read relative to the element's screen, in the inspector and the toolbar.
- **Align and distribute** work relative to the element's screen by default. An "Align to" control switches it to Screen n or Artboard, or Selection when several are selected.
- **Layers** (Advanced, left panel): grouped by screen or pane, top layer first. Click selects (Shift adds), drag reorders, the eye hides (not drawn or exported), the lock stops it being picked or moved on the artboard. Elements a device doesn't show are listed under "Not on this device", with an Add button.

Checked: grid and layers in Mission; Alt-measuring; snapping during a scripted drag (the right edge locked onto the readout's center and Y onto the grid; the guide appeared and the live label cleared on release).

## Phase 5: UX fixes

What changed:
- **Advanced has everything Simple has, and more.** Export is in the top bar in both views. Advanced's left panel has Templates, Gallery and Layers. With nothing selected, Advanced's inspector shows the template's content (photo drop and text fields), the dialect, the device and the surface. Selecting a photo element (Scan, Image) shows its photo drop in the inspector, and double-clicking it on the artboard opens the file picker. Checked by dropping a picture into Advanced's inspector: Scan analysed it, and the outline, colors and size stayed on the photo.
- **Scan's overlays stay on the photo**: clipped to the photo's own box, inside its screen.
- **Deselecting.** Esc, or a click on the empty workspace, or a click on the housing or backdrop. A click on empty glass selects that screen. That last one was broken: releasing the click ended a zero-size selection box that wiped it.
- **The empty-state hint sits in the workspace beside the toolbar**, never on the artwork, and hides once an element is added.
- **The Simple inspector is docked in a column beside the artboard.** It never covers the artwork, and nothing shifts when something is selected.
- **Hover, active and focus states, measured.** A script copies every `:hover` rule onto a test class, applies it to each button in turn and computes text contrast against the real background. It covered every text button and icon button, at rest and on hover, in light and dark, Simple and Advanced. Ambient and Wallpaper and OBS hover now keep light text on the dark artboard bar. In light mode the toolbar's pressed Grid and Snap measured 2.6:1; the always-dark toolbar now keeps its own light accent. Everything else measured 3:1 or better. (Measure after the 200 ms color transitions finish; the first pass read mid-transition values.)
- **Tooltips**: one short line saying what the control does, and the shortcut on a muted second line only where one exists. Sliders and fields take theirs from their label word (dotted underline), not from the slider. "Double-click resets" is said once, in the Shortcuts list.
