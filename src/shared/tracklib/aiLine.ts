// Parser for Assetto Corsa AI spline files (ai/fast_lane.ai). These hold the line the AI drives:
// a list of points (x, y, z, cumulative length, id) and — in version 7 files — an "extra" block per
// point with the AI's target speed, gas, brake, radius and track side distances.
//
// Layout (little-endian):
//   int32 version, int32 count, int32 lapTime(unused), int32 sampleCount(unused)
//   count × { float x, float y, float z, float length, int32 id }          (20 bytes)
//   [v7+] int32 extraCount, extraCount × 18 floats:                          (72 bytes)
//     speed, gas, brake, obsoleteLatG, radius, sideLeft, sideRight, camber, direction,
//     normal.xyz, length, forward.xyz, tag, grade
// AC is Y-up, so the map plane is (x, z).

export interface AiLine {
  version: number
  count: number
  x: number[]
  z: number[]
  y: number[]          // elevation
  d: number[]          // cumulative distance m (recomputed from geometry, robust to bad length fields)
  length: number       // closed-loop length m
  speed?: number[]     // m/s (normalised from file units)
  gas?: number[]
  brake?: number[]
  radius?: number[]
  sideLeft?: number[]
  sideRight?: number[]
  speedUnit?: 'm/s' | 'km/h'
}

export function parseAiLine(buf: ArrayBuffer | Uint8Array): AiLine {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength)
  if (dv.byteLength < 16) throw new Error('fast_lane.ai too short')
  const version = dv.getInt32(0, true)
  const count = dv.getInt32(4, true)
  if (version < 1 || version > 50) throw new Error(`Unsupported AI spline version ${version}`)
  if (count < 10 || 16 + count * 20 > dv.byteLength) throw new Error(`Bad AI spline point count ${count}`)
  const x: number[] = [], y: number[] = [], z: number[] = [], d: number[] = []
  let off = 16
  let acc = 0
  for (let i = 0; i < count; i++, off += 20) {
    const px = dv.getFloat32(off, true), py = dv.getFloat32(off + 4, true), pz = dv.getFloat32(off + 8, true)
    if (i > 0) acc += Math.hypot(px - x[i - 1], pz - z[i - 1], py - y[i - 1])
    x.push(px); y.push(py); z.push(pz); d.push(acc)
  }
  const length = acc + Math.hypot(x[0] - x[count - 1], z[0] - z[count - 1], y[0] - y[count - 1])
  const line: AiLine = { version, count, x, y, z, d, length }
  if (off + 4 <= dv.byteLength) {
    const extra = dv.getInt32(off, true)
    off += 4
    if (extra === count && off + extra * 72 <= dv.byteLength) {
      const speed: number[] = [], gas: number[] = [], brake: number[] = [], radius: number[] = [], sl: number[] = [], sr: number[] = []
      for (let i = 0; i < extra; i++, off += 72) {
        speed.push(dv.getFloat32(off, true)); gas.push(dv.getFloat32(off + 4, true)); brake.push(dv.getFloat32(off + 8, true))
        radius.push(dv.getFloat32(off + 16, true)); sl.push(dv.getFloat32(off + 20, true)); sr.push(dv.getFloat32(off + 24, true))
      }
      const finite = speed.filter((v) => Number.isFinite(v) && v > 0)
      if (finite.length > count * 0.5) {
        // AC stores m/s; some third-party tools write km/h. No circuit car sustains > 120 m/s (432 km/h).
        const max = Math.max(...finite)
        const unit = max > 120 ? 'km/h' : 'm/s'
        line.speed = speed.map((v) => (Number.isFinite(v) && v > 0 ? (unit === 'km/h' ? v / 3.6 : v) : 0))
        line.speedUnit = unit
        line.gas = gas.map((v) => Math.max(0, Math.min(1, v || 0)))
        line.brake = brake.map((v) => Math.max(0, Math.min(1, v || 0)))
        line.radius = radius; line.sideLeft = sl; line.sideRight = sr
      }
    }
  }
  return line
}

/** Builds a fast_lane.ai byte buffer (used by tests and to export a line). */
export function writeAiLine(pts: { x: number; y: number; z: number }[], extras?: { speed: number; gas: number; brake: number; radius?: number }[]): Uint8Array {
  const n = pts.length
  const size = 16 + n * 20 + (extras ? 4 + n * 72 : 0)
  const dv = new DataView(new ArrayBuffer(size))
  dv.setInt32(0, 7, true); dv.setInt32(4, n, true)
  let off = 16, len = 0
  pts.forEach((p, i) => {
    if (i) len += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z)
    dv.setFloat32(off, p.x, true); dv.setFloat32(off + 4, p.y, true); dv.setFloat32(off + 8, p.z, true); dv.setFloat32(off + 12, len, true); dv.setInt32(off + 16, i, true)
    off += 20
  })
  if (extras) {
    dv.setInt32(off, n, true); off += 4
    extras.forEach((e) => { dv.setFloat32(off, e.speed, true); dv.setFloat32(off + 4, e.gas, true); dv.setFloat32(off + 8, e.brake, true); dv.setFloat32(off + 16, e.radius ?? 0, true); off += 72 })
  }
  return new Uint8Array(dv.buffer)
}
