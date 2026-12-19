// Full-detail collectible finish: dedup + prune + reorder + EXT_meshopt_compression (FILTER method, float attributes,
// no quantisation, no weld, no simplify). Every triangle and vertex of the Blender export is kept.
import { NodeIO, PropertyType } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { prune, dedup, reorder } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import { statSync, writeFileSync } from 'node:fs'
await MeshoptEncoder.ready; await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const [,, inp, outp, statsOut] = process.argv
const count = (doc) => { let t = 0, v = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { t += (p.getIndices()?.getCount() ?? 0) / 3; v += p.getAttribute('POSITION').getCount() } return { tris: t, verts: v } }
const doc = await io.read(inp)
const before = count(doc)
await doc.transform(dedup({ propertyTypes: [PropertyType.TEXTURE, PropertyType.MATERIAL] }), prune(), reorder({ encoder: MeshoptEncoder }))
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
doc.getRoot().getAsset().generator = 'Apex Career Sim collectibles pipeline (Meshy FBX + Blender + gltf-transform, full detail)'
await io.write(outp, doc)
const back = await io.read(outp)
const after = count(back)
const tex = back.getRoot().listTextures().map((t) => ({ mime: t.getMimeType(), size: t.getSize() }))
const res = { file: outp.split('/').pop(), bytes: statSync(outp).size, before, after, textures: tex, ext: back.getRoot().listExtensionsUsed().map((e) => e.extensionName) }
writeFileSync(statsOut, JSON.stringify(res))
console.log(JSON.stringify(res))
