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
`tr-first-race` (Lights Out) now has Liam’s own full-detail 3D model `trophy_lights-out.glb`, bundled with the app (v1.5.42, `resources/trophies/`, still `trophy_lights-out.webp`). It is not part of the Trophy Pack install. The 1st, 2nd and 3rd place podium trophies are bundled the same way (`trophy_podium-1st.glb` … `trophy_podium-3rd.glb`); see `tools/trophies/v1542/`.

All models are personal use: replicas of real trophies (designs belong to their owners), the Piston Cup (Disney/Pixar) and the Funko-style figures.

## Full-detail models (v1.5, "Install trophy models")

The bundled GLBs above are **lower-detail copies** (decimated so they fit the repo). The app builds the **full-detail** model for each trophy from Liam's original Meshy downloads:

- Trophy Room → **Install trophy models**, or Settings → Career → Trophy models. The Trophy Room also offers it on first open when it finds `Desktop\Asseto\trophy` (and the `Meshy` folder beside it for the figures).
- For each original zip: extract (CRC-checked), convert FBX + PNG maps to one GLB in a utility process (`src/main/trophies/fbxToGlb.ts`), verify by SHA-256 (file, triangle count, every original map byte-for-byte inside the GLB), write `<userData>\trophies\<app-file>.glb` and `manifest.json`. Duplicate `(1).zip` downloads are skipped; the originals are only read.
- **Lossless:** every triangle is kept (only bit-identical vertices are merged), positions/normals are copied as-is, base-colour/normal/emission PNGs are embedded untouched (4096²), roughness + metallic are packed into one 2048² map with the same values. No decimation, no texture shrinking, no lossy compression.
- Runtime (`TrophyCabinet3D.tsx`, `trophyLoad.ts`): the cabinet shows the bundled copy at once and swaps each **earned** trophy for its full-detail model one at a time (GPU memory budget in `trophyInstall.ts`; the rest keep the lower-detail copy and say so); the inspector always loads the full model for the trophy you open, with a "Full detail · N triangles" / "Lower-detail copy" chip. Models are served to the renderer by the `apextrophy://` protocol, which only reads `<userData>\trophies\*.glb`.
- Command line (same code, used to install on the laptop): `npx vite build -c tools/trophies/vite.cli.config.mjs` with `ENTRY=src/main/trophies/cli.ts OUT=out/trophy-cli NAME=install-trophies.cjs`, then `node --max-old-space-size=8192 install-trophies.cjs --src <trophy folder> --src <Meshy folder> --dest "%APPDATA%\Apex Sim Coach\trophies"` (`--verify` re-hashes what is installed).
- Screenshots: `APEX_TROPHY_DIR=<folder of installed GLBs> node scripts/screenshots-trophies.mjs` (the env var overrides `<userData>\trophies`).
