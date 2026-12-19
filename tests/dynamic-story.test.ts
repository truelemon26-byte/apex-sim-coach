import { describe, expect, it } from 'vitest'
import {
  STOCK_TRACKS, advanceStory, buyCar, buyGarage, careerCarById, emptyCareer, newSeason, startCareer, storyBeats, storySummary, tx,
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
  it('does not jump to a fixed act while the driver is still in Clubman', () => {
    let st = settle(season(1), [4, 5, 3, 2, 6, 4])
    st = { ...st, licences: [...st.licences, 'club'] }
    const summary = storySummary(advanceStory(st))
    expect(summary.league).toBe('Clubman')
    expect(summary.complete).toBe(false)
    expect(summary.nextHint).not.toMatch(/Act \d of 5/)
    expect(JSON.stringify(summary)).not.toMatch(/Act 3 of 5/)
  })

  it('writes win, podium, rival battle, slump and promotion beats from results', () => {
    let st = settle(season(1), [1, 2, 7, 8, 9])
    const beats = storyBeats(st)
    expect(beats.some((b) => b.kind === 'win' && /Win at/.test(b.title))).toBe(true)
    expect(beats.some((b) => b.kind === 'podium')).toBe(true)
    expect(beats.some((b) => b.kind === 'battle' && !!b.rival)).toBe(true)
    expect(beats.some((b) => b.kind === 'slump')).toBe(true)
    const prev = st.seasons[0]
    const promoted = { ...st, seasons: [...st.seasons, { ...prev, id: 's2', number: 2, tier: 2 as const, startDate: '2027-06-01T10:00:00Z', done: false, rounds: prev.rounds.map((r) => ({ ...r, status: 'upcoming' as const, result: undefined })) }] }
    expect(storyBeats(promoted).some((b) => b.kind === 'promotion' && /Intermediate/.test(b.title))).toBe(true)
  })

  it('migrates an old act save and keeps the story open', () => {
    let st = settle(season(1), [1, 3])
    st = { ...st, story: { v: 1, act: 3, seen: [{ id: 'a3-nemesis', at: '2027-02-01T00:00:00Z' }], pending: ['a3-feud'], flags: {}, meters: {}, dilemmas: {} } as never }
    const migrated = advanceStory(st)
    expect((migrated.story as { v: number }).v).toBe(2)
    expect(migrated.story?.migratedFromActs).toBe(true)
    expect(migrated.story?.pending.some((id) => id.startsWith('a3-'))).toBe(false)
    expect(storySummary(migrated).complete).toBe(false)
    expect(storyBeats(migrated).some((b) => b.kind === 'win')).toBe(true)
  })
})
