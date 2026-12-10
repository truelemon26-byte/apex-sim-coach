# Can the equipped helmet livery appear in Assetto Corsa itself? (v1.4.6 investigation)

**Outcome: not implemented in 1.4.6. The helmet liveries are cosmetic inside Apex Sim Coach.** Nothing is written into the user's Assetto Corsa (AC) folders.

## How AC takes a driver helmet (from AC and Content Manager community documentation)
1. **Per-skin `skin.ini`** in `content/cars/<car>/skins/<skin>/` can point the driver at a helmet texture folder in a section for the driver model (for example `[driver]` or `[driver_rally]`) with a line such as `HELMET=\\<folder>`.
2. The texture itself lives in **`content/texture/driver_helmet/<folder>/`** and must be a **DDS in the exact UV layout of the driver model's helmet** (the Kunos driver models use files such as `HELMET_2012.dds`, `HELMET_2019.dds`; other driver models, e.g. the CSP/mod rally driver, use different layouts).
3. **Custom Shaders Patch (CSP)** can additionally swap the whole driver 3D model per skin (`ext_config.ini` → `[DRIVER3D_MODEL]`) and hide meshes, but it still textures the helmet from the same helmet DDS convention.

## Why 1.4.6 does not do it
* **UV mismatch.** The six liveries are painted on the GT3 helmet model supplied for the design (its own UV islands). AC's driver helmets use a different mesh and UV layout, per driver model. A texture copied across would be scrambled. Doing it properly means re-projecting each livery onto each Kunos driver-helmet UV template. The templates are Kunos assets that are not on the build box, and I will not guess their layout.
* **Many targets.** Different cars use different driver models and different helmet layouts. A livery would need a DDS per layout, and a `skin.ini` edit per car skin the career uses (including mod cars in Content Manager-managed folders).
* **Safety.** Editing `skin.ini` files in the user's AC install is only safe with a verified backup/restore tool, which can't be tested without a real AC install. It is untested on Windows/AC from the build box, so it shipped as design-and-in-app-only.

## What it would take (proposed 1.5 work, all additive and reversible)
1. Get the Kunos driver-helmet UV templates from the user's own AC install (read-only) and bake each livery into each layout as DDS (BC7 / DXT5, with the matching normal/roughness if the layout uses them).
2. Install only **new** files: `content/texture/driver_helmet/ApexSimCoach/<tier>/…`. No Kunos original is ever overwritten.
3. For each career car skin, add or edit a `HELMET=` line in that skin's `skin.ini`, **copying the original to `skin.ini.apex-backup` first**, and recording every touched file in an `apex-helmet-manifest.json`.
4. A **Restore AC helmets** button that replays the manifest (restores backups, deletes only files Apex created), plus a dry-run list before anything is written.
5. Test on a real Windows + AC + Content Manager install, with CSP on and off.
