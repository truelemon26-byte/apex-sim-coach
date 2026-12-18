// Loads one trophy GLB for the cabinet or the inspector. Full-detail models (up to ~1.2 M triangles, 4096² maps) are handled
// so the UI stays responsive: textures are uploaded to the GPU one per frame, the CPU copies of geometry and the decoded
// bitmaps are released afterwards, picking uses a simple proxy instead of ray-testing a million triangles, and nothing is
// decimated or down-scaled. Dark silhouettes skip the textures entirely (they would never be seen).
import { disposeObject3D } from '../../lib/threeDispose'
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
      freeAfterUpload(mesh.geometry)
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

type Uploadable = { array: unknown; onUpload?: (f: () => void) => unknown }
type AttrLike = Uploadable & { isInterleavedBufferAttribute?: boolean; data?: Uploadable }
/**
 * v1.5.42: free the CPU copy of every vertex buffer once it is on the GPU. Meshopt-compressed GLBs with quantised
 * attributes (Liam's collectibles: NORMAL is int8 with a 4-byte stride) load as InterleavedBufferAttribute, which has
 * no onUpload of its own: the upload callback lives on its shared InterleavedBuffer (attr.data). Calling attr.onUpload
 * on those threw "onUpload is not a function" and the Collectibles Room 3D viewer never showed a model. Each buffer is
 * hooked once (interleaved attributes share one buffer).
 */
export function freeAfterUpload(geometry: { attributes: Record<string, unknown>; index?: unknown }) {
  const free = function (this: { array: unknown }) { this.array = null }
  const seen = new Set<Uploadable>()
  const hook = (a: AttrLike | null | undefined) => {
    const buf = a?.isInterleavedBufferAttribute ? a.data : a
    if (!buf || seen.has(buf) || typeof buf.onUpload !== 'function') return
    seen.add(buf); buf.onUpload(free as () => void)
  }
  for (const a of Object.values(geometry.attributes)) hook(a as AttrLike)
  hook(geometry.index as AttrLike | null | undefined)
  return seen.size
}

/** v1.5.39 full audit: the trophy viewers free models through the shared disposeObject3D (lib/threeDispose) like every other viewer. */
export function disposeObject(root: Object3D) {
  disposeObject3D(root as unknown as Parameters<typeof disposeObject3D>[0])
}
