# HUD Studio screensaver (Windows)

`HUD Studio.scr` plays any HUD Studio screen full screen as your screensaver. It holds live, so clocks, data and switching screens keep running.

## Install

1. `HUD Studio.scr` comes ready-made. If you change `HudScreensaver.cs`, run `build.cmd` to rebuild it with the C# compiler built into Windows. Nothing is downloaded.
2. Right-click `HUD Studio.scr` and choose **Install**. Windows opens the screensaver settings with it selected.
3. To pick the screen it shows, click **Settings…** there:
   1. In the studio, set the screen up the way you want it.
   2. Click **Wallpaper and OBS** and copy the link.
   3. Paste the link into the box.

Keep the .scr inside the HUD Studio folder: it plays the files from `app` next to it. If you move it, add a line `root=D:\path\to\HUD Studio\app` to `hud-screensaver.txt`, next to the .scr.

## How it works

- **Running:** the .scr starts a small web server for the `app` folder. It only answers requests from this computer, on a random port. It then opens `ambient.html` full screen in Edge, or in Chrome if Edge isn't installed. It closes on the first key, click or real mouse move.
- **Browser profile:** the browser uses a separate, temporary profile, so your own tabs and sign-ins are never touched.
- **Settings:** the screen you pick is saved in `hud-screensaver.txt`.
- **Preview:** the small preview in Windows Settings stays blank.
- **Online parts:** live data and the fonts load from the internet. Without a connection, the screens show sample data and fallback fonts.

macOS (.saver) isn't built yet.
