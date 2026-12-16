# Driver wardrobe: what Blender can and cannot do

## What the app already does

The driver (`driver_158.glb`) and every clothing item share a Mixamo skeleton (`mixamorig:Hips`, `Spine`, `Neck`, `Head`, fingers). At runtime `DriverViewer` binds a clothing GLB onto the driver by bone name (`boneKey` strips the `mixamorig` prefix). Helmets use a measured `HELMET_FIT` (scale, position, rotation) on the `HelmetMount` node. When a 3D overall is worn, the baked `Slot_suit` mesh is hidden except the neck collar, so the head does not show a hole.

Inspected: driver has 4 skins; suit/gloves/boots each have 1 skin and the same bone names. Binding by name is the right architecture. There is no automatic shrink-wrap at runtime.

## What is reasonable in Blender

Do this per item, on the driver body, in the same bind pose:

1. Import `driver_158.glb`. Do not re-rig it.
2. Model or import the clothing as a separate mesh, slightly larger than the body (about 2–4 mm offset) so it does not z-fight.
3. Skin it to the existing Mixamo armature. Weight transfer from the nearest body mesh is the right starting point; clean the fingers, collar, and cuffs by hand.
4. Export only the clothing mesh + armature as `<slot>_<name>.glb` (no animations). Keep Mixamo bone names.
5. Drop the file in `src/renderer/src/assets/attire3d/`. The viewer picks it up by file name.

Helmets are not skinned. Fit them on `HelmetMount` and add a `HELMET_FIT` entry if the shell does not sit.

## What is not reasonable

- Expecting one clothing mesh to fit every driver body. Each driver needs its own bind, or the clothing must be re-transferred.
- Runtime cloth simulation or automatic perfect fit. The app swaps skinned meshes; it does not solve collisions.
- Re-exporting the whole driver with clothing baked in. That breaks the interchangeable slots.

## Fit check

If a GLB's bones do not match, the viewer logs `[driver-3d] <file>: bones missing on this driver, skipped` and that piece is not shown. That is the signal to re-transfer weights in Blender, not to scale the mesh in code.
