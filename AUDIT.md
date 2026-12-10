# Apex Sim Coach – full audit, v1.4.2 → v1.4.3

Baseline: `5594e21` (v1.4.2, 316 tests). Result: v1.4.3, 330 tests, typecheck clean.

**How I audited it**
- Read through the code: main, preload, storage, the AC launcher, wheel, IPC, the renderer and the shared coach/wheel/career logic.
- Ran a Playwright `_electron` crawler (`scripts/audit-crawl.mjs`) against the built app under xvfb. It ran at **1280×720** and **1920×1080**, plus a fresh-profile onboarding pass. It visited 95 screens per viewport: every route, every tab and filter, every Mechanics topic, every career tab, and the opened modals and cards.
- For each screen the crawler recorded:
  - console, page and main-process errors
  - horizontal overflow
  - elements stuck in a hidden state
  - suspicious text and US spellings
  - unlabelled buttons and images without alt text
  - disabled buttons with no reason
  - a thin `<main>`
  - DOM node count
- Ran a jsdom whole-app render test that visits every route.

| Crawl | Screens | Console errors | Page errors | Main errors | Screens with issues | Issues |
|---|---|---|---|---|---|---|
| before 1280×720 | 95 | 0 | 0 | 0 | 38 | 55 |
| before 1920×1080 | 95 | 0 | 0 | 0 | 36 | 53 |
| before onboarding | 7 | 0 | 0 | 0 | 0 | 0 |
| after 1280×720 | 95 | 0 | 0 | 0 | 1* | 1* |
| after 1920×1080 | 95 | 0 | 0 | 0 | 1* | 1* |
| after onboarding | 7 | 0 | 0 | 0 | 0 | 0 |

\* The last flag was the wheel "Saved" button, which had no title. That was fixed in `832cf98`, after the crawl ran.

Raw output: `/workspace/apex-audit/{before,after}-{1280,1920,onboarding}/report.json` plus screenshots.

## Summary

| Severity | Found | Fixed | Open |
|---|---|---|---|
| Critical | 0 | – | – |
| High | 6 | 6 | 0 |
| Medium | 19 | 19 | 0 |
| Low | 14 | 14 | 0 |
| **Total** | **39** | **39** | 0 |

There are also 6 structural or hardware items that I recorded but did not fix. They're listed under "Remaining", with the reason for each.

## Findings

### High

| ID | Area / location | Problem and repro | Fix | Status | Commit |
|---|---|---|---|---|---|
| H-1 | `src/main/ac/launcher.ts` | When Apex launched AC directly, it overwrote `Documents/Assetto Corsa/cfg/race.ini`. If Apex or the PC crashed mid-session, the user's race.ini was never restored. The backup itself was written non-atomically, so a crash during the write could leave a truncated backup. | Backup is now atomic (tmp + rename), and race.ini is written the same way. It is restored when the child exits or errors. New `recoverRaceIni()` runs at start-up: it restores a leftover backup unless `acs.exe` is still running. | Fixed | 0210620 |
| H-2 | `src/main/storage.ts` `readJson` | A corrupt JSON file (half-written or edited by hand) was silently replaced by defaults, then overwritten on the next save. Career, progress or settings were lost. Repro: put `{` in career.json and start the app. | The corrupt file is quarantined to `<name>.corrupt-<ISO>.json` before defaults load. A UTF-8 BOM is now stripped. | Fixed | 0210620 |
| H-3 | `apexaudio://` protocol (`src/main/index.ts`) | The handler served any path. A renderer compromise could read any local file. | The handler serves only clips the TTS pipeline produced (`allowedAudio` set), with an audio-extension check. `apeximg://` was already allow-listed and now uses `resolvePath`. | Fixed | 0210620 |
| H-4 | Wheel FFB (`src/shared/wheel/index.ts`, `WheelSetup.tsx`) | Direct-drive recommendations had no torque ceiling. A custom torque of 0 or NaN produced **100 % strength**. A huge custom torque combined with the 20 % floor could deliver unsafe torque. There was no first-use safety note. Repro: Custom base, torque 0 → strength 100 %. | `sanitiseTorque` (0.5–50 Nm, garbage → 2), `sanitiseRotation` (180–2520°) and `clampRotation`. Recommendations are capped at `DD_CEILING_NM` = 15 Nm. A warning appears above 10 Nm. Strength is floored to 5 % steps, minimum 5 %. A DD safety card covers thumbs, the e-stop, the ceiling and the base's own strength limit, with an "I understand" acknowledgement (`ddSafetyAck`). The notes always include the safety lines. | Fixed | e87ce5f |
| H-5 | `App.tsx` | There was no React error boundary, so one render error blanked the whole window with no way out. | `ErrorBoundary` per route (keyed), with "Try again" and "Back to dashboard". | Fixed | 7aeff49 |
| H-6 | `pages/Legends.tsx` | DOM leak: `AnimatePresence mode="popLayout"` combined with `layoutId` left exiting tiles stuck. Main text grew from 29.9k to 77.7k characters over a few filter switches. | Removed popLayout and AnimatePresence from the filter grid. After 4 switches the DOM holds 270 tiles, which matches the full layout count. | Fixed | 1006d8c |

### Medium

| ID | Location | Problem and repro | Fix | Status | Commit |
|---|---|---|---|---|---|
| M-1 | main `openExternal`, window | `shell.openExternal` accepted any scheme (file:, smb:, custom handlers). There was no `will-navigate` guard. | `isSafeExternalUrl` (http/https only, no localhost), `will-navigate` blocked, and `setWindowOpenHandler` denies everything except allow-listed URLs, which go to the external browser. A crashed renderer reloads. | Fixed | 0210620 |
| M-2 | BrowserWindow | `sandbox: false`. | `sandbox: true`. The preload only uses `electron`, and the crawl confirmed every IPC path still works. | Fixed | 0210620 |
| M-3 | IPC handlers | Payloads went unvalidated. A session id such as `../../x` reached path joins. | `isSafeId` / `isPlainObject` validation on settings, sessions, progress, challenges, career, profile, tracks:rename, wheel, simhub, ac:launch, coach:chat (history capped at 40) and telemetry:startDemo. | Fixed | 0210620 |
| M-4 | Reduced motion | The setting only affected the animated background. Page transitions, gauges and modals still animated. | App-wide `MotionConfig reducedMotion` ('always' when the setting is on, otherwise follows the OS). Career reads the same setting. | Fixed | 7aeff49 |
| M-5 | Sessions @1280 | The detail panel overflowed horizontally. | Grid `minmax(280px,400px) minmax(0,1fr)`; stats auto-fit. | Fixed | 7aeff49 |
| M-6 | Dashboard @1280 | Gauge ring clipped. | Gauges at 128 px with wrap. | Fixed | 7aeff49 |
| M-7 | Programme @1280 | Month titles in the 12-column strip were truncated. | `.month-strip`: 12 columns, falling back to 6 below 1560 px. | Fixed | 7aeff49 |
| M-8 | Garage tabs @1280 | Tab labels wrapped and squashed. | `.tab { white-space: nowrap }`, page-head wraps. | Fixed | 7aeff49 |
| M-9 | Career Hub | The credits block overlapped the driver photo caption. | Spacing fixed; the panel now has a dark backing so it stays legible on the photo (see also L-13). | Fixed | 7aeff49, 832cf98 |
| M-10 | Career › Race weekend (empty) | A thin one-line empty state: dead end. | `StepGuide` with steps, plus Calendar, Garage/Dealer and "How launching works" buttons. | Fixed | 7aeff49 |
| M-11 | Career › Rivals (new career) | Dead end, with no explanation of how rivals appear. | "How rivals work" guide built from the real `CHALLENGE_BAND`/`REP_*` constants, plus a "Start a season" button. | Fixed | 7aeff49 |
| M-12 | Career start | Thin compared with the depth standard. | "How your career works" and "What you need" guides. Unaffordable garages show "Need X more" with a title. | Fixed | 7aeff49 |
| M-13 | Settings ports | Every keystroke restarted telemetry, and invalid ports (0, 70000, text) were accepted. | `PortInput`: 1024–65535, commits on blur or Enter, reverts if invalid. | Fixed | e87ce5f |
| M-14 | Settings date field | Clearing the date threw an uncaught `RangeError` in the handler. The app survived, but the error was unhandled. | Date guard. | Fixed | e87ce5f |
| M-15 | Coaching / physical safety | No guidance on breaks or session length. | `breakState()`: one reminder per interval, reset after a 10-minute gap. `BreakReminder` toast, optionally spoken. Settings interval is 45/60/90/120 min or off, default 60. "Healthy practice" card on Coach (5 tips). | Fixed | e87ce5f |
| M-16 | Wheel refinements | Accepted refinements could push gain or damping past the setting's range. | Clamped in `acceptRefinement`. `acControlsValues` clamps LOCK and FF_GAIN. | Fixed | e87ce5f |
| M-17 | `.ibt` import | One unreadable file aborted the whole batch. | Per-file try/catch: a bad file is logged and skipped, and the rest import. | Fixed | 0210620 |
| M-18 | LLM API key | Stored in plain text in settings.json. | Encrypted with Electron `safeStorage` (DPAPI on Windows) into `apiKeyEnc` when available. Plain text is used only as a fallback when encryption isn't available. | Fixed | 1006d8c |
| M-19 | `src/main/wheel.ts` controls.ini apply | Unvalidated keys and values, unhandled file errors, unlimited backups. | Only STEER:LOCK/FF_GAIN/FILTER_FF and FF_TWEAKS:MIN_FF with numeric values are allowed. Errors are caught, the 5 newest backups are kept, and the preview read is safe. | Fixed | 0210620 |

### Low

| ID | Location | Problem | Fix | Status | Commit |
|---|---|---|---|---|---|
| L-1 | Career season, licences, team; wheel analyse; Saved | Disabled buttons gave no reason. | `title` reasons. Team uses the real `teamOffers` rule (4 non-FIXTURE results, the required grade, and an average of P4/P7). | Fixed | 7aeff49, 1006d8c, 832cf98 |
| L-2 | Icon-only buttons | No accessible name. | `installA11y` sets `aria-label` from `data-narrate`/`title`. | Fixed | 7aeff49 |
| L-3 | Keyboard navigation | No visible focus ring. | `:focus-visible` outline. | Fixed | 7aeff49 |
| L-4 | Settings | Showed the wrong data folder path; no way to open it. | `app:info` returns the real `dataDir()`; new "Open data folder" button. | Fixed | 0210620 |
| L-5 | `lib/store.ts` session cache | Duplicate in-flight loads; deleted sessions stayed cached. | In-flight dedupe, a missing set, and pruning on refresh. | Fixed | 7aeff49 |
| L-6 | `career/rivals.ts` | Basis text punctuation. | "no real races yet, so the career suggestion is used". | Fixed | 7aeff49 |
| L-7 | Garage › Car setup basics | Thinner than the depth standard; no "why". | Why and Learn columns (links into Mechanics topics) plus a note. | Fixed | 1006d8c |
| L-8 | `index.html` CSP | Missing `object-src` and `base-uri`. | `object-src 'none'; base-uri 'self'`. | Fixed | 1006d8c |
| L-9 | Driver photo import | No size limit, unhandled errors, and the dialog wasn't parented to the window. | 25 MB limit, try/catch, parented dialog; caption ellipsis. | Fixed | 0210620, 7aeff49 |
| L-10 | DD recommendation | A second-year driver jumped straight to pro torque. | Capped at 9 Nm while `yearsDriving < 2`. | Fixed | e87ce5f |
| L-11 | Wheel › FFB card @1280 | The card title was squeezed into a 1-word-wide column by the sim tabs. | `.card-head` wraps; the title doesn't wrap. | Fixed | 832cf98 |
| L-12 | DD safety card @1280 | The "I understand" button was truncated. | `flex: none; nowrap`. | Fixed | 832cf98 |
| L-13 | Career Hub hero | The driver caption was hard to read on a busy photo. | Translucent backing panel. | Fixed | 832cf98 |
| L-14 | Car setup basics @1280 | The 4-column table was cramped next to the Golden Rules card. | Stacks to one column below 1560 px. | Fixed | 832cf98 |

## Depth parity

The reference is **Brake bias**: a header with an animated diagram, "How it works", More/Less/Tip, and a Symptom → Fix table.

| Screen / tab / topic | Before | After |
|---|---|---|
| Mechanics, all 21 topics | Full (3 how-it-works steps, 3–4 symptoms, 7 sim notes, diagram) | Full, checked by the `mechanics-render` test and the crawler |
| Mechanics › Setup by track & car | Full | Full |
| Garage › Car setup basics | Symptom → Try only | Symptom → Try → Why → Learn links + Golden rules |
| Garage › Wheel & pedals | Recommendation + notes | + DD safety card, sanitised inputs, empty-state reason |
| Garage › Sim connections / SimHub | Step guides | Unchanged (already at depth) |
| Garage › FOV calculator | Tool | Unchanged: it's an interactive tool, not a topic |
| Career › Start | Thin | "How your career works" + "What you need" guides |
| Career › Hub, Dealer, Garage, Driver, Licences, Season, Trophies, Team, Ledger, About | Full | Full, plus disabled-button reasons |
| Career › Race weekend (empty) | One line | StepGuide + 3 actions |
| Career › Rivals (new career) | Dead end | "How rivals work" guide + action |
| Coach | Full | + Healthy practice card |
| Dashboard, Profile, Live, Tracks, Challenges, Legends, Sessions, Analysis, Programme, Tips, Goals, Settings | Full | Full (all routes render >150 characters in the jsdom test, career tabs >600) |

Route text lengths from the jsdom test (characters): dashboard 1665, profile 1973, live 451, tracks 473, career 1981, challenges 2452, legends 27839, sessions 1681, analysis 1648, coach 3064, programme 2642, tips 12185, goals 1159, mechanics 2493, garage 1145, settings 3861. Career tabs: hub 1470, dealer 9014, garage 2900, driver 1824, licences 2331, season 2145, weekend 1205, rivals 1722, trophies 2608, team 1414, ledger 731, about 6824.

## Dead ends found (all fixed)

1. Career › Race weekend with no season planned: one line and no actions. → Guide + Calendar/Garage/Dealer/How launching.
2. Career › Rivals before any races: empty, no explanation. → "How rivals work" + Start a season.
3. Career › Garage gate with too few credits: disabled cards with no reason. → "Need X more" + title.
4. Career › Licences / Season / Team: disabled actions with no reason. → Titles stating the requirement.
5. Wheel › Analyse with no session: disabled with no reason. → Title + empty-state message.
6. Any render error: blank window. → ErrorBoundary with Try again / Back to dashboard.
7. Settings: no route to the data folder for backups or recovery. → "Open data folder".

## Remaining (not fixed, with reasons)

1. **Each lap rewrites the whole session JSON; full traces are held in memory.** This is O(n²) I/O over long endurance sessions. Fixing it needs an append-only lap log and a session format migration, which is too risky for a point release. 1-hour sessions are fine.
2. **`useAllSessions` loads every full session into the renderer.** It needs a summary index in main. Recommended for 1.5.
3. **The AC / Content Manager launch path is untested on real hardware.** The logic and recovery are unit-tested (`recoverRaceIni`, atomic backup), but this box has no Windows or AC.
4. **Windows shared-memory telemetry connectors** can't be exercised on Linux. They're covered by the demo and fixture paths only.
5. **3D avatar** was not built. It's optional and out of scope for an audit release.
6. **Tracks/Tips `popLayout`**: same pattern as Legends, but the crawl showed no growth, so I left them alone to avoid churn.

## Future improvements (ranked)

1. Append-only lap storage + session summary index (fixes remaining items 1 and 2; faster start-up with big histories).
2. A hardware smoke test checklist for AC/CM launch + race_out.json parse on a real Windows rig before each release.
3. Code-sign the Windows installer (removes the SmartScreen warning).
4. Per-wheel safety profile export/import, plus a "max torque" lock that needs typing the value to raise.
5. Playwright crawl in CI on every PR (the script exists; it needs xvfb in CI).
6. Automatic hourly rolling backups of career.json/progress.json (on top of quarantine).
7. Lazy-load Legends and Tips data (Legends main text is about 28k characters).
8. A keyboard shortcut map and skip-to-content link.
9. Telemetry gap and pause detection shown in the session timeline.
10. Optional 3D avatar.

## Tests

- 316 → **330** tests (24 files), all passing, typecheck clean.
- `tests/routes-render.test.tsx` visits all 16 routes and 12 career tabs. It asserts no error boundary, no `console.error` and no empty main.
- `tests/audit-143.test.ts` covers:
  - the id and URL guards
  - DD ceiling per base
  - garbage custom torque
  - rotation clamps
  - DD notes
  - refinement caps
  - `breakState`
  - `recoverRaceIni`
  - corrupt-JSON quarantine

## Screenshots

`/workspace/apex-sim-coach/screenshots-1.4.3/` contains 13 before and 20 after shots. Career shots use a FIXTURE seed and are labelled as such.
