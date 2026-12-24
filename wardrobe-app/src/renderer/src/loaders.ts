// Model loading for .glb/.gltf/.fbx/.obj (and unpacked Meshy zips), with sidecar textures.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

export interface InFile { name: string; data: Uint8Array }
export interface LoadedModel { root: THREE.Group; animations: THREE.AnimationClip[]; name: string; sourceFile: string }

const MODEL = /\.(glb|gltf|fbx|obj)$/i

export function pickModelFile(files: InFile[]): InFile | undefined {
  const models = files.filter((f) => MODEL.test(f.name))
  return models.find((f) => /\.glb$/i.test(f.name)) ?? models.find((f) => /\.gltf$/i.test(f.name)) ?? models.find((f) => /\.fbx$/i.test(f.name)) ?? models[0]
}

export async function loadModelFiles(bundleName: string, files: InFile[]): Promise<LoadedModel> {
  const main = pickModelFile(files)
  if (!main) throw new Error(bundleName + ': no .glb, .gltf, .fbx or .obj model found.')
  const urls = new Map<string, string>()
  for (const f of files) urls.set(f.name.toLowerCase(), URL.createObjectURL(new Blob([f.data as BlobPart])))
  const manager = new THREE.LoadingManager()
  manager.setURLModifier((url) => {
    const base = decodeURIComponent(url.split(/[\\/]/).pop() ?? url).toLowerCase()
    return urls.get(base) ?? url
  })
  const mainUrl = urls.get(main.name.toLowerCase())!
  try {
    if (/\.(glb|gltf)$/i.test(main.name)) {
      const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder)
      const g = await loader.loadAsync(mainUrl)
      return { root: g.scene, animations: g.animations, name: main.name.replace(MODEL, ''), sourceFile: bundleName }
    }
    if (/\.fbx$/i.test(main.name)) {
      const root = await new FBXLoader(manager).loadAsync(mainUrl)
      return { root, animations: root.animations ?? [], name: main.name.replace(MODEL, ''), sourceFile: bundleName }
    }
    const obj = new OBJLoader(manager)
    const mtl = files.find((f) => /\.mtl$/i.test(f.name))
    if (mtl) { try { const m = await new MTLLoader(manager).loadAsync(urls.get(mtl.name.toLowerCase())!); m.preload(); obj.setMaterials(m) } catch { /* plain obj */ } }
    const root = await obj.loadAsync(mainUrl)
    return { root, animations: [], name: main.name.replace(MODEL, ''), sourceFile: bundleName }
  } finally {
    setTimeout(() => { for (const u of urls.values()) URL.revokeObjectURL(u) }, 30_000)
  }
}

export function meshStats(root: THREE.Object3D) {
  let vertexCount = 0, triangleCount = 0
  const mats = new Set<THREE.Material>()
  let skinned = false
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    if ((m as THREE.SkinnedMesh).isSkinnedMesh) skinned = true
    const g = m.geometry
    vertexCount += g.attributes.position?.count ?? 0
    triangleCount += (g.index ? g.index.count : g.attributes.position?.count ?? 0) / 3
    for (const mm of Array.isArray(m.material) ? m.material : [m.material]) if (mm) mats.add(mm)
  })
  return { vertexCount, triangleCount: Math.round(triangleCount), materialCount: mats.size, skinned }
}
