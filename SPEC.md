# HUD Studio (working title) — Spec

A browser studio for designing beautiful retrofuturist fictional interfaces (FUI): sci-fi screens, HUDs and readouts that people fill with their own content, then use for real. They export them as video and images for videos, games and films, or run them live with real data. Built for YouTubers, streamers, indie filmmakers, game devs and music-video makers who want this look without hiring a studio.

**Status (Nov 2026):** a working end-to-end prototype lives in `app/`. It is plain ES modules with three.js vendored, and runs with the `app` launch config on port 5179 (`tools/serve.py`, no-cache).
- **Templates:** 21, grouped by use, ten of them live (weather, the space station, launches, sun and moon, earthquakes, a mission clock, the Deep Space Network, an orrery, space weather, satellite passes), plus blank layouts to build from.
- **Devices:** each dialect is its own hardware. Mission is a console with one to three glass screens in a metal housing, with or without the console interior. Cathode is one terminal tube divided into ruled panes. Templates hold content and have a layout designed for each device; switching dialect re-lays the content onto the other device. Screens power on like CRTs, and every element is clipped to its screen or pane.
- **Editing:** one model in both views: click anything on the artboard to edit it in a contextual inspector, right-click for the same actions everywhere, double-click text to type in place, drop images on the artboard or into the inspector, hover any visual choice to preview it. Advanced has everything Simple has, plus templates, the gallery and layers in one panel, blank layouts and timing lanes. A per-screen grid, snapping with guides, Alt to measure, align to screen or artboard, undo and redo. First-run coach marks and tooltips.
- **3D:** a vector wireframe system with original hardware (wheel station, shuttle, lunar lander, interplanetary ship, capsule, probe).
- **Scan:** a dropped photo is analysed on the device: face landmarks, measurements and an ID-match sequence for faces; contour, dominant colors and size for anything else.
- **Export:** WebM and PNG, both optionally with a transparent background.
- **Ambient:** any screen fullscreen with no UI, looping, from the studio or a shareable link (`app/ambient.html`) for wallpapers and OBS.
- **Showcase:** `app/showcase.html` shows six screens in use (not linked from the app; a source for case-study mock-ups).
- **Phones:** under 760 px wide (or a phone on its side), the studio runs Simple view laid out as an app (`html.phone` in studio.css, set in app.js): the live screen pinned under a slim bar, then the three steps as tabs (Screen, Words, Look). The artboard is view-only; words are edited in the Words tab. Export offers a PNG, video where the browser records WebM, and the screen's link. Full screen returns on a tap. Advanced needs a desktop.

Night-run notes are in `NIGHT-LOG.md`. Look-dev for the original Scan screen is archived in `design/lookdev/`. Reference screenshots are in `refs/mission/`.

Portfolio project by Stefan Tilke (designer and AI creative technologist). Quality bar: it should feel like a finished, art-directed product, at the level of Phosphor FX Lab.

## Core idea

Three layers:

1. **Screen**: the canvas, at an output size (16:9, 9:16, 1:1, transparent overlay).
2. **Modules**: the pieces placed on the screen (brackets, readouts, waveforms, radar, terminal text...). Grouped by job, not by style.
3. **Dialect**: a complete visual language applied to the whole screen. Every module renders in the active dialect.

The key rule: **modules never hard-code style.** Every color, font, line weight, corner, texture and motion behavior comes from the active dialect. Switching dialect restyles the whole screen instantly. This switch is the signature moment of the product.

## Terms

These words mean one thing everywhere, in the interface and in the code:
- **Workspace:** the gray area round everything.
- **Artboard:** the output frame (1920×1080), exactly what gets exported.
- **Backdrop:** the part of the artboard outside the device. No content can sit there.
- **Device:** the dialect's hardware: the Mission console, the Cathode terminal tube.
- **Screens** (Mission) and **panes** (Cathode): where elements live. Every element belongs to exactly one and is clipped to it.

## Devices

A dialect is a device, not a skin. Content is what transfers between dialects: titles, numbers, images, live data, each element's text and settings. Layout and hardware do not.
- **Mission console** (`devices.js`): glass CRT screens set into a brushed-metal housing. Layouts: 1 screen, 2 screens, 2 stacked, 3 screens, 1 + 2, Wall of 4, Wall of 8 (8 is the most the frame holds). Housing (standard or tight margin) or the console interior (key strips, ring keys), off by default. Each screen has its own glass color, glow and title.
- **Cathode terminal**: one monochrome tube divided into panes on a 12 px character grid. Layouts: full terminal, two panes, sidebar + main, header + three columns. Backdrop: Fill (the tube's glass runs to the frame's edges; default) or Black. The tube has one phosphor (P1 green, P31 mint, P4 white, P7 blue-white, P3 amber) and one set of tube effects. Each pane has a title printed into its top rule.
- **Templates store content, never positions.** Each template has a layout per device (`layouts.js`): which screen each element goes in and how they stack. `devices.js` flows that into boxes. Every element keeps a box per dialect, so edits on one device survive a trip to the other. An element added on one device goes into the same-numbered screen on the other.
- **Sets and turns.** Each screen a template was designed with is a set of elements shown together. On a layout with fewer screens, sets take turns on the screens (Device > Switching: each screen holds for its own hold to 2× hold, out of step, with a CRT switch; a screen never switches to a display another screen is showing). A template may also have more sets than its own screens (live templates give their two small screens a related second display, so they change now and then); an empty set in a layout keeps that screen from switching. A set is judged against the screen it lands on: on a screen much smaller than the one it was designed for, the set splits into its pieces (each content row with its title lines), which then take turns; on a screen about as big as its own it never splits, so a template always opens as designed. On a layout with more screens, the spare screens get ambient displays. Content is never squeezed together; text lines keep their height. Elements placed by hand keep their place across layout changes. Text that would run past its screen's edge shrinks to fit. `app/check.html` checks every template × dialect × layout × mount for overlap, crushing, stretching, empty screens, text past an edge, errors, and drift (open the template, switch to every other layout and back, compare with the template as it opened); run it before every commit.
- **Power-on, build, hold live.** Every screen starts as black glass, then a dot opens into a line, the line into the raster, the phosphor warms up, and the content builds (Build: speed fast / normal / slow; order as designed / top to bottom / screen by screen / all at once; each element's Starts at). Then it holds live forever: nothing loops. Elements with a story keep one going (docking: approach, hold, back off, approach). Power-off happens only at the end of a Play once video.
- **Controls appear only where they apply.** Each dialect declares what it supports, and the inspector shows nothing else.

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

Two dialects ship in v1. Each is its own device (see Devices) with its own layouts, frame shapes, module variants, type and motion, so switching changes the whole thing, not only the color. The look lives in data (`shape`, `motion`, `surface` in `app/src/dialects.js`), the hardware in `devices.js`, and each template's layouts in `layouts.js`.

1. **Mission** (default): the flight-dynamics consoles of a 1960s deep-space program, after 2001: A Space Odyssey.
   - **Layout:** one hero visual per screen, small instrument clusters, lots of dark space, on the console's own layouts (see Devices).
   - **Frames:** each screen is a little TV with one corner radius, 30 px at 1080p (`radiusPx`), on every screen in every template. The rounded CRT face runs edge to edge with a soft hot spot above center falling to darker edges, and no stroke or mask ring. Faces come in the colors of the 2001 consoles and the screen wall around HAL: teal, dark, navy blue, lilac, rose, periwinkle, vermilion, jade, magenta, cyan, violet. Most screens are teal or dark; a template gets at most one or two colored faces.
   - **Console interior (Mount: Console):** a dark brushed-metal panel with:
     - a thin pale outline round the screen bank
     - an embossed maker's plate above it, showing the screen's title
     - separate outlined key strips below with small lit keys
     - two glowing ring keys each side, level with the top of the screens and just above their middle
     The keys are drawn unlit until the screens power on. Without the console, the screens sit in recesses in a plain dark metal housing. Glow applies to the glass only; the metal stays physical.
   - **Modules:** thin hairline rules and ticks; round radar with a soft sweep; smooth traces; arc gauges; 3D vector wireframes with depth fade and a soft phosphor glow; red X and + registration marks.
   - **Type:** Michroma (wide, extended) for the few big words, Share Tech Mono for data. Tiny dim labels.
   - **Motion:** screens and elements fade up cleanly (0.3 s) and fade out on the outro, smooth easing, slow rotation, staggered builds as authored.
   - **Surface:** crisp, like the film: no grain, noise, flicker, scanlines, RGB mask, aberration or persistence. Only a soft glass glow and a slight bloom on vector lines.
2. **Cathode**: the mainframe of a working deep-space tug, built cheap and run for decades. Cold industrial, after the Nostromo's screens in Alien.
   - **Layout:** one terminal tube for the whole artboard, with a header line (system name, screen title, stepping clock) and a prompt line, divided into ruled panes on a 12 px character grid (see Devices). Ornaments (indicator keys, ring keys, registration marks, data streams) aren't part of a terminal and aren't offered, so it is very sparse.
   - **Frames:** thick ruled boxes with dotted inner rules, inverse title blocks.
   - **Modules:** dotted rules and dot leaders; bar gauges as rows of square dots, dials as dotted arcs; a square search scope with a dot grid and a 16-step sweep; waveforms as bar histograms; graphs as stepped traces; wireframes flat and snapped to a 3 px raster; countdowns signed (T-/T+).
   - **Type:** Sixtyfour (wide, blocky) for display, VT323 for data. All caps.
   - **Motion:** elements print in reading order (top to bottom, left to right) in 1/6 s steps; everything moves in 1/12 s mechanical steps; typed text with a block cursor.
   - **Surface:** cold green phosphor, heavy bloom and persistence, slot mask, light curvature.
   - **Not Fallout:** no rounded friendly UI, no icons or mascots, no heavy fisheye. Cold, blocky, dotted and sparse. Green is the default phosphor; amber is offered as one choice of tube, not as the look.

### Planned dialects (later, each built from its own references)

- **Siren**: high-alert command. Black with red/orange, huge condensed type, hex patterns, stark warning blocks, fast aggressive motion.
- **Tactical**: vector wireframe holo targeting, cyan and red, tunnel perspectives and range ladders.
- **Bunker**: friendly retro phosphor diagrams and instructional schematics.

None of these is built yet. Each starts with its own reference set in `refs/<name>/`, then look-dev, then data in `dialects.js`.

## Modules (prototype: 38)

Grouped by job.
- 2D modules live in `app/src/modules.js`.
- 3D vector modules live in `app/src/modules3d.js`, drawn by `app/src/vector.js`.
- Live modules live in `app/src/modulesLive.js`.
- The console interior is drawn by `app/src/console.js`.

- **Frames**: frame (eleven glass colors, lit field, outline; the old machined bezel still renders for saved projects), indicator keys, ring keys
- **Text**: label (with type-on), terminal text (typed lines, optional rule, word wrap), name plate (lower third)
- **Readouts**: readout (big number that counts up, with label and unit), gauge (bar or ring)
- **Data**: data table (fits its box), graph (trajectory, surface mesh, hourly temperature), waveform (pulse, carrier, noise), data stream, weather card
- **Navigation**: radar sweep, map grid (procedural contours, slow zoom, optional map image)
- **Scanners**:
  - target lock
  - scanner: any photo gets a dialect treatment, a sweep, focus brackets, dimension lines and a verdict. A dropped photo is analysed on the device (`vision.js`): a face gets 478 landmarks, traced features, measurements and an ID-match sequence; anything else gets its subject box, edge contour, five dominant colors and size. The crop follows the subject.
  - wireframe object: survey pod, ring station, globe with live markers, lattice
  - registration marks
  - image (teal duotone or dithered raster)
- **Timing**: countdown (down or up; live wall clock on live screens)
- **Space** (3D vector):
  - spacecraft (wheel station, shuttle, lunar lander, interplanetary ship, capsule or deep-space probe, with callouts)
  - planet and orbits (hidden-line sphere, parking orbit, transfer ellipse, approach arc)
  - terrain mesh (flying height field with a landing site)
  - docking alignment, two views: from the ship (station face, standoff target, corridor gates, boresight) or outside (a shuttle closing on a port along alignment gates), both with range, drift and ALIGNED
  - schematic object (engine or reactor core, with lettered callouts)
  - star field and trajectory (magnitude classes, Hohmann transfer that draws on)
- **Live**:
  - ground-track map (equirectangular, night side, the station's past and next orbits with footprint, quakes, launch sites)
  - earth globe (coastlines, hidden-line, follows its subject)
  - moon (NASA's LRO color map projected and lit for the real phase; crisp in Mission, dithered in Cathode)
  - sun path (today's elevation curve, rise, set, twilight, now)
  - world clocks (analog faces in any time zone)
  - date clock (days:hours:min:sec since or until a date)
- **Space live**:
  - Deep Space Network (three complexes, each dish tipped to its elevation, spacecraft, band, rate, light time, packets on live links)
  - orrery (today's planet positions on a log distance scale, distances from Earth)
  - aurora oval (north-polar, noon up, NOAA's forecast over coastlines)
  - Kp index (7 days of bars with the storm line)
  - satellite sky (polar az/el plot, next pass tracks, satellites above the horizon now)

Each module has a variant per dialect where the structure differs (see Dialects). Text always fits its box (wrap, shrink, then cut with an ellipsis). Screens and panes are hardware, not elements; the Borders group has a plain Panel (outline, lit field or dark inset). Still to come: bar spectrum.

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
| Live | **Live weather** | three places (default Los Angeles, New York, Tokyo), event name, minutes until it | real conditions from Open-Meteo (no key; sample data offline): temperature, 24 h curve, globe with markers, three place cards, a live countdown |
| Live | **Station tracker** | title | the space station's live position on a ground-track map with the night side, past and next orbits and footprint, a globe that follows it, altitude, velocity, lat/lon, daylight |
| Live | **Launch watch** | title | the next launch (rocket, payload, site, orbit, status) with a days-to-seconds T-minus, a manifest of the next four with live countdowns, a globe turned to the launch site |
| Live | **Sun and moon** | place | tonight's moon at its real phase, today's sun elevation curve, sunrise, sunset, day length, twilight, next full and new moon, in the place's own time zone |
| Live | **Seismic monitor** | title | past-day earthquakes M2.5+ on a globe and a world map, the largest, the count, the latest four |
| Live | **Mission clock** | title, a date, world clock cities | days, hours, minutes and seconds since the date, plus analog world clocks |
| Live | **Deep Space Network** | title | which dishes at Goldstone, Madrid and Canberra are talking to which spacecraft, with rates and light times; spacecraft in contact; the farthest one |
| Live | **Orrery** | title | the planets at today's positions, Mars's distance and light time, a table of distances from Earth |
| Live | **Space weather** | title | the aurora oval, 7 days of Kp, Kp now, solar wind speed and Bz, NOAA scales, how far south aurora may reach |
| Live | **Satellite passes** | title, your place | visible passes of bright satellites in the next 24 h on a sky plot, the next one with a countdown, a table of six |

Every template has a layout designed for each device. Stream screens and live screens run on the wall clock and hold rather than loop. Mission console and Docking console are set into the console; Lower third is an overlay with no hardware.

## Live data

Live screens run on the wall clock and real data rather than a fixed loop. `app/src/live.js` is the one loader (studio, ambient, thumbnails, showcase). Every source shows labeled sample data at once and keeps it when offline. All feeds are free and keyless:
- **Weather:** Open-Meteo geocoding and forecast, every 10 min.
- **Space station:** wheretheiss.at, a fix every 2 min. A circular-orbit model moves it every frame in between.
- **Launches:** Launch Library 2 free tier, cached 25 min across tabs for its 15-calls-an-hour limit. The sample manifest is fictional.
- **Earthquakes:** USGS GeoJSON, M2.5+ past day, every 5 min.
- **Sun, moon and clocks:** computed locally (`astro.js`), places from a built-in list or Open-Meteo geocoding, times in the place's own zone.
- **Deep Space Network:** NASA DSN Now XML, every 10 s; spacecraft names from its config file.
- **Planets:** computed locally from JPL's approximate Keplerian elements (`space.js`).
- **Space weather:** NOAA SWPC JSON: Kp index, solar wind speed and magnetic field summaries, NOAA scales, every 5 min; the OVATION aurora forecast (about 1 MB) at most every 30 min.
- **Satellite passes:** CelesTrak's visual group (cached 6 h), propagated locally (Kepler plus J2 drift; good to well under a minute per pass over a day) and searched for passes above 10° while sunlit in a dark sky.

Text reads any source with placeholders: `{iss.alt}`, `{l0.tminus}`, `{q1.place}`, `{sky.sunrise}`, `{c2.time}`, `{w0.temp}`. Later sources: CSV, audio level, webhooks.

## Ambient, wallpapers and stream sources

- **Ambient button** (artboard bar): the artboard alone, fullscreen, no UI, holding live forever, full surface, cursor hidden after 3 s, capped at 30 fps. Esc returns.
- **Shareable link:** `ambient.html#s1.<deflated base64url>` holds the template, dialect, changed fields, edited layout, frame and transparency. Nothing is uploaded; images stay out. Options: `?fit=cover`, `?fps=`, `?quiet`. Double-click or F for fullscreen. Drawing stops while hidden.
- **Help dialog** ("Wallpaper and OBS"): copy and open the link, plus three uses: a fullscreen tab or screensaver; a desktop wallpaper in Lively Wallpaper, Wallpaper Engine or Plash; an OBS browser source at 1920×1080, transparent if the toggle is on.
- Until the app is hosted, links point at the local studio.
- **Screensaver** (top bar): Windows downloads a .scr made for the current screen (a prebuilt program from `app/assets` with the screen's link appended); it opens the link full screen in Edge with a throwaway profile and closes on input. Mac uses the free WebViewScreenSaver with the link. See `screensaver/README.md`.

## Beats

Templates that tell a story (video clips, the docking and tracking consoles) have named beats, shown as a strip in the play bar; clicking one jumps there. Everything else just builds and holds, and the play bar is play/pause, elapsed time and Replay. There is no timeline to edit: the Build control and each element's Starts at cover timing.

## Interface

Two views of the same project. The default is simple and result-first; the full editor is one toggle away. Goal: a first exported clip in under 2 minutes.

### One editing model, two depths

Both views share one artboard model, and Advanced has everything Simple has:
- **Click anything** on the artboard to select it. A contextual inspector shows only that thing's controls. For an element: its content (the template fields it shows, and a photo drop if it shows a picture), its own settings, its ink, position relative to its screen, and align. For a Mission screen: glass, glow and title. For a Cathode pane: its title. With nothing selected: the device and the surface, plus (in Advanced) the template's content and the dialect. Clicking the housing, the backdrop or the workspace, or pressing Esc, deselects.
- **Right-click** any element, screen or the empty artboard for the same actions everywhere: edit, color or glass, duplicate, bring forward, send backward, reset, delete.
- **On the artboard:** double-click (or Enter) to type text in place; text made only of content fields edits those fields. Double-click a photo element to choose its picture. Drop an image on an image element.
- **Hover to preview** every visual choice (color, glass, phosphor, layout, console, dialect, gallery elements); a click commits it.
- **Tooltips:** one short line saying what the control does, and the shortcut on a muted second line where one exists. Sliders and fields are explained by their label word.
- **First run:** a welcome screen (`src/welcome.js`): six of the studio's screens powering on, one paragraph on what it is, a link to stefantilke.com, then Start creating or Take the tour. It shows once; the logo reopens it, and `?welcome` forces it. A link with `?template=` skips it. `src/boot.js` opens it before the studio loads, so it's there with the first paint.
- **Startup:** the interface paints first, then WebGL starts, then the first frame, then thumbnails one by one in idle moments. Nothing on the page waits for Google Fonts. No startup step should block for more than about 100 ms. A new module needs a `modulepreload` line in `index.html`.
- **Tour:** three coach marks (pick a screen, click anything to edit, export or go Ambient), skippable. It never starts by itself: only from the welcome screen, Help or `?`. Phones have no tour.

### Placement

- **Grid** per screen or pane, from its inner bounds: 8 px by default in Mission (4, 8, 16, 32), the 12 px character cell in Cathode (1, 2 or 4 cells). Ctrl/Cmd + ' shows it.
- **A floating toolbar** under the artboard, always visible: undo, redo, grid, snap, grid size, and the selection's position in its screen.
- **Snapping** to the grid, to screen edges and centers, and to other elements' edges and centers, with thin guides that show what is being snapped to.
- **Measuring:** hold Alt with an element selected to see the distances to its neighbours and the screen edges. X and Y, or W and H, show live while dragging.
- **Align and distribute** relative to the element's screen by default, with "Align to: Screen n / Artboard" (and Selection for several).
- **Layers** (Advanced): grouped by screen or pane, to select, reorder, hide and lock elements.
- An element dropped into another screen moves there and is clipped to it; one dropped into a smaller screen shrinks to fit.

### Simple view (default): templates

- **Artboard** on top, in the workspace: large, at output size, playing live and editable. The inspector is docked beside it and never covers it.
- **Play bar** under the artboard: play, timecode, beat names as a strip, loop.
- **Control deck** below, three numbered sections read left to right:
  1. **Pick a screen**: the template list with small previews.
  2. **Your content**: a photo drop (where the template uses one) plus that template's own text and data fields.
  3. **Dialect and device**: the dialect cards (hover previews), the active device's layouts (and Housing or Console in Mission, the phosphor in Cathode), and Transparent background.
- Export (video and PNG) is in the top bar in both views.

### Advanced view: build your own

- Left: three tabs. **Templates**; the **Gallery** of every element the device has, drawn live in the active dialect, with New layout (the device's own layouts, empty) at the top; and **Layers**. Hovering a gallery tile previews it in the selected screen; clicking adds it there.
- Center: the artboard in the workspace, with the toolbar under it.
- Right: the contextual inspector. With nothing selected: the template's content (photo and fields), the dialect, the device, the surface and the shortcuts.
- Bottom: the play bar plus per-element timing lanes.

Every change shows live in both views. Hovering a dialect previews the content re-laid on its device.

### The app's own design system

The studio itself must be as art-directed as its output. Direction: **a precision instrument console**. Think high-end audio hardware or lab equipment, not a generic SaaS dashboard.

- Restrained chrome so the canvas stays the star. Tight monospace and grotesk type pairing, hairline rules, small caps legends, numeric readouts for every value.
- **Flat, graphic, not skeuomorphic.** No fake shadows, textures or 3D bevels. Hardware-inspired in layout and behavior (think Teenage Engineering), not in rendering.
- Controls feel precise in use: knobs and sliders that step and snap, segmented switches, crisp state changes. Subtle, optional UI sounds.
- Generous breathing room everywhere, especially in the simple view.
- **Studio color is independent of the dialect.** The chrome has its own fixed accent. Switching dialect changes only the canvas.
- Color modes: dark (graphite) and light (**cool instrument gray**, like lab equipment). The beige "Putty" mode is dropped.
- Decided: one system, two modes. **Light** = signal orange on cool instrument gray (default since 2026-11-26), **dark** = vermilion on graphite. The toggle in the top bar switches and is remembered. Secondary text and accent text read at 4.5:1 or better in both. Tokens in `design/tokens.css`.
- The studio opens on the **Mission** dialect by default.
- Motion in the chrome is quick and precise; nothing bouncy.
- Before slice 1 code: design system as tokens (color, type, spacing, radius, motion) plus static mockups of both views. Get approval, then build on it.

## Export

- **Prototype:** WebM (VP9, 1920×1080, 60 fps) recorded in real time from the surface canvas with MediaRecorder, and a 1920×1080 PNG of the current frame (with a persistence pre-roll so trails look like playback). Both go through the full surface pipeline.
- **Transparent background** (toggle, on by default for Lower third): WebM and PNG with alpha. The surface pass runs premultiplied. Alpha comes from the content plus its glow, so bloom reads as light over footage. Black lift and grain stay off empty areas.
- **Later:** frame-exact offline encoding via WebCodecs; MP4 (H.264); a PNG sequence (zip).
- **Video** (Build section): Play once (power on, build, hold, power off over the template's length: intros, outros, lower thirds) or Held, 30 s (no power-off).

## Technical direction (Claude to propose and confirm in plan mode)

- Local-first static web app, no accounts, no backend. Saves to browser storage; project export/import as a file.
- The prototype is plain ES modules with no build step. Its one dependency is three.js r160 (approved), vendored in `app/vendor/` under MIT. Modules render to a 1920×1080 Canvas 2D layer; then the WebGL2 surface pass (`app/src/post.js`, grown from look-dev) applies the dialect's surface. Moving to Vite + TypeScript remains an option once the prototype settles.
- 3D: three.js supplies geometry, transforms and cameras only. `vector.js` projects line scenes and strokes them into the 2D layer, batched by role and depth band, with sphere occlusion and near-plane clipping. There is no second WebGL context, so 3D goes through the dialect surface and the context cap holds.
- Devices: `devices.js` defines each dialect's hardware and layouts (screen and pane rects in artboard px), the phosphors, and the flow that turns a template's per-device layout (`layouts.js`) into boxes. `project.js` keeps one box per dialect on each element (`lay`), mirrors the active one into x, y, w, h for the editor, and re-lays elements when the layout or the console changes.
- Rendering: `scene.js` draws the device (housing or console with black glass; or the Cathode tube and its ruled panes), powers each screen on, then draws every element inside the screen or pane that holds its center (else the nearest), clipped to it and to the opening raster. Cathode still prints in reading order.
- Screen mask: the scene reports what is glass (Mission's screens, each with its glow; or Cathode's whole tube). The surface pass reads it from a 480×270 mask (red: tube effects, green: grain and flicker, blue: glow; re-uploaded only when it changes). Glow is masked at the bloom source, so it only comes from glass. The housing is zero on all three.
- Dev checks: `app/sheet.html` renders every template on each device; `app/audit.html` changes every element control in both dialects and counts the pixels that change.
- On-device vision: MediaPipe Face Landmarker (approved), loaded lazily from a pinned CDN build only when a photo is dropped into Scan; the image never leaves the page.
- Dialects are plain data files (JSON/TS) so new ones can be added without touching module code.
- Deterministic animation driven by a single clock (time → frame), so playback and export always match.
- Export via WebCodecs where supported, with fallbacks.
- Open-licensed fonts only. No copied film assets.

## Build slices (one at a time, commit after each)

The prototype in `app/` covers rough versions of slices 1 to 5 and part of 6. The template set is in (including six live screens), along with editing basics, the 3D Space modules, WebM with alpha and ambient links. The remaining work is to harden and polish each slice in order, rather than start from zero.

1. **Foundation**: simple-view console shell (monitor, play bar, deck), canvas at 16:9, dialect system, 3 modules (corner brackets, readout, waveform), 2 dialects (Mission default, Cathode), live dialect switch, post-processing pass. Prove the switch looks great before anything else.
2. **Beats**: clock, in/loop/out states, play bar with beat names, seamless loop.
3. **Editing**: Advanced view toggle; select, drag, resize, snap; module settings panel; in-dialect overrides; per-module beat lanes.
4. **Content and screens**: the recipe system (each recipe declares its fields), image drop, the v1 templates, live data sources.
5. **More modules**: fill out the v1 set; Siren, Tactical and Bunker come later, each from its own references.
6. **Export**: MP4, PNG sequence, frame-exact WebCodecs (WebM alpha is in).
7. **Polish**: fork dialect, audio-reactive data source, onboarding, performance.
8. **Demo mode**: a scripted demo that drives the real UI by itself for the portfolio case study. A visible synthetic cursor moves on smooth eased paths, with timed pauses, through the simple flow (pick a screen, drop a photo, type a name, play) and then a dialect switch. Scripts are plain data (steps with targets, timing and easing). A headless browser (Playwright) runs a script and records it automatically to video at fixed resolution and frame rate, so case-study clips can be re-shot after any design change.

## Definition of done for v1

- 2 dialects that differ in structure (Mission, Cathode), ~38 modules, 21 templates grouped by use (ten live) plus blank layouts, beats, simple and Advanced views with undo, all exports working in current Chrome, including alpha
- Any screen usable as an ambient display, wallpaper or OBS source from a link
- A "Made with HUD Studio" page showing exports in use
- Switching dialect on any screen looks intentional and finished, never broken
- A first-time user makes and exports a clip in under 2 minutes
- Runs smoothly at 60fps at 1080p on a recent laptop

## Working rules for Claude

- Work one slice at a time. Plan first, then build, then verify in a browser with screenshots against the references in `/refs/<dialect>/`.
- Keep style out of module code. If a module needs a new style value, add it to the dialect schema.
- Ask before adding dependencies.
- Keep this spec updated if decisions change.
