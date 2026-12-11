# 2REAL Traffic in Apex career mode (v1.5.2 work, branch `two-real`)

## What 2REAL actually is
From `2REAL_App_2.2.1-early-access.zip` (read, not guessed):

- A **Custom Shaders Patch Lua app** (`TrafficTool`, ~760 files, ~300 MB with audio/pedestrian/car data), an improved fork of Ilja's *csp-traffic-planner*.
  `manifest.ini`: "Traffic simulation tool & editor … animated pedestrians, new traffic car physics with realistic deformation, police chases, dynamic ambient sounds, race maker and much more." Author `4R (2Real), x4fab`, version 2.2.1.
- It simulates **civilian traffic** (and pedestrians, police pursuits, a traffic score HUD, a radar, a phone UI and a mission recorder). It has **no setting for racing-AI strength, aggression or grid size.** Race difficulty in career stays with `AI_LEVEL` / `AI_AGGRESSION` in race.ini.
- The zip also holds `2REAL_Shutoku_Traffic_Mod` (per-layout `traffic.json` for Shutoko Revival Project 0.94 ptb1; the track is not installed on Liam's PC, so it was not installed).
- Needs CSP with `ac.getPatchVersionCode() >= 3425` (CSP 0.2.9+). Liam has CSP 0.2.11 build 3465.
- Needs per-track `data/traffic.json` (its README: "For every track you need additional separate traffic files"). On Liam's PC only `pudsey_2.0_snow` and `The Springs` have one.
- Its own installer (`install.bat` → `installer/install.ps1`) is interactive (ReadKey). It installs `apps\lua\TrafficTool`, replaces CSP's own traffic mode in `extension\lua\new-modes\traffic` with 2REAL's, moves CSP's `tools\csp-traffic-tool` aside and clears `cache\lua*`.
- Licence (README): © 2026 2REAL (4R); installation and **private, non-commercial use only**; no modification, extraction, redistribution or reuse of its code or assets (AI tools included). Apex therefore bundles/copies nothing from it.

## What career can drive
The `traffic` new-mode (`installer/mode`) reads `Documents\Assetto Corsa\cfg\extension\state\lua\new_modes\traffic__settings.ini` `[SETTINGS]` and hands the values to the app (which then skips its own per-track saved settings for that session). Mode is selected by `__CM_CUSTOM_MODE=traffic` in race.ini `[RACE]` (documented for CSP new modes).

| key | range (from its settings.ini) | what Apex sets |
|---|---|---|
| TRAFFIC_DENSITY | 0–500 cars | tier base 10/16/24/32 + (AI level − 85) × 0.6 (+4 Hardcore), ×1.5 on a solo rally stage, capped at 2 × spare AI slots from the benchmark (20 with no benchmark, 60 max), floor 4 |
| RENDER_DST | 100–1000 m | 200 / 300 / 400 by the benchmark's AI-car headroom (<10 / <20 / more; 300 with no benchmark) |
| ENABLE_CRASH_PHYSICS | 1/0 | on when ≥6 spare AI slots (or no benchmark) |
| ENABLE_LIGHTS | 1/0 | on at dusk/night or when roomy |
| ENABLE_POLICE | 1/0 | always 0 (a pursuit would take over a race) |
| CARNAGE_MODE | 1/0 | always 0 |
| ENABLE_REPLAY | 1/0 | always 0 |
| TRAFFIC_SOUND_VOLUME | 1–50 | 2.5 (2REAL's default) |

Used only for **race and rally-stage** launches of **career rounds** on **street / rally / hill-climb** tracks whose layout has `data\traffic.json`, with enough benchmark headroom (>1 spare AI slot), when Settings → *Career · 2REAL traffic* is on and 2REAL, its mode and CSP ≥ 3425 are detected. Never for practice, qualifying, circuits, the try-out, benchmark, challenges or hotlaps.

Per race: the user's own `traffic__settings.ini` is backed up to `<Apex data>\2real-backup` (an older backup from a crashed run is never overwritten), ours is written, and the original is restored when AC closes (and at app start if Apex or the PC crashed and AC isn't running). The main process re-checks everything and re-clamps the values; the renderer's plan is only a request.

## Install on Liam's laptop (11 Dec 2026)
Installed by hand into `C:\Program Files (x86)\Steam\steamapps\common\assettocorsa` following the vendor installer's own steps (its installer needs key presses):

- `apps\lua\TrafficTool\` (760 files; every file SHA-256 matched the zip's `installer\package-files.json`, token `2.2.1-release-b934f7d585beb870f16e8a167ed42eac29b8e1aa`; the 11 listed-but-not-installed entries are the installer-only `install.bat`, `installer\*`, `uninstall.bat`, `README.md`, as in the vendor installer).
- `extension\lua\new-modes\traffic\` now holds 2REAL's mode (`manifest.ini`, `mode.lua`, `settings.ini`, `description.txt`); CSP's stock mode files moved to `new-modes\traffic\disabled\`.
- `extension\lua\tools\csp-traffic-tool` moved to `tools\disabled\csp-traffic-tool` (as the vendor installer does).
- `cache\lua` and `cache\lua_shaders` emptied (rebuilt by CSP).
- Backups: `C:\Users\liamg\Documents\ApexSimCoach\backups\2real-install-20261211\` (old traffic mode, old csp-traffic-tool, `traffic__settings.ini`, both caches).
- Not installed: Shutoko traffic mod (track not installed), the 2REAL carpack (not supplied: 2REAL's own traffic cars need it).
- Liam's existing `traffic__settings.ini` (`TRAFFIC_DENSITY=100`) was left alone.
- To undo: run 2REAL's `uninstall.bat`, or copy the backup folders back.

## Not verified
Nothing here has run in a real AC session. Open questions: whether Content Manager's `acmanager://race/config` keeps `__CM_CUSTOM_MODE` from a race.ini (the direct-launch route writes race.ini itself and does); whether CSP's mode/`scriptSettings` file name is exactly `traffic__settings.ini` for 2REAL's mode (it is for CSP's own traffic mode, which 2REAL replaces under the same folder name, and Liam's existing file has that name); 2REAL is early access.
