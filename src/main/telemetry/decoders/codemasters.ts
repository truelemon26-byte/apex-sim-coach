// Codemasters "legacy" UDP (extradata=3): DiRT Rally 2.0, DiRT 4, GRID series. 66 little-endian floats = 264 bytes.
import type { TelemetryFrame } from '../../../shared/types'

export const CM_FIELDS = {
  totalTime: 0, lapTime: 1, lapDistance: 2, totalDistance: 3, x: 4, y: 5, z: 6, speed: 7,
  velX: 8, velY: 9, velZ: 10, rollX: 11, rollY: 12, rollZ: 13, pitchX: 14, pitchY: 15, pitchZ: 16,
  wheelSpeedRL: 25, wheelSpeedRR: 26, wheelSpeedFL: 27, wheelSpeedFR: 28,
  throttle: 29, steer: 30, brake: 31, clutch: 32, gear: 33, gLat: 34, gLon: 35, lap: 36, rpm: 37,
  position: 39, fuel: 45, fuelCapacity: 46, inPit: 47, sector: 48, sector1: 49, sector2: 50,
  brakeTempRL: 51, totalLaps: 60, trackLength: 61, lastLapTime: 62, maxRpm: 63, idleRpm: 64, maxGears: 65
} as const

export function parseCodemasters(b: Buffer): Float32Array | null {
  if (b.length < 264) return null
  const out = new Float32Array(66)
  for (let i = 0; i < 66; i++) out[i] = b.readFloatLE(i * 4)
  return out
}

export function codemastersToFrame(v: Float32Array): TelemetryFrame {
  const F = CM_FIELDS
  const sp = v[F.speed]
  const fw = Math.min(v[F.wheelSpeedFL], v[F.wheelSpeedFR])
  const rw = Math.max(v[F.wheelSpeedRL], v[F.wheelSpeedRR])
  const gear = v[F.gear]
  return {
    sim: 'dirt',
    time: v[F.totalTime],
    speed: sp,
    throttle: v[F.throttle],
    brake: v[F.brake],
    clutch: v[F.clutch],
    steer: v[F.steer],
    gear: gear >= 10 ? -1 : Math.round(gear),
    rpm: v[F.rpm] * 10, // DiRT reports rpm / 10
    maxRpm: v[F.maxRpm] * 10 || undefined,
    lapDist: v[F.lapDistance],
    trackLength: v[F.trackLength] || undefined,
    lap: Math.round(v[F.lap]),
    lapTime: v[F.lapTime],
    lastLapTime: v[F.lastLapTime] || undefined,
    officialLaps: true, // sim lap counter + sim last-lap time are authoritative
    sector: Math.round(v[F.sector]),
    x: v[F.x], y: v[F.z], z: v[F.y],
    latG: v[F.gLat], lonG: v[F.gLon],
    fuel: v[F.fuel] || undefined,
    fuelCapacity: v[F.fuelCapacity] || undefined,
    inPit: v[F.inPit] > 0,
    lockup: v[F.brake] > 0.2 && sp > 5 ? Math.min(1, Math.max(0, (sp - fw) / sp) * 2) : 0,
    wheelspin: v[F.throttle] > 0.2 && sp > 3 ? Math.min(1, Math.max(0, (rw - sp) / sp) * 2) : 0
  }
}
