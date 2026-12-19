// v1.5 tracks & regions: length parsing, class / length / AI rules, regional series with progression and
// content-gated regions, travel country mapping, vanilla + modded calendar mixing, and the v3 save migration.
// Uses the real ui_track.json data of Liam's 66 installed AC layouts (tests/fixtures/laptop-ac-tracks.json).
import { describe, expect, it } from 'vitest'
import fixture from './fixtures/laptop-ac-tracks.json'
import { parseTrackLength } from '../src/shared/tracklib/length'
import { parseLengthString, trackKey, type TrackEntry } from '../src/shared/tracklib/library'
import {
  CAREER_VERSION, LONG_CIRCUIT_MIN_M, allCareerCars, SERIES, SHORT_CIRCUIT_MAX_M, STOCK_TRACKS, buildPool, buyCar, buyGarage, careerCarById, classRule, countryCode, emptyCareer, endSeason,
  inRegion, inferRegion, migrateCareer, mixCalendar, newSeason, poolForSeries, regionStatus, regionsDone, repairLockedRounds, rng, startCareer, suitableForSeries, travelBand,
  type CareerState, type PoolTrack, type RegionId, type SeriesId
} from '../src/shared/career'

// ── the laptop's installed tracks as scanner entries
const entries: TrackEntry[] = fixture.tracks.map((t) => {
  const len = parseTrackLength(t.length)
  return {
    key: trackKey('ac', t.folder, t.layout ?? undefined), sim: 'ac', name: t.name, folder: t.folder, layout: t.layout ?? undefined, source: t.kunos ? 'scanned' : 'mod',
    isMod: !t.kunos, author: t.author ?? undefined, lengthM: len.m, lengthRaw: len.raw, lengthSuspect: len.suspect ? len.note : undefined, country: t.country ?? undefined,
    tags: t.tags ?? undefined, description: t.description ?? undefined, pitboxes: parseInt(String(t.pitboxes ?? ''), 10) || undefined,
    aiLine: /^dm_/.test(t.folder) ? undefined : `${t.folder}/ai/fast_lane.ai`, aliases: []
  } as TrackEntry
})
const pool = buildPool(entries)
const installed = pool.filter((t) => t.sim === 'ac' && entries.some((e) => e.key === t.key))
const byKey = (k: string) => { const t = pool.find((x) => x.key === k || x.key === trackKey('ac', k.slice(3).split('/')[0], k.slice(3).split('/')[1])); if (!t) throw new Error(`no ${k}`); return t }

describe('track length parsing', () => {
  it('reads the formats AC authors actually write', () => {
    expect(parseTrackLength('5793m').m).toBe(5793)
    expect(parseTrackLength('5.793 km').m).toBe(5793)
    expect(parseTrackLength('3.602').m).toBe(3602) // Laguna Seca, km without a unit
    expect(parseTrackLength('5.880 m').m).toBe(5880) // Yorkshire Moors, thousands separator
    expect(parseTrackLength('24.766 m').m).toBe(24766) // Isle of Man
    expect(parseTrackLength('5163 m').m).toBe(5163)
    expect(parseTrackLength('8.35 km').m).toBe(8350)
    expect(parseTrackLength('50km').m).toBe(50000)
    expect(parseTrackLength('1/4 mile').m).toBe(402) // Ipswich oval
    expect(parseTrackLength('4,3 km').m).toBe(4300)
    expect(parseTrackLength(4655).m).toBe(4655)
  })
  it('flags lengths no real venue has, instead of using them', () => {
    for (const v of ['106042m', '752000m']) { const r = parseTrackLength(v); expect(r.m).toBeUndefined(); expect(r.suspect).toBe(true); expect(r.note).toMatch(/longer than any real venue/) }
    expect(parseTrackLength('12 m').suspect).toBe(true)
    expect(parseLengthString('752000m')).toBeUndefined()
  })
})

describe('pool: vanilla layouts and mods together', () => {
  it('keeps every stock Kunos / DLC layout and drops drag strips and the drift pad', () => {
    for (const k of ['ac:silverstone/international', 'ac:nordschleife/nordschleife', 'ac:barcelona/layout_gp', 'ac:highlands/layout_long', 'ac:silverstone1967'])
      expect(pool.some((t) => t.key === k && t.origin === 'stock'), k).toBe(true)
    expect(pool.some((t) => t.folder === 'ks_drag' || t.folder === 'drift')).toBe(false)
  })
  it('a Kunos+ add-on layout inside ks_highlands counts as a mod', () => {
    const lg = buildPool([...entries, { key: 'ac:highlands/layout_long_large_grid', sim: 'ac', name: 'Highlands Long Large Grid', folder: 'ks_highlands', layout: 'layout_long_large_grid', source: 'mod', isMod: true, author: 'Kunos+', lengthM: 12191, pitboxes: 43, aiLine: 'x', country: 'Scotland', tags: ['circuit'], aliases: [] }])
    const t = lg.find((x) => x.key === 'ac:highlands/layout_long_large_grid')!
    expect(t.origin).toBe('mod')
    expect(suitableForSeries(t, 'gt3').ok).toBe(true) // 12,191 m, recognised circuit (Highlands)
    expect(inRegion(t, 'british')).toBe(true)
  })
  it('length overrides fix a suspect length', () => {
    const glen = byKey('ac:glensheil')
    expect(glen.lengthSuspect).toMatch(/106 km/)
    expect(buildPool(entries, {}, { 'ac:glensheil': 10604 }).find((t) => t.key === 'ac:glensheil')).toMatchObject({ lengthM: 10604, lengthOverridden: true, lengthSuspect: undefined })
  })
})

describe('class rules (same for stock and mods)', () => {
  it('rally: street and rally roads only', () => {
    expect(suitableForSeries(byKey('ac:highforce/high_force'), 'rally').ok).toBe(true)
    expect(pool.some((t) => t.folder === 'dm_beehive_blast_f0122a81')).toBe(false) // Beehive Blast is retired from Apex
    expect(suitableForSeries(byKey('ac:trento-bondone'), 'rally').ok).toBe(true)
    expect(suitableForSeries(byKey('ac:silverstone/gp'), 'rally').ok).toBe(false)
    expect(suitableForSeries(byKey('ac:The Springs'), 'rally').ok).toBe(false)
  })
  it('clubman: street roads and circuits of any length, but needs an AI line', () => {
    for (const s of ['hothatch', 'vwclub', 'touring'] as SeriesId[]) {
      expect(suitableForSeries(byKey('ac:brands_hatch/indy'), s).ok).toBe(true) // short
      expect(suitableForSeries(byKey('ac:nurburgring/layout_sprint_a'), s).ok).toBe(true) // mid (3,629 m)
      expect(suitableForSeries(byKey('ac:silverstone/gp'), s).ok).toBe(true) // long
      expect(pool.some((t) => t.folder === 's2s_howdon_road_north_3d406fd3'), s).toBe(false) // North Tyneside stays off race calendars
      expect(pool.some((t) => t.folder === 'dm_beehive_blast_f0122a81'), s).toBe(false)
    }
  })
  it(`karts: kart tracks and short circuits up to ${SHORT_CIRCUIT_MAX_M} m`, () => {
    expect(suitableForSeries(byKey('ac:brands_hatch/indy'), 'kart').ok).toBe(true) // 1,929 m
    expect(suitableForSeries(byKey('ac:highlands/layout_short'), 'kart').ok).toBe(true) // 1,714 m
    expect(suitableForSeries(byKey('ac:silverstone/national'), 'kart').ok).toBe(true) // 2,639 m
    expect(suitableForSeries(byKey('ac:nurburgring/layout_sprint_a'), 'kart').ok).toBe(false) // 3,629 m
    expect(suitableForSeries(byKey('ac:tamworth_uk_streets'), 'kart').ok).toBe(false) // street, 905 m
  })
  it(`high power (GT4, GT3, formula, endurance): circuits of ${LONG_CIRCUIT_MIN_M} m or more; mid-length is Clubman only`, () => {
    for (const s of ['gt4', 'gt3', 'formula', 'endurance'] as SeriesId[]) {
      expect(suitableForSeries(byKey('ac:silverstone/gp'), s).ok).toBe(true)
      expect(suitableForSeries(byKey('ac:brands_hatch/gp'), s).ok).toBe(true) // 3,908 m
      expect(suitableForSeries(byKey('ac:The Springs'), s).ok).toBe(true) // mod circuit, 8,000 m, 36 pit boxes
      expect(suitableForSeries(byKey('ac:wales_uk'), s).ok).toBe(true) // mod circuit, 4,025 m
      const mid = suitableForSeries(byKey('ac:silverstone/international'), s)
      expect(mid.ok).toBe(false)
      expect(mid.reason).toMatch(/mid-length circuits are Clubman only/)
      expect(suitableForSeries(byKey('ac:brands_hatch/indy'), s).ok).toBe(false)
      expect(suitableForSeries(byKey('ac:isle_of_man'), s).ok).toBe(false) // road course
    }
  })
  it('an unknown or suspect length keeps a mod out of length-bound classes until the driver sets it', () => {
    const t: PoolTrack = { key: 'ac:x', sim: 'ac', name: 'Fictional Ring', type: 'gp', origin: 'mod', folder: 'x', tags: ['circuit'], pitboxes: 20, lengthSuspect: '"752000m" reads as 752 km' }
    expect(classRule(t, 'highpower').reason).toMatch(/Set it in Season setup/)
    expect(classRule({ ...t, lengthSuspect: undefined, lengthM: 5000 }, 'highpower').ok).toBe(true)
  })
})

describe('regions and travel', () => {
  it('normalises countries: every UK spelling is domestic', () => {
    for (const c of ['UK', 'United Kingdom', 'united kingdom', 'Great Britain', 'England', 'Scotland', 'Wales', 'GB', 'Leeds, England']) {
      expect(countryCode(c), c).toBe('GB')
      expect(travelBand(c)).toEqual({ band: 'domestic', nominal: false })
    }
    expect(countryCode('Isle of Man')).toBe('IM')
    expect(countryCode('U.S.A.')).toBe('US')
    expect(travelBand('Italy').band).toBe('europe')
    expect(travelBand('IT').band).toBe('europe')
    expect(travelBand('Japan').band).toBe('far')
    expect(travelBand(undefined).nominal).toBe(true)
  })
  it('British, European and International pools; unknown countries only go International', () => {
    expect(inRegion(byKey('ac:isle_of_man'), 'british')).toBe(true)
    expect(inRegion(byKey('ac:silverstone/gp'), 'british')).toBe(true)
    expect(inRegion(byKey('ac:monza'), 'british')).toBe(false)
    expect(inRegion(byKey('ac:monza'), 'european')).toBe(true)
    expect(inRegion(byKey('ac:laguna_seca'), 'international')).toBe(true)
    expect(inRegion({ country: undefined }, 'british')).toBe(false)
    expect(inRegion({ country: undefined }, 'international')).toBe(true)
  })
  it('progression British → European → International; Far East / Africa / Oceania open when their tracks are installed', () => {
    let s = regionStatus(new Set(), installed)
    const get = (id: RegionId) => s.find((x) => x.region.id === id)!
    expect(get('british').unlocked).toBe(true)
    expect(get('european').unlocked).toBe(false)
    expect(get('international').unlocked).toBe(false)
    expect(get('fareast').unlocked).toBe(false)
    expect(get('fareast').reason).toMatch(/Needs track packs/)
    s = regionStatus(new Set<RegionId>(['british']), installed)
    expect(get('european').unlocked).toBe(true)
    expect(get('international').unlocked).toBe(false)
    s = regionStatus(new Set<RegionId>(['british', 'european']), [...installed, { country: 'Japan' }, { country: 'JP' }])
    expect(get('international').unlocked).toBe(true)
    expect(get('fareast').unlocked).toBe(true)
    expect(get('oceania').unlocked).toBe(false)
  })
})

describe('calendars mix vanilla and modded tracks', () => {
  function career(carId: string): { st: CareerState; carUid: string } {
    let st = buyGarage({ ...startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), credits: 10_000_000, licences: ['club', 'national', 'international'] as never, inbox: { read: [], starred: [], archived: [], replies: {}, offers: { 'branch:hothatch-pro': { status: 'accepted', at: '2027-01-04T10:00:00Z' } } } }, 'workshop')
    st = buyCar(st, careerCarById(carId) ?? allCareerCars([]).find((c) => c.id === carId)!)
    return { st, carUid: st.cars[0].uid }
  }
  const series = (id: SeriesId) => SERIES.find((s) => s.id === id)!
  const cases: [SeriesId, string][] = [['hothatch', 'hh-abarth500'], ['rally', ''], ['gt3', '']]
  for (const [sid, carId0] of cases) {
    it(`a British ${sid} season draws on both stock and modded tracks, every seed`, () => {
      const tracks = poolForSeries(series(sid), installed, ['ac'], 'british').tracks
      expect(tracks.some((t) => t.origin === 'stock')).toBe(true)
      expect(tracks.some((t) => t.origin === 'mod')).toBe(true)
      const car = carId0 ? careerCarById(carId0)! : allCareerCars([]).find((c) => c.series === sid)!
      const { st, carUid } = career(car.id)
      for (let seed = 0; seed < 25; seed++) {
        const s = newSeason(st, { series: sid, car: car as never, carUid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-02-01', seed: `mix-${seed}`, region: 'british' })
        const season = s.seasons.at(-1)!
        expect(season.region).toBe('british')
        const origins = new Set(season.rounds.map((r) => r.track.origin))
        expect(origins.has('stock') && origins.has('mod'), `seed ${seed}: ${season.rounds.map((r) => r.track.name).join(', ')}`).toBe(true)
        expect(season.rounds.every((r) => inRegion(r.track, 'british') && suitableForSeries(r.track, sid).ok)).toBe(true)
      }
    })
  }
  it('Clubman calendars mix roads and circuits; no track repeats before all have been used', () => {
    const tracks = poolForSeries(series('hothatch'), installed, ['ac'], 'british').tracks
    const cal = mixCalendar(tracks, 8, rng('roads'))
    const kinds = new Set(cal.map((t) => (t.type === 'street' ? 'road' : 'circuit')))
    expect(kinds).toEqual(new Set(['road', 'circuit']))
    expect(new Set(cal.map((t) => t.key)).size).toBe(Math.min(8, tracks.length))
  })
  it('a region that is still locked cannot be entered; top 3 promotes', () => {
    const car = careerCarById('hh-abarth500')!
    const { st, carUid } = career(car.id)
    const tracks = poolForSeries(series('hothatch'), installed, ['ac'], 'european').tracks
    expect(() => newSeason(st, { series: 'hothatch', car, carUid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-02-01', region: 'european' })).toThrow(/locked/)
    let started = newSeason(st, { series: 'hothatch', car, carUid, tier: 1, tracks: poolForSeries(series('hothatch'), installed, ['ac'], 'british').tracks, fallback: false, level: 'semipro', startDate: '2027-02-01', region: 'british' })
    const s0 = started.seasons.at(-1)!
    started = { ...started, seasons: started.seasons.map((x) => x.id === s0.id ? { ...x, points: 100, rounds: x.rounds.map((r) => ({ ...r, status: 'done' as const, result: { position: 1, cleanLaps: 5, spreadOk: true, incidents: 0, cleanRun: 5, spread: 0.2, points: 25, prize: 0, bonuses: [], costs: 0, basis: 'ac-result' as const } })) } : x) }
    const done = endSeason(started, started.currentSeason!)
    expect(regionsDone(done).has('british')).toBe(true)
    expect(done.ladder?.region).toBe('european')
    expect(newSeason(done, { series: 'hothatch', car, carUid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-06-01', region: 'european' }).seasons.at(-1)!.region).toBe('european')
  })
  it('a locked season keeps its region when a round has to be swapped', () => {
    const car = careerCarById('hh-abarth500')!
    const { st, carUid } = career(car.id)
    const tracks = poolForSeries(series('hothatch'), installed, ['ac'], 'british').tracks
    const s = newSeason(st, { series: 'hothatch', car, carUid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-02-01', region: 'british' })
    const gone = s.seasons.at(-1)!.rounds[0].track.key
    const keys = new Set(installed.map((t) => t.key).filter((k) => k !== gone))
    const rep = repairLockedRounds(s, { installedTrackKeys: keys, pool: [...installed, ...STOCK_TRACKS.filter((t) => t.sim === 'ac')], now: new Date('2027-01-20') })
    expect(rep.swaps[0].to).toBeTruthy()
    expect(rep.state.seasons.at(-1)!.rounds.every((r) => inRegion(r.track, 'british'))).toBe(true)
  })
})

describe('save v3 migration', () => {
  it('backs-compatible: v2 seasons get a region from where they raced and length overrides start empty', () => {
    const v2 = { version: 2, started: true, credits: 100, ledger: [], seasons: [
      { id: 'season1', number: 1, series: 'hothatch', rounds: [{ track: { country: 'GB' } }, { track: { country: 'United Kingdom' } }, { track: { country: 'IT' } }], rivals: [], done: true, points: 0 },
      { id: 'season2', number: 2, series: 'gt3', rounds: [{ track: { country: 'IT' } }, { track: { country: 'BE' } }, { track: { country: 'DE' } }], rivals: [], done: false, points: 0 }
    ] }
    const st = migrateCareer(v2)
    expect(st.version).toBe(CAREER_VERSION)
    expect(CAREER_VERSION).toBe(3)
    expect(st.seasons.map((s) => s.region)).toEqual(['british', 'european'])
    expect(st.lengthOverrides).toEqual({})
    expect(st.credits).toBe(100)
    expect(inferRegion([{ track: { country: 'US' } }, { track: { country: 'GB' } }])).toBe('international')
    expect(migrateCareer({ ...v2, version: 3, lengthOverrides: { 'ac:glensheil': 10604, bad: -1 } }).lengthOverrides).toEqual({ 'ac:glensheil': 10604 })
  })
})

import { poolName } from '../src/shared/career/tracks'
describe('pool names', () => {
  it('drops a layout name that only repeats the track name', () => {
    expect(poolName('Highlands Drift Large Grid', 'Layout Drift Large Grid')).toBe('Highlands Drift Large Grid')
    expect(poolName('Thornton Park', 'Grade 2')).toBe('Thornton Park — Grade 2')
    expect(poolName('Silverstone', undefined)).toBe('Silverstone')
  })
})
