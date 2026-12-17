# Apex Sim Coach 1.5.6: release notes

This build follows 1.5.5. Careers, saves and settings carry over.

## Since 1.5.5

- **Pit repairs are off in Assetto Corsa: tyre changes and refuelling still work.** Stock AC has no switch for this, so Apex now installs a small CSP Lua app, **ApexDamagePersist**, into `<AC>\apps\lua\ApexDamagePersist\`. It installs itself the first time you launch a career session, and updates itself when a new Apex build ships a new version. It runs in the background every frame (`[CORE] LAZY = NONE`), so its window doesn't need to be open.
  - Every 2 seconds it sets the Quick Pit menu's repair spinners (`ac.getPitstopSpinners()` entries of type `repair`) to their minimum in all three presets. Fuel, tyre compound, pressure and wing spinners are never touched.
  - If AC still repairs or resets the car (a pit repair, or Esc → Return to pits), the app puts back the damage the car had before the stop: body (`physics.setCarBodyDamage`), suspension (`physics.setSuspensionDamage`) and engine (`physics.setCarEngineLife`). It only acts when the damage has actually dropped below the session's tracked peak, waits at least 0.25 s between attempts, and only ever puts damage back *up*. CSP invalidates a lap only when the car's state improves, so this never costs you a lap.
  - Its optional window (**Apex Damage** in the CSP apps bar) shows `Pit repairs: DISABLED (tyres & fuel allowed)`, whether Garage damage was loaded for this car, and live Front / Rear / Left / Right / Engine / Suspension status.
- **Unrepaired Garage damage goes onto the car in the sim.** Before AC starts a career session (weekend, timed stage, Clubman Cup with your own car, rival challenge), Apex writes `Documents\Assetto Corsa\cfg\extension\apex_damage.ini` with the car's unrepaired damage: `FRONT/REAR/LEFT/RIGHT/CENTRE` in %, suspension per wheel `SUSP_FL/FR/RL/RR` (0..1) and `ENGINE_LIFE` (1000 = new), both worked out from where the car was hit. It also writes `PIT_REPAIR_DISABLED=1` and the AC car model. About 1.5 s after the car loads, the app applies that damage to your car, but only when `ENABLED=1` and `CAR_MODEL` matches the car you're driving. New crashes add to it as usual.
  - Repairing the car in the Garage updates the file straight away: a full repair zeroes it (engine 1000), a part repair lowers just that zone, so the next session starts repaired.
  - When the session ends, Apex sets `ENABLED=0`, so sessions you start outside Apex are never touched. Hotlaps, Free Roam, try-outs and loaned cup cars always run with `ENABLED=0`. FIXTURE sessions start clean.
  - The v1.5.4 damage power restrictor is dropped whenever the app will put the real damage on the car, so the damage isn't counted twice.
  - Garage and Briefing both note that pit repairs are disabled (tyres & fuel only) and that unrepaired damage carries into the sim.
- **Repair cap: winning a race always pays more than a full repair.** The lowest race win in the career is now worked out from every tier's P1 prize and the one-make cup's P1 prize. It is **1,100 cr** (Clubman Cup P1; Clubman series P1 is 1,600 cr). No repair bill can cost more than **880 cr** (80% of that), even for a car with 100% damage in all five zones, before any discount or sponsor cover. When a car's uncapped bill would be higher, every zone is scaled down by the same factor, so zone-by-zone repairs never add up to more than the full repair. Parts-store and mechanic discounts and sponsor cover (50–100%) come off after the cap, so what you pay is always below the lowest race win too. After-race incident repair charges (weekend and cup) are held under the same cap. The Garage checkout shows the cap.

## CSP details (checked on Smokey's PC)

- CSP 0.3.2-preview2, build 4305, from `extension\config\data_manifest.ini`. The app's manifest needs `REQUIRED_VERSION = 2651`.
- The SDK definitions (`extension\internal\lua-sdk\ac_apps\lib.lua`) give these units:
  - `car.damage[0..3]`: km/h of collision, front/rear/left/right. Apex's shared-memory zones use the same values, and `BODY_FULL_KMH=100` maps them to 100%.
  - `car.suspensionDamage[0..3]`: 0..1.
  - `car.engineLifeLeft`: 1000 when new.
  - `physics.setSuspensionDamage`: takes a hit speed in km/h, so the app works out the km/h that gives the target 0..1 value.
- Apps get `physics.*` in offline sessions (`physics.allowed()`), as 2REAL and comfy map already rely on. Online, the app stays idle. No CSP setting needs changing.
