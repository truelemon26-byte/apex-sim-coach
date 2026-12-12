# Apex Sim Coach 1.5.4: release notes

This build follows 1.5.3. Careers, saves and settings carry over. The About screen shows the version.

## Since 1.5.3

- **AI braking fixed (rear wheels no longer lift).** The cause was the AI aggression written into `race.ini` (`AI_AGGRESSION`, up to 100 with the try-out offset). High aggression makes AC's AI brake later and harder. On light front-drive cars, and on bumpy street, rally and hillclimb roads, that pitched the car onto its nose until the rear wheels left the ground. Every launch path now caps the aggression it writes: 40 at most, 28 on roads, 22 for light, front-drive or short-wheelbase cars, and 18 for those cars on roads. AI skill (`AI_LEVEL`), and with it AI pace, does not change. The uncapped value is kept on the grid entry (`aiAggressionRaw`) so the try-out adaptation still works from it.
- **Practice breakdown in the Briefing.** After practice, the briefing card shows your best lap, median, clean-lap rate, theoretical best, lap spread, best-to-median gap, gap to the reference and lap trend, plus sector bests and spreads. Below that: what went well, what cost you time, and how to improve before qualifying. All of it comes from the laps you actually recorded. The engineer reads the summary aloud.
- **Standings on the Sessions card.** You see every driver's best lap, total time, laps and gap from the last session. Where Assetto Corsa wrote a result (`race_out.json`), the times are AC's own; otherwise they come from the pace targets. On timed stages and timed sessions you can open every recorded time, player and AI. Earlier sessions of the weekend can be picked, and the standings are saved with the round.
- **Sessions end when you're back in the pits after the last lap.** This covers practice and qualifying (clock run out or chequered flag) and races (race distance or chequered flag). Once you are in the pit lane and stopped for 2.5 seconds, Apex closes AC normally, so AC writes `race_out.json` the same as when you quit yourself. The session is flagged as completed, so Hardcore never counts it as a quit or a DNF.
- **Persistent car damage and Garage diagnostics.** AC's `carDamage` (front, rear, left, right, floor) is recorded after every session and adds up, to at most 100% per zone. Damage you don't repair carries into the next session and costs a little power on launch. The new **Damage & repair** tab in the Garage shows:
  - an animated zone map over the car's real preview
  - a condition gauge
  - performance-impact bars: top speed, cornering grip, braking stability, cooling, reliability risk and steering pull
  - a real-world fault list for each damaged area, such as radiator and splitter at the front, toe-link and suspension on the sides, and floor and diffuser underneath
  - a damage history

  Damaged cars are marked in the car list.
- **Sponsors pay part of every repair, taken off at checkout.** Sponsors pay 50% of every repair bill and you pay the rest. Each active sponsor adds 10% (two at most). A premium sponsor deal, a team contract and a grade-3 licence add 10% each, up to 100%, when repairs cost you nothing. The checkout shows the repair bill, the sponsor % and amount, and what you pay. The ledger records the full bill and the sponsor's share as separate entries. You can repair one zone or do a full repair; both play a repair animation.
- **At least 250 Apex Credits for every completed session.** Session pay starts at 250 Cr and rises with performance: clean laps, pace against the reference, finishing position, consistency, a clean session and personal bests. It comes on top of prize money and sponsor payments. A breakdown of each session's pay is shown under the standings.

## Installer
- File: `ApexSimCoach-Setup-1.5.4.exe`
- SHA-256: `27068a8d49f41e2c09b4199e30ebc644cf9263a556f1d7042b93e1956dbad9d2`
- Size: 291,528,831 bytes

Built the same way as 1.5.3 (`npm run dist:win`: electron-vite, then electron-builder NSIS x64, here on Linux with system Wine). It is unsigned.
