# Adding a dialect

A dialect is a device with its own look, not a skin. Each step below says what to declare and where it goes. Work through them in order, and finish by running the self-check.

## 1. The look: `app/src/dialects.js`

Add one entry to `DIALECTS` and add its id to `DIALECT_ORDER`. The entry declares:
- **name and tag:** the tag is the one-word character shown under its card in the simple view, such as Restrained or Heavy. Both views pick up a new dialect on their own: the cards in step 3 and the bar under the artboard.
- **fonts:** `display` and `data`. Open-licensed fonts only. Add each one to `FONT_LOADS` and to the Google Fonts link in every HTML page.
- **type:** scales, tracking, case, number face, weights, and rules such as Mission's `oneAsI`.
- **palette:** `signal`, `vector`, `dim`, `faint`, `mark`, `alert`, `lamp`, and the field and bezel colors.
- **faces:** the glass colors offered for screens. Ink must stay readable on every face. `readableFace()` in `modules.js` deepens light glass, so every face keeps text at 7:1 and dim lines at 3.5:1 or better.
- **shape:** corner radius, pane style (`box` draws dotted and stepped, the way Cathode does), and gauge style.
- **line:** stroke weights.
- **surface:** bloom, halation, vignette and noise for the WebGL pass. Follow GRAPHICS-PERFORMANCE-STANDARDS.md.
- **layout:** `quiet` (filler types that templates leave out) and `hide` (elements that make no sense on this device).
- **swatches, motion, power-on:** whatever `scene.js` reads for this dialect.

## 2. The device: `app/src/devices.js`

Add one entry to `DEVICES`:
- **name, unit and grid:** the unit is what one display is called, such as Screen or Pane.
- **layouts:** each layout is a list of rects in 1920×1080 artboard pixels. Name them by use.
- **order:** the layouts the picker shows.

The device also declares its rules, so no code branches on its id:
- **snap:** the grid boxes snap to (Cathode 12, Siren 8; none means whole pixels).
- **one** and **panes:** one display divided into titled panes (Cathode, Siren) rather than separate screens that each power on (Mission). Templates then read `panes` from `layouts.js`.
- **pad** and **titleH:** the content inset, and the extra room a pane title takes.
- **borrow:** a dialect whose layouts match another's takes that dialect's hand layouts (nothing uses it now; Siren has its own).
- **styles** (per layout) and **stylePad:** how each panel is drawn and the extra inset a style takes (Siren's frame, axes, cut, stack, band).
- **spares:** the displays that fill spare panels, if the device's panels want different ones.

Two panels never show the same kind of display at once: if two single-display panels hold the same type (two readouts, two bar gauges), one is swapped for a spare. Put look-alikes in one panel.

A color option on the device (Cathode's phosphor, Siren's scheme) goes in `tintOf` in `devices.js`. If the device has hardware around the screens, draw it in `scene.js` (see `housing`, `terminalChrome` and `sirenChrome`).

## 3. Templates: `app/src/layouts.js` (optional at first)

A dialect with no hand layout for a template borrows Mission's sets on its own first layout (`layoutFor` in `project.js`). Sets take turns, or split to fit, so every template works on day one. Add hand layouts afterwards for the templates that deserve one.

## 4. Elements

Elements draw from `c.D` (the dialect) and `c.P` (its palette). Do this:
- When an element needs a variant, branch on a declared property, such as `D.shape.pane === "box"`, never on the dialect's id.
- Give an element `scaleText: true` if its type should shrink when it is placed smaller than designed.

## 5. Check it

1. Add the dialect id to `DIALECT_IDS` in `project.js`.
2. Open `app/check.html?d=<id>`. It builds every template on every layout, renders each one, and lists anything it finds:
   - overlaps
   - crushed elements
   - stretched shapes
   - elements sticking out of their screen
   - empty screens
   - drift when switching layouts
   - drawing errors
3. Look at `app/sheet.html?d=<id>`, and at `&lay=<layout>` for each layout.
4. Look at `app/audit.html` too. It flags controls that change nothing.

A dialect ships when the self-check finds no real problems.
