// Race sessions must finish when the required laps are done. Assetto Corsa only does that for TYPE=3
// with LAPS > 0 and DURATION_MINUTES=0. A hotlap ignores the lap count. Practice and qualifying are timed.
import { describe, expect, it } from 'vitest'
import {
  CUP_RACE_LAPS, DEFAULT_PRACTICE_MIN, DEFAULT_QUALIFYING_MIN, RIVAL_NAMES, SESSION_MINUTES, STOCK_TRACKS, TRYOUT,
  buildRaceIni, buyCar, buyGarage, careerCarById, emptyCareer, ensureRoster, newSeason, parseIni, raceLapsOf, sessionMinutes,
  specForChallenge, specForRound, specForTryout, startCareer, type LaunchSpec, type RivalChallenge
} from '../src/shared/career'

const installed = [{ id: 'abarth500', skins: ['red_white'] }]
function weekend() {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
  st = buyCar(st, careerCarById('hh-abarth500')!)
  const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
  st = newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  return st
}
const base = (o: Partial<LaunchSpec> = {}): LaunchSpec => ({
  tag: { kind: 'weekend', id: 'r', label: 'Race' }, session: 'race', car: { model: 'abarth500', skin: null },
  track: { folder: 'magione', layout: null }, driverName: 'Liam', grid: [], aiLevel: 80, laps: 8, weather: '3_clear',
  timeMin: 14 * 60, ambientC: 20, roadC: 26, penalties: true, jumpStartPenalty: 1, fixedSetup: false, ...o
})

function lapRace(text: string, laps: number) {
  const ini = parseIni(text)
  expect(ini.SESSION_0.TYPE).toBe('3')
  expect(ini.SESSION_0.LAPS).toBe(String(laps))
  expect(Number(ini.SESSION_0.LAPS)).toBeGreaterThan(0)
  expect(ini.SESSION_0.DURATION_MINUTES).toBe('0')
  expect(ini.RACE.RACE_LAPS).toBe(String(laps))
  return ini
}

describe('race.ini ends a race on laps and times practice and qualifying', () => {
  it('a lap count of 0 or a duration on a race cannot turn it into a timed session', () => {
    lapRace(buildRaceIni(base()), 8)
    lapRace(buildRaceIni(base({ laps: 0, durationMin: 60 })), 5)
    lapRace(buildRaceIni(base({ laps: undefined, durationMin: 25 })), 5)
    expect(raceLapsOf('hotlap', 5)).toBeNull()
    expect(raceLapsOf('race', 6)).toBe(6)
  })

  it('the try-out and the benchmark are 5-lap races at Magione, not a 30-minute hotlap', () => {
    const spec = specForTryout({ id: 't', driverName: 'Liam', weathers: ['3_clear'], skin: null })
    const ini = lapRace(buildRaceIni(spec), TRYOUT.laps)
    expect(ini.RACE).toMatchObject({ TRACK: 'magione', MODEL: TRYOUT.model, CARS: '1' })
    expect(ini.CAR_1).toBeUndefined()
    const bench = specForTryout({ id: 'b', driverName: 'L', weathers: ['3_clear'], skin: null, bench: true })
    expect(bench.session).toBe('race')
    lapRace(buildRaceIni(bench), TRYOUT.laps)
  })

  it('a career race uses the tier’s laps; practice and qualifying use the Settings lengths', () => {
    const st = weekend()
    const s = st.seasons[0], r = s.rounds[0]
    const ctx = { driverName: 'Liam', installed, weathers: ['3_clear'], pool: ['abarth500'], model: 'abarth500', skin: null as string | null }
    lapRace(buildRaceIni(specForRound(st, s, r, 'race', ctx).spec), 10) // Clubman tier raceLaps is 10
    const practice = specForRound(st, s, r, 'practice', { ...ctx, practiceMin: 40 }).spec
    const quali = specForRound(st, s, r, 'qualifying', { ...ctx, qualifyingMin: 15 }).spec
    expect(parseIni(buildRaceIni(practice)).SESSION_0).toMatchObject({ TYPE: '1', DURATION_MINUTES: '40', SPAWN_SET: 'PIT' })
    expect(parseIni(buildRaceIni(quali)).SESSION_0).toMatchObject({ TYPE: '2', DURATION_MINUTES: '15', SPAWN_SET: 'PIT' })
    expect(parseIni(buildRaceIni(practice)).SESSION_0.LAPS).toBeUndefined()
    expect(parseIni(buildRaceIni(practice)).RACE.RACE_LAPS).toBe('0')
    const defaults = specForRound(st, s, r, 'practice', ctx).spec
    expect(defaults.durationMin).toBe(DEFAULT_PRACTICE_MIN)
    expect(specForRound(st, s, r, 'qualifying', ctx).spec.durationMin).toBe(DEFAULT_QUALIFYING_MIN)
  })

  it('a rival sprint is a lap race; a hotlap duel stays timed', () => {
    const st = ensureRoster(emptyCareer(), 'hothatch', RIVAL_NAMES.slice(0, 11))
    const ch: RivalChallenge = {
      id: 'ch1', rivalId: st.rivalRoster[0].id, rivalName: 'Rival', series: 'hothatch', createdAt: '', expiresAt: '', format: 'sprint',
      track: STOCK_TRACKS.find((t) => t.folder === 'magione')!, carUid: 'u', carModel: 'abarth500', rivalCar: { model: 'abarth500', skin: null },
      conditions: { weather: '3_clear', timeMin: 600 }, laps: 5, aiLevel: 80, aggression: 20, stake: { kind: 'credits', amount: 0 }, message: '', status: 'accepted'
    }
    lapRace(buildRaceIni(specForChallenge(st, ch, { driverName: 'L', installed, weathers: ['3_clear'], pool: ['abarth500'], skin: null })), 5)
    const duel = specForChallenge(st, { ...ch, format: 'hotlap' }, { driverName: 'L', installed, weathers: ['3_clear'], pool: [], skin: null })
    const ini = parseIni(buildRaceIni(duel))
    expect(ini.SESSION_0.TYPE).toBe('1')
    expect(ini.SESSION_0.LAPS).toBeUndefined()
    expect(Number(ini.SESSION_0.DURATION_MINUTES)).toBeGreaterThan(0)
  })

  it('session minutes clamp into the range Settings offers, and the cup lap count is a real race', () => {
    expect(sessionMinutes(undefined, DEFAULT_PRACTICE_MIN)).toBe(25)
    expect(sessionMinutes('30', DEFAULT_QUALIFYING_MIN)).toBe(30)
    expect(sessionMinutes(1, 25)).toBe(SESSION_MINUTES.min)
    expect(sessionMinutes(500, 25)).toBe(SESSION_MINUTES.max)
    expect(sessionMinutes('nope', 25)).toBe(25)
    expect(CUP_RACE_LAPS).toBeGreaterThan(0)
    lapRace(buildRaceIni(base({ tag: { kind: 'cup', id: 'c', label: 'Cup' }, laps: CUP_RACE_LAPS, durationMin: 25 })), CUP_RACE_LAPS)
  })
})
