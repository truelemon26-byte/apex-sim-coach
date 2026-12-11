# Meshy drivers, helmets and attire — a plain-English guide (v1.4.9)

This explains how your Meshy models get into Apex Sim Coach, how to swap the default driver, and how to make
clothing pieces that mix and match without building every combination.

## 1. How it works (the short version)

* Every driver uses the **same skeleton**: the Mixamo rig Meshy adds (52 bones named `mixamorig:Hips`, `mixamorig:Head`,
  `mixamorig:LeftHand`, …).
* A driver model is split into **four slots**: `helmet`, `suit`, `gloves`, `boots`. Each slot is its own mesh
  (`Slot_helmet`, `Slot_suit`, `Slot_gloves`, `Slot_boots`).
* A clothing piece is **one slot on the same skeleton**. When you put it on, the app hides that slot of the driver and
  attaches your piece to the driver's bones **by bone name**. Because each slot is separate, 5 suits × 5 gloves × 5 boots ×
  7 helmets is just 22 files, not 875 combinations.
* Helmets are **rigid** (they don't bend), so they don't need the skeleton: they sit on a mount point on the head bone
  (`HelmetMount`). Any of the seven helmets fits any driver.
* Racewear in the shop **recolours** the driver's own suit, gloves and boots through a colour mask (no new files needed).

## 2. Are Meshy models one piece?

Yes. Both drivers you made came out of Meshy as **one fused mesh** (helmet, suit, gloves and boots in a single surface
with one texture). Meshy's "parts" are just texture islands, not separate objects. The new helmet is also one piece
(the visor is part of the shell).

That's fine: the converter **splits the fused mesh into the four slots automatically**, using which bone each vertex
follows most (Head → helmet, hand and finger bones → gloves, feet and toes → boots, everything else → suit). When a
livery helmet replaces the baked one, a dark balaclava-and-collar piece fills the neck so you never see a hole.

**What to ask Meshy for** if you want cleaner pieces:
* For a **clothing piece**, generate the item on its own (e.g. "racing gloves only", "race suit only, no helmet, no
  head"), then rig it with **the same Mixamo auto-rig**, standing in the **same pose** as the driver (see below).
* For a **base driver**, ideally a body in a plain base layer (or the full kit is fine — the split handles it).
* Meshy can't output separate named sub-meshes from one generation, so make each piece as its own generation.

## 3. Export settings from Meshy

| Item | Format | Rig | Pose | Animations |
|---|---|---|---|---|
| Driver | **FBX** (preferred) or GLB | Mixamo (Meshy auto-rig) | A-pose or T-pose — keep the same one for everything | Pick any; the app uses Idle, a greeting, a celebration and a victory clip |
| Suit / gloves / boots | **GLB** (or FBX) | **Same** Mixamo rig | **Same pose** as the driver | None needed |
| Helmet | GLB or FBX | None (rigid) | Facing forward, upright | None |

Tips:
* "With skin" exports are the ones to send (the "without skin" ones are animation only).
* 60 fps is fine; the converter samples clips at 30 fps.
* Include the PBR maps (base colour, normal, roughness, metallic). The converter shrinks them.

## 4. Naming

* Drivers: anything you like; tell me the name (e.g. "Racing Driver In White Suit").
* Clothing pieces: `<slot>_<name>.glb`, lower case, words joined by hyphens — e.g. `gloves_carbon-black.glb`,
  `suit_rain-blue.glb`, `boots_classic-red.glb`. The slot must be `suit`, `gloves` or `boots` (helmets go in the helmet
  shop, see below). Anything not matching that pattern is ignored.
* The name after the slot becomes the button label ("Carbon Black").

## 5. Where files go

| What | Folder in the repo |
|---|---|
| Driver models | `src/renderer/src/assets/drivers3d/` — `driver_<name>.glb`, plus `driver_<name>.webp` (still) and `recolour_<name>.webp` (colour mask) |
| Clothing pieces | `src/renderer/src/assets/attire3d/` — `<slot>_<name>.glb` |
| Helmets | `src/renderer/src/assets/helmets3d/helmet_<key>.glb` and card stills `src/renderer/src/assets/helmets/<key>_{hero,side,rear}.webp` |

Raw Meshy downloads should be converted first (section 7) — don't drop a 60 MB FBX straight into the app.

## 6. How the app picks them up

* **Clothing pieces** are found automatically at build time: every `<slot>_<name>.glb` in `assets/attire3d` appears in
  **Driver & kit → Mix & match attire**. Pieces named after a locked driver (e.g. `…_renault-blue.glb`) stay locked until
  that driver is unlocked.
* **Driver models** are listed in one file: `src/shared/career/driver3d.ts` (`DRIVER_MODELS`).
* **Swapping the default driver is a one-line change** in that same file:
  `export const DEFAULT_DRIVER_MODEL_ID = 'white-suit'` — change it to another model's id. Nothing else needs touching:
  the career hub, Driver & kit, the picker and the unlocks all read from it.
* **Helmets** are listed in `HELMET_LIVERIES` in `src/shared/career/catalog.ts` (name, price, unlock, credit).

## 7. Converting (what I run)

The scripts live in `tools/driver3d/` (Blender 4.2 headless + glTF-Transform):

1. `convert.py` with a small JSON config (`cfg_white.json` is the template): imports the FBX, decimates if needed,
   splits the four slots, adds `HelmetMount` and the balaclava filler, keeps only the clips we use (renamed Idle,
   Greet, Celebrate, Victory) and exports a GLB with webp textures.
2. `driver_finish.mjs`: meshopt compression, de-duplication, animation resampling.
3. `recolour2.py`: builds the racewear colour mask for the new texture.
4. `attire_export.py`: exports one slot of a converted driver as a stand-alone clothing piece.
5. `helmet_conv.py` + `helmet_app.py`: decimates a Meshy helmet, turns it to face the same way as the other helmets,
   matches their width and puts its top where theirs is, so it fits the helmet viewer and the driver's head.

## 8. Size limits

| Item | Triangles | Textures | File size |
|---|---|---|---|
| Driver | ≤ 30,000 (white suit: 24,808 after decimating Meshy's 100,000) | base colour 2048², normal and metal/rough 1024², webp | ≤ 2 MB |
| Clothing piece | ≤ 20,000 | 1024² webp | ≤ 700 KB |
| Helmet | ≤ 40,000 (Iridium Charger: 32,308 from 2.3 million) | 2048² base, 1024² others | ≤ 4 MB |

## 9. How to test a new piece

1. Put the converted file in the right folder with the right name.
2. `npm test` — the asset tests check every driver/attire GLB is valid glTF, meshopt-compressed, on the 52-bone
   skeleton, one slot mesh per piece, with no animation, and within size.
3. `npm run dev`, open **Career → Driver & kit**, press your piece's button under **Mix & match attire**, drag the
   driver round and press **Wave / Celebrate** to see it move with the body. If a bone is missing the piece is skipped and
   the console says which.
4. Things to look for: gaps at the cuffs or collar (make the piece slightly bigger in Meshy), body poking through
   (the driver's own slot is hidden, so this only happens with neighbouring slots), or the piece floating (it was
   rigged in a different pose — re-export in the driver's pose).

## 10. Credits

All three Meshy models (Racing Driver In White Suit, Blue Renault Racer, Iridium Charger helmet) were made by Liam Gate
in Meshy. The Blue Renault Racer suit and the Iridium Charger paint carry real sponsor marks (Renault, Telefónica,
Red Bull, Oracle and others); they're for personal use, which is why the app says so next to them.

## Race-attire baseline (Meshy folder import)

Five helmets, four overalls and a pair of gloves from Liam's Meshy folder are in career mode as catalogue items (`HELMET_LIVERIES`, `RACEWEAR` in `src/shared/career/catalog.ts`).

- Unrigged overalls and gloves: `tools/attire` notes below. Each piece was scaled to the White Suit driver, matched to its posture, decimated to ~24k tris (suits) / 12k (gloves) and skinned to the 52-bone Mixamo skeleton in Blender (nearest-bone-segment weights for the overalls, nearest-surface transfer from the driver for the gloves). Export is a `suit_<id>.glb` / `gloves_<id>.glb` in `assets/attire3d`, run through the meshopt + webp finish.
- `WearItem.model` links the shop item to its GLB, so equipping swaps the mesh. `licence` gates the sale, `still` is the shop card render, `credit` carries the personal-use line.
- Recolour: `tools/attire/attire_mask.py <base.png> <mask.webp>` writes the R/G/B mask and prints the `refs` that go in `ATTIRE_RECOLOUR` (`driver3d.ts`). The mask lives in `assets/attire3d/masks/<file>.webp`.
- Helmets: decimated to ~32k tris, turned to face −Z, scaled to the 2.1085 width and topped at +1.07, same as the Iridium Charger.
