# Apex Sim Coach 1.5.0-demo: release notes

**Demo build.** It is a preview of everything built since 1.4.9, packaged for Liam's own laptop. The About screen shows a "Demo build" badge. It uses the same product name and data folder (`%APPDATA%\Apex Sim Coach`) as 1.4.9, so your careers, saves, settings and installed full-detail trophy models carry straight over.

Installer: `ApexSimCoach-Setup-1.5.0-demo.exe` (Windows x64, NSIS, built the same way as 1.4.9). The SHA-256 and size are listed at the end.

## New since 1.4.9

### Career
- **Career tutorial**: an interactive guided tour in 10 steps, with spotlights, Next/Back/Skip/Esc and a replay button. It starts once automatically and respects reduced motion.
- **Career save slots**:
  - 5 slots plus rotating autosaves. A deleted slot goes to a recoverable folder.
  - Autosave runs after every result, purchase or sale, and when you quit.
- **Sponsor try-out**: 5 laps in the Giulietta QV at Magione. The result sets your AI level and aggression, and your sponsor offer.
- **PC benchmark**:
  - Frame times are measured with Intel PresentMon while you drive.
  - You get a recommended AC graphics preset, with CAS always off. It is applied only when you click, with a backup and a revert.
  - The recommendation holds back headroom for the low-end minimum grid: 5 cars including you in Clubman, and 6 cars (3 teams of 2) in team leagues.
- **Grid size from the benchmark**: team leagues run teams of 2 and Clubman drivers are independents. You accept it on the try-out screen and change it in Settings → Career · Grid & benchmark.
- **Fair grids**:
  - Each car gets a performance index from its real installed data (ui_car.json, car.ini, power.lut, drivetrain and tyres).
  - AI cars are picked within a ±4% band, and AC ballast and restrictor balance the rest. Your own car is never touched.
  - A broadcast-style Grid balance panel appears in the race briefing.
- **S-class hot hatches**: tier 4 of the Hot Hatch series adds the Volkswagen Scirocco GTS 2016, Toyota GR Yaris RZ and Mercedes-Benz A45 AMG AWD. An S-class grid only ever races other S-class cars.
- **Clubman Cup**:
  - An invite-only one-make cup, interleaved with the Clubman season.
  - It uses the same one-make checks as fair grids: identical cars, no ballast and no restrictor.
  - Cup awards appear in the Trophy Room, and the voice-over announces the invite once.
- **2REAL traffic** (optional): street, rally and hill-climb rounds whose track has a traffic route get civilian traffic. Density is sized from the benchmark. Your AC traffic settings are restored after the race.
- **Free Roam**:
  - Open maps and practice drives in your owned cars, with optional 2REAL traffic.
  - Mileage trophies: 25 to 1,000 miles overall, plus 10, 50 and 150 miles per map.
  - Maps pack 2 adds seven more Horizon Life maps (29 layouts).
  - Milestones are announced by the voice-over.
- **Trophy Room**:
  - A 3D cabinet with Liam's 30 Meshy trophy, award and collectible models, an inspector, regional and circuit awards, Car of the Month and a Clubman Cup shelf.
  - The full-detail models are installed from your original Meshy downloads and SHA-256-checked. They are not bundled in the installer.
- **Race attire**: Liam's Meshy helmets, overalls and gloves are career items with licence-gated prices.
- **Track pack installer**:
  - Reads zip, 7z and rar packs and lets you review them before anything is installed.
  - Installs merge-safe, with backups, progress and cancel.

### App
- **Tray during races** (Settings → Career · Performance (tray)):
  - While AC runs, Apex minimises to the system tray and frees the renderer.
  - It reopens on the results or post-race screen. Free-roam, try-out, Clubman Cup and benchmark launches all use it.
  - Narration pauses while Apex is in the tray and does not re-announce the screen when the window reopens.
- **Pre-recorded voice narration**: 133 lines recorded once with ElevenLabs and bundled. Playing them never contacts ElevenLabs.
- **Sound effects supplied by Liam**:
  - Win ("massive sport"), podium ("sound of cheering") and purchase ("Ui alert") are bundled unaltered.
  - They obey the effects switch and volume, and nothing plays while AC is running.
  - The other effect slots keep their earlier synthesised fallback.
- **Soundtrack: music by Dj Ap3Xxx**:
  - Three tracks: Circle in the Smoke, Midnight Velocity and Midnight Tarmac Chase, bundled unaltered.
  - A broadcast-style "Now playing" corner widget with a silent artwork loop.
  - Shuffle or rotate. The music ducks under narration, fades out and stops when AC launches, and resumes after the race.
  - Settings → Career · Audio: on/off (on by default), volume (35% by default), shuffle and skip.
- **Settings tidy**: every career option now lives in **Settings → Career**, grouped as General & saves, Grid & benchmark, Grid balance, Clubman Cup, 2REAL traffic, Free roam, Trophies, Audio and Performance. Career screens only carry a small cog or link there.
- The Dashboard empty state still reads "More Driver Data Needed".
- British English throughout, and reduced motion is respected everywhere.

## Credits
- **Music: Dj Ap3Xxx** ("Circle in the Smoke", "Midnight Velocity", "Midnight Tarmac Chase").
- **Sound effects (win, podium, purchase): supplied by Liam.**
- **Voice narration**: generated with ElevenLabs at build time. No ElevenLabs key or code ships in the app.
- **Trophy, award, collectible, helmet, attire and driver models**: made by Liam with Meshy.
- **S-class cars** (third-party mods, personal use; read from your own AC install and never bundled):
  - Volkswagen Scirocco GTS 2016: MNBA Assetto Modding Group (v1.0).
  - Toyota GR Yaris RZ: Adriaan Suy, MNBA Assetto Modding Group (v1.1).
  - Mercedes-Benz A45 AMG AWD: the author is not named in the mod; it was most likely shared on ACModHub.
- **Free Roam maps**: Horizon Life (patreon.com/Horizon_Life). Personal use only; Apex does not bundle, edit or share any map.
- **HRL_Lods_Protect_V2**: HRL / Horizon Life. Apex only detects it.
- **2REAL**: 4R (2Real), x4fab. Private, non-commercial use only; Apex bundles nothing from it.
- **Frame times**: Intel PresentMon (open source), used only if it is installed.
- **Archives**: 7-Zip (7za, LGPL) via 7zip-bin.
- **Narrator voices (unchanged)**: Kokoro-82M (Apache-2.0, hexgrad) via kokoro-js, and Piper voices.
- **Trademarks**: car makes, models, circuits and series names belong to their owners. They are used here for personal, non-commercial use only, and no affiliation is implied.

## Known limits in this demo
- If you quit Apex from the tray in the middle of a Free Roam drive, that drive's miles are lost. Ending the drive normally records them.
- The track-type override on the Season screen and the per-drive weather and time choices in Free Roam stay on those screens, because they are choices made for that event rather than settings.

## Installer
- File: `ApexSimCoach-Setup-1.5.0-demo.exe`
- SHA-256: `c0786517f343aff1e985be0740e37a3f47b88f1dc2bf9cdfc1d3f70860b51b15`
- Size: 221,084,146 bytes (210.8 MiB)

The installer was built the same way as 1.4.9 (`npm run dist:win`: electron-vite, then electron-builder NSIS x64). It is unsigned.
The full-detail trophy GLBs are not bundled; only the lower-detail copies are (largest 0.88 MB).
The soundtrack added 11.9 MB to the app.
