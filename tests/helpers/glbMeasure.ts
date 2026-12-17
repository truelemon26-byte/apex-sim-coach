// Test helper (Phase 2 B5 attire audit): load a full-detail GLB in Node with three.js and measure it. Textures are
// stripped from the in-memory copy only (Node has no image decoder); geometry, skins and node transforms are untouched.
import { readFileSync } from 'fs'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

export interface GlbInfo { vertices: number; triangles: number; meshes: number; skinned: number; skins: number; armatureScale: number | null; extensions: string[]; size: [number, number, number]; min: [number, number, number]; max: [number, number, number]; centre: [number, number, number] }

function stripTextures(buf: Buffer): ArrayBuffer {
  const jsonLen = buf.readUInt32LE(12)
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'))
  const bin = buf.subarray(20 + jsonLen)
  delete json.images; delete json.textures; delete json.samplers
  for (const m of json.materials ?? []) {
    const p = m.pbrMetallicRoughness ?? {}
    delete p.baseColorTexture; delete p.metallicRoughnessTexture
    delete m.normalTexture; delete m.occlusionTexture; delete m.emissiveTexture
  }
  json.extensionsUsed = (json.extensionsUsed ?? []).filter((e: string) => e !== 'EXT_texture_webp' && e !== 'KHR_texture_basisu')
  json.extensionsRequired = (json.extensionsRequired ?? []).filter((e: string) => e !== 'EXT_texture_webp' && e !== 'KHR_texture_basisu')
  let text = JSON.stringify(json)
  while (Buffer.byteLength(text) % 4) text += ' '
  const j = Buffer.from(text)
  const out = Buffer.concat([Buffer.alloc(12), Buffer.alloc(8), j, bin])
  out.write('glTF', 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8)
  out.writeUInt32LE(j.length, 12); out.write('JSON', 16)
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.length) as ArrayBuffer
}

export function glbJson(file: string): { extensionsUsed?: string[]; skins?: unknown[]; meshes?: unknown[] } {
  const buf = readFileSync(file)
  return JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'))
}

export async function measureGlb(file: string): Promise<GlbInfo> {
  await MeshoptDecoder.ready
  const buf = readFileSync(file)
  const raw = glbJson(file)
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await new Promise<{ scene: THREE.Object3D }>((res, rej) => loader.parse(stripTextures(buf), '', res as never, rej))
  gltf.scene.updateMatrixWorld(true)
  let vertices = 0, triangles = 0, meshes = 0, skinned = 0
  let armatureScale: number | null = null
  gltf.scene.traverse((o) => {
    if (/armature/i.test(o.name) && armatureScale == null) armatureScale = +o.scale.x.toFixed(4)
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    meshes++
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) skinned++
    const g = m.geometry
    vertices += g.attributes.position.count
    triangles += g.index ? g.index.count / 3 : g.attributes.position.count / 3
  })
  const box = new THREE.Box3().setFromObject(gltf.scene)
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3())
  const r = (v: number) => +v.toFixed(3)
  return { vertices, triangles, meshes, skinned, skins: raw.skins?.length ?? 0, armatureScale, extensions: raw.extensionsUsed ?? [], size: [r(size.x), r(size.y), r(size.z)], min: [r(box.min.x), r(box.min.y), r(box.min.z)], max: [r(box.max.x), r(box.max.y), r(box.max.z)], centre: [r(c.x), r(c.y), r(c.z)] }
}
