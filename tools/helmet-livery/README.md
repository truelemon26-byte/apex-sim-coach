Design pipeline for the six helmet liveries (Blender 4.2 Cycles + Python/PIL/numpy). Not part of the app build.
`paint.py` paints the 4K livery textures, `vent_fix.py` (v1.4.6) gives the chin vent a satin-black material, `scene2.py` renders the hero/side/rear views
(`render146.sh` runs all six). The renders are converted to webp into `src/renderer/src/assets/helmets/`. The source helmet model is Liam's own download and isn't stored in this repo.
Paths inside the scripts point at the box layout (/workspace/helmet-livery).
