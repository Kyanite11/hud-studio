# HUD Studio: design system

The studio is a precision instrument with an artboard in it. The artboard is the only thing that glows. The chrome is quiet, flat and exact, and has its own fixed accent that never changes with the dialect.

## Terms

Used the same way in the interface, the docs and the code:
- **Workspace:** the gray area round everything.
- **Artboard:** the output frame (1920×1080), exactly what gets exported.
- **Backdrop:** the part of the artboard outside the device. No content goes there.
- **Device:** the dialect's hardware: the Mission console (glass screens in a metal housing, optionally in the console interior) or the Cathode terminal (one tube, ruled panes).
- **Screens** (Mission) and **panes** (Cathode): where elements live. Each element belongs to one and is clipped to it.

A dialect is a device, not a skin. Content moves between dialects; layout and hardware belong to the device.

- Tokens: [tokens.css](tokens.css) (source of truth)
- Mockup: [studio-mockup.html](studio-mockup.html), served with the `design` launch config (`python -m http.server 5178 --directory design`).
  - `?mode=light|dark`: color mode (light is the default)
  - `?view=simple|advanced`: the two views
  - `?dialect=mission|cathode|siren`: canvas dialect (Mission is the default)
  - `?clean=1`: hide the black review strip, which is part of the mockup only, not the product

## What changed from revision 1

| Revision 1 | Revision 2 |
|---|---|
| Three-panel editor as the default | Simple console by default: a monitor, a play bar and a three-step deck. The full editor is behind **Advanced**. |
| The accent re-tinted with the dialect | The accent is fixed per studio theme. A dialect only changes the canvas. |
| Beige Putty light mode | A cool instrument gray light mode |
| Opens on Cathode | Opens on Mission |
| Four screens named by look (Scan, Transmission…) | Seven recipes named by use, each asking only for its own fields |
| Dense, 12px controls everywhere | 40px controls and 15px inputs in the simple view; the compact sizes are kept for Advanced only |

## Layout

**Simple view (default)**

```
┌ top bar ─ brand · project ··························· [Simple|Advanced] ┐
│                                                                          │
│                     ARTBOARD (16:9, live) + docked inspector             │
│                                                                          │
├ play bar ─ [❚❚] 00:03.60 / 08.00   Boot  Search  Lock on  Match  Hold  ⟲ ┤
├ 1 Pick a screen ──────┬ 2 Your content ───────┬ 3 Dialect and device ───┤
│ ▣ Scan a subject      │ ┌──────┐ Name         │ [Mission][Cathode][Siren]│
│ ▣ Location lock  ...  │ │photo │ Detail Match │ [16:9|9:16|1:1|Overlay]  │
│ (7 recipes, 2 cols)   │ └──────┘              │ [  Export MP4       ▾ ]  │
└───────────────────────┴───────────────────────┴──────────────────────────┘
```

The workspace stays dark in every theme, so the output always reads true. In the light themes the console looks like lab equipment with a screen set into it. Recipe thumbnails are drawn in the active dialect's colors, so step 1 previews step 3.

Export (video, then PNG) sits at the right of the top bar in both views; it is the only full-accent control. Step 3 of the deck is **Dialect and device**: the dialect cards, then the active device's layout tiles (each a tiny diagram of its screens or panes), Housing or Console (Mission) or the phosphor chips (Cathode), then Transparent background.

In Simple, the artboard is editable too. The inspector is docked in its own column beside the artboard (`--insp-w`), so it never covers the artwork and nothing shifts when something is selected.

**The workspace**: the artboard centered, with a floating toolbar centered below it (always dark, 40 px, 4 px radius): Undo, Redo | Grid, Snap | grid size | the selection's position in its screen. Toggles show on with a lit icon and a 2 px underline in the toolbar's own light accent. The empty-state hint sits beside the toolbar, never on the artwork.

**On the artboard**: the selection is a 1 px soft-accent outline with corner handles and a name tag above; a selected screen or pane gets a dashed outline 2 px outside it. While dragging, X and Y (or W and H) show in a small tag under the selection. Snap guides are 1 px: cyan for a screen edge or center, magenta for another element. Alt-measuring draws 1 px red lines with the distance in a red pill. The grid is 1 px white at 10 % with every fourth line at 22 %, never denser than 5 device px.

**Advanced view**: a left panel with three tabs (Templates, Gallery, Layers). The gallery has New layout at the top (the device's own layouts), then live thumbnails in a two-column grid, drawn in the active dialect and phosphor. Layers are grouped by screen, with eye and lock buttons that show on hover or when on. The workspace is in the center, the contextual inspector on the right, and per-element timing lanes at the bottom. The lanes line up with the play bar's beat strip.

## Color modes (decided)

One system, two modes. Direction B is dropped.

| Mode | Surface | Accent | Accent ink |
|---|---|---|---|
| **Dark** | graphite `#1a1b1f` panel, `#141518` seams | vermilion `#ff4527` | `#120a08` |
| **Light** (default) | cool instrument gray `#e1e4e7` panel, `#c8ccd1` seams | signal orange `#ff5b1a` | `#16171a` |

The accent is used only where something is active or primary: Export, the selected template and dialect, the current beat and its progress, the active segment underline, LEDs, selection and focus. Errors use amber, so they never read as the accent.

**Two strengths.** Full-strength `--accent` is reserved for the one primary action: Export, or Start creating while the welcome screen is open. Everything active, selected or focused, and every large fill or wash, uses `--accent-soft`: the same hue, lighter and at about half the chroma, so a selection or a pressed segment never shouts.

```css
[data-mode="dark"]  { --accent-soft: oklch(from var(--accent) 0.72 calc(c * 0.52) h); }
[data-mode="light"] { --accent-soft: oklch(from var(--accent) 0.58 calc(c * 0.62) h); }
--accent-text: oklch(from var(--accent-soft) clamp(var(--acc-l-min), l, var(--acc-l-max)) c h);
--accent-wash: oklch(from var(--accent-soft) l c h / 0.13);
--accent-line: oklch(from var(--accent-soft) l c h / 0.55);
```

## Surface tokens

| Token | Dark (graphite) | Light (cool gray) |
|---|---|---|
| `--bg-app` (seams) | `#141518` | `#c8ccd1` |
| `--bg-panel` | `#1a1b1f` | `#e1e4e7` |
| `--bg-raised` (inputs) | `#222429` | `#eef0f2` |
| `--bg-active` | `#2c2e34` | `#d3d7db` |
| `--bg-well` (monitor) | `#0e0f11` | `#2b2e33` |
| `--line` | `#2a2c31` | `#c9cdd2` |
| `--line-strong` | `#3c3f46` | `#a3a9b0` |
| `--text-hi` | `#ecebe7` | `#1b1e22` |
| `--text-mid` | `#a4a5a2` | `#3a4047` |
| `--text-lo` | `#939593` | `#50565f` |

## Type

| Role | Spec |
|---|---|
| Legend | Archivo 600, 10/12, `wdth` 118, uppercase, +0.14em (Advanced panels, monitor label) |
| Label | Archivo 450, 12/16 |
| Body | Archivo 400, 13/18 |
| Field | Archivo 450, 15/20 (simple-view inputs) |
| Section title | Archivo 600, 15/20 |
| Number | Martian Mono 400, 11/14, `wdth` 87.5, tabular |
| Timecode | Martian Mono 300, 22/26, `wdth` 75 |

## Spacing, size, radius, motion

- Spacing: a 4px grid (`2 4 8 12 16 24 32 48 64`). Deck sections are padded 32px on the sides. Every padding, gap and margin in the studio sits on this scale (audited in run 3).
- Fixed sizes: top bar 52, play bar 60, deck 280, large control 40, compact control 26 (Advanced).
- Radius: `2` compact controls, `4` buttons, inputs, cards and thumbnails, `8` the drop zone; round only for knobs and LEDs.
- Motion: 60ms state flips, 120ms hover and press, 180ms dialect swap on the canvas, 220ms at most. Easing `cubic-bezier(.2,0,0,1)`, with no overshoot. Reduced motion turns these off.

## Controls

- **Sliders**: no box. A 2 px track in `--line-strong` with a `--text-mid` fill, a 12 px round knob, and a 1 px tick at the default value. Double-click resets to the default; Shift-drag moves at a tenth of the speed; arrows step (Shift for fine), Home and End jump. The value beside it is an editable number in the mono face, boxed only on hover or focus.
- **Visual choices are pickers, not dropdowns.** Colors are chips from the dialect palette; glass is a row of small glass swatches (each a radial gradient of its face); two or three options are a segmented control filling the row; more are a wrap of small choice buttons. All of them preview on hover and commit on click.
- **Context menu**: 220 px minimum, raised panel, a legend-style header, 28 px rows with the shortcut right-aligned in a key cap, swatches inline, a divider before Delete.
- **Tooltips**: dark on light (inverted from the surface), after 450 ms. One short line in plain words saying what the control does (11 px label type), and the shortcut on a second, muted line in the mono face, only where one exists. Sliders and fields don't get one on the control: their label word carries it, marked with a dotted underline. Slider behaviour (double-click resets, Shift-drag for fine) is explained once, in the Shortcuts list.
- **Controls appear only where they apply.** Each dialect declares what it supports, and nothing else is shown. Mission: glass and glow per screen, Housing or Console, three surface sliders (Glow, Glass haze, Vignette). Cathode: the phosphor, the tube's effects, a title per pane. An element's Color row is hidden when it draws in fixed colors. Every element control was checked to change the render (`app/audit.html`).
- **Welcome**: an 880 px card over a dark scrim. Six stills of real screens (`app/assets/welcome/`, cut from `case-study/stills`) sit on a near-black console in all three dialects and power on one after another like tubes (dot, line, raster). Start creating takes the full-strength accent, since Export is asleep behind it. On a phone: four screens, one column, no tour. The page is dimmed from the first paint, the card rises 20 px over 560 ms, each screen powers on as its picture arrives, and it closes in 220 ms. The art and the words each round their own corners: a shared light background shows as light pixels around the dark art.
- **Coach marks**: a soft-accent ring around the target with the rest dimmed, a 300 px card with a step count, a title and one sentence, Skip and Next.
- **Empty states**: say what is empty and the one next step, in the workspace beside the toolbar, never over the artwork (for example, empty screens point at the gallery). Hidden once something is added.
- **States, measured**: every button keeps text at 3:1 or better against its real background at rest and on hover, in both modes. Buttons in the always-dark artboard bar and toolbar keep light text and their own light accent in light mode.

## Open questions

- In the simple view, should the deck collapse to one row on very short screens, or should the page scroll?

---

# The canvas: believability bible

A HUD Studio screen should look like it was shot off a monitor on a film set or captured from inside a game: a working screen that belongs to someone in a world. It should never look like a flat graphic laid out in a design tool. These rules apply to every recipe in every dialect, and every look-dev pass is checked against them.

## 1. Every screen is diegetic

Before drawing anything, write three lines for the screen:

- **Operator**: who sits in front of it, and how tired or trained they are.
- **System**: what machine runs it, how old it is, who built it, and what it is wired to.
- **Job**: the single task this screen exists to do.

Everything on the screen has to be justifiable by those three lines. If an element serves no operator, no system and no job, it is decoration, and it goes.

## 2. One story beat, readable in a second

Each screen tells one beat ("identity confirmed", "signal lost", "target locked"). The beat is the biggest, brightest, highest-contrast thing on screen, and a viewer gets it in about one second, the way a cut in a film gives you one second. Everything else is quiet supporting detail: smaller, dimmer, slower, there to reward a second look and to make the beat feel earned. If two things compete, one gets demoted.

## 3. Data follows the logic of a system

- Numbers relate to each other: a delta equals the difference it claims, totals add up, a percentage matches its bar.
- Units are real and correctly written (kPa, mm, Hz, MET), with sensible precision. A distance in millimetres doesn't get five decimals.
- Values change at plausible rates. Pressure drifts, a counter ticks at its clock rate, a score converges and settles. Noise stays small and centered on the value.
- Labels read like an engineer wrote them for another engineer: terse, abbreviated by convention, versioned, numbered (`CAM 2-A`, `PIS-4.2`, `ACCEPT ≥ 0.920`). No marketing words, no "AI", no "hacking".
- Time has a format the world would use: mission elapsed time, a ship's clock, frame counters.

## 4. Engineering honesty

Show the work the system is doing, not ornaments. Measurement lines with their measured values, orbits and approach vectors, telemetry against limits, schematics of the hardware involved, thresholds drawn on graphs, sensor states. A graph has axes and a limit line. A diagram is of something. Rings, hex grids and tick marks are allowed only where they measure or locate something.

## 5. Lived-in

The system has been running for years. Show a little of that, quietly:

- burn-in of a header that has sat in the same place for a decade
- a degraded sensor flagged in the status line, a stuck indicator, an uneven fill
- slightly uneven phosphor brightness, faint flicker, grain, a touch of misregistration
- maintenance notes, revision numbers, a calibration date that is overdue

Imperfection is seasoning. A viewer should feel it without being able to point at it. The beat always stays perfectly legible.

## 6. The image is captured, not exported

Each dialect's surface (bloom, persistence, mask, aberration, halation, grain, vignette, flicker) is the screen and the camera. That treatment is part of the dialect's data, never hard-coded in a module.

Two rules since run 3:
- **The surface lives on the glass.** Every screen is a region of glass; the housing around it (metal, outlines, keys, the maker's plate) is physical and never scans, flickers or grains. Each screen carries its own amounts of glow, tube effects (scanlines, RGB mask, aberration, hum, uneven phosphor) and noise (grain, flicker).
- **Mission is crisp, like the film.** No grain, noise, flicker, scanlines or mask: only a soft glass glow and a slight bloom on vector lines. Its imperfection lives in the content (section 5), not in the image. Cathode keeps its heavy CRT look.

---

# Dialect surface: the post-processing pipeline

Built in [lookdev/post.js](lookdev/post.js) (WebGL2). Modules draw a flat 1920×1080 frame into a 2D canvas. This pass then turns it into a screen that has been photographed. Every value is a dialect parameter, and nothing is hard-coded.

Pass order: **persistence** (full res, ping-pong) → **bloom** (threshold with soft knee, half res, separable gaussian) → **halation** (luminance-weighted, quarter res, two wide blurs) → **composite** (curvature, rounded tube edge, lateral chromatic aberration, bloom and tinted halation, scanlines, RGB mask, uneven phosphor, hum bar, black lift, vignette, 24 fps stepped flicker, mid-tone grain, soft highlight shoulder).

| Parameter | What it is | Mission | Cathode |
|---|---|---|---|
| `persistence` | phosphor decay per 60 fps frame; trails on moving light | 0 | 0.86 |
| `blackLift`, `blackTint` | the glass never reaches true black | 0.01, cool | 0.035, green |
| `bloomThreshold` / `Knee` | where highlights start to glow | 0.6 / 0.2 | 0.32 / 0.18 |
| `bloomStrength` / `Radius` | tight glow around bright marks | 0.5 / 1.3 | 1.05 / 1.4 |
| `halationStrength` / `Radius` / `Tint` | wide, soft scatter around bright areas | 0.2 / 1.8 / cool | 0.75 / 1.8 / green |
| `aberration` | lateral RGB split at the corners, source px | 0 | 1.4 |
| `maskType` / `Strength` / `Scale` | 0 none, 1 aperture grille, 2 slot mask | none | slot 0.3 |
| `scanStrength` / `scanLines` | raster lines and their count | 0 | 0.32 / 360 |
| `curvature` / `corner` | tube bulge and corner rounding | 0 / 0 | 0.03 / 0.03 |
| `vignette` | lens and tube falloff | 0.3 | 0.62 |
| `grain` / `grainSize` | camera grain, strongest in mid-tones | 0 | 0.07 / 1.6 |
| `flicker` | 24 fps stepped brightness wobble | 0 | 0.05 |
| `hum` | slow rolling bar (mains interference) | 0 | 0.06 |
| `uneven` | low-frequency phosphor non-uniformity | 0 | 0.16 |

Per screen, three multipliers (0 to 2, 1 = as the dialect) scale these on that screen only: glow (bloom and halation, applied at the bloom source), tube (scanlines, mask, aberration, hum, uneven, black lift) and noise (grain, flicker). The housing is 0 on all three.

The pipeline follows [GRAPHICS-PERFORMANCE-STANDARDS.md](../../GRAPHICS-PERFORMANCE-STANDARDS.md):

- **Shaders:** the only loop (the blur) has a uniform bound plus `uZero_`.
- **Compiling:** programs compile with `KHR_parallel_shader_compile` and are polled, never waited on.
- **Context lifetime:** one context, alive only while the page is visible, and destroyed with `loseContext()`. A lost context is replaced with a fresh canvas after 1 s.
- **Startup:** the flat frame shows until the shaders are ready.

**Measured in Chrome on Windows (built-in browser):**

- Both dialects play at 60 fps (p95 frame 16.8 ms, worst 17.0 ms) with no long tasks.
- After a forced context loss, the page swapped in a fresh canvas and recovered. The slowest program query during the recompile was 0.1 ms.
- Not yet run: the cold-cache incognito check from §6, which needs a manual run in desktop Chrome.

# Look-dev log: Scan a subject

Tool: [lookdev/index.html](lookdev/index.html), with parameters `?dialect=mission|cathode&t=6&clean=1`, plus `zoom=3&zx=..&zy=..` to inspect at full resolution. Side by side: [lookdev/compare.html](lookdev/compare.html). Drop a real photo onto the look-dev page to replace the procedural stand-in.

## Mission

- **Operator:** the duty officer at the airlock 2 security post, Meridian Station (lunar orbit), on hour nine of a twelve-hour shift.
- **System:** PIS 4.2, a station-built personnel identification system on the docking ring's sensor bus. It's eleven years old, and camera 2-B has been flagged degraded for months.
- **Job:** confirm that the person in airlock 2 matches a crew record before the inner hatch is released.
- **Beat:** IDENTITY CONFIRMED, the one flat blue field on screen. It cuts in; it doesn't fade.

Supporting detail, all quieter:

- the live camera feed with landmarks and measured IPD and nasion–menton
- the record photo
- a live/record/Δ table, where Δ is computed, not typed
- the match score against a dashed ACCEPT 0.920 limit. It crosses at T+3.6, settles, and is reported FINAL, matching the 97.4 % in the beat.
- an airlock schematic and pressure readout
- MET and frame counters
- a degraded-camera fault that is overdue for service

| Round | Critique | Change |
|---|---|---|
| 1 | The stand-in face read as a mannequin; the score graph said 0.968 while the beat said 97.4 %; header text collided; the airlock bar was too loud; mostly outlines | (first build) |
| 2 | The face was better but the record photo was still flat | Low-key, moody portrait with a practical light and rim light; the score became an estimator that crosses ACCEPT exactly at lock and is reported FINAL; the airlock became a small schematic; the graph sits on a flat field |
| 3 | The record photo was still too flat; mesh and "clearance" detail competed | The record became an older, contrasty ID print with a fine screen; quieter mesh; removed noise copy; fixed a "−0.0" delta |
| 4 | Surface checked at 3× | Slightly deeper cobalt field, a bit more mask and unevenness so the color field reads as emitted light |

## Cathode

- **Operator:** the chief officer of the ore hauler ORPHEUS 12, at the lower-deck terminal, eight months into a fourteen-month run.
- **System:** CENTRAL DATA 2.1, the ship's 30-year-old mainframe on a monochrome vector-and-text tube. A navigation header and frame have burned into it.
- **Job:** verify the crew member returning from EVA through quarantine lock B before the inner hatch opens.
- **Beat:** IDENTITY CONFIRMED as an inverse block that blinks in like a terminal alarm, then holds. The matched roster row inverts with it.

Supporting detail:

- a 96×112, five-level dithered digitizer raster with vector landmark crosses
- a rotating contour-sliced head model with the facial profile traced bright
- a seven-entry crew roster computed one entry at a time, with score bars on a 0.1 grid
- a typed log ending in PASS and hatch release
- a ship-day clock
- an intermittent CAM 2 SYNC fault

Everything updates in 1/12 s mechanical steps.

| Round | Critique | Change |
|---|---|---|
| 1 | The CRT surface already convinced; the head model read as an egg/cage; the digitizer crop was loose with a glare blob; captions collided | (first build) |
| 2 | Still an egg: seen front-on, contour slices hide depth | Sculpted the ellipsoid, contour slices with only the near half drawn, a tighter crop, separate caption rows |
| 3 | Better, but the face still didn't read; the clock format was wrong | Three-quarter yaw with elevation; `DAY 241 03:47:28` |
| 4 | The ellipsoid can't become a person | Rebuilt the head from a real profile curve (brow, nasion, nose, lips, chin, skull, neck) |
| 5 | The profile was there but quiet | Traced the centerline profile in the hot phosphor level; trimmed it to the slice range |

## Devices on the canvas

- **Mission console.** One to three screens: 1, 2, 2 stacked, 3, or 1 + 2. They sit in recesses in a dark brushed-metal housing, or in the console interior with its outline, key strips, ring keys and maker's plate. One 30 px corner radius on every screen. Each screen has its own glass color.
- **Cathode terminal.** One tube with a header and a prompt line, divided by 1 px rules into panes on the 12 px cell: full, two panes, sidebar + main, header + three columns. A pane's title is printed inverted into its top rule.
- **Power-on.** Screens start as black glass (dark, with a faint reflection along the top). A dot opens into a bright line in 0.12 s, the line opens into the raster in 0.16 s, and the phosphor warms from 30 % to full in 0.6 s. Content builds after that. Mission's screens come on 0.16 s apart, while the housing is visible and unlit; Cathode's tube comes on once. The outro collapses the raster to a line, then a dot.

## Known limits

- The subject is a procedural stand-in. It's good enough at Cathode's resolution, still a little synthetic in Mission's live feed. Real photos dropped onto the page look right in both.
- The Mission canvas uses the Jost face for data. A dedicated tabular companion face may be worth testing in the refinement pass, once references are in `refs/`.
