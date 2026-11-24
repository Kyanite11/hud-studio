# HUD Studio chrome: design system (checkpoint 1 proposal)

The studio is a precision instrument wrapped around a screen. The canvas is the only thing that glows; the chrome is quiet, flat and exact, and borrows a single color from whatever dialect is on screen.

- Tokens: [tokens.css](tokens.css) (source of truth)
- Mockup: [studio-mockup.html](studio-mockup.html), served with the `design` launch config (`python -m http.server 5178 --directory design`). Deep links: `?mode=putty`, `?dialect=mission|siren`.

## Principles

1. **The canvas is the light source.** Chrome never glows, never blurs, never uses shadows. Depth is made only by 1px seams between panels and three flat surface steps.
2. **Every value is a number.** All values are set in Martian Mono with tabular figures. Labels are Archivo. You can always read the exact state.
3. **One accent, borrowed.** The accent marks what's active: selection, playhead, current beat, primary action, active segment underline, LEDs. Nothing else is colored.
4. **Controls snap.** Knobs and sliders have visible detents (ticks) and move in steps. Segment states flip in 60ms, with no easing.
5. **Legends are hardware legends.** Section names are 10px Archivo, wide (`wdth 118`), uppercase, tracked +0.14em, like printed panel lettering. Everything else is sentence case.

## Color

| Token | Graphite (dark, default) | Putty (light) | Use |
|---|---|---|---|
| `--bg-app` | `#16171a` | `#c9c1ad` | chassis; shows through as 1px seams |
| `--bg-panel` | `#1b1c20` | `#dfd8c6` | panel faces |
| `--bg-raised` | `#23252a` | `#e9e3d4` | inputs, segments, beats |
| `--bg-active` | `#2c2f35` | `#cfc7b3` | active segment, pressed |
| `--bg-well` | `#0d0e10` | `#bdb49e` | canvas recess |
| `--line` | `#2b2d32` | `#c3baa5` | hairlines |
| `--line-strong` | `#3d4047` | `#a69d87` | control outlines, ruler majors |
| `--text-hi` | `#ebe8e1` | `#26251f` | values, titles |
| `--text-mid` | `#a6a49d` | `#55524a` | labels |
| `--text-lo` | `#6f6e69` | `#7d786c` | legends, units |
| `--text-faint` | `#4a4a47` | `#a39d8f` | disabled, minor ticks |
| `--warn` | `#ff6a3d` | `#b93a12` | destructive and error only |

Putty is case plastic, not paper: a darker, greyer beige than the usual cream, with charcoal legends. The canvas stays dark in both modes, so Putty reads like a terminal sitting in a beige console.

### Accent from the dialect

Each dialect declares one `chrome.accent` color (usually its primary signal; Mission uses its blue because its signal is white). The studio never uses that raw value. It keeps the hue and re-maps lightness and chroma for the current mode, so phosphor green stays legible on cream:

```css
--accent:      oklch(from var(--dialect-accent) 0.86 min(c, 0.19) h);  /* Graphite */
--accent:      oklch(from var(--dialect-accent) 0.47 min(c, 0.14) h);  /* Putty   */
--accent-wash: oklch(from var(--accent) l c h / 0.13);   /* selected rows, active beat */
--accent-line: oklch(from var(--accent) l c h / 0.45);   /* guides, loop bars */
--accent-ink:  #0d0e10 | #f1ebdd;                       /* text on accent fills */
```

`--dialect-accent` is registered with `@property` as a `<color>`, so switching dialect (or hovering one to preview) re-tints the whole studio in one 180ms move. Result: Cathode gives a mint green / deep LED green, Mission a cool blue, Siren a signal red.

## Type

| Role | Spec |
|---|---|
| Legend | Archivo 600, 10/12, `wdth` 118, uppercase, +0.14em |
| Label | Archivo 450, 12/16, sentence case |
| Body | Archivo 400, 13/18 |
| Title | Archivo 600, 14/18 |
| Number | Martian Mono 400, 11/14, `wdth` 87.5, tabular |
| Number, large | Martian Mono 300, 20/24, `wdth` 75 (timecode) |
| Wordmark | Archivo 700, 13, `wdth` 125, +0.06em |

Both are variable, open-licensed (OFL) Google Fonts. Using the width axis lets one family do both the wide hardware legend and the compact label.

## Spacing, size, radius, line

- Spacing: 4px grid: `2 4 8 12 16 24 32 48`.
- Fixed chrome: top bar 44, control row 28, control height 24, library 252, inspector 316, deck 216.
- Radius: `0` panels, `2` inputs/segments/chips, `4` buttons/cards/thumbnails, round only for knobs and LEDs.
- Line: everything is 1px. Accent indicators are 2px (segment underline, beat top edge, knob arc).

## Motion

| Token | Value | Use |
|---|---|---|
| `--dur-flip` | 60ms, linear | LEDs, toggles, segment state |
| `--dur-quick` | 120ms | hover, press, value change |
| `--dur-retint` | 180ms | accent re-tint on dialect switch |
| `--dur-panel` | 220ms | the ceiling for any chrome motion |
| `--ease-precise` | `cubic-bezier(.2,0,0,1)` | fast start, dead stop, no overshoot |
| `--ease-detent` | `steps(1,end)` | knob and slider detents jump |

Reduced motion sets the non-flip durations to 0.

## Components shown in the mockup

Segmented switch (active = raised face + 2px accent underline), flat knob (detent ring, accent arc and pointer, readout under), slider (hairline, ticks every 10%, needle, readout), stepper, palette chips (dialect palette only), LED status dots, numeric fields with unit, beat blocks sized by duration, module lanes with in-wedge / loop-bar / out-wedge, dialect cards with live mini-previews, canvas rulers in output pixels, selection box with handles and a tag drawn in chrome style (never dialect style).

## Open questions for the refinement pass

- Cathode `dim` was brightened to `#2f9150` so dim labels stay readable through scanlines; check against refs.
- Whether the beat strip should also show a waveform of the audio source once audio exists.
- UI sounds: proposed as short clicks on detents and segment flips, off by default.
