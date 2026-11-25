# HUD Studio screensaver (Windows)

`HUD Studio.scr` plays any HUD Studio screen full screen as your screensaver. It holds live, so clocks, data and switching screens keep running.

## Getting one (anyone using the studio)

Click **Screensaver** in the studio's top bar.
- **Windows:** **Download for Windows** gives a .scr already set up with the screen on the artboard. Right-click it and choose **Install**.
- **Mac:** a macOS screensaver has to be a signed bundle built on a Mac, so the studio uses the free, open-source WebViewScreenSaver instead. Install it, then paste the screen's link into its Options.

The download is one prebuilt program, `app/assets/hud-studio.scr`. The studio appends the screen's link to the end of the file, and the program reads it from there.
- **Hosted studio:** the screensaver plays the hosted link.
- **Studio run on this computer:** the screensaver plays from the studio, so the studio must be running.

## Using the copy in this folder

1. `HUD Studio.scr` comes ready-made. If you change `HudScreensaver.cs`, run `build.cmd`. It rebuilds the .scr with the C# compiler built into Windows (nothing is downloaded) and copies it to `app/assets`.
2. Right-click `HUD Studio.scr` and choose **Install**.
3. Click **Settings…** in the screensaver settings and paste a link from **Wallpaper and OBS**.

This copy plays the files in `app` through its own small local server, so it works without the studio running.

## How it works

- **Running:** the .scr starts a small web server for the `app` folder. It only answers requests from this computer, on a random port. It then opens `ambient.html` full screen in Edge, or in Chrome if Edge isn't installed. It closes on the first key, click or real mouse move.
- **Browser profile:** the browser uses a separate, temporary profile, so your own tabs and sign-ins are never touched.
- **Settings:** the screen you pick is saved in `hud-screensaver.txt`.
- **Preview:** the small preview in Windows Settings stays blank.
- **Online parts:** live data and the fonts load from the internet. Without a connection, the screens show sample data and fallback fonts.

macOS (.saver) isn't built yet.
