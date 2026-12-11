# Apex Sim Coach 1.5.1: release notes

This build follows 1.5.0-demo. It uses the same product name and data folder (`%APPDATA%\Apex Sim Coach`), so careers, saves, settings and installed full-detail trophy models carry straight over. The About screen shows the version. The 1.5.0-demo “Demo build” badge is gone.

Installer: `ApexSimCoach-Setup-1.5.1.exe` (Windows x64, NSIS, built the same way as 1.5.0-demo). The SHA-256 and size are listed at the end.

## Since 1.5.0-demo

- **Races end on the required laps.** Assetto Corsa only finishes a session on a lap count for a race (`TYPE=3`) with `LAPS` set and `DURATION_MINUTES` at 0. The try-out and the benchmark were a 30-minute hotlap, so they never ended. They are now a solo 5-lap race. Career races, the Clubman Cup and rival sprints stay lap-based, and a duration cannot override the lap count.
- **Practice and qualifying are timed.** Both default to 25 minutes, changed only in Settings → Career → Practice & qualifying. Races stay a set number of laps.
- **Free Roam shows the car’s own picture.** The card uses the skin preview, then `livery.png`, then `ui/preview`. Manufacturer badges are still never used. If no picture exists, the text tile stays.
- **Soundtrack in the career top bar.** The now-playing widget sits with Hardcore career, Tutorial, Rescan content and the Apex Credits balance. Tray mode still silences it before the window is destroyed.
- **Trophy Room.** The shelves are centred. Each trophy has an interactive 3D view (drag, zoom, double-click reset, Three-quarter / Side / Rear), the same pattern as the helmets. Full-detail models installed under `%APPDATA%\Apex Sim Coach\trophies` are loaded whole and are not decimated.

## Installer
- File: `ApexSimCoach-Setup-1.5.1.exe`
- SHA-256: `0d000fd8c6af60834dabbd201edc5ced240db76a67f716d011bb3622923ca244`
- Size: 221,444,081 bytes (211.2 MiB)

The installer was built the same way as 1.5.0-demo (`npm run dist:win`: electron-vite, then electron-builder NSIS x64). It is unsigned.
The full-detail trophy GLBs are not bundled; only the lower-detail copies are.
