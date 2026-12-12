# Apex Sim Coach 1.5.1: release notes

This build follows 1.5.0-demo. It uses the same product name and data folder (`%APPDATA%\Apex Sim Coach`), so careers, saves, settings and installed full-detail trophy models carry straight over. The About screen shows the version. The 1.5.0-demo “Demo build” badge is gone.

Installer: `ApexSimCoach-Setup-1.5.1.exe` (Windows x64, NSIS, built the same way as 1.5.0-demo). The SHA-256 and size are listed at the end.

## Since 1.5.0-demo

- **Races end on the required laps.** Assetto Corsa only finishes a session on a lap count for a race (`TYPE=3`) with `LAPS` set and `DURATION_MINUTES` at 0. The try-out and the benchmark were a 30-minute hotlap, so they never ended. They are now a solo 5-lap race. Career races, the Clubman Cup and rival sprints stay lap-based, and a duration cannot override the lap count.
- **Practice and qualifying are timed.** Both default to 25 minutes, changed only in Settings → Career → Practice & qualifying. Races stay a set number of laps.
- **Free Roam shows the Dealership car picture.** Your car uses the same Content Manager picture as the Dealership (`CarPhoto` for the car and its link: skin preview, then `livery.png`, then `ui/preview`). Manufacturer badges are still never used. If no picture exists, the same text tile stays.
- **Soundtrack in the career top bar.** The now-playing widget sits with Hardcore career, Tutorial, Rescan content and the Apex Credits balance. Tray mode still silences it before the window is destroyed.
- **Trophy Room.** The shelves are centred. Each trophy has an interactive 3D view (drag, zoom, double-click reset, Three-quarter / Side / Rear), the same pattern as the helmets. Full-detail models installed under `%APPDATA%\Apex Sim Coach\trophies` are loaded whole and are not decimated.
- **Roads taken off the calendar.** Redhall, Beehive Blast and Flookburgh are no longer listed anywhere in Apex (the files stay in the Assetto Corsa install). North Tyneside (A19 and Howdon Road) is off race calendars. British seasons fill those rounds from the six Paris Île-de-France layouts (`horizon_life_paris_idf_1.0`: arc de triomphe, exelmans, la courneuve, la plaine, périphérique, tour eiffel). A save that still points at a removed road is moved to a Paris layout on the next content scan, with the same round count and date.

## Installer
- File: `ApexSimCoach-Setup-1.5.1.exe`
- SHA-256: `8be34f7453d21902da702d0b93c803076c7c3411e2b381a80e19209f9bb9674f`
- Size: 221,321,580 bytes (211.1 MiB)

The installer was built the same way as 1.5.0-demo (`npm run dist:win`: electron-vite, then electron-builder NSIS x64). It is unsigned.
The full-detail trophy GLBs are not bundled; only the lower-detail copies are.
