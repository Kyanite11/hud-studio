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

A dialect is a named visual language with its own grammar. Only one dialect is active per screen, so styles cannot mix. Users can fork a dialect to make their own, within the same set of parameters.

Each dialect defines:

- **Type**: primary and secondary faces (open-licensed fonts only), case, tracking, number style
- **Palette**: background, primary signal, secondary, alert, dim; strict count
- **Line**: stroke weights, dash patterns, end caps
- **Shape language**: angular, rounded, bevelled, hexagonal; corner treatment for frames
- **Density**: sparse and calm, or packed and busy
- **Surface**: glow/bloom, scanlines, CRT curvature, noise, flicker, chromatic offset, vignette (all post-processing, all tunable)
- **Motion character**: mechanical stepping, smooth easing, jittery, typewriter; default durations
- **Copy voice**: how labels read (codes like `SYS-04`, plain words, all caps), plus a word bank for auto-generated filler data
- **Signature details**: optional ornaments that only this dialect uses (e.g. hex grids, corner ticks, block bars)

### V1 dialects (original designs, inspired by references, never copied)

1. **Cathode**: 70s–80s monochrome CRT. Green or amber phosphor on black, blocky bitmap mono type, heavy scanlines and bloom, curvature, mechanical stepping motion. (Refs: Alien's Nostromo screens, Fallout terminals.)
2. **Mission**: 60s mission control. Clean geometric sans, flat white/blue/black panels, crisp hairlines, calm and precise, no glow. (Refs: 2001: A Space Odyssey screens, NASA-era consoles.)
3. **Siren**: high-alert command. Black with red/orange, huge condensed type, hex patterns, stark warning blocks, fast aggressive motion. (Refs: Neon Genesis Evangelion command displays.)

Later: **Tactical** (vector wireframe holo, cyan/red; refs: Star Wars targeting computers) and **Bunker** (friendly retro phosphor diagrams).

## Modules (v1: ~12)

Grouped by job:

- **Frames**: corner brackets, panel frame, divider rules
- **Scanners**: lock-on brackets (target a dropped-in image), scan line sweep
- **Readouts**: label + value readout, bar gauge, ring dial
- **Data**: waveform, bar spectrum, line graph
- **Navigation**: radar sweep
- **Text**: terminal text (typewriter, user text)
- **Ambient**: background grid, data noise stream

Every module:

- reads all styling from the active dialect
- has content props (text, numbers, image) and a data source (static, noise, timer, audio, later CSV)
- has three motion states: **in**, **loop**, **out**
- can be dragged, resized and snapped to a grid; supports a small set of in-dialect overrides (color from the dialect palette only, weight, size)

## Screens (starting points)

Users never start blank. Each screen is a finished-looking composition of modules plus a beat sequence:

1. **Scan**: drop a photo; brackets lock on, readouts tick, "match found"
2. **Transmission**: user message types out with signal meter and static
3. **Boot**: user's name or logo boots up like an old system (works as a video intro)
4. **Status**: gauges and readouts driven by numbers or audio

## Beats (simple choreography, not keyframes)

Each screen has 3–6 named beats (e.g. boot → search → lock on → match → hold). Each module is assigned to beats: when it enters, loops, exits. Users reorder beats, change their duration and assign modules. The final beat can loop seamlessly. No keyframe timeline in v1.

## Interface

- Left: module library (grouped by job) and screen starting points
- Center: canvas at output size, playing live
- Right: settings for the selected module, then dialect settings
- Bottom: beat strip and dialect switcher (plus "fork dialect")
- Every change shows live. Hovering a dialect previews it on the canvas.

### The app's own design system

The studio itself must be as art-directed as its output. Direction: **a precision instrument console**. Think high-end audio hardware or lab equipment, not a generic SaaS dashboard.

- Restrained, neutral chrome so the canvas stays the star. Tight monospace and grotesk type pairing, hairline rules, small caps labels, numeric readouts for every value.
- **Flat, graphic, not skeuomorphic.** No fake shadows, textures or 3D bevels. Hardware-inspired in layout and behavior (think Teenage Engineering), not in rendering.
- Controls feel precise in use: knobs and sliders that step and snap, segmented switches, crisp state changes. Subtle, optional UI sounds.
- **The chrome takes one accent color from the active dialect** (Cathode → phosphor green, Siren → alert red), so switching dialect subtly re-tints the whole studio. This is a signature detail.
- Color modes: dark (default) and a light **"Putty"** mode: warm cream and beige like 70s–80s computer cases and terminals, with charcoal type.
- Motion in the chrome is quick and precise; nothing bouncy.
- Before slice 1 code, propose this design system as tokens (color, type, spacing, radius, motion) plus one static mockup of the full studio layout. Get approval, then build on it.

## Export

- MP4 (H.264) for general use
- WebM with alpha (VP9) for transparent overlays in editors and OBS
- PNG sequence (zip) as the universal fallback
- Single PNG frame and SVG of the current frame where feasible
- Loops are seamless by construction

## Technical direction (Claude to propose and confirm in plan mode)

- Local-first static web app, no accounts, no backend. Saves to browser storage; project export/import as a file.
- Suggested: Vite + TypeScript. Modules render to a 2D layer (Canvas 2D or SVG), then a WebGL post-processing pass applies the dialect's surface effects (bloom, scanlines, curvature, noise).
- Dialects are plain data files (JSON/TS) so new ones can be added without touching module code.
- Deterministic animation driven by a single clock (time → frame), so playback and export always match.
- Export via WebCodecs where supported, with fallbacks.
- Open-licensed fonts only. No copied film assets.

## Build slices (one at a time, commit after each)

1. **Foundation**: app shell, canvas at 16:9, dialect system, 3 modules (corner brackets, readout, waveform), 2 dialects (Cathode, Mission), live dialect switch, post-processing pass. Prove the switch looks great before anything else.
2. **Beats**: clock, in/loop/out states, beat strip, seamless loop.
3. **Editing**: select, drag, resize, snap; module settings panel; in-dialect overrides.
4. **Content and screens**: image drop for Scan, user text for Transmission and Boot; the 4 starting screens.
5. **More modules**: fill out the v1 set of ~12; add Siren dialect.
6. **Export**: MP4, WebM alpha, PNG sequence.
7. **Polish**: fork dialect, audio-reactive data source, onboarding, performance, capture clips for the case study.

## Definition of done for v1

- 3 dialects, ~12 modules, 4 screens, beats, editing, all exports working in current Chrome
- Switching dialect on any screen looks intentional and finished, never broken
- A first-time user makes and exports a clip in under 2 minutes
- Runs smoothly at 60fps at 1080p on a recent laptop

## Working rules for Claude

- Work one slice at a time. Plan first, then build, then verify in a browser with screenshots against the references in `/refs/<dialect>/`.
- Keep style out of module code. If a module needs a new style value, add it to the dialect schema.
- Ask before adding dependencies.
- Keep this spec updated if decisions change.
