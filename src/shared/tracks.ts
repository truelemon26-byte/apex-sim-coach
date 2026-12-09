// Demo track geometry built from real-world-like segment lists (straights + constant-radius arcs).
// Two straights per track are solved so the loop closes exactly; corner names follow the real circuits.

export interface Segment {
  kind: 'straight' | 'arc'
  length?: number      // straight length (m)
  radius?: number      // arc radius (m)
  angle?: number       // arc turn in degrees, + = right, - = left
  name?: string        // corner name (arcs)
  group?: string       // arcs sharing a group form one corner complex (e.g. chicane)
  adjust?: boolean     // straight length solved for closure
}

export interface TrackDef {
  id: string
  name: string
  country: string
  length: number
  segments: Segment[]
  elevation?: (frac: number) => number
  description: string
}

export interface TrackPoint { d: number; x: number; y: number; z: number; kappa: number; heading: number }

export interface TrackCorner {
  name: string
  number: number
  start: number   // m, where arc complex begins
  apex: number    // m, middle of arc complex
  end: number     // m
  direction: 'left' | 'right'
  radius: number
}

export interface BuiltTrack {
  def: TrackDef
  length: number
  points: TrackPoint[]   // every STEP metres
  step: number
  corners: TrackCorner[]
}

export const TRACKS: TrackDef[] = [
  {
    id: 'brands-indy',
    name: 'Brands Hatch Indy',
    country: 'United Kingdom',
    length: 1929,
    description: 'Short, undulating Kent classic. Paddock Hill drops away blind; Druids is a tight uphill hairpin; Clark Curve rewards a patient exit.',
    elevation: (f) => 8 * Math.sin(f * Math.PI * 2 + 0.6) - 6 * Math.max(0, Math.sin(f * Math.PI * 6)),
    segments: [
      { kind: 'straight', length: 300, adjust: true },
      { kind: 'arc', radius: 75, angle: 115, name: 'Paddock Hill Bend' },
      { kind: 'straight', length: 130, adjust: true },
      { kind: 'arc', radius: 21, angle: 170, name: 'Druids' },
      { kind: 'straight', length: 80 },
      { kind: 'arc', radius: 48, angle: -80, name: 'Graham Hill Bend' },
      { kind: 'straight', length: 330 },
      { kind: 'arc', radius: 70, angle: -40, name: 'Surtees' },
      { kind: 'straight', length: 110 },
      { kind: 'arc', radius: 140, angle: 30, name: 'McLaren' },
      { kind: 'straight', length: 40 },
      { kind: 'arc', radius: 85, angle: 165, name: 'Clark Curve' },
      { kind: 'straight', length: 60 }
    ]
  },
  {
    id: 'monza',
    name: 'Monza',
    country: 'Italy',
    length: 5793,
    description: 'Temple of speed. Huge stops into the chicanes, flat-out Curva Grande, double-apex Lesmos and the long Parabolica (Curva Alboreto) exit onto the main straight.',
    elevation: (f) => 3 * Math.sin(f * Math.PI * 2),
    segments: [
      { kind: 'straight', length: 1050, adjust: true },
      { kind: 'arc', radius: 14, angle: 85, name: 'Rettifilo (R)', group: 'Variante del Rettifilo' },
      { kind: 'straight', length: 18 },
      { kind: 'arc', radius: 16, angle: -85, name: 'Rettifilo (L)', group: 'Variante del Rettifilo' },
      { kind: 'straight', length: 160 },
      { kind: 'arc', radius: 360, angle: 75, name: 'Curva Grande' },
      { kind: 'straight', length: 480, adjust: true },
      { kind: 'arc', radius: 22, angle: -60, name: 'Roggia (L)', group: 'Variante della Roggia' },
      { kind: 'straight', length: 15 },
      { kind: 'arc', radius: 24, angle: 60, name: 'Roggia (R)', group: 'Variante della Roggia' },
      { kind: 'straight', length: 270 },
      { kind: 'arc', radius: 62, angle: 65, name: 'Lesmo 1' },
      { kind: 'straight', length: 170 },
      { kind: 'arc', radius: 50, angle: 50, name: 'Lesmo 2' },
      { kind: 'straight', length: 900 },
      { kind: 'arc', radius: 45, angle: -55, name: 'Ascari (L)', group: 'Variante Ascari' },
      { kind: 'arc', radius: 55, angle: 80, name: 'Ascari (R)', group: 'Variante Ascari' },
      { kind: 'arc', radius: 70, angle: -35, name: 'Ascari exit', group: 'Variante Ascari' },
      { kind: 'straight', length: 950 },
      { kind: 'arc', radius: 115, angle: 180, name: 'Parabolica' },
      { kind: 'straight', length: 200 }
    ]
  }
]

const STEP = 2
const rad = (deg: number) => (deg * Math.PI) / 180

function walk(segs: Segment[], lengths: number[]) {
  let x = 0, y = 0, h = 0 // heading 0 = +x, right turn = clockwise = negative math angle
  segs.forEach((s, i) => {
    if (s.kind === 'straight') {
      x += Math.cos(h) * lengths[i]
      y += Math.sin(h) * lengths[i]
    } else {
      const a = -rad(s.angle!)
      const r = s.radius!
      // integrate analytically
      const sgn = Math.sign(a)
      const cx = x - sgn * r * Math.sin(h)
      const cy = y + sgn * r * Math.cos(h)
      const h2 = h + a
      x = cx + sgn * r * Math.sin(h2)
      y = cy - sgn * r * Math.cos(h2)
      h = h2
    }
  })
  return { x, y, h }
}

/** Solve the two `adjust` straights so the loop closes. */
function closeLoop(def: TrackDef): number[] {
  const segs = def.segments
  const lengths = segs.map((s) => (s.kind === 'straight' ? s.length! : 0))
  const adj = segs.map((s, i) => (s.adjust ? i : -1)).filter((i) => i >= 0)
  if (adj.length !== 2) return lengths
  const base = walk(segs, lengths)
  const dirs = adj.map((ai) => {
    const l2 = lengths.slice(); l2[ai] += 1
    const p = walk(segs, l2)
    return { x: p.x - base.x, y: p.y - base.y }
  })
  // base + a*d0 + b*d1 = 0
  const det = dirs[0].x * dirs[1].y - dirs[0].y * dirs[1].x
  if (Math.abs(det) < 1e-6) return lengths
  const a = (-base.x * dirs[1].y + base.y * dirs[1].x) / det
  const b = (-dirs[0].x * base.y + dirs[0].y * base.x) / det
  lengths[adj[0]] = Math.max(20, lengths[adj[0]] + a)
  lengths[adj[1]] = Math.max(20, lengths[adj[1]] + b)
  return lengths
}

const cache = new Map<string, BuiltTrack>()

export function buildTrack(id: string): BuiltTrack {
  const hit = cache.get(id)
  if (hit) return hit
  const def = TRACKS.find((t) => t.id === id) ?? TRACKS[0]
  const lengths0 = closeLoop(def)
  const rawTotal = def.segments.reduce((a, s, i) => a + (s.kind === 'straight' ? lengths0[i] : Math.abs(rad(s.angle!)) * s.radius!), 0)
  const scale = def.length / rawTotal
  const lengths = lengths0.map((l) => l * scale)
  // Per-metre raw curvature
  const rawK: number[] = []
  const segMeta: { name?: string; group?: string; startIdx: number; endIdx: number; angle: number; radius: number }[] = []
  def.segments.forEach((s, i) => {
    const len = s.kind === 'straight' ? lengths[i] : (Math.abs(rad(s.angle!)) * s.radius! * scale)
    const n = Math.max(1, Math.round(len / STEP))
    const k = s.kind === 'arc' ? Math.sign(s.angle!) / (s.radius! * scale) : 0
    const startIdx = rawK.length
    for (let j = 0; j < n; j++) rawK.push(k)
    if (s.kind === 'arc') segMeta.push({ name: s.name, group: s.group, startIdx, endIdx: rawK.length, angle: s.angle!, radius: s.radius! * scale })
  })
  // Smooth curvature (clothoid-like transitions), circular moving average ~24 m
  const N = rawK.length
  const W = 6
  const kappa = rawK.map((_, i) => {
    let s = 0
    for (let j = -W; j <= W; j++) s += rawK[(i + j + N) % N]
    return s / (2 * W + 1)
  })
  // Normalise total turning to exactly 2π so the smoothed path closes
  const total = kappa.reduce((a, b) => a + b, 0) * STEP
  const corr = (2 * Math.PI) / Math.abs(total)
  for (let i = 0; i < N; i++) kappa[i] *= corr
  const pts: TrackPoint[] = []
  let x = 0, y = 0, h = 0
  for (let i = 0; i < N; i++) {
    const d = i * STEP
    pts.push({ d, x, y, z: def.elevation ? def.elevation(i / N) : 0, kappa: kappa[i], heading: h })
    h -= kappa[i] * STEP
    x += Math.cos(h) * STEP
    y += Math.sin(h) * STEP
  }
  // Distribute closure error linearly (tiny after loop solve)
  const ex = x, ey = y
  pts.forEach((p, i) => { p.x -= (ex * i) / N; p.y -= (ey * i) / N })
  // Corners: merge grouped arcs
  const corners: TrackCorner[] = []
  for (const m of segMeta) {
    const last = corners[corners.length - 1]
    if (m.group && last && last.name === m.group) {
      last.end = m.endIdx * STEP
      last.apex = (last.start + last.end) / 2
      last.radius = Math.min(last.radius, m.radius)
      continue
    }
    corners.push({
      name: m.group ?? m.name ?? `Turn ${corners.length + 1}`,
      number: corners.length + 1,
      start: m.startIdx * STEP,
      end: m.endIdx * STEP,
      apex: ((m.startIdx + m.endIdx) / 2) * STEP,
      direction: m.angle > 0 ? 'right' : 'left',
      radius: m.radius
    })
  }
  const built: BuiltTrack = { def, length: N * STEP, points: pts, step: STEP, corners }
  cache.set(id, built)
  return built
}

export function trackByName(name: string): TrackDef | undefined {
  const n = name.toLowerCase()
  return TRACKS.find((t) => n.includes(t.name.toLowerCase()) || n.includes(t.id))
}
