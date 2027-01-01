// v1.5.12: every career series screen reads seriesBoard. An empty cars or tracks list fails here,
// including the manufacturer clubs, which have no rows of their own in career-mods.json.
import { describe, expect, it } from 'vitest'
import { MAKER_CLUBS, SERIES, seriesBoard } from '../src/shared/career'
import { readFileSync } from 'node:fs'

describe('series board', () => {
  it('lists cars, tracks, rounds and a purse for every series', () => {
    expect(SERIES.length).toBeGreaterThan(MAKER_CLUBS.length)
    for (const s of SERIES) {
      const b = seriesBoard(s.id)
      expect(b.cars.length, `${s.id} cars`).toBeGreaterThan(0)
      expect(b.tracks.length, `${s.id} tracks`).toBeGreaterThan(0)
      expect(b.rounds.length, `${s.id} rounds`).toBeGreaterThan(0)
      expect(b.purse.mastersWin).toBeGreaterThan(b.purse.clubmanWin)
    }
  })

  it('the dealership is a shop: car cards stay, and race-series panels are not on that screen', () => {
    const src = readFileSync(new URL('../src/renderer/src/pages/career/Dealer.tsx', import.meta.url), 'utf8')
    expect(src).toContain('data-testid="series-cars"')
    expect(src).toContain('series-cars-empty')
    expect(src).toContain('dealer-filters')
    for (const id of ['series-tracks', 'series-rounds', 'series-standings', 'series-entry', 'series-prize']) {
      expect(src, id).not.toContain(`data-testid="${id}"`)
    }
    const season = readFileSync(new URL('../src/renderer/src/pages/career/Season.tsx', import.meta.url), 'utf8')
    expect(season).toContain('eligibleCarsFor(')
    expect(season).toContain('planner-clock')
  })
})
