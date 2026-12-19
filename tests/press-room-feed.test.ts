import { describe, expect, it } from 'vitest'
import {
  STOCK_TRACKS, answerInterview, buildFeed, buyCar, buyGarage, careerCarById, emptyCareer, expireStaleInterviews,
  newSeason, pendingInterviews, postRaceDeadline, practiceDay, preRaceOpens, startCareer, tx,
  type CareerState
} from '../src/shared/career'

const abarth = careerCarById('hh-abarth500')!

function withSeason(): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  st = buyCar(tx(st, 100000, 'bonus', 'test funds'), abarth)
  return newSeason(st, { series: 'hothatch', car: abarth, carUid: st.cars[0].uid, tier: 1, tracks: STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club'), fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' } as Parameters<typeof newSeason>[1])
}

function settle(st: CareerState, i: number, pos: number): CareerState {
  const s = st.seasons[0]
  const rounds = s.rounds.map((r, k) => {
    if (k !== i) return r
    const rivals = s.rivals.map((rv, j) => { const p = j + 1 >= pos ? j + 2 : j + 1; return { id: rv.id, quali: p, race: p, position: p, points: Math.max(0, 26 - p * 2) } })
    return { ...r, status: 'done' as const, qualifying: { position: pos } as never, result: { position: pos, points: 26 - pos * 2, prize: 500, bonuses: [], costs: 0, basis: 'ac-result' as const, clean: true }, rivalResults: rivals }
  })
  return { ...st, seasons: [{ ...s, rounds, points: s.points + 26 - pos * 2 }, ...st.seasons.slice(1)] }
}

function onDay(st: CareerState, day: string): CareerState {
  return { ...st, calendar: { version: 1, date: day, scheduled: [], triggered: {}, reports: [], seeded: [] } }
}

describe('press room expiry', () => {
  it('keeps a post-race conference until the Friday of the next race weekend, then expires it with no penalty', () => {
    let st = settle(withSeason(), 0, 1)
    const season = st.seasons[0]
    const deadline = postRaceDeadline(season, season.rounds[0])
    expect(deadline).toBe(practiceDay(season.rounds[1].date))
    st = onDay(st, deadline)
    const iv = pendingInterviews(st).find((x) => x.id.startsWith('iv:'))
    expect(iv).toBeTruthy()
    const credits = st.credits
    const rep = st.reputation ?? 0
    const nextDay = new Date(Date.parse(deadline + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10)
    const expired = expireStaleInterviews(onDay(st, nextDay))
    expect(pendingInterviews(expired).some((x) => x.id === iv!.id)).toBe(false)
    expect(expired.interviews?.missed?.[iv!.id]?.status).toBe('expired')
    expect(expired.credits).toBe(credits)
    expect(expired.reputation ?? 0).toBe(rep)
  })

  it('expires a stale conference on load migration and records it as missed', () => {
    let st = settle(withSeason(), 0, 1)
    st = settle(st, 1, 2)
    const old = pendingInterviews(onDay(st, st.seasons[0].rounds[0].date.slice(0, 10))).find((x) => x.title.startsWith('P1'))
    expect(old).toBeTruthy()
    const later = new Date(Date.parse(practiceDay(st.seasons[0].rounds[2].date) + 'T00:00:00Z') + 86400000).toISOString().slice(0, 10)
    const migrated = expireStaleInterviews(onDay(st, later))
    expect(migrated.interviews?.missed?.[old!.id]?.status).toBe('expired')
    expect(migrated.interviews?.done[old!.id]).toBeUndefined()
    expect(migrated.credits).toBe(st.credits)
  })

  it('opens a pre-race media day on the Thursday before the weekend', () => {
    const st = onDay(withSeason(), preRaceOpens(withSeason().seasons[0].rounds[0]))
    const pre = pendingInterviews(st).find((x) => x.id.startsWith('ivpre:'))
    expect(pre).toBeTruthy()
    expect(pre!.tag).toBe('Pre-Race Media Day')
    expect(pre!.questions.length).toBe(3)
    expect(new Set(pre!.questions.map((q) => q.outlet)).size).toBeGreaterThan(0)
    for (const q of pre!.questions) expect(['Paddock Wire', 'Motorsport Gazette', 'Clubman Weekly', 'Late Braking Podcast']).toContain(q.outlet)
  })
})

describe('press room variety', () => {
  it('does not repeat a question id across the next conference in the window', () => {
    let st = settle(withSeason(), 0, 1)
    st = onDay(st, st.seasons[0].rounds[0].date.slice(0, 10))
    const first = pendingInterviews(st).find((x) => x.id.startsWith('iv:'))!
    const answers = Object.fromEntries(first.questions.map((q) => [q.id, q.answers[0].id]))
    st = answerInterview(st, first.id, answers, 'Liam Gate', '2027-02-01T00:00:00Z')
    st = settle(st, 1, 1)
    st = onDay(st, st.seasons[0].rounds[1].date.slice(0, 10))
    const second = pendingInterviews(st).find((x) => x.id.startsWith('iv:') && x.id.includes(st.seasons[0].rounds[1].id))!
    const overlap = second.questions.filter((q) => first.questions.some((p) => p.id === q.id))
    expect(overlap).toEqual([])
  })
})

describe('paddock feed name', () => {
  it('uses the player name instead of you or my driver', () => {
    let st = settle(withSeason(), 0, 1)
    st = settle(st, 1, 2)
    const posts = buildFeed(st, 'Liam Gate')
    const blob = posts.map((p) => `${p.text} ${p.card?.lines?.join(' ') ?? ''}`).join('\n')
    expect(blob).toContain('Liam Gate')
    expect(blob).not.toMatch(/\bmy driver\b/i)
    expect(blob).not.toMatch(/\bour driver is\b/i)
    expect(posts.some((p) => /\bYou\b/.test(p.text) || /\byou finish\b/i.test(p.text))).toBe(false)
  })
})
