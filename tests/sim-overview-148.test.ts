// v1.4.8: per-sim overview maths, provenance rules and the scoring baselines (nothing earned for doing nothing).
import { describe, expect, it } from 'vitest'
import { EMPTY_OVERVIEW, SIM_TABS, buildSimOverview, sessionsForTab, simTabOf, tabsWithData, tabLabel, EMPTY_MESSAGE } from '../src/shared/profile/simOverview'
import { SEED_GOALS, SEED_LESSONS, SEED_PLAN, cleanSeededProgrammeStart, cleanSeededProgress, fixtureDataAllowed, hasRealLaps, isDemoRecord, looksSeeded, programmeFraction, programmeStartWasSeeded, realOnly } from '../src/shared/profile/provenance'
import { computeAcademyScore, computeDriverScore } from '../src/shared/profile/scores'
import { attendanceWeeks } from '../src/shared/profile/levels'
import { DEFAULT_SETTINGS, type Progress, type SessionSummary, type SimId } from '../src/shared/types'

const sum = (o: Partial<SessionSummary> & { id: string; sim: SimId }): SessionSummary => ({ track: 'Howdon', car: 'Abarth 500', type: 'practice', date: '2026-12-01T10:00:00.000Z', lapCount: 5, bestLap: 80, theoreticalBest: 79, consistency: 0.9, seatTime: 400, ...o })
const NONE: Progress = { completedLessons: [], drillResults: [], goals: [], achievements: [], plan: [] }

describe('sim tabs', () => {
  it('one tab per sim with a telemetry connector, Assetto Corsa first', () => {
    expect(SIM_TABS.map((t) => t.id)).toEqual(['ac', 'acc', 'iracing', 'rf2', 'lmu', 'ams2', 'f1', 'forza', 'gt7', 'beamng', 'dirt'])
    expect(SIM_TABS[0]!.launcher).toBe('ac')
    expect(simTabOf('ibt')).toBe('iracing'); expect(simTabOf('pcars2')).toBe('ams2'); expect(simTabOf('demo')).toBeNull(); expect(simTabOf('simhub')).toBeNull()
    expect(tabLabel('all')).toBe('All sims'); expect(tabLabel('ac')).toBe('Assetto Corsa')
  })
  it('the empty heading is exactly "More Driver Data Needed"', () => { expect(EMPTY_MESSAGE.heading).toBe('More Driver Data Needed') })
})

describe('per-sim filtering and overview', () => {
  const list = [
    sum({ id: 'a1', sim: 'ac', track: 'Howdon', car: 'Abarth 500', lapCount: 6, bestLap: 81.2, date: '2026-12-01T10:00:00.000Z' }),
    sum({ id: 'a2', sim: 'ac', track: 'Howdon', car: 'Abarth 500', lapCount: 4, bestLap: 80.1, date: '2026-12-03T10:00:00.000Z' }),
    sum({ id: 'a3', sim: 'ac', track: 'Magione', car: 'Mazda MX-5', lapCount: 3, bestLap: 95.5, date: '2026-12-04T10:00:00.000Z' }),
    sum({ id: 'i1', sim: 'iracing', track: 'Spa', car: 'GT3', lapCount: 7, bestLap: 140, seatTime: 1000 }),
    sum({ id: 'i2', sim: 'ibt', track: 'Spa', car: 'GT3', lapCount: 2, bestLap: 139, seatTime: 300 }),
    sum({ id: 'd1', sim: 'demo', demo: true, track: 'Brands Hatch Indy', car: 'GT3', lapCount: 14, bestLap: 49.8 }),
    sum({ id: 'z0', sim: 'ac', lapCount: 0, bestLap: null })
  ]
  it('AC tab counts only AC laps; iRacing groups imported .ibt; demo never counts anywhere', () => {
    const ac = buildSimOverview(list, 'ac')
    expect(ac.sessions).toBe(3); expect(ac.laps).toBe(13); expect(ac.tracks).toBe(2); expect(ac.cars).toBe(2)
    expect(ac.headline).toEqual({ track: 'Howdon', best: 80.1 })
    expect(ac.progression?.pts.map((p) => p.best)).toEqual([81.2, 80.1]); expect(ac.progression?.improvement).toBeCloseTo(1.1)
    expect(ac.bestRows[0]).toMatchObject({ track: 'Howdon', car: 'Abarth 500', best: 80.1, laps: 10, sessions: 2 })
    const ir = buildSimOverview(list, 'iracing')
    expect(ir.sessions).toBe(2); expect(ir.laps).toBe(9); expect(ir.seatSeconds).toBe(1300)
    const all = buildSimOverview(list, 'all')
    expect(all.laps).toBe(13 + 9); expect(all.sessions).toBe(5)
    expect(all.bestRows.some((r) => r.track === 'Brands Hatch Indy')).toBe(false)
    expect(sessionsForTab(list, 'all').some(isDemoRecord)).toBe(false)
  })
  it('a sim with nothing recorded is a true empty overview (zeros / null)', () => {
    for (const id of ['acc', 'f1', 'gt7', 'lmu'] as const) expect(buildSimOverview(list, id)).toEqual(EMPTY_OVERVIEW(id))
    const e = EMPTY_OVERVIEW('forza')
    expect(e).toMatchObject({ empty: true, sessions: 0, laps: 0, seatSeconds: 0, tracks: 0, cars: 0, bestRows: [], progression: null, headline: null })
    expect(buildSimOverview([sum({ id: 'd', sim: 'demo', demo: true })], 'all').empty).toBe(true)
    expect(buildSimOverview([], 'all').empty).toBe(true)
  })
  it('tabsWithData marks only sims with laps', () => {
    const t = tabsWithData(list)
    expect([...t].sort()).toEqual(['ac', 'all', 'iracing'])
    expect(tabsWithData([]).size).toBe(0)
  })
})

describe('provenance rules', () => {
  it('recognises exactly the old seeded session ids and keeps the real ones', () => {
    expect(looksSeeded({ id: 'demo_3_brands-indy', sim: 'demo', demo: true })).toBe(true)
    expect(looksSeeded({ id: 'demo_11_monza', sim: 'demo', demo: true })).toBe(true)
    expect(looksSeeded({ id: 'demo_brands-indy_17000000', sim: 'demo', demo: true })).toBe(false) // a Live-screen demo run
    expect(looksSeeded({ id: 'demo_3_brands-indy', sim: 'ac', demo: false })).toBe(false)
    expect(looksSeeded({ id: 'ac_20261201', sim: 'ac' })).toBe(false)
    expect(realOnly([{ sim: 'ac' }, { sim: 'demo' }, { sim: 'acc', demo: true }])).toEqual([{ sim: 'ac' }])
    expect(hasRealLaps([{ sim: 'demo', demo: true, lapCount: 9 }])).toBe(false)
    expect(hasRealLaps([{ sim: 'ac', lapCount: 1 }])).toBe(true)
  })
  it('fixture data only when explicitly enabled', () => {
    expect(fixtureDataAllowed({})).toBe(false)
    expect(fixtureDataAllowed({ APEX_SEED_DEMO: '1' })).toBe(true)
    expect(fixtureDataAllowed({ APEX_SCREENSHOT: '1' })).toBe(true)
    expect(fixtureDataAllowed({ APEX_SEED_DEMO: '0' })).toBe(false)
  })
  it('seeded programme start = seeding moment minus 44 days; anything else is the user\'s own', () => {
    const seededAt = '2026-12-08T09:00:00.000Z'
    const start = new Date(new Date(seededAt).getTime() - 44 * 86400000).toISOString()
    expect(programmeStartWasSeeded(start, seededAt)).toBe(true)
    expect(programmeStartWasSeeded('2026-11-01T00:00:00.000Z', seededAt)).toBe(false)
    expect(programmeStartWasSeeded(start, null)).toBe(false)
    const s = { ...DEFAULT_SETTINGS, programmeStart: start }
    expect(cleanSeededProgrammeStart(s, seededAt, ['2026-12-05T10:00:00Z', '2026-12-02T10:00:00Z'], 'NOW').settings.programmeStart).toBe('2026-12-02T10:00:00Z')
    expect(cleanSeededProgrammeStart(s, seededAt, [], 'NOW').settings.programmeStart).toBe('NOW')
    expect(cleanSeededProgrammeStart({ ...s, programmeStart: '2026-11-01T00:00:00.000Z' }, seededAt, [], 'NOW').changed).toBe(false)
  })
  it('cleans only exact seeded goals / plan / lessons and the achievements cache', () => {
    const seeded: Progress = { ...NONE, completedLessons: [...SEED_LESSONS], achievements: ['a', 'b', 'c'],
      goals: SEED_GOALS.map((g) => ({ ...g, done: false, created: 'x' })), plan: SEED_PLAN.map((p) => ({ ...p, day: 1 })) }
    const c = cleanSeededProgress(seeded)
    expect(c.progress.goals).toEqual([]); expect(c.progress.plan).toEqual([]); expect(c.progress.completedLessons).toEqual([]); expect(c.progress.achievements).toEqual([])
    expect(c.removed).toMatchObject({ goals: ['g1', 'g2', 'g3'], plan: ['p1', 'p2', 'p3', 'p4'], achievements: 3 })
    // user edits survive
    const mine: Progress = { ...seeded, goals: [{ ...seeded.goals[0]!, title: 'Sub 50 at Howdon' }, { id: 'u1', title: 'Mine', kind: 'custom', target: '', done: false, created: 'x' }], completedLessons: [...SEED_LESSONS, 'm2w3-lesson'] }
    const c2 = cleanSeededProgress(mine)
    expect(c2.progress.goals.map((g) => g.id)).toEqual(['g1', 'u1'])
    expect(c2.progress.completedLessons).toHaveLength(7); expect(c2.kept.length).toBe(1)
  })
})

describe('scores start at zero and the programme clock waits for real laps', () => {
  it('Academy Score is 0 with no activity (it used to give ~27 points for attendance)', () => {
    const weeks = attendanceWeeks([], NONE, 'semipro', 16, new Date('2026-12-10T12:00:00Z'))
    const a = computeAcademyScore(NONE, weeks, '2026-12-10T00:00:00.000Z', new Date('2026-12-10T12:00:00Z'))
    expect(a.score).toBe(0); expect(a.missedPenalty).toBe(0)
  })
  it('driver score with no sessions is 0 sessions used', () => {
    const d = computeDriverScore([])
    expect(d.score).toBe(0); expect(d.sessionsUsed).toBe(0); expect(d.confidence).toBe('none')
  })
  it('programme progress is 0% without real activity, calendar-based with it', () => {
    expect(programmeFraction(6, 48, false)).toBe(0)
    expect(programmeFraction(5, 48, true)).toBeCloseTo(6 / 48)
    expect(programmeFraction(99, 48, true)).toBe(1)
  })
})
