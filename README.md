# Apex Career Sim

**Official current installer (Beta 1.0.52 original Drive build):**  
https://drive.google.com/file/d/1U9n5OFbRKeM1XrosW1zbKybr3MyWLPYc/view?usp=drive_link

This is the main version. The GitHub source and other releases are development or patched builds and are **not** the primary installer. 3D showroom and save/load issues are still present in the GitHub v1.0.52 assets.

---

**Zero to pro sim racing driver in 12 months.** *(v1.1)* A desktop app that reads live telemetry from your sim, records every lap, breaks each session down corner by corner, and coaches you with specific advice based on the data. A 48-week programme with drills that are checked automatically keeps you progressing.

![Driver profile](screenshots-1.1/03-profile.png)

| | |
|---|---|
| ![Track breakdown](screenshots-1.1/10-track-breakdown.png) | ![Track library](screenshots-1.1/09-track-library.png) |
| ![Lesson with video](screenshots-1.1/14-lesson-video.png) | ![SimHub](screenshots-1.1/16-simhub-setup.png) |
| ![Onboarding](screenshots-1.1/01-onboarding.png) | ![Lap analysis](screenshots-final/02-lap-analysis.png) |

Screenshots come from the real built app (`npm run screenshots` for v1.0's set in `screenshots-final/`, `scripts/screenshots-1.1.mjs` for `screenshots-1.1/`). The data is the seeded demo history; the AC mod tracks shown in the library are a **generated fixture folder** (“Fixture Raceway”/“Fixture Park”), because the build machine has no sims installed.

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
- Everything is stored locally as JSON. A new profile starts completely empty: nothing is seeded, and every score is zero until you record real laps. (Developers can set `APEX_SEED_DEMO=1` to get sample data.)

## Official Installer Note

The main public installer is the original Drive build linked at the top of this file.  
GitHub releases (including v1.0.52) contain development or partially-fixed builds. The source tree on master is the ongoing development version (package.json 1.5.x) and is not the packaged Beta installer.

For the current recommended download use the Drive link above.
