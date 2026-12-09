// Forza "Data Out" UDP. Formats by length: Sled 232 bytes, Dash (FM7) 311, FH4/FH5 324, FM (2023) 331.
import type { TelemetryFrame } from '../../../shared/types'

export type ForzaFormat = 'sled' | 'dash' | 'fh' | 'fm8'

export function forzaFormat(len: number): ForzaFormat | null {
  if (len === 232) return 'sled'
  if (len === 311) return 'dash'
  if (len === 324) return 'fh'
  if (len === 331) return 'fm8'
  return null
}

export interface ForzaPacket {
  format: ForzaFormat
  isRaceOn: boolean
  timestampMs: number
  maxRpm: number
  idleRpm: number
  rpm: number
  accel: [number, number, number]
  velocity: [number, number, number]
  yaw: number; pitch: number; roll: number
  slipRatio: [number, number, number, number]
  combinedSlip: [number, number, number, number]
  carOrdinal: number
  carClass: number
  pi: number
  drivetrain: number
  // dash
  position?: [number, number, number]
  speed?: number
  power?: number
  torque?: number
  tyreTempF?: [number, number, number, number]
  fuel?: number
  distance?: number
  bestLap?: number
  lastLap?: number
  currentLap?: number
  raceTime?: number
  lapNumber?: number
  racePosition?: number
  throttle?: number
  brake?: number
  clutch?: number
  handbrake?: number
  gear?: number
  steer?: number
  tyreWear?: [number, number, number, number]
  trackOrdinal?: number
}

export function parseForza(b: Buffer): ForzaPacket | null {
  const format = forzaFormat(b.length)
  if (!format) return null
  const f = (o: number) => b.readFloatLE(o)
  const v4 = (o: number): [number, number, number, number] => [f(o), f(o + 4), f(o + 8), f(o + 12)]
  const p: ForzaPacket = {
    format,
    isRaceOn: b.readInt32LE(0) !== 0,
    timestampMs: b.readUInt32LE(4),
    maxRpm: f(8), idleRpm: f(12), rpm: f(16),
    accel: [f(20), f(24), f(28)],
    velocity: [f(32), f(36), f(40)],
    yaw: f(56), pitch: f(60), roll: f(64),
    slipRatio: v4(84),
    combinedSlip: v4(180),
    carOrdinal: b.readInt32LE(212),
    carClass: b.readInt32LE(216),
    pi: b.readInt32LE(220),
    drivetrain: b.readInt32LE(224)
  }
  if (format === 'sled') return p
  const o = format === 'fh' ? 12 : 0 // FH4/FH5 insert 12 unknown bytes before the dash block
  const d = 232 + o
  p.position = [f(d), f(d + 4), f(d + 8)]
  p.speed = f(d + 12)
  p.power = f(d + 16)
  p.torque = f(d + 20)
  p.tyreTempF = v4(d + 24)
  p.fuel = f(d + 44)
  p.distance = f(d + 48)
  p.bestLap = f(d + 52)
  p.lastLap = f(d + 56)
  p.currentLap = f(d + 60)
  p.raceTime = f(d + 64)
  p.lapNumber = b.readUInt16LE(d + 68)
  p.racePosition = b.readUInt8(d + 70)
  p.throttle = b.readUInt8(d + 71) / 255
  p.brake = b.readUInt8(d + 72) / 255
  p.clutch = b.readUInt8(d + 73) / 255
  p.handbrake = b.readUInt8(d + 74) / 255
  p.gear = b.readUInt8(d + 75)
  p.steer = b.readInt8(d + 76) / 127
  if (format === 'fm8') {
    p.tyreWear = v4(311)
    p.trackOrdinal = b.readInt32LE(327)
  }
  return p
}

const f2c = (f: number) => ((f - 32) * 5) / 9

export function forzaToFrame(p: ForzaPacket): TelemetryFrame | null {
  if (!p.isRaceOn || p.speed === undefined) return null
  const front = Math.max(Math.abs(p.slipRatio[0]), Math.abs(p.slipRatio[1]))
  const rearDriven = p.drivetrain === 0 ? front : Math.max(Math.abs(p.slipRatio[2]), Math.abs(p.slipRatio[3]))
  return {
    sim: 'forza',
    time: p.timestampMs / 1000,
    speed: p.speed,
    throttle: p.throttle ?? 0,
    brake: p.brake ?? 0,
    clutch: p.clutch ?? 0,
    steer: p.steer ?? 0,
    gear: p.gear === 0 ? -1 : (p.gear ?? 0) === 11 ? 0 : p.gear ?? 0,
    rpm: p.rpm,
    maxRpm: p.maxRpm,
    lapDist: NaN,
    lap: p.lapNumber ?? 0,
    lapTime: p.currentLap,
    lastLapTime: p.lastLap || undefined,
    officialLaps: true, // sim lap counter + sim last-lap time are authoritative
    bestLapTime: p.bestLap || undefined,
    x: p.position?.[0], y: p.position?.[2], z: p.position?.[1],
    yaw: p.yaw,
    latG: p.accel[0] / 9.81,
    lonG: p.accel[2] / 9.81,
    tyreTemp: p.tyreTempF?.map(f2c) as [number, number, number, number] | undefined,
    tyreWear: p.tyreWear?.map((w) => 1 - w) as [number, number, number, number] | undefined,
    fuel: p.fuel,
    lockup: (p.brake ?? 0) > 0.2 ? Math.min(1, Math.max(0, front - 0.6)) : 0,
    wheelspin: (p.throttle ?? 0) > 0.2 ? Math.min(1, Math.max(0, rearDriven - 0.6)) : 0,
    car: `Forza car #${p.carOrdinal} (PI ${p.pi})`,
    track: p.trackOrdinal !== undefined ? `Forza track #${p.trackOrdinal}` : undefined
  }
}
