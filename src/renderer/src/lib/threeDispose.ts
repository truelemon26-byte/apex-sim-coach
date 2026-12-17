// v1.5.38 audit: frees everything a GLB viewer put on the GPU (geometries, materials, textures) and the WebGL context
// itself. The licence reveal and the Career → Licences preview load 10–17 MB full-detail models, so a viewer that only
// stopped its render loop kept every model it ever showed in GPU memory and leaked a WebGL context per ceremony.
type Disposable = { dispose?: () => void }
type MaterialLike = Disposable & Record<string, unknown>
type NodeLike = { geometry?: Disposable; material?: MaterialLike | MaterialLike[]; traverse?: (fn: (o: NodeLike) => void) => void }
type RendererLike = { dispose(): void; forceContextLoss?: () => void; renderLists?: { dispose(): void }; domElement?: { remove?: () => void } }

function disposeMaterial(m: MaterialLike) {
  for (const v of Object.values(m)) {
    const t = v as { isTexture?: boolean; dispose?: () => void } | null
    if (t && typeof t === 'object' && t.isTexture && typeof t.dispose === 'function') t.dispose()
  }
  m.dispose?.()
}

/** Dispose every geometry, material and texture under a scene / model root. Safe to call twice. */
export function disposeObject3D(root: NodeLike | null | undefined): number {
  if (!root) return 0
  let n = 0
  const visit = (o: NodeLike) => {
    if (o.geometry?.dispose) { o.geometry.dispose(); n++ }
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
    for (const m of mats) { disposeMaterial(m); n++ }
  }
  if (root.traverse) root.traverse(visit); else visit(root)
  return n
}

/** Release a WebGLRenderer and its context (the browser caps live contexts at ~16). */
export function disposeRenderer(r: RendererLike | null | undefined) {
  if (!r) return
  try { r.renderLists?.dispose() } catch { /* already gone */ }
  try { r.dispose() } catch { /* already gone */ }
  try { r.forceContextLoss?.() } catch { /* already gone */ }
  try { r.domElement?.remove?.() } catch { /* already gone */ }
}
