// v1.5.45 Two-Branch Career Progression Ladder (Smokey t578u):
//   • Hot Hatch → Clubman/Manufacturer Supercar & Hypercar + GT (GT4, GT3)
//   • Karting → F3 → F2 → F1
//   • National (Home) + European + International P1 championship wins + Team Offer required on each branch
//   • Strict branch independence, non-P1 rejection, Rally/VW Club ungated, legacy save compatibility, verified AC stock cars.
import { describe, expect, it } from 'vitest'
import {
  AC_STOCK_BASE, AC_STOCK_DLC, BRANCH_OFFERS, CAREER_CARS, MAKER_CLUBS, SERIES, STOCK_TRACKS,
  acceptBranchOffer, allCareerCars, branchOfferStatus, branchSummary, buildInbox, buyCar, buyGarage,
  careerCarById, declineBranchOffer, emptyCareer, endSeason, enterRound, ladderRegionForSeries, newSeason,
  pendingBranchOffers, poolForSeries, reopenBranchOffer, seriesById, seriesGate, seriesWinsByLevel,
  settleRound, startCareer, type CareerState, type PoolTrack, type RegionId, type SeriesId
} from '../src/shared/career'

const AT = '2027-01-04T10:00:00Z'

const TEST_TRACKS: PoolTrack[] = [
  // British (National)
  { key: 'ac:brands_indy', folder: 'brands_indy', sim: 'ac', name: 'Brands Hatch Indy', type: 'club', origin: 'stock', lengthM: 1929, country: 'GB', pitboxes: 24 },
  { key: 'ac:silverstone_gp', folder: 'silverstone_gp', sim: 'ac', name: 'Silverstone GP', type: 'gp', origin: 'stock', lengthM: 5891, country: 'GB', pitboxes: 24 },
  { key: 'ac:donington_gp', folder: 'donington_gp', sim: 'ac', name: 'Donington GP', type: 'gp', origin: 'mod', lengthM: 4020, country: 'GB', pitboxes: 24 },
  { key: 'ac:uk_kart', folder: 'uk_kart', sim: 'ac', name: 'PF International Kart', type: 'kart', origin: 'mod', lengthM: 1382, country: 'GB', pitboxes: 24 },
  // European
  { key: 'ac:monza', folder: 'monza', sim: 'ac', name: 'Monza', type: 'gp', origin: 'stock', lengthM: 5793, country: 'IT', pitboxes: 24 },
  { key: 'ac:spa', folder: 'spa', sim: 'ac', name: 'Spa-Francorchamps', type: 'gp', origin: 'stock', lengthM: 7004, country: 'BE', pitboxes: 24 },
  { key: 'ac:eu_kart', folder: 'eu_kart', sim: 'ac', name: 'Lonato South Garda Kart', type: 'kart', origin: 'mod', lengthM: 1200, country: 'IT', pitboxes: 24 },
  // International (non-EU / global)
  { key: 'ac:suzuka', folder: 'suzuka', sim: 'ac', name: 'Suzuka GP', type: 'gp', origin: 'mod', lengthM: 5807, country: 'JP', pitboxes: 24 },
  { key: 'ac:laguna', folder: 'laguna', sim: 'ac', name: 'Laguna Seca', type: 'gp', origin: 'stock', lengthM: 3602, country: 'US', pitboxes: 24 },
  { key: 'ac:interlagos', folder: 'interlagos', sim: 'ac', name: 'Interlagos', type: 'gp', origin: 'mod', lengthM: 4309, country: 'BR', pitboxes: 24 },
  { key: 'ac:intl_kart', folder: 'intl_kart', sim: 'ac', name: 'Suzuka South Kart', type: 'kart', origin: 'mod', lengthM: 1264, country: 'JP', pitboxes: 24 }
]

function baseCareer(): CareerState {
  let st = startCareer(emptyCareer(), AT)
  st = { ...st, credits: 5_000_000, licences: ['novice', 'club', 'national', 'international', 'rally-novice'] }
  st = buyGarage(st, 'compound')
  return st
}

/** Run a full season of `seriesId` in `region` and finish at `finishPos` (1 = P1 champion, 2 = P2, etc.). */
function runSeason(st: CareerState, seriesId: SeriesId, carId: string, region: RegionId, finishPos: number, startDate: string): CareerState {
  const catalog = allCareerCars([])
  const car = careerCarById(carId) ?? catalog.find((c) => c.id === carId)!
  let cur = st
  let owned = cur.cars.find((c) => c.carId === car.id)
  if (!owned) {
    // Unverified prices cannot be purchased. Season tests still need the car in the garage.
    if (car.priceUnverified) {
      const uid = `test-${car.id}`
      cur = { ...cur, cars: [...cur.cars, { uid, carId: car.id, stage: 'street', livery: null, skins: [], activeSkin: null, boughtAt: '2027-01-01T00:00:00Z', spent: 0, events: 0 }] }
    } else cur = buyCar(cur, car)
    owned = cur.cars.find((c) => c.carId === car.id)!
  }
  const ser = seriesById(seriesId)!
  const tracks = poolForSeries(ser, TEST_TRACKS, ['ac'], region).tracks
  cur = newSeason(cur, { series: seriesId, car, carUid: owned.uid, tier: 1, tracks, fallback: true, level: 'casual', startDate, region })
  const season = cur.seasons.at(-1)!
  const rivalOrder = season.rivals.map((rv, idx) => ({ id: rv.id, position: idx + 1 >= finishPos ? idx + 2 : idx + 1 }))
  for (const r of season.rounds) {
    cur = enterRound(cur, r.id, car, 'casual', new Date(startDate + 'T10:00:00Z'))
    cur = settleRound(cur, r.id, { position: finishPos, basis: 'ac-result', cleanLaps: 5, incidents: 0, spreadOk: true, cleanRun: 5, spread: 0.2 }, car, rivalOrder, startDate + 'T15:00:00Z')
  }
  cur = endSeason(cur, season.id, startDate + 'T18:00:00Z')
  return cur
}

describe('v1.5.45 Two-Branch Career Progression Ladder', () => {
  it('verified AC stock folders: every new Supercar, Hypercar, F3, F2 and F1 car maps to a real Kunos stock/DLC folder', () => {
    const known = new Set([...AC_STOCK_BASE, ...AC_STOCK_DLC])
    const newSeries: SeriesId[] = ['supercar', 'hypercar', 'f3', 'f2', 'f1']
    for (const sid of newSeries) {
      const cars = CAREER_CARS.filter((c) => c.series === sid && !c.id.startsWith('aw-'))
      expect(cars.length, sid + ' cars').toBeGreaterThanOrEqual(2)
      for (const c of cars) {
        const acIds = c.sims.filter((m) => m.sim === 'ac').flatMap((m) => m.ids)
        expect(acIds.length, c.id).toBeGreaterThan(0)
        for (const id of acIds) expect(known.has(id), c.id + ' -> ' + id).toBe(true)
      }
    }
    // Manufacturer supercar/hypercar clubs exist
    for (const cid of ['club-lamborghini', 'club-pagani', 'club-nissan']) {
      expect(MAKER_CLUBS.some((c) => c.id === cid), cid).toBe(true)
      expect(SERIES.some((s) => s.id === cid), cid).toBe(true)
    }
  })

  it('Karting branch: winning National, European & International P1 triggers F3 Team Offer; accepting unlocks F3, then F3 → F2 → F1', () => {
    let st = baseCareer()
    // Initially F3, F2, F1 are locked even with licences
    expect(seriesGate(st, 'f3').open).toBe(false)
    expect(seriesGate(st, 'f2').open).toBe(false)
    expect(seriesGate(st, 'f1').open).toBe(false)
    expect(pendingBranchOffers(st)).toHaveLength(0)

    // Win Karting National (British) → promotes to European, F3 still locked
    st = runSeason(st, 'kart', 'kart-rental', 'british', 1, '2027-02-01')
    expect(seriesWinsByLevel(st, 'kart')).toEqual({ national: true, european: false, international: false })
    expect(ladderRegionForSeries(st, 'kart')).toBe('european')
    expect(branchOfferStatus(st, 'kart-f3')).toBe('locked')

    // Win Karting European → promotes to International, F3 still locked
    st = runSeason(st, 'kart', 'kart-rental', 'european', 1, '2027-05-01')
    expect(seriesWinsByLevel(st, 'kart')).toEqual({ national: true, european: true, international: false })
    expect(ladderRegionForSeries(st, 'kart')).toBe('international')
    expect(branchOfferStatus(st, 'kart-f3')).toBe('locked')

    // Win Karting International → all 3 wins earned! F3 Team Offer appears in inbox
    st = runSeason(st, 'kart', 'kart-rental', 'international', 1, '2027-08-01')
    expect(seriesWinsByLevel(st, 'kart')).toEqual({ national: true, european: true, international: true })
    expect(branchOfferStatus(st, 'kart-f3')).toBe('pending')
    expect(pendingBranchOffers(st).map((o) => o.id)).toContain('kart-f3')
    const mail = buildInbox(st)
    expect(mail.some((m) => m.id === 'branch-offer:kart-f3')).toBe(true)
    // Still locked until the player accepts the Team Offer
    expect(seriesGate(st, 'f3').open).toBe(false)

    // Accept F3 Team Offer → F3 unlocks (F2 & F1 still locked)
    st = acceptBranchOffer(st, 'kart-f3', '2027-09-01T10:00:00Z')
    expect(branchOfferStatus(st, 'kart-f3')).toBe('accepted')
    expect(seriesGate(st, 'f3').open).toBe(true)
    expect(seriesGate(st, 'f2').open).toBe(false)
    expect(seriesGate(st, 'f1').open).toBe(false)

    // Sweep F3 (National + European + International) → F2 Team Offer → accept unlocks F2
    st = runSeason(st, 'f3', 'f3-tatuus-fa01', 'british', 1, '2028-02-01')
    st = runSeason(st, 'f3', 'f3-tatuus-fa01', 'european', 1, '2028-05-01')
    st = runSeason(st, 'f3', 'f3-tatuus-fa01', 'international', 1, '2028-08-01')
    expect(branchOfferStatus(st, 'f3-f2')).toBe('pending')
    st = acceptBranchOffer(st, 'f3-f2', '2028-09-01T10:00:00Z')
    expect(seriesGate(st, 'f2').open).toBe(true)
    expect(seriesGate(st, 'f1').open).toBe(false)

    // Sweep F2 (National + European + International) → F1 Team Offer → accept unlocks F1
    st = runSeason(st, 'f2', 'f2-lotus-exos-125-s1', 'british', 1, '2029-02-01')
    st = runSeason(st, 'f2', 'f2-lotus-exos-125-s1', 'european', 1, '2029-05-01')
    st = runSeason(st, 'f2', 'f2-lotus-exos-125-s1', 'international', 1, '2029-08-01')
    expect(branchOfferStatus(st, 'f2-f1')).toBe('pending')
    st = acceptBranchOffer(st, 'f2-f1', '2029-09-01T10:00:00Z')
    expect(seriesGate(st, 'f1').open).toBe(true)
  })

  it('Hot Hatch branch: winning National, European & International P1 unlocks Clubman Supercar, Hypercar, Manufacturer clubs & GT via Team Offer', () => {
    let st = baseCareer()
    for (const sid of ['supercar', 'hypercar', 'gt4', 'gt3', 'club-lamborghini', 'club-pagani', 'club-ferrari'] as SeriesId[]) {
      expect(seriesGate(st, sid).open, sid).toBe(false)
    }
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 1, '2027-02-01')
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'european', 1, '2027-05-01')
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'international', 1, '2027-08-01')
    expect(branchOfferStatus(st, 'hothatch-pro')).toBe('pending')
    expect(buildInbox(st).some((m) => m.id === 'branch-offer:hothatch-pro')).toBe(true)

    st = acceptBranchOffer(st, 'hothatch-pro', '2027-09-01T10:00:00Z')
    for (const sid of ['supercar', 'hypercar', 'gt4', 'gt3', 'club-lamborghini', 'club-pagani', 'club-ferrari'] as SeriesId[]) {
      expect(seriesGate(st, sid).open, sid).toBe(true)
    }
    // Can now start a Clubman Supercar season
    const sc = careerCarById('sc-ferrari-458')!
    st = buyCar(st, sc)
    const uid = st.cars.find((c) => c.carId === sc.id)!.uid
    const s = newSeason(st, { series: 'supercar', car: sc, carUid: uid, tier: 1, tracks: poolForSeries(seriesById('supercar')!, TEST_TRACKS, ['ac'], 'british').tracks, fallback: false, level: 'casual', startDate: '2027-10-01', region: 'british' })
    expect(s.seasons.at(-1)!.series).toBe('supercar')
  })

  it('Strict branch independence: Karting sweep does NOT unlock Hot Hatch Supercar/Hypercar/GT, and Hot Hatch sweep does NOT unlock F3/F2/F1', () => {
    // 1. Karting sweep
    let k = baseCareer()
    k = runSeason(k, 'kart', 'kart-rental', 'british', 1, '2027-02-01')
    k = runSeason(k, 'kart', 'kart-rental', 'european', 1, '2027-05-01')
    k = runSeason(k, 'kart', 'kart-rental', 'international', 1, '2027-08-01')
    k = acceptBranchOffer(k, 'kart-f3', '2027-09-01T10:00:00Z')
    expect(seriesGate(k, 'f3').open).toBe(true)
    // Hot Hatch branch remains 0/3 and locked, and starts at British (National)!
    expect(seriesWinsByLevel(k, 'hothatch')).toEqual({ national: false, european: false, international: false })
    expect(ladderRegionForSeries(k, 'hothatch')).toBe('british')
    for (const sid of ['supercar', 'hypercar', 'gt4', 'gt3', 'club-lamborghini', 'club-pagani'] as SeriesId[]) {
      expect(seriesGate(k, sid).open, sid).toBe(false)
    }
    // Cannot jump straight into European Hot Hatch after Karting sweep
    const hh = careerCarById('hh-abarth500')!
    k = buyCar(k, hh)
    const hhUid = k.cars.find((c) => c.carId === hh.id)!.uid
    expect(() => newSeason(k, { series: 'hothatch', car: hh, carUid: hhUid, tier: 1, tracks: poolForSeries(seriesById('hothatch')!, TEST_TRACKS, ['ac'], 'european').tracks, fallback: false, level: 'casual', startDate: '2027-10-01', region: 'european' })).toThrow(/locked/i)

    // 2. Hot Hatch sweep
    let h = baseCareer()
    h = runSeason(h, 'hothatch', 'hh-abarth500', 'british', 1, '2027-02-01')
    h = runSeason(h, 'hothatch', 'hh-abarth500', 'european', 1, '2027-05-01')
    h = runSeason(h, 'hothatch', 'hh-abarth500', 'international', 1, '2027-08-01')
    h = acceptBranchOffer(h, 'hothatch-pro', '2027-09-01T10:00:00Z')
    expect(seriesGate(h, 'supercar').open).toBe(true)
    expect(seriesGate(h, 'gt3').open).toBe(true)
    // Karting branch remains 0/3 and F3/F2/F1 stay locked
    expect(seriesWinsByLevel(h, 'kart')).toEqual({ national: false, european: false, international: false })
    expect(ladderRegionForSeries(h, 'kart')).toBe('british')
    for (const sid of ['f3', 'f2', 'f1'] as SeriesId[]) {
      expect(seriesGate(h, sid).open, sid).toBe(false)
    }
  })

  it('Non-P1 finishes (P2/P3) do NOT promote to European or satisfy the 3-level win gate', () => {
    let st = baseCareer()
    // Finish P2 in British Karting → stays at British, national win NOT earned
    st = runSeason(st, 'kart', 'kart-rental', 'british', 2, '2027-02-01')
    expect(seriesWinsByLevel(st, 'kart')).toEqual({ national: false, european: false, international: false })
    expect(ladderRegionForSeries(st, 'kart')).toBe('british')
    // Finish P3 in British Karting → still stays at British
    st = runSeason(st, 'kart', 'kart-rental', 'british', 3, '2027-05-01')
    expect(seriesWinsByLevel(st, 'kart').national).toBe(false)
    expect(ladderRegionForSeries(st, 'kart')).toBe('british')
    // Cannot accept F3 offer early
    expect(() => acceptBranchOffer(st, 'kart-f3')).toThrow(/not earned/i)
  })

  it('Starter series (Rally, VW Club, Hot Hatch, Karting) and Mercedes-AMG Club remain open; gated targets stay locked', () => {
    const st = baseCareer()
    for (const sid of ['rally', 'vwclub', 'hothatch', 'kart', 'club-mercedes'] as SeriesId[]) {
      expect(seriesGate(st, sid).open, sid).toBe(true)
    }
    // Hot Hatch targets + v1.5.46 Rally branch targets (touring, endurance) are gated
    for (const sid of ['supercar', 'hypercar', 'gt4', 'gt3', 'touring', 'endurance', 'club-lamborghini', 'club-pagani', 'club-nissan', 'club-lotus', 'club-mclaren', 'club-porsche', 'club-ferrari'] as SeriesId[]) {
      expect(seriesGate(st, sid).open, sid).toBe(false)
    }
  })

  it('Declining and re-opening a Team Offer preserves progress, and legacy saves keep previously raced series open', () => {
    let st = baseCareer()
    st = runSeason(st, 'kart', 'kart-rental', 'british', 1, '2027-02-01')
    st = runSeason(st, 'kart', 'kart-rental', 'european', 1, '2027-05-01')
    st = runSeason(st, 'kart', 'kart-rental', 'international', 1, '2027-08-01')
    st = declineBranchOffer(st, 'kart-f3', '2027-09-01T10:00:00Z')
    expect(branchOfferStatus(st, 'kart-f3')).toBe('declined')
    expect(seriesGate(st, 'f3').open).toBe(false)
    st = reopenBranchOffer(st, 'kart-f3')
    expect(branchOfferStatus(st, 'kart-f3')).toBe('pending')
    st = acceptBranchOffer(st, 'kart-f3', '2027-09-02T10:00:00Z')
    expect(seriesGate(st, 'f3').open).toBe(true)

    // Legacy save: already has a completed GT3 season without branch:hothatch-pro in inbox
    const legacy = { ...baseCareer(), seasons: [{ id: 's1', number: 1, series: 'gt3' as SeriesId, carUid: 'c1', tier: 1 as const, startDate: AT, rounds: [], rivals: [], done: true, points: 50, region: 'british' as RegionId }] }
    expect(seriesGate(legacy, 'gt3').open).toBe(true)
    // Summary covers all three branches cleanly (v1.5.46 added rally → touring → endurance)
    const sum = branchSummary(st)
    expect(sum.map((b) => b.id)).toEqual(['hothatch', 'kart', 'rally'])
    expect(sum[1].steps.map((s) => s.offer.id)).toEqual(['kart-f3', 'f3-f2', 'f2-f1'])
    expect(sum[2].steps.map((s) => s.offer.id)).toEqual(['rally-touring', 'touring-endurance'])
    expect(BRANCH_OFFERS.length).toBe(6)
  })
})
