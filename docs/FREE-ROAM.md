# Free Roam (v1.5.3 work, branch `free-roam`)

Career → **Free Roam**: pick one of your own cars and an open map, set the time of day, weather and traffic, and drive with no opponents, no timing and no end.

## What counts as a Free Roam map
Evidence first, names last (`src/shared/career/freeRoam.ts`, `classifyLayout`):

1. A layout with an AI line (`ai/fast_lane.ai`) or kn5 route markers (`AC_START_n`, `AC_TIME_n_L/R`, `AC_AB_START/FINISH`, `AC_HOTLAP_START_n`) is a **race route** and goes to the series pools as before.
2. A large third-party layout with none of those is an **open map**. The scanner (`scanRouteMarkers`) streams the layout's kn5 files (only for non-Kunos layouts where the metadata suggests an open map, 4 GiB budget) and records what it found.
3. If the scan could not run, a word cue (cruise, open world, free roam, …) in the author's own description or tags is the fallback.
4. The driver can override either way per layout (Free Roam screen → map card).

All 66 layouts already on Liam's laptop are unchanged (a test asserts none becomes Free Roam).

## Launching
`session: 'freeroam'` writes a Practice session (`TYPE=1`), solo, spawn in the pits, `DURATION_MINUTES=600` (AC has no true "unlimited"), the chosen time of day (`TIME_MULT` 1, 5 or 10), weather and the car's current upgrade stage and active skin. No AI. It launches through Content Manager like every other session.

## Traffic (2REAL)
Built on the `two-real` branch (commit cherry-picked unchanged, so a later merge is clean). Traffic is offered only when 2REAL, its `traffic` mode, CSP ≥ 3425 and the layout's `data/traffic.json` are all present. Otherwise the drive runs without traffic and the screen says why. Police and carnage stay off. Density is capped by the benchmark (`maxAi`) so a tight PC is not overloaded.

## Rewards
Miles driven only, integrated from AC's own telemetry speed on AC's clock (glitches above 150 m/s and gaps over 1.5 s are ignored). Milestones (25, 100, 250, 500, 1000 miles) add a **trophy**. There is deliberately **no money**, so there is nothing to farm.

## Optional support apps
Horizon Life maps may ship `extension/hrl_lods.lua`, which needs the CSP app **HRL_Lods_Protect_V2** (`apps/lua/HRL_Lods_Protect_V2`; it does an online Patreon activation check). Apex only *detects* it (`detectHrlApp`). A map without `hrl_lods.lua` (Nevada Roads) never needs it; for one that does, the map card says so, and launching is never blocked.

## Credits
Maps are third-party content read from the driver's own AC install and credited to their authors on the map card and in Career → About & credits. Nevada Roads: Horizon Life (patreon.com/Horizon_Life), personal use only. Apex does not bundle, edit or share any map. The preview and outline pictures are the map's own `ui/preview.png` and `outline.png`.

## Tests and screenshots
`tests/free-roam.test.ts` (27), `tests/free-roam-ui.test.tsx` (1), plus `free roam` in `tests/routes-render.test.tsx`. Fixture: `tests/fixtures/horizon-life-nevada.json` (real metadata). Screenshots: `screenshots-free-roam/` (`node scripts/screenshots-free-roam.mjs`; real preview/outline images, FIXTURE career, FIXTURE stand-in kn5/apps).
