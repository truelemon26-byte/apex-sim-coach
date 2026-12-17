// Engine GLB finish: weld → gentle meshopt simplify → reorder → quantize → meshopt; textures re-encoded to high-quality WebP.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { prune, dedup, weld, simplify, reorder, quantize, meshopt, textureCompress } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'
import sharp from 'sharp'
import { statSync } from 'node:fs'
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const [,, inp, outp, trisArg, colorPx, normalPx, mrPx, colorQ, normalQ] = process.argv
const doc = await io.read(inp)
const triCount = () => { let t = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) t += (p.getIndices()?.getCount() ?? 0) / 3; return t }
const before = triCount()
const target = Number(trisArg)
const steps = [prune(), dedup(), weld()]
if (target && target < before) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio: target / before, error: 0.0004, lockBorder: false }))
steps.push(reorder({ encoder: MeshoptEncoder }))
await doc.transform(...steps)
const name = (t) => t.getName()
await doc.transform(
  textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^baseColor/, resize: [+colorPx, +colorPx], quality: +colorQ, effort: 100 }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^normal/, resize: [+normalPx, +normalPx], quality: +normalQ, effort: 100 }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /^metallicRoughness/, resize: [+mrPx, +mrPx], quality: 92, effort: 100 }),
)
await doc.transform(quantize({ quantizePosition: 16, quantizeNormal: 12, quantizeTexcoord: 14 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
doc.getRoot().getAsset().generator = 'Apex Sim Coach engine pipeline (Meshy FBX → lossless GLB → gentle meshopt simplify + WebP PBR)'
await io.write(outp, doc)
const tex = []
for (const t of doc.getRoot().listTextures()) { const s = t.getSize(); tex.push(t.getMimeType() + ' ' + s.join('x') + ' ' + (t.getImage().byteLength / 1024).toFixed(0) + 'KB') }
console.log(JSON.stringify({ out: outp, trisBefore: before, trisAfter: triCount(), verts: doc.getRoot().listMeshes()[0].listPrimitives()[0].getAttribute('POSITION').getCount(), mb: +(statSync(outp).size / 1048576).toFixed(2), textures: tex }))
