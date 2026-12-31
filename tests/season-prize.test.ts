import { describe, expect, it } from 'vitest'
import {
  buyCar, buyGarage, careerCarById, championshipPrize, emptyCareer, endSeason, migrateCareer, newSeason, startCareer, STOCK_TRACKS,
  type CareerState
} from '../src/shared/career'

function season(tier: 1 | 2 | 3 | 4 = 1, series: 'hothatch' | 'formula' = 'hothatch'): CareerState {
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
  const car = series === 'formula' ? careerCarById('hh-abarth500')! : careerCarById('hh-abarth500')!
  st = buyCar(st, car)
  const tracks = STOCK_TRACKS.filter((t) => t.sim === 'ac' && t.type === 'club')
  st = newSeason(st, { series: 'hothatch', car, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  // The prize uses the season's own series and tier, so the test can set those without racing the ladder.
  st = { ...st, seasons: st.seasons.map((s) => ({ ...s, series, tier, points: 400, rivals: s.rivals.map((r) => ({ ...r, points: 10 })), rounds: s.rounds.map((r) => ({ ...r, status: 'done' as const, result: { position: 1, points: 25, prize: 1600, bonuses: [], costs: 0, basis: 'ac-result' as const } })) })) }
  return st
}

describe('championship prize pool', () => {
  it('scales with series and event tier, and pays less for second and third', () => {
    expect(championshipPrize('hothatch', 1, 1)).toBe(25000)
    expect(championshipPrize('hothatch', 1, 2)).toBe(13800)
    expect(championshipPrize('hothatch', 1, 3)).toBe(7500)
    expect(championshipPrize('hothatch', 1, 4)).toBe(0)
    expect(championshipPrize('formula', 4, 1)).toBeGreaterThan(championshipPrize('formula', 2, 1))
    expect(championshipPrize('formula', 2, 1)).toBeGreaterThan(championshipPrize('hothatch', 1, 1))
    expect(championshipPrize('endurance', 4, 1)).toBeGreaterThan(championshipPrize('gt3', 4, 1))
    expect(championshipPrize('kart', 1, 1)).toBeLessThan(championshipPrize('hothatch', 1, 1))
    expect(championshipPrize('club-honda', 1, 1)).toBe(championshipPrize('hothatch', 1, 1))
  })

  it('pays the title once at season end and does not pay again after a reload', () => {
    const st = season()
    const before = st.credits
    const ended = endSeason(st, st.seasons[0].id, '2027-11-01T10:00:00Z')
    const prize = championshipPrize('hothatch', 1, 1)
    expect(ended.credits).toBe(before + prize)
    expect(ended.seasons[0].championshipPrize).toEqual({ position: 1, amount: prize })
    expect(ended.ledger.at(-1)?.label).toMatch(/championship: P1/)
    expect(() => endSeason(ended, ended.seasons[0].id)).toThrow(/already finished/)
    const loaded = migrateCareer(JSON.parse(JSON.stringify(ended)))
    expect(loaded.credits).toBe(ended.credits)
    expect(loaded.seasons[0].championshipPrize?.amount).toBe(prize)
    expect(loaded.ledger.filter((x) => /championship: P1/.test(x.label))).toHaveLength(1)
  })

  it('a higher tier title pays more than the same series at Clubman', () => {
    const club = endSeason(season(1), season(1).seasons[0].id)
    const mastersState = season(4)
    const masters = endSeason(mastersState, mastersState.seasons[0].id)
    expect(masters.seasons[0].championshipPrize!.amount).toBeGreaterThan(club.seasons[0].championshipPrize!.amount)
  })
})
