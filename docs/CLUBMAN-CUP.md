# Clubman Cup (branch `clubman-cup`, version not bumped)

An invite-only, one-make cup that runs alongside the Clubman (tier-1) season. Code: `src/shared/career/cup.ts`; UI: Hub invitation card, Career → **Clubman Cup** tab; options: **Settings → Career · Clubman Cup**.

## Rules
- **Invitation** (derived from the career, nothing stored until he answers): 3 normal career races done (fixture results never count), an active tier-1 Hot Hatch / VW Club / Touring season, and at least 3 normal rounds still to run. Accept or decline; a decline is recorded for that season and the next Clubman season invites again.
- **One cup per Clubman series**: Hot Hatch, VW Club, Touring. The car is the best installed club-level (tier ≤ 2) career car: Liam's own matching car first, else the preference list (`CUP_PREFERENCE`: Abarth 500 → MiTo → Giulietta…; Golf Mk2 → Golf Mk1 → …; BMW M3 E30 → Mondeo → …), else a **loaned** cup car. Nothing installed → the card and tab say what to install; the invitation stays open.
- **Fair grid** (identical car, stock-spec model with no upgrade-stage variant, `FIXED_SETUP=1`, no setup files, `BALLAST=0`, `RESTRICTOR=0`): written into race.ini and verified from the generated file (`cupFairness`); the briefing shows the result and the launch is refused if it fails. General performance balancing is the `fair-grids` branch's job and is not duplicated.
- **Calendar**: cup rounds are dealt between the normal rounds still to run, one per gap, half a gap after the round they follow, and open once that round is done. 4 / 5 / 6 rounds by learning level (casual / semi-pro / pro), never more than rounds left. 6-lap sprint, no practice/qualifying, grid slot drawn from the event seed.
- **Tracks**: Clubman rules (street roads + circuits, any length, AI line needed), stock and mod mixed, same region as the normal season, new venues first, never the same venue as the normal rounds either side.
- **Grid**: Clubman independents (the season's grid size), clamped to the track's pit boxes. The rivals are the Clubman season's drivers with a pace spread squeezed to 60%.
- **Money**: entry 90 (Clubman entry is 150), control tyres free, prize 1,100 / 850 / 700 / 580 / 500 … (about 70% of the Clubman purse), 15 per clean lap, championship bonus 2,400 / 1,500 / 1,000. Owned car: normal maintenance and repair. Loan car: hire 2% of the car's price per round (min 60) covers servicing and damage; it never joins the garage.
- **Points**: the usual 25-18-15… table; a DNF scores nothing and pays nothing. Own standings table.
- **Awards**: `clubman-cup/<hothatch|vwclub|touring>/<champion|runner-up|third|round-win|perfect-season>` (see `cupAwardId`, `CUP_AWARD_IDS`). Each is also filed as a normal `Trophy` with `award` set, so the Trophy Room can map ids to models.
- **Saves**: `CareerState.cup` rides in the career save, slots and autosaves (a settled cup round triggers "race settled"). Older saves have no `cup` and load unchanged.
