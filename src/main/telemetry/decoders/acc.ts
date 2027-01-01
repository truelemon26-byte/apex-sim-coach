// Assetto Corsa / Assetto Corsa Competizione shared memory (Local\acpmf_physics, acpmf_graphics, acpmf_static).
// Offsets verified against the official SPageFile* structs (#pragma pack(4), wchar_t = 2 bytes on Windows).
//
// v1.5.33: every read is bounds-checked (a short or torn page can never throw a RangeError inside the
// 60 Hz poll), every float is checked for NaN/Infinity, and the full set of coaching channels AC publishes
// is decoded: tyre pressures, inner/middle/outer tread temperatures, brake temperatures, wheel loads,
// suspension travel, ride height, turbo, DRS/KERS/ERS, body pitch/roll, angular velocity, race position,
// car count, tyre compound, surface grip and the timed-race flags from the static page.
import type { TelemetryFrame } from '../../../shared/types'

export const ACC_MAPS = { physics: 'Local\\acpmf_physics', graphics: 'Local\\acpmf_graphics', static: 'Local\\acpmf_static' }
export const ACC_SIZES = { physics: 800, graphics: 1588, static: 820 }

export const PHYS = {
  packetId: 0, gas: 4, brake: 8, fuel: 12, gear: 16, rpms: 20, steerAngle: 24, speedKmh: 28, velocity: 32, accG: 44, wheelSlip: 56,
  wheelLoad: 72, wheelsPressure: 88, wheelAngularSpeed: 104, tyreWear: 120, tyreDirtyLevel: 136, tyreCoreTemp: 152, camberRAD: 168,
  suspensionTravel: 184, drs: 200, tc: 204, heading: 208, pitch: 212, roll: 216, cgHeight: 220, carDamage: 224, numberOfTyresOut: 244,
  pitLimiterOn: 248, abs: 252, kersCharge: 256, kersInput: 260, autoShifterOn: 264, rideHeight: 268, turboBoost: 276, ballast: 280,
  airDensity: 284, airTemp: 288, roadTemp: 292, localAngularVel: 296, finalFF: 308, performanceMeter: 312, engineBrake: 316,
  ersRecoveryLevel: 320, ersPowerLevel: 324, ersHeatCharging: 328, ersIsCharging: 332, kersCurrentKJ: 336, drsAvailable: 340,
  drsEnabled: 344, brakeTemp: 348, clutch: 364, tyreTempI: 368, tyreTempM: 384, tyreTempO: 400, isAIControlled: 416, brakeBias: 564,
  localVelocity: 568,
  // ACC only (AC leaves these bytes zero)
  slipRatio: 640, slipAngle: 656, tcInAction: 672, absInAction: 676
}
export const GRAPH = {
  numberOfLaps: 172, tyreCompound: 176, penaltyTimeAC: 264, flagAC: 268, isInPitLaneAC: 276, surfaceGripAC: 280, windSpeedAC: 288, windDirectionAC: 292,
  packetId: 0, status: 4, session: 8, completedLaps: 132, position: 136, iCurrentTime: 140, iLastTime: 144, iBestTime: 148, sessionTimeLeft: 152,
  distanceTraveled: 156, isInPit: 160, currentSectorIndex: 164, lastSectorTime: 168, normalizedCarPosition: 248, activeCars: 252,
  carCoordinatesACC: 256, carIDACC: 976, playerCarIDACC: 1216, penaltyTimeACC: 1220, flagACC: 1224, isInPitLaneACC: 1236, surfaceGripACC: 1240,
  windSpeedACC: 1248, windDirectionACC: 1252, iDeltaLapTimeACC: 1360, iSplitACC: 1404, isValidLapACC: 1408, carCoordinatesAC: 252,
  trackGripStatusACC: 1556, rainIntensityACC: 1560, sizeACC: 1588
}

/** 0–8 are the AC/ACC flag enums. Anything else is a coordinate read as an int. */
const saneFlag = (n: number) => n >= 0 && n <= 8
/**
 * Classic AC puts carCoordinates[3] at 252 and the flag at 268.
 * The extended page (ACC, and some AC builds) puts activeCars at 252 and the flag at 1224.
 * activeCars is a small count; a world coordinate's bits are not.
 */
function extendedGraphics(b: Buffer): boolean {
  if (b.length < GRAPH.flagACC + 4) return false
  const cars = b.readInt32LE(GRAPH.activeCars)
  return cars > 0 && cars <= 60
}
export const STAT = {
  smVersion: 0, acVersion: 30, numberOfSessions: 60, numCars: 64, carModel: 68, track: 134, playerName: 200, playerSurname: 266, playerNick: 332,
  sectorCount: 400, maxTorque: 404, maxPower: 408, maxRpm: 412, maxFuel: 416, suspensionMaxTravel: 420, tyreRadius: 436, maxTurboBoost: 452,
  penaltiesEnabled: 464, hasDRS: 496, hasERS: 500, hasKERS: 504, trackSPlineLength: 520, trackConfiguration: 524, isTimedRace: 596,
  hasExtraLap: 600, carSkin: 604, reversedGridPositions: 672, pitWindowStart: 676, pitWindowEnd: 680
}

// ── bounds-checked readers: a short buffer gives undefined, never a RangeError ──
const i32 = (b: Buffer, o: number): number | undefined => (o >= 0 && o + 4 <= b.length ? b.readInt32LE(o) : undefined)
const f32 = (b: Buffer, o: number): number | undefined => {
  if (o < 0 || o + 4 > b.length) return undefined
  const v = b.readFloatLE(o)
  return Number.isFinite(v) ? v : undefined
}
const f32n = (b: Buffer, o: number, n: number): number[] | undefined => {
  const out: number[] = []
  for (let k = 0; k < n; k++) { const v = f32(b, o + k * 4); if (v === undefined) return undefined; out.push(v) }
  return out
}
const quad = (b: Buffer, o: number) => f32n(b, o, 4) as [number, number, number, number] | undefined
const wstr = (b: Buffer, o: number, chars: number) => (o + 2 > b.length ? '' : b.toString('utf16le', o, Math.min(b.length, o + chars * 2)).replace(/\0.*$/s, ''))
/** 0 for a missing field, so older callers that expect numbers keep working. */
const z = (v: number | undefined) => v ?? 0
const allZero = (a: number[] | undefined) => !a || a.every((v) => v === 0)

export interface AccStatic { smVersion: string; acVersion: string; car: string; track: string; sectorCount?: number; maxRpm: number; maxFuel: number; trackLength: number; isACC: boolean; trackConfig?: string; numCars?: number; playerName?: string; carSkin?: string; isTimedRace?: boolean; hasExtraLap?: boolean; penaltiesEnabled?: boolean; hasDRS?: boolean; hasERS?: boolean; hasKERS?: boolean; maxTurboBoost?: number; numberOfSessions?: number }
export function parseAccStatic(b: Buffer): AccStatic {
  const smVersion = wstr(b, STAT.smVersion, 15)
  const acVersion = wstr(b, STAT.acVersion, 15)
  const flag = (o: number) => { const v = i32(b, o); return v === undefined ? undefined : v === 1 ? true : v === 0 ? false : undefined }
  const numCars = i32(b, STAT.numCars)
  const first = wstr(b, STAT.playerName, 33).trim(), last = wstr(b, STAT.playerSurname, 33).trim()
  const maxRpm = z(i32(b, STAT.maxRpm))
  const maxFuel = z(f32(b, STAT.maxFuel))
  const trackLength = z(f32(b, STAT.trackSPlineLength))
  return {
    smVersion, acVersion,
    car: wstr(b, STAT.carModel, 33),
    track: wstr(b, STAT.track, 33),
    sectorCount: (() => { const n = i32(b, STAT.sectorCount); return n !== undefined && n > 0 && n < 50 ? n : undefined })(),
    maxRpm: maxRpm > 0 && maxRpm < 40000 ? maxRpm : 0,
    maxFuel: maxFuel > 0 && maxFuel < 2000 ? maxFuel : 0,
    trackLength: trackLength > 0 && trackLength < 100000 ? trackLength : 0,
    // AC 1.7.2+ / ACC static page: layout folder name for multi-layout tracks (empty for single-layout)
    trackConfig: b.length >= STAT.trackConfiguration + 66 ? wstr(b, STAT.trackConfiguration, 33).trim() || undefined : undefined,
    isACC: parseFloat(smVersion) >= 1.8,
    numCars: numCars !== undefined && numCars > 0 && numCars <= 120 ? numCars : undefined,
    playerName: [first, last].filter(Boolean).join(' ') || undefined,
    carSkin: b.length >= STAT.carSkin + 66 ? wstr(b, STAT.carSkin, 33).trim() || undefined : undefined,
    isTimedRace: flag(STAT.isTimedRace),
    hasExtraLap: flag(STAT.hasExtraLap),
    penaltiesEnabled: flag(STAT.penaltiesEnabled),
    hasDRS: flag(STAT.hasDRS), hasERS: flag(STAT.hasERS), hasKERS: flag(STAT.hasKERS),
    maxTurboBoost: f32(b, STAT.maxTurboBoost),
    numberOfSessions: i32(b, STAT.numberOfSessions)
  }
}

export interface AccPhysics {
  packetId: number; gas: number; brake: number; fuel: number; gear: number; rpm: number; steerAngle: number; speedKmh: number; accG: number[]; wheelSlip: number[]; tyreWear: number[]; tyreCoreTemp: number[]; tc: number; heading: number; abs: number; clutch: number; finalFF?: number; tyresOut?: number; airTemp?: number; roadTemp?: number; carDamage?: number[]
  velocity?: number[]; wheelLoad?: number[]; pressure?: number[]; tyreDirt?: number[]; suspensionTravel?: number[]; drs?: number; pitch?: number; roll?: number; pitLimiter?: boolean
  kersCharge?: number; kersInput?: number; rideHeight?: number[]; turboBoost?: number; localAngularVel?: number[]; ersRecoveryLevel?: number; ersPowerLevel?: number; ersCharging?: boolean
  drsAvailable?: boolean; drsEnabled?: boolean; brakeTemp?: number[]; tyreTempI?: number[]; tyreTempM?: number[]; tyreTempO?: number[]; brakeBias?: number; localVelocity?: number[]; isAIControlled?: boolean
  slipRatio?: number[]; slipAngle?: number[]; tcInAction?: boolean; absInAction?: boolean
}
export function parseAccPhysics(b: Buffer): AccPhysics {
  const f = (o: number) => z(f32(b, o))
  const f4 = (o: number) => quad(b, o) ?? [0, 0, 0, 0]
  const int = (o: number) => i32(b, o)
  const bool = (o: number) => { const v = int(o); return v === undefined ? undefined : v !== 0 }
  const gearRaw = z(int(PHYS.gear))
  return {
    packetId: z(int(PHYS.packetId)),
    gas: f(PHYS.gas), brake: f(PHYS.brake), fuel: f(PHYS.fuel),
    gear: gearRaw - 1, // 0=R,1=N,2=1st -> -1,0,1
    rpm: z(int(PHYS.rpms)),
    steerAngle: f(PHYS.steerAngle),
    speedKmh: f(PHYS.speedKmh),
    accG: f32n(b, PHYS.accG, 3) ?? [0, 0, 0],
    wheelSlip: f4(PHYS.wheelSlip),
    tyreWear: f4(PHYS.tyreWear),
    tyreCoreTemp: f4(PHYS.tyreCoreTemp),
    tc: f(PHYS.tc), heading: f(PHYS.heading), abs: f(PHYS.abs), clutch: f(PHYS.clutch),
    finalFF: f32(b, PHYS.finalFF),
    tyresOut: int(PHYS.numberOfTyresOut),
    airTemp: f32(b, PHYS.airTemp), roadTemp: f32(b, PHYS.roadTemp),
    // v1.5.4 float carDamage[5] (front, rear, left, right, centre) — SPageFilePhysics after cgHeight, before numberOfTyresOut
    carDamage: f32n(b, PHYS.carDamage, 5),
    velocity: f32n(b, PHYS.velocity, 3),
    wheelLoad: quad(b, PHYS.wheelLoad),
    pressure: quad(b, PHYS.wheelsPressure),
    tyreDirt: quad(b, PHYS.tyreDirtyLevel),
    suspensionTravel: quad(b, PHYS.suspensionTravel),
    drs: f32(b, PHYS.drs), pitch: f32(b, PHYS.pitch), roll: f32(b, PHYS.roll),
    pitLimiter: bool(PHYS.pitLimiterOn),
    kersCharge: f32(b, PHYS.kersCharge), kersInput: f32(b, PHYS.kersInput),
    rideHeight: f32n(b, PHYS.rideHeight, 2),
    turboBoost: f32(b, PHYS.turboBoost),
    localAngularVel: f32n(b, PHYS.localAngularVel, 3),
    ersRecoveryLevel: int(PHYS.ersRecoveryLevel), ersPowerLevel: int(PHYS.ersPowerLevel), ersCharging: bool(PHYS.ersIsCharging),
    drsAvailable: bool(PHYS.drsAvailable), drsEnabled: bool(PHYS.drsEnabled),
    brakeTemp: quad(b, PHYS.brakeTemp),
    tyreTempI: quad(b, PHYS.tyreTempI), tyreTempM: quad(b, PHYS.tyreTempM), tyreTempO: quad(b, PHYS.tyreTempO),
    brakeBias: f32(b, PHYS.brakeBias),
    // BotMate endurance: int32 isAIControlled at offset 416 (CSP sim_info.py SPageFilePhysics), set while the AI drives
    isAIControlled: b.length >= PHYS.isAIControlled + 4 ? bool(PHYS.isAIControlled) : undefined,
    localVelocity: f32n(b, PHYS.localVelocity, 3),
    slipRatio: quad(b, PHYS.slipRatio), slipAngle: quad(b, PHYS.slipAngle),
    tcInAction: bool(PHYS.tcInAction), absInAction: bool(PHYS.absInAction)
  }
}

export interface AccGraphics { packetId: number; status: number; completedLaps: number; iCurrentTime: number; iLastTime: number; iBestTime: number; session?: number; sessionTimeLeft?: number; distanceTraveled?: number; isInPit: boolean; sector: number; lastSectorTime: number; normPos: number; x?: number; y?: number; z?: number; isValidLap?: boolean; gripStatus?: number; rainIntensity?: number; numberOfLaps?: number; flag?: number; isInPitLane?: boolean; penaltyTime?: number; position?: number; tyreCompound?: string; surfaceGrip?: number; windSpeed?: number; windDirection?: number; activeCars?: number; deltaLap?: number; split?: number }
export function parseAccGraphics(b: Buffer, isACC: boolean): AccGraphics {
  const int = (o: number) => z(i32(b, o))
  const g: AccGraphics = {
    packetId: int(GRAPH.packetId),
    status: int(GRAPH.status),
    completedLaps: int(GRAPH.completedLaps),
    iCurrentTime: int(GRAPH.iCurrentTime),
    iLastTime: int(GRAPH.iLastTime),
    iBestTime: int(GRAPH.iBestTime),
    session: i32(b, GRAPH.session),
    sessionTimeLeft: f32(b, GRAPH.sessionTimeLeft),
    distanceTraveled: f32(b, GRAPH.distanceTraveled),
    isInPit: int(GRAPH.isInPit) !== 0,
    sector: int(GRAPH.currentSectorIndex),
    lastSectorTime: int(GRAPH.lastSectorTime),
    normPos: z(f32(b, GRAPH.normalizedCarPosition)),
    numberOfLaps: i32(b, GRAPH.numberOfLaps),
    position: (() => { const p = i32(b, GRAPH.position); return p !== undefined && p >= 1 && p <= 120 ? p : undefined })(),
    tyreCompound: b.length >= GRAPH.tyreCompound + 66 ? wstr(b, GRAPH.tyreCompound, 33).trim() || undefined : undefined
  }
  if (isACC) {
    const active = int(GRAPH.activeCars)
    const player = int(GRAPH.playerCarIDACC)
    g.activeCars = active > 0 && active <= 60 ? active : undefined
    for (let i = 0; i < Math.min(60, Math.max(0, active)); i++) {
      if (i32(b, GRAPH.carIDACC + i * 4) === player) {
        const o = GRAPH.carCoordinatesACC + i * 12
        g.x = f32(b, o); g.y = f32(b, o + 4); g.z = f32(b, o + 8)
        break
      }
    }
    const valid = i32(b, GRAPH.isValidLapACC)
    if (valid !== undefined) g.isValidLap = valid !== 0
    if (b.length >= GRAPH.sizeACC) { g.gripStatus = i32(b, GRAPH.trackGripStatusACC); g.rainIntensity = i32(b, GRAPH.rainIntensityACC) }
    const dl = i32(b, GRAPH.iDeltaLapTimeACC)
    if (dl !== undefined && Math.abs(dl) < 600000) g.deltaLap = dl / 1000
    const sp = i32(b, GRAPH.iSplitACC)
    if (sp !== undefined && sp > 0 && sp < 3600000) g.split = sp / 1000
  } else {
    g.x = f32(b, GRAPH.carCoordinatesAC); g.y = f32(b, GRAPH.carCoordinatesAC + 4); g.z = f32(b, GRAPH.carCoordinatesAC + 8)
  }
  // The chequered flag is what ends a lap race. Read whichever layout this page actually is.
  const extended = extendedGraphics(b)
  const flag = i32(b, extended ? GRAPH.flagACC : GRAPH.flagAC)
  if (flag !== undefined && saneFlag(flag)) g.flag = flag
  const pit = i32(b, extended ? GRAPH.isInPitLaneACC : GRAPH.isInPitLaneAC)
  if (pit !== undefined) g.isInPitLane = pit !== 0
  const p = f32(b, extended ? GRAPH.penaltyTimeACC : GRAPH.penaltyTimeAC)
  if (p !== undefined && p >= 0 && p < 180) g.penaltyTime = p
  const grip = f32(b, extended ? GRAPH.surfaceGripACC : GRAPH.surfaceGripAC)
  if (grip !== undefined && grip > 0.3 && grip <= 1.2) g.surfaceGrip = grip
  const ws = f32(b, extended ? GRAPH.windSpeedACC : GRAPH.windSpeedAC)
  if (ws !== undefined && ws >= 0 && ws < 100) g.windSpeed = ws
  const wd = f32(b, extended ? GRAPH.windDirectionACC : GRAPH.windDirectionAC)
  if (wd !== undefined && Math.abs(wd) <= 360) g.windDirection = wd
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

type Q = [number, number, number, number]
const inRange = (a: number[] | undefined, lo: number, hi: number): Q | undefined => (a && a.length === 4 && a.every((v) => v >= lo && v <= hi) && !allZero(a) ? (a.slice() as Q) : undefined)
const r2 = (v: number) => Math.round(v * 100) / 100
const deg = (r: number) => (r * 180) / Math.PI

/** Body slip angle (degrees) from the car-local velocity; undefined when slow or not published. */
export function bodySlipAngle(lv: number[] | undefined): number | undefined {
  if (!lv || lv.length < 3 || allZero(lv)) return undefined
  const [vx, , vz] = lv
  if (Math.hypot(vx, vz) < 3) return undefined
  return r2(deg(Math.atan2(vx, Math.abs(vz))))
}

export function accToFrame(p: AccPhysics, g: AccGraphics, s: AccStatic, time: number): TelemetryFrame {
  const slip = p.wheelSlip
  const ang = p.localAngularVel && !allZero(p.localAngularVel) ? (p.localAngularVel.slice(0, 3) as [number, number, number]) : undefined
  const vel = p.velocity && p.velocity.length === 3 ? (p.velocity.slice() as [number, number, number]) : undefined
  const lv = p.localVelocity && !allZero(p.localVelocity) ? (p.localVelocity.slice(0, 3) as [number, number, number]) : undefined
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
    lastLapTime: g.iLastTime > 0 && g.iLastTime < 2147483647 ? g.iLastTime / 1000 : undefined,
    bestLapTime: g.iBestTime > 0 && g.iBestTime < 2147483647 ? g.iBestTime / 1000 : undefined,
    sector: g.sector,
    // the sim is the source of truth for laps: completedLaps increments + iLastTime, split times from lastSectorTime
    officialLaps: true,
    lastSectorTime: g.lastSectorTime > 0 && g.lastSectorTime < 2147483647 ? g.lastSectorTime / 1000 : undefined,
    sectorCount: s.sectorCount,
    x: g.x, y: g.z, z: g.y,
    yaw: p.heading,
    latG: p.accG[0], lonG: p.accG[2], vertG: p.accG[1],
    tyreTemp: p.tyreCoreTemp as Q,
    tyreWear: s.isACC ? undefined : (p.tyreWear.map((w) => w / 100) as Q),
    tyreWearRaw: s.isACC ? undefined : inRange(p.tyreWear, 0, 110),
    fuel: p.fuel,
    fuelCapacity: s.maxFuel || undefined,
    lockup: p.brake > 0.2 ? Math.min(1, Math.max(slip[0], slip[1]) / 2) : 0,
    wheelspin: p.gas > 0.2 ? Math.min(1, Math.max(slip[2], slip[3]) / 2) : 0,
    absActive: p.abs > 0 || (s.isACC && p.absInAction === true),
    tcActive: p.tc > 0 || (s.isACC && p.tcInAction === true),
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
    simStatus: g.status,
    penaltyTime: g.penaltyTime,
    // v1.5.33 coaching channels
    velocity: vel,
    localVelocity: lv,
    angularVelocity: ang,
    pitch: p.pitch, roll: p.roll,
    slipAngle: bodySlipAngle(lv),
    wheelSlip: inRange(p.wheelSlip, 0, 1000),
    slipRatio: s.isACC ? inRange(p.slipRatio, -50, 50) : undefined,
    wheelSlipAngle: s.isACC ? inRange(p.slipAngle, -90, 90) : undefined,
    wheelLoad: inRange(p.wheelLoad, 0, 100000),
    tyrePressure: inRange(p.pressure, 1, 100),
    tyreTempInner: inRange(p.tyreTempI, -40, 400),
    tyreTempMiddle: inRange(p.tyreTempM, -40, 400),
    tyreTempOuter: inRange(p.tyreTempO, -40, 400),
    tyreDirt: inRange(p.tyreDirt, 0, 10),
    tyreCompound: g.tyreCompound,
    brakeTemp: inRange(p.brakeTemp, -40, 2000),
    suspensionTravel: p.suspensionTravel && p.suspensionTravel.every((v) => Math.abs(v) < 2) ? (p.suspensionTravel.slice() as Q) : undefined,
    rideHeight: p.rideHeight && p.rideHeight.every((v) => Math.abs(v) < 2) ? [p.rideHeight[0], p.rideHeight[1]] : undefined,
    turboBoost: p.turboBoost !== undefined && p.turboBoost >= -2 && p.turboBoost < 10 ? p.turboBoost : undefined,
    drs: p.drs !== undefined && p.drs >= 0 && p.drs <= 1 ? p.drs : undefined,
    drsAvailable: p.drsAvailable, drsEnabled: p.drsEnabled,
    kersCharge: p.kersCharge !== undefined && p.kersCharge >= 0 && p.kersCharge <= 1 ? p.kersCharge : undefined,
    kersInput: p.kersInput !== undefined && p.kersInput >= 0 && p.kersInput <= 1 ? p.kersInput : undefined,
    ersRecoveryLevel: p.ersRecoveryLevel, ersPowerLevel: p.ersPowerLevel, ersCharging: p.ersCharging,
    pitLimiter: p.pitLimiter,
    tcLevel: Number.isFinite(p.tc) ? p.tc : undefined,
    absLevel: Number.isFinite(p.abs) ? p.abs : undefined,
    brakeBias: p.brakeBias !== undefined && p.brakeBias > 0 && p.brakeBias < 1 ? p.brakeBias : undefined,
    position: g.position,
    numCars: g.activeCars ?? s.numCars,
    surfaceGrip: g.surfaceGrip,
    windSpeed: g.windSpeed, windDirection: g.windDirection,
    isTimedRace: s.isTimedRace, hasExtraLap: s.hasExtraLap,
    penaltiesEnabled: s.penaltiesEnabled,
    playerName: s.playerName, carSkin: s.carSkin,
    packetId: p.packetId, graphicsPacketId: g.packetId,
    splitTime: g.split,
    deltaLap: g.deltaLap,
    airTemp: p.airTemp !== undefined && p.airTemp > -50 && p.airTemp < 70 ? p.airTemp : undefined,
    aiControlled: s.isACC ? undefined : p.isAIControlled,
    trackTemp: p.roadTemp !== undefined && p.roadTemp > -50 && p.roadTemp < 90 ? p.roadTemp : undefined
  }
}
