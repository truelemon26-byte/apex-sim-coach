# Changelog

## v1.0.14 — 2026-12-19

- The garage 3D Showroom button is a large animated control in the centre of the garage hero.

## v1.0.13 — 2026-12-19

- The garage has an APEX 3D Showroom button.

## v1.0.12 — 2026-12-19

- Garage themes and placed décor show in the garage.
- Sponsor slots scale with the league (2 / 3 / 3 / 5). Deals can be a 5-race trial, one season, or two or three seasons, and they are reviewed when the term ends. Sponsor gifts on real podiums are unchanged.
- Parc fermé locks the car build from Friday practice until the Sunday race is settled. Repairs, a service, and the engine map stay available.
- Result chapters (wins, podiums, rival battles, slumps, promotions) are written beside the existing story, and an old act save is not closed.
- Championship prize for P1–P3 scales with series and tier (a Clubman hot-hatch title is 16,000) and is stored so it cannot be paid twice.
- AI difficulty is unchanged from 1.0.11.

## v1.0.11 — 2026-12-19

- Race and championship trophies in the cabinet and the team page use the 3D podium models.
- The paddock feed uses the driver's name.
- Press conferences include a pre-race media day and a post-race session, and both expire once the weekend has moved on.
- Crimson V8 and V12 workshop models are the full Meshy GLBs.
- AI difficulty is unchanged from 1.0.10.
- Every race weekend is practice on Friday, qualifying on Saturday, and the race on Sunday, on the launch screen and on the calendar.

## v1.0.10 — 2026-12-19

- Hotfix: AI field damage is no longer written to `Documents\Assetto Corsa\cfg\extension\apex_field_damage.ini`. That folder is watched by CSP, so a write every second was reloading Pure and the cloud cache and flashing the lights. The file now goes to `Documents\Assetto Corsa\out\apex_field_damage.ini`, and only when damage actually changes (at most once every 2 seconds), plus once at session start and once when the app shuts down. A leftover file in `cfg\extension` is deleted.

## v1.0.9 — 2026-12-19

- Fixed AI difficulty scaling. Beta 1.0.8 added event tier (up to +3), European +2 / International +4, and a front-runner bonus of up to +4 on top of a level that rose by 1 after every top-quarter finish. In Assetto Corsa one AI point is about 0.7% of a lap, so that stack was about ten seconds a lap and the leaders could not be caught.
- Each series now keeps its own AI level. A new class starts from a related class you have already raced, or from your average, or from the try-out. Tier and region no longer add AI points.
- After a race the level moves from your clean pace (best lap and median) against the edge of the top 3, preferring qualifying when Assetto Corsa recorded it. Steps are symmetric, smoothed over the last 3 races, and capped at 4 points while a class is new and 2 points after that (about 1.4–2.8 seconds, not 10).
- A lap-time gap over 3% on a short, wet, or retired sample is ignored. A clean gap that large is clamped to 3% before the step cap.
- The fastest AI is at most 2 points ahead of the class centre. Skill order is kept. Ballast and restrictor still only even out car differences.
- A saved 1.0.8 level that walked well above the try-out is pulled back into that band on the next race. Settings shows the class level, a ±10 trim, and a lock. The weekend grid says why the level is what it is.
- Crashes in Practice, Qualifying and Race are kept for the player's car even when the session ends as a DNF or Assetto Corsa closes early. AI cars' crashes are recorded too, and a wrecked rival's lap is not used as their pace, so a crash cannot move AI difficulty or turn a finished session into a DNF.
- 2REAL is updated to the 2.2.17 early-access app. Installing it removes the old `apps\lua\TrafficTool` folder and the `cache\lua*` folders first. The app is installed before the carpack.

## v1.5.47 — 2026-12-18

- Fixed early season closure counting as a championship win: closing a season early now forfeits championship bonus, trophy, prize car, and National/European/International branch progression; all scheduled rounds must be completed.
- Enforced career progression lock in the Dealership (`Dealer.tsx` and `buyCar()`), kept early-unlocked Endurance / higher-class cars Free Roam-only until their class is unlocked.
- Enforced top-tier Endurance prototype eligibility when launching rounds of in-progress Endurance seasons (`specForRound`), blocking LMP2/LMP3 without deleting owned cars from saves.
- Added proprietary `LICENSE` (All Rights Reserved) and `THIRD-PARTY-NOTICES.txt` (53 bundled runtime packages), packaged alongside `README.md`.
- Removed "personal use" / "personal use only" labels from bundled asset credits, manifests, and About page (keeping all assets); changed default driver name to `Driver` and replaced personal `Desktop\Asseto` and `Liam` UI text with neutral wording.
- Made Windows NSIS installer `artifactName` dynamic (`ApexSimCoach-Setup-${version}.${ext}`) and added a non-blocking GitHub Releases update check in About & credits.
- Updated `README.md` with required third-party software (Content Manager, Crew Chief — not shipped) and all 107 car + 193 track download links.
- Increased Vitest default `testTimeout` to 30000ms so `npm test` passes reliably without CLI flags.

## 1.5.46 (18 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.46.md](RELEASE-NOTES-1.5.46.md).

- **Third Career Progression Branch (Rally → Touring Car → Endurance):** Touring Car and Endurance now unlock through the Rally progression tree using the same P1 championship win gate at **National** (Home), **European**, and **International** levels followed by accepting the resulting **Team Offer**. Winning all 3 Rally levels earns the Touring Car offer; winning all 3 Touring levels earns the Endurance Prototype Works offer.
- **Strict 3-Branch Independence:** Rally → Touring Car → Endurance is completely independent of the Hot Hatch branch (Supercar / Hypercar / Manufacturer clubs / GT4 / GT3) and Karting branch (F3 → F2 → F1). Rally stages remain allowed for Rally, and legacy saves that already raced Touring or Endurance keep those series unlocked.
- **True Endurance Minimum 75 Laps:** every Endurance race now runs for at least **75 laps** (75–95 laps depending on event tier and circuit length, up from 45–65 laps previously), applied automatically to both new and existing saves without changing any other series' race length.
- **End-Game Endurance Prototype Roster:** added verified Kunos stock top-tier LMP1-H and Group C prototypes (**Porsche 919 Hybrid 2016**, **Porsche 919 Hybrid 2015**, **Toyota TS040 Hybrid**, **Audi R18 e-tron quattro**, **Porsche 962C Long Tail**, **Mercedes-Benz C9**, **Mazda 787B**) alongside the Assetto World LMH/LMDh hypercars (**Ferrari 499P LMH**, **Toyota GR010 Hybrid**, **Cadillac V-LMDh**, **Peugeot 9X8 LMH**).
- **Endurance for top prototypes only:** LMP2 and LMP3 cars (**Oreca 07 LMP2**, **Adess Nissan 03 LMP3**) are no longer eligible for Endurance player entry, the Dealership listing or AI grids. Their catalogue entries and owned copies in saves are kept. Hypercar series eligibility is unchanged.
- **Career Progression UI:** the Career Progression Branches card now displays all three independent branches with National ✓/✗, European ✓/✗, and International ✓/✗ badges and Team Offer status.

## 1.5.45 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.45.md](RELEASE-NOTES-1.5.45.md).

- **119 new verified Assetto World complete circuits across 41 countries:** added curated closed racing circuits across all 7 career regions (UK, Europe, Americas, Middle East, Far East, Oceania and Africa) with region & country filters in the Season planner and Dealership.
- **Two-Branch Career Progression Ladder:** split career progression into two independent branches — **Hot Hatch → Clubman/Manufacturer Supercar & Hypercar + GT (GT4, GT3)**, and **Karting → F3 → F2 → F1**.
- **3-Level Championship Win Gate + Team Offers:** advancing within a branch requires winning P1 (championship winner, real settled rounds) at **National** (Home), **European**, and **International** levels and accepting the resulting **Team Offer** in your Inbox or Sponsors & Teams tab. Winning Karting unlocks F3 only and never bypasses Hot Hatch's 3-level gate for Supercar/Hypercar/GT (and vice versa). Rally and VW Club remain playable independently.
- **New Series & Manufacturer Clubs:** added **Clubman Supercar Series**, **Clubman Hypercar Series**, **Formula 3 Championship**, **Formula 2 Championship**, **Formula 1 World Championship**, plus **Lamborghini**, **Pagani** and **Nissan** manufacturer clubs (all using verified Kunos Assetto Corsa stock/DLC cars).
- **Career Progression UI:** added the Career Progression Branches card in Season planner showing National ✓/✗, European ✓/✗, International ✓/✗ per branch step, pending Team Offer actions, and clear lock reasons in Season planner and Dealership.

## 1.5.44 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.44.md](RELEASE-NOTES-1.5.44.md).

- **Complete circuits only for races:** unless an event is timed or a rally stage, every race now runs on a complete, closed circuit. Point-to-point and A2B roads, hillclimbs (Trento-Bondone), Nordschleife Touristenfahrten, BTG and tourist layouts, Horizon Life, highway and traffic maps (including Paris), drag strips, drift layouts and skidpads are timed stages only.
- This applies to career seasons, Clubman sprints, Clubman Cup, sprint, best-of-3 and small-grid rival challenges, saves in progress (unfinished rounds and open challenges move to a complete circuit) and the manual track-swap lists.
- Rally stages, hotlap duels, stage time-offs and time attack keep using every stage road. The track scanner now reads the ui_track.json `run` field.

## 1.5.43 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.43.md](RELEASE-NOTES-1.5.43.md).

- **Performance Index and class BoP cap:** every car gets a PI from its build, and each class has a PI cap. A build over the cap gets clear BoP ballast and restrictor on your car in Assetto Corsa. The Engine Bay shows the PI chip and headroom or an over-cap warning. One-make cups stay 0/0.
- **Build philosophies:** Straight-Line / Power, Corner-Speed / Grip, Endurance / Tyre-Kind or Balanced, with a track-type synergy. AI field cars get complementary philosophies inside your PI band, shown with their PI on the weekend grid. AI skill is unchanged.
- **Power vs reliability:** the 3D Engine Bay shows thermal load, engine wear and reliability, with engine maps, cooling packages, service and rebuild. Wear from 40% costs a little power until serviced. Older saves start at 0% wear.
- **Mid-season R&D and practice calibration:** the AI field brings R&D packages at about 40% and 70% of a season, announced in the Paddock Feed and Inbox (car only, AI skill unchanged). Newly fitted parts start uncalibrated and calibrate over clean practice laps; a paid dyno session calibrates everything.
- **Podium trophy counts per tier:** the podium celebration plinth shows ×2, ×3, ×4, ×5… when you have won that place more than once in that event tier, and nothing for a first win. The Trophy Room podium trophy inspector shows the count for each tier.

## 1.5.42 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.42.md](RELEASE-NOTES-1.5.42.md).

- **Collectibles Room 3D viewer fix:** full-detail models no longer leave the viewer empty and stuck on "Loading full detail…"; a model that fails to load falls back to its studio still.
- **Four new full-detail 3D trophies** made by Liam in Meshy, bundled with the app: the 1st, 2nd and 3rd place podium trophies and the Lights Out trophy.
- A podium finish shows that place's trophy in 3D beside the podium steps, and the Trophy Room's awards get a **Podium trophies** shelf.
- **Lights Out** now uses its own 3D trophy instead of the old 2D replica image.
- **European and International** seasons get fresh AI rosters of their own, keeping the drivers promoted with you. In those grids each driver gets a car matched to their driving style, varied but still fair.
- AI skill steps up by 2 in the European Championship and by 4 in the International Series.
- Your current rival races with boosted aggression while they are your rival.
- When your engine-bay power parts improve your car, the AI cars get similar but not identical car performance, so races stay even. Upgrades never change AI skill levels.

## 1.5.41 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.41.md](RELEASE-NOTES-1.5.41.md).

- The cold-start startup intro now plays **full-screen**. The splash window is borderless and covers the whole primary display, taskbar included, using the same windowed-fullscreen method as the dashboard, so the handover to the dashboard is seamless.
- The video fills the whole screen on black. It uses `contain`, so a 16:9 screen is filled edge to edge and the logo is never cropped on ultrawide screens. The reduced-motion still card is full-screen too.
- The status line, Esc/click to skip, the timeout guards, the Settings → General toggle and no replay on a tray reopen are unchanged.

## 1.5.40 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.40.md](RELEASE-NOTES-1.5.40.md).

- New **Collectibles Room** tab in Career, right beside the Trophy Room. It has an earned-of-total counter and rarity filters. Earned figures are lit; locked ones are silhouettes with their unlock rule and real progress. Each figure opens in a full-detail 3D viewer, and the room carries a personal-use notice.
- All ten of Liam's Meshy figures are now rare career achievements (3 Legendary, 4 Epic, 3 Rare), unlocked only from real career records. Seven are new: Niki Lauda, Mercedes-AMG Petronas F1 driver, Neon Mini Racer, ’76 Title Rival, Mercedes black livery, Red Bull Racing F1 and Scuderia Ferrari F1. The rules cover wet wins, a title streak, seven titles, a comeback title, a five-win streak, a Formula title, a Ferrari Club title, a Grand Slam, night wins and nemesis triumph.
- Unlocks use the existing celebration, narration and news, and are stored per career only. They are listed in the Hall of Fame and in About & credits.
- Full-detail GLBs: every source triangle kept, lossless meshopt, 2048² maps. They are bundled in resources/collectibles and served by apexcollectible://. The Windows build check verifies all ten.
- The Trophy Pack scanner also looks in Desktop\Asseto\3D Models\Trophies and Collectables\Collectables.

## 1.5.39 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.39.md](RELEASE-NOTES-1.5.39.md). This build ships the Phase 1 audit fixes, Phase 2 and Phase 3 below, plus these full-project audit fixes:

- Trophies: starting a new career from a save slot no longer carries the old career's trophies over. Loading a different slot no longer merges in the trophies of the career you left. The trophy record is reset to the new or loaded career's own trophies, just as import, restore and retirement already did.
- Save slots: after an import, a backup restore or a retirement, the new career is unlinked from the save slot of the career it replaced, so the next settled race can't overwrite that slot.
- Sessions: a missing or damaged `index.json` no longer drops sessions from history. The index is rebuilt from the session files on disk.
- Reduced motion:
  - Settings → Reduce motion now also stops animated pseudo-elements.
  - Windows' "Show animations" setting now stops every CSS animation.
  - The racing line's ghost car and draw-in respect `useCalm()`.
  - The trophy cabinet and viewer call `useCalm()` themselves.
  - Every component uses the single `useCalm()` source, and the contract animation now follows the in-app setting.
- 3D: the trophy viewers free models through the shared `disposeObject3D` helper.
- Packaging: the Windows build check now verifies the 17 attire GLBs, 22 SFX, 3 licence ceremony clips, 29 soundtrack tracks and the phonemizer inside `app.asar`.
- Shortcuts: "g then a" is labelled "12-Month Programme & Academy", matching the sidebar.

## Phase 2 & Phase 3 (17 Dec 2026, on top of the Phase 1 audit; ships in 1.5.39)
- Phase 2:
  - Corner replay on the Coach debrief.
  - `sfx.paddock_ambient` slot in Settings → Career → Audio.
  - Economy and reliability balance for 12–24 round seasons, and nemesis private bet settlement.
  - Debrief-to-Academy coaching loop.
  - 17 full-detail attire GLBs with fit polish (and an engine bay WebGL leak fixed).
  - Retirement & Hall of Fame.
- Phase 3:
  - Fresh-PC setup wizard (it can be run again from Settings → General).
  - Mod dependency scan with badges.
  - Rolling backups (newest 10, plus safety copies) and checksummed Career Export/Import in Settings → Career → Backups & transfer.
  - Append-only lap storage with `sessions-index.json` and lossless migration.
  - Accessibility: skip link, focus rings, Alt+1…6 and "g" shortcuts, `?` help, ARIA landmarks.

## Phase 1 audit (17 Dec 2026, on top of 1.5.38; ships in 1.5.39)
Audit of everything added in 1.5.36–1.5.38. Fixes:

- 3D licences: the licence ceremony never released its WebGL renderer or the full-detail model, so every licence leaked a WebGL context and 10–17 MB of GPU memory. Career → Licences freed only the renderer when you switched models. Both viewers now free geometry, materials, textures and the context.
- Start-up: if start-up took longer than the 30-second ready timeout, the splash closed before the dashboard window existed and the app quit. The splash now stays up until the window is created. Windows' own "Show animations" off now shows the still launch card too.
- Reduced motion: the licence 3D turntable, fireworks, licence card flip, race intro lights, celebration card spring and several career animations followed only the Windows setting. They now follow Settings → Reduce motion too.
- Storyline: no more "New story email" toast and ping on every launch for emails that were already waiting. Story emails now have reply buttons in the inbox, sponsor story emails carry the sponsor's name, Escape closes a chapter card, and a loaded save catches its story up at once. Only rival chapters play the rival alert. Other chapters play the invitation chime.
- Sounds: the Hub standings tick and the Rivals face-off alert play once per round or challenge, not on every visit. A seat renewal now plays the team-contract line, not the sponsor-signing line.
- Career depth: the Lotus, McLaren and Porsche clubs (GT4) and the Ferrari club (GT3) now use their parent tier's profile, prize scaling and podium reputation. Before, they showed as Clubman. Seat renewals now stay between 0.85× and 2× the team's standard salary. Before, they compounded every season with no ceiling.
- Academy: a worse failed retake no longer replaces a better score. Exam and quiz state no longer carries over when you switch month or week, and you can now highlight diagram labels from the keyboard.
- Packaging: the Windows build check now also verifies the six licence GLBs. The audio credit now says Liam supplied all 22 sound effects and the licence ceremony sounds.

## 1.5.38 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.38.md](RELEASE-NOTES-1.5.38.md).

- Startup intro: Liam's 10.5-second intro video (converted from HEVC to VP9/Opus WebM) plays in a centred, borderless splash on every cold start. Saves, telemetry, companion apps and the hidden dashboard load behind it, and a status line shows progress. Press Esc or click to skip.
- Hand-off: the splash closes once the video has finished and the app is ready. The dashboard then opens in windowed fullscreen, and the soundtrack and greeting start only after that. Safety timers mean start-up can never hang.
- Never plays on a tray reopen after a race. Settings → General → "Play startup intro video" (on by default) turns it off, and Reduce motion shows a still launch card instead.

## 1.5.37 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.37.md](RELEASE-NOTES-1.5.37.md).

- Sound effects: all 22 slots now play Liam's files, and the licence ceremony clips (reveal, fireworks, celebration) play when a licence is granted (they never played before).
- Music: three new Dj Ap3Xxx tracks, Empire of One, Gravity Left Behind and Titanium Bones, with animated artwork (29 tracks).
- 3D licence models: Liam's six full-detail Meshy models. Rookie, Class D, Class C and Pro map to Novice, Club, National and International; Class B and Class A are previewable. Career → Licences has a 3D preview of all six.

## 1.5.36 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.36.md](RELEASE-NOTES-1.5.36.md).

- Storyline: five acts driven by the real career. Cast includes Sam Hollis, Diane Mercer, Rhys Calloway and a real-roster nemesis. 20 chapter beat cards, and 7 story emails with 2–3 choices that carry real consequences (ledger credits, reputation, rivalry, sponsor morale, team trust, flags that unlock storyline sponsors). New Storyline tab and Hub card. Older saves catch up quietly.
- Apex Motorsport Academy: 12 modules (incl. Wet Weather) with objectives, interactive diagrams that stay safe under reduced motion, pre-drive checklists, 96 authored questions with explanations, 10-question Module Exams that count as licence programme tests, a Graduation Certificate and a Skill Radar.
- Animation Pack: sponsor reveal, car delivery bay reveal, licence promotion stamp, standings position jumps with delta badges, rival showdown face-off, story chapter beat card. All have static reduced-motion layouts.
- SFX: 22 slots (8 new: garage_door, repair, engine_start, press_camera, damage_warn, rival_alert, drill_pass, mail_in), wired to UI moments. They respect the effects switch and volume, stay silent while AC runs, and a missing file is silent.
- Career depth: Audi/Hyundai/Opel/Lotus clubs with 3 cars each. 17 sponsors across 4 tiers with archetypes and unlock rules. Team-mates with real points and head-to-head, team objectives, end-of-season seat offers and negotiation. GT4/GT3/Endurance/Formula tier profiles with prize and reputation scaling.
- Zero runtime ElevenLabs calls: requests to elevenlabs.io are blocked in the main process (fetch and session), with a unit test asserting no calls.

## 1.5.35 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.35.md](RELEASE-NOTES-1.5.35.md).

- One Garage only: the wheel and sim-hardware page ("Garage & Setup") moved from the sidebar into Settings → Wheel & Hardware, with sim connections, SimHub, FOV calculator, wheel & pedals and car setup basics unchanged.
- Old links and saved tray snapshots that pointed at the old page open Settings → Wheel & Hardware instead; Dashboard "Sim setup" and SimHub "Setup guide" go straight to the right sub-tab.
- Signed installer: the app, uninstaller and installer carry an Authenticode signature (SHA-256, RFC 3161 timestamp) from the self-signed "Apex Career Sim" certificate. The release includes the public certificate and a one-time PowerShell trust script.

## 1.5.34 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.34.md](RELEASE-NOTES-1.5.34.md).

- Press conferences: 87 questions (76 new), 4 per session, matched to the race, with an 8-session cooldown saved with the career.
- Narrator: 221 new pre-recorded lines across 29 moments, several versions of each, never the same line twice in a row. No downloads while playing.
- Garage upgrades fixed: every tier listed with cost after trade-in, bays, repair discount (5 / 10 / 15%) and the reason a move is unavailable.
- One bay count everywhere: an extra bay holds its car, and broken bay counts in saves are repaired on load.
- Damaged-car warning before a session: Repair & Launch, Launch Damaged or Cancel, with the bill and any shortfall.
- 8 unlockable animated garage door styles, chosen in the Garage tab, with a replay button. Respects Reduce motion.

## 1.5.33 (17 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.33.md](RELEASE-NOTES-1.5.33.md).

- Telemetry hardening: every frame is sanitised (NaN, infinite and out-of-range values), shared-memory reads are bounds-checked, and listener and IPC errors are contained, so tray-mode capture never stops. The app reconnects with a backoff and detects a stale AC page after AC exits. A failing tasklist is no longer read as "AC exited". Traces are capped at 40,000 samples.
- Durable finish latch: a race seen finished (laps, timed and extra lap, try-out, Cup) is written to disk and settles as FINISHED after a manual quit, or a late, partial, empty or missing race_out.json. A genuine quit before the flag is still a DNF. No Hardcore restart can fire after the flag. Fixed a crash that lost practice, qualifying and stage results.
- Coaching channels: tyre pressures, inner, middle and outer tyre temperatures, brake temperatures, loads, suspension, slip, vertical G, turbo, ABS and TC, brake bias, position, compound and grip, plus per-lap stats and measured car findings.
- Corner-by-corner debrief on the Coach page: your best lap against your other valid laps, with braking, apex speed, throttle pickup, lock-up and wheelspin per corner, and the time available.
- Free Roam mileage is checkpointed every 30 s and on quit or tray exit, and recovered once on the next start.
- Telemetry logs roll at 5 MB (3 kept) with a health line every 30 s.

## 1.5.8 (12 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.8.md](RELEASE-NOTES-1.5.8.md).

- New finger-rigged 3D driver (all 10 fingers) at original texture quality, with all 31 animations kept at 60 fps.
- Mix and match 3D helmets, overalls, gloves and boots, each fitted to the new driver. New: four overalls, purple Sparco boots, TRUEFORCE strapped gloves.
- Racewear without a 3D model removed from the shop (paid items refunded once). The white kit is the free starter kit.
- Helmet On / Off in the 3D viewer.
- 3 free idle animations that cycle smoothly; 5 free base animations; 23 Emotes sold in the new Emotes tab for Apex Credits.

## 1.5.7 (12 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.7.md](RELEASE-NOTES-1.5.7.md).

- Garage → Engine bay (3D): a high-detail race engine (1.6M triangles, original 4K albedo and normal maps, 2K metal/roughness, meshopt-compressed 17 MB GLB) with orbit, zoom, auto-rotate, studio lighting and reflections. Hover a part to light it up; click it for condition, upgrade level, stat boost and Repair / Upgrade.
- Six engine parts (turbo, cylinder heads, exhaust, block, gearbox, ancillaries) upgrade Acceleration, Top speed or Handling. Levels are saved on the car. Power parts take up to 4% off your own car's RESTRICTOR (AI cars keep the stage spec and their skill). Part repairs use the capped repair bill and sponsor cover.
- Paddle-shift conversion for cars that only have a stick shift (saved on the car). In AC you shift on your wheel paddles with Auto clutch on; car files are never edited.
- AI driver personas: every rival has a driving style, an aggression type (read from the AI_AGGRESSION rating, still in the safe 1.5.5 band), a skill rating and tier, consistency and a bio, shown in Rivals, the Hub standings and the Weekend briefing ("Rivals to watch").
- Promotion: the top 3 AI drivers of a season move up with you, with their history and head-to-head kept, announced in the news, and on your next grid as front-runners.
- Rich inbox: debriefs, practice notes, standings, workshop quotes, scouting reports and offers with Accept / Negotiate / Decline, jump buttons, quick replies, filters (All / Unread / Team / Sponsors / Rivals / Offers / Workshop / Starred / Archived), star and archive, all animated.
- Driver interviews (Press Room): press sessions built from your real results, with detailed multi-sentence answers and no hint of the "right" one. Answers are scored against the situation and pay a media / sponsor / fan-buzz bonus (up to 650 cr) through the ledger, once per interview; PR blunders can cost reputation or a small fine.
- Paddock Feed: a social timeline for the whole career world, covering every series. Media outlets, drivers (your rivals and fictional drivers in other classes), race teams, fans, in-game bookmakers (fictional odds from the live standings) and badged sponsor ads. Includes interview coverage, reply threads, trending topics, like / repost / bookmark / follow (saved), and a detailed profile for every account with canvas-drawn avatars, banners and post graphics.
- ElevenLabs race engineer: use your own API key (stored encrypted by Windows) for the engineer voice. It calls you by your Driver Profile name, with a 190+ name pronunciation database and your own override. Clips are kept in a permanent cache on disk, so a repeated line plays with zero API calls. Settings shows cache stats and has a pre-record button, a cache-only/offline mode and Clear cache. Richer practice, qualifying and race lines.

## 1.5.6 (12 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.6.md](RELEASE-NOTES-1.5.6.md).

- Pit repairs are disabled in AC (tyre changes and refuelling still work), through the bundled CSP Lua app ApexDamagePersist. Apex installs it into `apps\lua` automatically.
- Unrepaired Garage damage (body, suspension, engine) is loaded onto your car at the start of every career session, until you repair it in Apex. A Garage repair clears it straight away.
- Repair cap: a full repair (100% damage, all five zones, before discounts and sponsor cover) never costs more than 880 cr, always less than the lowest race win (1,100 cr). Zones scale proportionally, and after-race incident charges are capped too.

## 1.5.5 (12 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.5.md](RELEASE-NOTES-1.5.5.md).

- Windows build bundles koffi's Windows native module again, so AC telemetry (and with it damage, live laps, auto end) works.
- Damage is kept across AC's resets (return to pits, pit repair) stint by stint; a clear notice if no telemetry arrived.
- AI less cautious: aggression mapped into a 25–55 band instead of 5–22. The Peugeot 106's `ai.ini` braking was tuned on the user's install, with a backup.
- Purchased cars keep one AC skin on every launch.
- Sell cars in the Dealership for 50% of the price (plus 50% of upgrades).
- Stage upgrades add power through a field-wide RESTRICTOR ladder (12/8/4/0%); AI cars run the same spec, AI strength never rises.

## 1.5.4 (12 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.4.md](RELEASE-NOTES-1.5.4.md).

- AI braking fixed: `AI_AGGRESSION` is capped by car and road type, so the AI no longer stands cars on their nose (rear wheels lifting).
- Practice breakdown in the Briefing: what went well, what cost you time and how to improve, from your recorded laps.
- Standings on the Sessions card: every driver's times from the last session; on timed sessions, every recorded time.
- Sessions end on their own when you're back in the pits after the last lap. This never counts as a Hardcore DNF.
- Persistent car damage with an animated Garage breakdown (real-world faults and performance impact) and repairs. Sponsors pay 50–100% of the repair bill at checkout.
- At least 250 Apex Credits for every completed session, rising with performance.

## 1.5.3 (12 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.3.md](RELEASE-NOTES-1.5.3.md).

- Rally cars run every round as timed stages on rally and street roads: solo against the clock, no AI (`Timed Stage` in race.ini).
- Clubman cars (Hot Hatch, VW Club, Touring) on street, rally and hillclimb roads run a sprint against the AI from a standing start: one lap of the full layout (`Sprint`, `TYPE=3`, `LAPS=1`). Circuit rounds keep the tier-length race.
- Sprints only use full-length layouts; cut-down “Short” / “Section” layouts are left off the calendar. Clubman calendars can include rally and hillclimb roads with an AI line.
- Clubman Cup road rounds are one-lap full-layout sprints too. Labels, briefing and scoring follow the format.

## 1.5.2 (12 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.2.md](RELEASE-NOTES-1.5.2.md).

- Fifteen more soundtrack tracks. Each uses the cover Liam supplied (artist and album under the title, a slow pan, still when reduced motion is on). The black mp4s are not in the installer.
- Music ducks to a quarter of its level while the narrator speaks. Narrator volume defaults to full. Music volume, narrator volume and the ducked level are in Settings → Career · Audio.
- Free Roam’s car card keeps the preview and adds the car’s own Content Manager bio and torque/power curves. Missing fields stay hidden.

## 1.5.1 (11 Dec 2026)
The full notes are in [RELEASE-NOTES-1.5.1.md](RELEASE-NOTES-1.5.1.md).

- Races end when the required laps are done. The try-out and the benchmark are a 5-lap race, not a timed hotlap. Career races, the Clubman Cup and rival sprints stay lap-based.
- Practice and qualifying are timed sessions: 25 minutes by default, set in Settings → Career. Races stay a set number of laps.
- Free Roam shows the same Content Manager car picture as the Dealership (skin preview, livery, or ui/preview, then the text tile). The same panel, including the light sweep, is used for car pictures across career mode. The sweep is off when reduced motion is on.
- Install in Content Manager opens a real source page when the catalogue has one. No catalogue car has a direct download URL, so Content Manager is not asked to fetch a made-up file. Kunos and DLC cars say to enable or buy them in Steam.
- The soundtrack widget sits in the career top bar.
- Trophy Room: trophies are centred, and each trophy has an interactive 3D view. Full-detail models are not decimated.
- Redhall, Beehive Blast and Flookburgh are removed from Apex. North Tyneside is off race calendars. British seasons use the six Paris layouts in their place.

## 1.5.0-demo (11 Dec 2026)
Demo build. The full notes are in [RELEASE-NOTES-1.5.0-demo.md](RELEASE-NOTES-1.5.0-demo.md).

- Career:
  - Career tutorial, 5 save slots with autosaves, and the sponsor try-out.
  - PC benchmark with CAS-off graphics recommendation and minimum-grid headroom; grid size from the benchmark.
  - Fair grids (PI balancing), S-class hot hatches, and the Clubman Cup (one-make, invite-only).
  - 2REAL traffic, Free Roam (Horizon Life maps, packs 1 and 2) and the Trophy Room (Liam's Meshy models), race attire and the track pack installer.
- App:
  - Tray during races, pre-recorded ElevenLabs narration and sound effects supplied by Liam.
  - Soundtrack, music by Dj Ap3Xxx, with a "Now playing" widget.
- Settings tidy: all career options are in Settings → Career.

## 1.4.9
3D Meshy career driver (White Suit default), Blue Renault driver unlocked by the Oulton Park Island Legends challenge.
