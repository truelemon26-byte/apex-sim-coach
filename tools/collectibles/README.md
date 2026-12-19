# Collectibles pipeline (v1.5.40)

Liam's Meshy collectible figures → full-detail GLBs in `resources/collectibles` and stills in `src/renderer/src/assets/trophies`.

| Step | Script | What it does |
|---|---|---|
| 1 | `prep_tex.py` (system Python + Pillow) | The original PNG maps become 2048² maps: base colour as JPEG q95 4:4:4, normal as PNG, metallic and roughness as greyscale PNG. An emission map is used only if it is not all black. |
| 2 | `convert.py` (Blender 4.2, `-b -P`) | Imports the Meshy FBX, rebuilds one PBR material from the step 1 maps and exports a GLB. Nothing is decimated or simplified. Records the source vertex and triangle counts. |
| 3 | `finish.mjs` (gltf-transform 4 + meshoptimizer) | Runs dedup, prune and reorder, then `EXT_meshopt_compression` with the FILTER method on float attributes (no quantisation, no weld, no simplify). Re-reads the file to confirm the triangle and vertex counts are unchanged. |
| 4 | `collectible_still.py` (Blender) | Renders a 720×960 transparent studio still from the step 2 GLB (Blender can't read meshopt). The result is saved as webp q90. |
| 5 | `mkmanifest.py` | Writes `resources/collectibles/manifest.json` with the source and GLB triangle/vertex counts, the byte size and the SHA-256. The tests and `scripts/verify-win-build.mjs` check against it. |

Batch: `run.sh` runs steps 1–2 for every line of `jobs.txt` (key|texture folder|Meshy stem|FBX).

GLB vertices = every source vertex, plus the copies glTF needs where UV seams split a vertex. Triangles always equal the source exactly.

All figures are personal use only: Funko Pop–style figures made by Liam Gate in Meshy. Likenesses and team, sponsor and Funko marks belong to their owners.
