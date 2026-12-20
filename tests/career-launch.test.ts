import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import {
  RIVAL_NAMES, STOCK_TRACKS, buyCar, buyGarage, careerCarById, challengeResult, emptyCareer, ensureRoster, newSeason, parseIni, buildRaceIni, parseRaceOut, pickWeather,
  roundPositionFromAc, specForChallenge, specForHotlap, specForRound, startCareer, type RivalChallenge
} from '../src/shared/career'

const fx = (f: string) => JSON.parse(readFileSync(join(__dirname, 'fixtures', 'ac', f), 'utf8'))
const installed = [{ id: 'abarth500', skins: ['red_white', 'black', 'yellow'] }, { id: 'ks_alfa_mito_qv', skins: ['rosso'] }]
function season() {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
  st = buyCar(st, careerCarById('hh-abarth500')!)
  const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
  st = newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  return st
}

describe('career → AC launch specs', () => {
  it('newSeason gives every season rival a persistent rated profile', () => {
    const st = season()
    expect(st.rivalRoster.filter((p) => p.series === 'hothatch')).toHaveLength(11)
  })
  it('race: class-matched grid, per-driver AI, race laps from the event tier, quali position as grid slot', () => {
    const st = season()
    const s = st.seasons[0], r = { ...s.rounds[0], qualifying: { position: 4 } as never }
    const { spec, grid } = specForRound(st, s, r, 'race', { driverName: 'Liam', installed, weathers: ['3_clear', '7_heavy_clouds'], pool: ['abarth500', 'ks_alfa_mito_qv'], model: 'abarth500', skin: 'red_white' })
    const ini = parseIni(buildRaceIni(spec))
    expect(ini.RACE.MODEL).toBe('abarth500')
    expect(ini.RACE.RACE_LAPS).toBe('10') // Clubman tier raceLaps is 10
    expect(ini.SESSION_0.STARTING_POSITION).toBe('4')
    expect(grid.entries.every((e) => ['abarth500', 'ks_alfa_mito_qv'].includes(e.model))).toBe(true)
    expect(new Set(grid.entries.map((e) => e.aiLevel)).size).toBeGreaterThan(2)
    // v1.5.11: Pure picks the calendar season's weather (5 Jan = winter) from the installed presets, never live weather
    expect(['3_clear', '7_heavy_clouds']).toContain(ini.WEATHER.NAME)
    expect(ini.WEATHER.NAME).toBe(spec.conditions!.weather.preset)
    expect(ini.APEX_CONDITIONS).toMatchObject({ SEASON: 'winter', LIVE_WEATHER: '0', USE_SPECIFIC_DATE: '1', WEATHER_FX: 'pure' })
  })
  it('practice/qualifying durations; rally stage is solo', () => {
    const st = season()
    const s = st.seasons[0], r = s.rounds[0]
    const p = specForRound(st, s, r, 'practice', { driverName: 'L', installed, weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: null }).spec
    expect(p.session).toBe('practice'); expect(p.durationMin).toBe(25)
    const q = specForRound(st, s, r, 'qualifying', { driverName: 'L', installed, weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: null }).spec
    expect(q.durationMin).toBe(25)
    expect(parseIni(buildRaceIni(p)).SESSION_0).toMatchObject({ TYPE: '1', DURATION_MINUTES: '25' })
    expect(parseIni(buildRaceIni(q)).SESSION_0).toMatchObject({ TYPE: '2', DURATION_MINUTES: '25' })
    expect(parseIni(buildRaceIni(p)).SESSION_0.LAPS).toBeUndefined()
    const st2 = specForRound(st, s, r, 'stage', { driverName: 'L', installed, weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: null, stageIndex: 1 }).spec
    expect(st2.session).toBe('stage'); expect(parseIni(buildRaceIni(st2)).RACE.CARS).toBe('1'); expect(st2.tag.id).toMatch(/:stage:1$/)
  })
  it('refuses non-AC rounds and missing weather', () => {
    const st = season()
    const s = st.seasons[0]
    expect(() => specForRound(st, s, { ...s.rounds[0], track: { ...s.rounds[0].track, sim: 'ams2' } }, 'race', { driverName: 'L', installed, weathers: ['3_clear'], pool: [], model: 'abarth500', skin: null })).toThrow(/Assetto Corsa/)
    expect(() => specForRound(st, s, s.rounds[0], 'race', { driverName: 'L', installed, weathers: [], pool: [], model: 'abarth500', skin: null })).toThrow(/weather/)
  })
  it('weather: 3_clear only if installed', () => {
    expect(pickWeather(['3_clear', '1_heavy_fog'], 'x')).toBe('3_clear')
    expect(pickWeather(['1_heavy_fog'], 'x')).toBe('1_heavy_fog')
    expect(pickWeather([], 'x')).toBeNull()
  })
  it('hotlap / programme test spec is solo hotlap', () => {
    const t = STOCK_TRACKS.find((x) => x.sim === 'ac')!
    const spec = specForHotlap({ id: 'm1', label: 'M1', kind: 'programme', model: 'abarth500', skin: null, track: t, driverName: 'L', weathers: ['3_clear'] })
    expect(parseIni(buildRaceIni(spec)).SESSION_0).toMatchObject({ TYPE: '4', SPAWN_SET: 'HOTLAP_START' })
  })
  it('weekend positions from AC: race from raceResult, quali by best lap (FIXTURE)', () => {
    const r = parseRaceOut(fx('race_out.race.FIXTURE.json'), { car: 'abarth500', track: 'magione' })
    expect(roundPositionFromAc('race', r)).toBe(2)
    const omitted = parseRaceOut({
      track: 'magione',
      players: [{ name: 'Liam', car: 'abarth500' }, { name: 'AI 1', car: 'abarth500' }, { name: 'AI 2', car: 'abarth500' }],
      sessions: [{ type: 3, lapsCount: 1, laps: [], raceResult: [1, 2] }]
    }, { car: 'abarth500', track: 'magione' })
    expect(omitted.drivers[0].classified).toBe(false)
    expect(roundPositionFromAc('race', omitted)).toBeNull()
    expect(roundPositionFromAc('qualifying', r)).toBe(1)
    expect(roundPositionFromAc('practice', r)).toBeNull()
  })
})

describe('rival challenge launch + settle from race_out (FIXTURE)', () => {
  const st = ensureRoster(emptyCareer(), 'hothatch', RIVAL_NAMES.slice(0, 11))
  const base: RivalChallenge = { id: 'ch1', rivalId: st.rivalRoster[2].id, rivalName: 'Rival B (FIXTURE)', series: 'hothatch', createdAt: '2027-02-01T00:00:00Z', expiresAt: '2027-02-08T00:00:00Z', format: 'sprint', track: STOCK_TRACKS.find((t) => t.sim === 'ac' && t.folder === 'magione') ?? { ...STOCK_TRACKS.find((t) => t.sim === 'ac')!, folder: 'magione' }, carUid: 'u1', carModel: 'abarth500', rivalCar: { model: 'abarth500', skin: 'black' }, conditions: { weather: '3_clear', timeMin: 600 }, laps: 5, aiLevel: 88, aggression: 30, stake: { kind: 'credits', amount: 200 }, message: 'x', status: 'accepted' }
  it('sprint = race with the rival at his own AI level and aggression', () => {
    const spec = specForChallenge(st, base, { driverName: 'Liam Gate', installed, weathers: ['3_clear'], pool: ['abarth500'], skin: 'red_white' })
    const ini = parseIni(buildRaceIni(spec))
    expect(ini.SESSION_0.TYPE).toBe('3')
    expect(ini.CAR_1).toMatchObject({ MODEL: 'abarth500', AI_LEVEL: '88', AI_AGGRESSION: '32', DRIVER_NAME: 'Rival B (FIXTURE)' }) // v1.5.5: 30 mapped into the light-car band 25..48
    expect(ini.RACE.CARS).toBe('2')
  })
  it('hotlap duel = practice with the rival on track; best lap decides', () => {
    const spec = specForChallenge(st, { ...base, format: 'hotlap' }, { driverName: 'L', installed, weathers: [], pool: [], skin: null })
    expect(spec.session).toBe('practice'); expect(spec.grid).toHaveLength(1)
    const r = parseRaceOut(fx('race_out.race.FIXTURE.json'), { car: 'abarth500', track: 'magione' })
    expect(challengeResult({ ...base, format: 'hotlap' }, r)).toMatchObject({ won: true })
  })
  it('race formats compare finishing positions; unknown rival → null', () => {
    const r = parseRaceOut(fx('race_out.race.FIXTURE.json'), { car: 'abarth500', track: 'magione' })
    expect(challengeResult(base, r)).toMatchObject({ won: false })
    expect(challengeResult({ ...base, rivalName: 'Nobody' }, r)).toBeNull()
  })
  it('small grid adds same-class AI around the rival', () => {
    const spec = specForChallenge(st, { ...base, format: 'minigrid', laps: 8 }, { driverName: 'L', installed, weathers: [], pool: ['abarth500', 'ks_alfa_mito_qv'], skin: null })
    expect(spec.grid.length).toBe(5)
    expect(spec.grid.every((g) => ['abarth500', 'ks_alfa_mito_qv'].includes(g.model))).toBe(true)
  })
})
