# To do and wish list

The running list of known problems and ideas. Newest at the top of each list. Move items to NIGHT-LOG.md once they're done.

## Master plan (agreed order, 2026-11-25). Work top to bottom; tick items off here.

1. (Done 2026-11-25) **Timeline rethink** (asked for repeatedly; details in "Timeline rethink" below): hold live by default everywhere; play-once only as an export option; replace the lanes with a Build control (speed, order) plus an editable "Starts at" per element; the play bar shrinks to replay, pause and story beats; per-element hold behaviour (spin / cycle / static); docking gets a dock, hold, undock, back off, approach loop.
2. (Done 2026-11-25: app/check.html runs 378 combinations; 13 borderline squeezes left, all pass visually. Sets split into pieces on small screens; text keeps its height; hand-placed elements keep their place; screens remember glass and titles.) **Layout switching that never goes weird:** the automatic self-check page (every template × layout × glass × dialect, flags overlap, stretching, cut-off text, low contrast, empty screens); fix everything it flags; keep hand-placed boxes when switching layout.
3. (Done 2026-11-25: Polar plot, Orbit chart, Bar ladder, Rotating dial, Notation, Contour plot; in the Screen wall and spare screens.) **More 2001 displays in the gallery** (elements, the artworks themselves; NOT more screens: 8 is the maximum the wall holds). From the user's references: polar plot with degree ring (AE-35), orbit chart (thin ellipses, lettered points, × marks), notation generator for code lines, and more in the same spirit (bar ladders, schematic cutaways, rotating diagrams, data columns). Add them to the Screen wall so it has real variety. A small turn indicator on screens that take turns.
4. (Done 2026-11-25: moon linework traced from the lunar map; Orbital ferry, Survey probe, Moon bus, Spaceplane replace capsule, probe, lander, shuttle; docking view has the spaceplane and a wheel station. Callout anchors on hidden parts still open.) **Moon and craft:** the moon as accurate wireframe linework (maria, craters, phase, terminator); original retro-futuristic craft replacing the capsule, probe and lander; the outside docking view's shuttle and station redone to match; callout anchors that never land on hidden parts.
5. (Done 2026-11-25: Cathode Backdrop Fill (default) or Black; Mission Margin Standard or Tight.) **Backdrops:** Cathode "Fill" (the tube fills the artboard, probably the default); Mission tighter-margin option.
6. (Done 2026-11-25: own glass palette per template; contact sheets of both dialects reviewed; crowded screens now split on small layouts.) **Final pass on every template** in both dialects with the new Mission look: varied glass colours instead of the same few, recheck crowded screens (Scan, Incoming message, Live weather), photo and duotone elements on deepened glass, Cathode's sparse panes.
7. (Done 2026-11-25: labels wrap, wider gallery panel, copy no longer says looping, SPEC.md updated. Cold-cache incognito check still to do by hand.) **UI polish and docs:** inspector labels that don't fit, more room in the Advanced left panel, update sheet.html, SPEC.md and DESIGN-SYSTEM.md, cold-cache check.
8. (Done 2026-11-25: NEW-DIALECT.md is the contract; a dialect without hand layouts borrows Mission's sets via layoutFor. Splitting dialects.js into one file per dialect left for when the third one arrives.) **Ready for new dialects:** one contract file per dialect, layouts per device in one place, first-run walkthrough.
9. (Done 2026-11-25: Windows .scr in screensaver/. macOS .saver not built.) **Screensaver packaging.**

## Round 10 (user feedback 2026-11-25), done 2026-11-25
- [x] Mission glass colour can be changed again (a picked glass now wins over the template's per-set glass).
- [x] Sun and moon round trip: sets were judged against the smallest screen, so the big screen's set got cut up. Now each set is judged against the screen it lands on, never split on a screen as big as its designed one, and text lines are counted at their real height. check.html now tests the studio's real path: open the template, go to every other layout and console setting, come back, and compare with the template as it opened.
- [x] Simple view: step 3 shows Layout and Mount only; Margin, Backdrop and Switching moved to the right panel. Fits its column.
- [x] Live weather: card captions sit inside the card's box now, so stacked cards never crowd.
- [x] Launch watch / any text off the edge: text that would run past its screen shrinks to fit (say() in modules.js); tables fit their width; map labels flip side. check.html flags "spill".
- [x] Advanced mode: dialect chips in a bar under the artboard, above the timeline; removed from the right panel.
- [x] Static live templates switch now and then: each 1+2 live template has a related second display on its two small screens (orbit, polar, rings, bars, contour, notation), with a title line. An empty set in a layout keeps a designed screen from switching.
- [x] Orrery: bigger labels and planets, a slow sweep, 40-day travel trails, a callout that types out each planet in turn.
- [x] Deep Space Network on narrow screens: one ground station at a time.
- [x] Moon: the real map faintly shaded under the linework, Tycho and Copernicus rays, the seas' names typed in.
- [x] Screensaver: screensaver/HUD Studio.scr (see screensaver/README.md).
- [ ] Still open: 6 borderline "squeezed" cases on screens the templates weren't designed for (Incoming message on Wall of 8 and 2 stacked + console; Station tracker's paired readouts). macOS .saver.

## Round 11 (user feedback 2026-11-25), done 2026-11-25
- [x] Screensaver button in the top bar: Windows gets a .scr made for the current screen (the link is appended to a prebuilt program); Mac gets the WebViewScreenSaver route with the link. A real .saver bundle needs a Mac to build: open.
- [x] Dialect dock along the bottom of the app (Advanced), with thumbnails, names and tags.
- [x] Simple view: Mount gone (Advanced only); step 3 has dialect cards in their own column and layouts 4 then 3; fits without scrolling.
- [x] Templates / Gallery / Layers: a clear segmented switch with room around it.
- [x] Right panel wider (368), more space between sections and rows; labels sit on the first line of their control, sliders centred; choices are an even 2-column grid.
- [x] Design pass: one 8px rhythm, quiet segmented controls, press feedback (scale 0.97), short ease-out motion on transform/opacity/colour only (Emil Kowalski's rules), dialogs scale in.
- [x] New logo: a CRT screen with an orbit ring and a satellite, wordmark in Michroma; favicon.
- [ ] Hand check in the studio at the user's own window size.

## Round 12 (user feedback 2026-11-25), done 2026-11-25
- [x] One Export button with a menu: video (play once, held 30 s), PNG frame, screensaver, wallpaper/stream link. Top bar: brand, project, view, light/dark icons, Export. The Wallpaper button and Build's Video row are gone (both live in the menu).
- [x] Aesthetic pass, both views: no outlines on thumbnails, tiles, buttons, inputs or cards; grouping by surface and spacing; selection is a quiet fill plus an accent dot (dialects) or accent ring (template thumbnail); sunken segmented tracks with a raised thumb; step numbers as plain small numerals; radii 6 / 10.
- [x] A closer look at the light theme: done in round 24 (contrast measured and fixed in both modes).

## Round 26: a fast, smooth start (user report 2026-12-18), done

The user saw light pixels on the welcome card's corners, a 2 to 3 second freeze before it appeared, and wanted it to open smoothly.
- Done: corners. The art and the words round their own corners, with no light background behind the dark art.
- Done: `src/boot.js` is the page's entry. On a first visit the page opens already dimmed, the card rises at once, and the studio loads behind it after the entrance has played. The studio holds one finished frame until they start.
- Done: Google's font list no longer blocks the page (one run waited 3 s for it). Arial stands in at Archivo's measured size, so text doesn't move.
- Done: thumbnails draw one at a time in idle moments, visible ones first, and unchanged ones are kept and copied. The Advanced gallery is drawn only in Advanced. The panels fade in filled.
- Done: the sample portrait's analysis is saved (`assets/sample-face.json`), so the face model downloads only for someone's own photo.
- Done: the noise remembers its grid corners; shader settings are looked up before the first frame; pictures that get read back stay off the graphics card; every module is preloaded (add new ones to index.html, the check catches a missing one).
- Measured in a warm Chrome with nothing cached, three runs each: welcome 3.2 s before, 0.5 s now; longest block 1.2 s before, 0.2 s now. What's left is mostly one thumbnail (Scan) and starting WebGL.
- Checked: 234 frames (every template, look and three moments) against the old build. All identical except Scan and Sun, where about 0.1% of the dots differ, too little to see. check.html as before.

## Round 25: a welcome screen (user request 2026-12-18), done

The user wanted the same start as Phosphor: a welcome screen saying what it is, not a tour that starts by itself.
- Done: `src/welcome.js`. Six real screens in all three looks power on across the top, then a short description, "Made by Stefan Tilke" linked to stefantilke.com, Start creating and Take the tour. Shown once; the logo reopens it; `?welcome` forces it; a `?template=` link skips it. Starting replays the power-on, since it would otherwise play behind the card.
- Done: the tour only runs when asked for (welcome, Help or `?`). Its first ring now includes the step's heading, rings stay inside the window, and tooltips stay quiet during the tour.
- The artwork leaves out the Identity check screens on purpose (the sample photo is the author's).
- Checked in Chrome with `stefantilke-site/tools/capture/hud/welcome.mjs`: light, dark, 2048, 820, a short window, three phone sizes, reduced motion, keyboard, first and second visit. check.html as before (576, 9 squeezes, 147 sparse notes).

## Round 24: light mode by default (user request 2026-11-26), done

- Done: the studio opens in light mode (index.html, app.js, tokens comments, the design mockup, SPEC, DESIGN-SYSTEM, the case-study brief). The choice is saved under a new key (hud-studio-theme), so an old saved "dark" from before doesn't keep anyone in dark; the top-bar toggle still switches and is remembered.
- Fixed while checking light mode (measured, every template, both views, both modes): secondary text was 3.2:1 in light and 3.45:1 in dark, now 4.5:1 or better (light --text-lo #50565f, --text-mid #3a4047; dark --text-lo #939593); accent text on selected items in light was 3.1-3.9:1, now 4.5:1 (--acc-l-max 0.47); the template name, dialect and Live above the artboard used light-theme grey on the dark strip (1.3-1.8:1), now the strip's own white; phone tabs were dark buttons on a light panel, now neutral in both modes; the "ARTBOARD" label raised to 50% white.
- check.html as before (576, 9 squeezes, 147 sparse notes).

## Round 23: clipped focus rings and the preview (user report 2026-11-25), done

The user found focus and hover rings cut off in Simple view's bottom panel, and the app's preview wouldn't start.
- Fixed: the preview. An orphaned copy of tools/serve.py still held port 5179, so the app couldn't start its own server. Stopped it; the preview starts normally again.
- Fixed: the deck's three columns scroll, and a scroll box clips at its padding edge, so rings drawn outside a control were sliced wherever it touched the edge: the left edge of every field and the photo box (Your content), the Mission card, layout tiles and colour switch (Dialect and device, plus the cards' top edge on some templates), the template list, and the weather °F/°C switch. Each scroll box now has 6px of room on every side, pulled back by the same margin so nothing moves; segmented buttons draw their ring inside.
- Checked by measurement, not by eye: every focusable control's 4px ring against every clipping ancestor, all 25 templates, Simple and Advanced, at 1280×720, 1440×900 and 1920×1080, and on the phone layout's three tabs. Zero clipped. check.html as before (576, 9 squeezes, 147 sparse notes).

## Round 22: phones (user request 2026-11-25), done

The round-21 phone player wasn't enough ("completely broken"; drop the mouse wording). Phones now get the real studio:
- Done: Simple view as an app under 760 px, or a phone on its side (screen left, tabs right). A slim bar (brand, Help, Export), the live screen pinned under it with its name and Full screen, then three tabs: Screen (the template list), Words (photo and fields, 16 px so iOS doesn't zoom), Look (dialects, layouts, colour option, transparent background). One line at the end: "Open on desktop for the full editor".
- Done: the artboard is view-only on a phone (no accidental drags while scrolling); Advanced is desktop only; the tour and keyboard shortcuts are hidden in Help; the photo box says "Tap to add"; Export offers video only where the browser records WebM, no screensaver, and "Link to this screen…"; Full screen returns on a tap (iPhones have no Esc or fullscreen).
- Removed: src/phone.js (the player from round 21).
- Checked in the browser at 375×812 and on its side; desktop Simple and Advanced unchanged; check.html as before (576, 9 squeezes, 147 sparse notes).

## Round 21: tie the bow (user request 2026-11-25), done

The user's call: no fourth dialect (three is enough; Star Wars or 90s Trek would read as copies); finish it and hand off to the portfolio chat. The repo stays private for now.
- Done: Help no longer links "Made with HUD Studio"; showcase.html stays as a source for case-study mock-ups, and its film-set scene now shows Siren (all three dialects appear).
- Done: Credits corrected (Sun images and X-ray flux are NOAA SWPC GOES SUVI, asteroids NASA NeoWs).
- Done, then replaced in round 22: a phone player (src/phone.js).
- Done: README.md; case-study/BRIEF.md (story, numbers, shot list, mock-up ideas including the game screenshot, credits, what not to publish); case-study/stills: 1920×1080 PNGs of 12 templates in all three dialects, exported by the studio (not committed; regenerate with Export > This frame).
- Not done, by choice: a fourth dialect, going public (when it does: a clean first commit without refs/), macOS .saver, the 9 squeezes, the remaining sparse screens, the short flux plot on crowded screens.

## Round 20 (user requests 2026-11-25), done

- Done: the Head scan is a real human head. Contours measured offline from "Infinite, 3D Head Scan" by Lee Perry-Smith (CC BY 3.0, via the three.js examples): 30 slices, 16 meridians, the face profile and six landmarks, shipped as src/headData.js (15 KB). The model itself isn't shipped. Credit in Help, Credits.
- Done: dropdowns in the studio's own style (a field that opens a context-menu-style list, grouped, current ticked, keyboard), with hover preview: the Object picker swaps the element on the artboard while you hover and puts it back when you leave. It was the only native select in the UI.
- Done: Asteroid flybys (live): NASA NeoWs (demo key, every 6 h), a flyby map (Earth, the Moon's orbit, every object on its path at its real miss distance on a log scale that fits the farthest), the closest pass, a 7-day table, counts, the next one's countdown.
- Done: The Sun right now (live): NOAA SWPC's GOES SUVI 195 Å image in each dialect's treatment with a heliographic grid and the numbered sunspot regions, the X-ray flux on the flare-class scale, the class now and the 6 h peak, active regions. JPL's close-approach API and NASA SDO images can't be read from a browser (no CORS), so NeoWs and SUVI are used.
- Open: the flux plot gets short when its screen is crowded; a drawn sample Sun is used offline.

## Round 19 (user requests 2026-11-25), done

- Done: every 3D object can become any other. The inspector has one Object picker for all 22 (spacecraft, schematics, the original wireframes, the Machines, the head scan); it keeps the box, label and callouts. Reset swaps it back.
- Done: Reset put an element at the template's raw coordinates (often on the wrong screen); it now uses the box the template has on the current layout.
- Done: the remaining sparse panels. A heading the layout can't put with anything moves to the top of its screen and a filler display fills the rest of that screen with it. Screens under 12% covered: 113 at the start of round 18, now 9.
- Done: Identity check template (film group) and three new Scanners elements: ID photo (the photo in the dialect's own treatment, framed on the face, brackets and face markers from the on-device face model), Head scan (contour-slice head, profile line, landmark points, YAW/ELV readout; also in the Object picker), Match roster (records compared one by one, bars, the match picked out, IDENTITY CONFIRMED plate). Designed for Cathode's Header + 3 columns, Siren's Dashboard and Mission's 3 screens. The sample photo is the user's portfolio headshot (app/assets/sample-face.webp), at their offer.
- Proposed live screens (not built): asteroid close approaches (NASA/JPL CNEOS close-approach API), air traffic over a city (OpenSky Network), the Sun right now (NASA SDO images through each dialect's treatment), air quality (Open-Meteo), tides (NOAA), volcano alerts (USGS).

## Round 18 (user requests 2026-11-25), done

- Done: Simple view, Pick a screen. The list's scroll box clipped the cards' hover fill and outline on the left; it now has room for them.
- Done: ten new wireframe subjects in a new gallery group, Machines (src/modulesMachines.js): giant robot, work mech, spider tank, giant creature, anomaly, arcology tower, city block, rail cannon, gunship, motorbike. Original designs, each with its own motion (gait, tail, rotors, scan plane, charge on the rails) and optional callouts. Every dialect has them in the gallery. Siren's templates use them by default: Channel intro (anomaly), Incoming message (arcology), Be right back (giant robot with callouts), Mission console (work mech), Docking console (gunship, the boresight view stays), Screen wall (city block, giant creature, spider tank). Mission and Cathode keep their spacecraft. `machines.html` is a contact sheet of the models.
- Done: Siren's header plate no longer shows the template name. Each template has an in-world name (STANDBY, MAINTENANCE, METEOROLOGY...), editable with its subtitle in Advanced: Device, Wall title and Subtitle. Older saved projects get the name on load.
- Done: weather units. A Units choice on Live weather, °F and mph by default, °C and km/h. Converted in one place (scene.js inUnits); {wN.tu} and {wN.windu} print the units. Older saves have their metric labels rewritten on load.
- Done (mostly): layout switching. The self-check now also flags "dropped" (an element on no screen) and "sparse" (a screen its content barely covers). Nothing was dropped; the real fault was sparse screens: on a layout a template wasn't designed for, every designed set kept a screen of its own, so a heading or a lone logo got a whole screen. Now such a set joins a neighbouring set (a heading goes on top of what follows) when that doesn't shrink anything by much, and the freed screen gets a filler display. Screens under 12% covered: 113 → 24.
- Still open: about 15 sparse cases where no merge keeps sizes, mostly Siren's Dashboard and Main + side (one heading alone in the tall panel). Idea: give such a panel a filler display under the heading in the same set, top-aligned. Also the 9 known squeezes.

## Round 17: Siren's own layouts (user request 2026-11-25)
- [x] Siren no longer borrows Cathode's layouts. Six of its own, from the mood board: Graph wall (one panel with signed rulers down the left and along the foot), Main + side, Triad (three cut-corner plates round a hexagon hub with green links, LINK/SYNC level lists in the upper corners, after the MAGI screen), Dashboard (a tall widget, a wide one, two squares, after the phone dashboard), Windows (stacked windows with older ones showing behind, HOLD / SLOW / NORMAL / FULL status keys, one lit red, after the overlapping terminal windows and the speed panel), Status bands (three plates above and below a wide strip ruled in green, after the A.T. field screen).
- [x] Panel styles per layout rect (frame, axes, cut, stack, band) with their own content insets (`styles` and `stylePad` in devices.js).
- [x] Every template hand-laid on Siren in layouts.js: triad (channel intro, starting soon, launch watch, DSN), dashboard (stat callout, stream ending, weather, sun and moon, passes), windows (location lock, scan, mission console, docking, orrery), bands (message, station tracker, seismic, space weather, screen wall), graph wall (mission clock), main + side (be right back).
- [x] Panels never show two of the same kind at once (the switching rule), so look-alike items (two readouts, two gauges) share a panel in the band layouts.
- [x] Siren's spare displays suit small strips (title cards, waveforms, bars).
- [x] Sun and moon on Siren: the Moon is linework only (no shaded photo under it).
- [x] Orrery, every dialect: the sweep's glow is drawn in the orbit plane, so its edge stays on the arm.
- [x] Projects saved on Siren's first layouts move to the new ones on load.
- [x] Simple view step 3 fits six or seven layout tiles in two rows (smaller cards and tiles).
- [ ] Borderline squeezes on Siren layouts a template doesn't open with: boot on Status bands, weather on Windows, station tracker on Main + side (check.html, 504 combinations, 9 issues incl. the 6 Mission ones).

## Round 16: Siren, the third dialect (user request 2026-11-25)
- [x] **Siren** (tag: Loud): a late-80s/90s anime operations wall, from the user's mood board (Evangelion, Akira, Patlabor). Orange type and plates, green traces, warning red. Anton (display) and Barlow Condensed 600 (data), both open-licensed; a condensed sans fallback for Greek and symbols.
- [x] The device: one wall with titled panels (first Cathode's four layouts; replaced in Round 17), an 8 px grid. Header: title plate (title over a rule, "Operations wall 01" under it), hazard stripes, a "time since alert" clock in seconds. Foot: a signed green ruler (-11 … ±0 … +11) with a drifting cursor. A faint crosshair grid behind everything.
- [x] Templates borrowed Cathode's hand layouts at first (`borrow` in devices.js); Round 17 gave Siren its own.
- [x] Siren's own element treatments: labels in double-outlined plates, panel titles in plates across the top rule, bar gauges as segment meters (top fifth red), countdowns as a seven-segment clock with faint unlit segments, pictures as a two-ink halftone, the name plate with a bar and hazard stripes, title cards boxed in a plate, readout labels over a ticked ruler.
- [x] Motion: elements blink on twice, the way a warning comes up. Surface: film, not a tube: hot orange glow, a little smear, grain, color fringe, vignette.
- [x] Scheme (Siren's color option, like Cathode's phosphor): Orange, Alert red, Green, Magenta. It tints the glow too, in the studio and the ambient player.
- [x] Device rules moved out of id checks: snap grid, one display vs screens, pane padding and title room, borrow, `tintOf` for the color option. NEW-DIALECT.md documents them.
- [x] Projects saved before Siren existed get Siren's device and the template's own Siren layout when they load.
- [x] Simple view step 3: the three look cards sit in a row; layout and color option side by side; fits without scrolling at 1782×965.
- [x] Checks: check.html, 462 combinations across three dialects, Siren clean (the 6 known Mission squeezes remain); audit.html, every Siren control changes something except the same toggles that do nothing on the other dialects (typing, rule, wrap, sky tracks).
- [x] Fixed on the way: a picture's treatment cache ignored the phosphor, so changing Cathode's phosphor left dropped photos in the old color.
- [ ] Not yet: refresh the "Made with HUD Studio" showcase page (it shows Mission and Cathode only); a second new dialect if wanted.

## Round 15 (user request 2026-11-24)
- [x] Typography pass: one family at normal width for words, mono only for numbers; three sizes (15 / 13 / 12) and two weights; section headings small semibold sentence case (no capitals, tracking or wide cut); words that were in mono (save state, artboard name, inspector id, drop hint, dialect tags, export line) back in the sans. Help panel: one card for the open template without dialect tags, plain step numbers, steady FAQ weight. Dialect tags hidden in the deck and dock.
- [x] Alignment, Simple view: image drops are labelled fields (label on the line of the other labels, box from the first input's top to the last one's bottom); thumbnails, group heads and dialect cards line up with the step titles' left edge and the first row's top.
- [x] Alignment, Advanced: one 24px gutter on every outer edge (top bar, library tabs, template list, gallery groups, layers, right panel, play bar, dialect dock), measured in the browser; hover fills bleed outward so the content sits on the gutter; the right panel's title band matches the artboard bar beside it.

## Round 14 (user request 2026-11-24)
- [x] Help button right of "Made with HUD Studio": a panel slides in from the right (scrim click, Esc or ✕ slides it out), shows the open template with what it's good for, a quick start, the tour, an FAQ accordion (what it is, who it's for, uses, export, dialects, switching, live data, privacy, simple vs advanced, commercial use) and the shortcuts.
- [x] Advanced top bar spans the full width like Simple (the right panel no longer pushes it left). Help is a labelled button; "Made with HUD Studio" moved from the top bar into the help panel as a card.
- [x] Next with more budget: 1 or 2 new dialects (Siren done 2026-11-25, see Round 16), then refresh the "Made with HUD Studio" showcase page (still open).

## Round 13 (user feedback 2026-11-25), done 2026-11-25
- [x] Switching on every layout: every screen gets something to take turns with (spare screens two ambient displays; a screen with one template display gets an ambient alternate). Default pace: Now and then where the template's displays already take turns or a wall has spare screens; Never where the template fits, so it stays as designed until a pace is picked. A picked pace is kept. Opening a template runs the same pass.
- [x] Gallery elements that need data the template doesn't load (weather card etc.) draw from the source's sample.
- [x] A press on the artboard clears any stuck hover preview (gallery ghost, layout or dialect preview), the likely cause of drags that didn't move. Not reproduced by hand.
- [x] New layout list: no console variants.
- [x] One focus ring on fields (the browser's own ring on the inner text box was doubling it); drop zone hover is a fill.
- [x] Artboard toolbar uses the UI's own surfaces; toggles are a fill with an accent icon, no underline.
- [x] Colour: one signal orange in both modes; live lamps in phosphor green.

## How layouts work now (2026-11-25)

Every screen a template was designed with is a **set**: elements that are always shown together. Switching layout never squeezes sets together:
- **More sets than screens:** screens take turns. Set k lives on screen k % n. Each screen holds a set for its own hold to 2× hold seconds (Device > Switching: Never, Rarely 150 s, Now and then 60 s (default), Often 25 s), irregularly, with a quick CRT collapse; nothing switches in the first 20 s. A switching screen skips any display of the same kind another screen is showing, so two alike never show at once; title cards never clash (`turns` in devices.js).
- **More screens than sets:** each spare screen gets one quiet ambient display (`SPARES` in project.js). They are replaced on every layout change.
- **Selecting** an element (canvas or Layers) brings its set up on its screen while it is selected.
- Elements you add yourself belong to no set and always show.
- Screen wall has 24 sets on 8 screens (three each). Title cards take a list of words and pick a new one, with a made-up code, each time they come up.

To do: a small "1/2" indicator and next/previous on a screen that takes turns; keep hand-placed boxes on layout switch.

Wall: 8 screens is the maximum. Variety comes from more displays (step 3 of the master plan), never more screens.

## Mission pass (2026-11-25)

Done:
- Defaults: flat mid-tone glass, white ink and lines, thin Azeret Mono data type with I for 1, softer bloom, console off by default.
- Wall of 4 and Wall of 8 layouts; Title card and Number table elements; Screen wall template.
- Mission templates leave out lamps and data streams (`layout.quiet` in dialects.js); they stay in the gallery.
- Dense elements shrink their type when placed small (`scaleText`); DSN collisions fixed.

Next for Mission:
- A polar plot element with degree ring and labels (reference: the AE-35 screen), and an orbit chart in the film's style (thin ellipses, lettered points, × marks).
- A notation generator: code lines like "REG(9907);(36)" built from live numbers, used by the title card, table note and labels.
- Rotate: each wall screen cycles through a few elements (screensaver).
- Recheck crowded side screens: Scan, Incoming message, Live weather.
- The moon as linework, and the craft redesign (below).

## Next session, in this order

1. (Done 2026-11-24. Rule: ink is always lighter than the glass. Light glass is deepened, keeping its hue, by `readableFace()` in `modules.js`: 7:1 for text and 3.5:1 for dim lines. Glass that already reads is untouched. Still to do: check photo and duotone elements on deepened glass.) **Ink contrast on light glass (Mission).** On rose and other light glass, light text and UI are unreadable (for example the Location lock radar), and glow makes it worse. Make it systemic: work out each glass's luminance and pick ink, and cap glow, so every element keeps at least 4.5:1 for text and 3:1 for lines on every glass.
2. **An automatic self-check across every permutation:** template × device layout × console × glass × dialect. Extend `app/sheet.html` and `app/audit.html` to flag overlapping elements, elements stretched from their shape, text cut off, and low contrast, so nobody has to look at each combination by hand. Run it before every commit and before adding new dialects.
3. (Done 2026-11-24.) Callout lines attach to the label side nearest the target. Still open: anchors that land on hidden parts of the model.
4. Cathode "Fill" backdrop.
5. The moon as wireframe linework.
6. Retro-futuristic craft redesign.

Done 2026-11-24: in flowed layouts, pictures, maps and plots stay within 1.2× of their designed shape (`STRETCH` in `devices.js`); text, tables and similar still fill their space. The Seismic monitor map no longer goes thin.

## Bugs

- **Callout leader lines cross under their label.** The line sometimes leaves from the label's left edge and runs to a point to the right of it, so it crosses under the text. It should attach to the label's side nearest the target: the right edge when the target is to the right, the left edge when it's to the left, and the top or bottom when the target is mostly above or below. The line should never pass behind the label.
- **Callout anchors** (the line from a point on the station or globe to its label) sometimes land on an empty or hidden part of the model. Pick anchors that are visible from the current view, and hide a callout while its anchor is behind the model.
- Layout switching: fixed. It now re-flows from the template's own design, and merged screens become columns. Elements you placed by hand are reset when you change layout (Ctrl+Z undoes it). Later: keep hand-placed boxes.
- (Done 2026-11-24: the artboard area keeps at least 380 px.) **The Simple panel handle** could make the artboard quite small at its maximum. Consider keeping the artboard at least 360 px tall.

## UI polish

- Run a pass over every element's inspector for labels that don't fit. Long option names now switch to a stacked list, but labels and values elsewhere haven't been checked.
- Advanced: more space in the left panel (template list, gallery tiles) to match the inspector.
- The backdrop: offer a tighter housing margin so the screens fill more of the artboard.

## Wish list

- **Retro-futuristic spacecraft.** The capsule, deep space probe and lunar lander look like real Cold War hardware. Redesign them as original sci-fi craft in the spirit of late-60s to 80s film design (long modular hulls, habitat rings, pods, radiator fins). Keep the wheel stations and the interplanetary ship, which already fit. Original designs only.
- **Moon in the Mission style.** The moon is a photo and doesn't match the wireframe look. Draw it accurately (real maria and major craters, correct phase) as vector linework: contour rings for craters, hatched maria, and a terminator line.
- **Backdrop options.** Mission: keep the metal housing, and add a tighter margin option. Cathode: the tube floats in black, which reads oddly. Options: (a) a terminal bezel and case around the tube, (b) "Fill": the tube fills the whole artboard (best for wallpapers and screensavers), (c) black. Probably default Cathode to Fill.
- **Real screensavers.** Windows: a .scr is just an .exe. Wrap the ambient page in a small WebView2 or Electron shell renamed .scr (it handles /s to run, /c for settings, /p for preview). Mac: a .saver bundle built around WKWebView. Both are doable as packaging work, but they need a build step and code signing (Mac) or a SmartScreen warning (Windows). Until then, use Lively Wallpaper or Wallpaper Engine (Windows) or Plash (Mac) with the Wallpaper link.
- (Done 2026-11-24: a "Back to the studio" button appears on mouse move.) **Ambient discoverability.** Show a small "Esc to return to the studio" hint for a few seconds, and an on-screen exit button when the mouse moves.

- Resize and split screens on the artboard, within the device's rules.
- A hand pass on each template's device layouts, especially Cathode's sparse panes.
- Cold-cache incognito check from GRAPHICS-PERFORMANCE-STANDARDS.md.
- Update `sheet.html`, SPEC.md and DESIGN-SYSTEM.md for this round's changes: 16/32 grid, borderless screens, resizable Simple panel.

## Names

- **Templates:** finished screens (Launch watch, Docking console).
- **Elements:** the individual items in the Gallery that you add to a screen (Docking alignment, Ring gauge, Scan). Each one has its own settings in the inspector.

## Before adding new dialects (suggested 2026-11-24)

- **Dialect contract.** One file per dialect that declares its device and layouts, palette and ink rules, the controls it supports, per-element variants, and its power-on behaviour. Today these are spread across dialects.js, devices.js, layouts.js and scene.js.
- **Every template's layout per device in one place,** with a fallback that flows reading order into any device, so a new dialect works on day one without hand layouts.
- **The self-check page** (top of this list) runs every template × layout × glass × dialect and flags overlap, stretching, cut-off text and contrast below the floor. A new dialect has to pass it before it ships.
- **Shared rules that are already systemic:** the stretch cap (devices.js), readable glass (readableFace), and the controls-only-where-they-apply list. Keep new fixes in this form, not per template.
- **A first-run walkthrough of the hard parts:** templates vs elements, screens vs backdrop, layouts.
- **Keep hand-placed boxes on layout switch** (today the template's design wins; Ctrl+Z undoes it).

## Timeline rethink (user feedback 2026-11-24, do early next session)

The user's point, which is right: these screens power on, build in about 1–3 s, and then stay live. Nobody needs to edit a multi-track timeline, and looping power on/off makes no sense for wallpapers, stream screens or ambient use.
- **Hold live is the default for every template.** After the build, the screen stays on and keeps animating forever.
- **"Play once" (power on, hold, power off) is an export option only,** for video clips such as an intro, an outro or a lower third that has to end. No looping power cycles in the studio.
- **Replace the lanes with a small "Build" control:** speed (fast / normal / slow) and order (top to bottom, screen by screen, all at once). Each element gets a "Starts at" number in its inspector for the rare tweak.
- **The play bar shrinks to:** replay the power-on, pause, and the beat strip only if the template has narrative beats.
- If any per-element timing stays visible, it must be editable: drag a bar, or type the value.
- **Holding live has to stay interesting.** Elements with a narrative (Docking alignment and the docking console: approach, align, dock) need their own idle cycle when held live, for example dock, hold, undock, back off, approach again, forever. Elements that only spin or scroll (wireframes, terrain) just keep going. Each element declares its hold behaviour: `spin`, `cycle` (with its own loop of beats), or `static`.
