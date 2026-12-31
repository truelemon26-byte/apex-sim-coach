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

  it('the season page renders tracks, rounds, standings, entry and prize, and the dealership does not', () => {
    const dealer = readFileSync(new URL('../src/renderer/src/pages/career/Dealer.tsx', import.meta.url), 'utf8')
    const board = readFileSync(new URL('../src/renderer/src/pages/career/SeriesBoard.tsx', import.meta.url), 'utf8')
    for (const id of ['series-tracks', 'series-rounds', 'series-standings', 'series-entry', 'series-prize']) {
      expect(board, id).toContain(`data-testid="${id}"`)
      expect(dealer, id).not.toContain(`data-testid="${id}"`)
    }
    expect(dealer).toContain('data-testid="series-cars"')
    expect(dealer).toContain('series-cars-empty')
    expect(board).toContain('series-tracks-empty')
    expect(board).toContain('series-standings-empty')
    expect(board).toContain('seriesBoard(')
  })
})
