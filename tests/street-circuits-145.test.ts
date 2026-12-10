// v1.4.5: recognised FIA / championship street circuits (Monaco, Macau, Baku…) are eligible for circuit-only classes
// except karts; public-road maps (s2s_*, point-to-point, touge, freeroam, Howdon Road) stay excluded.
import { describe, expect, it } from 'vitest'
import {
  SERIES, STOCK_TRACKS, allCareerCars, circuitVerdict, poolForSeries, restrictedClassOf, seriesTypeFits, streetCircuitOf, suitableForSeries,
  type PoolTrack, type RestrictedClass, type SeriesId
} from '../src/shared/career'
import { STAGES, challengeTrackOk } from '../src/shared/challenges'

const mod = (folder: string, name: string, extra: Partial<PoolTrack> = {}): PoolTrack => ({ key: `ac:${folder}`, sim: 'ac', name, folder, type: 'street', origin: 'mod', ...extra })
const RESTRICTED: SeriesId[] = ['gt3', 'formula', 'endurance']
const CLASSES: RestrictedClass[] = ['gt', 'formula', 'junior-formula', 'lemans']

const street = [
  mod('monaco', 'Monaco'), mod('rt_monaco', 'RT Monaco'), mod('monaco_2017', 'Monte Carlo Street Circuit'), mod('mc', 'Circuit de Monaco'),
  mod('macau_guia', 'Macau Guia Circuit'), mod('macao', 'Macao'),
  mod('baku_city_circuit', 'Baku'), mod('marina_bay', 'Marina Bay Street Circuit'), mod('singapore_f1', 'Singapore'),
  mod('jeddah_corniche', 'Jeddah Corniche Circuit'), mod('long_beach', 'Long Beach'), mod('longbeach2019', 'Long Beach Grand Prix'),
  mod('adelaide_street_circuit', 'Adelaide'), mod('pau_ville', 'Circuit de Pau-Ville'), mod('las_vegas_strip', 'Las Vegas Strip Circuit'),
  mod('miami_international_autodrome', 'Miami'), mod('valencia_street', 'Valencia Street Circuit')
]

describe('recognised championship street circuits (v1.4.5)', () => {
  it('matches Monaco and the other street venues by folder, name or alias, including rt_monaco / Monte Carlo variants', () => {
    for (const t of street) { expect(streetCircuitOf(t), `${t.folder} / ${t.name}`).not.toBeNull(); expect(circuitVerdict(t).circuit, t.name).toBe(true) }
    expect(streetCircuitOf(mod('rt_monaco', 'RT Monaco'))!.id).toBe('monaco')
    expect(streetCircuitOf(mod('x', 'Monte-Carlo'))!.id).toBe('monaco')
  })
  it('allows them for GT, F1–F3, juniors and Le Mans classes, but not for karts', () => {
    for (const t of street) {
      for (const s of RESTRICTED) expect(suitableForSeries(t, s).ok, `${t.name} / ${s}`).toBe(true)
      for (const c of CLASSES) expect(circuitVerdict(t).circuit && c !== 'kart').toBe(true)
      expect(suitableForSeries(t, 'kart').ok, t.name).toBe(false)
    }
  })
  it('keeps public-road maps excluded even when a city name appears', () => {
    const roads = [
      mod('s2s_howdon_road_north_3d406fd3', 'Howdon Road North'), mod('s2s_monaco_coast', 'Monaco Coast Road'),
      mod('baku_freeroam', 'Baku Freeroam'), mod('miami_p2p', 'Miami Point to Point'), mod('touge_singapore', 'Singapore Touge'),
      mod('shutoko_revival', 'Shutoko'), mod('drift_long_beach', 'Long Beach Drift')
    ]
    for (const t of roads) {
      expect(streetCircuitOf(t), t.folder).toBeNull()
      for (const s of [...RESTRICTED, 'kart' as SeriesId]) expect(suitableForSeries(t, s).ok, `${t.folder} / ${s}`).toBe(false)
    }
  })
  it('Pau-Arnos is a permanent circuit, not the Pau street circuit; ambiguous mods stay non-circuits', () => {
    expect(streetCircuitOf(mod('pau_arnos', 'Pau-Arnos', { type: 'gp' }))).toBeNull()
    expect(circuitVerdict(mod('pau_arnos', 'Pau-Arnos', { type: 'gp' })).circuit).toBe(true)
    expect(circuitVerdict(mod('some_place_x', 'Some Place', { type: 'gp' })).circuit).toBe(false)
  })
  it('a street-typed Monaco enters the GP pool of circuit-only series (not karts) and stays available to hot hatches', () => {
    const monaco = mod('rt_monaco', 'RT Monaco')
    for (const id of RESTRICTED) { const ser = SERIES.find((s) => s.id === id)!; expect(poolForSeries(ser, [...STOCK_TRACKS, monaco], ['ac']).tracks.some((t) => t.key === monaco.key), id).toBe(true); expect(seriesTypeFits(monaco, ser)).toBe(true) }
    expect(seriesTypeFits(monaco, SERIES.find((s) => s.id === 'kart')!)).toBe(false)
    expect(poolForSeries(SERIES.find((s) => s.id === 'hothatch')!, [...STOCK_TRACKS, monaco], ['ac']).tracks.some((t) => t.key === monaco.key)).toBe(true)
  })
  it('class detection unchanged: F3 / GT3 / LMP cars are still circuit-only', () => {
    expect(restrictedClassOf({ name: 'Dallara F3' })).toBe('formula')
    expect(restrictedClassOf({ name: 'Ferrari 488 GT3' })).toBe('gt')
    expect(allCareerCars([]).length).toBeGreaterThan(5)
  })
  it('time-trial / challenge stages are unaffected (all restricted stages still at recognised circuits)', () => {
    for (const s of STAGES.filter((x) => challengeTrackOk(x).restricted)) expect(challengeTrackOk(s).ok, s.id).toBe(true)
  })
})
