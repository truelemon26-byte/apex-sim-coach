// Apex Wardrobe Creator — rigging and baking maths (pure, unit-tested).
// Skin-weight transfer: each clothing vertex takes a distance-weighted blend of the skin weights of its nearest
// driver-body vertices (inverse-distance squared, k neighbours), then influences are pruned to 4 and normalised.

export interface SkinSource {
  /** xyz per vertex, bind space */
  positions: ArrayLike<number>
  /** 4 joint indices per vertex */
  joints: ArrayLike<number>
  /** 4 weights per vertex */
  weights: ArrayLike<number>
  count: number
}

export interface TransferOptions { neighbours?: number; maxInfluences?: number; epsilon?: number }

/** Uniform grid over the source vertices for fast nearest-neighbour queries. */
class Grid {
  cell: number
  map = new Map<string, number[]>()
  min: [number, number, number]
  constructor(public src: SkinSource, cell: number) {
    this.cell = cell
    let mnx = Infinity, mny = Infinity, mnz = Infinity
    for (let i = 0; i < src.count; i++) { mnx = Math.min(mnx, src.positions[i * 3]!); mny = Math.min(mny, src.positions[i * 3 + 1]!); mnz = Math.min(mnz, src.positions[i * 3 + 2]!) }
    this.min = [mnx, mny, mnz]
    for (let i = 0; i < src.count; i++) { const k = this.key(src.positions[i * 3]!, src.positions[i * 3 + 1]!, src.positions[i * 3 + 2]!); const a = this.map.get(k); if (a) a.push(i); else this.map.set(k, [i]) }
  }
  key(x: number, y: number, z: number) { return Math.floor((x - this.min[0]) / this.cell) + ',' + Math.floor((y - this.min[1]) / this.cell) + ',' + Math.floor((z - this.min[2]) / this.cell) }
  nearest(x: number, y: number, z: number, k: number): { i: number; d2: number }[] {
    const cx = Math.floor((x - this.min[0]) / this.cell), cy = Math.floor((y - this.min[1]) / this.cell), cz = Math.floor((z - this.min[2]) / this.cell)
    const best: { i: number; d2: number }[] = []
    for (let ring = 0; ring < 96; ring++) {
      for (let dx = -ring; dx <= ring; dx++) for (let dy = -ring; dy <= ring; dy++) for (let dz = -ring; dz <= ring; dz++) {
        if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== ring) continue
        const a = this.map.get((cx + dx) + ',' + (cy + dy) + ',' + (cz + dz))
        if (!a) continue
        for (const i of a) { const ex = this.src.positions[i * 3]! - x, ey = this.src.positions[i * 3 + 1]! - y, ez = this.src.positions[i * 3 + 2]! - z; best.push({ i, d2: ex * ex + ey * ey + ez * ez }) }
      }
      // any vertex in a cell beyond this ring is at least `ring` cells away
      if (best.length >= k) {
        best.sort((p, q) => p.d2 - q.d2)
        if (best[k - 1]!.d2 <= (ring * this.cell) ** 2) return best.slice(0, k)
      }
    }
    best.sort((p, q) => p.d2 - q.d2)
    return best.slice(0, k)
  }
}

export interface TransferredSkin { joints: Uint16Array; weights: Float32Array; unweighted: number }

export function transferSkinWeights(target: ArrayLike<number>, targetCount: number, src: SkinSource, opts: TransferOptions = {}): TransferredSkin {
  const k = Math.max(1, opts.neighbours ?? 4)
  const maxInf = Math.max(1, Math.min(4, opts.maxInfluences ?? 4))
  const eps = opts.epsilon ?? 1e-9
  let ext = 0
  if (src.count) {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < src.count; i++) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a]!, src.positions[i * 3 + a]!); mx[a] = Math.max(mx[a]!, src.positions[i * 3 + a]!) }
    ext = Math.max(mx[0]! - mn[0]!, mx[1]! - mn[1]!, mx[2]! - mn[2]!)
  }
  const grid = new Grid(src, Math.max(1e-4, ext / Math.max(4, Math.cbrt(Math.max(1, src.count)) * 1.5)))
  const joints = new Uint16Array(targetCount * 4)
  const weights = new Float32Array(targetCount * 4)
  let unweighted = 0
  for (let v = 0; v < targetCount; v++) {
    const near = grid.nearest(target[v * 3]!, target[v * 3 + 1]!, target[v * 3 + 2]!, k)
    const acc = new Map<number, number>()
    if (near.length && near[0]!.d2 < 1e-12) {
      const i = near[0]!.i
      for (let j = 0; j < 4; j++) { const w = src.weights[i * 4 + j]!; if (w > 0) acc.set(src.joints[i * 4 + j]!, (acc.get(src.joints[i * 4 + j]!) ?? 0) + w) }
    } else {
      for (const n of near) {
        const infl = 1 / Math.max(n.d2, 1e-12)
        for (let j = 0; j < 4; j++) { const w = src.weights[n.i * 4 + j]!; if (w > 0) { const b = src.joints[n.i * 4 + j]!; acc.set(b, (acc.get(b) ?? 0) + w * infl) } }
      }
    }
    const top = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, maxInf)
    const sum = top.reduce((s, [, w]) => s + w, 0)
    if (sum <= eps) { unweighted++; continue }
    top.forEach(([b, w], j) => { joints[v * 4 + j] = b; weights[v * 4 + j] = w / sum })
  }
  return { joints, weights, unweighted }
}

/** Weight cleanup: drop influences below `threshold`, keep the strongest 4, normalise to 1. */
export function cleanWeights(joints: ArrayLike<number>, weights: ArrayLike<number>, count: number, threshold = 0.01): { joints: Uint16Array; weights: Float32Array; removed: number; fixedUnweighted: number } {
  const oj = new Uint16Array(count * 4), ow = new Float32Array(count * 4)
  let removed = 0, fixedUnweighted = 0
  for (let v = 0; v < count; v++) {
    const list: [number, number][] = []
    for (let j = 0; j < 4; j++) { const w = weights[v * 4 + j]!; if (w >= threshold && w > 0) list.push([joints[v * 4 + j]!, w]); else if (w > 0) removed++ }
    if (!list.length) {
      let bi = 0, bw = -1
      for (let j = 0; j < 4; j++) if (weights[v * 4 + j]! > bw) { bw = weights[v * 4 + j]!; bi = j }
      list.push([joints[v * 4 + bi]!, 1]); fixedUnweighted++
    }
    list.sort((a, b) => b[1] - a[1])
    const sum = list.reduce((s, [, w]) => s + w, 0)
    list.slice(0, 4).forEach(([b, w], j) => { oj[v * 4 + j] = b; ow[v * 4 + j] = w / sum })
  }
  return { joints: oj, weights: ow, removed, fixedUnweighted }
}

/** Rigid weights: every vertex fully bound to one bone (bone-attached items exported as skinned meshes). */
export function rigidWeights(count: number, boneIndex: number): { joints: Uint16Array; weights: Float32Array } {
  const joints = new Uint16Array(count * 4), weights = new Float32Array(count * 4)
  for (let v = 0; v < count; v++) { joints[v * 4] = boneIndex; weights[v * 4] = 1 }
  return { joints, weights }
}

/** Unit guess for imported models: Meshy/Blender exports are metres, some FBX files are centimetres or millimetres. */
export function guessUnitScale(maxDimension: number, driverHeight = 1.8): { scale: number; unit: 'm' | 'cm' | 'mm' } {
  if (maxDimension > 500) return { scale: 0.001, unit: 'mm' }
  if (maxDimension > 10) return { scale: 0.01, unit: 'cm' }
  return { scale: 1, unit: 'm' }
}
