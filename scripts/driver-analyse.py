"""Read a driver GLB and write a report the wardrobe can use out of the box.

Prints one line starting with REPORT:. Bones, slot meshes, clips, materials.
"""
import argparse
import json
import re
import sys
from pathlib import Path

import bpy

def bone_key(name: str) -> str:
    name = re.sub(r"^.*\|", "", name)
    name = re.sub(r"^mixamorig\d*[:_]?", "", name, flags=re.I)
    return re.sub(r"[^a-z0-9]", "", name).lower()

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument("--file", required=True)
ap.add_argument("--preview", default="")
args = ap.parse_args(argv)

bpy.ops.wm.read_factory_settings(use_empty=True)
path = str(Path(args.file).resolve())
try:
    bpy.ops.import_scene.gltf(filepath=path, import_webp_texture=True)
except Exception as exc:
    print("REPORT:" + json.dumps({"ok": False, "file": Path(path).name, "reason": "Blender could not import this GLB", "error": str(exc)[:400]}))
    raise SystemExit(0)
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
arm = arms[0] if arms else None
bones = [b.name for b in arm.data.bones] if arm else []
keys = [bone_key(b) for b in bones]
slots = [o.name for o in meshes if o.name.startswith("Slot_")]
clips = sorted({a.name for a in bpy.data.actions})
materials = sorted({m.name for m in bpy.data.materials})
needed = ["hips", "spine", "leftarm", "rightarm", "leftleg", "rightleg"]
missing = [n for n in needed if n not in keys]
suit = next((o for o in meshes if o.name.startswith("Slot_suit")), None)
report = {
    "ok": bool(arm and suit and not missing),
    "file": Path(args.file).name,
    "armature": arm.name if arm else None,
    "bones": len(bones),
    "boneSample": bones[:12],
    "slots": slots,
    "clips": clips,
    "materials": materials[:12],
    "missingCore": missing,
    "hasSuit": bool(suit),
    "reason": "ready" if arm and suit and not missing else "needs a Mixamo armature and a Slot_suit mesh",
}
print("REPORT:" + json.dumps(report))
