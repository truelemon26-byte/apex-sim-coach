// Loads one trophy GLB for the cabinet or the inspector. Full-detail models (up to ~1.2 M triangles, 4096² maps) are handled
// so the UI stays responsive: textures are uploaded to the GPU one per frame, the CPU copies of geometry and the decoded
// bitmaps are released afterwards, picking uses a simple proxy instead of ray-testing a million triangles, and nothing is
// decimated or down-scaled. Dark silhouettes skip the textures entirely (they would never be seen).
import type { Material, Mesh, Object3D, Texture, WebGLRenderer } from 'three'

type THREE = typeof import('three')
export interface LoaderLibs { T: THREE; GLTFLoader: typeof import('three/examples/jsm/loaders/GLTFLoader.js').GLTFLoader; MeshoptDecoder: typeof import('three/examples/jsm/libs/meshopt_decoder.module.js').MeshoptDecoder }

export const silhouetteMaterial = (T: THREE) => new T.MeshStandardMaterial({ color: 0x07090d, roughness: 0.55, metalness: 0.2, emissive: 0x0b1220, emissiveIntensity: 0.6 })
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
const MAP_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'] as const

export interface LoadOpts { full: boolean; silhouette?: boolean; envMapIntensity?: number; anisotropy?: number; isDead?: () => boolean }

export async function loadTrophyModel(L: LoaderLibs, renderer: WebGLRenderer, url: string, o: LoadOpts): Promise<Object3D> {
  const { T } = L
  const loader = new L.GLTFLoader(); loader.setMeshoptDecoder(L.MeshoptDecoder)
  if (o.silhouette) loader.register(() => ({ name: 'APEX_silhouette', loadMaterial: () => Promise.resolve(silhouetteMaterial(T)) }))
  const gltf = await loader.loadAsync(url)
  const root = gltf.scene
  const textures = new Set<Texture>()
  const aniso = Math.min(o.anisotropy ?? 8, renderer.capabilities.getMaxAnisotropy())
  root.traverse((obj) => {
    const mesh = obj as Mesh; if (!mesh.isMesh) return
    mesh.geometry.computeBoundingBox(); mesh.geometry.computeBoundingSphere()
    if (o.full) {
      // free the CPU copies once uploaded; picking never ray-tests the full mesh (see proxy in the cabinet)
      const free = function (this: { array: unknown }) { this.array = null }
      for (const a of Object.values(mesh.geometry.attributes)) (a as unknown as { onUpload: (f: () => void) => void }).onUpload(free as () => void)
      if (mesh.geometry.index) (mesh.geometry.index as unknown as { onUpload: (f: () => void) => void }).onUpload(free as () => void)
      mesh.raycast = () => {}
    }
    const mats = (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) as (Material & Record<string, unknown>)[]
    for (const m of mats) {
      if (o.envMapIntensity != null && 'envMapIntensity' in m) m.envMapIntensity = o.envMapIntensity
      for (const k of MAP_KEYS) { const t = m[k] as Texture | null | undefined; if (t && t.isTexture) { t.anisotropy = aniso; textures.add(t) } }
    }
  })
  if (o.full) {
    // one texture per frame: a 4096² map is ~90 MB on the GPU and uploading all of them in one frame would freeze the window
    for (const t of textures) { if (o.isDead?.()) break; renderer.initTexture(t); await nextFrame() }
    for (const t of textures) { const d = (t.source as { data?: { close?: () => void } }).data; if (d && typeof d.close === 'function') d.close() }
  }
  return root
}

export function disposeObject(root: Object3D) {
  root.traverse((o) => {
    const m = o as Mesh; if (!m.isMesh) return
    m.geometry.dispose()
    const mats = (Array.isArray(m.material) ? m.material : [m.material]) as (Material & Record<string, unknown>)[]
    for (const mat of mats) { for (const v of Object.values(mat)) if (v && (v as Texture).isTexture) (v as Texture).dispose(); mat.dispose() }
  })
}
