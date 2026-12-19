// v1.5.11 · night & dusk-to-night races, Pure seasonal weather (no live weather) and the career calendar with time simulation.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  CareerError, STOCK_TRACKS, advanceCalendarTo, arrivedItems, buildFeed, buildInbox, buyCar, buyGarage, buildRaceIni, calendarAfterRound, calendarDate, calendarEntries, careerCarById, challengeTimeOfDay,
  conditionsFor, cspConditionKeys, dayOf, daysBetween, emptyCareer, isLiveController, monthGrid, newSeason, nightPlanFor, parseIni, pureWeatherFxIni, pureWeatherFor, readIniKey, roundConditions,
  runningSeason, seasonFor, seasonSchedule, seasonalTrackAdjustmentsIni, setIniKeys, simulateCalendar, specForRound, startCareer, startTimeFor, sunAngleFor, sunTimes, syncCalendar, unclampedSunAngleFor,
  unreadCount, upcomingAgenda, settleRound, type CareerState, type Round, type Season
} from '../src/shared/career'
import { preparePureWeather, pureStatus } from '../src/main/ac/pureWeather'

const WEATHERS = ['3_clear', '4_mid_clear', '5_light_clouds', '6_mid_clouds', '7_heavy_clouds', '8_light_fog', '1_heavy_fog', '2_light_drizzle', 'light_rain']
const installed = [{ id: 'abarth500', skins: ['red_white', 'black'] }, { id: 'ks_alfa_mito_qv', skins: ['rosso'] }]
const abarth = () => careerCarById('hh-abarth500')!

function career(startDate = '2027-01-05T10:00:00Z', series: 'hothatch' | 'endurance' = 'hothatch'): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
  st = buyCar(st, abarth())
  const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
  st = newSeason(st, { series, car: abarth(), carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate })
  return st
}
const synced = (st = career(), today = '2027-01-04') => syncCalendar(st, today)
const roundsOf = (st: CareerState) => st.seasons[0].rounds
const nightRound = (st: CareerState) => roundsOf(st).find((r) => nightPlanFor(st.seasons[0], r).timeOfDay === 'night')!
const duskRound = (st: CareerState) => roundsOf(st).find((r) => nightPlanFor(st.seasons[0], r).timeOfDay === 'dusk')!
const dayRound = (st: CareerState) => roundsOf(st).find((r) => nightPlanFor(st.seasons[0], r).timeOfDay === 'day')!
const settle = (st: CareerState, r: Round): CareerState => ({ ...st, seasons: st.seasons.map((s) => (s.id === st.seasons[0].id ? { ...s, rounds: s.rounds.map((x) => (x.id === r.id ? { ...x, status: 'done' as const } : x)) } : s)) })
const spec = (st: CareerState, r: Round, kind: 'practice' | 'qualifying' | 'race' = 'race') =>
  specForRound(st, st.seasons[0], r, kind, { driverName: 'Liam', installed, weathers: WEATHERS, pool: ['abarth500', 'ks_alfa_mito_qv'], model: 'abarth500', skin: 'red_white' }).spec

describe('night & dusk-to-night race generation', () => {
  it('every circuit season has night and dusk-to-night rounds, never the opener, deterministic per season', () => {
    const st = career()
    const s = st.seasons[0]
    const plans = s.rounds.map((r) => nightPlanFor(s, r))
    expect(plans[0].timeOfDay).toBe('day')
    expect(plans.filter((p) => p.timeOfDay === 'night').length).toBeGreaterThanOrEqual(1)
    expect(plans.filter((p) => p.timeOfDay === 'dusk').length).toBeGreaterThanOrEqual(1)
    expect(plans.map((p) => p.timeOfDay)).toEqual(s.rounds.map((r) => nightPlanFor(s, r).timeOfDay))
    for (const [i, p] of plans.entries()) {
      if (p.timeOfDay === 'day') { expect(p.eventName).toBeNull(); continue }
      expect(p.eventName, 'round ' + (i + 1)).toBeTruthy()
      expect(p.floodlit).toBe(p.timeOfDay === 'night')
    }
  })
  it('endurance gets extra dusk/night rounds; rally keeps daylight stages except a twilight super-special last', () => {
    const mkR = (i: number, type: string): Round => ({ id: 'e' + i, index: i, track: { type, country: 'GB', name: 'Track ' + i } }) as never
    const e = { id: 'endu', series: 'endurance', rounds: Array.from({ length: 6 }, (_, i) => mkR(i + 1, 'circuit')) } as never as Season
    expect(e.rounds.filter((r) => nightPlanFor(e, r).timeOfDay !== 'day').length).toBeGreaterThanOrEqual(2)
    expect(nightPlanFor(e, e.rounds[0]).timeOfDay).toBe('day')
    const st4 = { id: 'city', series: 'hothatch', rounds: [mkR(1, 'street')] } as never as Season
    expect(nightPlanFor(st4, st4.rounds[0]).timeOfDay).toBe('night')
    const rally = { id: 'rl', series: 'rally', rounds: [1, 2, 3, 4].map((i) => ({ length: 4, id: 'r' + i })) as never }
    const mk = (i: number): Round => ({ id: 'r' + i, index: i, track: { type: 'rally', country: 'IT', name: 'Stage ' + i } }) as never
    const kinds = [1, 2, 3, 4].map((i) => nightPlanFor(rally as never, mk(i)).timeOfDay)
    expect(kinds).toEqual(['day', 'day', 'day', 'dusk'])
  })
  it('a night start is after nightfall (really dark); a dusk-to-night start is before sunset and runs at 2× time', () => {
    const st = synced()
    for (const r of roundsOf(st)) {
      const plan = nightPlanFor(st.seasons[0], r)
      const sun = sunTimes(dayOf(r.date), r.track.country)
      const race = roundConditions(st.seasons[0], r, 'race', WEATHERS)
      if (plan.timeOfDay === 'night') {
        expect(race.startMin, r.track.name).toBeGreaterThanOrEqual(Math.min(sun.nightfall ?? 0, 23 * 60 + 30))
        expect(race.startMin).toBeLessThanOrEqual(23 * 60 + 30)
        expect(race.timeMult).toBe(1)
        expect(race.floodlit).toBe(true)
        expect(race.headlights).toBe(true)
      } else if (plan.timeOfDay === 'dusk') {
        expect(race.startMin).toBeLessThan(sun.sunset!)
        expect(race.startMin).toBeGreaterThanOrEqual(sun.sunset! - 40)
        expect(race.timeMult).toBe(2)
        expect(race.headlights).toBe(true)
        expect(roundConditions(st.seasons[0], r, 'practice', WEATHERS).timeMult).toBe(1)
      } else {
        expect(race.startMin).toBe(14 * 60); expect(race.headlights).toBe(false); expect(race.timeMult).toBe(1)
      }
    }
  })
  it('practice and qualifying run before the race on a night card', () => {
    const st = synced(); const r = nightRound(st)
    const p = roundConditions(st.seasons[0], r, 'practice', WEATHERS).startMin, q = roundConditions(st.seasons[0], r, 'qualifying', WEATHERS).startMin, rc = roundConditions(st.seasons[0], r, 'race', WEATHERS).startMin
    expect(rc - q).toBe(60); expect(rc - p).toBe(120)
  })
  it('midsummer far north: night start is capped at 23:30 with a note', () => {
    const t = startTimeFor('night', '2027-06-21', 'NO', 'race', 'x')
    expect(t.startMin).toBeLessThanOrEqual(23 * 60 + 30)
    expect(t.note).toBeTruthy()
    expect(startTimeFor('day', '2027-06-21', 'GB', 'race', 'x').startMin).toBe(14 * 60)
  })
  it('night race.ini: specific calendar date, season, sun angle past 18:00, live weather off, Pure, headlights', () => {
    const st = synced(); const r = nightRound(st)
    const s = spec(st, r)
    expect(s.timeMin).toBeGreaterThan(18 * 60)
    const ini = parseIni(buildRaceIni(s))
    const c = roundConditions(st.seasons[0], r, 'race', WEATHERS)
    expect(ini.LIGHTING.SUN_ANGLE).toBe(sunAngleFor(s.timeMin).toFixed(2))
    expect(ini.LIGHTING.SUN_ANGLE).toBe('80.00') // vanilla AC clamps at ±80°
    expect(Number(ini.LIGHTING.__CM_UNCLAMPED_SUN_ANGLE)).toBeGreaterThan(80) // …CSP gets the real angle past 18:00
    expect(ini.LIGHTING.__CM_UNCLAMPED_SUN_ANGLE).toBe(unclampedSunAngleFor(s.timeMin).toFixed(2))
    expect(ini.LIGHTING.__CM_DATE).toBe(String(Math.round(Date.parse(dayOf(r.date) + 'T12:00:00Z') / 1000)))
    expect(ini.LIGHTING.__CM_WEATHER_CONTROLLER).toBe('base')
    expect(ini.LIGHTING.__CM_WEATHER_TYPE).toBe(String(c.weather.cspType))
    expect(ini.LIGHTING.TIME_MULT).toBe('1.0')
    expect(ini.WEATHER.NAME).toBe(c.weather.preset)
    expect(ini.APEX_CONDITIONS).toMatchObject({ DATE: dayOf(r.date), USE_SPECIFIC_DATE: '1', SEASON: seasonFor(dayOf(r.date)), HEMISPHERE: 'north', TIME_OF_DAY: 'night', WEATHER_FX: 'pure', PURE_WEATHER: c.weather.kind, LIVE_WEATHER: '0', HEADLIGHTS: '1' })
    expect(ini.APEX_CONDITIONS.EVENT).toBe(c.eventName)
    expect(ini.APEX_CONDITIONS.START).toMatch(/^(19|2[0-3]):[0-5]\d$/)
    expect(Number(ini.TEMPERATURE.AMBIENT)).toBe(c.ambientC)
    expect(ini.WIND.SPEED_KMH_MIN).toBe(String(c.windKmh[0]))
    expect(ini.__TRACK_GEOTAG_LAT).toBeUndefined()
    expect(ini.LIGHTING.__TRACK_GEOTAG_LAT).toBe(c.geo.lat.toFixed(4))
  })
  it('dusk-to-night race.ini: starts before sunset, TIME_MULT 2.0, calendar season and date', () => {
    const st = synced(); const r = duskRound(st)
    const ini = parseIni(buildRaceIni(spec(st, r)))
    expect(ini.LIGHTING.TIME_MULT).toBe('2.0')
    expect(ini.APEX_CONDITIONS).toMatchObject({ TIME_OF_DAY: 'dusk', USE_SPECIFIC_DATE: '1', LIVE_WEATHER: '0', WEATHER_FX: 'pure', DATE: dayOf(r.date), SEASON: seasonFor(dayOf(r.date)), HEADLIGHTS: '1' })
    const [h, m] = ini.APEX_CONDITIONS.START.split(':').map(Number)
    expect(h * 60 + m).toBeLessThan(sunTimes(dayOf(r.date), r.track.country).sunset!)
    expect(parseIni(buildRaceIni(spec(st, r, 'qualifying'))).LIGHTING.TIME_MULT).toBe('1.0')
  })
  it('day race keeps the old look at 14:00 but still carries the calendar date, season and live weather off', () => {
    const st = synced(); const r = dayRound(st)
    const ini = parseIni(buildRaceIni(spec(st, r)))
    expect(ini.LIGHTING.SUN_ANGLE).toBe('16.00')
    expect(ini.LIGHTING.TIME_MULT).toBe('1.0')
    expect(ini.APEX_CONDITIONS).toMatchObject({ TIME_OF_DAY: 'day', START: '14:00', LIVE_WEATHER: '0', USE_SPECIFIC_DATE: '1', HEADLIGHTS: '0' })
  })
  it('a raw spec without conditions writes none of the new keys (older callers unchanged)', () => {
    const ini = parseIni(buildRaceIni({ ...spec(synced(), dayRound(synced())), conditions: undefined }))
    expect(ini.APEX_CONDITIONS).toBeUndefined(); expect(ini.LIGHTING.__CM_DATE).toBeUndefined(); expect(ini.WIND).toBeUndefined()
  })
  it('unclamped sun angle is the vanilla value inside 08:00–18:00 and keeps going after', () => {
    expect(unclampedSunAngleFor(13 * 60)).toBe(0); expect(unclampedSunAngleFor(14 * 60)).toBeCloseTo(sunAngleFor(14 * 60))
    expect(unclampedSunAngleFor(21 * 60 + 30)).toBeCloseTo(136, 5)
  })
  it('CSP geotag keys are skipped for an unknown country (falls back to UK sun)', () => {
    const c = conditionsFor({ date: '2027-01-20', country: 'ZZ', timeOfDay: 'night', session: 'race', seed: 'k', weathers: WEATHERS })
    expect(c.geo.known).toBe(false)
    expect(cspConditionKeys(c.startMin, c).__TRACK_GEOTAG_LAT).toBeUndefined()
    expect(cspConditionKeys(c.startMin, c).__CM_WEATHER_CONTROLLER).toBe('base')
  })
  it('challenges are special events on the calendar: some run at night', () => {
    const ids = Array.from({ length: 80 }, (_, i) => 'ch-' + i)
    const kinds = ids.map(challengeTimeOfDay)
    expect(kinds.filter((k) => k === 'night').length).toBeGreaterThan(5); expect(kinds.filter((k) => k === 'day').length).toBeGreaterThan(40)
  })
})

describe('seasons from the calendar date (not live weather)', () => {
  it('meteorological seasons, mirrored in the southern hemisphere', () => {
    expect(['2027-01-15', '2027-04-15', '2027-07-15', '2027-10-15'].map((d) => seasonFor(d))).toEqual(['winter', 'spring', 'summer', 'autumn'])
    expect(['2027-01-15', '2027-04-15', '2027-07-15', '2027-10-15'].map((d) => seasonFor(d, 'south'))).toEqual(['summer', 'autumn', 'winter', 'spring'])
    expect(conditionsFor({ date: '2027-01-15', country: 'AU', timeOfDay: 'day', session: 'race', seed: 'a', weathers: WEATHERS }).season).toBe('summer')
  })
  it('sunset is earlier in winter than in summer and daylight saving shifts local time', () => {
    const w = sunTimes('2027-01-15', 'GB'), s = sunTimes('2027-06-21', 'GB')
    expect(w.sunset!).toBeLessThan(17 * 60); expect(s.sunset!).toBeGreaterThan(20 * 60 + 30)
    expect(w.dst).toBe(false); expect(s.dst).toBe(true); expect(s.utcOffsetH).toBe(1)
    expect(sunTimes('2027-01-15', 'IT').utcOffsetH).toBe(1)
  })
  it('the weather is deterministic for a seed, follows the season and only uses installed presets', () => {
    const a = pureWeatherFor('summer', 'seed-1', WEATHERS), b = pureWeatherFor('summer', 'seed-1', WEATHERS)
    expect(a).toEqual(b)
    expect(WEATHERS).toContain(a.preset)
    const wet = (season: 'summer' | 'autumn') => Array.from({ length: 400 }, (_, i) => pureWeatherFor(season, 'x' + i, WEATHERS).requested).filter((k) => ['drizzle', 'light_rain', 'rain', 'fog', 'mist'].includes(k)).length
    expect(wet('autumn')).toBeGreaterThan(wet('summer'))
    const noWet = pureWeatherFor('autumn', 'q', ['3_clear'], { dryOnly: true })
    expect(noWet.preset).toBe('3_clear')
    const none = Array.from({ length: 50 }, (_, i) => pureWeatherFor('autumn', 'w' + i, []))
    expect(none.every((x) => x.preset === null)).toBe(true)
    expect(none.every((x) => !['drizzle', 'light_rain', 'rain'].includes(x.kind))).toBe(true)
  })
  it('night is colder than day and the climate stays inside sane limits', () => {
    const day = conditionsFor({ date: '2027-04-15', country: 'GB', timeOfDay: 'day', session: 'race', seed: 'same', weathers: WEATHERS }), night = conditionsFor({ date: '2027-04-15', country: 'GB', timeOfDay: 'night', session: 'race', seed: 'same', weathers: WEATHERS })
    expect(night.ambientC).toBeLessThan(day.ambientC)
    for (const c of [day, night]) { expect(c.roadC).toBeGreaterThanOrEqual(c.ambientC); expect(c.humidity).toBeLessThanOrEqual(98); expect(c.liveWeather).toBe(false); expect(c.pure).toBe(true); expect(c.controller).toBe('base') }
  })
  it('every round of a season launches with live weather off and the round’s own calendar date', () => {
    const st = synced()
    for (const r of roundsOf(st)) {
      const ini = parseIni(buildRaceIni(spec(st, r)))
      expect(ini.APEX_CONDITIONS.LIVE_WEATHER).toBe('0'); expect(ini.APEX_CONDITIONS.DATE).toBe(dayOf(r.date)); expect(ini.LIGHTING.__CM_WEATHER_CONTROLLER).toBe('base')
    }
  })
})

describe('Pure weather INI rewriting', () => {
  it('isLiveController spots live / real-world weather controllers only', () => {
    for (const c of ['live', 'LIVE_WEATHER', 'real', 'openweathermap', 'owm', 'meteo']) expect(isLiveController(c), c).toBe(true)
    for (const c of ['base', 'ac', 'pure', '', null, undefined]) expect(isLiveController(c as string)).toBe(false)
  })
  it('setIniKeys / readIniKey edit one key, keep comments, other sections and add missing keys / sections', () => {
    const src = '; header\r\n[A]\r\nX=1 ; one\r\nY=2\r\n\r\n[B]\r\nZ=3\r\n'
    const out = setIniKeys(src, 'a', { X: '9', NEW: '7' })
    expect(readIniKey(out, 'A', 'X')).toBe('9'); expect(readIniKey(out, 'A', 'NEW')).toBe('7'); expect(readIniKey(out, 'A', 'Y')).toBe('2'); expect(readIniKey(out, 'B', 'Z')).toBe('3')
    expect(out).toContain('; header')
    expect(readIniKey(setIniKeys(src, 'C', { K: 'v' }), 'C', 'K')).toBe('v')
    expect(readIniKey(setIniKeys('', 'C', { K: 'v' }), 'C', 'K')).toBe('v')
  })
  it('pureWeatherFxIni: selects Pure, turns WeatherFX on, replaces a live controller, headlights with the AI', () => {
    const before = '[BASIC]\nENABLED=0\nIMPLEMENTATION=sol\nCONTROLLER=openweathermap\nTIME_SCALE=1\n\n[MISCELLANEOUS]\nSWITCH_HEADLIGHTS_WITH_AI=0\n'
    const { text, changed } = pureWeatherFxIni(before)
    expect(readIniKey(text, 'BASIC', 'ENABLED')).toBe('1'); expect(readIniKey(text, 'BASIC', 'IMPLEMENTATION')).toBe('pure'); expect(readIniKey(text, 'BASIC', 'CONTROLLER')).toBe('base')
    expect(readIniKey(text, 'MISCELLANEOUS', 'SWITCH_HEADLIGHTS_WITH_AI')).toBe('1'); expect(readIniKey(text, 'BASIC', 'TIME_SCALE')).toBe('1')
    expect(changed).toHaveLength(4)
    expect(isLiveController(readIniKey(text, 'BASIC', 'CONTROLLER'))).toBe(false)
  })
  it('pureWeatherFxIni leaves a non-live controller alone, builds a file from nothing and is idempotent', () => {
    const custom = '[BASIC]\nENABLED=1\nIMPLEMENTATION=pure\nCONTROLLER=my_custom\n[MISCELLANEOUS]\nSWITCH_HEADLIGHTS_WITH_AI=1\n'
    const r = pureWeatherFxIni(custom)
    expect(r.changed).toEqual([]); expect(r.text).toBe(custom); expect(readIniKey(r.text, 'BASIC', 'CONTROLLER')).toBe('my_custom')
    const fresh = pureWeatherFxIni('')
    expect(readIniKey(fresh.text, 'BASIC', 'IMPLEMENTATION')).toBe('pure')
    expect(pureWeatherFxIni(fresh.text).changed).toEqual([])
  })
  it('seasonalTrackAdjustmentsIni switches CSP seasonal adjustments on, once', () => {
    const r = seasonalTrackAdjustmentsIni('[SEASONS]\nALLOW_ADJUSTMENTS=0\nOTHER=1\n')
    expect(readIniKey(r.text, 'SEASONS', 'ALLOW_ADJUSTMENTS')).toBe('1'); expect(readIniKey(r.text, 'SEASONS', 'OTHER')).toBe('1'); expect(r.changed).toEqual(['[SEASONS] ALLOW_ADJUSTMENTS=1'])
    const same = seasonalTrackAdjustmentsIni(r.text); expect(same.changed).toEqual([]); expect(same.text).toBe(r.text)
    expect(readIniKey(seasonalTrackAdjustmentsIni('').text, 'SEASONS', 'ALLOW_ADJUSTMENTS')).toBe('1')
  })
})

describe('preparePureWeather (temp Documents + AC dirs)', () => {
  const dirs: string[] = []
  afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }) })
  function setup(o: { pure?: boolean; wfx?: string; ta?: string } = {}) {
    const base = mkdtempSync(join(tmpdir(), 'apex-pure-')); dirs.push(base)
    const ac = join(base, 'ac'), docs = join(base, 'docs'), ext = join(docs, 'cfg', 'extension')
    mkdirSync(ac, { recursive: true }); mkdirSync(ext, { recursive: true })
    if (o.pure !== false) mkdirSync(join(ac, 'extension', 'weather', 'pure'), { recursive: true })
    if (o.wfx != null) writeFileSync(join(ext, 'weather_fx.ini'), o.wfx)
    if (o.ta != null) writeFileSync(join(ext, 'track_adjustments.ini'), o.ta)
    return { ac, docs, wfx: join(ext, 'weather_fx.ini'), ta: join(ext, 'track_adjustments.ini') }
  }
  const ORIG = '[BASIC]\nENABLED=1\nIMPLEMENTATION=sol\nCONTROLLER=live\n[MISCELLANEOUS]\nSWITCH_HEADLIGHTS_WITH_AI=0\n'
  it('reports status without touching anything', async () => {
    const p = setup({ wfx: ORIG })
    const s = await pureStatus(p.ac, p.docs)
    expect(s).toMatchObject({ installed: true, implementation: 'sol', controller: 'live', live: true, headlightsWithAi: false, seasons: false })
    expect(readFileSync(p.wfx, 'utf8')).toBe(ORIG); expect(existsSync(p.wfx + '.apex-backup')).toBe(false)
    expect((await pureStatus(null, p.docs)).installed).toBe(false)
  })
  it('does nothing when Pure is not installed', async () => {
    const p = setup({ pure: false, wfx: ORIG })
    const r = await preparePureWeather(p.ac, p.docs)
    expect(r.applied).toBe(false); expect(r.changed).toEqual([]); expect(r.status.note).toMatch(/Pure not found/)
    expect(readFileSync(p.wfx, 'utf8')).toBe(ORIG); expect(existsSync(p.wfx + '.apex-backup')).toBe(false)
    expect((await preparePureWeather(null, p.docs)).applied).toBe(false)
  })
  it('rewrites to Pure with live weather off, backing up the original exactly once', async () => {
    const p = setup({ wfx: ORIG, ta: '[SEASONS]\nALLOW_ADJUSTMENTS=0\n' })
    const r = await preparePureWeather(p.ac, p.docs)
    expect(r.applied).toBe(true); expect(r.changed.length).toBeGreaterThanOrEqual(4)
    const w = readFileSync(p.wfx, 'utf8')
    expect(readIniKey(w, 'BASIC', 'IMPLEMENTATION')).toBe('pure'); expect(readIniKey(w, 'BASIC', 'CONTROLLER')).toBe('base'); expect(readIniKey(w, 'MISCELLANEOUS', 'SWITCH_HEADLIGHTS_WITH_AI')).toBe('1')
    expect(readIniKey(readFileSync(p.ta, 'utf8'), 'SEASONS', 'ALLOW_ADJUSTMENTS')).toBe('1')
    expect(readFileSync(p.wfx + '.apex-backup', 'utf8')).toBe(ORIG); expect(readFileSync(p.ta + '.apex-backup', 'utf8')).toBe('[SEASONS]\nALLOW_ADJUSTMENTS=0\n')
    expect(r.status).toMatchObject({ installed: true, implementation: 'pure', live: false, headlightsWithAi: true, seasons: true })
    // the user changes the file afterwards (live weather back on): a second prepare fixes it but must NOT overwrite the first backup
    writeFileSync(p.wfx, w.replace('CONTROLLER=base', 'CONTROLLER=live'))
    const r2 = await preparePureWeather(p.ac, p.docs)
    expect(r2.changed).toEqual(['[BASIC] CONTROLLER=base'])
    expect(readFileSync(p.wfx + '.apex-backup', 'utf8')).toBe(ORIG)
    // a third run changes nothing
    const w3 = readFileSync(p.wfx, 'utf8')
    expect((await preparePureWeather(p.ac, p.docs)).changed).toEqual([]); expect(readFileSync(p.wfx, 'utf8')).toBe(w3)
    expect(existsSync(p.wfx + '.apex.tmp')).toBe(false)
  })
  it('creates the config files when missing (no backup to make)', async () => {
    const p = setup()
    const r = await preparePureWeather(p.ac, p.docs)
    expect(r.applied).toBe(true)
    expect(readIniKey(readFileSync(p.wfx, 'utf8'), 'BASIC', 'IMPLEMENTATION')).toBe('pure'); expect(existsSync(p.wfx + '.apex-backup')).toBe(false)
    expect(readIniKey(readFileSync(p.ta, 'utf8'), 'SEASONS', 'ALLOW_ADJUSTMENTS')).toBe('1')
  })
})

describe('calendar generation & old-save migration', () => {
  it('an old save (no calendar) gets one on load: date on the next open round, schedule published, same object when nothing changes', () => {
    const old = career()
    expect(old.calendar).toBeUndefined()
    const st = syncCalendar(old, '2026-12-01')
    expect(st.calendar).toBeDefined(); expect(st.calendar!.version).toBe(1)
    expect(calendarDate(st)).toBe('2026-12-01') // today is before the first round
    expect(st.calendar!.seeded).toContain(st.seasons[0].id)
    expect(st.calendar!.scheduled.length).toBeGreaterThan(10)
    expect(st.calendar!.scheduled.every((x) => x.date > '2026-12-01')).toBe(true)
    expect(st.calendar!.scheduled.map((x) => x.date)).toEqual([...st.calendar!.scheduled.map((x) => x.date)].sort())
    expect(new Set(st.calendar!.scheduled.map((x) => x.id)).size).toBe(st.calendar!.scheduled.length)
    expect(syncCalendar(st, '2026-12-01')).toBe(st)
    expect(st.calendar!.triggered).toEqual({})
  })
  it('an old save whose first round is in the past starts on that round’s day (not later), and raced rounds pull the date forward', () => {
    const st = syncCalendar(career(), '2027-03-01')
    expect(calendarDate(st)).toBe(dayOf(roundsOf(st)[0].date))
    const raced = syncCalendar(settle(career(), roundsOf(career())[2]), '2027-01-02')
    expect(calendarDate(raced)).toBe(dayOf(roundsOf(career())[2].date))
  })
  it('damaged / foreign calendar data is sanitised', () => {
    const bad: CareerState = { ...career(), calendar: { version: 99, date: 'tomorrow', scheduled: [null, { id: 1 }, { id: 'ok', date: '2027-02-01', kind: 'news', title: 't' }], triggered: { a: 'nope', b: '2027-01-01' }, reports: 'x', seeded: [1, 'a'] } as never }
    const st = syncCalendar(bad, '2027-01-04')
    expect(st.calendar!.date).toMatch(/^\d{4}-\d{2}-\d{2}$/); expect(st.calendar!.triggered).toEqual({ b: '2027-01-01' }); expect(st.calendar!.reports).toEqual([])
    expect(st.calendar!.scheduled.some((x) => x.id === 'ok')).toBe(true)
  })
  it('does nothing for a career that has not started', () => {
    const e = emptyCareer(); expect(syncCalendar(e)).toBe(e)
    expect(() => simulateCalendar(e, { kind: 'day' })).toThrow(CareerError)
  })
  it('schedule: preview, registration, per-round notice (+ night procedures), sponsor, contract, transfer, decider, invite — night rounds say so', () => {
    const st = synced(career(), '2026-12-20'); const s = st.seasons[0], items = st.calendar!.scheduled
    const ids = items.map((x) => x.id.replace(s.id + ':', ''))
    for (const k of ['preview', 'registration', 'sponsor', 'contract', 'transfer', 'decider', 'invite']) expect(ids, k).toContain(k)
    const night = nightRound(st)
    const notice = items.find((x) => x.id === s.id + ':' + night.id + ':notice')!
    expect(notice).toMatchObject({ kind: 'email', major: true, night: 'night' }); expect(notice.body).toMatch(/Night race, lights out/); expect(notice.body).toMatch(/Pure forecast/)
    expect(items.find((x) => x.id === s.id + ':' + night.id + ':stewards')!.body).toMatch(/headlights/i)
    expect(items.find((x) => x.id === s.id + ':' + night.id + ':preview')).toMatchObject({ kind: 'news', major: true, tags: expect.arrayContaining(['#NightRace']) })
    expect(items.find((x) => x.id === s.id + ':' + dayRound(st).id + ':notice')!.body).toMatch(/Day race/)
    expect(seasonSchedule(st, s, '2027-01-04')).toEqual(seasonSchedule(st, s, '2027-01-04'))
  })
  it('an off-season (no season running) still has things ahead; a new season later publishes its own schedule once', () => {
    const base = syncCalendar({ ...career(), seasons: [{ ...career().seasons[0], done: true }] }, '2027-06-01')
    expect(runningSeason(base)).toBeNull()
    expect(base.calendar!.scheduled.filter((x) => x.id.startsWith('off:')).length).toBe(2)
    expect(syncCalendar(base, '2027-06-01')).toBe(base)
  })
  it('calendarEntries / upcomingAgenda / monthGrid read it back with race, email and news entries and night conditions', () => {
    const st = synced()
    const all = calendarEntries(st, '2027-01-01', '2027-03-31', { weathers: WEATHERS })
    expect(new Set(all.map((e) => e.kind))).toEqual(new Set(['race', 'email', 'news']))
    const nightEntry = calendarEntries(st, '2027-01-01', '2027-12-31', { weathers: WEATHERS }).find((e) => e.kind === 'race' && e.timeOfDay === 'night' && e.title.includes('Sunday race'))!
    expect(nightEntry.eventName).toBeTruthy(); expect(nightEntry.forecast).toBeTruthy(); expect(nightEntry.conditions!.liveWeather).toBe(false); expect(nightEntry.startMin!).toBeGreaterThan(18 * 60)
    const agenda = upcomingAgenda(st, 10, { weathers: WEATHERS })
    expect(agenda).toHaveLength(10); expect(agenda[0].date >= calendarDate(st)).toBe(true)
    expect(agenda.map((e) => e.date)).toEqual([...agenda.map((e) => e.date)].sort())
    const g = monthGrid(2027, 2)
    expect(g.every((w) => w.length === 7)).toBe(true); expect(g.flat().filter(Boolean)).toHaveLength(28); expect(g[0][0]).toBe('2027-02-01') // 1 Feb 2027 is a Monday (weeks start Monday)
    const jan = monthGrid(2027, 1)
    expect(jan[0].slice(0, 4)).toEqual([null, null, null, null]); expect(jan[0][4]).toBe('2027-01-01'); expect(jan.flat().filter(Boolean)).toHaveLength(31)
  })
})

describe('time simulation', () => {
  const firstRaceDay = (st: CareerState) => addTo(dayOf(roundsOf(st)[0].date), -2)
  const fresh = () => synced(career(), '2026-12-20') // calendar sits on 20 Dec; first round on 5 Jan

  it('+1 day moves exactly one day and delivers what falls due', () => {
    const st = fresh()
    const { state, report } = simulateCalendar(st, { kind: 'day' }, { today: '2026-12-20' })
    expect(calendarDate(state)).toBe('2026-12-21'); expect(report).toMatchObject({ mode: 'day', days: 1, from: '2026-12-20', to: '2026-12-21' })
    expect(report.message).toMatch(/\+1 day/)
    expect(state.calendar!.reports[0]).toBe(report)
  })
  it('+1 week moves seven days (stopping early on a major item) and never moves backwards', () => {
    const st = fresh()
    const w = simulateCalendar(st, { kind: 'week' }, { pauseOnMajor: false, today: '2026-12-20' })
    expect(w.report.days).toBe(7); expect(calendarDate(w.state)).toBe('2026-12-27'); expect(w.report.reason).toBe('target')
    expect(() => simulateCalendar(w.state, { kind: 'toDate', date: '2026-12-01' }, { today: '2026-12-20' })).toThrow(/only moves forward/)
    const paused = simulateCalendar(st, { kind: 'week' }, { today: '2026-12-20' })
    expect(paused.report.days).toBeLessThanOrEqual(7)
  })
  it('to date refuses a day that is not after the in-game date', () => {
    const st = fresh()
    expect(() => simulateCalendar(st, { kind: 'toDate', date: '2026-12-20' }, { today: '2026-12-20' })).toThrow(/only moves forward/)
    expect(() => simulateCalendar(st, { kind: 'toDate', date: '2026-01-01' }, { today: '2026-12-20' })).toThrow(CareerError)
  })
  it('to date reaches the target, or auto-pauses on a major email / news on the way', () => {
    const st = fresh()
    const major = st.calendar!.scheduled.filter((x) => x.major).sort((a, b) => a.date.localeCompare(b.date))[0]
    expect(major.date < firstRaceDay(st)).toBe(true)
    const paused = simulateCalendar(st, { kind: 'toDate', date: addTo(firstRaceDay(st), -1) }, { today: '2026-12-20' })
    expect(paused.report.reason).toBe(major.kind === 'email' ? 'email' : 'news'); expect(paused.report.stoppedOn!.id).toBe(major.id); expect(calendarDate(paused.state)).toBe(major.date)
    expect(paused.report.message).toMatch(/Paused on/)
    const noPause = simulateCalendar(st, { kind: 'toDate', date: addTo(firstRaceDay(st), -1) }, { pauseOnMajor: false, today: '2026-12-20' })
    expect(noPause.report.reason).toBe('target'); expect(calendarDate(noPause.state)).toBe(addTo(firstRaceDay(st), -1))
    // a quiet stretch: simulate to a date before any major item
    const quietTo = addTo(major.date, -1)
    if (quietTo > '2026-12-20') expect(simulateCalendar(st, { kind: 'toDate', date: quietTo }, { today: '2026-12-20' }).report.reason).toBe('target')
  })
  it('next major event stops on the first major email / news / race and each call moves to the next one', () => {
    let st = fresh()
    const stops: string[] = []
    for (let i = 0; i < 6; i++) {
      const r = simulateCalendar(st, { kind: 'nextMajor' }, { today: '2026-12-20' }); st = r.state; stops.push(r.report.reason + ':' + r.report.to)
      expect(r.report.stoppedOn).toBeTruthy(); expect(r.report.stoppedOn!.major).toBe(true)
      if (r.report.reason === 'race') break
    }
    expect(stops.length).toBeGreaterThanOrEqual(2)
    expect(stops.map((s) => s.split(':')[1])).toEqual([...stops.map((s) => s.split(':')[1])].sort())
    expect(new Set(stops).size).toBe(stops.length)
    expect(stops.slice(0, -1).every((s) => /^(email|news):/.test(s))).toBe(true); expect(stops.at(-1)).toBe('race:' + firstRaceDay(st))
    expect(calendarDate(st)).toBe(firstRaceDay(st))
  })
  it('next race stops on race day, reports everything that arrived on the way and says whether it is a night race', () => {
    const st = fresh()
    const { state, report } = simulateCalendar(st, { kind: 'nextRace' }, { today: '2026-12-20' })
    expect(report).toMatchObject({ mode: 'nextRace', reason: 'race', to: firstRaceDay(st) }); expect(calendarDate(state)).toBe(firstRaceDay(st))
    expect(report.stoppedOn).toMatchObject({ kind: 'race', roundId: roundsOf(st)[0].id, timeOfDay: 'day' })
    expect(report.arrived.length).toBeGreaterThan(0); expect(report.message).toMatch(/Stopped for the race weekend/); expect(report.message).toMatch(/Arrived:/)
    // race the round, then the next race is round 2
    const after = calendarAfterRound(settle(state, roundsOf(state)[0]), roundsOf(state)[0].date)
    const r2 = simulateCalendar(after, { kind: 'nextRace' }, { today: '2026-12-20' })
    expect(r2.report.stoppedOn!.roundId).toBe(roundsOf(st)[1].id)
  })
  it('a night round’s race-day stop shows the Night label, lights-out time and event name', () => {
    let st = fresh(); const night = nightRound(st), s = st.seasons[0]
    for (const r of roundsOf(st)) { if (r.id === night.id) break; st = settle(st, r) }
    st = syncCalendar({ ...st, calendar: { ...st.calendar!, date: addTo(dayOf(night.date), -3) } }, '2026-12-20')
    const { report } = simulateCalendar(st, { kind: 'nextRace' }, { today: '2026-12-20' })
    expect(report.stoppedOn).toMatchObject({ roundId: night.id, timeOfDay: 'night', eventName: nightPlanFor(s, night).eventName })
    expect(report.message).toMatch(/\(Night, 2\d:\d\d\)/)
  })
  it('refuses to skip past an unraced round, on every mode, and explains why', () => {
    const st = fresh()
    const atRace = simulateCalendar(st, { kind: 'nextRace' }, { today: '2026-12-20' }).state
    const onSunday = simulateCalendar(atRace, { kind: 'toDate', date: dayOf(roundsOf(atRace)[0].date) }, { pauseOnMajor: false, today: '2026-12-20' }).state
    for (const mode of [{ kind: 'day' }, { kind: 'week' }, { kind: 'nextMajor' }, { kind: 'nextRace' }, { kind: 'toDate', date: '2027-12-31' }] as const) {
      expect(() => simulateCalendar(onSunday, mode, { today: '2026-12-20' }), mode.kind).toThrow(/Race weekend: R1/)
    }
    // far target: the walk stops on the race day rather than jumping over it
    const far = simulateCalendar(st, { kind: 'toDate', date: '2028-01-01' }, { pauseOnMajor: false, today: '2026-12-20' })
    expect(far.report.reason).toBe('race'); expect(calendarDate(far.state)).toBe(dayOf(roundsOf(st)[0].date))
    // once raced, time can move on again
    const raced = settle(atRace, roundsOf(atRace)[0])
    expect(() => simulateCalendar(raced, { kind: 'day' }, { today: '2026-12-20' })).not.toThrow()
  })
  it('next race needs a season; next major with no season runs through the off-season items', () => {
    let st = syncCalendar({ ...career(), seasons: [{ ...career().seasons[0], done: true }] }, '2028-01-15')
    expect(() => simulateCalendar(st, { kind: 'nextRace' }, { today: '2028-01-15' })).toThrow(/No race on the calendar/)
    const r = simulateCalendar(st, { kind: 'nextMajor' }, { today: '2028-01-15' })
    expect(r.report.reason).toBe('email'); expect(r.report.stoppedOn!.title).toMatch(/Registration open/)
    st = r.state
    expect(simulateCalendar(st, { kind: 'nextMajor' }, { today: '2028-01-15' }).report.reason).toBe('quiet')
  })
  it('delivers arrived emails to the Inbox as unread and arrived news to the Paddock Feed (and nothing before its day)', () => {
    const st = fresh()
    const baseMail = buildInbox(st), baseFeed = buildFeed(st)
    expect(baseMail.some((e) => e.id.startsWith('cal:'))).toBe(false); expect(baseFeed.some((p) => p.id.startsWith('cal-'))).toBe(false)
    const { state, report } = simulateCalendar(st, { kind: 'nextRace' }, { today: '2026-12-20' })
    const arrivedEmails = report.arrived.filter((a) => a.kind === 'email'), arrivedNews = report.arrived.filter((a) => a.kind === 'news')
    expect(arrivedEmails.length).toBeGreaterThan(0); expect(arrivedNews.length).toBeGreaterThan(0)
    const mail = buildInbox(state), feed = buildFeed(state)
    for (const a of arrivedEmails) {
      const e = mail.find((m) => m.id === 'cal:' + a.id)!
      expect(e, a.title).toBeDefined(); expect(e.subject).toBe(a.title); expect(e.at.startsWith(a.date)).toBe(true)
      expect(unreadCount(state, [e])).toBe(1)
      expect(e.priority).toBe(a.major ? 'high' : 'normal'); expect(e.actions.some((x) => x.kind === 'jump' && x.tab === 'calendar')).toBe(true)
    }
    expect(unreadCount(state, mail) - unreadCount(st, baseMail)).toBe(arrivedEmails.length)
    for (const a of arrivedNews) {
      const p = feed.find((f) => f.id === 'cal-' + a.id)!
      expect(p, a.title).toBeDefined(); expect(p.calendar).toBe(true); expect(p.text).toContain(a.title); expect(p.at.startsWith(a.date)).toBe(true); if (daysBetween(a.date, calendarDate(state)) <= 3) expect(p.fresh).toBe(true)
      if (a.major) expect(p.card?.kind).toBe('breaking')
    }
    // items beyond the in-game date have not arrived
    const later = state.calendar!.scheduled.filter((x) => !state.calendar!.triggered[x.id])
    expect(later.length).toBeGreaterThan(0)
    for (const x of later) { expect(mail.some((m) => m.id === 'cal:' + x.id)).toBe(false); expect(feed.some((p) => p.id === 'cal-' + x.id)).toBe(false) }
    expect(arrivedItems(state, 'email').length).toBe(arrivedEmails.length); expect(arrivedItems(state, 'news').length).toBe(arrivedNews.length)
    // nothing arrives twice
    const again = simulateCalendar(calendarAfterRound(settle(state, roundsOf(state)[0]), roundsOf(state)[0].date), { kind: 'week' }, { pauseOnMajor: false, today: '2026-12-20' })
    const ids = again.report.arrived.map((a) => a.id)
    expect(ids.some((id) => report.arrived.some((a) => a.id === id))).toBe(false)
  })
  it('a fresh story fades after three in-game days', () => {
    let st = fresh()
    st = simulateCalendar(st, { kind: 'nextRace' }, { today: '2026-12-20' }).state
    st = calendarAfterRound(settle(st, roundsOf(st)[0]), roundsOf(st)[0].date)
    for (let i = 0; i < 21 && !buildFeed(st).some((p) => p.calendar && p.fresh); i++) st = simulateCalendar(st, { kind: 'day' }, { today: '2026-12-20' }).state
    expect(buildFeed(st).some((p) => p.calendar && p.fresh)).toBe(true)
    for (let i = 0; i < 4; i++) st = simulateCalendar(st, { kind: 'day' }, { today: '2026-12-20' }).state
    const feed = buildFeed(st).filter((p) => p.calendar)
    expect(feed.some((p) => !p.fresh)).toBe(true)
  })
  it('save round-trip: the calendar survives JSON and simulation continues from the saved state', () => {
    const st = fresh()
    const a = simulateCalendar(st, { kind: 'nextMajor' }, { today: '2026-12-20' }).state
    const loaded = JSON.parse(JSON.stringify(a)) as CareerState
    expect(loaded.calendar).toEqual(a.calendar); expect(syncCalendar(loaded, '2026-12-20')).toBe(loaded)
    expect(calendarDate(loaded)).toBe(calendarDate(a))
    const b1 = simulateCalendar(a, { kind: 'nextMajor' }, { today: '2026-12-20' }), b2 = simulateCalendar(loaded, { kind: 'nextMajor' }, { today: '2026-12-20' })
    expect(b2.state.calendar).toEqual(b1.state.calendar)
    expect(buildInbox(b2.state).map((e) => e.id)).toEqual(buildInbox(b1.state).map((e) => e.id))
    // reports are capped
    let s = loaded
    for (let i = 0; i < 14; i++) {
      const r = simulateCalendar(s, { kind: 'day' }, { today: '2026-12-20' }); s = r.state
      const due = roundsOf(s).find((x) => x.status !== 'done' && dayOf(x.date) <= calendarDate(s))
      if (due) s = calendarAfterRound(settle(s, due), due.date) // race it, time moves on
    }
    expect(s.calendar!.reports.length).toBeLessThanOrEqual(12); expect(s.calendar!.reports[0].to).toBe(calendarDate(s))
  })
  it('advanceCalendarTo travels to a round’s day without pausing, and is a no-op for today or the past', () => {
    const st = fresh(); const r2 = roundsOf(st)[0]
    const adv = advanceCalendarTo(st, dayOf(r2.date))
    expect(calendarDate(adv.state)).toBe(dayOf(r2.date)); expect(adv.report).toBeTruthy()
    const same = advanceCalendarTo(adv.state, dayOf(r2.date)); expect(same.report).toBeNull(); expect(calendarDate(same.state)).toBe(dayOf(r2.date))
    expect(advanceCalendarTo(st, '2020-01-01').report).toBeNull()
  })
  it('full season walk: every round is reached in order by Simulate to next race, nights included, nothing skipped', () => {
    let st = fresh(); const seen: string[] = []
    for (let i = 0; i < roundsOf(st).length; i++) {
      const r = simulateCalendar(st, { kind: 'nextRace' }, { today: '2026-12-20' }); st = r.state
      const round = roundsOf(st)[i]; seen.push(r.report.stoppedOn!.roundId! + ':' + r.report.stoppedOn!.timeOfDay)
      expect(r.report.to).toBe(addTo(dayOf(round.date), -2))
      st = calendarAfterRound(settle(st, round), round.date)
    }
    expect(seen.map((s) => s.split(':')[0])).toEqual(roundsOf(st).map((r) => r.id))
    expect(seen.some((s) => s.endsWith(':night'))).toBe(true)
    expect(daysBetween('2026-12-20', calendarDate(st))).toBeGreaterThan(20)
  })
})
const addTo = (d: string, n: number) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10)
// types referenced only for the compiler
export type _Unused = Season
