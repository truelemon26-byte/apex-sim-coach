#!/bin/bash
cd /workspace/collectibles-work; mkdir -p raw logs maps
B=/workspace/helmet/blender-4.2.3-linux-x64/blender
one(){ IFS='|' read key tex stem fbx <<< "$1"; python3 prep_tex.py "$tex" "$stem" "maps/$key" "raw/$key.tex.json" > logs/$key.log 2>&1 && $B -b -P convert.py -- "$fbx" "maps/$key" "$key" "raw/$key.glb" "raw/$key.json" >> logs/$key.log 2>&1; [ -f raw/$key.glb ]; echo "$key exit $?"; }
export -f one; export B
cat jobs.txt | xargs -d '\n' -P 3 -I{} bash -c 'one "$@"' _ {}
echo ALLDONE
