// OutGauge (Live for Speed protocol), used by BeamNG.drive and LFS. 92 bytes (96 with optional ID).
import type { TelemetryFrame } from '../../../shared/types'

export interface OutGaugePacket {
  time: number; car: string; flags: number; gear: number; plid: number
  speed: number; rpm: number; turbo: number; engTemp: number; fuel: number
  oilPressure: number; oilTemp: number; dashLights: number; showLights: number
  throttle: number; brake: number; clutch: number; display1: string; display2: string; id?: number
}

const str = (b: Buffer, o: number, n: number) => b.toString('latin1', o, o + n).replace(/\0.*$/s, '')

export function parseOutGauge(b: Buffer): OutGaugePacket | null {
  if (b.length !== 92 && b.length !== 96) return null
  return {
    time: b.readUInt32LE(0),
    car: str(b, 4, 4),
    flags: b.readUInt16LE(8),
    gear: b.readUInt8(10), // 0=R, 1=N, 2=first
    plid: b.readUInt8(11),
    speed: b.readFloatLE(12),
    rpm: b.readFloatLE(16),
    turbo: b.readFloatLE(20),
    engTemp: b.readFloatLE(24),
    fuel: b.readFloatLE(28),
    oilPressure: b.readFloatLE(32),
    oilTemp: b.readFloatLE(36),
    dashLights: b.readUInt32LE(40),
    showLights: b.readUInt32LE(44),
    throttle: b.readFloatLE(48),
    brake: b.readFloatLE(52),
    clutch: b.readFloatLE(56),
    display1: str(b, 60, 16),
    display2: str(b, 76, 16),
    id: b.length === 96 ? b.readInt32LE(92) : undefined
  }
}

const DL_TC = 1 << 4, DL_ABS = 1 << 10

export function outGaugeToFrame(p: OutGaugePacket, time: number): TelemetryFrame {
  return {
    sim: 'beamng',
    time,
    speed: p.speed,
    throttle: p.throttle,
    brake: p.brake,
    clutch: p.clutch,
    steer: 0,
    gear: p.gear === 0 ? -1 : p.gear - 1,
    rpm: p.rpm,
    lapDist: NaN,
    lap: 0,
    fuel: p.fuel,
    tcActive: (p.showLights & DL_TC) !== 0,
    absActive: (p.showLights & DL_ABS) !== 0,
    car: p.car
  }
}
