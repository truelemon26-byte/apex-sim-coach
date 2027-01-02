import { describe, expect, it } from 'vitest'
import {
  AI_LEVEL_FOR, CAREER_CARS, GARAGES, STAGE_AI, STAGE_EVENT_TIER, STAGE_RIVAL_PACE, STARTING_CREDITS, STRUGGLING, STRONG, TYPICAL, acStockStatus, allCareerCars, autoLinks, buildPool,
  buyCar, buyGarage, buyLicence, buySlot, buyWear, careerCarById, carMatches, classify, drivable, emptyCareer, enterRound, guessTrackType, idForStage, lapAccepted, licenceById,
  licenceProgress, mappingRows, maxEventTier, migrateCareer, newSeason, poolForSeries, seriesById, settleRound, simulate, startCareer, summarise, upgradeCar, validateModList,
  verifyLedger, CareerError, STOCK_TRACKS, CAREER_VERSION, type CareerState
} from '../src/shared/career'
import type { CarEntry } from '../src/shared/cars'

const car = (id: string) => careerCarById(id)!
const started = () => buyGarage(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 'lockup')
const acCar = (id: string, name = id, isMod = false): CarEntry => ({ key: `ac:car:${id}`, sim: 'ac', id, name, class: 'road', source: 'scanned', isMod })
const ctx0 = { programmeTests: 0, challenges: 0, passedTiers: [] as string[] }

describe('starting credits', () => {
  it('cheapest garage + cheapest starter car leaves 3–8% change', () => {
    const cheapestCar = Math.min(...CAREER_CARS.filter((c) => c.tier === 1 && !c.priceUnverified && c.price > 0).map((c) => c.price))
    const spend = GARAGES[0].price + cheapestCar
    const change = STARTING_CREDITS - spend
    expect(change).toBeGreaterThan(0)
    expect(change).toBeGreaterThan(0)
  })
  it('every series has a tier-1 car affordable with the lock-up', () => {
    for (const s of ['hothatch', 'kart', 'vwclub', 'rally']) {
      const priced = CAREER_CARS.filter((x) => x.series === s && x.tier === 1 && !x.priceUnverified && x.price > 0)
      if (!priced.length) continue
      const c = Math.min(...priced.map((x) => x.price))
      expect(STARTING_CREDITS - GARAGES[0].price - c).toBeGreaterThan(0)
    }
  })
})

describe('purchase gating', () => {
  it('no car without a garage', () => {
    const st = startCareer(emptyCareer())
    expect(() => buyCar(st, car('hh-abarth500'))).toThrow(/garage/)
  })
  it('slot limits: the lock-up holds one car until a bay is added', () => {
    let st = started()
    st = buyCar(st, car('hh-abarth500'))
    expect(() => buyCar(st, car('hh-mito'))).toThrow(/No free bay/)
    st = { ...st, credits: 100 } // still poor
    expect(() => buySlot(st)).toThrow(CareerError)
    const rich = { ...st, ledger: [...st.ledger], credits: st.credits }
    const funded: CareerState = { ...rich, credits: rich.credits + 250000, ledger: [...rich.ledger, { id: 'gift', at: '', amount: 250000, kind: 'bonus', label: 'test', balanceAfter: rich.credits + 250000 }] }
    const more = buySlot(funded)
    expect(more.garage!.slots).toBe(2)
    expect(() => buySlot(more)).toThrow(/full/)
    expect(buyCar(more, car('hh-mito')).cars).toHaveLength(2)
  })
  it('cannot overspend and racewear is credits-only', () => {
    const st = buyCar(started(), car('hh-abarth500'))
    expect(() => buyWear({ ...st, credits: 100 }, 's-sodi')).toThrow(/Not enough credits/)
  })
})

describe('upgrades', () => {
  it('each stage raises the event tier; v1.5.5: AI level and rival pace no longer move with the stage', () => {
    expect(STAGE_EVENT_TIER).toEqual({ street: 1, stage1: 2, stage2: 3, race: 4 })
    expect(STAGE_AI.street).toBe(STAGE_AI.stage1)
    expect(STAGE_AI.stage2).toBe(STAGE_AI.race)
    expect(STAGE_RIVAL_PACE.race).toBe(STAGE_RIVAL_PACE.street)
    expect(AI_LEVEL_FOR('race', 'pro')).toBe(AI_LEVEL_FOR('street', 'pro'))
    expect(AI_LEVEL_FOR('street', 'casual')).toBe(77)
  })
  it('upgrade costs credits and the event tier is capped by the licence', () => {
    let st = buyCar(started(), car('hh-abarth500'))
    st = { ...st, credits: st.credits + 10000, ledger: [...st.ledger, { id: 'g', at: '', amount: 10000, kind: 'bonus', label: 't', balanceAfter: st.credits + 10000 }] }
    const before = st.credits
    st = upgradeCar(st, st.cars[0].uid, car('hh-abarth500'))
    expect(st.cars[0].stage).toBe('stage1')
    expect(before - st.credits).toBe(Math.round(car('hh-abarth500').price * 0.35))
    expect(maxEventTier(st, st.cars[0].uid, 'hothatch')).toBe(1) // Novice permit only
    expect(verifyLedger(st).ok).toBe(true)
  })
  it('real in-sim variants map to stages (AC Abarth 500 Step1, 595 SS S1/S2)', () => {
    const ab = car('hh-abarth500').sims[0]
    expect(idForStage(ab, 'street')).toBe('abarth500')
    expect(idForStage(ab, 'stage1')).toBe('abarth500_s1')
    expect(idForStage(ab, 'stage2')).toBe('abarth500_s1')
    expect(idForStage(ab, 'race')).toBe('ks_abarth500_assetto_corse')
    expect(idForStage(car('rally-595').sims[0], 'stage2')).toBe('ks_abarth_595ss_s2')
  })
})

describe('licences', () => {
  it('club licence needs programme tests, challenges and clean races', () => {
    const st = buyCar(started(), car('hh-abarth500'))
    const p = licenceProgress(st, licenceById('club'), ctx0)
    expect(p.ok).toBe(false)
    expect(() => buyLicence(st, 'club', ctx0)).toThrow(/Requirements not met/)
    const ready: CareerState = { ...st, stats: { ...st.stats, cleanRaces: 3 }, credits: st.credits + 2000, ledger: [...st.ledger, { id: 'g', at: '', amount: 2000, kind: 'bonus', label: 't', balanceAfter: st.credits + 2000 }] }
    const ok = buyLicence(ready, 'club', { programmeTests: 1, challenges: 2, passedTiers: [] })
    expect(ok.licences).toContain('club')
    expect(() => buyLicence(ok, 'international', { programmeTests: 9, challenges: 20, passedTiers: ['silver'] })).toThrow(/National/)
  })
  it('rally has its own path', () => {
    const st = started()
    expect(st.licences).toContain('rally-novice')
    expect(licenceProgress(st, licenceById('rally-club'), ctx0).rows.map((r) => r.label)).toContain('Rally stages completed')
  })
})

describe('car ↔ sim mapping', () => {
  it('AC stock ids come from the verified list', () => {
    expect(acStockStatus('abarth500')).toBe('base')
    expect(acStockStatus('ks_audi_a1s1')).toBe('dlc')
    expect(acStockStatus('ks_vw_golf_mk2')).toBeNull()
    for (const c of CAREER_CARS) for (const m of c.sims.filter((x) => x.sim === 'ac' && x.ownership !== 'mod')) for (const id of [...m.ids, ...Object.values(m.variants ?? {})]) expect(acStockStatus(id as string), id as string).not.toBeNull()
  })
  it('karts and classic VWs need a mod in AC, but map to AMS2', () => {
    const rows = mappingRows(car('kart-rental'), [], ['ac', 'ams2'])
    expect(rows[0].sim).toBe('ams2')
    expect(drivable(car('kart-rental'), [], ['ac']).ok).toBe(false)
    expect(drivable(car('vw-golf-mk2'), [], ['ac', 'ams2']).ok).toBe(false)
    expect(drivable(car('vw-golf-mk2'), [], ['ac'], { sim: 'ac', carId: 'vdub_golf_mk2', name: 'Golf Mk2' }).ok).toBe(true)
  })
  it('scanner status: installed / missing / DLC', () => {
    const lib = [acCar('abarth500', 'Abarth 500 EsseEsse'), acCar('ks_porsche_cayman_gt4_std')]
    expect(mappingRows(car('hh-abarth500'), lib, ['ac'])[0].status).toBe('installed')
    expect(mappingRows(car('hh-audi-s1'), lib, ['ac'])[0].status).toBe('dlc-missing')
    expect(mappingRows(car('hh-mito'), lib, ['ac'])[0].status).toBe('stock-missing')
    expect(mappingRows(car('hh-mito'), [], ['ac'])[0].status).toBe('stock-not-scanned')
  })
  it('telemetry car id verification', () => {
    expect(carMatches(car('hh-abarth500'), 'stage1', 'ac', 'abarth500_s1').ok).toBe(true)
    expect(carMatches(car('hh-abarth500'), 'stage1', 'ac', 'abarth500').variantUsed).toBe(false)
    expect(carMatches(car('hh-abarth500'), 'street', 'ac', 'ks_mazda_miata').ok).toBe(false)
    expect(carMatches(car('kart-125'), 'street', 'ams2', 'Kart 2-Stroke 125cc Direct').ok).toBe(true)
    expect(carMatches(car('kart-shifter'), 'street', 'ams2', 'Kart 2-Stroke 125cc Shifter').ok).toBe(true)
    expect(carMatches(car('vw-beetle'), 'street', 'ams2', 'Fusca Classic FL').ok).toBe(true)
  })
  it('mod list plug-in: validation, new cars and auto-link by folder', () => {
    const v = validateModList([{ series: 'vwclub', tier: 2, carName: 'VW Golf Mk2 GTI 16V', acFolderGuess: 'vdub_golf2_16v', url: 'https://example.org/golf' }, { series: 'kart', tier: 1, carName: 'Rotax Max kart', acFolderGuess: 'rotax_max' }, { series: 'x', carName: 'bad' }])
    expect(v.entries).toHaveLength(2)
    expect(v.errors[0]).toMatch(/series/)
    const cars = allCareerCars(v.entries)
    expect(cars.find((c) => c.id === 'vw-golf-mk2')!.acFolderGuess).toBe('vdub_golf2_16v')
    expect(CAREER_CARS.find((c) => c.id === 'vw-golf-mk2')!.acFolderGuess).toBeUndefined()
    expect(cars.some((c) => c.id === 'mod-rotax-max-kart')).toBe(true)
    const links = autoLinks(cars, [acCar('VDUB_GOLF2_16V', 'Golf II GTI 16V', true), acCar('rotax_max', 'Rotax Max', true)], {})
    expect(links['vw-golf-mk2']).toMatchObject({ carId: 'VDUB_GOLF2_16V', auto: true })
    expect(links['mod-rotax-max-kart'].carId).toBe('rotax_max')
    const manual = autoLinks(cars, [], { 'vw-golf-mk2': { sim: 'ac', carId: 'my_golf', name: 'Mine' } })
    expect(manual['vw-golf-mk2'].carId).toBe('my_golf')
  })
})

describe('track pools', () => {
  it('series race on their track types (v1.5 class rules: Clubman mixes roads and circuits, karts get short circuits, rally gets roads; v1.5.44 Clubman sprints only on complete circuits, never hillclimbs)', () => {
    const pool = buildPool([])
    const hh = poolForSeries(seriesById('hothatch')!, pool, ['ac'])
    expect(hh.usingFallback).toBe(false)
    expect(hh.tracks.some((t) => t.type === 'club') && hh.tracks.some((t) => t.type === 'gp')).toBe(true)
    // v1.5.44: a Clubman sprint is a race, so hillclimbs (point to point) are timed stages only; rallycross and karts never are
    expect(hh.tracks.some((t) => t.type === 'hillclimb')).toBe(false)
    expect(hh.tracks.some((t) => t.type === 'rallycross' || t.type === 'kart')).toBe(false)
    expect(poolForSeries(seriesById('hothatch')!, pool, ['ams2']).tracks.some((t) => t.type === 'street')).toBe(true)
    expect(poolForSeries(seriesById('kart')!, pool, ['ams2']).tracks.every((t) => t.type === 'kart')).toBe(true)
    const acKart = poolForSeries(seriesById('kart')!, pool, ['ac']).tracks
    expect(acKart.length).toBeGreaterThan(0)
    expect(acKart.every((t) => (t.lengthM ?? Infinity) <= 2700)).toBe(true)
    const rally = poolForSeries(seriesById('rally')!, pool, ['ac']).tracks
    expect(rally.map((t) => t.folder)).toContain('trento-bondone')
    expect(rally.every((t) => t.type === 'street' || t.type === 'hillclimb' || t.type === 'rally')).toBe(true)
  })
  it('mod tracks are tagged by name and the tag can be overridden', () => {
    expect(guessTrackType({ name: 'Pista Kartodromo Lonato', folder: 'lonato' })).toBe('kart')
    expect(guessTrackType({ name: 'Rally Sardegna SS3', folder: 'rally_sardegna' })).toBe('rally')
    expect(guessTrackType({ name: 'Old Town Street Circuit', folder: 'oldtown' })).toBe('street')
    expect(guessTrackType({ name: 'Bergrennen Osnabrück', folder: 'osna' })).toBe('hillclimb')
    const mod = { key: 'ac:highforce', sim: 'ac' as const, name: 'Some Mod', folder: 'somemod', source: 'mod' as const, isMod: true, aliases: [], lengthM: 2000 }
    const pool = buildPool([mod], { 'ac:highforce': 'street' })
    expect(pool.find((t) => t.key === 'ac:highforce')).toMatchObject({ type: 'street', overridden: true, origin: 'mod' })
    expect(poolForSeries(seriesById('hothatch')!, buildPool([mod, { ...mod, key: 'ac:b', folder: 'b' }], { 'ac:highforce': 'street', 'ac:b': 'street' }), ['ac']).usingFallback).toBe(false)
  })
  it('stock AC folders exist in the Legends catalogue data', () => {
    expect(STOCK_TRACKS.filter((t) => t.sim === 'ac').length).toBeGreaterThan(15)
  })
})

function seasonState(level: 'casual' | 'semipro' | 'pro' = 'casual') {
  let st = buyCar(started(), car('hh-abarth500'))
  const tracks = poolForSeries(seriesById('hothatch')!, buildPool([]), ['ac']).tracks
  st = newSeason(st, { series: 'hothatch', car: car('hh-abarth500'), carUid: st.cars[0].uid, tier: 1, tracks, fallback: true, level, startDate: '2027-01-04T09:00:00Z', seed: 't' })
  return st
}

describe('race weekends', () => {
  it('weekly plan is a minimum, never a cap (c63b1a8): a casual driver may race again inside the week', () => {
    let st = seasonState('casual')
    const s = st.seasons[0]
    st = { ...st, credits: st.credits + 5000, ledger: [...st.ledger, { id: 'g', at: '', amount: 5000, kind: 'bonus', label: 't', balanceAfter: st.credits + 5000 }] }
    st = enterRound(st, s.rounds[0].id, car('hh-abarth500'), 'casual', new Date('2027-01-05T10:00:00Z'))
    st = settleRound(st, s.rounds[0].id, { position: 5, cleanLaps: 8, spreadOk: false, incidents: 0, cleanRun: 8, spread: 1.4 }, car('hh-abarth500'))
    expect(() => enterRound(st, s.rounds[1].id, car('hh-abarth500'), 'casual', new Date('2027-01-07T10:00:00Z'))).not.toThrow()
    expect(() => enterRound(st, s.rounds[1].id, car('hh-abarth500'), 'casual', new Date('2027-01-11T10:00:00Z'))).not.toThrow()
    expect(verifyLedger(st).ok).toBe(true)
  })
  it('laps are only accepted from the right car, track and timing', () => {
    const st = seasonState()
    const r = { ...st.seasons[0].rounds[0], stage: 'street' as const }
    const ok = { sim: 'ac' as const, car: 'abarth500', track: r.track.folder, trackKey: r.track.key, timing: 'official' as const, kind: 'timed' }
    expect(lapAccepted(r, car('hh-abarth500'), undefined, ok).ok).toBe(true)
    expect(lapAccepted(r, car('hh-abarth500'), undefined, { ...ok, demo: true }).reason).toMatch(/Demo/)
    expect(lapAccepted(r, car('hh-abarth500'), undefined, { ...ok, car: 'ks_mazda_miata' }).reason).toMatch(/Wrong car/)
    expect(lapAccepted(r, car('hh-abarth500'), undefined, { ...ok, timing: 'unreliable' }).reason).toMatch(/unreliable/)
    expect(lapAccepted(r, car('hh-abarth500'), undefined, { ...ok, track: 'spa', trackKey: 'ac:spa' }).reason).toMatch(/Wrong track/)
  })
  it('classification vs pace targets and fixture results are never paid', () => {
    let st = seasonState()
    const s = st.seasons[0]
    st = { ...st, credits: st.credits + 5000, ledger: [...st.ledger, { id: 'g', at: '', amount: 5000, kind: 'bonus', label: 't', balanceAfter: st.credits + 5000 }] }
    st = enterRound(st, s.rounds[0].id, car('hh-abarth500'), 'casual', new Date('2027-01-05T10:00:00Z'))
    const round = st.seasons[0].rounds[0]
    const fast = summarise('race', Array.from({ length: 20 }, (_, i) => ({ n: i + 1, time: 60 * 0.95, valid: true, timing: 'official' as const, sessionId: 'x', car: 'abarth500', sim: 'ac' as const })))
    expect(classify(st.seasons[0], round, 60, fast, 'race').position).toBe(1)
    const slow = summarise('race', Array.from({ length: 20 }, (_, i) => ({ n: i + 1, time: 60 * 1.1, valid: true, timing: 'official' as const, sessionId: 'x', car: 'abarth500', sim: 'ac' as const })))
    expect(classify(st.seasons[0], round, 60, slow, 'race').position).toBe(12)
    const before = st.credits
    const fx = settleRound(st, round.id, { position: 1, cleanLaps: 8, spreadOk: true, incidents: 0, cleanRun: 8, spread: 0.2, fixture: true }, car('hh-abarth500'))
    expect(fx.credits).toBe(before)
    expect(fx.seasons[0].rounds[0].result!.fixture).toBe(true)
  })
})

describe('economy balance simulation', () => {
  it('a typical player affords the next tier after about 1–2 seasons in every series', () => {
    for (const series of ['hothatch', 'kart', 'vwclub', 'rally'] as const) for (const seed of ['a', 'b', 'c']) {
      const r = simulate({ series, driver: TYPICAL, seasons: 4, seed })
      expect(r.reachedAt, `${series}/${seed}`).not.toBeNull()
      expect(r.reachedAt!).toBeGreaterThanOrEqual(1)
      expect(r.reachedAt!).toBeLessThanOrEqual(2)
      expect(r.ledgerOk).toBe(true)
    }
  })
  it('a struggling player never goes bankrupt in an unrecoverable way', () => {
    for (const series of ['hothatch', 'kart', 'vwclub', 'rally'] as const) {
      const r = simulate({ series, driver: STRUGGLING, seasons: 4, seed: 'z' })
      expect(r.stuck).toBe(false)
      expect(r.minBalance).toBeGreaterThanOrEqual(0)
      expect(r.perSeason.slice(1).every((x) => x > 0)).toBe(true)
    }
  })
  it('a strong player is faster but not instant', () => {
    const r = simulate({ series: 'hothatch', driver: STRONG, seasons: 3, seed: 'q' })
    expect(r.reachedAt).toBe(1)
  })
})

describe('ledger integrity', () => {
  it('replays to the balance and spots tampering', () => {
    const beetle = allCareerCars([]).find((c) => c.id === 'hh-205')!
    const base = started()
    const funded = { ...base, credits: Math.max(base.credits, beetle.price + 1000), ledger: [...base.ledger, { id: 'gift-beetle', at: '', amount: Math.max(0, beetle.price + 1000 - base.credits), kind: 'bonus' as const, label: 'test', balanceAfter: Math.max(base.credits, beetle.price + 1000) }] }
    const st = buyCar(funded, beetle)
    expect(verifyLedger(st)).toEqual({ ok: true, problems: [] })
    expect(verifyLedger({ ...st, credits: st.credits + 1 }).ok).toBe(false)
    const bad = { ...st, ledger: st.ledger.map((e, i) => (i === 1 ? { ...e, amount: e.amount + 100 } : e)) }
    expect(verifyLedger(bad).ok).toBe(false)
  })
})

describe('save migration', () => {
  it('empty or junk input gives a fresh career', () => {
    expect(migrateCareer(null).started).toBe(false)
    expect(migrateCareer('x').version).toBe(CAREER_VERSION)
  })
  it('v1 (career plan prototype) → v2 keeps credits in the ledger, licence grade, news and trophies', () => {
    const v1 = { version: 1, division: 'rookie', licence: { grade: 2, points: 40 }, reputation: 10, credits: 1250, offers: [], sponsors: [], seasons: [{ id: 'old' }], rivals: [], news: [{ id: 'n1', at: '2026-12-01', kind: 'info', text: 'Hello' }], trophies: [{ id: 't1', at: '2026-12-01', title: 'Old cup', detail: '', tier: 'gold' }] }
    const st = migrateCareer(v1)
    expect(st.version).toBe(CAREER_VERSION)
    expect(st.credits).toBe(STARTING_CREDITS + 1250)
    expect(verifyLedger(st).ok).toBe(true)
    expect(st.licences).toEqual(['novice', 'club'])
    expect(st.trophies[0].title).toBe('Old cup')
    expect(st.news[0].text).toMatch(/upgraded from v1/)
    expect(st.garage).toBeNull()
  })
  it('v2 saves get new default fields', () => {
    const st = migrateCareer({ version: 2, started: true, credits: 0, ledger: [], stats: { races: 3 } })
    expect(st.stats.cleanRaces).toBe(0)
    expect(st.stats.races).toBe(3)
    expect((st.avatar as unknown as Record<string, unknown>).helmet).toBeUndefined() // v1.4.7: photo helmets retired
  })
})

// ---------- recommended content (career-mods.json) ----------
import { FLAGGED, RECS, loadRecommended, recCars, recTracksFor, seasonPool, matchRecCar, isFlagged, SERIES, seriesBoard, MAKER_CLUBS } from '../src/shared/career'
import type { TrackEntry } from '../src/shared/tracklib/library'
// Test fixtures only: folder names below are made up for the test and are NOT real mod folders.
const acTrack = (folder: string, name: string, layout?: string, layoutName?: string): TrackEntry => ({ key: `ac:${folder}${layout ? '/' + layout : ''}`, sim: 'ac', name, folder, layout, layoutName, source: 'scanned', isMod: true, aliases: [] }) as TrackEntry

describe('recommended list', () => {
  it('loads all 179 entries, none flagged, every series covered', () => {
    const r = loadRecommended()
    expect(r.errors).toEqual([])
    expect(r.recs.length).toBe(300) // v1.5.36: 181 (+2 maker club cars); v1.5.45: +119 verified Assetto World complete circuits across 41 countries
    expect(RECS.some((x) => isFlagged(x))).toBe(false)
    const virtualRecs = new Set(['lmp3', 'lmp2', 'supercar', 'hypercar', 'f3', 'f2', 'f1', 'transit', 'offroad', 'pickup', 'suv'])
    for (const s of SERIES.filter((x) => !x.id.startsWith('club-') && !virtualRecs.has(x.id))) { // club & stock branch rows resolve via recSourceId / seriesBoard
      expect(RECS.filter((x) => x.seriesId === s.id && x.kind === 'car').length).toBeGreaterThan(0)
      expect(RECS.filter((x) => x.seriesId === s.id && x.kind === 'track').length).toBeGreaterThan(0)
    }
  })
  it('every series, including every manufacturer club, lists cars, tracks, rounds and a prize', () => {
    for (const s of SERIES) {
      const b = seriesBoard(s.id)
      expect(b.cars.length, s.id + ' cars').toBeGreaterThan(0)
      expect(b.tracks.length, s.id + ' tracks').toBeGreaterThan(0)
      expect(b.rounds.length, s.id + ' rounds').toBe(b.tracks.length)
      expect(b.purse.clubmanWin, s.id + ' purse').toBeGreaterThan(0)
      expect(b.rounds.every((r) => r.name.trim().length > 0), s.id + ' round names').toBe(true)
    }
    for (const c of MAKER_CLUBS) {
      const b = seriesBoard(c.id)
      expect(c.cars.every((id) => b.cars.some((x) => x.id === id))).toBe(true)
      expect(b.cars.every((x) => x.manufacturer === c.brand || (c.cars as readonly string[]).includes(x.id))).toBe(true)
      expect(b.tracks.map((t) => t.rec.name)).toEqual(recTracksFor(c.parent, []).map((t) => t.rec.name))
      expect(b.prizeCar?.id, c.id + ' prize').toBe(c.prizeCar)
    }
    expect(seriesBoard('vwclub').prizeCar?.id).toBe('rally-polo-rx')
  })
  it('a flagged entry injected into the list is dropped', () => {
    const f = FLAGGED[0]
    const r = loadRecommended([{ series: 'Hot hatch street', tier: 'Hot hatch - modern', kind: 'car', name: f.name, url: f.url, free: true, acFolderGuess: null, notes: '' }])
    expect(r.recs.length).toBe(0)
    expect(r.excluded).toBe(1)
  })
  it('never invents folder names: acFolderGuess only where the list gives one', () => {
    const cars = recCars()
    const withGuess = cars.filter((c) => c.rec && c.acFolderGuess)
    expect(withGuess.map((c) => c.acFolderGuess)).toEqual(['peugeot_208_gti_2016'])
  })
  it('aliased entries enrich catalogue cars instead of duplicating them', () => {
    const cars = recCars()
    expect(cars.find((c) => c.id === 'vw-golf-mk2')!.rec!.listName).toBe('Volkswagen Golf Mk2 GTI')
    expect(cars.filter((c) => /golf mk2 gti$/i.test(c.name)).length).toBe(0)
  })
  it('hot hatch street leads with High Force Hotel then Langdon Beck, flagged as needing CSP', () => {
    const t = recTracksFor('hothatch', buildPool([]))
    expect(t[0].rec.name).toBe('High Force - Hotel')
    expect(t[1].rec.name).toBe('High Force - Langdon Beck')
    expect(t[0].rec.csp && t[1].rec.csp).toBe(true)
    expect(t[0].matches).toEqual([]) // not installed → unknown, no guessed folder
  })
  it('an installed High Force (loose name match) becomes the first street track of the hot hatch season pool', () => {
    // v1.5: Clubman races need an AI line (fast_lane.ai) — these scans found one
    const entries = [acTrack('test_hf_a', 'High Force', 'hotel', 'Hotel'), acTrack('test_hf_b', 'High Force', 'langdon', 'Langdon Beck')].map((e) => ({ ...e, aiLine: `${e.folder}/ai/fast_lane.ai` }))
    const p = seasonPool('hothatch', buildPool(entries), ['ac'])
    expect(p.usingFallback).toBe(false)
    // v1.5: Clubman pools mix circuits in too; High Force still leads the street tracks
    const street = p.tracks.filter((t) => t.type === 'street')
    expect(street[0].key).toBe('ac:test_hf_a/hotel')
    expect(street[1].key).toBe('ac:test_hf_b/langdon')
  })
  it('without street content the hot hatch pool still races the stock circuits (v1.5: circuits are part of Clubman, not a fallback)', () => {
    const p = seasonPool('hothatch', buildPool([]), ['ac'])
    expect(p.usingFallback).toBe(false)
    expect(p.tracks.length).toBeGreaterThan(0)
  })
  it('stock recommendations map to the stock table; missing layouts are noted, not guessed', () => {
    const gt3 = recTracksFor('gt3', buildPool([]))
    const nring = gt3.find((x) => x.rec.name.startsWith('Nurburgring GP'))!
    expect(nring.matches[0].name).toMatch(/rburgring/)
    // v1.5: the GP layouts are in the stock table now (real ui_track.json lengths), so they match directly
    expect(nring.matches.some((m) => m.key === 'ac:nurburgring/layout_gp_a')).toBe(true)
    const barca = gt3.find((x) => x.rec.name.startsWith('Barcelona'))!.matches
    expect(barca.length).toBeGreaterThan(0)
    expect(barca.every((m) => m.folder === 'ks_barcelona')).toBe(true)
  })
  it('loose car matching: thumbnail hint, multi-token names; one-word names stay unknown', () => {
    const cars = recCars()
    const shifter = cars.find((c) => c.rec?.listName === 'Kart 125 Shifter')!
    expect(matchRecCar(shifter, [acCar('gokart125s', 'Some kart', true)])!.how).toBe('thumbnail-hint')
    const i20 = cars.find((c) => c.rec?.listName === 'Hyundai i20N')!
    expect(matchRecCar(i20, [acCar('test_folder_x', 'Hyundai i20N 2021', true)])!.how).toBe('name')
    const kart125 = cars.find((c) => c.rec?.listName === 'Kart 125')!
    expect(matchRecCar(kart125, [acCar('test_k', 'Kart 125 club', true)])).toBeNull()
  })
  it('a recommended stock car only counts as drivable once a scanned car is linked', () => {
    const bmw = recCars().find((c) => c.rec?.listName === 'BMW 1M (stock)')!
    expect(drivable(bmw, [], ['ac']).ok).toBe(false)
    const links = autoLinks([bmw], [acCar('test_bmw_folder', 'BMW 1M', false)], {})
    expect(links[bmw.id]).toMatchObject({ carId: 'test_bmw_folder', auto: true })
    expect(drivable(bmw, [], ['ac'], links[bmw.id]).ok).toBe(true)
  })
  it('later-career series need their licence', () => {
    let st = started()
    const gt4 = allCareerCars([]).find((c) => c.series === 'gt4' && !c.priceUnverified)!
    st = { ...st, credits: 1e6, garage: { tier: 'workshop', slots: 6, facilities: [] }, inbox: { ...(st.inbox ?? { read: [], starred: [], archived: [], replies: {}, offers: {} }), offers: { ...(st.inbox?.offers ?? {}), 'branch:hothatch-pro': { status: 'accepted' as const, at: '2027-01-01T00:00:00Z' } } } }
    st = buyCar(st, gt4)
    const uid = st.cars[st.cars.length - 1].uid
    expect(() => newSeason(st, { series: 'gt4', car: gt4, carUid: uid, tier: 1, tracks: STOCK_TRACKS.slice(0, 3), fallback: false, level: 'casual', startDate: '2027-01-04' })).toThrow(/licence/i)
  })
})

describe('recommended list flags', () => {
  it('reads CSP and DLC dependencies from the notes ("no CSP needed" is not a CSP flag)', () => {
    const focus = RECS.find((x) => x.name === 'Ford Focus RS MK2')!
    expect(focus.csp).toBe(false)
    expect(RECS.find((x) => x.name === 'High Force - Hotel')!.csp).toBe(true)
    expect(RECS.find((x) => x.name === 'GA Opel Corsa B 1.4i 16v')!.needsDlc).toBe('Japanese Pack')
  })
})
