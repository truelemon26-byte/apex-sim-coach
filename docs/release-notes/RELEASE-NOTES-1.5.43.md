# Apex Career Sim 1.5.43

The Engine & Car Upgrade System: a Performance Index with a class cap, build philosophies, power vs reliability in the 3D Engine Bay, and mid-season R&D with practice calibration. Podium trophies now show how many times you have won that place in that tier. Careers, saves, settings and laps carry over. This is a test build.

## 1. Performance Index (PI) and class BoP cap

- Every owned car gets a PI from 0 to 1000, worked out from its build: PI = 3.4 × Acceleration + 3.3 × Top speed + 3.3 × Handling, using the build ratings (base car, upgrade stage, engine-bay parts weighted by calibration, paddle conversion and engine map). Damage and wear are condition, not spec, so they do not change PI.
- Each class (series, car tier and S-class grade) has a PI cap: the strongest stock car in the class, plus the stage gain the whole field shares, plus a fixed upgrade allowance of 120 PI.
- A build over the cap gets Balance of Performance on your car in race.ini: 5 kg of BALLAST for every started 10 PI over (up to 60 kg) and 1% RESTRICTOR for every started 15 PI over (up to 6%). The BoP is shown before launch and in the briefing.
- The Garage / 3D Engine Bay shows a PI chip and a Performance Index card with your PI, the class cap and the headroom, or an over-cap warning that says how to get back under the cap. The Race weekend page shows the same in its new upgrade strip.
- One-make cups stay identical: BALLAST 0 and RESTRICTOR 0 for every car.

## 2. Build philosophies

- Your build is read from the installed upgrade mix: **Straight-Line / Power**, **Corner-Speed / Grip**, **Endurance / Tyre-Kind**, or **Balanced**.
- Each philosophy has a track-type synergy, shown on the Build philosophy card and in the briefing.
- AI field cars get complementary philosophies, and their PI is set inside a band around your PI. The weekend grid shows each AI car's philosophy and PI. AI skill levels are not changed.

## 3. Power vs reliability and wear

- The Power vs reliability card in the 3D Engine Bay shows thermal load, engine wear and reliability.
- Thermal load starts at 30, rises by 4 per power-part level, and rises with the stage and the engine map. Each cooling package level lowers it by 9.
- Wear builds up per lap driven, faster when the engine runs hot. It lowers the reliability rating and, from 40% wear, costs a little power in Assetto Corsa: 1% from 40%, 2% from 60% and 3% from 80% RESTRICTOR on your car.
- Engine maps: Eco adds 1% RESTRICTOR and lowers wear; Aggressive takes 1% RESTRICTOR off while the stage still has some, and adds heat.
- Service removes wear for a fee. Rebuild resets the engine; the rebuild cost rises with output. Cooling packages can be bought up to level 3.
- Cars from older saves start healthy: 0% wear, standard map and no cooling package.

## 4. Mid-season R&D and practice calibration

- At about 40% and about 70% of a season, the AI field brings an R&D package. It is announced in the Paddock Feed and in the Inbox.
- Each package opens the AI cars' RESTRICTOR by 1% per 40 PI of your gain over stock, up to 1% per package and 2% per season. It changes car performance only; AI skill is unchanged.
- A newly fitted part starts at 0% calibration and gives half of the new level's gain until it is calibrated. Each clean practice lap adds 12.5% calibration; qualifying, race and stage laps add 5% each.
- A paid dyno session calibrates every part at once.
- Parts already fitted in older saves count as fully calibrated.

## Podium trophy counts per tier

- On the podium celebration, the trophy plinth beside the podium steps shows **×2, ×3, ×4, ×5…** next to the trophy name when you have won that place (1st, 2nd or 3rd) more than once in that event tier. The tier is named under it (for example "Tier 1 · Clubman"). A first win in that tier shows no badge.
- "Tier" here means the event tier of the round (Clubman, Intermediate and so on). Clubman Cup rounds count as their own "Clubman Cup" tier. FIXTURE results are not counted.
- In the Trophy Room, the Podium trophies shelf keeps its existing count across all tiers (for example "1st place trophy ×4"). Opening a podium trophy now also shows an "All tiers" chip and one chip per tier with that tier's count.
- Older saves are counted the same way from their recorded results; no new save data is needed.

## Honest caveats

- **What reaches Assetto Corsa:** the BoP ballast and restrictor, the wear power loss, the engine map restrictor change and the AI R&D restrictor relief are written into race.ini. The philosophy, its track synergy, the PI ratings themselves, thermal load and reliability ratings are career ratings and briefing information; they do not change Assetto Corsa physics beyond those race.ini values.
- **Stage 3 runs 0% restrictor:** at the Race stage the car already has 0% RESTRICTOR, so restrictor relief from power parts or the aggressive map cannot go below 0. BoP and wear can still add restrictor.
- **Older saves:** a heavily upgraded car from an older save can be over the new class PI cap straight away, so BoP may apply to it on the next launch.
- **Rival challenges** are not changed by the upgrade system.
- **Catalogue spec data:** PI uses the career catalogue's car ratings, not measured Assetto Corsa lap times.
- **Wear is counted per lap driven** in career sessions, not by engine temperature or time in Assetto Corsa.

## Tests

- `tests/upgrade-system-1543.test.tsx`: 32 tests for the four pillars.
- `tests/podium-count-1543.test.tsx`: 4 tests for the podium counts per tier, including the celebration badge (×2, ×3, ×4, ×5, and none for a first win) and the Trophy Room shelf and inspector.
- Full suite: 123 files, 1513 passed, 1 skipped.
