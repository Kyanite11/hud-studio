# HUD Studio (working title) — Spec

A browser studio for making retrofuturist fictional interfaces (FUI): sci-fi screens, HUDs and readouts that people fill with their own content and export as video or overlays. Built for YouTubers, streamers, indie filmmakers, game devs and music-video makers who want this look without hiring a studio.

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

1. **Cathode**: 70s–80s monochrome CRT, heavy surface. Green or amber phosphor on black, blocky bitmap mono type, heavy scanlines and bloom, curvature, mechanical stepping motion. (Refs: Alien's Nostromo screens, Fallout terminals.)
2. **Mission** (default): 60s mission control. Clean geometric sans, flat white/blue/black panels, precise diagrams, crisp hairlines, calm motion, generous empty space, a light surface. (Refs: 2001: A Space Odyssey screens, NASA-era consoles.)
3. **Siren**: high-alert command. Black with red/orange, huge condensed type, hex patterns, stark warning blocks, fast aggressive motion. (Refs: Neon Genesis Evangelion command displays.)

Later: **Tactical** (vector wireframe holo, cyan/red; refs: Star Wars targeting computers) and **Bunker** (friendly retro phosphor diagrams).

## Modules (v1: ~15)

Grouped by job:

- **Frames**: corner brackets, panel frame, divider rules
- **Scanners**: lock-on brackets (target a dropped-in image), scan line sweep
- **Readouts**: label + value readout, bar gauge, ring dial
- **Data**: waveform, bar spectrum, line graph
- **Navigation**: radar sweep, map grid (for Location lock)
- **Text**: terminal text (typewriter, user text), name plate (for Lower third)
- **Timing**: countdown (for Stream starting soon)
- **Ambient**: background grid, data noise stream

Every module:

- reads all styling from the active dialect
- has content props (text, numbers, image) and a data source (static, noise, timer, audio, later CSV)
- has three motion states: **in**, **loop**, **out**
- can be dragged, resized and snapped to a grid; supports a small set of in-dialect overrides (color from the dialect palette only, weight, size)

## Screens (recipes named by use)

Users never start blank. A screen is a recipe: a finished-looking composition of modules plus a beat sequence, named by what the user wants to make, not by how it looks. Each recipe asks only for the fields it needs.

| Recipe | Asks for | What happens |
|---|---|---|
| **Scan a subject** | photo, name, detail line, match % | brackets lock on the photo, readouts tick, "match found" |
| **Location lock** | place name, target name, coordinates (optional) | radar sweeps, map grid zooms, target name locks |
| **Data readout** | number, label, unit | one big stat counts up and settles, supporting bars fill |
| **Boot intro** | channel name, tagline (optional), logo (optional) | the name boots up like an old system; works as a video intro |
| **Lower third** | name, title | name and title slide in as a framed plate; transparent overlay by default |
| **Stream starting soon** | stream title, minutes until start | countdown with ambient data and a status line |
| **Incoming message** | sender, message | signal acquires, message types out with a signal meter and static |

The old working names map as: Scan → Scan a subject, Transmission → Incoming message, Boot → Boot intro, Status → Data readout.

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
- Center: the monitor, with rulers, selection, snapping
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

- MP4 (H.264) for general use
- WebM with alpha (VP9) for transparent overlays in editors and OBS
- PNG sequence (zip) as the universal fallback
- Single PNG frame and SVG of the current frame where feasible
- Loops are seamless by construction

## Technical direction (Claude to propose and confirm in plan mode)

- Local-first static web app, no accounts, no backend. Saves to browser storage; project export/import as a file.
- Suggested: Vite + TypeScript. Modules render to a 2D layer (Canvas 2D), then a WebGL2 post-processing pass applies the dialect's surface. A working version of that pass exists in `design/lookdev/post.js` and is the starting point for slice 1.
- Dialects are plain data files (JSON/TS) so new ones can be added without touching module code.
- Deterministic animation driven by a single clock (time → frame), so playback and export always match.
- Export via WebCodecs where supported, with fallbacks.
- Open-licensed fonts only. No copied film assets.

## Build slices (one at a time, commit after each)

1. **Foundation**: simple-view console shell (monitor, play bar, deck), canvas at 16:9, dialect system, 3 modules (corner brackets, readout, waveform), 2 dialects (Mission default, Cathode), live dialect switch, post-processing pass. Prove the switch looks great before anything else.
2. **Beats**: clock, in/loop/out states, play bar with beat names, seamless loop.
3. **Editing**: Advanced view toggle; select, drag, resize, snap; module settings panel; in-dialect overrides; per-module beat lanes.
4. **Content and screens**: the recipe system (each recipe declares its fields), photo drop, the 7 v1 recipes.
5. **More modules**: fill out the v1 set of ~15; add Siren dialect.
6. **Export**: MP4, WebM alpha, PNG sequence.
7. **Polish**: fork dialect, audio-reactive data source, onboarding, performance.
8. **Demo mode**: a scripted demo that drives the real UI by itself for the portfolio case study. A visible synthetic cursor moves on smooth eased paths, with timed pauses, through the simple flow (pick a screen, drop a photo, type a name, play) and then a dialect switch. Scripts are plain data (steps with targets, timing and easing). A headless browser (Playwright) runs a script and records it automatically to video at fixed resolution and frame rate, so case-study clips can be re-shot after any design change.

## Definition of done for v1

- 3 dialects, ~15 modules, 7 screen recipes, beats, simple and Advanced views, all exports working in current Chrome
- Switching dialect on any screen looks intentional and finished, never broken
- A first-time user makes and exports a clip in under 2 minutes
- Runs smoothly at 60fps at 1080p on a recent laptop

## Working rules for Claude

- Work one slice at a time. Plan first, then build, then verify in a browser with screenshots against the references in `/refs/<dialect>/`.
- Keep style out of module code. If a module needs a new style value, add it to the dialect schema.
- Ask before adding dependencies.
- Keep this spec updated if decisions change.
