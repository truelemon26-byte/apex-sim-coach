"""Watch the drop folders and open each new clothing file in Blender, fitted.

Drop a .glb, .gltf, .fbx or .obj into one of:

  suit/  gloves-left/  gloves-right/  boots-left/  boots-right/  helmet/

The file is fitted to the driver and Blender opens showing it. The fitted GLB
is written to the fitted/ folder next to the drop folders.
"""
import subprocess
import sys
import time
from pathlib import Path

SLOTS = ["suit", "gloves-left", "gloves-right", "boots-left", "boots-right", "helmet"]
EXTS = {".glb", ".gltf", ".fbx", ".obj"}

blender = sys.argv[1]
drop = Path(sys.argv[2])
repo = Path(sys.argv[3])
script = repo / "scripts" / "wardrobe-fit-one.py"
driver = repo / "src" / "renderer" / "src" / "assets" / "drivers3d" / "driver_158.glb"
fitted = drop / "fitted"
for slot in SLOTS:
    (drop / slot).mkdir(parents=True, exist_ok=True)
fitted.mkdir(parents=True, exist_ok=True)

seen = {}
print(f"Watching {drop}")
print("Drop a model into suit, gloves-left, gloves-right, boots-left, boots-right or helmet.")
print("Blender will open with it fitted. Close this window to stop.")

while True:
    for slot in SLOTS:
        folder = drop / slot
        for path in folder.iterdir():
            if not path.is_file() or path.suffix.lower() not in EXTS:
                continue
            key = (slot, path.name)
            stamp = path.stat().st_mtime
            if seen.get(key) == stamp:
                continue
            # Wait until the copy finishes.
            size = -1
            for _ in range(20):
                now = path.stat().st_size
                if now == size and now > 0:
                    break
                size = now
                time.sleep(0.3)
            seen[key] = path.stat().st_mtime
            print(f"fitting {slot}: {path.name}")
            subprocess.Popen([
                blender, "--python", str(script), "--",
                "--slot", slot, "--file", str(path),
                "--driver", str(driver), "--out", str(fitted),
            ])
    time.sleep(1)
