# Apex Sim Coach 1.5.3: release notes

This build follows 1.5.2. Careers, saves and settings carry over. The About screen shows the version.

## Since 1.5.2

- **Rally cars run timed stages on rally and street roads.** Every rally round is a set of timed stages (3 / 4 / 5 / 6 by tier), solo against the clock with no AI car on the road. Content Manager starts each one as a single-car session from the start line, named `Timed Stage` in `race.ini`. The weekend, the calendar and the launch toast call them “Timed stage 1, 2…”. Scoring is unchanged: stage times against the stage targets, 10 seconds per invalid run.
- **Clubman cars run sprints on rally and street roads.** Hot Hatch, VW Club and Touring rounds on a street, rally or hillclimb road are a sprint against the AI from a standing start: `TYPE=3` race, `LAPS=1`, `DURATION_MINUTES=0`, `SPAWN_SET=START`, named `Sprint` in `race.ini`, with the normal class-matched AI grid. Practice and qualifying before it stay timed; qualifying sets the grid. The result comes from Assetto Corsa’s `race_out.json` and pays points and prize money like a race. Clubman rounds on circuits stay the usual tier-length race (8 / 10 / 12 / 15 laps).
- **Sprints are full track length.** A sprint is exactly one lap of the full layout: a point-to-point road from start to finish, or one full lap of a looped street layout. When a venue has a full layout and a cut-down one (“Short”, “Section”, “Half”, “Mini”, “Part”…), only the full layout goes on a Clubman or Clubman Cup calendar. A venue with only part layouts keeps its longest. Separate routes in one map (the six Paris layouts) are all kept.
- **Clubman calendars can now include rally and hillclimb roads** (still with an AI line, so the AI can race). Rallycross and kart tracks stay out. Circuit-only classes are unchanged.
- **Clubman Cup** rounds on roads are a one-lap full-layout sprint too; circuit cup rounds stay 6 laps.
- Labels: the weekend shows the format (Timed stage / Sprint / Race) and the session button reads “Sprint” on a sprint round; the calendar marks timed-stage and sprint rounds; the engineer briefing explains the format.

## Installer
- File: `ApexSimCoach-Setup-1.5.3.exe`
- SHA-256: `843788be1dc8d934964cfebbc348c26b0a44613f83b2dab9165b3afc036be65c`
- Size: 291,513,805 bytes

Built the same way as 1.5.2 (`npm run dist:win`: electron-vite, then electron-builder NSIS x64, here on Linux with system Wine). It is unsigned.
