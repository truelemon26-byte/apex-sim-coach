// v1.5.36 Phase 1 · Storyline engine: five acts, cast, beats, dilemmas with real consequences, flags gating storyline
// sponsors, backwards-compatible saves (catch-up), idempotence. All career states below are FIXTURE data built in the test.
import { describe, expect, it } from 'vitest'
import {
  ACTS, BEATS, DILEMMAS, STORY_CAST, StoryError, actFor, advanceStory, dismissStoryBeat, emptyCareer, hasStoryFlag, migrateCareer,
  moraleRetainerBonus, resolveDilemma, signSponsor, storyFacts, storyOf, storySummary, tx, type CareerState, type Season
} from '../src/shared/career'

const AT = '2026-12-17T10:00:00.000Z'
/** FIXTURE season with n settled rounds (fixture flag on the results when asked). */
function fixtureSeason(n: number, o: { tier?: 1 | 2 | 3 | 4; fixture?: boolean; done?: boolean; pos?: number } = {}): Season {
  const rounds = Array.from({ length: Math.max(n, 6) }, (_, i) => ({
    id: 'r' + i, index: i + 1, status: i < n ? 'done' : 'upcoming', date: AT, fallback: false, track: { key: 't', name: 'FIXTURE Track', folder: 't' },
    ...(i < n ? { result: { position: o.pos ?? 2, points: 18, prize: 0, bonuses: [], costs: 0, basis: 'ac-result', clean: true, ...(o.fixture ? { fixture: true } : {}) }, rivalResults: [{ id: 'p1', quali: 1, race: 1, position: 1, points: 25 }] } : {})
  }))
  return { id: 'S1', number: 1, series: 'hothatch', carUid: 'c1', tier: o.tier ?? 1, startDate: AT, rounds, rivals: [{ id: 'p1', name: 'FIXTURE Rival', points: 25 * n, colour: '#f00' }], done: !!o.done, points: 18 * n } as unknown as Season
}
function fixtureCareer(races: number, extra: Partial<CareerState> = {}, so: Parameters<typeof fixtureSeason>[1] = {}): CareerState {
  const st = emptyCareer()
  return { ...st, started: true, startedAt: AT, credits: 1000, cars: [{ uid: 'c1' } as never], seasons: races || so.done ? [fixtureSeason(races, so)] : [], rivalRoster: [{ id: 'p1', name: 'FIXTURE Rival', series: 'hothatch', delta: 0, dev: 0, aggression: 0.5, rivalry: 60, meetings: 3, h2h: { won: 1, lost: 2 } } as never], licences: ['novice'], ...extra }
}

describe('storyline: structure', () => {
  it('has five acts, the named cast and authored beats and dilemmas', () => {
    expect(ACTS.map((a) => a.act)).toEqual([1, 2, 3, 4, 5])
    expect(STORY_CAST.engineer.name).toBe('Sam Hollis')
    expect(STORY_CAST.principal.name).toBeTruthy()
    expect(STORY_CAST.journalist.name).toBeTruthy()
    expect(BEATS.length).toBeGreaterThanOrEqual(20)
    for (const a of ACTS) expect(BEATS.filter((b) => b.act === a.act).length, 'act ' + a.act).toBeGreaterThanOrEqual(3)
    expect(new Set(BEATS.map((b) => b.id)).size).toBe(BEATS.length)
    expect(DILEMMAS.length).toBeGreaterThanOrEqual(7)
    for (const d of DILEMMAS) { expect(d.choices.length).toBeGreaterThanOrEqual(2); expect(d.choices.length).toBeLessThanOrEqual(3) }
  })
  it('acts follow real progress and never go backwards', () => {
    const f = storyFacts(fixtureCareer(0))
    expect(actFor(f)).toBe(1)
    expect(actFor({ ...f, races: 3 })).toBe(2)
    expect(actFor({ ...f, races: 6, licenceGrade: 2 })).toBe(2) // Clubman stays below the rival-feud act
    expect(actFor({ ...f, maxTier: 2 })).toBe(3)
    expect(actFor({ ...f, maxTier: 3, licenceGrade: 3 })).toBe(4)
    expect(actFor({ ...f, maxTier: 4 })).toBe(5)
  })
})

describe('storyline: advancing', () => {
  it('does nothing before the career starts', () => {
    const st = emptyCareer()
    expect(advanceStory(st, AT)).toBe(st)
  })
  it('a fresh career starts Act 1 and the first race brings a chapter and a story email', () => {
    const st = advanceStory(fixtureCareer(1), AT)
    const s = storyOf(st)
    expect(s.act).toBe(1)
    expect(s.seen.map((x) => x.id)).toContain('a1-first-race')
    expect(s.dilemmas['d1-approach']).toBeTruthy()
  })
  it('ignores FIXTURE results', () => {
    const st = fixtureCareer(5, {}, { fixture: true })
    expect(storyFacts(st).races).toBe(0)
    expect(storyOf(advanceStory(st, AT)).seen.map((x) => x.id)).not.toContain('a1-first-race')
  })
  it('older saves catch up quietly: earlier beats recorded, only the latest shown, past-act emails lapse', () => {
    const st = advanceStory(fixtureCareer(7, { licences: ['club'] }), AT)
    const s = storyOf(st)
    expect(s.act).toBe(2) // seven Clubman races stay in Act 2
    expect(s.pending.length).toBe(1)
    expect(s.seen.length).toBeGreaterThan(1)
    for (const id of Object.keys(s.dilemmas)) expect(DILEMMAS.find((d) => d.id === id)!.act).toBeLessThanOrEqual(2)
  })
  it('is idempotent: a second pass returns the same object', () => {
    const once = advanceStory(fixtureCareer(2), AT)
    expect(advanceStory(once, AT)).toBe(once)
  })
  it('the nemesis is a real roster rival, never invented', () => {
    expect(storyFacts(fixtureCareer(1)).nemesis?.name).toBe('FIXTURE Rival')
    expect(storyFacts({ ...fixtureCareer(1), rivalRoster: [] }).nemesis).toBeNull()
  })
  it('dismissing a beat removes it from the queue', () => {
    const st = advanceStory(fixtureCareer(1), AT)
    const id = storyOf(st).pending[0]
    expect(id).toBeTruthy()
    expect(storyOf(dismissStoryBeat(st, id)).pending).not.toContain(id)
  })
})

describe('storyline: dilemmas have real consequences', () => {
  const ledgerTx = (s: CareerState, a: number, l: string, r: string) => tx(s, a, 'bonus', l, r, AT)
  it('a choice sets flags and meters, and a storyline sponsor unlocks', () => {
    const st = advanceStory(fixtureCareer(1), AT)
    expect(() => signSponsor(st, 'telemetrix')).toThrow(/storyline deal/)
    const after = resolveDilemma(st, 'd1-approach', 'data', ledgerTx, AT)
    expect(hasStoryFlag(after, 'dataDriven')).toBe(true)
    expect(storyOf(after).meters.teamTrust).toBe(60)
    expect(signSponsor(after, 'telemetrix').sponsors.map((s) => s.id)).toContain('telemetrix')
  })
  it('credits go through the ledger with a story reference', () => {
    const st = advanceStory(fixtureCareer(3, { sponsors: [{ id: 'gridlock', since: AT, met: [] }] }), AT)
    expect(storyOf(st).dilemmas['d2-promo']).toBeTruthy()
    const after = resolveDilemma(st, 'd2-promo', 'promo', ledgerTx, AT)
    expect(after.credits).toBe(st.credits + 300)
    expect(after.ledger.at(-1)?.ref).toBe('story:d2-promo')
    expect(storyOf(after).meters.sponsorMorale).toBe(65)
  })
  it('cannot answer twice, before arrival, or with an unknown option', () => {
    const st = advanceStory(fixtureCareer(1), AT)
    const once = resolveDilemma(st, 'd1-approach', 'feel', ledgerTx, AT)
    expect(() => resolveDilemma(once, 'd1-approach', 'data', ledgerTx, AT)).toThrow(StoryError)
    expect(() => resolveDilemma(st, 'd1-approach', 'nope', ledgerTx, AT)).toThrow(StoryError)
    expect(() => resolveDilemma(st, 'd5-wager', 'x', ledgerTx, AT)).toThrow(StoryError)
  })
  it('sponsor morale of 75+ pays a 10% retainer bonus', () => {
    expect(moraleRetainerBonus({ story: { ...storyOf({}), meters: { teamTrust: 50, sponsorMorale: 80, rivalIntensity: 30, pressRep: 50 } } }, 1000)).toBe(100)
    expect(moraleRetainerBonus({}, 1000)).toBe(0)
  })
})

describe('storyline: saves and the UI summary', () => {
  it('repairs a damaged story block and keeps it through migrateCareer', () => {
    expect(storyOf({ story: { act: 9, seen: 'x', flags: { a: true, b: 'no' } } as never })).toMatchObject({ act: 1, seen: [], flags: { a: true } })
    const st = advanceStory(fixtureCareer(1), AT)
    expect(migrateCareer(JSON.parse(JSON.stringify(st))).story).toEqual(st.story)
  })
  it('summarises act, chapter, cast and open emails', () => {
    const sum = storySummary(advanceStory(fixtureCareer(1), AT))
    expect(sum.act.act).toBe(1)
    expect(sum.chapter).toBeGreaterThan(0)
    expect(sum.chapters).toBe(BEATS.filter((b) => b.act === 1).length)
    expect(sum.cast.map((c) => c.name)).toContain('Sam Hollis')
    expect(sum.open.map((d) => d.id)).toContain('d1-approach')
  })
})
