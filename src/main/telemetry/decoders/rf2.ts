// rFactor 2 / Le Mans Ultimate via TheIronWolf's rF2SharedMemoryMapPlugin
// ($rFactor2SMMP_Telemetry$ and $rFactor2SMMP_Scoring$). #pragma pack(4); offsets computed with offsetof()
// against rF2State.h (tools/headers). Sizes: rF2VehicleTelemetry 1888, rF2VehicleScoring 584, rF2ScoringInfo 540.
import type { TelemetryFrame } from '../../../shared/types'

export const RF2_MAPS = { telemetry: '$rFactor2SMMP_Telemetry$', scoring: '$rFactor2SMMP_Scoring$' }
export const RF2 = {
  tel: { versionBegin: 0, versionEnd: 4, numVehicles: 12, vehicles: 16, size: 1888 },
  vt: { id: 0, elapsed: 12, lapNumber: 20, lapStartET: 24, vehicleName: 32, trackName: 96, pos: 160, localVel: 184, localAccel: 208, gear: 352, rpm: 356, uThrottle: 388, uBrake: 396, uSteering: 404, uClutch: 412, fuel: 524, maxRpm: 532, fuelCapacity: 608, wheels: 848, wheelSize: 260, wTemperature: 128, wWear: 152, wRotation: 40, wLongGroundVel: 72 },
  sco: { info: 12, vehicles: 552, size: 584 },
  si: { trackName: 0, session: 64, currentET: 68, numVehicles: 100, lapDist: 88, darkCloud: 208, raining: 216, ambientTemp: 224, trackTemp: 232, minPathWetness: 264, maxPathWetness: 272, avgPathWetness: 328 },
  vs: { id: 0, driverName: 4, vehicleName: 36, totalLaps: 100, sector: 102, lapDist: 104, bestLapTime: 144, lastLapTime: 168, isPlayer: 196, control: 197, inPits: 198, timeIntoLap: 464 }
}
export const RF2_TEL_SIZE = RF2.tel.vehicles + RF2.tel.size * 128
export const RF2_SCO_SIZE = RF2.sco.vehicles + RF2.sco.size * 128

const cstr = (b: Buffer, o: number, n: number) => b.toString('latin1', o, o + n).replace(/\0.*$/s, '')

export function parseRf2(tel: Buffer, sco: Buffer, sim: 'rf2' | 'lmu' = 'rf2'): TelemetryFrame | null {
  const nSco = sco.readInt32LE(RF2.sco.info + RF2.si.numVehicles)
  let playerId = -1, vsOff = -1
  for (let i = 0; i < Math.min(128, nSco); i++) {
    const o = RF2.sco.vehicles + i * RF2.sco.size
    if (sco.readUInt8(o + RF2.vs.isPlayer)) { playerId = sco.readInt32LE(o + RF2.vs.id); vsOff = o; break }
  }
  if (vsOff < 0) return null
  const nTel = tel.readInt32LE(RF2.tel.numVehicles)
  let vt = -1
  for (let i = 0; i < Math.min(128, nTel); i++) {
    const o = RF2.tel.vehicles + i * RF2.tel.size
    if (tel.readInt32LE(o + RF2.vt.id) === playerId) { vt = o; break }
  }
  if (vt < 0) return null
  const d = (o: number) => tel.readDoubleLE(vt + o)
  const V = RF2.vt
  const vel = [d(V.localVel), d(V.localVel + 8), d(V.localVel + 16)]
  const speed = Math.hypot(vel[0], vel[1], vel[2])
  const wheel = (i: number, o: number) => tel.readDoubleLE(vt + V.wheels + i * V.wheelSize + o)
  const temps = [0, 1, 2, 3].map((i) => (wheel(i, V.wTemperature) + wheel(i, V.wTemperature + 8) + wheel(i, V.wTemperature + 16)) / 3 - 273.15) as [number, number, number, number]
  const wear = [0, 1, 2, 3].map((i) => wheel(i, V.wWear)) as [number, number, number, number]
  const sp = Math.max(1, speed)
  const rot = [0, 1, 2, 3].map((i) => Math.abs(wheel(i, V.wRotation)) * 0.33)
  const lapDist = sco.readDoubleLE(vsOff + RF2.vs.lapDist)
  const trackLen = sco.readDoubleLE(RF2.sco.info + RF2.si.lapDist)
  const best = sco.readDoubleLE(vsOff + RF2.vs.bestLapTime)
  const last = sco.readDoubleLE(vsOff + RF2.vs.lastLapTime)
  const thr = d(V.uThrottle), brk = d(V.uBrake)
  return {
    sim,
    time: d(V.elapsed),
    speed,
    throttle: thr,
    brake: brk,
    clutch: d(V.uClutch),
    steer: d(V.uSteering),
    gear: tel.readInt32LE(vt + V.gear),
    rpm: d(V.rpm),
    maxRpm: d(V.maxRpm) || undefined,
    lapDist,
    trackLength: trackLen || undefined,
    lapPct: trackLen > 0 ? lapDist / trackLen : undefined,
    lap: tel.readInt32LE(vt + V.lapNumber),
    lapTime: d(V.elapsed) - d(V.lapStartET),
    lastLapTime: last > 0 ? last : undefined,
    officialLaps: true, // sim lap counter + sim last-lap time are authoritative
    bestLapTime: best > 0 ? best : undefined,
    sector: sco.readInt8(vsOff + RF2.vs.sector),
    x: d(V.pos), y: d(V.pos + 16), z: d(V.pos + 8),
    latG: d(V.localAccel) / 9.81, lonG: -d(V.localAccel + 16) / 9.81,
    tyreTemp: temps,
    tyreWear: wear,
    fuel: d(V.fuel),
    fuelCapacity: d(V.fuelCapacity) || undefined,
    lockup: brk > 0.2 && sp > 5 ? Math.min(1, Math.max(0, (sp - Math.min(rot[0], rot[1])) / sp) * 2) : 0,
    wheelspin: thr > 0.2 && sp > 3 ? Math.min(1, Math.max(0, (Math.max(rot[2], rot[3]) - sp) / sp) * 2) : 0,
    inPit: sco.readUInt8(vsOff + RF2.vs.inPits) !== 0,
    track: cstr(sco, RF2.sco.info + RF2.si.trackName, 64),
    weather: (() => { const si = (o: number) => sco.readDoubleLE(RF2.sco.info + o); const rain = si(RF2.si.raining); const wet = si(RF2.si.avgPathWetness); return isFinite(rain) && rain >= 0 && rain <= 1 ? { rain, wetness: isFinite(wet) && wet >= 0 && wet <= 1 ? wet : undefined, airTemp: si(RF2.si.ambientTemp), trackTemp: si(RF2.si.trackTemp), source: 'rF2 mRaining + mAvgPathWetness' } : undefined })(),
    car: cstr(tel, vt + V.vehicleName, 64)
  }
}
