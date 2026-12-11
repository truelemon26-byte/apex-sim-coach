# Fair grids (career matchmaking)

Performance index (PI), computed only from real installed data (`src/shared/career/perf.ts`):

    bhp per tonne = power ÷ mass × 1000
    PI = 100 × √(bhp per tonne ÷ 150) × traction (RWD 1.00, FWD 0.99, AWD 1.02) × tyre grip ((DY_REF ÷ 1.25)^¼, clamped 0.97–1.03)

* Mass: `data/car.ini` TOTALMASS, else `ui_car.json` weight. Power: `ui_car.json` bhp (kW/PS converted), else `power.lut` peak
  (only for a car with no turbo). A non-turbo car whose `ui_car.json` and `power.lut` differ by more than 15% uses `power.lut`.
* Cars packed in `data.acd` are rated from `ui_car.json` only. A missing figure is never invented: the car gets a flagged,
  conservative estimate (class 75th-percentile power-to-weight) or stays unrated, is kept out of strict grids, and carries no ballast.
* Upgrade stage: the stage's own AC folder (Step 1/2, race version) is rated from its own `ui_car.json`. A stage with no folder of
  its own is rated as the base car and the briefing says so.

Selection (`balance.ts`): AI cars within ±4% (Settings → Career) of the player's PI (class median if the player's car has no data);
widened ×1.5, ×2, ×3 only when fewer than 3 car models fit; the briefing says so. Team leagues: both team-mates drive the same car.

Evening out: AC `BALLAST` (kg) and `RESTRICTOR` (%) in race.ini on AI cars above the target, split evenly in log terms; caps: ballast
≤ min(100 kg, 8% of mass) in 5 kg steps, restrictor ≤ 12%. The player's car is the reference and gets 0/0 unless "Include my car when
equalising" is on (Settings → Career), in which case the whole field is trimmed to one level and the briefing shows what the player got.

One-make cups: `buildOneMakeGrid` + `oneMakeLaunch` (identical car, BALLAST 0, RESTRICTOR 0 for everybody, `checkOneMake` verifies).

Settings → Career · Grid balance: `settings.careerBalance` = `{ enabled, tolerancePct, ballast, restrictor, equalisePlayer }`.
The race-briefing "Grid balance" panel is information only.

Data fix found on the way: `lenientJson` could not read real Kunos `ui_car.json` files (raw tabs inside the description string), so
bhp/weight/tags of those cars were silently empty. It now strips tabs as well as line breaks.
