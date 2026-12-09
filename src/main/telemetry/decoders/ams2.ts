// Automobilista 2 / Project CARS 2 shared memory ("$pcars2$", SHARED_MEMORY_VERSION 14).
// Offsets computed with offsetof() against Reiza's SharedMemory.h (tools/headers/ams2.h).
import type { TelemetryFrame } from '../../../shared/types'

export const AMS2_MAP = '$pcars2$'
export const AMS2_SIZE = 20700
export const AMS2 = {
  version: 0, buildVersion: 4, gameState: 8, sessionState: 12, raceState: 16, viewedParticipant: 20, numParticipants: 24,
  participantInfo: 28, participantSize: 100, pWorldPos: 68, pLapDist: 80, pCurrentLap: 92, pCurrentSector: 96, pLapsCompleted: 88,
  unfilteredThrottle: 6428, unfilteredBrake: 6432, unfilteredSteering: 6436, unfilteredClutch: 6440,
  carName: 6444, carClassName: 6508, trackLocation: 6576, trackVariation: 6640, trackLength: 6704,
  lapInvalidated: 6712, bestLapTime: 6716, lastLapTime: 6720, currentTime: 6724,
  fuelLevel: 6840, fuelCapacity: 6844, speed: 6848, rpm: 6852, maxRpm: 6856, brake: 6860, throttle: 6864, clutch: 6868, steering: 6872, gear: 6876, numGears: 6880,
  orientation: 6908, localVelocity: 6920, localAcceleration: 6956, tyreRPS: 7040, tyreTemp: 7072, tyreWear: 7136, ambientTemperature: 7292, trackTemperature: 7296, rainDensity: 7300, sequenceNumber: 7320
}

const cstr = (b: Buffer, o: number, n: number) => b.toString('latin1', o, o + n).replace(/\0.*$/s, '')

export function parseAms2(b: Buffer, time: number): TelemetryFrame | null {
  if (b.length < 7324) return null
  if (b.readUInt32LE(AMS2.version) < 9) return null
  const gameState = b.readUInt32LE(AMS2.gameState)
  if (gameState !== 2) return null // GAME_INGAME_PLAYING
  const idx = b.readInt32LE(AMS2.viewedParticipant)
  if (idx < 0 || idx >= 64) return null
  const p = AMS2.participantInfo + idx * AMS2.participantSize
  const f = (o: number) => b.readFloatLE(o)
  const f4 = (o: number) => [f(o), f(o + 4), f(o + 8), f(o + 12)] as [number, number, number, number]
  const trackLength = f(AMS2.trackLength)
  const lapDist = f(p + AMS2.pLapDist)
  const speed = f(AMS2.speed)
  const rps = f4(AMS2.tyreRPS)
  const radius = 0.33
  const wheel = rps.map((r) => Math.abs(r) * 2 * Math.PI * radius)
  const sp = Math.max(1, speed)
  const rain = f(AMS2.rainDensity)
  const weather = isFinite(rain) && rain >= 0 && rain <= 1 ? { rain, airTemp: f(AMS2.ambientTemperature), trackTemp: f(AMS2.trackTemperature), source: 'AMS2 mRainDensity' } : undefined
  return {
    sim: 'ams2',
    weather,
    time,
    speed,
    throttle: f(AMS2.unfilteredThrottle),
    brake: f(AMS2.unfilteredBrake),
    clutch: f(AMS2.unfilteredClutch),
    steer: f(AMS2.unfilteredSteering),
    gear: b.readInt32LE(AMS2.gear),
    rpm: f(AMS2.rpm),
    maxRpm: f(AMS2.maxRpm) || undefined,
    lapDist,
    lapPct: trackLength > 0 ? lapDist / trackLength : undefined,
    trackLength: trackLength || undefined,
    lap: b.readUInt32LE(p + AMS2.pCurrentLap),
    lapTime: f(AMS2.currentTime),
    lastLapTime: f(AMS2.lastLapTime) > 0 ? f(AMS2.lastLapTime) : undefined,
    officialLaps: true, // sim lap counter + sim last-lap time are authoritative
    bestLapTime: f(AMS2.bestLapTime) > 0 ? f(AMS2.bestLapTime) : undefined,
    sector: b.readInt32LE(p + AMS2.pCurrentSector),
    x: f(p + AMS2.pWorldPos), y: f(p + AMS2.pWorldPos + 8), z: f(p + AMS2.pWorldPos + 4),
    yaw: f(AMS2.orientation + 4),
    latG: f(AMS2.localAcceleration) / 9.81, lonG: -f(AMS2.localAcceleration + 8) / 9.81,
    tyreTemp: f4(AMS2.tyreTemp),
    tyreWear: f4(AMS2.tyreWear).map((w) => 1 - w) as [number, number, number, number],
    fuel: f(AMS2.fuelLevel) * f(AMS2.fuelCapacity),
    fuelCapacity: f(AMS2.fuelCapacity) || undefined,
    lockup: f(AMS2.unfilteredBrake) > 0.2 && sp > 5 ? Math.min(1, Math.max(0, (sp - Math.min(wheel[0], wheel[1])) / sp) * 2) : 0,
    wheelspin: f(AMS2.unfilteredThrottle) > 0.2 && sp > 3 ? Math.min(1, Math.max(0, (Math.max(wheel[2], wheel[3]) - sp) / sp) * 2) : 0,
    lapInvalid: b.readUInt8(AMS2.lapInvalidated) !== 0,
    track: [cstr(b, AMS2.trackLocation, 64), cstr(b, AMS2.trackVariation, 64)].filter(Boolean).join(' '),
    car: cstr(b, AMS2.carName, 64)
  }
}
