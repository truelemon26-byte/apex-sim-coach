// SimHub "getgamedata" decoder. SimHub (by Wotever) normalises telemetry from 90+ games and serves
// it over its built-in web server: GET http://<host>:8888/api/getgamedata returns
//   { GameRunning, GameName, NewData: { SpeedKmh, Rpms, MaxRpm, Gear, Throttle, Brake, ... } }
// NewData is null when no game is running. Field formats differ slightly between SimHub versions
// (TimeSpans as "hh:mm:ss.fffffff" strings or numbers, percentages 0..1 or 0..100), so every
// field is parsed defensively.

import type { SimId, TelemetryFrame } from '../../../shared/types'

type Json = Record<string, unknown>

/** Parses .NET TimeSpan JSON: "00:01:23.4560000", "1.02:03:04", 83.456, or { TotalSeconds }. */
export function parseTimeSpan(v: unknown): number | undefined {
  if (v === null || v === undefined) return undefined
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined
  if (typeof v === 'object') { const ts = (v as Json).TotalSeconds ?? (v as Json).totalSeconds; return typeof ts === 'number' ? ts : undefined }
  if (typeof v !== 'string') return undefined
  const m = v.trim().match(/^(-)?(?:(\d+)\.)?(\d{1,2}):(\d{2}):(\d{2}(?:\.\d+)?)$/)
  if (!m) { const n = parseFloat(v); return Number.isFinite(n) ? n : undefined }
  const s = (+(m[2] ?? 0)) * 86400 + +m[3] * 3600 + +m[4] * 60 + parseFloat(m[5])
  return m[1] ? -s : s
}

const num = (v: unknown): number | undefined => {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v)) return +v
  if (typeof v === 'boolean') return v ? 1 : 0
  return undefined
}
const pct01 = (v: unknown) => { const n = num(v); if (n === undefined) return 0; return Math.max(0, Math.min(1, n > 1.0001 ? n / 100 : n)) }
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)

export function parseGear(v: unknown): number {
  if (typeof v === 'number') return Math.round(v)
  const s = String(v ?? '').trim().toUpperCase()
  if (s === 'R' || s === '-1') return -1
  if (s === 'N' || s === '' || s === '0') return 0
  const n = parseInt(s, 10)
  return Number.isFinite(n) ? n : 0
}

/** SimHub game names -> our sim ids (for icons and track-library matching). */
export function simFromGame(game: string | undefined): SimId {
  const g = (game ?? '').toLowerCase()
  if (/iracing/.test(g)) return 'iracing'
  if (/assettocorsacompetizione|acc\b/.test(g)) return 'acc'
  if (/assettocorsa(?!evo)|^ac$/.test(g)) return 'ac'
  if (/lmu|lemansultimate/.test(g)) return 'lmu'
  if (/rfactor2|rf2/.test(g)) return 'rf2'
  if (/automobilista2|ams2/.test(g)) return 'ams2'
  if (/pcars|projectcars/.test(g)) return 'pcars2'
  if (/^f1|codemastersf1|f1\d{2}/.test(g)) return 'f1'
  if (/forza/.test(g)) return 'forza'
  if (/gt7|granturismo/.test(g)) return 'gt7'
  if (/beamng/.test(g)) return 'beamng'
  if (/dirt|wrc/.test(g)) return 'dirt'
  return 'simhub'
}

export interface SimHubState { running: boolean; game?: string; frame: TelemetryFrame | null }

/** Converts one getgamedata response into a normalised frame. `clock` supplies a monotonic time. */
export function decodeSimHub(body: unknown, clock: number): SimHubState {
  if (!body || typeof body !== 'object') return { running: false, frame: null }
  const b = body as Json
  const running = !!(b.GameRunning ?? b.gameRunning)
  const game = str(b.GameName ?? b.gameName)
  const d = (b.NewData ?? b.newData) as Json | null | undefined
  if (!running || !d || typeof d !== 'object') return { running, game, frame: null }
  const speedKmh = num(d.SpeedKmh) ?? (num(d.SpeedMph) !== undefined ? num(d.SpeedMph)! * 1.609344 : 0)
  const trackLength = num(d.TrackLength)
  let lapPct = num(d.TrackPositionPercent)
  if (lapPct !== undefined && lapPct > 1.0001) lapPct /= 100
  const lapTime = parseTimeSpan(d.CurrentLapTime)
  const lastLap = parseTimeSpan(d.LastLapTime)
  const bestLap = parseTimeSpan(d.BestLapTime)
  const trackName = str(d.TrackName) ?? str(d.TrackId) ?? str(d.TrackCode)
  const trackConfig = str(d.TrackConfig)
  const tt = [d.TyreTemperatureFrontLeft, d.TyreTemperatureFrontRight, d.TyreTemperatureRearLeft, d.TyreTemperatureRearRight].map(num)
  const tw = [d.TyreWearFrontLeft, d.TyreWearFrontRight, d.TyreWearRearLeft, d.TyreWearRearRight].map(num)
  const sway = num(d.AccelerationSway), surge = num(d.AccelerationSurge)
  const completed = num(d.CompletedLaps)
  const currentLap = num(d.CurrentLap)
  const frame: TelemetryFrame = {
    sim: simFromGame(game),
    game,
    time: clock,
    speed: Math.max(0, speedKmh / 3.6),
    throttle: pct01(d.Throttle),
    brake: pct01(d.Brake),
    clutch: pct01(d.Clutch),
    steer: 0, // SimHub doesn't normalise steering in getgamedata; corner direction is inferred elsewhere
    gear: parseGear(d.Gear),
    rpm: num(d.Rpms) ?? 0,
    maxRpm: num(d.MaxRpm) || undefined,
    lapDist: lapPct !== undefined && trackLength ? lapPct * trackLength : 0,
    lapPct,
    trackLength: trackLength || undefined,
    lap: completed ?? (currentLap !== undefined ? Math.max(0, currentLap - 1) : 0),
    lapTime,
    lastLapTime: lastLap && lastLap > 0 ? lastLap : undefined,
    officialLaps: completed !== undefined || currentLap !== undefined,
    bestLapTime: bestLap && bestLap > 0 ? bestLap : undefined,
    sector: num(d.CurrentSectorIndex) ?? (num(d.CurrentSector) !== undefined ? num(d.CurrentSector)! - 1 : undefined),
    latG: sway !== undefined ? sway / 9.81 : undefined,
    lonG: surge !== undefined ? surge / 9.81 : undefined,
    tyreTemp: tt.every((x) => x !== undefined) ? (tt as [number, number, number, number]) : undefined,
    // SimHub reports wear as % worn on most games -> convert to remaining fraction
    tyreWear: tw.every((x) => x !== undefined) ? (tw.map((x) => Math.max(0, Math.min(1, 1 - (x! > 1 ? x! / 100 : x!)))) as [number, number, number, number]) : undefined,
    fuel: num(d.Fuel),
    fuelCapacity: num(d.MaxFuel) || undefined,
    absActive: !!num(d.ABSActive),
    tcActive: !!num(d.TCActive),
    inPit: !!(num(d.IsInPit) || num(d.IsInPitLane)),
    yaw: num(d.OrientationYaw) !== undefined ? (num(d.OrientationYaw)! * Math.PI) / 180 : undefined,
    track: trackName,
    trackConfig,
    car: str(d.CarModel) ?? str(d.CarId)
  }
  return { running, game, frame }
}
