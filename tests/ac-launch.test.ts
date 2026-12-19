import { readFileSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { applyLapsIni, buildRaceIni, careerLapsFrom, cmRaceConfigUri, lapsToKeep, parseIni, parseLapsIni, parseRaceOut, sunAngleFor, type LaunchSpec } from '../src/shared/career/acLaunch'
import type { GridEntry } from '../src/shared/career/grid'

const fx = (f: string) => JSON.parse(readFileSync(join(__dirname, 'fixtures', 'ac', f), 'utf8'))
const grid: GridEntry[] = [
  { model: 'ks_alfa_mito_qv', skin: 'rosso', driverName: 'Rival A', aiLevel: 91, aiAggression: 40, rivalId: 'a', band: 'front', duplicate: false },
  { model: 'abarth500', skin: 'black', driverName: 'Rival B', aiLevel: 84, aiAggression: 12, rivalId: 'b', band: 'back', duplicate: false }
]
const spec = (o: Partial<LaunchSpec> = {}): LaunchSpec => ({
  tag: { kind: 'weekend', id: 's1r1-race', label: 'R1 Race' }, session: 'race', car: { model: 'abarth500', skin: 'red_white' },
  track: { folder: 'magione', layout: null }, driverName: 'Liam Gate', grid, aiLevel: 87, laps: 6, weather: '3_clear', timeMin: 14 * 60,
  ambientC: 22, roadC: 28, penalties: true, jumpStartPenalty: 1, fixedSetup: false, startingPosition: 3, ...o
})

describe('race.ini generation (keys per actools Game.Properties.cs)', () => {
  it('race: player car, bots with per-driver AI_LEVEL/AI_AGGRESSION, laps, start slot, weather, sun', () => {
    const ini = parseIni(buildRaceIni(spec()))
    expect(ini.RACE).toMatchObject({ TRACK: 'magione', CONFIG_TRACK: '', MODEL: 'abarth500', SKIN: 'red_white', CARS: '3', AI_LEVEL: '87', RACE_LAPS: '6', PENALTIES: '1', JUMP_START_PENALTY: '1', FIXED_SETUP: '0', IDEAL_LINE: '0' })
    expect(ini.CAR_0).toMatchObject({ MODEL: '-', SKIN: 'red_white', DRIVER_NAME: 'Liam Gate' })
    expect(ini.CAR_1).toMatchObject({ MODEL: 'ks_alfa_mito_qv', SKIN: 'rosso', AI_LEVEL: '91', AI_AGGRESSION: '34', DRIVER_NAME: 'Rival A' }) // v1.5.5: 40 mapped into the light-car band 25..48
    expect(ini.CAR_2).toMatchObject({ MODEL: 'abarth500', AI_LEVEL: '84', AI_AGGRESSION: '28' }) // v1.5.5 band floor 25
    expect(ini.SESSION_0).toMatchObject({ NAME: 'Race', TYPE: '3', LAPS: '6', SPAWN_SET: 'START', STARTING_POSITION: '3' })
    expect(ini.WEATHER.NAME).toBe('3_clear')
    expect(ini.LIGHTING.SUN_ANGLE).toBe('16.00')
    expect(ini.TEMPERATURE).toEqual({ AMBIENT: '22', ROAD: '28' })
  })
  it('practice / qualifying spawn in the pits with a duration and keep the grid', () => {
    const p = parseIni(buildRaceIni(spec({ session: 'practice', durationMin: 20 })))
    expect(p.SESSION_0).toMatchObject({ TYPE: '1', SPAWN_SET: 'PIT', DURATION_MINUTES: '20' })
    expect(p.RACE.RACE_LAPS).toBe('0')
    expect(p.CAR_2).toBeDefined()
    expect(p.RACE.IDEAL_LINE).toBe('1')
    const q = parseIni(buildRaceIni(spec({ session: 'qualifying' })))
    expect(q.SESSION_0).toMatchObject({ TYPE: '2', SPAWN_SET: 'PIT', DURATION_MINUTES: '25' })
    expect(q.SESSION_0.LAPS).toBeUndefined()
    expect(q.RACE.IDEAL_LINE).toBe('1')
  })
  it('hotlap / time attack / rally stage are solo (no AI cars)', () => {
    const h = parseIni(buildRaceIni(spec({ session: 'hotlap', track: { folder: 'ks_brands_hatch', layout: 'indy' } })))
    expect(h.SESSION_0).toMatchObject({ TYPE: '4', SPAWN_SET: 'HOTLAP_START' })
    expect(h.RACE).toMatchObject({ CARS: '1', CONFIG_TRACK: 'indy' })
    expect(h.CAR_1).toBeUndefined()
    expect(parseIni(buildRaceIni(spec({ session: 'timeattack' }))).SESSION_0.TYPE).toBe('5')
    const st = parseIni(buildRaceIni(spec({ session: 'stage', tag: { kind: 'stage', id: 'ss1', label: 'SS1' } })))
    expect(st.SESSION_0).toMatchObject({ TYPE: '1', SPAWN_SET: 'START', NAME: 'Stage' })
    expect(st.RACE.CARS).toBe('1')
  })
  it('starting position is clamped to the field', () => {
    expect(parseIni(buildRaceIni(spec({ startingPosition: 40 }))).SESSION_0.STARTING_POSITION).toBe('3')
  })
  it('a FIXTURE launch is marked in the ini', () => {
    expect(parseIni(buildRaceIni(spec({ tag: { kind: 'challenge', id: 'x', label: 'x', fixture: true } }))).APEX_CAREER.FIXTURE).toBe('1')
  })
  it('sun angle follows CM GetSunAngle (13:00 = 0°, 08:00 = -80°)', () => {
    expect(sunAngleFor(13 * 60)).toBe(0)
    expect(sunAngleFor(8 * 60)).toBe(-80)
    expect(sunAngleFor(16 * 60)).toBe(48)
  })
  it('CM URI uses the documented race/config command with configFile', () => {
    expect(cmRaceConfigUri('C:\\Users\\L\\race.ini')).toBe('acmanager://race/config?configFile=C%3A%5CUsers%5CL%5Crace.ini')
  })
})

describe('race_out.json parsing (FIXTURE files)', () => {
  it('race: position from raceResult, laps with cuts invalid, best from valid laps', () => {
    const r = parseRaceOut(fx('race_out.race.FIXTURE.json'), { car: 'abarth500', track: 'magione' })
    expect(r.ok).toBe(true)
    expect(r.position).toBe(2)
    expect(r.field).toBe(3)
    expect(r.playerLaps.map((l) => l.valid)).toEqual([true, false, true])
    expect(r.bestSec).toBeCloseTo(88.3)
    expect(r.order[0]).toMatchObject({ name: 'Rival B (FIXTURE)', position: 1 })
    const laps = careerLapsFrom(r, 'sess1', true)
    expect(laps[0]).toMatchObject({ n: 1, time: 89.45, timing: 'official', sim: 'ac', fixture: true })
  })
  it('hotlap with layout in the track name', () => {
    const r = parseRaceOut(fx('race_out.hotlap.FIXTURE.json'), { car: 'ks_abarth_595ss', track: 'ks_brands_hatch' })
    expect(r.ok).toBe(true)
    expect(r.position).toBeNull()
    expect(r.bestSec).toBeCloseTo(61.4)
  })
  it('rejects a result for another car or track (event matching)', () => {
    expect(parseRaceOut(fx('race_out.race.FIXTURE.json'), { car: 'ks_alfa_mito_qv', track: 'magione' }).ok).toBe(false)
    expect(parseRaceOut(fx('race_out.race.FIXTURE.json'), { car: 'abarth500', track: 'vallelunga' }).ok).toBe(false)
    expect(parseRaceOut({}, { car: 'a', track: 'b' }).ok).toBe(false)
  })
})

describe('race_out drivers + ranking (FIXTURE)', () => {
  it('lists every car with best valid lap; ranks by best for quali/hotlap duels', async () => {
    const { rankByBest } = await import('../src/shared/career/acLaunch')
    const r = parseRaceOut(fx('race_out.race.FIXTURE.json'), { car: 'abarth500', track: 'magione' })
    expect(r.drivers.map((d) => d.bestSec)).toEqual([88.3, 88.9, 88.6])
    expect(r.drivers[2].position).toBe(1)
    expect(rankByBest(r).map((x) => x.index)).toEqual([0, 2, 1])
  })
})

describe('empty race_out laps fall back to laps.ini or the live session', () => {
  const empty = {
    track: 'wales_uk',
    players: [{ name: 'Liam', car: 'clio' }, { name: 'Rival', car: 'clio' }],
    sessions: [{ name: 'Race', type: 3, lapsCount: 8, laps: [], lapstotal: [0, 0], raceResult: [0, 1] }]
  }
  const ini = `[PLAYER_0]
LAP_COUNT=8
BEST_LAP=123916
LAP_0=125000
LAP_1=124200
LAP_2=123916
LAP_3=124000
LAP_4=124400
LAP_5=124100
LAP_6=124050
LAP_7=123950
`
  it('reads eight millisecond laps from laps.ini and keeps the raceResult win', () => {
    const parsed = parseRaceOut(empty, { car: 'clio', track: 'wales_uk' })
    expect(parsed.ok).toBe(true)
    expect(parsed.playerLaps).toEqual([])
    expect(parsed.position).toBe(1)
    const filled = applyLapsIni(parsed, parseLapsIni(ini))
    expect(filled.playerLaps).toHaveLength(8)
    expect(filled.playerLaps[2].timeSec).toBeCloseTo(123.916, 3)
    expect(filled.bestSec).toBeCloseTo(123.916, 3)
    expect(filled.position).toBe(1)
    expect(careerLapsFrom(filled, 's').every((l) => l.timing === 'official')).toBe(true)
  })
  it('also reads a [LAP_n] TIME= layout', () => {
    const laps = parseLapsIni('[LAP_0]\nTIME=123916\nCUTS=0\n[LAP_1]\nTIME=124000\n')
    expect(laps.map((l) => l.n)).toEqual([1, 2])
    expect(laps[0].timeSec).toBeCloseTo(123.916, 3)
  })
  it('does not replace live laps with an empty result file', () => {
    const live = [{ n: 1, time: 125 }, { n: 8, time: 123.916 }]
    expect(lapsToKeep([], live)).toEqual(live)
    expect(lapsToKeep([{ n: 1, time: 120 }], live)).toEqual([{ n: 1, time: 120 }])
  })
})
