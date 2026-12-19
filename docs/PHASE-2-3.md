# Apex Career Sim · Phase 2 and Phase 3

Built on `feat/phase2-3` (December 2026). Every number below comes from Liam's own recorded data; the tests use
synthetic data labelled FIXTURE only.

## Phase 2

| Item | Where | What it does |
|---|---|---|
| B1 Corner replay | Coach (session debrief) → **Corner replay** | Marker on the car's recorded world position (AC shared memory x/z) with speed, throttle, brake, gear, steering and delta to your best traced lap. Play / Pause, 0.5× / 1× / 2×, scrub bar, corner jump, lap picker. Reduce motion: no playback loop, the marker moves only when you scrub or pick a corner. Laps without a position trace show a clear empty state. `src/shared/replay/cornerReplay.ts`, `components/CornerReplay.tsx` |
| B2 Paddock ambience | Settings → Career → Audio | Optional looping bed in slot `sfx.paddock_ambient` (silent until Liam's file is added). Toggle + volume, pauses while AC runs and during the start-up intro, one player for the whole app, released by the race tray. See docs/VOICEOVER.md. |
| B3 Economy & reliability | Career engine | Season-length scaling for 6–8 / 12 / 16–24 rounds (prize per round, title bonus, season-ticket entry discount), mechanical wear on upkeep after a car's 12th event (capped +35%), one hardship waiver per season after a loan or bailout. `src/shared/career/seasonEconomy.ts` |
| B3 Nemesis private bet | Storyline | The Act 5 wager is recorded when accepted and settled at the next race you both start: stake 400 / 800 / 1,500 / 2,500 AC¢ by tier, reputation, press and rivalry changes, story flag and an email from the rival; called off if the season ends first. `src/shared/career/nemesisBet.ts` |
| B4 Coaching loop | Coach → **Your next drill** | Weakest corner / area from the debrief → the Academy week that trains it, opened with one click. `src/shared/coach/coachingLoop.ts` |
| B5 Attire audit | 3D viewers | All 17 attire GLBs checked at full detail (vertex / triangle baseline, never decimated), one skin on the shared skeleton, consistent bounding boxes and camera framing. Viewers use `disposeObject3D` / `disposeRenderer` and `useCalm()`. `src/shared/attire/attireFit.ts` |
| A5 Retirement & Hall of Fame | Career → **Hall of Fame** | Retire with a confirmation (a backup is saved first). The archive (`hall-of-fame.json`) keeps seasons, wins, podiums, poles, titles, trophies, licences, Academy graduation, nemesis record, story milestones and total earnings; a fresh career never removes entries. |

## Phase 3

| Item | Where | What it does |
|---|---|---|
| C1 Setup wizard | Opens by itself on a fresh install when AC or CM isn't set up; re-run from Settings → General | Checks Assetto Corsa, Content Manager, CSP, Pure, 2REAL (optional) and the trophy pack with Detected / Not found / Optional badges and what to do. Nothing is downloaded or changed. |
| C2 Mod dependencies | Career → **Mod dependencies**, badges in Season planner and manufacturer clubs | Scans `content/cars` and `content/tracks` (layouts included): Installed / Not found / Unknown per series. Without AC everything shows Unknown and nothing crashes. |
| C3 Backups & transfer | Settings → Career → **Backups & transfer** | Rolling backups after each save (newest 10, atomic, identical saves skipped, safety copies before import / restore / retirement), Export Career (bundle with metadata and SHA-256 checksum), Import Career (format, version and checksum validated; backup first), restore any backup. |
| C4 Lap store | `<data>/sessions` | Append-only `<id>.laps.ndjson` + `<id>.meta.json`, `sessions-index.json` with per-lap times; v1 session files migrate lazily and losslessly on first read (original kept in `sessions/legacy-v1`). `index.json` is still written for older readers. |
| C5 Accessibility | Whole app | Skip to content link, `:focus-visible` outlines, Alt+1…6 and g-chord shortcuts, `?` help dialog (focus trap, Esc), ARIA landmarks and labels on navigation and dialogs, reduced motion on every new component. |

Assetto Corsa only, launched through Content Manager in VR; benchmark recommendations keep CAS off. No in-race voice
(Crew Chief handles race calls). No runtime ElevenLabs calls: the main-process network guard is unchanged.
