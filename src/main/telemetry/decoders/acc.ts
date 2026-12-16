// Assetto Corsa / Assetto Corsa Competizione shared memory (Local\acpmf_physics, acpmf_graphics, acpmf_static).
// Offsets verified against the official SPageFile* structs (#pragma pack(4), wchar_t = 2 bytes on Windows).
import type { TelemetryFrame } from '../../../shared/types'

export const ACC_MAPS = { physics: 'Local\\acpmf_physics', graphics: 'Local\\acpmf_graphics', static: 'Local\\acpmf_static' }
export const ACC_SIZES = { physics: 800, graphics: 1588, static: 820 }

export const PHYS = { carDamage: 224, packetId: 0, gas: 4, brake: 8, fuel: 12, gear: 16, rpms: 20, steerAngle: 24, speedKmh: 28, velocity: 32, accG: 44, wheelSlip: 56, tyreWear: 120, tyreCoreTemp: 152, tc: 204, heading: 208, abs: 252, brakeTemp: 348, clutch: 364, finalFF: 308, numberOfTyresOut: 244, airTemp: 288, roadTemp: 292 }
export const GRAPH = { numberOfLaps: 172, penaltyTimeAC: 264, flagAC: 268, isInPitLaneAC: 276, packetId: 0, status: 4, session: 8, completedLaps: 132, position: 136, iCurrentTime: 140, iLastTime: 144, iBestTime: 148, sessionTimeLeft: 152, distanceTraveled: 156, isInPit: 160, currentSectorIndex: 164, lastSectorTime: 168, normalizedCarPosition: 248, activeCars: 252, carCoordinatesACC: 256, carIDACC: 976, playerCarIDACC: 1216, penaltyTimeACC: 1220, flagACC: 1224, isInPitLaneACC: 1236, isValidLapACC: 1408, carCoordinatesAC: 252, trackGripStatusACC: 1556, rainIntensityACC: 1560, sizeACC: 1588 }

/** 0–8 are the AC/ACC flag enums. Anything else is a coordinate read as an int. */
const saneFlag = (n: number) => n >= 0 && n <= 8
/**
 * Classic AC puts carCoordinates[3] at 252 and the flag at 268.
 * The extended page (ACC, and some AC builds) puts activeCars at 252 and the flag at 1224.
 * activeCars is a small count; a world coordinate's bits are not.
 */
export function extendedGraphics(b: Buffer): boolean {
  if (b.length < GRAPH.flagACC + 4) return false
  const cars = b.readInt32LE(GRAPH.activeCars)
  return cars > 0 && cars <= 60
}
export const STAT = { smVersion: 0, acVersion: 30, carModel: 68, track: 134, sectorCount: 400, maxRpm: 412, maxFuel: 416, trackSPlineLength: 520, trackConfiguration: 524 }

const wstr = (b: Buffer, o: number, chars: number) => b.toString('utf16le', o, o + chars * 2).replace(/\0.*$/s, '')

export interface AccStatic { smVersion: string; acVersion: string; car: string; track: string; sectorCount?: number; maxRpm: number; maxFuel: number; trackLength: number; isACC: boolean; trackConfig?: string }
export function parseAccStatic(b: Buffer): AccStatic {
  const smVersion = wstr(b, STAT.smVersion, 15)
  const acVersion = wstr(b, STAT.acVersion, 15)
  // ACC reports smVersion 1.7+ and acVersion "1.x" for ACC; AC reports 1.x as well — ACC exposes 60-car arrays,
  // detected reliably by the process name; here we fall back to the static string heuristic.
  return {
    smVersion, acVersion,
    car: wstr(b, STAT.carModel, 33),
    track: wstr(b, STAT.track, 33),
    sectorCount: (() => { const n = b.readInt32LE(STAT.sectorCount); return n > 0 && n < 50 ? n : undefined })(),
    maxRpm: b.readInt32LE(STAT.maxRpm),
    maxFuel: b.readFloatLE(STAT.maxFuel),
    trackLength: b.readFloatLE(STAT.trackSPlineLength),
    // AC 1.7.2+ / ACC static page: layout folder name for multi-layout tracks (empty for single-layout)
    trackConfig: b.length >= STAT.trackConfiguration + 66 ? wstr(b, STAT.trackConfiguration, 33).trim() || undefined : undefined,
    isACC: parseFloat(smVersion) >= 1.8
  }
}

export interface AccPhysics { packetId: number; gas: number; brake: number; fuel: number; gear: number; rpm: number; steerAngle: number; speedKmh: number; accG: number[]; wheelSlip: number[]; tyreWear: number[]; tyreCoreTemp: number[]; tc: number; heading: number; abs: number; clutch: number; finalFF?: number; tyresOut?: number; airTemp?: number; roadTemp?: number; carDamage?: number[] }
export function parseAccPhysics(b: Buffer): AccPhysics {
  const f = (o: number) => b.readFloatLE(o)
  const f4 = (o: number) => [f(o), f(o + 4), f(o + 8), f(o + 12)]
  return {
    packetId: b.readInt32LE(PHYS.packetId),
    gas: f(PHYS.gas), brake: f(PHYS.brake), fuel: f(PHYS.fuel),
    gear: b.readInt32LE(PHYS.gear) - 1, // 0=R,1=N,2=1st -> -1,0,1
    rpm: b.readInt32LE(PHYS.rpms),
    steerAngle: f(PHYS.steerAngle),
    speedKmh: f(PHYS.speedKmh),
    accG: [f(PHYS.accG), f(PHYS.accG + 4), f(PHYS.accG + 8)],
    wheelSlip: f4(PHYS.wheelSlip),
    tyreWear: f4(PHYS.tyreWear),
    tyreCoreTemp: f4(PHYS.tyreCoreTemp),
    tc: f(PHYS.tc), heading: f(PHYS.heading), abs: f(PHYS.abs), clutch: f(PHYS.clutch),
    finalFF: f(PHYS.finalFF),
    tyresOut: b.length >= PHYS.numberOfTyresOut + 4 ? b.readInt32LE(PHYS.numberOfTyresOut) : undefined,
    airTemp: f(PHYS.airTemp), roadTemp: f(PHYS.roadTemp),
    // v1.5.4 float carDamage[5] (front, rear, left, right, centre) — SPageFilePhysics after cgHeight, before numberOfTyresOut
    carDamage: b.length >= PHYS.carDamage + 20 ? [0, 1, 2, 3, 4].map((i) => f(PHYS.carDamage + i * 4)) : undefined
  }
}

export interface AccGraphics { packetId: number; status: number; completedLaps: number; iCurrentTime: number; iLastTime: number; iBestTime: number; session?: number; sessionTimeLeft?: number; distanceTraveled?: number; isInPit: boolean; sector: number; lastSectorTime: number; normPos: number; x?: number; y?: number; z?: number; isValidLap?: boolean; gripStatus?: number; rainIntensity?: number; numberOfLaps?: number; flag?: number; isInPitLane?: boolean }
export function parseAccGraphics(b: Buffer, isACC: boolean, forceExtended = false): AccGraphics {
  const rawLaps = b.readInt32LE(GRAPH.completedLaps)
  const g: AccGraphics = {
    packetId: b.readInt32LE(GRAPH.packetId),
    status: b.readInt32LE(GRAPH.status),
    completedLaps: rawLaps >= 0 && rawLaps < 10000 ? rawLaps : 0,
    iCurrentTime: b.readInt32LE(GRAPH.iCurrentTime),
    iLastTime: b.readInt32LE(GRAPH.iLastTime),
    iBestTime: b.readInt32LE(GRAPH.iBestTime),
    session: b.readInt32LE(GRAPH.session),
    sessionTimeLeft: b.readFloatLE(GRAPH.sessionTimeLeft),
    distanceTraveled: b.readFloatLE(GRAPH.distanceTraveled),
    isInPit: b.readInt32LE(GRAPH.isInPit) !== 0,
    sector: b.readInt32LE(GRAPH.currentSectorIndex),
    lastSectorTime: b.readInt32LE(GRAPH.lastSectorTime),
    normPos: b.readFloatLE(GRAPH.normalizedCarPosition),
    numberOfLaps: b.length >= GRAPH.numberOfLaps + 4 ? b.readInt32LE(GRAPH.numberOfLaps) : undefined
  }
  if (isACC) {
    const active = b.readInt32LE(GRAPH.activeCars)
    const player = b.readInt32LE(GRAPH.playerCarIDACC)
    for (let i = 0; i < Math.min(60, active); i++) {
      if (b.readInt32LE(GRAPH.carIDACC + i * 4) === player) {
        const o = GRAPH.carCoordinatesACC + i * 12
        g.x = b.readFloatLE(o); g.y = b.readFloatLE(o + 4); g.z = b.readFloatLE(o + 8)
        break
      }
    }
    if (b.length >= GRAPH.isValidLapACC + 4) g.isValidLap = b.readInt32LE(GRAPH.isValidLapACC) !== 0
    if (b.length >= GRAPH.sizeACC) { g.gripStatus = b.readInt32LE(GRAPH.trackGripStatusACC); g.rainIntensity = b.readInt32LE(GRAPH.rainIntensityACC) }
  } else {
    g.x = b.readFloatLE(GRAPH.carCoordinatesAC); g.y = b.readFloatLE(GRAPH.carCoordinatesAC + 4); g.z = b.readFloatLE(GRAPH.carCoordinatesAC + 8)
  }
  // The chequered flag is what ends a lap race. Classic AC keeps it at 268.
  // The extended page (ACC, and AC once activeCars is in use) keeps it at 1224.
  // A results screen often sets activeCars to 0; the caller latches the extended
  // layout so that 0 does not send us back to the coordinate at 268.
  const extended = forceExtended || (isACC && b.length >= GRAPH.flagACC + 4) || extendedGraphics(b)
  const flagAt = extended ? GRAPH.flagACC : GRAPH.flagAC
  const pitAt = extended ? GRAPH.isInPitLaneACC : GRAPH.isInPitLaneAC
  if (b.length >= flagAt + 4) {
    const flag = b.readInt32LE(flagAt)
    if (saneFlag(flag)) g.flag = flag
  }
  if (b.length >= pitAt + 4) g.isInPitLane = b.readInt32LE(pitAt) !== 0
  return g
}

const ACC_GRIP = ['green', 'fast', 'optimum', 'greasy', 'damp', 'wet', 'flooded']
const ACC_GRIP_WET: Record<string, number> = { damp: 0.5, wet: 0.8, flooded: 1 }
/** ACC publishes rain intensity (0 none … 5 thunderstorm) and a track grip status; AC publishes neither. */
export function accWeather(p: AccPhysics, g: AccGraphics): TelemetryFrame['weather'] {
  if (g.rainIntensity === undefined || g.rainIntensity < 0 || g.rainIntensity > 5) return undefined
  const grip = g.gripStatus !== undefined ? ACC_GRIP[g.gripStatus] : undefined
  return { rain: g.rainIntensity / 5, wetness: grip ? ACC_GRIP_WET[grip] ?? 0 : undefined, grip, airTemp: p.airTemp, trackTemp: p.roadTemp, source: 'ACC rainIntensity + trackGripStatus' }
}

export function accToFrame(p: AccPhysics, g: AccGraphics, s: AccStatic, time: number): TelemetryFrame {
  const slip = p.wheelSlip
  return {
    sim: s.isACC ? 'acc' : 'ac',
    time,
    speed: p.speedKmh / 3.6,
    throttle: p.gas,
    brake: p.brake,
    clutch: s.isACC ? 1 - p.clutch : p.clutch,
    steer: Math.max(-1, Math.min(1, p.steerAngle)),
    gear: p.gear,
    rpm: p.rpm,
    maxRpm: s.maxRpm || undefined,
    lapDist: g.normPos * s.trackLength,
    lapPct: g.normPos,
    trackLength: s.trackLength || undefined,
    lap: g.completedLaps + 1,
    lapTime: g.iCurrentTime / 1000,
    lastLapTime: g.iLastTime > 0 ? g.iLastTime / 1000 : undefined,
    bestLapTime: g.iBestTime > 0 && g.iBestTime < 2147483647 ? g.iBestTime / 1000 : undefined,
    sector: g.sector,
    // the sim is the source of truth for laps: completedLaps increments + iLastTime, split times from lastSectorTime
    officialLaps: true,
    lastSectorTime: g.lastSectorTime > 0 ? g.lastSectorTime / 1000 : undefined,
    sectorCount: s.sectorCount,
    x: g.x, y: g.z, z: g.y,
    yaw: p.heading,
    latG: p.accG[0], lonG: p.accG[2],
    tyreTemp: p.tyreCoreTemp as [number, number, number, number],
    tyreWear: s.isACC ? undefined : (p.tyreWear.map((w) => w / 100) as [number, number, number, number]),
    fuel: p.fuel,
    fuelCapacity: s.maxFuel || undefined,
    lockup: p.brake > 0.2 ? Math.min(1, Math.max(slip[0], slip[1]) / 2) : 0,
    wheelspin: p.gas > 0.2 ? Math.min(1, Math.max(slip[2], slip[3]) / 2) : 0,
    absActive: p.abs > 0, tcActive: p.tc > 0,
    ffb: p.finalFF !== undefined && isFinite(p.finalFF) ? p.finalFF : undefined,
    inPit: g.isInPit,
    lapInvalid: g.isValidLap === false,
    wheelsOut: p.tyresOut !== undefined && p.tyresOut >= 0 && p.tyresOut <= 4 ? p.tyresOut : undefined,
    weather: s.isACC ? accWeather(p, g) : undefined,
    track: s.track, car: s.car,
    // v1.4.4 hardcore restart detection (session type, time left, distance driven this session)
    simSession: g.session,
    sessionTimeLeft: g.sessionTimeLeft !== undefined && isFinite(g.sessionTimeLeft) ? g.sessionTimeLeft / 1000 : undefined,
    distanceTraveled: g.distanceTraveled !== undefined && isFinite(g.distanceTraveled) ? g.distanceTraveled : undefined,
    trackConfig: s.trackConfig,
    // v1.5.4 damage + session-end detection
    carDamage: p.carDamage?.every((v) => Number.isFinite(v)) ? p.carDamage.map((v) => Math.max(0, v)) : undefined,
    numberOfLaps: g.numberOfLaps != null && g.numberOfLaps >= 0 && g.numberOfLaps < 10000 ? g.numberOfLaps : undefined,
    inPitLane: g.isInPitLane,
    flag: g.flag,
    simStatus: g.status
  }
}
