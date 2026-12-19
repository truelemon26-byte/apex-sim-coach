import { describe, expect, it } from 'vitest'
import {
  STOCK_TRACKS, advanceStory, buyCar, buyGarage, careerCarById, emptyCareer, newSeason, startCareer, storySummary, tx,
  type CareerState
} from '../src/shared/career'

const abarth = careerCarById('hh-abarth500')!

function season(tier: 1 | 2 | 3 | 4 = 1): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  st = buyCar(tx(st, 100000, 'bonus', 'test funds'), abarth)
  return newSeason(st, { series: 'hothatch', car: abarth, carUid: st.cars[0].uid, tier, tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club'), fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' } as Parameters<typeof newSeason>[1])
}

function settle(st: CareerState, results: number[]): CareerState {
  const s = st.seasons[st.seasons.length - 1]
  const rounds = s.rounds.map((r, i) => {
    if (i >= results.length) return r
    const pos = results[i]
    const rivals = s.rivals.map((rv, j) => ({ id: rv.id, quali: j + 1, race: j + 1, position: j + 1 >= pos ? j + 2 : j + 1, points: 10 }))
    return { ...r, status: 'done' as const, result: { position: pos, points: 10, prize: 100, bonuses: [], costs: 0, basis: 'ac-result' as const, clean: true }, rivalResults: rivals }
  })
  return { ...st, seasons: st.seasons.map((x) => (x.id === s.id ? { ...x, rounds } : x)) }
}

describe('dynamic story', () => {
  it('does not jump to the rival-feud act while the driver is still in Clubman', () => {
    let st = settle(season(1), [4, 5, 3, 2, 6, 4])
    st = { ...st, licences: [...st.licences, 'club'] }
    const summary = storySummary(advanceStory(st))
    expect(summary.act.act).toBeLessThan(3)
    expect(summary.nextHint).not.toMatch(/story is complete/i)
    expect(JSON.stringify(summary)).not.toMatch(/Act 3 of 5/)
  })

  it('moves the act with the league and keeps writing chapters after a promotion', () => {
    let st = settle(season(1), [1, 2, 7, 8, 9])
    st = advanceStory(st)
    expect(storySummary(st).act.act).toBeLessThan(3)
    const prev = st.seasons[0]
    const promoted = advanceStory({ ...st, seasons: [...st.seasons, { ...prev, id: 's2', number: 2, tier: 2 as const, startDate: '2027-06-01T10:00:00Z', done: false, rounds: prev.rounds.map((r) => ({ ...r, status: 'upcoming' as const, result: undefined })) }] })
    expect(storySummary(promoted).act.act).toBe(3)
    expect(storySummary(promoted).nextHint).not.toMatch(/story is complete/i)
  })

  it('repairs an old act save and keeps the story open', () => {
    let st = settle(season(1), [1, 3])
    st = { ...st, story: { v: 1, act: 3, seen: [{ id: 'a3-nemesis', at: '2027-02-01T00:00:00Z' }], pending: ['a3-feud'], flags: {}, meters: { teamTrust: 50, sponsorMorale: 50, rivalIntensity: 30, pressRep: 50 }, dilemmas: {} } }
    const migrated = advanceStory(st)
    expect(migrated.story?.act).toBeLessThan(3)
    expect(storySummary(migrated).nextHint).not.toMatch(/story is complete/i)
  })
})
