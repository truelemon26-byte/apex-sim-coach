# Apex Career Sim 1.5.44

Complete circuits only for races. Unless an event is timed or a rally stage, every race now runs on a complete, closed circuit. Careers, saves, settings and laps carry over. This is a test build.

## 1. What counts as a complete circuit

- **Kept for races:** GP, club, oval and kart circuits, closed street circuits (Adelaide, Long Beach, Tamworth UK Streets) and closed road loops (the full Nordschleife and its Endurance layouts, Isle of Man, West Yorkshire Loop, High Force).
- **Timed stages and rally only:** point-to-point, A-to-B and one-way layouts (the `run` field in ui_track.json, the A2B tag, Street2Sim roads), hillclimbs (Trento-Bondone), Nordschleife Touristenfahrten, BTG and tourist layouts, Horizon Life and other open-world, highway and traffic maps (including the six Paris highway layouts), rally stages, drag strips, drift layouts and pads (Highlands Drift, the Kunos drift pad), and skidpads or test pads.
- A Kunos GP circuit that only carries the generic "drift" tag (Barcelona, Brands Hatch, Red Bull Ring, Silverstone…) is still a complete circuit. So are closed loops tagged "#freeroam".
- The track scanner now reads the `run` field from ui_track.json (clockwise, counter-clockwise, point-to-point…) and keeps it with the track.

## 2. Where it applies

- **Career seasons:** season pools, recommended tracks and new calendars (all non-rally series, including Clubman sprints and manufacturer clubs).
- **Clubman Cup:** cup calendars only pick complete circuits.
- **Rival challenges:** sprint, best-of-3 and small-grid challenges only pick complete circuits. Hotlap duels and rally stage time-offs are timed, so they can still use stage roads.
- **Saves in progress:** on the next content scan, unfinished race rounds (including ones already entered) and Clubman Cup rounds on a layout that is not a complete circuit move to a complete circuit and keep their dates. Open or accepted race challenges on such a layout are re-picked, or voided with the stake returned if no circuit is installed.
- **Manual swaps:** the Race weekend "Replace with…" list and Settings → Career · Tracks "Replace in season with…" only offer complete circuits for race rounds. Rally rounds still offer every stage road. The career engine refuses the swap as well.
- **Sponsor try-out:** Magione, which is a complete circuit. No change.

## 3. What did not change

- Rally series rounds still run as timed stages on rally roads, hillclimbs, point-to-point roads and the Paris layouts, exactly as before.
- Hotlap duels, stage time-offs and the hotlap / time-attack sessions from the Challenges page still accept any track.
- Free Roam maps are unchanged.

## 4. On Smokey's installed tracks (catalogued layouts)

- 16 of the 66 catalogued layouts are not complete circuits: Trento-Bondone, Nordschleife Touristenfahrten, Highlands Drift, the Kunos drift pad, the five ks_drag strips, and the Street2Sim and Drift Maps A2B roads (Bourne to Old Somerby, A19 and Howdon Road North Tyneside, plus the already-retired Flookburgh, Beehive Blast and Redhall roads).
- The other 50 stay available for races.

## 5. Tests changed

The new rule changed older tests that expected point-to-point roads in Clubman races:

- `career.test.ts`: the Hot Hatch pool no longer includes hillclimbs, and the classification test now runs a full circuit-length race.
- `event-formats-153.test.ts`: Clubman class rules accept rally and hillclimb roads only for timed events, and the Hot Hatch AC pool has no stock street layouts.
- `free-roam-maps.test.ts` and `retired-tracks.test.ts`: the Paris layouts are rally-only, and a retired Redhall round moves to a complete circuit.
- `two-real.test.ts`: the 2REAL season uses a closed street circuit.

New: `tests/complete-circuits-1544.test.ts`.
