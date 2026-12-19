# Apex Career Sim 1.5.38

Liam's startup intro video now plays on every cold start while the app loads in the background, then the dashboard opens in windowed fullscreen. This is a test build (Phase 1).

## Startup intro video (made by Liam Gate)

- On a cold start a dark, borderless splash window opens in the centre of the main screen and plays Liam's 10.5-second intro, with sound.
- While it plays, the app does all its normal start-up work behind it: loading the career and saves, configuring telemetry, checking companion apps and hardware (Content Manager, Crew Chief, T300), and loading the dashboard in a hidden window.
- A status line along the bottom shows progress ("Starting Apex Career Sim & configuring telemetry…", then "Loading your career and saves…", "Configuring telemetry…", "Checking companion apps & hardware…", "Preparing your dashboard…" and "Ready").
- **Press Esc or click to skip.** If you skip before start-up has finished, the splash shows "Finishing start-up…" and hands over as soon as the app is ready.
- The hand-off waits for both the video to finish and the app to be ready. The splash then closes and the dashboard appears in windowed fullscreen: the same borderless window that fills the screen as before, not exclusive fullscreen, so Alt-Tab, VR and tray mode work as normal.
- The menu soundtrack, the narrator greeting and screen narration wait until the dashboard appears, so nothing plays over the intro.
- Start-up can never hang. If the video can't play, it is treated as finished. If it never reports an end, it counts as finished after 16 seconds. If the app isn't ready after 30 seconds, the dashboard is shown anyway.
- The intro plays only on a cold start. It never plays when the app reopens after a race in tray mode, and never for the mid-race window.
- **Settings → General → Play startup intro video** (on by default) turns it off. With **Reduce motion** on, a still launch card is shown while the app loads instead of the video.

## Technical

- Liam's original clip was HEVC (H.265), which Windows can't play without a paid codec extension. It was converted to VP9 + Opus WebM: 1920×1080, 30 fps, 10.48 s, about 26 MB (`resources/startup/intro.webm`).
- The video ships in the installer as an app resource (`resources/startup`) and is served by the app's own `apexmedia://` address, with byte-range support. The content security policy allows it.
- The Windows build check now fails if the intro is missing from the packaged app.
- New tests: `tests/startup-video-1538.test.ts` (start-up coordinator, cold start only, settings, audio gating, windowed-fullscreen reveal, the WebM asset and packaging).
