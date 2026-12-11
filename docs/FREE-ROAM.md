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

## Maps pack 2 (11 Dec 2026): seven more Horizon Life maps
Supplied by Liam as RAR archives; installed into `content\tracks` on his laptop (RAR CRC checked on extraction, file counts and bytes matched the archive listing, SHA-256 of each archive and of every non-kn5 file recorded). None needed a backup (no folder was overwritten). All seven are open maps: not one layout has an `ai\fast_lane.ai`, a start grid, a timing line or point-to-point gates, so **all 29 layouts are Free Roam and none enters a series**.

| Map (folder) | Layouts | Author length | Needs HRL app |
|---|---|---|---|
| Hautes-Alpes (`horizon_hautes_alpes`) | 1 | 150 km | no |
| Guadalupe (`horizon_life_guadalupe`) | 1 | 25 km | no |
| Les Adrets de l’Estérel (`horizon_life_les_adret`) | 1 | 9 km | no |
| Mexico Roads (`horizon_life_mexico_roads`) | 1 | 50 km | no |
| Paris Île-de-France (`horizon_life_paris_idf_1.0`) | 6 | 35 km | **yes** (`extension\hrl_lods.lua`) |
| Singapore Project (`horizon_life_singapore_project_extension`) | 17 | “1700km” | no |
| Florida (`horizon_life_florida_1.0`) | 2 | 100 km | **yes** |

What changed in the app for them:
- **Scanner:** models are read when a layout has a traffic route and a length of 5 km or more, *or* a length that is not a believable lap (150 km, 100 km, 1700 km are “suspect”, so earlier versions skipped them). Each kn5 is read once and remembered by path, size and modified time (saved in `routemarkers.json`), so Singapore’s 17 layouts × 32 shared models cost one 9.5 GB read, once. The budget is 24 GiB of unremembered models per layout.
- **Picker:** maps are grouped (8 maps instead of 31 rows), with a layout chooser (“Where you start”) for multi-layout maps; Settings → Career groups layouts per map too.
- **Credit:** any map whose author link or tags say Horizon Life is credited to them, even if its folder is not in the registry.
- **Traffic:** 2REAL is offered only for a layout whose folder has `data\traffic.json` (all 29 do).
- **Mileage trophies per map:** 10, 50 and 150 miles on each map (summed over its layouts) add a trophy, alongside the overall 25 to 1,000 mile trophies. Trophies only; no credits, no ledger lines.
- Les Adrets ships `ai\lesadret.ai`, which AC does not load (it needs `fast_lane.ai`); with no timing either it stays Free Roam. Server AI splines (`.aip`) in the `AI SERVER` folders are not used.

## Credits
Maps are third-party content read from the driver's own AC install and credited to their authors on the map card and in Career → About & credits. Every map above is by Horizon Life (patreon.com/Horizon_Life), personal use only. Apex does not bundle, edit or share any map. The preview and outline pictures are the map's own `ui/preview.png` and `outline.png`.

## Tests and screenshots
`tests/free-roam.test.ts`, `tests/free-roam-maps.test.ts` (pack 2), `tests/free-roam-ui.test.tsx`, plus the Free Roam tab in `tests/routes-render.test.tsx`. Fixtures: `tests/fixtures/horizon-life-nevada.json` and `horizon-life-free-roam-maps.json` (real metadata only). Screenshots: `screenshots-free-roam/` (`node scripts/screenshots-free-roam.mjs`; real preview/outline images, FIXTURE career, FIXTURE stand-in kn5/apps).
