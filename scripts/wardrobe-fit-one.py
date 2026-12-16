"""Fit one dropped clothing file onto the driver and leave Blender open.

Called by wardrobe-watch.py. Not for --background: the window stays up so the
fit can be checked and saved.

  blender --python scripts/wardrobe-fit-one.py -- --slot gloves-left --file C:\\drop\\glove.glb
"""
import argparse
import sys
from pathlib import Path

import bpy

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--slot", required=True, choices=["suit", "gloves-left", "gloves-right", "boots-left", "boots-right", "helmet"])
ap.add_argument("--file", required=True)
ap.add_argument("--driver", default="")
ap.add_argument("--out", default="")
ap.add_argument("--gap", type=float, default=0.003)
args = ap.parse_args(argv)

root = Path(__file__).resolve().parent.parent
driver = Path(args.driver) if args.driver else root / "src/renderer/src/assets/drivers3d/driver_158.glb"
src = Path(args.file)
out_dir = Path(args.out) if args.out else root / "src/renderer/src/assets/attire3d-fitted"
out_dir.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)

def link_new():
    before = set(bpy.data.objects)
    return lambda: [o for o in bpy.data.objects if o not in before]

new = link_new()
bpy.ops.import_scene.gltf(filepath=str(driver))
driver_objs = new()
target = next((o for o in driver_objs if o.type == "MESH" and o.name.startswith("Slot_suit")), None)
if target is None:
    raise SystemExit("Slot_suit missing on the driver")

def import_any(path):
    mark = link_new()
    ext = path.suffix.lower()
    if ext in {".glb", ".gltf"}:
        bpy.ops.import_scene.gltf(filepath=str(path))
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(filepath=str(path))
    elif ext == ".obj":
        bpy.ops.wm.obj_import(filepath=str(path))
    else:
        raise SystemExit(f"unsupported file: {path.name}")
    return [o for o in mark() if o.type == "MESH"]

clothes = import_any(src)
if not clothes:
    raise SystemExit(f"no mesh in {src.name}")

# Left/right drops are positioned on that side of the driver before the fit.
side = None
if args.slot.endswith("-left"):
    side = "left"
elif args.slot.endswith("-right"):
    side = "right"

for mesh in clothes:
    if side:
        # Nudge onto the correct side so a single glove or boot lands on the right limb.
        xs = [v.co.x for v in mesh.data.vertices]
        cx = sum(xs) / len(xs) if xs else 0
        if side == "left" and cx > 0:
            mesh.location.x -= 2 * cx
        if side == "right" and cx < 0:
            mesh.location.x -= 2 * cx
    bpy.context.view_layer.objects.active = mesh
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    try:
        bpy.ops.mesh.fill_holes(sides=48)
    except RuntimeError:
        pass
    bpy.ops.object.mode_set(mode="OBJECT")
    # Transfer the driver's suit weights so the piece follows the Mixamo skeleton.
    arm = next((o for o in driver_objs if o.type == "ARMATURE"), None)
    if arm and not any(m.type == "ARMATURE" for m in mesh.modifiers):
        mesh.parent = arm
        mod = mesh.modifiers.new("arm", "ARMATURE")
        mod.object = arm
    wrap = mesh.modifiers.new("fit", "SHRINKWRAP")
    wrap.target = target
    wrap.wrap_method = "NEAREST_SURFACEPOINT"
    wrap.offset = args.gap
    bpy.ops.object.modifier_apply(modifier=wrap.name)
    mesh.select_set(True)

slot_name = args.slot.replace("-left", "").replace("-right", "")
stem = f"{slot_name}_{src.stem.lower().replace(' ', '-')}"
dest = out_dir / f"{stem}.glb"
bpy.ops.object.select_all(action="DESELECT")
for mesh in clothes:
    mesh.select_set(True)
bpy.context.view_layer.objects.active = clothes[0]
bpy.ops.export_scene.gltf(filepath=str(dest), export_format="GLB", use_selection=True, export_skins=True)
print(f"fitted {src.name} -> {dest}")

# Frame the clothing and leave the window open.
for o in driver_objs:
    o.hide_set(False)
bpy.ops.object.select_all(action="DESELECT")
for mesh in clothes:
    mesh.select_set(True)
bpy.context.view_layer.objects.active = clothes[0]
for area in bpy.context.screen.areas:
    if area.type == "VIEW_3D":
        for space in area.spaces:
            if space.type == "VIEW_3D":
                space.shading.type = "MATERIAL"
        override = {"area": area, "region": area.regions[-1]}
        with bpy.context.temp_override(**override):
            bpy.ops.view3d.view_selected()
        break
