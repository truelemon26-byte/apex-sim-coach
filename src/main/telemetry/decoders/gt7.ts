// Gran Turismo 7 "Simulator Interface" UDP packets (PS4/PS5).
// Send heartbeat "A" to <console-ip>:33739, receive 296-byte packets on 33740.
// Packets are Salsa20-encrypted: key = first 32 bytes of "Simulator Interface Packet GT7 ver 0.0",
// nonce built from the 32-bit IV at 0x40 (iv2 = iv1 ^ 0xDEADBEAF; nonce = iv2 LE || iv1 LE).
import type { TelemetryFrame } from '../../../shared/types'
import { salsa20Xor } from './salsa20'

export const GT7_KEY = new TextEncoder().encode('Simulator Interface Packet GT7 ver 0.0').slice(0, 32)
export const GT7_MAGIC = 0x47375330 // "0S7G"
export const GT7_SEND_PORT = 33739
export const GT7_RECV_PORT = 33740
export const GT7_PACKET_SIZE = 0x128

export function gt7Nonce(iv1: number): Uint8Array {
  const nonce = new Uint8Array(8)
  const dv = new DataView(nonce.buffer)
  dv.setUint32(0, (iv1 ^ 0xdeadbeaf) >>> 0, true)
  dv.setUint32(4, iv1 >>> 0, true)
  return nonce
}

export function gt7Decrypt(packet: Uint8Array): Buffer | null {
  if (packet.length < GT7_PACKET_SIZE) return null
  const iv1 = new DataView(packet.buffer, packet.byteOffset, packet.length).getUint32(0x40, true)
  const plain = Buffer.from(salsa20Xor(GT7_KEY, gt7Nonce(iv1), packet))
  if (plain.readUInt32LE(0) !== GT7_MAGIC) return null
  return plain
}

/** Inverse of gt7Decrypt, used to build fixtures. */
export function gt7Encrypt(plain: Uint8Array, iv1: number): Buffer {
  const enc = Buffer.from(salsa20Xor(GT7_KEY, gt7Nonce(iv1), plain))
  enc.writeUInt32LE(iv1 >>> 0, 0x40)
  return enc
}

export interface GT7Packet {
  position: [number, number, number]
  velocity: [number, number, number]
  rpm: number
  fuel: number
  fuelCapacity: number
  speed: number
  tyreTemp: [number, number, number, number]
  packetId: number
  lap: number
  totalLaps: number
  bestLapMs: number
  lastLapMs: number
  flags: number
  gear: number
  suggestedGear: number
  throttle: number
  brake: number
  rpmRevLimiter: number
  wheelRps: [number, number, number, number]
  tyreRadius: [number, number, number, number]
  clutch: number
  carCode: number
}

export function parseGT7(p: Buffer): GT7Packet {
  const f = (o: number) => p.readFloatLE(o)
  return {
    position: [f(0x04), f(0x08), f(0x0c)],
    velocity: [f(0x10), f(0x14), f(0x18)],
    rpm: f(0x3c),
    fuel: f(0x44),
    fuelCapacity: f(0x48),
    speed: f(0x4c),
    tyreTemp: [f(0x60), f(0x64), f(0x68), f(0x6c)],
    packetId: p.readInt32LE(0x70),
    lap: p.readInt16LE(0x74),
    totalLaps: p.readInt16LE(0x76),
    bestLapMs: p.readInt32LE(0x78),
    lastLapMs: p.readInt32LE(0x7c),
    rpmRevLimiter: p.readUInt16LE(0x8a),
    flags: p.readUInt16LE(0x8e),
    gear: p.readUInt8(0x90) & 0x0f,
    suggestedGear: p.readUInt8(0x90) >> 4,
    throttle: p.readUInt8(0x91) / 255,
    brake: p.readUInt8(0x92) / 255,
    wheelRps: [f(0xa4), f(0xa8), f(0xac), f(0xb0)],
    tyreRadius: [f(0xb4), f(0xb8), f(0xbc), f(0xc0)],
    clutch: f(0xf4),
    carCode: p.readInt32LE(0x124)
  }
}

export function gt7ToFrame(g: GT7Packet, time: number): TelemetryFrame {
  // wheel slip estimate: wheel surface speed vs car speed (wheel rps is negative when moving forward)
  const surf = g.wheelRps.map((r, i) => Math.abs(r * g.tyreRadius[i]))
  const sp = Math.max(1, g.speed)
  const front = Math.max(0, ...[surf[0], surf[1]].map((s) => (sp - s) / sp))
  const rear = Math.max(0, ...[surf[2], surf[3]].map((s) => (s - sp) / sp))
  const onTrack = (g.flags & 0x0001) !== 0 // bit0 = car on track, bit1 paused, bit2 loading, bit11 TCS active
  return {
    sim: 'gt7',
    time,
    speed: g.speed,
    throttle: g.throttle,
    brake: g.brake,
    clutch: g.clutch,
    steer: 0, // GT7 does not expose steering input
    gear: g.gear === 0 ? 0 : g.gear,
    rpm: g.rpm,
    maxRpm: g.rpmRevLimiter || undefined,
    lapDist: NaN, // integrated by the recorder
    lap: g.lap,
    lastLapTime: g.lastLapMs > 0 ? g.lastLapMs / 1000 : undefined,
    officialLaps: true, // sim lap counter + sim last-lap time are authoritative
    bestLapTime: g.bestLapMs > 0 ? g.bestLapMs / 1000 : undefined,
    x: g.position[0], y: g.position[2], z: g.position[1],
    tyreTemp: g.tyreTemp,
    fuel: g.fuel,
    fuelCapacity: g.fuelCapacity,
    lockup: g.brake > 0.2 && sp > 8 ? Math.min(1, front * 2) : 0,
    wheelspin: g.throttle > 0.2 && sp > 3 ? Math.min(1, rear * 2) : 0,
    inPit: !onTrack && g.speed < 1,
    paused: !onTrack || (g.flags & 0x0006) !== 0, // paused / loading / not on track: no driving time credited
    tcActive: (g.flags & 0x0800) !== 0,
    car: `GT7 car #${g.carCode}`
  }
}
