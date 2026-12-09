// iRacing SDK: live shared memory ("Local\IRSDKMemMapFileName") and .ibt telemetry files share the same
// self-describing layout: irsdk_header (112 bytes) + variable headers (144 bytes each) + YAML session info + data buffers.
import type { TelemetryFrame } from '../../../shared/types'

export const IRSDK_MAP = 'Local\\IRSDKMemMapFileName'
export const IRSDK_EVENT = 'Local\\IRSDKDataValidEvent'
export const IRSDK_HEADER_SIZE = 112
export const IRSDK_VARHEADER_SIZE = 144
export const IRSDK_DISKSUB_SIZE = 32
export enum IrType { Char = 0, Bool = 1, Int = 2, BitField = 3, Float = 4, Double = 5 }
const TYPE_SIZE = [1, 1, 4, 4, 4, 8]

export interface IrHeader {
  ver: number; status: number; tickRate: number; sessionInfoUpdate: number; sessionInfoLen: number; sessionInfoOffset: number
  numVars: number; varHeaderOffset: number; numBuf: number; bufLen: number
  varBuf: { tickCount: number; bufOffset: number }[]
}

export interface IrVar { name: string; type: IrType; offset: number; count: number; unit: string; desc: string }

export function parseIrHeader(b: Buffer): IrHeader {
  const varBuf = []
  for (let i = 0; i < 4; i++) varBuf.push({ tickCount: b.readInt32LE(48 + i * 16), bufOffset: b.readInt32LE(52 + i * 16) })
  return {
    ver: b.readInt32LE(0), status: b.readInt32LE(4), tickRate: b.readInt32LE(8), sessionInfoUpdate: b.readInt32LE(12),
    sessionInfoLen: b.readInt32LE(16), sessionInfoOffset: b.readInt32LE(20), numVars: b.readInt32LE(24),
    varHeaderOffset: b.readInt32LE(28), numBuf: b.readInt32LE(32), bufLen: b.readInt32LE(36), varBuf
  }
}

const cstr = (b: Buffer, o: number, n: number) => b.toString('latin1', o, o + n).replace(/\0.*$/s, '')

export function parseIrVars(b: Buffer, h: IrHeader): Map<string, IrVar> {
  const vars = new Map<string, IrVar>()
  for (let i = 0; i < h.numVars; i++) {
    const o = h.varHeaderOffset + i * IRSDK_VARHEADER_SIZE
    const v: IrVar = {
      type: b.readInt32LE(o), offset: b.readInt32LE(o + 4), count: b.readInt32LE(o + 8),
      name: cstr(b, o + 16, 32), desc: cstr(b, o + 48, 64), unit: cstr(b, o + 112, 32)
    }
    vars.set(v.name, v)
  }
  return vars
}

export function readIrVar(buf: Buffer, base: number, v: IrVar | undefined, idx = 0): number | undefined {
  if (!v) return undefined
  const o = base + v.offset + idx * TYPE_SIZE[v.type]
  switch (v.type) {
    case IrType.Char: return buf.readUInt8(o)
    case IrType.Bool: return buf.readUInt8(o)
    case IrType.Int: case IrType.BitField: return buf.readInt32LE(o)
    case IrType.Float: return buf.readFloatLE(o)
    case IrType.Double: return buf.readDoubleLE(o)
  }
}

/** Latest complete data buffer (highest tick count). */
export function latestBuf(h: IrHeader): { tickCount: number; bufOffset: number } {
  let best = h.varBuf[0]
  for (let i = 1; i < Math.min(4, h.numBuf); i++) if (h.varBuf[i].tickCount > best.tickCount) best = h.varBuf[i]
  return best
}

export function sessionInfoYaml(b: Buffer, h: IrHeader): string {
  return b.toString('latin1', h.sessionInfoOffset, h.sessionInfoOffset + h.sessionInfoLen).replace(/\0.*$/s, '')
}

export function yamlField(yaml: string, key: string): string | undefined {
  const m = yaml.match(new RegExp(`^\\s*${key}:\\s*(.+)$`, 'm'))
  return m ? m[1].trim() : undefined
}

export interface IrContext { vars: Map<string, IrVar>; trackName?: string; trackLength?: number; carName?: string; maxRpm?: number; steerMax?: number }

export function irContext(b: Buffer, h: IrHeader): IrContext {
  const vars = parseIrVars(b, h)
  const yaml = sessionInfoYaml(b, h)
  const len = yamlField(yaml, 'TrackLength') // e.g. "3.70 km"
  const km = len ? parseFloat(len) : NaN
  const redline = yamlField(yaml, 'DriverCarRedLine')
  return {
    vars,
    trackName: [yamlField(yaml, 'TrackDisplayName'), yamlField(yaml, 'TrackConfigName')].filter(Boolean).join(' - ') || undefined,
    trackLength: isFinite(km) ? km * 1000 : undefined,
    carName: yamlField(yaml, 'CarScreenName') ?? undefined,
    maxRpm: redline ? parseFloat(redline) : undefined
  }
}

export function irFrame(buf: Buffer, base: number, ctx: IrContext): TelemetryFrame {
  const g = (name: string, i = 0) => readIrVar(buf, base, ctx.vars.get(name), i)
  const steerMax = g('SteeringWheelAngleMax') || ctx.steerMax || 7.85
  const steer = g('SteeringWheelAngle') ?? 0
  const lapDist = g('LapDist') ?? 0
  const pct = g('LapDistPct')
  const tyre = (corner: string) => {
    const l = g(`${corner}tempCL`), m = g(`${corner}tempCM`), r = g(`${corner}tempCR`)
    return l !== undefined && m !== undefined && r !== undefined ? (l + m + r) / 3 : m ?? 0
  }
  const wear = (corner: string) => g(`${corner}wearM`)
  const lat = g('Lat'), lon = g('Lon')
  const temps: [number, number, number, number] = [tyre('LF'), tyre('RF'), tyre('LR'), tyre('RR')]
  const wears = ['LF', 'RF', 'LR', 'RR'].map(wear)
  return {
    sim: 'iracing',
    time: g('SessionTime') ?? 0,
    speed: g('Speed') ?? 0,
    throttle: g('Throttle') ?? 0,
    brake: g('Brake') ?? 0,
    clutch: 1 - (g('Clutch') ?? 1), // iRacing: 1 = fully engaged
    steer: -steer / steerMax, // iRacing: positive = left
    gear: g('Gear') ?? 0,
    rpm: g('RPM') ?? 0,
    maxRpm: ctx.maxRpm,
    lapDist,
    lapPct: pct,
    trackLength: ctx.trackLength ?? (pct && pct > 0.01 ? lapDist / pct : undefined),
    lap: g('Lap') ?? 0,
    lapTime: g('LapCurrentLapTime'),
    lastLapTime: (g('LapLastLapTime') ?? 0) > 0 ? g('LapLastLapTime') : undefined,
    officialLaps: true, // sim lap counter + sim last-lap time are authoritative
    bestLapTime: (g('LapBestLapTime') ?? 0) > 0 ? g('LapBestLapTime') : undefined,
    x: lat !== undefined && lon !== undefined ? lon * 111320 * Math.cos((lat * Math.PI) / 180) : undefined,
    y: lat !== undefined ? lat * 110540 : undefined,
    z: g('Alt'),
    yaw: g('Yaw'),
    latG: (g('LatAccel') ?? 0) / 9.81,
    lonG: (g('LongAccel') ?? 0) / 9.81,
    tyreTemp: temps.some((t) => t > 0) ? temps : undefined,
    tyreWear: wears.every((w) => w !== undefined) ? (wears as [number, number, number, number]) : undefined,
    fuel: g('FuelLevel'),
    absActive: (g('BrakeABSactive') ?? 0) > 0,
    ffb: g('SteeringWheelPctTorqueSign'),
    inPit: (g('OnPitRoad') ?? 0) > 0,
    track: ctx.trackName,
    car: ctx.carName
  }
}

/** Parse a whole .ibt file into frames (60 Hz samples). */
export function parseIbt(file: Buffer): { frames: TelemetryFrame[]; ctx: IrContext; header: IrHeader; recordCount: number } {
  const h = parseIrHeader(file)
  const ctx = irContext(file, h)
  const recordCount = file.readInt32LE(IRSDK_HEADER_SIZE + 28)
  const start = h.varBuf[0].bufOffset
  const n = recordCount > 0 ? recordCount : Math.floor((file.length - start) / h.bufLen)
  const frames: TelemetryFrame[] = []
  for (let i = 0; i < n; i++) {
    const base = start + i * h.bufLen
    if (base + h.bufLen > file.length) break
    const f = irFrame(file, base, ctx)
    f.sim = 'iracing'
    frames.push(f)
  }
  return { frames, ctx, header: h, recordCount: n }
}
