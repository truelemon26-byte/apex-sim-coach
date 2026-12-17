# Apex Career Sim 1.5.39

This build rolls up everything since 1.5.38: the Phase 1 audit fixes, Phase 2, Phase 3 and a full-project audit. Careers, saves, settings and laps carry over. This is a test build.

## Full-project audit fixes (new in 1.5.39)

- **Trophies no longer carry over into a new career.** Starting a new career from the Saves screen kept the previous career's trophies, and loading a different save slot merged the trophies from the career you'd just left into it. The trophy record is now reset to the loaded or new career's own trophies, the same way import, restore and retirement already handled it. A race win is still never lost to a later save of the same career.
- **Import, restore and retirement no longer overwrite your old save slot.** After an import, a backup restore or a retirement, the new career stayed linked to the save slot of the career it replaced, so the next settled race overwrote that slot. The new career is now unlinked from that slot. Autosaves still rotate as normal, and you can save it to any slot.
- **Session history is never lost to a damaged index.** If `index.json` was missing or damaged while session files were still on disk (for example after an interrupted write or a copied data folder), those sessions dropped out of history and an empty index was saved over it. The index is now rebuilt from the session files, with no data lost. A fresh install still starts empty.
- **Reduce motion, everywhere:**
  - The app-wide Settings → Reduce motion switch now also stops animated pseudo-elements, such as the logo shine.
  - Windows' own "Show animations" setting now stops every CSS animation, not just career cards.
  - The racing line's ghost car and draw-in no longer animate under reduced motion.
  - The trophy cabinet and trophy inspector check `useCalm()` themselves.
  - Every component now uses the one `useCalm()` source. Five components read the Windows setting through separate helpers, and the contract-signing animation ignored the in-app setting.
- **3D viewers:** the trophy viewers now release models through the shared `disposeObject3D` helper, like the licence, driver, helmet and engine viewers.
- **Packaging:** the Windows build check now confirms that `app.asar` holds all 17 driver attire GLBs, all 22 SFX, the 3 licence ceremony clips, all 29 soundtrack tracks and the phonemizer (used by the offline narrator). It already checked the intro video and the 6 licence GLBs.
- **Shortcuts:** the `?` help now labels "g then a" as "12-Month Programme & Academy", matching the sidebar.
- New tests: `tests/full-audit-1539.test.ts` and `tests/full-audit-ui-1539.test.tsx`.

## Phase 3

- **Fresh-PC setup wizard:** checks Assetto Corsa, Content Manager, CSP, Pure, 2REAL (optional) and the trophy pack. It reads the folders but never writes to them. It opens once on a fresh install, and you can run it again from Settings → General.
- **Mod dependency scan:** Career → Mod dependencies checks your real `content/cars` and `content/tracks` folders and shows Installed, Not found or Unknown badges.
- **Rolling backups and career transfer** (Settings → Career → Backups & transfer):
  - The 10 newest automatic backups are kept, plus safety copies taken before every import, restore and retirement.
  - Export and import use a checksummed bundle.
  - You can restore any backup.
- **Append-only lap storage:** laps are added to the end of each session's file instead of rewriting it, and a small `sessions-index.json` holds the summaries. Old sessions are converted the first time they're opened, with nothing lost, and `index.json` is still written.
- **Accessibility:** skip-to-content link, visible focus outlines, Alt+1…6 and "g" shortcuts, a `?` help dialog, and ARIA landmarks.

## Phase 2

- **Corner replay** on the Coach debrief, from your recorded position trace:
  - Playback at 0.5×, 1× or 2×, with scrubbing and a jump to any corner.
  - Under reduced motion it shows a still marker that moves only when you scrub.
- **Paddock ambience slot** (`sfx.paddock_ambient`) with an on/off switch and volume in Settings → Career → Audio. It pauses while Assetto Corsa runs and during the intro, and it stays silent if there's no file.
- **Season economy and reliability** balanced for 6–24 round seasons. The **nemesis private bet** now settles at the next race you both start.
- **Coaching loop:** the debrief sends your weakest corner or area to a matching Academy drill week in one click.
- **3D driver attire:** all 17 GLBs checked at full detail (no decimation), with the fit and camera polished. Fixed a WebGL leak in the engine bay viewer.
- **Retirement & Hall of Fame:** Career → Hall of Fame keeps every retired career for good, and a backup is taken before you retire.

## Phase 1 audit fixes

- 3D licence models no longer leak GPU memory.
- The splash can no longer quit the app when start-up is slow.
- Reduced motion now covers the intro and all ceremonies.
- Story emails no longer ping on every launch.
- Inbox reply buttons now work.
- GT4/GT3 clubs pay correct prize money and reputation, and renewal salaries are capped at 2× the team's standard salary.
- Plus the sound and Academy fixes described in `CHANGELOG.md`.

## Credits

- Music: Dj Ap3Xxx.
- Sound effects and the licence ceremony sounds: supplied by Liam Gate.
- Trademarked items are labelled "personal use only".

## Install

- Download `Apex-Career-Sim-1.5.39.exe`. It is signed with the same "Apex Career Sim" certificate as 1.5.35–1.5.38, so a PC that already trusts it needs no extra step.
- **New PC:** put `Apex-Career-Sim-CodeSign.cer` and `Trust-Apex-Career-Sim-Cert.ps1` in the same folder as the installer, then run `.\Trust-Apex-Career-Sim-Cert.ps1` in PowerShell once.
