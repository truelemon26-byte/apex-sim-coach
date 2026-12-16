import { convertFbxToGlb } from '../apex-sim-coach/src/main/trophies/fbxToGlb'
const D = '/workspace/engine-model-157/Meshy_AI_race_engine_20261212_image-to-3d-texture_fbx/Meshy_AI_race_engine_20261212_image-to-3d-texture'
convertFbxToGlb({ fbx: D + '.fbx', baseColor: D + '.png', normal: D + '_normal.png', metallic: D + '_metallic.png', roughness: D + '_roughness.png', out: '/workspace/engine-model-157/engine_lossless.glb' }, (m) => console.log(m))
  .then((r) => console.log(JSON.stringify(r, null, 1))).catch((e) => { console.error(e); process.exit(1) })
