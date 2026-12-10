// Build one compact GLB per livery: shared helmet geometry + per-livery webp textures, meshopt-compressed.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMaterialsClearcoat, KHRMaterialsTransmission, KHRMaterialsIOR, KHRMaterialsSpecular } from '@gltf-transform/extensions'
import { reorder, quantize, meshopt, prune, dedup } from '@gltf-transform/functions'
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs'
await MeshoptEncoder.ready; await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
const T = '/workspace/helmet-livery/glb/tex', OUT = '/workspace/helmet-livery/glb/out'
mkdirSync(OUT, { recursive: true })
const keys = process.argv[2] ? process.argv[2].split(',') : ['rookie', 'club', 'national', 'pro', 'elite', 'champion']
for (const k of keys) {
  const doc = await io.read('/workspace/helmet-livery/glb/geo.glb')
  const root = doc.getRoot()
  const tex = (name) => { try { const buf = readFileSync(`${T}/${k}/${name}.webp`); return doc.createTexture(`${k}_${name}`).setImage(buf).setMimeType('image/webp') } catch { return null } }
  const mk = (part, o = {}) => {
    const m = doc.createMaterial(`${k}_${part}`)
    const base = tex(`${part}_base`), orm = tex(`${part}_orm`), norm = tex(`${part}_norm`)
    m.setBaseColorTexture(base).setMetallicRoughnessTexture(orm).setMetallicFactor(1).setRoughnessFactor(1).setDoubleSided(!!o.doubleSided)
    if (norm) m.setNormalTexture(norm)
    m.setAlphaMode(o.alpha ?? 'MASK').setAlphaCutoff(0.5)
    const coat = tex(`${part}_coat`)
    if (coat) { const cc = doc.createExtension(KHRMaterialsClearcoat).createClearcoat().setClearcoatFactor(1).setClearcoatRoughnessFactor(0.03).setClearcoatTexture(coat); m.setExtension('KHR_materials_clearcoat', cc) }
    if (o.transmission) { const tr = doc.createExtension(KHRMaterialsTransmission).createTransmission().setTransmissionFactor(1).setTransmissionTexture(tex(`${part}_trans`)); m.setExtension('KHR_materials_transmission', tr); const ior = doc.createExtension(KHRMaterialsIOR).createIOR().setIOR(1.58); m.setExtension('KHR_materials_ior', ior) }
    return m
  }
  const mats = { Helmet_main: mk('main'), Helmet_Component: mk('Component'), Helmet_glass: mk('glass', { transmission: true, alpha: 'MASK', doubleSided: true }), Helmet_inside: mk('inside', { doubleSided: true }) }
  for (const node of root.listNodes()) { const mesh = node.getMesh(); const m = mats[node.getName()]; if (mesh && m) for (const p of mesh.listPrimitives()) p.setMaterial(m) }
  doc.setLogger(console)
  await doc.transform(prune(), dedup(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
  root.listAsset; root.getAsset().generator = 'Apex Sim Coach helmet pipeline (Blender mesh + gltf-transform)'
  root.getAsset().extras = { livery: k }
  await io.write(`${OUT}/helmet_${k}.glb`, doc)
  console.log(k, (statSync(`${OUT}/helmet_${k}.glb`).size / 1024).toFixed(0), 'KB')
}
