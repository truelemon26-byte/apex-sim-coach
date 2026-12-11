# Trophy Room asset pipeline (v1.5)

Liam's Meshy trophy models → bundled GLBs and stills for Career → Trophy Room.

| Step | Where | Script |
|---|---|---|
| 1. Decimate the big Meshy FBX zips to 250k tris + webp GLB (so they fit the 100 MiB copy limit) | Liam's laptop, Blender 5.2 | `laptop_run_pre.ps1` → `laptop_pre.py` |
| 2. Normalise: 1.0 m tall, base at origin, front −Y, 30k tris, 1024 px webp textures, preview render | box, Blender 4.2 | `trophy_conv.py` (batch: `/workspace/trophy-intake-work/conv_all.sh`) |
| 3. Transparent 360×480 studio still | box, Blender 4.2 (from the pre-meshopt GLB: Blender can't read meshopt) | `trophy_still.py` |
| 4. prune / dedup / weld / reorder / meshopt | box, gltf-transform (lives in `/workspace/helmet-livery/glb/node`) | `trophy_finish.mjs` |
| 5. All of 3–4 into `src/renderer/src/assets/trophies3d` + `assets/trophies` | box | `build_assets.sh` |
| 6. Regenerate `src/shared/career/trophyModels.ts` from `mapping.json` + `/workspace/trophy-refs` | box | `gen_table.py` |

`decode_meshopt.mjs` turns a meshopt GLB back into a plain one (for Blender re-renders).

Originals: `/workspace/meshy-intake/trophies/<item>/` (zips under 100 MiB, else the laptop-decimated GLB; each folder has a README with source and personal-use note).

Mapping: `mapping.json` (achievement id → [Meshy name, app file]). Awards and collectibles are listed in `src/shared/career/trophyRoom.ts` (`AWARD_MODELS`, `COLLECTIBLES`).
`tr-first-race` has no Meshy model yet: it shows `replica_tr-first-race.webp` (the replica reference image). Drop a model in, add it to `mapping.json`, run steps 2–6.

All models are personal use: replicas of real trophies (designs belong to their owners), the Piston Cup (Disney/Pixar) and the Funko-style figures.
