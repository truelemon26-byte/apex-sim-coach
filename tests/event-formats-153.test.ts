// v1.5.3 event formats on rally and street roads: rally cars run timed stages (solo against the clock, no AI);
// Clubman series cars (Hot Hatch, VW Club, Touring) run sprints against the AI from a standing start over one lap of the
// full layout. Checked from the launch spec, the race.ini Content Manager starts AC with, the labels, the briefing and scoring.
import { describe, expect, it } from 'vitest'
import {
  CUP_RACE_LAPS, EVENT_FORMAT_LABEL, EVENT_SESSION_NAME, SPRINT_LAPS, STOCK_TRACKS, acceptCup, activeCup, briefing, buildRaceIni, buyCar, buyGarage,
  careerCarById, chooseCupCar, allCareerCars, classRule, classify, cupBriefing, cupLapsFor, emptyCareer, enterRound, ensureRoster, eventFormatFor,
  fullLengthOnly, isPartialLayout, newSeason, outcomeFromRace, parseIni, poolForSeries, raceLapsForRound, raceSessionLabel, seriesById, setGridSize,
  settleRound, specForCupRound, specForRound, stageLabel, startCareer, summarise, suitableForSeries, tx, buildPool,
  type CareerLap, type CareerState, type InstalledAcCar, type PoolTrack, type SeriesId
} from '../src/shared/career'

const road = (key: string, type: PoolTrack['type'], o: Partial<PoolTrack> = {}): PoolTrack =>
  ({ key: 'ac:' + key, sim: 'ac', name: key, type, country: 'GB', lengthM: 4000, origin: 'mod', folder: key, ai: true, ...o })
const STREET = road('mod_tamworth', 'street', { name: 'Tamworth UK Streets', lengthM: 1800 })
const RALLY = road('mod_rally_wales', 'rally', { name: 'Wales Rally Stage', lengthM: 9000 })
const HILL = STOCK_TRACKS.find((t) => t.folder === 'trento-bondone')!
const CLUB = STOCK_TRACKS.find((t) => t.folder === 'magione')!
const installed: InstalledAcCar[] = [{ id: 'abarth500', skins: ['00_red', '01_white'] }, { id: 'ks_abarth_595ss', skins: ['00_red'] }]
const ctx = (model: string) => ({ driverName: 'Liam', installed, weathers: ['3_clear'], pool: [model], model, skin: null as string | null })

function season(series: SeriesId, carId: string, tracks: PoolTrack[]): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  st = setGridSize(st, { teams: 6, clubman: 8, source: 'manual' })
  st = buyCar(tx(st, 200000, 'bonus', 'test funds'), careerCarById(carId)!)
  st = newSeason(st, { series, car: careerCarById(carId)!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z', seed: 'fmt-' + series })
  const s = st.seasons[st.seasons.length - 1]
  return ensureRoster(st, series, s.rivals.map((r) => r.name))
}
const lap = (n: number, time: number, valid = true): CareerLap => ({ n, time, valid, timing: 'official', sessionId: 's', car: 'abarth500', sim: 'ac' })

describe('format of a round: rally cars = timed stages, Clubman cars = sprints on rally and street roads', () => {
  it('rally series is always a timed stage; Clubman series on street / rally / hillclimb roads is a sprint; circuits stay races', () => {
    for (const t of [STREET, RALLY, HILL]) expect(eventFormatFor('rally', t)).toBe('stage')
    for (const s of ['hothatch', 'vwclub', 'touring'] as SeriesId[]) {
      for (const t of [STREET, RALLY, HILL]) expect(eventFormatFor(s, t)).toBe('sprint')
      expect(eventFormatFor(s, CLUB)).toBe('race')
      expect(eventFormatFor(s, road('gp', 'gp'))).toBe('race')
    }
    // karts and high-power classes never get the road formats
    expect(eventFormatFor('kart', STREET)).toBe('race')
    expect(eventFormatFor('gt3', road('monaco', 'street', { name: 'Monaco' }))).toBe('race')
    expect(EVENT_FORMAT_LABEL).toEqual({ stage: 'Timed stage', sprint: 'Sprint', race: 'Race' })
    expect(raceSessionLabel('sprint')).toBe('Sprint'); expect(raceSessionLabel('race')).toBe('Race'); expect(stageLabel(1)).toBe('Timed stage 2')
  })
  it('a sprint is one lap of the full layout; a circuit race keeps the tier laps', () => {
    expect(SPRINT_LAPS).toBe(1)
    expect(raceLapsForRound({ series: 'hothatch', tier: 1 }, { track: STREET }, 8)).toBe(1)
    expect(raceLapsForRound({ series: 'vwclub', tier: 2 }, { track: RALLY }, 10)).toBe(1)
    expect(raceLapsForRound({ series: 'hothatch', tier: 1 }, { track: { ...CLUB, lengthM: 1747 } }, 8)).toBe(10)
    expect(raceLapsForRound({ series: 'hothatch', tier: 1 }, { track: { ...CLUB, lengthM: 7004 } }, 8)).toBe(5)
    expect(raceLapsForRound({ series: 'formula', tier: 4 }, { track: { ...CLUB, lengthM: 1747 } }, 50)).toBe(65)
    expect(raceLapsForRound({ series: 'gt3', tier: 4 }, { track: { ...CLUB, lengthM: 7004 } }, 50)).toBe(60)
  })
})

describe('Clubman cars can be scheduled on rally and street roads', () => {
  it('class rules let Clubman race closed street circuits with an AI line; v1.5.44: rally stages and hillclimbs are timed only; rallycross, karts and no-AI roads stay out', () => {
    expect(classRule(STREET, 'clubman').ok).toBe(true)
    expect(classRule(RALLY, 'clubman').ok).toBe(false)
    expect(classRule(HILL, 'clubman').ok).toBe(false)
    expect(classRule(RALLY, 'clubman', { timed: true }).ok).toBe(true)
    expect(classRule(HILL, 'clubman', { timed: true }).ok).toBe(true)
    expect(classRule(road('rx', 'rallycross'), 'clubman').ok).toBe(false)
    expect(classRule(road('kart', 'kart', { lengthM: 1000 }), 'clubman').ok).toBe(false)
    expect(classRule({ ...STREET, ai: false }, 'clubman').reason).toMatch(/no AI line/)
    expect(suitableForSeries(RALLY, 'touring').ok).toBe(false)
    expect(suitableForSeries(RALLY, 'rally').ok).toBe(true)
    // rally keeps roads only; high power still never gets a road
    expect(classRule(CLUB, 'rally').ok).toBe(false)
    expect(suitableForSeries(RALLY, 'gt3').ok).toBe(false)
  })
  it('v1.5.44: the Hot Hatch pool keeps circuits and closed street circuits, never hillclimbs or the stock AC street layouts (tourist, drift)', () => {
    const hh = poolForSeries(seriesById('hothatch')!, buildPool([]), ['ac'])
    expect(hh.tracks.some((t) => t.type === 'hillclimb')).toBe(false)
    expect(hh.tracks.some((t) => t.type === 'club')).toBe(true)
    expect(hh.tracks.some((t) => t.type === 'street')).toBe(false)
    expect(poolForSeries(seriesById('hothatch')!, buildPool([]), ['ams2']).tracks.some((t) => t.type === 'street')).toBe(true)
  })
})

describe('Clubman sprint: race.ini that Content Manager starts AC with', () => {
  const st = season('hothatch', 'hh-abarth500', [STREET, RALLY, HILL])
  const s = st.seasons[0]
  it('every road round is a sprint: TYPE=3 race, LAPS=1 (full layout once), DURATION 0, standing start, AI grid, named Sprint', () => {
    expect(s.rounds.length).toBeGreaterThan(0)
    for (const r of s.rounds) {
      expect(eventFormatFor(s.series, r.track)).toBe('sprint')
      const { spec, grid } = specForRound(st, s, r, 'race', ctx('abarth500'))
      expect(spec.laps).toBe(SPRINT_LAPS)
      expect(spec.tag.label).toBe(r.track.name + ' — Sprint')
      expect(grid.entries.length).toBeGreaterThan(0)
      const ini = parseIni(buildRaceIni(spec))
      expect(ini.SESSION_0).toMatchObject({ NAME: EVENT_SESSION_NAME.sprint, TYPE: '3', LAPS: '1', DURATION_MINUTES: '0', SPAWN_SET: 'START' })
      expect(ini.RACE.RACE_LAPS).toBe('1')
      expect(Number(ini.RACE.CARS)).toBe(grid.entries.length + 1)
      expect(ini.CAR_1).toBeDefined()
      expect(Number(ini.SESSION_0.STARTING_POSITION)).toBeGreaterThanOrEqual(1)
      expect(ini.RACE.TRACK).toBe(r.track.folder)
    }
  })
  it('practice and qualifying before a sprint stay timed sessions from the pits', () => {
    const r = s.rounds[0]
    expect(parseIni(buildRaceIni(specForRound(st, s, r, 'practice', ctx('abarth500')).spec)).SESSION_0).toMatchObject({ TYPE: '1', NAME: 'Practice', SPAWN_SET: 'PIT' })
    expect(parseIni(buildRaceIni(specForRound(st, s, r, 'qualifying', ctx('abarth500')).spec)).SESSION_0).toMatchObject({ TYPE: '2', NAME: 'Qualifying', SPAWN_SET: 'PIT' })
  })
  it('a Clubman round on a circuit is still the tier-length race named Race', () => {
    const c = season('hothatch', 'hh-abarth500', [CLUB, STOCK_TRACKS.find((t) => t.folder === 'ks_vallelunga' && t.layout === 'club_circuit')!])
    const cs = c.seasons[0], r = cs.rounds[0]
    const spec = specForRound(c, cs, r, 'race', ctx('abarth500')).spec
    expect(spec.tag.label).toBe(r.track.name + ' — Race')
    expect(parseIni(buildRaceIni(spec)).SESSION_0).toMatchObject({ NAME: 'Race', TYPE: '3', LAPS: '10', DURATION_MINUTES: '0' })
  })
})

describe('Rally timed stages on rally and street roads: solo against the clock, no AI', () => {
  const st = season('rally', 'rally-595', [STREET, RALLY, HILL])
  const s = st.seasons[0]
  it('each stage is a solo timed run from the start line: CARS=1, no AI car, named Timed Stage, no lap count', () => {
    for (const r of s.rounds) {
      expect(eventFormatFor(s.series, r.track)).toBe('stage')
      const { spec, grid } = specForRound(st, s, r, 'stage', { ...ctx('ks_abarth_595ss'), stageIndex: 0 })
      expect(grid.entries).toEqual([])
      expect(spec.grid).toEqual([])
      expect(spec.tag).toMatchObject({ kind: 'stage', label: r.track.name + ' — Timed stage 1' })
      const ini = parseIni(buildRaceIni(spec))
      expect(ini.RACE.CARS).toBe('1')
      expect(ini.CAR_1).toBeUndefined()
      expect(ini.SESSION_0).toMatchObject({ NAME: EVENT_SESSION_NAME.stage, TYPE: '1', SPAWN_SET: 'START' })
      expect(ini.SESSION_0.LAPS).toBeUndefined()
      expect(Number(ini.SESSION_0.DURATION_MINUTES)).toBeGreaterThan(0)
    }
  })
})

describe('labels, briefing and scoring follow the format', () => {
  it('the engineer briefing names the format', () => {
    const hh = season('hothatch', 'hh-abarth500', [STREET, RALLY])
    const hs = hh.seasons[0]
    const b = briefing({ season: hs, round: hs.rounds[0], car: careerCarById('hh-abarth500')!, stage: 'street', level: 'semipro', ref: null, hasEngineer: false, hasCodriver: false })
    expect(b.lines.join(' ')).toMatch(/Sprint on a (street|rally) road/)
    expect(b.lines.join(' ')).toMatch(/1 lap of the full layout against the AI from a standing start/)
    const ra = season('rally', 'rally-595', [STREET, RALLY])
    const rs = ra.seasons[0]
    const rb = briefing({ season: rs, round: rs.rounds[0], car: careerCarById('rally-595')!, stage: 'street', level: 'semipro', ref: null, hasEngineer: false, hasCodriver: false })
    expect(rb.lines.join(' ')).toMatch(/timed stages, solo against the clock with no AI/)
  })
  it('a sprint is scored over 1 lap (finishing it is not a retirement); a circuit race needs the tier laps', () => {
    const hh = season('hothatch', 'hh-abarth500', [STREET, RALLY])
    const hs = hh.seasons[0], sprint = hs.rounds[0]
    const one = summarise('race', [lap(1, 95)])
    const c = classify(hs, sprint, 100, one, 'race')
    expect(c.retired).toBe(false)
    expect(c.position).toBeGreaterThanOrEqual(1)
    const out = outcomeFromRace(hs, sprint, 100, one, 'race')
    expect(out.outcome.position).toBe(c.position)
    expect(out.outcome.position).toBeLessThan(12)
    const circ = season('hothatch', 'hh-abarth500', [CLUB, STOCK_TRACKS.find((t) => t.folder === 'ks_brands_hatch' && t.layout === 'indy')!])
    const cs = circ.seasons[0]
    expect(classify(cs, cs.rounds[0], 100, one, 'race').retired).toBe(true)
  })
  it('a settled sprint pays and scores like a race (points, prize, standings)', () => {
    let st = season('hothatch', 'hh-abarth500', [STREET, RALLY])
    const s = st.seasons[0], r = s.rounds[0], car = careerCarById('hh-abarth500')!
    st = enterRound(st, r.id, car, 'semipro', new Date('2027-01-05T10:00:00Z'))
    st = settleRound(st, r.id, { position: 1, cleanLaps: 1, spreadOk: false, incidents: 0, cleanRun: 1, spread: null, basis: 'ac-result' }, car)
    const res = st.seasons[0].rounds[0].result!
    expect(res.position).toBe(1); expect(res.points).toBeGreaterThan(0); expect(res.prize).toBeGreaterThan(0); expect(res.basis).toBe('ac-result')
  })
})

describe('sprints are full track length', () => {
  it('cut-down layouts are dropped when the venue has its full layout; a venue with only parts keeps its longest', () => {
    const full = road('venue_a', 'street', { key: 'ac:venue_a/full', layout: 'full', name: 'Venue A', lengthM: 6000 })
    const short = road('venue_a', 'street', { key: 'ac:venue_a/short', layout: 'short', name: 'Venue A Short', lengthM: 2500 })
    const sec1 = road('venue_b', 'rally', { key: 'ac:venue_b/section_1', layout: 'section_1', name: 'Venue B Section 1', lengthM: 4000 })
    const sec2 = road('venue_b', 'rally', { key: 'ac:venue_b/section_2', layout: 'section_2', name: 'Venue B Section 2', lengthM: 7000 })
    const clubShort = { ...CLUB, key: 'ac:x/short', folder: 'x', layout: 'short', name: 'X Short' }
    expect(isPartialLayout(short)).toBe(true); expect(isPartialLayout(full)).toBe(false)
    const kept = fullLengthOnly([full, short, sec1, sec2, clubShort, STREET]).map((t) => t.key)
    expect(kept).toEqual(['ac:venue_a/full', 'ac:venue_b/section_2', clubShort.key, STREET.key])
  })
  it('separate routes in one map (the six Paris layouts) are all kept', () => {
    const paris = ['arc_triomphe', 'exelmans', 'la_courneuve', 'la_plaine', 'peripherique', 'tour_eiffel'].map((l) => road('horizon_life_paris_idf_1.0', 'street', { key: 'ac:paris/' + l, layout: l, name: 'Paris ' + l }))
    expect(fullLengthOnly(paris)).toHaveLength(6)
  })
  it('a Clubman season never puts a cut-down road layout on the calendar', () => {
    const full = road('venue_a', 'street', { key: 'ac:venue_a/full', layout: 'full', name: 'Venue A', lengthM: 6000 })
    const short = road('venue_a', 'street', { key: 'ac:venue_a/short', layout: 'short', name: 'Venue A Short', lengthM: 2500 })
    const st = season('hothatch', 'hh-abarth500', [full, short, RALLY])
    expect(st.seasons[0].rounds.some((r) => r.track.key === short.key)).toBe(false)
    expect(st.seasons[0].rounds.some((r) => r.track.key === full.key)).toBe(true)
  })
})

describe('Clubman Cup rounds on roads are sprints too', () => {
  it('cupLapsFor: 1 lap of the full layout on a road, CUP_RACE_LAPS on a circuit; the race.ini follows', () => {
    expect(cupLapsFor(STREET)).toBe(1); expect(cupLapsFor(RALLY)).toBe(1); expect(cupLapsFor(CLUB)).toBe(CUP_RACE_LAPS)
    let st = season('hothatch', 'hh-abarth500', [CLUB, STOCK_TRACKS.find((t) => t.folder === 'ks_brands_hatch' && t.layout === 'indy')!, road('mod_oulton', 'club', { lengthM: 4300 }), road('mod_cadwell', 'club', { lengthM: 3500 })])
    const se = st.seasons[0], car = careerCarById('hh-abarth500')!
    for (let i = 0; i < 3; i++) {
      st = enterRound(st, se.rounds[i].id, car, 'pro', new Date(new Date('2027-01-05T10:00:00Z').getTime() + i * 7 * 86400000))
      st = settleRound(st, se.rounds[i].id, { position: 4, cleanLaps: 4, spreadOk: false, incidents: 0, cleanRun: 4, spread: 1 }, car)
    }
    const pick = chooseCupCar(st, 'hothatch', { cars: allCareerCars(), installed })
    if (!pick.ok) throw new Error(pick.reason)
    st = acceptCup(st, { car: pick.choice, tracks: [STREET, RALLY, CLUB], level: 'semipro', now: '2027-02-01T10:00:00Z' })
    const cup = activeCup(st)!
    st = ensureRoster(st, cup.series, cup.rivals.map((r) => r.name))
    const roadRound = { ...cup.rounds[0], track: STREET }
    const { spec } = specForCupRound(st, cup, roadRound, { ...ctx('abarth500'), skin: '00_red' })
    expect(spec.tag.label).toMatch(/\(Sprint\)$/)
    expect(parseIni(buildRaceIni(spec)).SESSION_0).toMatchObject({ NAME: 'Sprint', TYPE: '3', LAPS: '1', DURATION_MINUTES: '0', SPAWN_SET: 'START' })
    const circuitRound = { ...cup.rounds[0], track: CLUB }
    expect(parseIni(buildRaceIni(specForCupRound(st, cup, circuitRound, { ...ctx('abarth500'), skin: '00_red' }).spec)).SESSION_0).toMatchObject({ NAME: 'Race', LAPS: String(CUP_RACE_LAPS) })
    expect(cupBriefing(st, cup, roadRound, installed).laps).toBe(1)
  })
})
