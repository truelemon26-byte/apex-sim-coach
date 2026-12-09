# Apex Sim Coach

**Zero to pro sim racing driver in 12 months.** A desktop app that reads live telemetry from your sim, records every lap, breaks each session down corner by corner, and coaches you with specific advice based on the data. A 48-week programme with drills that are checked automatically keeps you progressing.

![Dashboard](screenshots-final/01-dashboard.png)

| | |
|---|---|
| ![Lap analysis](screenshots-final/02-lap-analysis.png) | ![Coach](screenshots-final/03-coach.png) |
| ![Programme](screenshots-final/05-programme.png) | ![Live](screenshots-final/13-live-demo.png) |

All screenshots in `screenshots-final/` come from the real app running in demo mode (`npm run screenshots`).

---

## Features

- **Dashboard:** your current programme week, best-lap progression, driver rating, practice streak, skill radar compared with your first session, the coach's headline, this week's drill and a tip of the day.
- **Live telemetry:** auto-detects the running sim and shows a broadcast-style tacho with shift lights, lap timer, live delta to your best lap, sector bar, a rolling speed/throttle/brake strip, track position, pedals, steering wheel, G-force, tyre temperatures, fuel and lock/spin/ABS/TC flags. After each lap the coach speaks the corner where you lost the most time.
- **Sessions:** the full history, with laps and sectors (purple = best sector), theoretical best, consistency, lap-time bars and `.ibt` import for iRacing.
- **Lap analysis:** overlay any two laps, or compare against the coach's *physics-optimal reference lap*:
  - Speed, throttle, brake, steering and gear traces against distance, with a synced crosshair.
  - Time-delta trace.
  - Track map coloured by speed or by inputs (brake / coast / part throttle / full throttle).
  - Corner table: braking point, minimum speed, exit speed and time lost per corner.
- **Race coach:** an offline analytical engine. For every corner it measures:
  - entry and exit
  - braking point, peak and release
  - trail-braking ratio and coasting time
  - minimum speed and its location
  - throttle pick-up point and full-throttle point
  - lock-ups, wheelspin, steering corrections, throttle lifts and gear choice

  It compares your median lap with your best lap and with the physics reference, then writes ranked findings. Each finding has an estimated time gain, the telemetry evidence and a concrete instruction (for example "brake 5 m later each run…"). You also get a skill radar, strengths and next-session focus.
  - **Ask the coach:** chat that works offline and is grounded in the findings. You can optionally connect any OpenAI-compatible API with your own key.
- **12-month programme:** 12 months × 4 weeks. Each week has a lesson (you can listen to it) and a drill with telemetry targets that are checked automatically against any session (e.g. "coasting ≤ 0.4 s per corner", "lap σ ≤ 0.8 %", skill scores). The page also shows an iRacing licence/iRating path.
- **Tips library:** about 75 tips in 13 categories, filterable by level.
- **Goals & planner:** goals with auto-progress for lap-time goals, a weekly practice planner, streaks and 14 achievements.
- **Garage:** per-sim connection guides, an FOV calculator (single or triple screens, in each sim's own FOV convention), wheel rotation and FFB/pedal guidance, and a symptom → setup-change table.
- **Voice:** a natural British voice narrates menus and screens and speaks as the coach. Details are in the [Voice](#voice) section.
- Everything is stored locally as JSON. Six weeks of simulated demo sessions are seeded on first run so every screen has data. You can remove them in Settings → Data.

## Stack and why

| | |
|---|---|
| **Electron 45 + electron-vite** | Reading sim telemetry needs native access: Windows shared memory (iRacing, ACC/AC, rF2/LMU, AMS2/PC2) and raw UDP sockets (F1, Forza, GT7, OutGauge, Codemasters). A browser or PWA can do neither. Electron gives Node (`dgram`, file system, child processes for Piper) plus Chromium for an animated, GPU-accelerated UI. Tauri would need every decoder rewritten in Rust and a second toolchain, with no real benefit for a single-user desktop app. |
| **React 19 + TypeScript** | Typed, shared data model (`src/shared`) used by the main process, the renderer and the tests. |
| **Framer Motion** | Page transitions, layout animations (sliding nav and tab highlights), spring micro-interactions and animated SVG charts and gauges. |
| **Custom SVG charts** | Synced crosshairs across five traces, a track map coloured per segment, a radar, and a tacho drawn exactly as wanted, with no heavy chart library. |
| **koffi** | FFI to `OpenFileMappingW` / `MapViewOfFile` for zero-copy shared-memory reads on Windows without compiling a native addon. |
| **zustand** | A tiny state store. |
| **vitest** | Decoder, analysis and coach tests. |
| **electron-builder** | Windows NSIS installer and Linux AppImage. |

## Getting started (development)

Requirements: Node 20+ (tested with Node 24) and npm 10+.

```bash
npm install
npm run dev          # launches the app with hot reload
npm test             # 38 unit tests (decoders, analysis, coach)
npm run typecheck
npm run build        # production bundle in out/
```

If Electron complains its binary is missing (e.g. after `npm install --ignore-scripts`), run `node node_modules/electron/install.js`.

### Packaging

```bash
npm run dist:win     # Windows x64 NSIS installer  -> release-artifacts/ApexSimCoach-Setup-1.0.0.exe
npm run dist:linux   # Linux x64 AppImage          -> release-artifacts/ApexSimCoach-1.0.0.AppImage
```

- On **Windows**, `npm run dist:win` works as is.
- Cross-building the Windows installer **from Linux** needs Wine. You also need koffi's Windows binary package, because npm only installs the one for the host platform:
  ```bash
  npm install --no-save --force @koromix/koffi-win32-x64
  npm run dist:win
  ```

### Screenshots

```bash
npm run screenshots  # builds, launches the app under xvfb with a temp data dir, saves PNGs to screenshots-final/
```

## Installing on Windows (for Liam)

1. Run `release-artifacts/ApexSimCoach-Setup-1.0.0.exe`. The installer is unsigned, so SmartScreen will warn: click **More info → Run anyway**.
2. Choose an install folder and launch **Apex Sim Coach** from the desktop shortcut.
3. When Windows Firewall asks, **allow private networks**. UDP sims (F1, Forza, GT7, BeamNG, DiRT) need this.
4. Settings → Voice → **Download** to install the offline British voice (one-off, about 85–135 MB).
5. Start any sim, using the setup below. Apex detects it and starts recording when you leave the pits. With no sim to hand, go to Live → **Start demo**.

Your data is kept in `%APPDATA%\Apex Sim Coach\apex-data`.

## Per-sim setup

| Sim | Transport | What to do |
|---|---|---|
| **iRacing** | Shared memory (irsdk) | Nothing to configure. For offline analysis, press Alt+L in the car to record `.ibt` files to `Documents\iRacing\telemetry`, then use Sessions → Import .ibt. |
| **ACC / Assetto Corsa** | Shared memory `Local\acpmf_physics/graphics/static` | Nothing to configure. The broadcasting API is not needed. |
| **rFactor 2 / Le Mans Ultimate** | Shared memory plugin | Install `rF2SharedMemoryMapPlugin64.dll` (TheIronWolf) into `Bin64\Plugins` (LMU ships with it), then enable it in `UserData\player\CustomPluginVariables.JSON` (`" Enabled": 1`). |
| **Automobilista 2 / Project CARS 2** | Shared memory `$pcars2$` | Options → System → **Shared Memory = "Project CARS 2"**. |
| **EA F1 23 / 24 / 25** | UDP **20777** | Telemetry Settings: UDP Telemetry **On**, Broadcast **Off**, IP **127.0.0.1**, Port **20777**, Send Rate **60 Hz**, Format **2023/2024/2025**. |
| **Forza Motorsport / Horizon 4–5** | UDP **5300** | Gameplay & HUD → Data Out **On**, IP **127.0.0.1** (or this PC's LAN IP from an Xbox), Port **5300**. FM2023: packet format "Car Dash". |
| **Gran Turismo 7** | UDP heartbeat → **33739**, receive on **33740** | Enter the PlayStation's IP in Settings. Both devices must be on the same LAN. No in-game setting is needed. Packets are Salsa20-decrypted locally. |
| **BeamNG.drive / Live for Speed** | OutGauge UDP **4444** | BeamNG: Options → Other → OutGauge on, IP 127.0.0.1, port 4444. LFS: `cfg.txt` OutGauge Mode 1, IP 127.0.0.1, Port 4444. |
| **DiRT Rally 2.0 / DiRT 4 / GRID** | UDP **20778** | In `Documents\My Games\<game>\hardwaresettings\hardware_settings_config.xml` set `<udp enabled="true" extradata="3" ip="127.0.0.1" port="20778" delay="1" />`. |

You can change every port in Settings → Telemetry.

## Connector status

| Connector | Decoder | Verified how | Real hardware |
|---|---|---|---|
| F1 23/24/25 UDP | Real (header, motion, session, lap data 2023/2024+, car telemetry, damage incl. 2025) | Unit tests on fixture packets built from the published spec | **Untested** on a live game |
| Forza (FM7, FH4/5, FM2023) | Real (232/311/324/331-byte formats) | Unit tests | **Untested** |
| GT7 | Real (Salsa20 decrypt, type-A packet, heartbeat) | Unit test on a packet encrypted independently with pycryptodome | **Untested** |
| OutGauge (BeamNG / LFS) | Real | Unit tests | **Untested** |
| Codemasters legacy (DiRT Rally 2.0, DiRT 4, GRID) | Real (extradata=3) | Unit tests | **Untested** |
| ACC / AC shared memory | Real | Struct offsets cross-checked against a C reconstruction of the SDK structs; unit tests on fixture buffers | **Untested on Windows** (Windows-only) |
| rF2 / LMU shared memory | Real | Offsets verified with `offsetof` against the real `rF2State.h` (pack 4); fixtures generated from the real structs | **Untested on Windows** |
| AMS2 / PC2 shared memory | Real (v14 layout) | Offsets verified against `SharedMemory.h`; fixture from the real struct | **Untested on Windows** |
| iRacing shared memory + .ibt | Real (irsdk header, var headers, triple buffers; .ibt parser) | Unit test on a synthetic .ibt laid out per irsdk spec | **Untested on Windows** (`.ibt` import works on any OS) |
| EA SPORTS WRC | Not specifically supported | — | Only the legacy Codemasters format |

The Windows installer was cross-built on Linux. Under Wine, the packaged `Apex Sim Coach.exe` started: the main process loaded, including koffi's Windows binary, and created and seeded its data folder. Wine can't render Electron's window, though, so the first real Windows launch is on you.

All of this was developed on Linux without the games. The decoders follow the official SDKs and specs and pass tests on independently built fixtures. Even so, expect to fix the odd field on first contact with a real game. Process auto-detection (`tasklist`) runs on Windows only.

## Voice

One voice speaks both the menus and the coach.

- **Default and only built-in voice: Piper** (offline neural TTS, MIT-licensed engine by the Rhasspy project), with two natural British English voices you can pick in Settings:
  - **Cori**, female, `en_GB-cori-high`. Trained on LibriVox recordings, **public domain**.
  - **Northern English male**, `en_GB-northern_english_male-medium`. OpenSLR SLR83 dataset, **CC BY-SA 4.0**. Attribution: *Google, "Crowdsourced high-quality UK and Ireland English Dialect speech data set" (OpenSLR 83)*.
- Settings → Voice → **Download** fetches the Piper engine (2023.11.14-2 release, from GitHub) and the chosen voice. The voice is pinned to `rhasspy/piper-voices` revision `v1.0.0` on Hugging Face, because newer model revisions are incompatible with that engine build. Everything then runs offline.
- Synthesised lines are cached as WAV files (`apex-data/voice/cache`), so menus speak instantly the second time.
- Settings let you toggle menu narration and coach voice separately, and set volume and rate.
- **Fallback only:** if Piper isn't installed or fails, the app uses the OS voice through Web Speech, preferring an en-GB voice.
- No real person's voice is imitated.

### Voice packs (drop-in recorded clips)

Put a folder in `apex-data/voice-packs/<pack-id>/` (Settings → Voice → folder icon opens it) containing a `manifest.json`:

```json
{
  "id": "my-pack",
  "name": "My recorded voice",
  "author": "Liam",
  "licence": "Own recordings",
  "description": "Optional",
  "lines": {
    "nav.dashboard": "nav/dashboard.mp3",
    "menu.coach": "menu/coach.wav"
  },
  "phrases": {
    "Drill passed. Brilliant work.": "coach/drill-passed.ogg"
  }
}
```

Then pick the pack in Settings → Voice. For each line, the app tries:

1. A pack clip by **key**.
2. A pack clip by exact **text**.
3. The Piper British voice.
4. OS / Web Speech (en-GB).

Any audio format Chromium plays works: mp3, wav, ogg, m4a. An `example-pack` template is created on first run.

**Line keys**

- Screens: `nav.dashboard`, `nav.live`, `nav.sessions`, `nav.analysis`, `nav.coach`, `nav.programme`, `nav.tips`, `nav.garage`, `nav.goals`, `nav.settings`. These are spoken on page change; default text is in `src/renderer/src/lib/voice.ts`.
- Sidebar hover/focus: `menu.<page>`, using the same page ids.
- Any other narrated element can carry a `data-narrate-key`. Unkeyed buttons are matched by their spoken text through `phrases`.

## AI coach (optional)

Settings → AI coach chat. Enter any OpenAI-compatible base URL, your own API key and a model name. When enabled, the chat sends only a system prompt containing the engine's findings and metrics for the selected session, plus your messages. The key is stored only in your local `settings.json` and is never hard-coded. Without a key, the offline engine answers.

## Project layout

```
src/shared/      data model, tracks, physics sim, analysis, coach engine, curriculum, tips, achievements
src/main/        Electron main: telemetry decoders + adapters + manager, storage, Piper voice, LLM bridge
src/preload/     typed IPC bridge (window.apex)
src/renderer/    React UI (pages, components, voice service)
tests/           vitest suites + binary fixtures
tools/headers/   SDK headers and offset/fixture generators used to verify struct layouts
scripts/         screenshot automation
release-artifacts/  installers (git-ignored)
```

## Licences

App code © Liam Gate. Piper engine: MIT. Voices: see above. Fonts: Inter, Barlow Condensed and JetBrains Mono (SIL OFL). Icons: Lucide (ISC). rF2 and AMS2 headers in `tools/headers` belong to their respective authors and are used only to verify struct offsets.
