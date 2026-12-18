# HUD Studio

A browser studio for animated sci-fi screens: the glass monitors of 1960s space films, a green phosphor terminal, and a loud anime operations wall. Pick a template, type your words, choose a look, and export a video or run it live as a wallpaper, a stream source, or a screensaver.

**[Try it live at stefantilke.com/lab/hud-studio](https://stefantilke.com/lab/hud-studio/)**

![One template, Mission console, in the three dialects: Mission, Cathode and Siren](case-study/dialects-console.jpg)

## What's inside

- **25 templates:** video intros, title cards, stream scenes, prop consoles, an identity check, and 12 live screens. The live screens use real data: weather, the space station, launches, earthquakes, the Deep Space Network, satellite passes, space weather, asteroid flybys, and the Sun.
- **Three dialects.** Each one is a whole visual language with its own hardware, not just a color theme:
  - **Mission:** calm glass screens in a metal console.
  - **Cathode:** one green-phosphor tube split into ruled panes.
  - **Siren:** an orange-and-green operations wall.

  Switching dialect re-lays the same content onto the other device.
- **Layouts:** from one screen to a wall of eight. Content re-flows, takes turns, or fills spare screens without squeezing.
- **Simple and Advanced views:** Simple is three steps. Advanced is the full studio, with a gallery of 50+ elements, layers, an inspector, hover previews, grid, snapping, and undo.
- **Export:**
  - WebM and PNG, optionally with a transparent background.
  - A Windows screensaver.
  - A link that plays the screen full screen with no interface, for OBS or a wallpaper.
- **Phones** get Simple view as an app: the live screen on top, then tabs to pick a screen, type your words, choose a look, and export. Advanced is desktop only.

## Run locally

```powershell
python tools/serve.py 5179 app
```

Open `http://127.0.0.1:5179/`. There is no build step: plain ES modules with Three.js vendored.

Useful pages:

| Page | What it does |
|---|---|
| `app/ambient.html?template=sun&dialect=siren` | One screen, full screen, no interface. |
| `app/check.html` | Self-check of every template x dialect x layout. Run it before committing. |
| `app/showcase.html` | Screens shown in use: a video player, a stream, a film set, wallpapers, a second monitor. |
| `app/machines.html` | Contact sheet of the 3D wireframes. |

## Docs

| File | What it covers |
|---|---|
| [SPEC.md](SPEC.md) | How it works. |
| [design/DESIGN-SYSTEM.md](design/DESIGN-SYSTEM.md) | The studio UI and the believability rules for screens. |
| [NEW-DIALECT.md](NEW-DIALECT.md) | The contract for adding a dialect. |
| [TODO.md](TODO.md) | Open items. |
| [NIGHT-LOG.md](NIGHT-LOG.md) | Build history. |
| [case-study/BRIEF.md](case-study/BRIEF.md) | Case-study overview and shot list. |

## Credits

- **Head scan:** contours measured from "Infinite, 3D Head Scan" by Lee Perry-Smith, CC BY 3.0.
- **Moon:** NASA LRO / LROC color map, public domain.
- **Data:**
  - Asteroids: NASA NeoWs.
  - Sun images and X-ray flux: NOAA SWPC, GOES SUVI.
  - Weather: Open-Meteo.
  - Earthquakes: USGS.
  - Station position: wheretheiss.at.
  - Launches: The Space Devs.
  - Deep Space Network: NASA.
  - Satellites: CelesTrak.
- **Fonts:** Google Fonts, SIL Open Font License.

## License

MIT License. See [LICENSE](LICENSE).

Designed and directed by [Stefan Tilke](https://stefantilke.com), built with Claude Code.
