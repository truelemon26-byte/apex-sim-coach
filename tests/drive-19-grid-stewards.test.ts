import { describe, expect, it } from 'vitest'
import { CAREER_CARS, SERIES, classPool, juniorRoundModel, oneMakeSeries, balanceForSeries, FOUR_BY_FOUR_BOP, parseStewardLog, judgeRace, pointsMoves, contactMovesSum, applyStewards, emptyCareer, standings } from '../src/shared/career'
import type { CareerState } from '../src/shared/career/engine'

describe('drive-19 4x4 classes and Transit one-make', () => {
  it('splits the old 4x4 list and keeps uninstalled cars off the grid', () => {
    for (const id of ['offroad', 'pickup', 'suv', 'transit']) expect(SERIES.some((s) => s.id === id)).toBe(true)
    for (const series of ['offroad', 'pickup', 'suv'] as const) {
      expect(CAREER_CARS.filter((c) => c.series === series).length).toBeGreaterThanOrEqual(5)
    }
    const installed = [
      { id: 'gd_land_series_2a_lwb', skins: ['a'] },
      { id: 'jeep_cherokee1984', skins: ['a'] },
      { id: 'pb_defender_97', skins: ['a'] },
      { id: 'ks_porsche_cayenne', skins: ['a'] }
    ]
    const classic = classPool('offroad', CAREER_CARS, {}, installed)
    expect(classic).toEqual(['gd_land_series_2a_lwb', 'jeep_cherokee1984', 'pb_defender_97'])
    expect(classic).not.toContain('ask_jimnys')
    expect(classPool('suv', CAREER_CARS, {}, installed)).toContain('ks_porsche_cayenne')
    expect(classPool('pickup', CAREER_CARS, {}, installed)).toEqual([])
    expect(FOUR_BY_FOUR_BOP.filter((c) => !c.installed).every((c) => CAREER_CARS.find((x) => x.id === c.id)?.needsInstall)).toBe(true)
  })

  it('Transit rounds rotate the model and the grid is one-make', () => {
    expect(oneMakeSeries('transit')).toBe(true)
    const installed = ['ford_transit', 'Fox_Ford_Transit_', 'street_ford_transit_69']
    expect(juniorRoundModel('transit', 0, 'ford_transit', installed)).toBe('ford_transit')
    expect(juniorRoundModel('transit', 1, 'ford_transit', installed)).toBe('fox_ford_transit_')
    expect(balanceForSeries('pickup').tolerancePct).toBe(1.5)
    expect(balanceForSeries('pickup').equalisePlayer).toBe(true)
  })
})

describe('drive-19 stewards', () => {
  it('parses the collision log and ignores tiny taps and broken lines', () => {
    const log = [
      '{"t":12.5,"lap":2,"car":1,"other":0,"speedKmh":120,"otherSpeedKmh":90,"closingKmh":42,"offTrack":false,"otherOffTrack":false}',
      'not json',
      '{"t":13,"lap":2,"car":2,"other":3,"speedKmh":40,"otherSpeedKmh":38,"closingKmh":8}'
    ].join('\n')
    const events = parseStewardLog(log)
    expect(events).toHaveLength(2)
    const ruled = judgeRace(events, [])
    expect(ruled).toHaveLength(1)
    expect(ruled[0]).toMatchObject({ offender: 1, victim: 0, points: 3, kind: 'contact' })
  })

  it('calls an unsafe rejoin and a cut with no victim', () => {
    const ruled = judgeRace(
      [{ t: 20, lap: 3, car: 4, other: 2, speedKmh: 80, otherSpeedKmh: 100, closingKmh: 55, offTrack: true, otherOffTrack: false }],
      [{ car: 1, lap: 4, cuts: 2 }]
    )
    expect(ruled.find((o) => o.kind === 'rejoin')).toMatchObject({ offender: 4, victim: 2, points: 3 })
    expect(ruled.find((o) => o.kind === 'cut')).toMatchObject({ offender: 1, victim: null, points: 1 })
  })

  it('moves contact points from offender to victim and keeps the sum at 0', () => {
    const offences = judgeRace(
      [{ t: 8, lap: 1, car: 0, other: 1, speedKmh: 140, otherSpeedKmh: 110, closingKmh: 90, victimIncident: true }],
      []
    )
    const idFor = (car: number) => (car === 0 ? 'me' : car === 1 ? 'r1' : null)
    const moves = pointsMoves(offences, idFor)
    expect(moves.find((m) => m.id === 'me')?.delta).toBe(-5)
    expect(moves.find((m) => m.id === 'r1')?.delta).toBe(5)
    expect(contactMovesSum(moves, offences, idFor)).toBe(0)

    const st = emptyCareer()
    const season = {
      id: 's1', number: 1, series: 'hothatch' as const, carUid: 'c', tier: 1 as const, startDate: '2026-01-01', rounds: [{ id: 'r1', index: 1, track: { key: 't', sim: 'ac', name: 'T' }, date: '2026-01-01', fallback: false, status: 'done' as const }],
      rivals: [{ id: 'r1', name: 'Rival', pace: 1, cons: 1, colour: '#fff', points: 18 }], done: false, points: 25
    }
    const next = applyStewards({ ...st, seasons: [season] } as unknown as CareerState, 'r1', offences, idFor)
    expect(next.seasons[0].points).toBe(20)
    expect(next.seasons[0].rivals[0].points).toBe(23)
    expect(standings(next.seasons[0]).find((r) => r.id === 'me')?.penalty).toBe(-5)
    expect(next.penaltyLog).toHaveLength(1)
  })
})
