import type { LapTrace } from '../types'

export type Channel = Exclude<keyof LapTrace, 'd'>

/** v1.5.33: [min, max] of the finite values, by loop (Math.min(...a) throws on very long arrays). [0, 0] when empty. */
export function extent(a: readonly number[]): [number, number] {
  let lo = Infinity, hi = -Infinity
  for (const v of a) if (Number.isFinite(v)) { if (v < lo) lo = v; if (v > hi) hi = v }
  return Number.isFinite(lo) ? [lo, hi] : [0, 0]
}

/** Binary search: index of last sample with d <= target. */
export function idxAt(d: number[], target: number): number {
  let lo = 0, hi = d.length - 1
  if (target <= d[0]) return 0
  if (target >= d[hi]) return hi
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (d[mid] <= target) lo = mid
    else hi = mid
  }
  return lo
}

export function valueAt(tr: LapTrace, ch: Channel, dist: number): number {
  const arr = tr[ch] as number[] | undefined
  if (!arr || !arr.length) return 0
  const i = idxAt(tr.d, dist)
  if (i >= tr.d.length - 1) return arr[arr.length - 1]
  const d0 = tr.d[i], d1 = tr.d[i + 1]
  const f = d1 > d0 ? (dist - d0) / (d1 - d0) : 0
  return arr[i] + (arr[i + 1] - arr[i]) * Math.max(0, Math.min(1, f))
}

export const timeAt = (tr: LapTrace, d: number) => valueAt(tr, 't', d)

/** Resample a trace onto a fixed distance grid. */
export function resample(tr: LapTrace, step: number, length?: number): LapTrace {
  const L = length ?? tr.d[tr.d.length - 1]
  const out: LapTrace = { d: [], t: [], speed: [], throttle: [], brake: [], steer: [], gear: [], rpm: [], x: [], y: [] }
  const chans: Channel[] = ['t', 'speed', 'throttle', 'brake', 'steer', 'gear', 'rpm', 'x', 'y', 'lockup', 'wheelspin', 'latG', 'lonG']
  for (const c of chans) if (tr[c]) (out as unknown as Record<string, number[]>)[c] = []
  for (let d = 0; d <= L; d += step) {
    out.d.push(d)
    for (const c of chans) {
      const arr = (out as unknown as Record<string, number[] | undefined>)[c]
      if (arr) arr.push(c === 'gear' ? (tr.gear[idxAt(tr.d, d)] ?? 0) : valueAt(tr, c, d))
    }
  }
  return out
}

/** Delta-to-reference time trace (positive = slower than reference) on a fixed grid. */
export function deltaTrace(lap: LapTrace, ref: LapTrace, step = 5): { d: number[]; delta: number[] } {
  const L = Math.min(lap.d[lap.d.length - 1], ref.d[ref.d.length - 1])
  const d: number[] = [], delta: number[] = []
  for (let x = 0; x <= L; x += step) {
    d.push(x)
    delta.push(timeAt(lap, x) - timeAt(ref, x))
  }
  return { d, delta }
}

export function smooth(arr: number[], w: number): number[] {
  const out = new Array(arr.length)
  for (let i = 0; i < arr.length; i++) {
    let s = 0, n = 0
    for (let j = Math.max(0, i - w); j <= Math.min(arr.length - 1, i + w); j++) { s += arr[j]; n++ }
    out[i] = s / n
  }
  return out
}

export const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
export const median = (a: number[]) => {
  if (!a.length) return 0
  const s = [...a].sort((x, y) => x - y)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
export const std = (a: number[]) => {
  if (a.length < 2) return 0
  const m = mean(a)
  return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1))
}
