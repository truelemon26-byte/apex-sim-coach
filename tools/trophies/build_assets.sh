#!/bin/bash
# Build the bundled trophy assets from the converted GLBs (see README in this folder).
set -e
cd "$(dirname "$0")/../.."
B=${BLENDER:-/workspace/helmet/blender-4.2.3-linux-x64/blender}
CONV=${CONV:-/workspace/trophy-intake-work/conv}
# a folder with @gltf-transform/* and meshoptimizer installed (the app's own node_modules doesn't carry them)
GT=${GT:-/workspace/helmet-livery/glb/node}; cp tools/trophies/trophy_finish.mjs $GT/
G=src/renderer/src/assets/trophies3d; S=src/renderer/src/assets/trophies; mkdir -p $G $S /tmp/trophy-stills
python3 -c "import json;[print(k,v[0],v[1]) for k,v in json.load(open('tools/trophies/mapping.json')).items()]" | while read id src dst; do
  node $GT/trophy_finish.mjs $CONV/$src.glb $PWD/$G/$dst.glb
  $B -b -P tools/trophies/trophy_still.py -- $CONV/$src.glb /tmp/trophy-stills/$dst.png 360 480 >/dev/null 2>&1
  python3 -c "from PIL import Image; Image.open('/tmp/trophy-stills/$dst.png').save('$S/$dst.webp', quality=82, method=6)"
done
