// gltf-transform finish for trophy GLBs: prune, dedup, weld, reorder, meshopt (EXT_meshopt_compression). Textures stay webp.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { prune, dedup, reorder, meshopt, weld } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import { statSync } from 'node:fs'
await MeshoptEncoder.ready; await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const [,, inp, outp] = process.argv
const doc = await io.read(inp)
await doc.transform(prune(), dedup(), weld(), reorder({ encoder: MeshoptEncoder }), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
doc.getRoot().getAsset().generator = 'Apex Sim Coach trophy pipeline (Meshy FBX + Blender + gltf-transform)'
await io.write(outp, doc)
let tris = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3
console.log(outp.split('/').pop(), (statSync(outp).size / 1024).toFixed(0), 'KB', 'tris', tris, 'textures', doc.getRoot().listTextures().map((t) => `${t.getMimeType()} ${t.getSize()}`).join(' | '))
