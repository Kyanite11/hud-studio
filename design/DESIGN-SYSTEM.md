# HUD Studio chrome: design system (checkpoint 1, revision 2)

The studio is a precision instrument with a monitor in it. The monitor is the only thing that glows. The chrome is quiet, flat and exact, and has its own fixed accent that never changes with the dialect.

- Tokens: [tokens.css](tokens.css) (source of truth)
- Mockup: [studio-mockup.html](studio-mockup.html), served with the `design` launch config (`python -m http.server 5178 --directory design`).
  - `?dir=a|b|c`: chrome direction
  - `?view=simple|advanced`: the two views
  - `?compare=1&view=simple|advanced`: all three directions side by side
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
│                     MONITOR  (canvas, 16:9, live)                        │
│                                                                          │
├ play bar ─ [❚❚] 00:03.60 / 08.00   Boot  Search  Lock on  Match  Hold  ⟲ ┤
├ 1 Pick a screen ──────┬ 2 Your content ───────┬ 3 Dialect and export ───┤
│ ▣ Scan a subject      │ ┌──────┐ Name         │ [Mission][Cathode][Siren]│
│ ▣ Location lock  ...  │ │photo │ Detail Match │ [16:9|9:16|1:1|Overlay]  │
│ (7 recipes, 2 cols)   │ └──────┘              │ [  Export MP4       ▾ ]  │
└───────────────────────┴───────────────────────┴──────────────────────────┘
```

The monitor recess stays dark in every theme, so the output always reads true. In the light themes the console looks like lab equipment with a screen set into it. Recipe thumbnails are drawn in the active dialect's colors, so step 1 previews step 3.

**Advanced view**: the module library (left), the monitor with rulers, selection and snapping (center), module settings with dialect surface and Fork (right), and per-module beat lanes (bottom). The lanes line up with the play bar's beat strip.

## Chrome directions (pick one)

| | Surface | Accent | Accent ink | Character |
|---|---|---|---|---|
| **A** | cool gray `#e1e4e7` (panel) / `#c8ccd1` (seams) | signal orange `#ff5b1a` | `#16171a` | Lab equipment, safety orange |
| **B** | warm off-white `#efece5` / `#dcd8ce` | ultramarine `#2b3ff0` | `#ffffff` | Drafting paper, blueprint ink |
| **C** | graphite `#1a1b1f` / `#141518` | vermilion `#ff4527` | `#120a08` | Studio rack gear, record light |

Whichever direction wins ships in two modes: **dark (graphite)** and **light (cool instrument gray)**. B tests a warmer light surface as an alternative to the gray.

The accent is used only where something is active or primary: Export, selected recipe and dialect, the current beat and its progress, the active segment underline, LEDs, selection, focus. On light surfaces, accent text and lines are pulled darker automatically so they stay legible:

```css
--accent-text: oklch(from var(--accent) clamp(var(--acc-l-min), l, var(--acc-l-max)) c h);
```

## Surface tokens

| Token | Graphite | Cool gray | Warm off-white |
|---|---|---|---|
| `--bg-app` (seams) | `#141518` | `#c8ccd1` | `#dcd8ce` |
| `--bg-panel` | `#1a1b1f` | `#e1e4e7` | `#efece5` |
| `--bg-raised` (inputs) | `#222429` | `#eef0f2` | `#f8f6f1` |
| `--bg-active` | `#2c2e34` | `#d3d7db` | `#e3dfd5` |
| `--bg-well` (monitor) | `#0e0f11` | `#2b2e33` | `#1d1d22` |
| `--line` | `#2a2c31` | `#c9cdd2` | `#dad5ca` |
| `--line-strong` | `#3c3f46` | `#a3a9b0` | `#b4ad9e` |
| `--text-hi` | `#ecebe7` | `#1b1e22` | `#1c1b19` |
| `--text-mid` | `#a4a5a2` | `#4a5058` | `#4c4943` |
| `--text-lo` | `#6e706f` | `#777e87` | `#807b70` |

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

- Spacing: a 4px grid (`2 4 8 12 16 24 32 48 64`). Deck sections are padded 32px on the sides.
- Fixed sizes: top bar 52, play bar 60, deck 280, large control 40, compact control 26 (Advanced).
- Radius: `2` compact controls, `4` buttons, inputs, cards and thumbnails, `8` the drop zone; round only for knobs and LEDs.
- Motion: 60ms state flips, 120ms hover and press, 180ms dialect swap on the canvas, 220ms at most. Easing `cubic-bezier(.2,0,0,1)`, with no overshoot. Reduced motion turns these off.

## Open questions

- Which direction, A, B or C?
- If A wins, does it keep orange in dark mode, or does dark mode get its own accent?
- In the simple view, should the deck collapse to one row on very short screens, or should the page scroll?
