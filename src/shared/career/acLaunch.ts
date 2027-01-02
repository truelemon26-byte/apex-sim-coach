// v1.4.2 one-click "Launch in Assetto Corsa": race.ini generation, the Content Manager URI, and
// race_out.json parsing. Pure functions (the main process does the file and process work).
//
// Primary sources (read 10 Dec 2026, gro-ove/actools master):
//  • race.ini keys — AcTools/Processes/Game.Properties.cs: [RACE] TRACK, CONFIG_TRACK, MODEL, MODEL_CONFIG,
//    SKIN, CARS, AI_LEVEL, DRIFT_MODE, RACE_LAPS, FIXED_SETUP, PENALTIES, JUMP_START_PENALTY; [CAR_0]
//    MODEL "-" + SKIN/DRIVER_NAME/NATIONALITY; bots [CAR_n] MODEL, SKIN, MODEL_CONFIG, AI_LEVEL,
//    AI_AGGRESSION, DRIVER_NAME, NATIONALITY, BALLAST, RESTRICTOR (SetBots); [SESSION_n] NAME, TYPE,
//    DURATION_MINUTES, LAPS, SPAWN_SET, STARTING_POSITION; [TEMPERATURE] AMBIENT/ROAD; [LIGHTING]
//    SUN_ANGLE/TIME_MULT; [WEATHER] NAME; [DYNAMIC_TRACK]; [GHOST_CAR]; [REPLAY]; [REMOTE]; [OPTIONS].
//  • Session TYPE enum: Booking 0, Practice 1, Qualification 2, Race 3, Hotlap 4, TimeAttack 5, Drift 6, Drag 7.
//    SPAWN_SET ids: PIT, START, HOTLAP_START.
//  • Sun angle: GetSunAngle(seconds) = 16 × (seconds − 46800) / 3600 (13:00 → 0°, 14:00 → 16°).
//  • File locations — AcTools/Utils/AcPaths.cs: Documents\Assetto Corsa\cfg\race.ini and
//    Documents\Assetto Corsa\out\race_out.json.
//  • Content Manager URI — AcManager/Tools/ArgumentsHandler.Commands.cs + ArgumentsHandler.Race.cs:
//    acmanager://race/config?configFile=<path> reads a race.ini from disk (GetSettings key+"File" →
//    File.ReadAllText) and starts the game with it (GameWrapper.StartAsync PreparedConfig).
//  • race_out.json shape — AcTools/Processes/Game.Result.cs: { track, players[{name,car,skin}],
//    number_of_sessions, sessions[{name, event, type, lapsCount, duration(min), laps[{lap, car, cuts,
//    tyre, sectors[ms], time(ms)}], lapstotal[], bestLaps[{lap, car, time}], raceResult[car index…]}] }.
import type { CareerLap } from './engine'
import type { GridEntry } from './grid'
import { ballastCap, BALANCE_CAPS } from './balance'
import type { TwoRealLaunch } from './twoReal'
import { DEFAULT_PRACTICE_MIN, DEFAULT_QUALIFYING_MIN, raceLapsOf } from './sessionClock'
import { BOTMATE_PRACTICE_MIN } from './botmate'
import { safeAiAggression } from './aiBraking'
import { combineRestrictor, STAGE_RESTRICTOR } from './stageSpec'
import type { TrackType } from './catalog'

export type AcSessionKind = 'practice' | 'qualifying' | 'race' | 'hotlap' | 'timeattack' | 'stage' | 'freeroam'
export const AC_SESSION_TYPE: Record<AcSessionKind, number> = { practice: 1, qualifying: 2, race: 3, hotlap: 4, timeattack: 5, stage: 1, freeroam: 1 }

export interface LaunchSpec {
  /** what the career is launching, echoed back when the result is read */
  tag: { kind: 'weekend' | 'stage' | 'hotlap' | 'challenge' | 'programme' | 'rival' | 'tryout' | 'bench' | 'cup' | 'freeroam'; id: string; label: string; fixture?: boolean }
  /** v1.5.33 Free Roam: which map and car, so a mileage checkpoint can be recorded after a crash or tray quit. */
  freeRoamKey?: { mapKey: string; carUid: string; rivalTargetSec?: number | null; rivalDistanceM?: number | null }
  session: AcSessionKind
  car: { model: string; skin?: string | null }
  track: { folder: string; layout?: string | null }
  driverName: string
  nationality?: string
  grid: GridEntry[]
  /** global AI level (AC uses it for any car without its own AI_LEVEL) */
  aiLevel: number
  laps?: number
  durationMin?: number
  weather: string
  /** minutes since midnight */
  timeMin: number
  ambientC: number
  roadC: number
  penalties: boolean
  /**
   * Game.JumpStartPenaltyType, written to race.ini as JUMP_START_PENALTY.
   * 0 none, 1 teleport to the pits and lock the controls, 2 drive-through.
   * The lock after type 1 is chosen by Assetto Corsa (about 22 seconds on the
   * 1.5.31 race). It is not a race.ini key, not a Content Manager key, and not
   * a Custom Shaders Patch key. The CSP keys this launcher writes are weather,
   * date and the 2REAL mode. Shared-memory penaltyTime is the live remaining
   * penalty, not a setting.
   */
  jumpStartPenalty: 0 | 1 | 2
  fixedSetup: boolean
  /** Optional AC setup filename (e.g. 'apex_career.ini') written to Documents\Assetto Corsa\setups\<car>\... */
  setup?: string
  /** Optional car setup object saved on OwnedCar.setup; launcher writes apex_career.ini from it before launch. */
  careerSetup?: Record<string, unknown>
  /** race only: 1-based grid slot for the player */
  startingPosition?: number
  /** v1.5.3 Free Roam: AC's TIME_MULT (1 = real time) */
  timeMult?: number
  /** v1.5.2 2REAL traffic for this session (twoReal.ts); written to the traffic mode's settings file by the main process */
  twoReal?: TwoRealLaunch
  /** v1.5.2 fair grids: what the briefing says was applied to the player's car (0/0 unless Settings → Career equalise-all is on) */
  player?: { ballastKg: number; restrictorPct: number }
  /** one-make cup: BALLAST 0 / RESTRICTOR 0 for every car, whatever the entries say */
  oneMake?: boolean
  /** 4x4 BoP may exceed the usual 100 kg / 12% caps. Absent = the usual caps. */
  balanceCaps?: { ballastKg: number; restrictorPct: number }
  /** v1.5.3: [SESSION_0] NAME shown by Content Manager / AC ("Sprint", "Timed Stage"); default from the session kind */
  sessionName?: string
  /** v1.5.4 AI braking: the track type, so race.ini never gets an AI_AGGRESSION above the road / light-car ceiling (aiBraking.ts) */
  trackType?: TrackType | null
  /** v1.5.4: part of player.restrictorPct that comes from unrepaired car damage (damage.ts) */
  damagePenaltyPct?: number
  /** v1.5.5 upgrade stage spec (stageSpec.ts): RESTRICTOR % every car in the field runs at the player's upgrade stage, combined with each car's own trim */
  stageRestrictorPct?: number
  /** v1.5.6 CSP damage persistence (cspDamage.ts): the player's owned car and the unrepaired Garage damage loaded onto it in AC */
  carDamage?: { carUid: string; zones: import('./damage').Zones }
  /** v1.5.7 engine-bay power parts (engineParts.ts): RESTRICTOR % taken off the player's car only, below the field's stage spec */
  playerPartsReliefPct?: number
  /** v1.5.43 upgrade system (upgradeSystem.ts): PI vs class cap and the BoP / wear / engine-map share of player.ballastKg / restrictorPct, plus the field's R&D relief. For the briefing; race.ini gets the totals. */
  upgrade?: { pi: number; cap: number; overPi: number; bopBallastKg: number; bopRestrictorPct: number; philosophy: import('./upgradeSystem').BuildPhilosophy; wearPct: number; wearPenaltyPct: number; mapRestrictorPct: number; rdReliefPct: number; notes: string[] }
  /** v1.5.7 paddle-shift conversion fitted on the player's car (briefing note; AC shifts any car on paddles) */
  paddleShift?: boolean
  /** v1.5.11 calendar conditions (conditions.ts): date + season, night / dusk lighting, Pure weather type, climate. Career launches only. */
  conditions?: import('./conditions').RaceConditions
  /** BotMate endurance: career series of the round. 'endurance' race launches get a Practice session first (weekend mode). */
  careerSeries?: string
}

/**
 * Ballast (kg, steps of 5, ≤ 100 kg and ≤ 8% of `massKg` when known) and restrictor (%, ≤ 12) as written to race.ini; a one-make cup is always 0/0.
 * v1.5.5: `stagePct` is the upgrade-stage restrictor every car in the field shares (stageSpec.ts), combined multiplicatively with the car's own trim.
 */
export function safeBalance(ballastKg: number | undefined, restrictorPct: number | undefined, oneMake?: boolean, massKg?: number | null, stagePct = 0, caps?: { ballastKg?: number; restrictorPct?: number }): { BALLAST: number; RESTRICTOR: number } {
  if (oneMake) return { BALLAST: 0, RESTRICTOR: 0 }
  const cap = caps?.ballastKg ?? (massKg ? ballastCap(massKg) : BALANCE_CAPS.ballastKg)
  const b = Math.max(0, Math.min(cap, Math.round((Number(ballastKg) || 0) / BALANCE_CAPS.ballastStep) * BALANCE_CAPS.ballastStep))
  const x = Math.max(0, Math.min(caps?.restrictorPct ?? BALANCE_CAPS.restrictorPct, Math.round(Number(restrictorPct) || 0)))
  const sp = Math.max(0, Math.min(STAGE_RESTRICTOR.street, Math.round(Number(stagePct) || 0)))
  return { BALLAST: b, RESTRICTOR: sp ? combineRestrictor(x, sp) : x }
}

/** The one-make cup guarantee on a launch spec: nobody carries ballast or restrictor, and the setup is the car's own. */
export function oneMakeLaunch<T extends LaunchSpec>(spec: T): T {
  return { ...spec, oneMake: true, player: { ballastKg: 0, restrictorPct: 0 }, fixedSetup: true, grid: spec.grid.map((g) => ({ ...g, model: spec.car.model, ballastKg: 0, restrictorPct: 0 })) }
}

export const sunAngleFor = (timeMin: number) => Math.max(-80, Math.min(80, (16 * (timeMin * 60 - 46800)) / 3600))
/** v1.5.11 the real sun angle for any time of day (CSP's __CM_UNCLAMPED_SUN_ANGLE: 21:30 → 136°, past vanilla AC's ±80° = 08:00–18:00). */
export const unclampedSunAngleFor = (timeMin: number) => (16 * (timeMin * 60 - 46800)) / 3600
/**
 * v1.5.11 the [LIGHTING] keys Content Manager writes for Custom Shaders Patch (read by CSP's launcher contract: CONDITIONS_24H,
 * CONDITIONS_SPECIFIC_DATE, WEATHERFX_LAUNCHER_CONTROLLED): the 24-hour time, the calendar date, the WeatherFX (Pure) weather type,
 * humidity / pressure, and the track's geotag + time zone. Controller "base" = these launcher conditions; never live weather.
 */
export function cspConditionKeys(timeMin: number, c: import('./conditions').RaceConditions): Record<string, string | number> {
  return {
    __CM_UNCLAMPED_SUN_ANGLE: unclampedSunAngleFor(timeMin).toFixed(2),
    __CM_DATE: Math.round(Date.parse(c.date + 'T12:00:00Z') / 1000),
    __CM_DATE_USE_TIME: 0,
    __CM_WEATHER_TYPE: c.weather.cspType,
    __CM_WEATHER_CONTROLLER: c.controller,
    __CM_WEATHER_HUMIDITY: c.humidity,
    __CM_WEATHER_PRESSURE: c.pressure,
    ...(c.geo.known ? { __TRACK_GEOTAG_LAT: c.geo.lat.toFixed(4), __TRACK_GEOTAG_LONG: c.geo.lon.toFixed(4), __TRACK_TIMEZONE_BASE_OFFSET: c.geo.tzBaseSec, __TRACK_TIMEZONE_DTS: c.geo.dst ? 1 : 0, __TRACK_TIMEZONE_OFFSET: c.geo.tzOffsetSec } : {})
  }
}
const b = (v: boolean) => (v ? 1 : 0)

/** Sanitise a string written to an INI value (e.g. DRIVER_NAME): preserves UTF-8 accents, apostrophes and hyphens while stripping newlines and INI comment/delimiter chars. */
export function sanitizeIniValue(value: string): string {
  return String(value ?? '').replace(/[\r\n;#\[\]=]+/g, ' ').replace(/\s+/g, ' ').trim()
}

/** Spec for a session in the AC ini format. Single-session presets: one career session = one AC launch. */
export function buildRaceIni(s: LaunchSpec): string {
  const solo = s.session === 'hotlap' || s.session === 'timeattack' || s.session === 'stage' || s.session === 'freeroam'
  const grid = solo ? [] : s.grid
  const sec: [string, Record<string, string | number>][] = []
  sec.push(['HEADER', { VERSION: 2 }])
  sec.push(['RACE', {
    TRACK: s.track.folder, CONFIG_TRACK: s.track.layout ?? '', MODEL: s.car.model, MODEL_CONFIG: '', SKIN: s.car.skin ?? '',
    CARS: grid.length + 1, AI_LEVEL: Math.round(s.aiLevel), DRIFT_MODE: 0, RACE_LAPS: raceLapsOf(s.session, s.laps) ?? 0,
    FIXED_SETUP: b(s.fixedSetup), PENALTIES: b(s.session === 'race' || s.session === 'stage' ? false : s.penalties), JUMP_START_PENALTY: s.jumpStartPenalty,
    // Ideal line is on for practice and qualifying, always off for the race (and a rally stage, which is the race).
    IDEAL_LINE: s.session === 'race' || s.session === 'stage' ? 0 : 1,
    // v1.5.2: CSP "new mode" selector (2REAL's traffic mode); only when 2REAL is driving this session
    ...(s.twoReal?.active ? { __CM_CUSTOM_MODE: s.twoReal.mode } : {})
  }])
  const caps = s.balanceCaps
  sec.push(['CAR_0', { SETUP: sanitizeIniValue(s.setup ?? ''), SKIN: s.car.skin ?? '', MODEL: '-', MODEL_CONFIG: '', ...safeBalance(s.player?.ballastKg, s.player?.restrictorPct, s.oneMake, null, Math.max(0, (s.stageRestrictorPct ?? 0) - Math.max(0, s.playerPartsReliefPct ?? 0)), caps), DRIVER_NAME: sanitizeIniValue(s.driverName), NATIONALITY: s.nationality ?? '' }])
  grid.forEach((g, i) => sec.push([`CAR_${i + 1}`, {
    MODEL: g.model, SKIN: g.skin ?? '', SETUP: '', MODEL_CONFIG: '', AI_LEVEL: Math.round(g.aiLevel), AI_AGGRESSION: safeAiAggression(g.aiAggression, { trackType: s.trackType, model: g.model }),
    DRIVER_NAME: sanitizeIniValue(g.driverName), NATIONALITY: '', ...safeBalance(g.ballastKg, g.restrictorPct, s.oneMake, null, Math.max(0, (s.stageRestrictorPct ?? 0) - Math.max(0, g.fieldReliefPct ?? 0)), caps)
  }]))
  const name = { practice: 'Practice', qualifying: 'Qualifying', race: 'Race', hotlap: 'Hotlap', timeattack: 'Time Attack', stage: 'Stage', freeroam: 'Free Roam' }[s.session]
  const session: Record<string, string | number> = { NAME: s.sessionName || name, TYPE: AC_SESSION_TYPE[s.session] }
  // Race (TYPE=3) is the only session AC finishes on a lap count, and only when LAPS > 0.
  // DURATION_MINUTES must stay 0: LAPS=0 makes the race timed and it will not end on laps,
  // even if a duration was also passed on the spec. Practice and qualifying are timed and do not get a LAPS key.
  const raceLaps = raceLapsOf(s.session, s.laps)
  if (raceLaps != null) { session.LAPS = raceLaps; session.DURATION_MINUTES = 0; session.SPAWN_SET = 'START'; session.STARTING_POSITION = Math.max(1, Math.min(grid.length + 1, s.startingPosition ?? grid.length + 1)) }
  // v1.5.3 Free Roam: a practice session from the pits with no AI and no real end (600 minutes), so the drive is as long as you like
  else if (s.session === 'freeroam') { session.DURATION_MINUTES = s.durationMin ?? 600; session.SPAWN_SET = 'PIT' }
  else if (s.session === 'hotlap') { session.DURATION_MINUTES = s.durationMin ?? 15; session.SPAWN_SET = 'HOTLAP_START' }
  else if (s.session === 'timeattack' || s.session === 'stage') { session.DURATION_MINUTES = s.durationMin ?? 15; session.SPAWN_SET = 'START' }
  else { session.DURATION_MINUTES = s.durationMin ?? (s.session === 'practice' ? DEFAULT_PRACTICE_MIN : DEFAULT_QUALIFYING_MIN); session.SPAWN_SET = 'PIT' }
  // BotMate endurance weekend: a Practice session first, so the AI teammate can learn the pit exit, then the race.
  if (s.careerSeries === 'endurance' && s.session === 'race' && raceLaps != null) {
    sec.push(['SESSION_0', { NAME: 'Practice', TYPE: AC_SESSION_TYPE.practice, DURATION_MINUTES: BOTMATE_PRACTICE_MIN, SPAWN_SET: 'PIT' }])
    sec.push(['SESSION_1', session])
  } else sec.push(['SESSION_0', session])
  sec.push(['TEMPERATURE', { AMBIENT: Math.round(s.ambientC), ROAD: Math.round(s.roadC) }])
  const c = s.conditions
  sec.push(['LIGHTING', { SUN_ANGLE: sunAngleFor(s.timeMin).toFixed(2), TIME_MULT: (s.timeMult ?? 1).toFixed(1), CLOUD_SPEED: '0.200', ...(c ? cspConditionKeys(s.timeMin, c) : {}) }])
  sec.push(['WEATHER', { NAME: s.weather }])
  if (c) sec.push(['WIND', { SPEED_KMH_MIN: c.windKmh[0], SPEED_KMH_MAX: c.windKmh[1], DIRECTION_DEG: c.windDeg }])
  // CM's "Optimum" dynamic-track preset values
  sec.push(['DYNAMIC_TRACK', { SESSION_START: 100, RANDOMNESS: 0, LAP_GAIN: 1, SESSION_TRANSFER: 100 }])
  sec.push(['GHOST_CAR', { RECORDING: 0, PLAYING: 0, SECONDS_ADVANTAGE: 0, LOAD: 0, FILE: '', ENABLED: 0 }])
  sec.push(['REPLAY', { ACTIVE: 0 }])
  sec.push(['REMOTE', { ACTIVE: 0 }])
  sec.push(['LAP_INVALIDATOR', { ENABLED: 1 }])
  sec.push(['OPTIONS', { USE_MPH: 0 }])
  sec.push(['APEX_CAREER', { TAG_KIND: s.tag.kind, TAG_ID: s.tag.id, FIXTURE: b(!!s.tag.fixture) }])
  // v1.5.11: what the career asked for (read back by tests / support): calendar date + season, time of day, Pure, live weather off
  if (c) sec.push(['APEX_CONDITIONS', { DATE: c.date, USE_SPECIFIC_DATE: 1, SEASON: c.season, HEMISPHERE: c.hemisphere, TIME_OF_DAY: c.timeOfDay, START: `${String(Math.floor(s.timeMin / 60)).padStart(2, '0')}:${String(s.timeMin % 60).padStart(2, '0')}`, EVENT: c.eventName ?? '', WEATHER_FX: 'pure', PURE_WEATHER: c.weather.kind, LIVE_WEATHER: 0, HEADLIGHTS: b(c.headlights) }])
  return sec.map(([n, kv]) => `[${n}]\n${Object.entries(kv).map(([k, v]) => `${k}=${v}`).join('\n')}`).join('\n\n') + '\n'
}

/** Minimal INI parser (for tests and for reading the user's race.ini back). */
export function parseIni(text: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {}
  let cur = ''
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/[;#].*$/, '').trim()
    if (!line) continue
    const m = /^\[(.+)\]$/.exec(line)
    if (m) { cur = m[1]; out[cur] ??= {}; continue }
    const i = line.indexOf('=')
    if (i > 0 && cur) out[cur][line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  return out
}

/** Content Manager's documented command to start a race from a race.ini file on disk. */
export const cmRaceConfigUri = (iniPath: string) => `acmanager://race/config?configFile=${encodeURIComponent(iniPath)}`

// ───────────────────────────── results

export interface RaceOutLap { lap: number; car: number; cuts: number; time: number; sectors?: number[]; tyre?: string }
export interface RaceOutSession { name?: string; event?: number; type: number; lapsCount?: number; duration?: number; laps?: RaceOutLap[]; lapstotal?: number[]; bestLaps?: { lap: number; car: number; time: number }[]; raceResult?: number[] }
export interface RaceOut { track?: string; players?: { name?: string; car?: string; skin?: string }[]; number_of_sessions?: number; sessions?: RaceOutSession[] }

export interface ParsedResult {
  ok: boolean
  reason?: string
  track: string
  playerCar: string
  /** the last session in the file (single-session launches only have one) */
  session: { type: number; name: string }
  /** v1.4.4: race length in laps from race_out.json (0 = timed / not a race) */
  lapsCount?: number
  playerLaps: { n: number; timeSec: number; cuts: number; valid: boolean; /** v1.5.4 AC sector splits (s) */ sectors?: number[] }[]
  bestSec: number | null
  /** finishing position of the player (car 0) in a race session with AI, else null */
  position: number | null
  field: number
  order: { name: string; car: string; position: number }[]
  /** every car in the file with its best valid lap (AC records AI laps too) and race position */
  drivers: { index: number; name: string; car: string; bestSec: number | null; position: number | null; /** v1.5.4 laps AC recorded for the car and their total time (s) */ lapsDone?: number; totalSec?: number | null; /** present in race_out raceResult (not appended, not a negative slot) */ classified?: boolean; /** time was filled from pace targets because race_out had no laps */ estimated?: boolean }[]
  /** v1.5.4 every timed lap AC recorded in the session, player and AI (standings "all times") */
  allLaps?: { car: number; name: string; lap: number; timeSec: number; cuts: number; valid: boolean; sectors?: number[] }[]
}

/** Parse race_out.json and check it belongs to the launched event (same car and track). */
export function parseRaceOut(raw: unknown, expect: { car: string; track: string; session?: string }): ParsedResult {
  const r = (raw ?? {}) as RaceOut
  const players = Array.isArray(r.players) ? r.players : []
  const sessions = Array.isArray(r.sessions) ? r.sessions : []
  const track = String(r.track ?? '')
  const playerCar = String(players[0]?.car ?? '')
  // BotMate endurance weekends put a Practice session before the Race: a race launch always reads the RACE
  // session (TYPE=3), never the Practice session, even if the player quit before the race.
  const races = sessions.filter((x) => x && x.type === 3)
  const wantRace = expect.session === 'race'
  const s = wantRace ? races[races.length - 1] : sessions[sessions.length - 1]
  const base: ParsedResult = { ok: false, track, playerCar, session: { type: s?.type ?? -1, name: s?.name ?? '' }, lapsCount: Number((s as { lapsCount?: number } | undefined)?.lapsCount ?? 0) || 0, playerLaps: [], bestSec: null, position: null, field: players.length, order: [], drivers: [] }
  if (!s) return { ...base, reason: wantRace ? 'race_out.json has no race session (only the practice session was driven).' : 'race_out.json has no sessions.' }
  // AC writes the track folder; with a layout CM/AC may append it — accept either form
  const t = track.toLowerCase(), want = expect.track.toLowerCase()
  if (!(t === want || t.startsWith(want + '-') || t.startsWith(want + '/'))) return { ...base, reason: `Result is for track “${track}”, not ${expect.track}.` }
  if (playerCar.toLowerCase() !== expect.car.toLowerCase()) return { ...base, reason: `Result is for car “${playerCar}”, not ${expect.car}.` }
  const laps = (s.laps ?? []).filter((l) => l.car === 0).sort((a, b) => a.lap - b.lap)
  const secs = (l: RaceOutLap) => (Array.isArray(l.sectors) && l.sectors.length && l.sectors.every((x) => Number.isFinite(x) && x > 0) ? l.sectors.map((x) => x / 1000) : undefined)
  const playerLaps = laps.map((l) => ({ n: l.lap + 1, timeSec: l.time / 1000, cuts: l.cuts ?? 0, valid: (l.cuts ?? 0) === 0 && l.time > 0, ...(secs(l) ? { sectors: secs(l) } : {}) }))
  const valid = playerLaps.filter((l) => l.valid)
  const bestSec = valid.length ? Math.min(...valid.map((l) => l.timeSec)) : null
  let position: number | null = null
  const order: ParsedResult['order'] = []
  const listed = new Set<number>()
  if (s.type === 3 && Array.isArray(s.raceResult)) {
    for (const car of s.raceResult) if (Number.isInteger(car) && car >= 0 && car < players.length) listed.add(car)
  }
  let finish = s.type === 3 && Array.isArray(s.raceResult) ? finishOrder(s.raceResult, players.length) : []
  // A result file written before every car has finished lists only the cars AC has classified.
  // Cars it skipped are placed by laps completed, then total time, so a lapped car is not
  // dropped behind a car that completed fewer laps just because of its grid index.
  if (finish.length > 1 && Array.isArray(s.raceResult)) {
    const listed = new Set(s.raceResult.filter((car) => Number.isInteger(car) && car >= 0 && car < players.length))
    const missing = finish.filter((car) => !listed.has(car))
    if (missing.length && missing.length < finish.length) {
      const lapsOf = (car: number) => (s.laps ?? []).filter((l) => l.car === car && l.time > 0).length
      const totalOf = (car: number) => {
        const stamped = Array.isArray(s.lapstotal) ? Number(s.lapstotal[car]) : 0
        if (stamped > 0) return stamped
        return (s.laps ?? []).filter((l) => l.car === car && l.time > 0).reduce((a, l) => a + l.time, 0)
      }
      missing.sort((a, b) => lapsOf(b) - lapsOf(a) || totalOf(a) - totalOf(b) || a - b)
      finish = [...finish.filter((car) => listed.has(car)), ...missing]
    }
  }
  if (finish.length > 1) {
    finish.forEach((car, i) => order.push({ name: players[car]?.name ?? `Car ${car}`, car: players[car]?.car ?? '', position: i + 1 }))
    const i = finish.indexOf(0)
    position = i >= 0 ? i + 1 : null
  }
  const drivers = players.map((p, index) => {
    const v = (s.laps ?? []).filter((l) => l.car === index && (l.cuts ?? 0) === 0 && l.time > 0).map((l) => l.time / 1000)
    const ri = finish.indexOf(index)
    const mine = (s.laps ?? []).filter((l) => l.car === index && l.time > 0)
    const tot = Array.isArray(s.lapstotal) && Number(s.lapstotal[index]) > 0 ? Number(s.lapstotal[index]) / 1000 : mine.length ? mine.reduce((a, l) => a + l.time, 0) / 1000 : null
    return { index, name: String(p?.name ?? `Car ${index}`), car: String(p?.car ?? ''), bestSec: v.length ? Math.min(...v) : null, position: ri >= 0 ? ri + 1 : null, lapsDone: mine.length, totalSec: tot, classified: listed.has(index) }
  })
  const allLaps = (s.laps ?? []).filter((l) => l.time > 0 && l.car >= 0).map((l) => ({ car: l.car, name: String(players[l.car]?.name ?? `Car ${l.car}`), lap: l.lap + 1, timeSec: l.time / 1000, cuts: l.cuts ?? 0, valid: (l.cuts ?? 0) === 0, ...(secs(l) ? { sectors: secs(l) } : {}) }))
  return { ...base, ok: true, playerLaps, bestSec, position, order, drivers, allLaps }
}

/** Drop negative or unknown car indexes, then append any car the list skipped. */
export function finishOrder(raceResult: number[], playerCount: number): number[] {
  const seen = new Set<number>()
  const listed: number[] = []
  for (const car of raceResult) {
    if (!Number.isInteger(car) || car < 0 || car >= playerCount || seen.has(car)) continue
    seen.add(car)
    listed.push(car)
  }
  for (let i = 0; i < playerCount; i++) if (!seen.has(i)) listed.push(i)
  return listed
}

export interface IniLap { n: number; timeSec: number; cuts: number; valid: boolean }

function lapSeconds(raw: number): number | null {
  if (!Number.isFinite(raw) || raw <= 0) return null
  // AC writes lap times in milliseconds (123916 = 123.916 s). A plain second value is left as-is.
  return raw >= 1000 ? raw / 1000 : raw
}

/** Read Documents\\Assetto Corsa\\out\\laps.ini. AC sometimes writes this and leaves race_out.json laps empty. */
export function parseLapsIni(text: string): IniLap[] {
  const sections: Record<string, Record<string, string>> = {}
  let cur = ''
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith(';') || line.startsWith('#')) continue
    const sec = /^\[(.+)\]$/.exec(line)
    if (sec) { cur = sec[1].trim().toUpperCase(); sections[cur] ??= {}; continue }
    const eq = line.indexOf('=')
    if (eq > 0 && cur) sections[cur][line.slice(0, eq).trim().toUpperCase()] = line.slice(eq + 1).trim()
  }
  const fromKeys = (bag: Record<string, string> | undefined): IniLap[] => {
    if (!bag) return []
    const out: IniLap[] = []
    for (const [k, v] of Object.entries(bag)) {
      const m = /^LAP_(\d+)$/.exec(k)
      if (!m) continue
      const timeSec = lapSeconds(Number(v))
      if (timeSec == null) continue
      out.push({ n: Number(m[1]) + 1, timeSec, cuts: 0, valid: true })
    }
    return out.sort((a, b) => a.n - b.n)
  }
  const fromSections: IniLap[] = []
  for (const [name, bag] of Object.entries(sections)) {
    const m = /^LAP_(\d+)$/.exec(name)
    if (!m) continue
    const timeSec = lapSeconds(Number(bag.TIME ?? bag.LAPTIME ?? ''))
    if (timeSec == null) continue
    const cuts = Number(bag.CUTS ?? 0) || 0
    fromSections.push({ n: Number(m[1]) + 1, timeSec, cuts, valid: cuts === 0 && timeSec > 0 })
  }
  if (fromSections.length) return fromSections.sort((a, b) => a.n - b.n)
  for (const key of ['PLAYER_0', 'CAR_0', 'HEADER']) {
    const laps = fromKeys(sections[key])
    if (laps.length) return laps
  }
  for (const bag of Object.values(sections)) {
    const laps = fromKeys(bag)
    if (laps.length) return laps
  }
  return []
}

/** When race_out.json lists no player laps, use laps.ini. Position from raceResult is kept. */
export function applyLapsIni(parsed: ParsedResult, iniLaps: IniLap[]): ParsedResult {
  if (!parsed.ok || parsed.playerLaps.length > 0 || iniLaps.length === 0) return parsed
  const playerLaps = iniLaps.map((l) => ({ n: l.n, timeSec: l.timeSec, cuts: l.cuts, valid: l.valid }))
  const valid = playerLaps.filter((l) => l.valid)
  const bestSec = valid.length ? Math.min(...valid.map((l) => l.timeSec)) : parsed.bestSec
  const total = playerLaps.reduce((a, l) => a + l.timeSec, 0)
  const drivers = parsed.drivers.map((d, i) => i === 0 ? { ...d, lapsDone: playerLaps.length, bestSec: bestSec ?? d.bestSec, totalSec: total } : d)
  const playerName = parsed.drivers[0]?.name ?? 'You'
  const mine = playerLaps.map((l) => ({ car: 0, name: playerName, lap: l.n, timeSec: l.timeSec, cuts: l.cuts, valid: l.valid }))
  const allLaps = [...(parsed.allLaps ?? []).filter((l) => l.car !== 0), ...mine]
  return { ...parsed, playerLaps, bestSec, drivers, allLaps }
}

/**
 * Official laps from race_out (or laps.ini already merged into it) win.
 * An empty result file must not wipe laps Apex recorded live.
 */
export function lapsToKeep<T>(fromResult: T[], live: T[]): T[] {
  return fromResult.length > 0 ? fromResult : live
}

/** Convert parsed AC laps into career laps (AC's own timing = official; a lap with cuts is invalid). */
export function careerLapsFrom(p: ParsedResult, sessionId: string, fixture = false): CareerLap[] {
  return p.playerLaps.map((l) => ({ n: l.n, time: l.timeSec, valid: l.valid, timing: 'official' as const, sessionId, car: p.playerCar, sim: 'ac' as const, ...(l.sectors ? { sectors: l.sectors } : {}), ...(l.cuts ? { cuts: l.cuts } : {}), ...(fixture ? { fixture: true } : {}) }))
}

/** Rank by best valid lap (qualifying / hotlap / stage time-off). Cars without a valid lap go last. */
export function rankByBest(p: ParsedResult): { index: number; name: string; bestSec: number | null; position: number }[] {
  return [...p.drivers].sort((a, b) => (a.bestSec ?? Infinity) - (b.bestSec ?? Infinity)).map((d, i) => ({ index: d.index, name: d.name, bestSec: d.bestSec, position: i + 1 }))
}
