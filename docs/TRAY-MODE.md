# Tray during races (v1.5.2)

Apex Coach can minimise to the system tray while an Assetto Corsa race runs, then reopen on your results when it finishes. The point is memory: destroying the `BrowserWindow` ends the renderer process (React, Three.js, the career store), which hiding a window does not.

## Settings (Settings → Career · Performance)

| Option | Default | Setting key |
|---|---|---|
| Minimise to tray during races | on | `trayDuringRaces` |
| Reopen when the race finishes | on | `trayReopen` |

Never shown on career screens. With "Reopen" off, the tray stays after the race (status "Race finished — results are ready") and results wait until you choose **Show Apex Coach**.

## What happens

1. Every launch (career race/stage, try-out, benchmark, rival, challenge, hot lap and any later series that uses it) goes through the one `ac:launch` handler in `src/main/index.ts`. After AC/Content Manager has been started, `RaceTray.begin()` (src/main/raceTray.ts) runs.
2. It asks the renderer for a snapshot (route, Career tab and selection, "waiting for AC" marker, grid plans, whether the Continue/Load/New screen was passed), waits for in-flight career saves, stores the window bounds and maximised state, shows the tray icon and **destroys the window**. The record is also written to `<data>/tray-race.json`.
3. Tray menu: **Show Apex Coach**, a disabled **Race in progress — <label>** line, **Quit**.
4. While away, renderer-bound events are held by `src/shared/trayMode.ts` `EventQueue`: laps, restart signals and the AC result are queued; `sessions:changed`/`progress:changed` are coalesced; live UI streams (frames, status, callouts, progress bars) are dropped.
5. The AC-exit watcher (`waitForResult`, main process) is untouched. When it reports (`race_out.json` and/or AC exiting), the tray resumes paused work, recreates the window at the saved bounds (checked against the current monitors), brings it to the front, and the renderer applies the snapshot, goes to the landing screen, and tells main it is ready. Main then replays the queue in order, with the AC result last, through the existing listeners — so career settlement is the same code path as before.

Landing screen (`landingFor`): result in hand → Race weekend tab on that round (weekend/stage), Try-out tab (try-out/benchmark), Rivals (challenges); no result (AC crashed/closed early) → the screen you left, with the existing crash prompt; never an unknown route.

## What is NOT paused (telemetry capture)

The telemetry manager, shared-memory/UDP adapters, `LapRecorder`, `store.saveSession`, process detection and the 5 s driving-time flush all keep running. Laps and sessions are saved in the main process (`src/main/telemetry/wiring.ts`, the same function the app uses); nothing on that path touches the renderer. Static test guards enforce no `webContents`/`ipcMain`/`BrowserWindow` in `src/main/telemetry`, `storage.ts` and `shared/recorder.ts`.

Paused in tray mode (registered with `raceTray.registerHook`, re-resumed on return): the 1 s `telemetry:status` broadcast, the AC content-folder watchers, and the Kokoro TTS worker (a model process; restarted on return). Other branches (e.g. `voiceover`) can register their own hooks with `raceTray.registerHook({ name, pause, resume })`; nothing else needs to change.

## Edge cases

- AC crashes / closed early / no matching result: reopens on the screen you came from (or Race weekend if a session was live); the crash prompt still gets its `ac:result`.
- **Show Apex Coach** mid-race: a light window (`?mode=peek`, a ~2 kB chunk — no Career/3D/narration code) shows the race label and elapsed time. Closing it returns to tray mode. If the race ends while it is open it is replaced by the full window.
- **Quit** from the tray mid-race: the hand-off record (screen, queued laps/restarts) stays on disk; sessions are flushed by the normal quit path. On the next start `recover()` reads `race_out.json` (or notes there is none), replays the queue and opens on the right screen; if AC is still running it watches again and delivers the result live.
- Tray unavailable, or the renderer cannot report its state: the window is kept and nothing is hidden; queued events are replayed to it.
- Fixture launches and `APEX_SCREENSHOT=1` runs never go to the tray. Launch cancelled during hand-off ends the race. Renderer crash handling is unchanged.
- Closing the last window no longer quits the app while a race is held (`window-all-closed` guard); a normal close still quits.
- A saved window on an unplugged monitor is centred on a visible work area (`fitBounds`).

## Known limits

- Career settlement runs in the renderer's career engine, so it happens on reopen (queued), not while the window is gone. With "Reopen" off it waits until you click Show. Lap recording is unaffected.
- Not tested against real Content Manager/AC or on Windows (see below). The tray icon itself cannot be displayed under Xvfb; the native menu built from the same template was popped up instead.
- The renderer's narration re-announces the screen on reopen.

## Measurements (honest numbers)

`scripts/tray-measure.mjs` drives the BUILT app under Xvfb with a FIXTURE AC (`src/main/trayHarness.ts`, enabled only with `APEX_TRAY_HARNESS=1`). It samples `app.getAppMetrics()`, `process.getProcessMemoryInfo()` and Linux PSS (`/proc/<pid>/smaps_rollup`) over the whole process tree, 5 samples per state, with the window on Career → Race weekend. **Linux, software GL (SwiftShader), Electron 45, no VR, no AC.** The GPU process here is software rendering and is much larger than on a real GPU; Windows numbers will differ. `privateBytes` is not reported by Electron on Linux (0), so PSS and working set are used.

Three full runs (total PSS, MB): before 583 / 579 / 619, during tray 422 / 374 / 407 (**−28% / −35% / −34%**); total working set 909 / 902 / 940 → 662 / 612 / 645 (−27% / −32% / −31%). Processes 4 → 3. After reopen 565 / 564 / 572. Light window mid-race 286 / 286 / 289.
Breakdown (PSS, MB, runs 1–3): renderer ("Tab") 109/108/108 → gone; GPU process 369/364/405 → 308/257/292 (it shrinks but does not go away); main process 85/86/86 → 94/95/95 (slightly up: queue, tray, held state). Hand-off took 218–276 ms after launch returned; reopen 410–443 ms. Raw data: `screenshots-tray/measurements-run{1,2,3}.json`.

Tests: `tests/tray-mode.test.ts` (31: queue, landing, bounds, RaceTray flows with fakes, source guards) and `tests/tray-capture.test.ts` (real TelemetryManager + wiring + storage with the window destroyed; compared byte for byte with a window-open control run).
Harness scenarios verified in the built app: finish → reopen at saved bounds on the Race weekend tab, acLaunch matched; crash → reopens on a sensible screen; setting off → window stays; Show → light window → close → back to tray; quit mid-race → restart → result settled and record removed.
