// v1.4.4: dynamic content (rescan diff, season lock + rollover, locked-round swap) and circuit-only classes.
import { describe, expect, it } from 'vitest'
import {
  STOCK_TRACKS, SERIES, allCareerCars, applyContentScan, buyCar, buyGarage, careerCarById, circuitVerdict, diffContent, emptyCareer, guessTrackType,
  newSeason, poolForSeries, repairLockedRounds, repickUnsuitableChallenges, restrictedClassOf, restrictionFor, startCareer, suitableForSeries, trackSuitable,
  CIRCUIT_ONLY_LABEL, type CareerState, type PoolTrack, type RivalChallenge, type SeriesId
} from '../src/shared/career'
import { STAGES, GATE_TESTS, challengeTrackOk } from '../src/shared/challenges'

const howdon: PoolTrack = { key: 'ac:s2s_howdon_road_north_3d406fd3', sim: 'ac', name: 'Howdon Road North', folder: 's2s_howdon_road_north_3d406fd3', type: 'street', origin: 'mod', lengthM: 60000, tags: ['road', 'point to point'], description: 'Public road through Tyneside' }
const mod = (folder: string, name: string, extra: Partial<PoolTrack> = {}): PoolTrack => ({ key: `ac:${folder}`, sim: 'ac', name, folder, type: 'gp', origin: 'mod', ...extra })
const acStock = STOCK_TRACKS.filter((t) => t.sim === 'ac')
const RESTRICTED: SeriesId[] = ['gt3', 'formula', 'kart', 'endurance']

describe('circuit-only classes', () => {
  it('rejects Howdon Road for circuit-only classes and for race calendars', () => {
    for (const s of RESTRICTED) { const v = suitableForSeries(howdon, s); expect(v.ok).toBe(false); expect(v.reason).toMatch(new RegExp(`^${CIRCUIT_ONLY_LABEL}`)) }
    for (const cls of ['gt', 'formula', 'junior-formula', 'kart', 'lemans'] as const) expect(trackSuitable(howdon, cls).ok).toBe(false)
    for (const s of ['hothatch', 'vwclub', 'touring', 'rally'] as SeriesId[]) expect(suitableForSeries(howdon, s).ok).toBe(false)
    // v1.5: GT4 is a high-power class — long circuits only
    expect(suitableForSeries(howdon, 'gt4').ok).toBe(false)
  })
  it('classifies cars by name: GT1–3, F1–F3, juniors, karts and every Le Mans class', () => {
    const cases: [string, string][] = [['Ferrari 488 GT3', 'gt'], ['Maserati MC12 GT1', 'gt'], ['Porsche 911 GT2 RSR', 'gt'], ['Formula 1 2022', 'formula'], ['Dallara F3', 'formula'], ['Tatuus F4', 'junior-formula'], ['Formula Ford 1600', 'junior-formula'],
      ['125cc shifter kart', 'kart'], ['Audi R18 LMP1', 'lemans'], ['Oreca 07 LMP2', 'lemans'], ['Ligier JS P320 LMP3', 'lemans'], ['Toyota GR010 Hypercar', 'lemans'], ['Porsche 963 LMDh', 'lemans'], ['Peugeot 9X8 LMH', 'lemans'], ['Sauber C9 Group C', 'lemans'], ['Ferrari 488 GTE', 'lemans'], ['Corvette C8.R GTLM', 'lemans']]
    for (const [n, c] of cases) expect(restrictedClassOf({ name: n }), n).toBe(c)
    for (const n of ['Abarth 500 EsseEsse', 'Porsche Cayman GT4 Clubsport', 'BMW M3 E30 Group A', 'Volkswagen Golf GTI']) expect(restrictedClassOf({ name: n }), n).toBeNull()
  })
  it('stock AC circuits and the curated allow-list pass; deny-words, drift layouts and ambiguous mods fail', () => {
    for (const t of acStock.filter((x) => x.type === 'gp' || x.type === 'club')) if (!/drift/i.test(t.key + t.name)) expect(circuitVerdict(t).circuit, t.name).toBe(true)
    expect(circuitVerdict(mod('rt_suzuka', 'Suzuka Circuit')).circuit).toBe(true)
    expect(circuitVerdict(mod('road_atlanta', 'Road Atlanta')).circuit).toBe(true)
    expect(circuitVerdict(mod('vir', 'VIR', { layout: 'full road course' })).circuit).toBe(true)
    for (const t of [mod('pk_akina_touge', 'Akina'), mod('shutoko_revival_project', 'Shutoko Revival'), mod('lake_louise_freeroam', 'Lake Louise'), mod('ebisu_drift', 'Ebisu Minami'), mod('rally_finland_stage', 'Ouninpohja'), mod('pacific_coast_highway', 'PCH'), mod('stelvio_pass', 'Stelvio'), mod('some_circuit_x', 'Some Place')])
      expect(circuitVerdict(t).circuit, t.name).toBe(false)
    // tags say circuit + a real pit lane → circuit; tags without pits → ambiguous → not a circuit
    expect(circuitVerdict(mod('fictional_ring', 'Fictional Ring', { tags: ['circuit', 'original'], pitboxes: 24 })).circuit).toBe(true)
    expect(circuitVerdict(mod('fictional_ring', 'Fictional Ring', { tags: ['circuit'], pitboxes: 4 })).circuit).toBe(false)
  })
  it('karts race only on kart circuits', () => {
    const kart = mod('kartodromo_lonato', 'Lonato', { type: 'kart' })
    expect(suitableForSeries(kart, 'kart').ok).toBe(true)
    expect(suitableForSeries(acStock.find((t) => t.type === 'gp')!, 'kart').ok).toBe(false)
    expect(suitableForSeries(kart, 'gt3').ok).toBe(false)
  })
  it('guessTrackType no longer calls a 60 km public-road mod a GP circuit', () => {
    expect(guessTrackType({ name: 'Howdon Road North', folder: 's2s_howdon_road_north_3d406fd3', lengthM: 60000 } as never)).toBe('street')
    expect(guessTrackType({ name: 'Usui Pass Touge', folder: 'usui_touge', lengthM: 5000 } as never)).toBe('hillclimb')
  })
  it('poolForSeries and newSeason keep circuit-only classes and North Tyneside off the calendar', () => {
    for (const s of RESTRICTED) { const ser = SERIES.find((x) => x.id === s)!; expect(poolForSeries(ser, [...acStock, howdon], ['ac']).tracks.some((t) => t.key === howdon.key)).toBe(false) }
    const hh = SERIES.find((x) => x.id === 'hothatch')!
    expect(poolForSeries(hh, [...acStock, howdon], ['ac']).tracks.some((t) => t.key === howdon.key)).toBe(false)
    const gt3car = allCareerCars([]).find((c) => c.series === 'gt3')!
    expect(restrictionFor('gt3', gt3car)).toBe('gt')
    let st = startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
    st = buyGarage({ ...st, credits: 10_000_000, licences: ['national', 'international', 'pro'] as never, inbox: { read: [], starred: [], archived: [], replies: {}, offers: { 'branch:hothatch-pro': { status: 'accepted', at: '2027-01-04T10:00:00Z' } } } }, 'workshop')
    st = buyCar(st, gt3car)
    expect(() => newSeason(st, { series: 'gt3', car: gt3car, carUid: st.cars[0].uid, tier: 1, tracks: [howdon], fallback: true, level: 'semipro', startDate: '2027-02-01' })).toThrow(/Circuit-only class/)
    const s2 = newSeason(st, { series: 'gt3', car: gt3car, carUid: st.cars[0].uid, tier: 1, tracks: [howdon, ...acStock.filter((t) => t.type === 'gp')], fallback: false, level: 'semipro', startDate: '2027-02-01' })
    expect(s2.seasons[0].rounds.every((r) => r.track.key !== howdon.key)).toBe(true)
  })
  it('re-picks a rival challenge track that doesn’t suit the class (or voids it and returns the stake)', () => {
    const base = { id: 'c1', rivalId: 'r', rivalName: 'Sam Price', series: 'gt3' as SeriesId, createdAt: '2027-01-01', expiresAt: '2027-02-01', format: 'hotlap', track: howdon, carUid: 'u1', carModel: 'ks_x', message: 'Beat me at Howdon Road North', status: 'accepted', stake: { kind: 'credits', amount: 500 } } as unknown as RivalChallenge
    const st = { ...emptyCareer(), credits: 1000, challenges: [base] } as CareerState
    const r = repickUnsuitableChallenges(st, [howdon, ...acStock])
    expect(r.changed).toHaveLength(1)
    expect(suitableForSeries(r.state.challenges[0].track, 'gt3').ok).toBe(true)
    expect(r.state.challenges[0].message).not.toMatch(/Howdon/)
    const v = repickUnsuitableChallenges(st, [howdon])
    expect(v.state.challenges[0].status).toBe('void')
    expect(v.state.credits).toBe(1500)
    expect(repickUnsuitableChallenges({ ...st, challenges: [{ ...base, series: 'hothatch' as SeriesId }] }, [howdon]).state.challenges[0].status).toBe('void')
  })
  it('every restricted-class challenge / time trial / Coach "next challenge" is at a recognised circuit', () => {
    const restricted = [...STAGES, ...GATE_TESTS].filter((s) => challengeTrackOk(s).restricted)
    expect(restricted.length).toBeGreaterThan(3)
    for (const s of restricted) expect(challengeTrackOk(s).ok, s.id).toBe(true)
    expect(challengeTrackOk({ car: { classes: ['gt3'], label: 'GT3' }, track: { card: 's2s-howdon-road-north', type: 'flowing' } } as never).ok).toBe(false)
  })
})

describe('dynamic content and season lock', () => {
  const NOW = new Date('2027-03-01T12:00:00Z')
  function career(): CareerState {
    let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
    st = buyCar(st, careerCarById('hh-abarth500')!)
    const tracks = acStock.filter((t) => t.type === 'club')
    return newSeason(st, { series: 'hothatch', car: careerCarById('hh-abarth500')!, carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  }
  const keys = (ts: PoolTrack[]) => new Set(ts.map((t) => t.key))
  it('first scan is a baseline; later scans list only what is new', () => {
    expect(diffContent(undefined, ['a'], ['t1'])).toEqual({ newCars: [], newTracks: [], removedCars: [], removedTracks: [] })
    expect(diffContent({ cars: ['a'], tracks: ['t1'], at: '' }, ['a', 'b'], ['t2'])).toEqual({ newCars: ['b'], newTracks: ['t2'], removedCars: [], removedTracks: ['t1'] })
  })
  it('a track installed mid-season rolls over to next season; the locked calendar is untouched', () => {
    let st = career()
    const before = JSON.stringify(st.seasons[0].rounds)
    st = applyContentScan(st, { cars: [], tracks: acStock, installedTrackKeys: keys(acStock), pool: acStock, now: NOW }).state
    const all = [...acStock, howdon]
    const r = applyContentScan(st, { cars: [{ id: 'ks_new_car', name: 'New Car' }], tracks: all, installedTrackKeys: keys(all), pool: all, now: NOW })
    expect(r.notice!.newTracks[0].line).toMatch(/^Howdon Road North joins the calendar pool from Season 2/)
    expect(r.notice!.newTracks[0].line).toMatch(/Not for circuit-only classes/)
    expect(r.notice!.newCars).toEqual([{ id: 'ks_new_car', name: 'New Car' }])
    expect(JSON.stringify(r.state.seasons[0].rounds)).toBe(before)
    expect(r.state.contentNotice?.seen).toBe(false)
  })
  it('with no season scheduled the new track is in the pool for the next calendar built', () => {
    let st = buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
    st = applyContentScan(st, { cars: [], tracks: acStock, installedTrackKeys: keys(acStock), pool: acStock, now: NOW }).state
    const r = applyContentScan(st, { cars: [], tracks: [...acStock, howdon], installedTrackKeys: keys([...acStock, howdon]), pool: [...acStock, howdon], now: NOW })
    expect(r.notice!.newTracks[0].line).toMatch(/joins the calendar pool from Season 1\./)
    const hh = SERIES.find((x) => x.id === 'hothatch')!
    expect(poolForSeries(hh, [...acStock, howdon], ['ac']).tracks.some((t) => t.key === howdon.key)).toBe(false)
  })
  it('swaps only the future round whose track was uninstalled, and says so', () => {
    const st = career()
    const rounds = st.seasons[0].rounds
    const gone = rounds[2].track.key
    const done = { ...st, seasons: [{ ...st.seasons[0], rounds: rounds.map((r, i) => (i === 0 ? { ...r, status: 'done' as const } : r)) }] }
    const installed = acStock.filter((t) => t.key !== gone)
    const r = repairLockedRounds(done, { installedTrackKeys: keys(installed), pool: acStock, now: NOW })
    const swappedIdx = r.state.seasons[0].rounds.map((x, i) => (x.track.key !== rounds[i].track.key ? i : -1)).filter((i) => i >= 0)
    expect(swappedIdx.length).toBe(rounds.filter((x, i) => i > 0 && x.track.key === gone).length)
    expect(swappedIdx).toContain(2)
    for (const i of swappedIdx) { const x = r.state.seasons[0].rounds[i]; expect(x.swappedFrom?.reason).toMatch(/no longer installed/); expect(installed.some((t) => t.key === x.track.key)).toBe(true) }
    expect(r.swaps[0].reason).toMatch(/no longer installed/)
    // a completed round at the uninstalled track is history and never changes
    const doneGone = { ...done, seasons: [{ ...done.seasons[0], rounds: done.seasons[0].rounds.map((x, i) => (i === 2 ? { ...x, status: 'done' as const } : x)) }] }
    expect(repairLockedRounds(doneGone, { installedTrackKeys: keys(installed), pool: acStock, now: NOW }).state.seasons[0].rounds[2].track.key).toBe(gone)
  })
  it('does not treat everything as uninstalled when the AC scan found nothing', () => {
    const st = career()
    const r = repairLockedRounds(st, { installedTrackKeys: new Set(), pool: acStock, scannedSims: new Set(), now: NOW })
    expect(r.swaps).toHaveLength(0)
  })
  it('flags an uninstalled season car once, without touching the calendar', () => {
    let st = career()
    st = applyContentScan(st, { cars: [], tracks: acStock, installedTrackKeys: keys(acStock), pool: acStock, now: NOW }).state
    const r = applyContentScan(st, { cars: [], tracks: acStock, installedTrackKeys: keys(acStock), pool: acStock, now: NOW, seasonCarMissing: 'Abarth 500 EsseEsse (abarth500)' })
    expect(r.notice?.carMissing).toMatch(/Abarth/)
    expect(JSON.stringify(r.state.seasons)).toBe(JSON.stringify(st.seasons))
    expect(applyContentScan(r.state, { cars: [], tracks: acStock, installedTrackKeys: keys(acStock), pool: acStock, now: NOW, seasonCarMissing: 'Abarth 500 EsseEsse (abarth500)' }).notice).toBeNull()
  })
})
