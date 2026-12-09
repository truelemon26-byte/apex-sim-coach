// Step 3: turn OSM raceway ways into a layout outline. Builds a graph of the venue's raceway network
// and searches for the closed loop whose length best matches the documented layout length. Only a
// loop within 3% of the target is accepted; otherwise the layout gets no outline (placeholder).
export interface OsmWay { id: number; tags: Record<string, string>; pts: [number, number][] }
export interface Outline { path: string; lengthM: number; targetM: number; errPct: number; width: number; height: number; wayIds: number[] }

const EXCLUDE_NAME = /pit ?lane|boxengasse|pitlane|kart|drag strip|skid|access road|motocross|rallycross|dirt/i
export function usableWay(w: OsmWay): boolean {
  const t = w.tags
  if (/kart|motocross|rallycross|off_road|speedway/.test(t.sport ?? '') && !/motor/.test(t.sport ?? '')) return false
  if (t.raceway && /pit|kart|drag/.test(t.raceway)) return false
  if (t.service || t.area === 'yes' || t.historic) return false
  if (EXCLUDE_NAME.test(t.name ?? '') || EXCLUDE_NAME.test(t['name:en'] ?? '')) return false
  return true
}

type P = [number, number]
function project(ways: OsmWay[], center: { lat: number; lon: number }) {
  const k = Math.cos((center.lat * Math.PI) / 180)
  return ways.map((w) => ({ ...w, xy: w.pts.map(([la, lo]) => [(lo - center.lon) * 111320 * k, (la - center.lat) * 110540] as P) }))
}
const dist = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
const polyLen = (pts: P[]) => pts.reduce((s, p, i) => (i ? s + dist(pts[i - 1], p) : 0), 0)

interface Edge { id: number; a: number; b: number; pts: P[]; len: number; way: number }

function buildGraph(ws: (OsmWay & { xy: P[] })[]) {
  // node identity: exact coordinate (OSM shared nodes), then snap endpoints within 4 m
  const keyOf = (p: P) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`
  const count = new Map<string, number>()
  for (const w of ws) w.xy.forEach((p, i) => { const k = keyOf(p); count.set(k, (count.get(k) ?? 0) + (i === 0 || i === w.xy.length - 1 ? 2 : 1)) })
  const nodeId = new Map<string, number>()
  const nodePos: P[] = []
  const idOf = (p: P) => {
    const k = keyOf(p)
    let id = nodeId.get(k)
    if (id === undefined) {
      // snap to an existing node very close by (disconnected ways drawn with a small gap)
      id = nodePos.findIndex((q) => dist(p, q) < 4)
      if (id < 0) { id = nodePos.length; nodePos.push(p) }
      nodeId.set(k, id)
    }
    return id
  }
  const edges: Edge[] = []
  for (const w of ws) {
    let start = 0
    for (let i = 1; i < w.xy.length; i++) {
      const isNode = i === w.xy.length - 1 || (count.get(keyOf(w.xy[i])) ?? 0) > 1
      if (!isNode) continue
      const pts = w.xy.slice(start, i + 1)
      const a = idOf(pts[0]), b = idOf(pts[pts.length - 1])
      if (a !== b || pts.length > 3) edges.push({ id: edges.length, a, b, pts, len: polyLen(pts), way: w.id })
      start = i
    }
  }
  return { edges, nodePos }
}

/** Finds the simple cycle with total length closest to `target` (metres). */
export function bestCycle(edges: Edge[], target: number, maxSteps = Number(process.env.OUTLINE_STEPS ?? 3_000_000)): { edges: Edge[]; len: number } | null {
  const adj = new Map<number, Edge[]>()
  for (const e of edges) { (adj.get(e.a) ?? adj.set(e.a, []).get(e.a)!).push(e); (adj.get(e.b) ?? adj.set(e.b, []).get(e.b)!).push(e) }
  // prune dead ends (degree-1 nodes) repeatedly
  let changed = true
  const alive = new Set(edges.map((e) => e.id))
  while (changed) {
    changed = false
    for (const [n, es] of adj) {
      const live = es.filter((e) => alive.has(e.id) && e.a !== e.b)
      if (live.length === 1) { alive.delete(live[0].id); changed = true }
      if (live.length === 0) adj.delete(n)
    }
  }
  const E = edges.filter((e) => alive.has(e.id))
  let best: { edges: Edge[]; len: number } | null = null
  let bestErr = Infinity
  let steps = 0
  const hi = target * 1.04
  const nodes = [...new Set(E.flatMap((e) => [e.a, e.b]))].sort((x, y) => x - y)
  // heading of an edge when leaving node n (≈20 m along it) and when arriving at n
  const probe = (pts: P[]) => { let acc = 0; for (let i = 1; i < pts.length; i++) { acc += dist(pts[i - 1], pts[i]); if (acc >= 8) return pts[i] } return pts[pts.length - 1] }
  const out = (e: Edge, n: number): P => { const pts = e.a === n ? e.pts : [...e.pts].reverse(); const q = probe(pts); return [q[0] - pts[0][0], q[1] - pts[0][1]] }
  const arrive = (e: Edge, n: number): P => { const v = out(e, n); return [-v[0], -v[1]] }
  const smooth = (a: P, b: P) => { const la = Math.hypot(...a), lb = Math.hypot(...b); if (!la || !lb) return true; return (a[0] * b[0] + a[1] * b[1]) / (la * lb) > Math.cos((Number(process.env.OUTLINE_ANGLE ?? 110) * Math.PI) / 180) }
  for (const s of nodes) {
    // only cycles whose smallest node is s (avoids re-finding the same cycle)
    const usedNode = new Set<number>([s])
    const path: Edge[] = []
    const dfs = (n: number, len: number) => {
      if (++steps > maxSteps) return
      const prev = path[path.length - 1]
      for (const e of adj.get(n) ?? []) {
        if (!alive.has(e.id) || path.includes(e)) continue
        if (prev && !smooth(arrive(prev, n), out(e, n))) continue
        const m = e.a === n ? e.b : e.a
        if (m < s) continue
        const L = len + e.len
        if (L > hi) continue
        if (m === s) {
          if (path.length && !smooth(arrive(e, s), out(path[0], s))) continue
          const err = Math.abs(L - target)
          if (err < bestErr) { bestErr = err; best = { edges: [...path, e], len: L } }
          continue
        }
        if (usedNode.has(m)) continue
        usedNode.add(m); path.push(e)
        dfs(m, L)
        path.pop(); usedNode.delete(m)
      }
    }
    dfs(s, 0)
    if (steps > maxSteps) break
  }
  return best
}

function orderCycle(cycle: Edge[]): P[] {
  const pts: P[] = []
  // walk the cycle: find the shared node between consecutive edges
  let cur = (() => { const e0 = cycle[0], e1 = cycle[1]; return e1 && (e0.b === e1.a || e0.b === e1.b) ? e0.a : e0.b })()
  for (const e of cycle) {
    const seg = e.a === cur ? e.pts : [...e.pts].reverse()
    pts.push(...(pts.length ? seg.slice(1) : seg))
    cur = e.a === cur ? e.b : e.a
  }
  return pts
}

function rdp(pts: P[], eps: number): P[] {
  if (pts.length < 3) return pts
  const [a, b] = [pts[0], pts[pts.length - 1]]
  let idx = -1, dmax = 0
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]
    const L = dist(a, b)
    const d = L < 1e-6 ? dist(a, p) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / L
    if (d > dmax) { dmax = d; idx = i }
  }
  if (dmax <= eps) return [a, b]
  return [...rdp(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdp(pts.slice(idx), eps)]
}

export function outlineFor(ways: OsmWay[], center: { lat: number; lon: number }, targetM: number): Outline | null {
  const ws = project(ways.filter(usableWay), center)
  if (!ws.length || !targetM) return null
  const { edges } = buildGraph(ws)
  const c = bestCycle(edges, targetM)
  if (!c) return null
  const errPct = (Math.abs(c.len - targetM) / targetM) * 100
  if (errPct > 2) return null
  const pts = orderCycle(c.edges)
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1])
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
  const span = Math.max(maxX - minX, maxY - minY) || 1
  const S = 1000 / span
  const simp = rdp(pts, span / 900)
  const w = Math.round((maxX - minX) * S), h = Math.round((maxY - minY) * S)
  const path = simp.map(([x, y], i) => `${i ? 'L' : 'M'}${((x - minX) * S).toFixed(1)} ${((maxY - y) * S).toFixed(1)}`).join('') + 'Z'
  return { path, lengthM: Math.round(c.len), targetM: Math.round(targetM), errPct: +errPct.toFixed(2), width: w, height: h, wayIds: [...new Set(c.edges.map((e) => e.way))] }
}
