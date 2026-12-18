# Apex Career Sim 1.5.42

Liam's four new trophies are in the app in full-detail 3D: the 1st, 2nd and 3rd place podium trophies and the Lights Out trophy. The Collectibles Room 3D viewer is fixed. The AI field changes with the championship level, your current rival and your car upgrades, while races stay fair. Careers, saves, settings and laps carry over. This is a test build.

## Collectibles Room 3D viewer fix

- Full-detail collectible models could leave the 3D view empty and stuck on "Loading full detail…". The loader tried to hook a vertex buffer that has no upload callback on these meshopt models (quantised, interleaved vertex data), and the viewer's error handler then ignored the failure.
- The loader now hooks the shared buffer once, and a model that still fails to load falls back to its studio still instead of an endless loading state. Checked in the built app for all ten collectibles.

## Four new full-detail 3D trophies

| Trophy | Model | Triangles |
|---|---|---|
| 1st place | trophy_podium-1st.glb (6.5 MB) | 283,738 |
| 2nd place | trophy_podium-2nd.glb (5.5 MB) | 204,964 |
| 3rd place | trophy_podium-3rd.glb (7.4 MB) | 242,984 |
| Lights Out | trophy_lights-out.glb (6.0 MB) | 310,918 |

- Converted from Liam's Meshy downloads with the same pipeline as the v1.5.40 collectibles: every source triangle kept, lossless meshopt compression, 2048² maps. Each has a new studio still.
- They are bundled with the app in resources/trophies, so they show in 3D straight away without the Trophy Pack install. The Windows build check fails if any of the four GLBs or stills is missing or does not match its manifest.

### Podium 3D display

- A podium finish (1st, 2nd or 3rd) shows that place's trophy in 3D on its own plinth beside the podium steps. Drag to turn it; dragging the trophy does not close the celebration. With Reduce motion it does not turn on its own.
- The Trophy Room's Championships & awards tab has a new **Podium trophies** shelf with the three trophies. Each is earned by a real settled podium finish at that place, and repeats add to its count.

### Lights Out

- The Lights Out achievement (finish your first career race) now uses its own 3D trophy instead of the old 2D replica image, in the Trophy Room and in the inspector.
- It is credited as Liam's own design, made in Meshy. It is not presented as a copy of a real trophy.

## AI field

### Fresh European and International rosters

- European and International seasons now draw their AI drivers from their own pools of made-up names, different from the British field and from each other.
- The drivers promoted with you from the league below still join as front-runners. Nobody else from the lower field comes along.

### Cars matched to driver styles

- In European and International grids, each independent AI driver gets the car from the fair-grid pool that suits their driving style: a top-speed car for slipstream hunters, an acceleration car for late brakers and qualifiers, a cornering car for smooth-apex, trail-braking and wet-weather drivers, and an all-rounder for tyre whisperers. The choice uses each car's own power and weight.
- Cars are spread across the field before any model repeats. The existing fair-grid balancing (performance band, ballast and restrictor) still applies, so the field is varied but stays close in pace.
- Team leagues keep their team cars.

### Skill steps up with the championship level

- AI skill is +2 in the European Championship and +4 in the International Series, on top of the event tier. British seasons are unchanged.

### Rival aggression boost

- Your current rival (the storyline's nemesis: the driver you have met with the highest rivalry) races with boosted aggression while they are your rival: +15 raw AI aggression, and always above every other driver on the grid, within the existing AI-braking limits. Their skill level does not change.
- When they are no longer your rival, they go back to their normal aggression.

### Upgrades: the field keeps up, AI skill never changes

- When engine-bay power parts take restrictor off your car, the AI cars get a similar but not identical restrictor relief, set by each driver's style (power-led styles track it fully, cornering styles a little less). The field's relief is never more than yours.
- Player upgrades never change AI skill levels.
- One-make cups stay identical: no ballast and no restrictor on any car.

## Tests

New tests: tests/field-ai-1542.test.ts, tests/trophies-podium-1542.test.tsx and tests/collectibles-viewer-1542.test.ts.

All four trophy models were made by Liam Gate in Meshy and are for personal use only.
