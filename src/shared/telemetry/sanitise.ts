// v1.5.33 telemetry frame validation. Every frame from every adapter passes through here before it reaches
// the lap recorder, the session-end monitor or the renderer. A NaN, an Infinity or a garbage value from a torn
// shared-memory read is repaired or dropped here, so it can never poison lap distance, lap times or coaching data.
import type { TelemetryFrame } from '../types'

export interface SanitiseResult { frame: TelemetryFrame | null; repaired: number }

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

/** Optional scalar fields and their sane range. Outside the range = garbage from a torn read: dropped. */
const RANGES: Partial<Record<keyof TelemetryFrame, [number, number]>> = {
  maxRpm: [0, 40000], lapPct: [-0.05, 1.05], trackLength: [0, 100000], lapTime: [-1, 86400], lastLapTime: [0, 86400], bestLapTime: [0, 86400],
  sector: [0, 64], x: [-1e6, 1e6], y: [-1e6, 1e6], z: [-1e6, 1e6], yaw: [-10, 10], fuel: [0, 2000], fuelCapacity: [0, 2000],
  lockup: [0, 1], wheelspin: [0, 1], lastSectorTime: [0, 86400], sectorCount: [0, 64], ffb: [-10, 10], wheelsOut: [0, 4],
  simSession: [-1, 20], sessionTimeLeft: [-86400, 864000], distanceTraveled: [0, 1e8], numberOfLaps: [0, 10000], flag: [0, 8], simStatus: [0, 3],
  penaltyTime: [0, 600], pitch: [-4, 4], roll: [-4, 4], slipAngle: [-180, 180], turboBoost: [-2, 10], drs: [0, 1], kersCharge: [0, 1], kersInput: [0, 1],
  tcLevel: [0, 100], absLevel: [0, 100], brakeBias: [0, 1], position: [1, 120], numCars: [1, 120], surfaceGrip: [0, 1.5], windSpeed: [0, 100],
  windDirection: [-360, 360], splitTime: [0, 86400], deltaLap: [-600, 600], airTemp: [-60, 70], trackTemp: [-60, 90], packetId: [-2147483648, 2147483647],
  graphicsPacketId: [-2147483648, 2147483647], ersRecoveryLevel: [0, 100], ersPowerLevel: [0, 100]
}
/** G channels: a crash can read 30 G for one sample; that spike is clamped so charts and maxima stay meaningful. */
const G_LIMIT = 10
const ARRAYS: Partial<Record<keyof TelemetryFrame, [number, number, number]>> = {
  // [length, lo, hi]
  tyreTemp: [4, -60, 400], tyreWear: [4, -0.1, 1.2], tyreWearRaw: [4, 0, 120], wheelSlip: [4, 0, 1000], slipRatio: [4, -50, 50], wheelSlipAngle: [4, -90, 90],
  wheelLoad: [4, 0, 100000], tyrePressure: [4, 0, 100], tyreTempInner: [4, -60, 400], tyreTempMiddle: [4, -60, 400], tyreTempOuter: [4, -60, 400],
  tyreDirt: [4, 0, 10], brakeTemp: [4, -60, 2000], suspensionTravel: [4, -2, 2], rideHeight: [2, -2, 2], velocity: [3, -500, 500],
  localVelocity: [3, -500, 500], angularVelocity: [3, -100, 100], carDamage: [5, 0, 1e6]
}

/** Returns a cleaned copy of the frame, or null when it is unusable (no sim, no clock). Never throws. */
export function sanitiseFrame(input: unknown): SanitiseResult {
  try {
    if (!input || typeof input !== 'object') return { frame: null, repaired: 0 }
    const src = input as TelemetryFrame
    if (typeof src.sim !== 'string' || !fin(src.time)) return { frame: null, repaired: 0 }
    const f = { ...src } as TelemetryFrame & Record<string, unknown>
    let repaired = 0
    const core = (k: 'speed' | 'throttle' | 'brake' | 'clutch' | 'steer' | 'rpm', lo: number, hi: number, dflt = 0) => {
      const v = f[k]
      if (!fin(v)) { f[k] = dflt; repaired++; return }
      const c = clamp(v, lo, hi)
      if (c !== v) { f[k] = c; repaired++ }
    }
    core('speed', 0, 250)
    core('throttle', 0, 1)
    core('brake', 0, 1)
    core('clutch', 0, 1)
    core('steer', -1, 1)
    core('rpm', 0, 40000)
    if (!fin(f.gear)) { f.gear = 0; repaired++ } else if (f.gear !== Math.round(f.gear) || f.gear < -1 || f.gear > 12) { f.gear = clamp(Math.round(f.gear), -1, 12); repaired++ }
    if (!fin(f.lap) || f.lap < 0 || f.lap > 100000) { f.lap = 0; repaired++ } else if (f.lap !== Math.floor(f.lap)) { f.lap = Math.floor(f.lap); repaired++ }
    // lap distance may legitimately be unknown: NaN tells the recorder to integrate speed instead
    if (!fin(f.lapDist) || Math.abs(f.lapDist) > 1e6) { if (f.lapDist !== undefined && !Number.isNaN(f.lapDist)) repaired++; f.lapDist = NaN }
    for (const k of Object.keys(RANGES) as (keyof TelemetryFrame)[]) {
      const v = f[k]
      if (v === undefined) continue
      const [lo, hi] = RANGES[k]!
      if (!fin(v) || v < lo || v > hi) { delete f[k]; repaired++ }
    }
    for (const k of ['latG', 'lonG', 'vertG'] as const) {
      const v = f[k]
      if (v === undefined) continue
      if (!fin(v) || Math.abs(v) > 100) { delete f[k]; repaired++ } else if (Math.abs(v) > G_LIMIT) { f[k] = clamp(v, -G_LIMIT, G_LIMIT); repaired++ }
    }
    for (const k of Object.keys(ARRAYS) as (keyof TelemetryFrame)[]) {
      const v = f[k] as unknown
      if (v === undefined) continue
      const [n, lo, hi] = ARRAYS[k]!
      if (!Array.isArray(v) || v.length !== n || !v.every((x) => fin(x) && x >= lo && x <= hi)) { delete f[k]; repaired++ }
    }
    if (f.weather !== undefined) {
      const w = f.weather
      if (!w || typeof w !== 'object' || !fin(w.rain)) { delete f.weather; repaired++ }
    }
    return { frame: f, repaired }
  } catch {
    return { frame: null, repaired: 0 }
  }
}
