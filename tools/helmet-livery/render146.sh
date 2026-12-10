#!/bin/bash
cd /workspace/helmet-livery/work
mkdir -p ../out/renders146
for k in rookie club national pro elite champion; do
  python3 - <<PY
import json
d=json.load(open('../out/textures/$k/render.json')); d['visor_rough']=0.07
json.dump(d,open('/tmp/r146_$k.json','w'))
PY
  ../tools/blender -b -P ../scripts/scene2.py -- ../out/textures146/$k ../out/renders146/$k 1280 40 hero,side,rear /tmp/r146_$k.json 2>&1 | grep -E "Saved|rror"
done
echo ALLDONE
