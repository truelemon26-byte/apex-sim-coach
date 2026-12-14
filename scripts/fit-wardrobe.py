"""Fit clothing onto the driver in Blender and fill the tears.

The clothing GLBs share the driver's Mixamo skeleton but have thousands of
open edges (239 small holes in each suit). This fills loops shorter than
--maxhole, shrinkwraps the result onto the driver's suit with a small offset,
and exports a GLB that keeps the armature, weights and textures.

Requires Blender 3.6+ (glTF importer with meshopt).

  blender --background --python scripts/fit-wardrobe.py -- --gap 0.003 --maxhole 48
"""
import argparse
import sys
from pathlib import Path

import bpy

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--driver", default="src/renderer/src/assets/drivers3d/driver_158.glb")
ap.add_argument("--attire", default="src/renderer/src/assets/attire3d")
ap.add_argument("--out", default="src/renderer/src/assets/attire3d-fitted")
ap.add_argument("--gap", type=float, default=0.003)
ap.add_argument("--maxhole", type=int, default=48)
args = ap.parse_args(argv)

root = Path(__file__).resolve().parent.parent
driver = (root / args.driver).resolve()
attire = (root / args.attire).resolve()
out = (root / args.out).resolve()
out.mkdir(parents=True, exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def import_glb(path):
    bpy.ops.import_scene.gltf(filepath=str(path))
    return list(bpy.context.selected_objects)

reset()
import_glb(driver)
body = next((o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("Slot_suit")), None)
if body is None:
    raise SystemExit("Slot_suit not found on the driver")
# Keep only the suit as the shrinkwrap target.
for o in list(bpy.data.objects):
    if o is not body:
        bpy.data.objects.remove(o, do_unlink=True)

for glb in sorted(attire.glob("*.glb")):
    reset()
    import_glb(driver)
    target = next(o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith("Slot_suit"))
    before = set(bpy.data.objects)
    import_glb(glb)
    clothes = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    for mesh in clothes:
        bpy.context.view_layer.objects.active = mesh
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.mesh.fill_holes(sides=args.maxhole)
        bpy.ops.object.mode_set(mode="OBJECT")
        mod = mesh.modifiers.new("fit", "SHRINKWRAP")
        mod.target = target
        mod.wrap_method = "NEAREST_SURFACEPOINT"
        mod.offset = args.gap
        bpy.ops.object.modifier_apply(modifier=mod.name)
    # Drop the driver from the export; clothing keeps its own armature.
    for o in list(bpy.data.objects):
        if o is target or o.name.startswith("Driver") or o.name.startswith("Slot_"):
            bpy.data.objects.remove(o, do_unlink=True)
    dest = out / glb.name
    bpy.ops.export_scene.gltf(filepath=str(dest), export_format="GLB", use_selection=False, export_skins=True)
    print(f"{glb.name}: filled holes <= {args.maxhole}, offset {args.gap} m -> {dest}")
