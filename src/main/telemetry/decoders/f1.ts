// EA SPORTS F1 23 / F1 24 / F1 25 UDP telemetry (packet format 2023/2024/2025), default port 20777.
import type { TelemetryFrame } from '../../../shared/types'

export const F1_HEADER_SIZE = 29
export const F1_TRACKS: Record<number, string> = {
  0: 'Melbourne', 1: 'Paul Ricard', 2: 'Shanghai', 3: 'Sakhir (Bahrain)', 4: 'Catalunya', 5: 'Monaco', 6: 'Montreal',
  7: 'Silverstone', 8: 'Hockenheim', 9: 'Hungaroring', 10: 'Spa', 11: 'Monza', 12: 'Singapore', 13: 'Suzuka',
  14: 'Abu Dhabi', 15: 'Texas', 16: 'Brazil', 17: 'Austria', 18: 'Sochi', 19: 'Mexico', 20: 'Baku',
  21: 'Sakhir Short', 22: 'Silverstone Short', 23: 'Texas Short', 24: 'Suzuka Short', 25: 'Hanoi', 26: 'Zandvoort',
  27: 'Imola', 28: 'Portimão', 29: 'Jeddah', 30: 'Miami', 31: 'Las Vegas', 32: 'Losail', 39: 'Silverstone (Reverse)',
  40: 'Austria (Reverse)', 41: 'Zandvoort (Reverse)'
}

export interface F1Header {
  packetFormat: number
  gameYear: number
  packetVersion: number
  packetId: number
  sessionUID: bigint
  sessionTime: number
  frameIdentifier: number
  playerCarIndex: number
}

export function parseF1Header(b: Buffer): F1Header | null {
  if (b.length < F1_HEADER_SIZE) return null
  const packetFormat = b.readUInt16LE(0)
  if (packetFormat < 2023 || packetFormat > 2030) return null
  return {
    packetFormat,
    gameYear: b.readUInt8(2),
    packetVersion: b.readUInt8(5),
    packetId: b.readUInt8(6),
    sessionUID: b.readBigUInt64LE(7),
    sessionTime: b.readFloatLE(15),
    frameIdentifier: b.readUInt32LE(19),
    playerCarIndex: b.readUInt8(27)
  }
}

export const F1_SIZES = {
  motion: 60,
  telemetry: 60,
  lapData: (fmt: number) => (fmt >= 2024 ? 57 : 50),
  status: 55,
  damage: (fmt: number) => (fmt >= 2025 ? 46 : 42)
}

export interface F1Motion { x: number; y: number; z: number; gLat: number; gLon: number; yaw: number }
export function parseF1Motion(b: Buffer, car: number): F1Motion {
  const o = F1_HEADER_SIZE + car * F1_SIZES.motion
  return { x: b.readFloatLE(o), y: b.readFloatLE(o + 4), z: b.readFloatLE(o + 8), gLat: b.readFloatLE(o + 36), gLon: b.readFloatLE(o + 40), yaw: b.readFloatLE(o + 48) }
}

export interface F1Telemetry {
  speedKph: number; throttle: number; steer: number; brake: number; clutch: number; gear: number; rpm: number; drs: number
  brakeTemp: number[]; tyreSurfaceTemp: number[]; tyreInnerTemp: number[]; engineTemp: number; tyrePressure: number[]
}
export function parseF1Telemetry(b: Buffer, car: number): F1Telemetry {
  const o = F1_HEADER_SIZE + car * F1_SIZES.telemetry
  const u16x4 = (p: number) => [0, 1, 2, 3].map((i) => b.readUInt16LE(p + i * 2))
  const u8x4 = (p: number) => [0, 1, 2, 3].map((i) => b.readUInt8(p + i))
  return {
    speedKph: b.readUInt16LE(o),
    throttle: b.readFloatLE(o + 2),
    steer: b.readFloatLE(o + 6),
    brake: b.readFloatLE(o + 10),
    clutch: b.readUInt8(o + 14) / 100,
    gear: b.readInt8(o + 15),
    rpm: b.readUInt16LE(o + 16),
    drs: b.readUInt8(o + 18),
    brakeTemp: u16x4(o + 22),
    tyreSurfaceTemp: u8x4(o + 30),
    tyreInnerTemp: u8x4(o + 34),
    engineTemp: b.readUInt16LE(o + 38),
    tyrePressure: [0, 1, 2, 3].map((i) => b.readFloatLE(o + 40 + i * 4))
  }
}

export interface F1LapData {
  lastLapMs: number; currentLapMs: number; sector1Ms: number; sector2Ms: number; lapDistance: number; totalDistance: number
  carPosition: number; currentLapNum: number; pitStatus: number; sector: number; currentLapInvalid: boolean
}
export function parseF1LapData(b: Buffer, car: number, fmt: number): F1LapData {
  const o = F1_HEADER_SIZE + car * F1_SIZES.lapData(fmt)
  const s1 = b.readUInt16LE(o + 8) + b.readUInt8(o + 10) * 60000
  const s2 = b.readUInt16LE(o + 11) + b.readUInt8(o + 13) * 60000
  const base = fmt >= 2024 ? o + 20 : o + 18
  return {
    lastLapMs: b.readUInt32LE(o),
    currentLapMs: b.readUInt32LE(o + 4),
    sector1Ms: s1,
    sector2Ms: s2,
    lapDistance: b.readFloatLE(base),
    totalDistance: b.readFloatLE(base + 4),
    carPosition: b.readUInt8(base + 12),
    currentLapNum: b.readUInt8(base + 13),
    pitStatus: b.readUInt8(base + 14),
    sector: b.readUInt8(base + 16),
    currentLapInvalid: b.readUInt8(base + 17) === 1
  }
}

export interface F1Session { trackLength: number; sessionType: number; trackId: number; trackName: string }
export function parseF1Session(b: Buffer): F1Session {
  const o = F1_HEADER_SIZE
  const trackId = b.readInt8(o + 7)
  return { trackLength: b.readUInt16LE(o + 4), sessionType: b.readUInt8(o + 6), trackId, trackName: F1_TRACKS[trackId] ?? `Track ${trackId}` }
}

export interface F1Status { fuelInTank: number; fuelCapacity: number; maxRpm: number; tc: number; abs: number; compound: number }
export function parseF1Status(b: Buffer, car: number): F1Status {
  const o = F1_HEADER_SIZE + car * F1_SIZES.status
  return { tc: b.readUInt8(o), abs: b.readUInt8(o + 1), fuelInTank: b.readFloatLE(o + 5), fuelCapacity: b.readFloatLE(o + 9), maxRpm: b.readUInt16LE(o + 17), compound: b.readUInt8(o + 26) }
}

export function parseF1DamageWear(b: Buffer, car: number, fmt: number): [number, number, number, number] {
  const o = F1_HEADER_SIZE + car * F1_SIZES.damage(fmt)
  // F1 order: RL, RR, FL, FR (percent worn)
  const w = [0, 1, 2, 3].map((i) => b.readFloatLE(o + i * 4))
  return [1 - w[2] / 100, 1 - w[3] / 100, 1 - w[0] / 100, 1 - w[1] / 100]
}

/** Stateful decoder: merges motion/lap/session/status packets into frames, emitted on each car-telemetry packet. */
export class F1Decoder {
  private motion?: F1Motion
  private lap?: F1LapData
  private session?: F1Session
  private status?: F1Status
  private wear?: [number, number, number, number]

  handle(b: Buffer): TelemetryFrame | null {
    const h = parseF1Header(b)
    if (!h) return null
    const car = h.playerCarIndex
    switch (h.packetId) {
      case 0: this.motion = parseF1Motion(b, car); return null
      case 1: this.session = parseF1Session(b); return null
      case 2: this.lap = parseF1LapData(b, car, h.packetFormat); return null
      case 7: this.status = parseF1Status(b, car); return null
      case 10: this.wear = parseF1DamageWear(b, car, h.packetFormat); return null
      case 6: {
        const t = parseF1Telemetry(b, car)
        // F1 order for temps is RL, RR, FL, FR
        const tt = t.tyreSurfaceTemp
        return {
          sim: 'f1',
          time: h.sessionTime,
          speed: t.speedKph / 3.6,
          throttle: t.throttle,
          brake: t.brake,
          clutch: t.clutch,
          steer: t.steer,
          gear: t.gear,
          rpm: t.rpm,
          maxRpm: this.status?.maxRpm,
          lapDist: this.lap?.lapDistance ?? NaN,
          trackLength: this.session?.trackLength,
          lap: this.lap?.currentLapNum ?? 0,
          lapTime: this.lap ? this.lap.currentLapMs / 1000 : undefined,
          lastLapTime: this.lap && this.lap.lastLapMs > 0 ? this.lap.lastLapMs / 1000 : undefined,
          officialLaps: true, // sim lap counter + sim last-lap time are authoritative
          sector: this.lap?.sector,
          x: this.motion?.x, y: this.motion?.z, z: this.motion?.y,
          yaw: this.motion?.yaw,
          latG: this.motion?.gLat, lonG: this.motion?.gLon,
          tyreTemp: [tt[2], tt[3], tt[0], tt[1]],
          tyreWear: this.wear,
          fuel: this.status?.fuelInTank,
          fuelCapacity: this.status?.fuelCapacity,
          inPit: (this.lap?.pitStatus ?? 0) > 0,
          lapInvalid: this.lap?.currentLapInvalid,
          track: this.session?.trackName,
          car: `F1 ${h.packetFormat}`
        }
      }
      default:
        return null
    }
  }
}
