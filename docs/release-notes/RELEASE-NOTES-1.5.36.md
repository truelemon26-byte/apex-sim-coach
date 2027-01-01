# Apex Career Sim 1.5.36

Phase 1 of the road from demo to full release: a career storyline, a proper motorsport education in the 12-month programme, a pack of new career animations, wiring for Liam's new sound effects and more depth across clubs, sponsors, teams and the later tiers. This is a test build.

## Storyline (Career → Storyline)

- Five acts follow your real career: Clubman Rookie, Paddock Underdog, Rival Feud & Media Pressure, Factory Seat & Dilemmas, and Pinnacle & Title Fight. Each act opens on real progress (races, licences, seasons and tiers), never on a timer.
- Cast: Sam Hollis (your race engineer), Diane Mercer (team principal), Rhys Calloway (Paddock Wire journalist) and a nemesis, who is always a real rival from your roster, never an invented name.
- 20 chapters show up as beat cards ("Act II · Chapter 3 of 4") when you reach them. They never cover a celebration and never show while Assetto Corsa is running.
- 7 story emails ask you to choose between 2 or 3 options. Each choice has real consequences: credits through the ledger, reputation, rivalry with your nemesis, sponsor morale (75+ pays 10% extra on retainers), team trust (helps seat negotiations), and story flags that unlock four storyline-only sponsors. Story emails also appear in the paddock inbox.
- Older saves catch up quietly: earlier chapters are recorded, only the latest one is shown, and emails from earlier acts lapse. FIXTURE or demo results never move the story.

## Apex Motorsport Academy (Programme)

- The 12 months are now 12 modules (AMA-01 to AMA-12), including Wet Weather & Changeable Grip, Setup Engineering & Telemetry Self-Analysis and Endurance & Stint Management.
- Each module has learning objectives and an interactive teaching diagram (braking zones, racing lines, trail-braking traces, tyre windows, stint curves and more). Tap a label to highlight it. With reduced motion on, the diagrams are static and fully labelled.
- Every drill has a 4-item pre-drive checklist.
- The old auto-generated quiz is replaced by 96 authored questions (2 a week), each with an explanation. Old answers aren't counted as answers to the new questions.
- A 10-question Module Exam per month (pass mark 8/10, 24 exam-only questions). Passing counts as that month's programme test in the Career Licence Centre and pays 2,500 Apex Credits once.
- Graduation (Month 12): all 12 exams plus the final drill passed on real telemetry earns the Graduation Certificate. The Skill Radar (9 axes) grows from your own answers, exam scores and drills.

## Animation Pack

- Contract signing with a sponsor reveal card (tier and archetype), car delivery bay reveal (the shutter rolls up on your new car), licence promotion stamp, championship position jumps with ▲/▼ delta badges on the Hub, a rival showdown face-off card on the Rivals tab, and story chapter beat cards.
- Every new animation respects Windows' reduced-motion setting and Settings → Reduce motion, with a static layout.

## Sound effects

- 22 slots: the original 14 plus 8 new ones (garage_door, repair, engine_start, press_camera, damage_warn, rival_alert, drill_pass, mail_in), triggered at the matching moments (garage door fitted, repair paid, car delivered and race intro, Press Room, damaged-car warning, rival face-off and story beats, drill and exam passed, new mail).
- They follow the Sound effects switch and Effects volume, never play while AC is running, and a missing file is silent. Drop files into resources/voiceover/sfx/ named after the slot (any audio format). See docs/VOICEOVER.md.
- No in-race callouts (Crew Chief handles those).

## Career depth

- Maker clubs: Audi, Hyundai, Opel and Lotus now have three cars each (adds the Audi TT Cup and TT VLN, Hyundai i30 N TCR, Opel Astra GSi 16v Gr.A, Lotus Exige V6 Cup and Evora GTC).
- Sponsors: 17 across four tiers (Clubman, Intermediate, Expert, Masters) with archetypes (steady retainer, podium bonus, clean-driver, storyline) and unlock rules, grouped by tier in Sponsors & teams.
- Teams: four new teams (Vortex GT Racing, Kestrel Formula Team, Halcyon Endurance, Apex Factory GT). A team-mate card shows real points and head-to-head in team leagues, plus team objectives. When a season ends, you get seat offers: accept, decline, or try once for +15% salary or +50% podium bonus. The outcome is fixed for each offer, so reloading can't re-roll it.
- GT4, GT3, Endurance and Formula have their own identity: signature venues, weekend format, pit windows, prize scaling (×1.15 to ×1.45) and reputation per podium. A tier card is on the Season planner.

## Under the hood

- No live ElevenLabs calls at all: the main process blocks every request to elevenlabs.io (fetch and every window), the voice cache is disk-only, and a test checks that no API call is ever made. No new clips were generated.
- Saves from 1.5.35 load unchanged. The new story, seat talks and contract fields are optional.

## Trust the certificate once on your PC (2 steps)

1. Download **Apex-Career-Sim-CodeSign.cer** and **Trust-Apex-Career-Sim-Cert.ps1** from this release into the same folder as the installer.
2. Right-click **Trust-Apex-Career-Sim-Cert.ps1** → **Run with PowerShell** (or run powershell -ExecutionPolicy Bypass -File .\Trust-Apex-Career-Sim-Cert.ps1). When Windows asks whether to install the certificate, check the thumbprint is **885FB85C9C2AF4AD168731F2BFAD6BDF48D9D348** and click **Yes**. The script then checks the installer's signature for you.

If you already trusted the certificate for 1.5.35, you don't need to do it again: it's the same certificate. The .cer file is the public certificate only. SmartScreen can still say "Windows protected your PC" for a new download. If it does, click **More info**, check the publisher reads **Apex Career Sim**, then **Run anyway**.

Nobody drove this build.
