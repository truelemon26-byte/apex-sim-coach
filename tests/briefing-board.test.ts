import { describe, expect, it } from 'vitest'
import { briefingBoard, careerCarById, classDifficultySeries, STOCK_TRACKS, type CareerState, type PoolTrack, type Round, type Season } from '../src/shared/career'

const magione = STOCK_TRACKS.find((t) => t.folder === 'magione')!
const street: PoolTrack = { key: 'ac:mod_tamworth', sim: 'ac', name: 'Tamworth UK Streets', type: 'street', country: 'GB', lengthM: 1800, origin: 'mod', folder: 'mod_tamworth', ai: true }

const season = (series: Season['series']): Season => ({
  id: 's1', series, tier: 1, number: 1, carUid: 'c1', rivals: [], rounds: [], done: false, points: 0, startDate: '2027-05-01'
})

const round = (id: string, index: number, track: PoolTrack): Round => ({ id, index, track, status: 'entered' } as Round)

describe('visual briefing board', () => {
  it('turns a circuit weekend into format, pace and setup facts', () => {
    const car = careerCarById('hh-abarth500')!
    const r = round('s1r1', 6, magione)
    const board = briefingBoard({
      season: season('hothatch'), round: r, car, stage: 'stage2', level: 'semipro',
      ref: { lap: 108.857, source: 'record', note: 'Estimate' },
      hasEngineer: true, hasCodriver: false, practiceMin: 25, qualifyingMin: 25,
      setup: [{ title: 'Tyre pressures', direction: 'Get hot pressures into the window.' }]
    })
    expect(board.format).toBe('circuit')
    expect(board.practiceMin).toBe(25)
    expect(board.raceLaps).toBeGreaterThan(1)
    expect(board.fastest).toBeCloseTo(108.857 * 0.975, 3)
    expect(board.slowest).toBeCloseTo(108.857 * 1.05, 3)
    expect(board.setupSystems).toContain('differential')
    expect(board.setupTips).toHaveLength(1)
  })

  it('marks a street round as a one-lap sprint and a rally as timed stages', () => {
    const car = careerCarById('hh-abarth500')!
    const sprint = briefingBoard({ season: season('hothatch'), round: round('s1r2', 2, street), car, stage: 'street', level: 'semipro', ref: null, hasEngineer: false, hasCodriver: false })
    expect(sprint.format).toBe('sprint')
    expect(sprint.raceLaps).toBe(1)
    const rallyCar = careerCarById('rally-595')!
    const rally = briefingBoard({ season: season('rally'), round: round('s1r3', 1, street), car: rallyCar, stage: 'street', level: 'semipro', ref: null, hasEngineer: false, hasCodriver: false })
    expect(rally.format).toBe('rally')
    expect(rally.invalidSec).toBe(10)
    expect(rally.stages).toBeGreaterThan(0)
  })
})

describe('class difficulty chart series', () => {
  it('starts at the try-out and ends on the class level being raced', () => {
    const st = {
      aiProfile: {
        level: 91, aggression: 30, base: 81, source: 'tryout', updatedAt: '',
        history: [
          { at: '', roundId: 's1r2', delta: 1, level: 82, reason: 'up' },
          { at: '', roundId: 's2r5', delta: 6, level: 91, reason: 'catch-up', series: 'hothatch' }
        ],
        classes: { hothatch: { level: 91, trim: 0, locked: false, races: 2, proposals: [], note: 'Hot Hatch AI 91.', source: 'tryout' } }
      }
    } as unknown as CareerState
    const pts = classDifficultySeries(st, 'hothatch')
    expect(pts[0]).toMatchObject({ label: 'Try-out', level: 81 })
    expect(pts.map((p) => p.level)).toContain(82)
    expect(pts[pts.length - 1].level).toBe(91)
  })
})
