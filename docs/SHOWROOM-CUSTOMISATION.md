# Showroom customisation in Assetto Corsa

Showroom changes are written only to `content/cars/<car>/skins/apex_player`. Factory skins and AI cars are left alone, including on one-make grids. After a race, any factory skin that an older build recoloured is restored from `.apex-skin-backup`.

## 1. Parts that can be recoloured

What can be tinted depends on the KN5 materials of that car. The showroom maps materials into these groups when the model actually has them:

| Group | Typical materials | Varies by car |
| --- | --- | --- |
| Body paint | body, paint, chassis panels | Yes. Some mods use one atlas, some use separate panels. |
| Wheels and rims | rim, wheel, alloy | Yes. Stock wheels only recolour if the rim material is separate from the tyre. Fitted `apex_alloy` meshes take the alloy choice. |
| Brake calipers | caliper, brake | Yes. Many road cars share the caliper with the disc texture. |
| Glass tint | glass, window | Yes. A single glass texture tints every window together. |
| Lights | light, lamp, headlight | Yes. Emissive lights often ignore a colour tint. |
| Interior | seat, dash, interior | Yes. Only when the interior uses its own texture. |
| Carbon and trim | carbon, plastic trim | Yes. Carbon weaves usually should stay untinted. |

A car with no separate material for a group cannot recolour that group. The showroom skips it.

## 2. Safe places for extra 3D parts

Safe, visual-only mounts:

- `skins/apex_player/ext_config.ini` — CSP reads a skin config only for the car wearing that skin.
- Existing KN5 nodes such as the body, bumper, boot and roof. A mesh parented to those nodes follows the car.
- CSP `[MODEL_REPLACEMENT]` and `[SHADER_REPLACEMENT]` inside that skin config.

Reasonable visual parts: spoilers, splitters, diffusers, mirrors, roof scoops, exhaust tips, light bars, and 4x4 accessories such as a roof rack or snorkel, when they are parented to an existing node and do not replace the collision mesh.

Limits:

- These parts are visual. They do not change `data/*.ini` physics, mass, or aero unless the car's data is edited, which this app does not do.
- VR pays for every extra mesh and texture. Keep add-on models light.
- Do not add nodes to the shared car KN5. That file is used by every skin, including AI cars.

## 3. What is realistic

Realistic: paint, wheels the car can physically wear, caliper colour, glass tint, a lip spoiler, a splitter, a light bar on a 4x4, and a livery on the player skin.

Not realistic in this sim, and not offered: widebody kits that change the collision model, neon underglow that the KN5 cannot light, stance and camber beyond the setup screen, and Need for Speed body swaps. Those need a different car model, not a skin.
