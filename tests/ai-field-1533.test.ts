import { describe, expect, it } from 'vitest'
import {
  AI_MAX, AI_MIN, aiLevelFor, buyCar, buyGarage, careerCarById, emptyCareer, ensureRoster, fieldAiLevel, newSeason, playerLevel,
  RIVAL_NAMES, rivalTimes, rosterFor, rubberBand, scoredPace, startCareer, STOCK_TRACKS, type CareerState, type RivalProfile
} from '../src/shared/career'

const WALES_BEST = 123.916

function season(): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
  st = buyCar(st, careerCarById('hh-abarth500')!)
  const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
  st = newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  return ensureRoster(st, 'hothatch', RIVAL_NAMES.slice(0, 11))
}

function withResults(st: CareerState, positions: number[]): CareerState {
  const s = st.seasons[0]
  return {
    ...st,
    seasons: [{
      ...s,
      rounds: s.rounds.map((r, i) => i < positions.length ? { ...r, status: 'done' as const, result: { position: positions[i], points: 0, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' as const } } : r)
    }]
  }
}

describe('AI field clustered on the player', () => {
  it('keeps front, mid and back within a few AI points of the measured level', () => {
    const roster = rosterFor(season(), 'hothatch')
    const level = 86
    const lv = (band: RivalProfile['band']) => roster.filter((p) => p.band === band).map((p) => aiLevelFor(p, level, 's1r1'))
    const front = lv('front'), mid = lv('mid'), back = lv('back')
    expect(front.length).toBeGreaterThan(0)
    expect(Math.max(...front) - level).toBeLessThanOrEqual(3)
    expect(level - Math.min(...back)).toBeLessThanOrEqual(4)
    expect(Math.max(...front) - Math.min(...back)).toBeLessThanOrEqual(6)
    const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
    expect(avg(front)).toBeGreaterThan(avg(mid))
    expect(avg(mid)).toBeGreaterThan(avg(back))
    for (const p of roster) {
      const l = aiLevelFor(p, level, 's1r1')
      expect(l).toBeGreaterThanOrEqual(AI_MIN)
      expect(l).toBeLessThanOrEqual(AI_MAX)
    }
  })

  it('an old wide delta is scaled down instead of left 3s clear of the player', () => {
    const base = rosterFor(season(), 'hothatch')[0]
    const oldFront: RivalProfile = { ...base, band: 'front', delta: 6, dev: 0, prog: undefined }
    const oldBack: RivalProfile = { ...base, id: 'back', band: 'back', delta: -7, dev: 0, prog: undefined }
    const front = aiLevelFor(oldFront, 86, 'evt')
    const back = aiLevelFor(oldBack, 86, 'evt')
    // 2 AI points ≈ 1% of lap time. On the 123.916s Wales lap, 6 points would be about 3.7s.
    expect(front - 86).toBeLessThanOrEqual(3)
    expect(86 - back).toBeLessThanOrEqual(4)
    const seconds = (points: number) => (points / 2) / 100 * WALES_BEST
    expect(seconds(front - 86)).toBeLessThan(2)
    expect(seconds(86 - back)).toBeLessThan(2.6)
  })

  it('form changes the level a little and stays deterministic', () => {
    const p = rosterFor(season(), 'hothatch')[4]
    const a = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => aiLevelFor(p, 86, `e${i}`))
    expect(new Set(a).size).toBeGreaterThan(1)
    expect(aiLevelFor(p, 86, 'e1')).toBe(a[0])
    expect(Math.max(...a) - Math.min(...a)).toBeLessThanOrEqual(2)
  })

  it('practice and qualifying bests move the measured level, and a missing sample does not invent one', () => {
    expect(playerLevel(emptyCareer(), 84)).toMatchObject({ level: 84, samples: 0 })
    const st = season()
    const s = st.seasons[0]
    const round = s.rounds[0]
    const lap = (best: number) => ({ kind: 'practice' as const, laps: [], best, avg: best, spread: 0, invalid: 0, cleanRun: 1, total: best, at: '2027-01-05T10:00:00Z' })
    const slower: CareerState = {
      ...st,
      seasons: [{ ...s, rounds: [{ ...round, status: 'done', result: { position: 4, points: 0, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' }, reference: { lap: 100, source: 'practice', note: 'test' }, practice: lap(104), qualifying: { ...lap(103), kind: 'qualifying' } }, ...s.rounds.slice(1)] }]
    }
    const measured = playerLevel(slower, 84)
    expect(measured.samples).toBe(1)
    // 3% slower than the reference is 6 AI points on the app scale.
    expect(measured.level).toBeLessThan(84)
    expect(fieldAiLevel(slower, 1)).toBeLessThan(fieldAiLevel(st, 1) + 0.1)
  })

  it('a win streak raises the field and a losing streak lowers it', () => {
    const st = season()
    expect(rubberBand(st)).toBe(0)
    const wins = withResults(st, [1, 1, 1])
    const losses = withResults(st, [12, 11, 10])
    expect(rubberBand(wins)).toBe(1.5)
    expect(rubberBand(losses)).toBe(-1.5)
    expect(rubberBand(withResults(st, [1, 1, 1, 1, 1, 1]))).toBe(2)
    expect(fieldAiLevel(wins, 1)).toBeGreaterThan(fieldAiLevel(st, 1))
    expect(fieldAiLevel(losses, 1)).toBeLessThan(fieldAiLevel(st, 1))
    // A mid-pack finish breaks the streak.
    expect(rubberBand(withResults(st, [1, 1, 6]))).toBe(0)
  })

  it('new pace targets stay close, and an old wide season is squeezed when scored', () => {
    const st = season()
    const s = st.seasons[0]
    const paces = s.rivals.map((r) => r.pace)
    expect(Math.min(...paces)).toBeGreaterThan(0.986)
    expect(Math.max(...paces)).toBeLessThan(1.028)
    const times = rivalTimes(s, s.rounds[0], WALES_BEST, 1)
    const best = Math.min(...times.map((t) => t.quali))
    const worst = Math.max(...times.map((t) => t.quali))
    expect(WALES_BEST - best).toBeLessThan(2.5)
    expect(worst - WALES_BEST).toBeLessThan(3.5)

    const old = { ...s, rivals: s.rivals.map((r, i) => ({ ...r, pace: 0.975 + i * 0.007 })) }
    expect(scoredPace(old, 0.975)).toBeCloseTo(1 + (0.975 - 1) * 0.28, 5)
    const oldTimes = rivalTimes(old, old.rounds[0], WALES_BEST, 1)
    expect(WALES_BEST - Math.min(...oldTimes.map((t) => t.quali))).toBeLessThan(2.5)
    expect(Math.max(...oldTimes.map((t) => t.quali)) - WALES_BEST).toBeLessThan(3.5)
  })
})
