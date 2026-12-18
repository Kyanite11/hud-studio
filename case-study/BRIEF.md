# HUD Studio: case-study brief

A hand-off for whoever builds the portfolio case study, which is planned for a separate chat. It covers what the product is, who it's for and why it exists, what's worth showing and how to capture it, and what not to publish.

## In one line

HUD Studio is a browser studio for making animated sci-fi screens, the kind seen on spaceship monitors in films. You pick a template, type your words, choose a look and export. Live screens pull real data and run forever as a wallpaper, a stream source or a screensaver.

## The problem and the audience

- **The gap.** Fictional interfaces ("FUI") are everywhere in film and games. Making one still means hiring a motion studio or spending days in After Effects. A YouTuber who wants a sci-fi intro, or a streamer who wants a "starting soon" screen that looks like a ship's console, has no good tool for it.
- **Who it's for:** video makers, streamers, indie filmmakers and game developers. It also suits anyone who wants a good-looking live display on a spare monitor.
- **What they get:** a finished, art-directed screen in minutes, which they can edit and export. Some of the ways people use it:
  - Video intros and title cards.
  - Stream scenes: starting soon, be right back, ending, a lower third.
  - Prop screens for a film set or a game.
  - Live dashboards: weather, the space station, launches, earthquakes, asteroids, the Sun.

## What makes it more than a toy (the product-design story)

1. **Dialects, not themes.** Each look is a whole visual language with its own hardware.
   - **Mission** (restrained): calm 2001-style glass screens in a metal console.
   - **Cathode** (heavy): one green-phosphor terminal tube divided into ruled panes.
   - **Siren** (loud): a late-80s anime operations wall with orange plates, hazard stripes and seven-segment clocks.

   Switching dialect re-lays the same content onto different hardware. It doesn't just recolour it. This is the signature moment of the product.
2. **Content, not positions.** Templates store what's on the screen, and each device decides where it goes. Change from 1 screen to a wall of 8, and the content re-flows, takes turns on screens with a quick CRT switch, or fills spare screens with ambient displays. It never squeezes.
3. **Hold live by default.** Screens power on like CRTs (a dot, a line, then the raster) and build in a couple of seconds. Then they stay alive forever, with motion that keeps going: the docking view approaches, docks, undocks and loops. A video export can play once and power off.
4. **Two levels of control:**
   - **Simple:** three steps (template, words, look).
   - **Advanced:** the full studio, with a gallery of 50+ elements, layers, drag and resize, an inspector, build timing, grid, snapping and undo.
5. **Hover to preview everything.** Hovering a dialect, a layout or a 3D object in the picker shows it on the artboard. Moving away puts the original back.
6. **Real data, honestly drawn.** Twelve live templates use public feeds:

   | Screen | Source | Refresh |
   |---|---|---|
   | Weather | Open-Meteo | every 10 minutes |
   | The station | wheretheiss.at | continuous |
   | Launches | The Space Devs (Launch Library 2) | periodic |
   | Earthquakes | USGS | periodic |
   | Deep Space Network | NASA DSN Now | live |
   | Satellite passes | CelesTrak | periodic |
   | Space weather | NOAA SWPC (Kp, aurora, solar wind) | periodic |
   | Asteroids | NASA NeoWs | every 6 hours |
   | The Sun | NOAA GOES SUVI images and X-ray flux | every 10 minutes |

   The Sun, Moon and planets are computed for the viewer's location. When a feed can't be reached, sample data stands in.
7. **On-device vision.** The Identity check runs a face-landmark model in the browser. It frames the photo on the face, places markers, and runs a "match" against a roster. Nothing is uploaded.
8. **Built to hold up:**
   - A self-check page renders every template × dialect × layout (576 combinations). It flags overlap, stretching, cut-off text, low contrast, empty screens and drift.
   - The graphics follow a written performance standard: one WebGL context, contexts released when hidden, shaders written for Windows.
   - Original designs only, and open-licensed fonts only.

## Numbers

- 25 templates, 12 of them live.
- 3 dialects, about 20 device layouts, 50+ elements and 22 swappable 3D wireframe objects:
  - Spacecraft, schematics and wireframes.
  - Machines: a giant robot, a work mech, a spider tank, a kaiju, an arcology, a city block, a rail cannon, a gunship and a motorbike.
  - A real head scan.
- Exports:
  - WebM video and PNG, both optionally with a transparent background.
  - A Windows screensaver (.scr).
  - A link that plays the screen full screen with no interface, usable as an OBS browser source or a wallpaper.
- Plain ES modules with no build step. three.js is the only library.

## Show, don't tell: what to capture

### Ready-made stills

`case-study/stills/` holds 1920×1080 PNGs of 12 templates in all three dialects (`{template}-{dialect}.png`). They are exported by the studio itself.
- `case-study/contact-sheet.jpg` shows all 36 at a glance. `case-study/dialects-console.jpg` is the Mission console in all three dialects side by side.
- A grid of the same template in Mission, Cathode and Siren is the strongest single image. Good choices are `console-*`, `sun-*` and `idcheck-*`.
- Regenerate them by opening the studio, picking a template and dialect, then using Export > This frame.

### Screen recordings (record at 1920×1080, 60 fps)

Start the dev server first (see the end of this brief). Every link below uses `127.0.0.1:5179`. For a clean full-screen recording of any screen, open:

`ambient.html?template=ID&dialect=mission|cathode|siren&quiet&fps=60`

Then press F for full screen.

Template IDs: boot, readout, location, scan, message, lowerthird, soon, brb, ending, console, idcheck, docking, weather, iss, launches, sky, quakes, mclock, dsn, orrery, spacewx, passes, asteroids, sun, wall.

**Shot list, roughly in order of impact:**

1. **The dialect switch.** In the studio (Advanced, `index.html?view=advanced&template=console`), hover over the dialect chips under the artboard, then click through Mission, Cathode and Siren. The same screen becomes three different machines.
2. **Power-on.** Any template in ambient, recorded from the first frame: the CRT dot, the line, the raster, the build.
3. **Layout change.** In Advanced, go from 1 screen to Wall of 8 on Screen wall (`template=wall`) and watch the content re-flow and take turns.
4. **Identity check** (`idcheck`) in Cathode and Siren: the dithered photo, the face markers, the head scan turning, IDENTITY CONFIRMED.
5. **The Sun right now** (`sun`) in Siren and Cathode. It's live, so note the date it was recorded.
6. **Asteroid flybys** (`asteroids`): this week's real objects on their paths.
7. **Object picker hover preview.** Select a 3D wireframe and hover down the Object list. The artboard swaps live: mech, kaiju, arcology, gunship.
8. **Docking console** (`docking`), held live: approach, dock, undock, loop.
9. **Simple view.** Three steps, typing a name, and the screen updating as you type.
10. **On a phone.** `index.html` on a phone is Simple view as an app: the live screen pinned on top, tabs for Screen, Words and Look, and Export. Typing a name on a phone and watching the screen change is a good short clip.

### "What is it for": in-context mock-ups

`app/showcase.html` is no longer linked from the app. It's kept as a source for mock-ups and renders six live scenes:
- A channel intro inside a video player.
- "Starting soon" on a stream, with mock chat.
- A Siren console on a film set (letterboxed, with slate).
- Weather as a desktop wallpaper.
- The station tracker as a wallpaper.
- A seismic monitor on a second monitor at a desk.

Record its sections directly. They answer the question "what is this actually for" at a glance.

**More mock-up ideas for the case study:**
- **In a game.** Take a screenshot from a space-station game scene and put HUD Studio screens on its monitors. Two ways to do it:
  - Export a PNG or WebM from the studio with a transparent background. Then place it on each monitor with a perspective warp, in an editor or After Effects. On a web page, CSS `transform: matrix3d(...)` over the screenshot does the same.
  - For a live version, put an `<iframe>` of the ambient link on the screenshot's monitor with the same transform.

  Siren and Mission suit a station interior. Cathode suits an engineering or terminal room.
- **OBS.** A real OBS window with the ambient link as a browser source, beside a webcam frame.
- **Desk.** A real photo of a second monitor running a live screen.

### Art direction for the case study page

- Dark page. Let the screens supply the colour (teal glass, phosphor green, orange). Don't add accent colours of your own.
- The type should be quiet and neutral so the screens carry the mood. The studio UI uses Archivo, with Michroma for the wordmark.
- Use big, full-bleed screen moments, separated by short paragraphs. Show the three dialects side by side at least once.
- Show the studio UI too: Advanced view with the gallery, artboard and inspector. That proves it's a real product, not a set of renders. The studio opens in light mode (cool gray, signal orange); the sun and moon toggle in the top bar switches to dark, which can sit better on a dark case-study page. The artboard and its strip stay dark in both.
- Captions should say what the viewer is seeing and what's real ("live NOAA data, recorded 25 Nov 2026").

## Credits (must appear somewhere)

- **Head scan:** contours measured from "Infinite, 3D Head Scan" by Lee Perry-Smith, CC BY 3.0. Attribution is required.
- **Moon:** NASA LRO / LROC colour map, public domain.
- **Data:**
  - Asteroids: NASA NeoWs (JPL CNEOS).
  - Sun images and X-ray flux: NOAA SWPC, GOES SUVI.
  - Weather: Open-Meteo.
  - Earthquakes: USGS.
  - Launches: The Space Devs.
  - Deep Space Network: NASA DSN Now.
  - Satellites: CelesTrak.
  - Station position: wheretheiss.at.
- **Fonts:** Google Fonts, SIL Open Font License.

## Don't publish

- `refs/`: the mood-board screenshots (2001, Evangelion and others). They're for reference only and must never go public.
- `app/assets/sample-face.webp` is the author's own headshot. It's fine to show in the case study, but it's the author's call before the repo goes public.
- The repo is public (https://github.com/Kyanite11/hud-studio). `refs/` is in `.gitignore` and isn't in its history. Keep it that way.

## Running it locally

```powershell
python tools/serve.py 5179 app
```

Then open `http://127.0.0.1:5179/`. There's no build step.

To host a live demo, copy the `app/` folder to any static host, for example under `/hud-studio/` on the portfolio site. The asteroid screen uses NASA's shared demo key, which is rate-limited. Busy traffic may push it onto sample data.

## Timeline

Built from 23 to 25 November 2026 over about 20 rounds of feedback and 80 commits, as a design-led collaboration with Claude Code. `NIGHT-LOG.md` and `TODO.md` record every round.
