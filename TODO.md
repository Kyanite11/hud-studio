# To do and wish list

The running list of known problems and ideas. Newest at the top of each list. Move items to NIGHT-LOG.md once they're done.

## Bugs

- **Callout leader lines cross under their label.** The line sometimes leaves from the label's left edge and runs to a point to the right of it, so it crosses under the text. It should attach to the label's side nearest the target: the right edge when the target is to the right, the left edge when it's to the left, and the top or bottom when the target is mostly above or below. The line should never pass behind the label.
- **Switching Cathode layouts breaks the arrangement.** Example: Be right back opens on Two panes. Switch to Sidebar + main and it looks fine. Switch back to another layout and the elements end up in the wrong places. Picking Full terminal straight away stacks everything on top of each other. Going to another template and back fixes it, because that rebuilds the layout from the template.
  - Likely cause: `relayout()` in `project.js` remaps each element's box from the old screens to the new ones. It doesn't re-run the template's designed flow (`flowScreens` with `layouts.js`). Remapping compounds over several switches, and when panes merge into one, everything is put in the same spot.
  - Fix: re-flow from the template's layout when the user hasn't moved anything by hand on this device. Only remap elements the user placed themselves. When there is no designed layout for the target, flow the elements in reading order into the new panes.
- (Done: layout switching now re-flows from the template's own design. Same layout, same result; merged screens become columns.) **Callout leader lines (the line from a point on the station or globe to its label) sometimes point at an odd spot.** The anchor is a fixed point on the model, so in some views or rotations it lands on an empty or hidden part. Pick anchors that are visible from the current view, and hide a callout while its anchor is behind the model.
- **The Simple panel handle** can make the artboard quite small at its maximum. Consider keeping the artboard at least 360 px tall.

## UI polish

- Run a pass over every element's inspector for labels that don't fit. Long option names now switch to a stacked list, but labels and values elsewhere haven't been checked.
- Advanced: more space in the left panel (template list, gallery tiles) to match the inspector.
- The backdrop: offer a tighter housing margin so the screens fill more of the artboard.

## Wish list

- **Retro-futuristic spacecraft.** The capsule, deep space probe and lunar lander look like real Cold War hardware. Redesign them as original sci-fi craft in the spirit of late-60s to 80s film design (long modular hulls, habitat rings, pods, radiator fins). Keep the wheel stations and the interplanetary ship, which already fit. Original designs only.
- **Moon in the Mission style.** The moon is a photo and doesn't match the wireframe look. Draw it accurately (real maria and major craters, correct phase) as vector linework: contour rings for craters, hatched maria, and a terminator line.
- **Backdrop options.** Mission: keep the metal housing, and add a tighter margin option. Cathode: the tube floats in black, which reads oddly. Options: (a) a terminal bezel and case around the tube, (b) "Fill": the tube fills the whole artboard (best for wallpapers and screensavers), (c) black. Probably default Cathode to Fill.
- **Real screensavers.** Windows: a .scr is just an .exe. Wrap the ambient page in a small WebView2 or Electron shell renamed .scr (it handles /s to run, /c for settings, /p for preview). Mac: a .saver bundle built around WKWebView. Both are doable as packaging work, but they need a build step and code signing (Mac) or a SmartScreen warning (Windows). Until then, use Lively Wallpaper or Wallpaper Engine (Windows) or Plash (Mac) with the Wallpaper link.
- **Ambient discoverability.** Show a small "Esc to return to the studio" hint for a few seconds, and an on-screen exit button when the mouse moves.

- Resize and split screens on the artboard, within the device's rules.
- A hand pass on each template's device layouts, especially Cathode's sparse panes.
- Cold-cache incognito check from GRAPHICS-PERFORMANCE-STANDARDS.md.
- Update `sheet.html`, SPEC.md and DESIGN-SYSTEM.md for this round's changes: 16/32 grid, borderless screens, resizable Simple panel.

## Names

- **Templates:** finished screens (Launch watch, Docking console).
- **Elements:** the individual items in the Gallery that you add to a screen (Docking alignment, Ring gauge, Scan). Each one has its own settings in the inspector.
