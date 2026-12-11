import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { prune, dedup, reorder, meshopt, weld, resample } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import { statSync } from 'node:fs'
await MeshoptEncoder.ready; await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const [,, inp, outp, mode] = process.argv
const doc = await io.read(inp)
const R = doc.getRoot()
await doc.transform(prune({ keepLeaves: true }), dedup(), resample())
if (mode !== 'plain') await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
for (const m of R.listMaterials()) if (m.getBaseColorTexture()) m.setName('Driver_atlas')
R.getAsset().generator = 'Apex Sim Coach driver pipeline (Meshy FBX + Blender 4.2 + gltf-transform)'
await io.write(outp, doc)
let tris = 0; for (const m of R.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3
console.log(outp, (statSync(outp).size / 1024).toFixed(0), 'KB', 'tris', tris)
console.log('meshes', R.listMeshes().map(m => m.getName()).join(','), '| skins', R.listSkins().length, 'joints', R.listSkins()[0]?.listJoints().length)
console.log('anims', R.listAnimations().map(a => `${a.getName()}(${a.listChannels().length}ch, ${a.listSamplers()[0]?.getInput()?.getMax([])[0].toFixed(2)}s)`).join(' '))
console.log('textures', R.listTextures().map(t => `${t.getName()||t.getURI()} ${t.getMimeType()} ${t.getSize()} ${(t.getImage().byteLength/1024).toFixed(0)}KB`).join(' | '))
console.log('materials', R.listMaterials().map(m => m.getName()).join(','))
console.log('nodes w/ HelmetMount', R.listNodes().filter(n => /Helmet|Slot/.test(n.getName())).map(n => `${n.getName()} t=${n.getTranslation().map(v=>v.toFixed(3))} s=${n.getScale()[0].toFixed(3)} parent=${n.getParentNode()?.getName()}`).join(' ; '))
