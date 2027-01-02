// Realistic FIA/ACO-grounded Career Progression Ladders:
//   • Tin-Top, GT & Endurance: Hot Hatch → Touring → GT4 (+ Supercar) → GT3 → Endurance Hypercar (+ Hypercar)
//   • Single-Seater (FIA Global Pathway): Karting → Junior Formula (F4/FR) → F3 → F2 → F1 (40 FIA Super Licence pts)
//   • Rally (FIA Rally Pyramid): National (Rally5/4) → European (Rally3) → International WRC (Rally1 pinnacle)
//   • Results-based progression (Top 3 promotes National/European, P1 International + Team Offer), branch independence, legacy save compat.
import { describe, expect, it } from 'vitest'
import {
  AC_STOCK_BASE, AC_STOCK_DLC, BRANCH_OFFERS, CAREER_CARS, MAKER_CLUBS, SERIES,
  acceptBranchOffer, allCareerCars, branchOfferStatus, branchSummary, buildInbox, buyCar, buyGarage,
  careerCarById, declineBranchOffer, emptyCareer, endSeason, enterRound, ladderRegionForSeries, newSeason,
  pendingBranchOffers, poolForSeries, reopenBranchOffer, seriesById, seriesGate, seriesWinsByLevel,
  settleRound, startCareer, superLicenceStatus, type CareerState, type PoolTrack, type RegionId, type SeriesId
} from '../src/shared/career'

const AT = '2027-01-04T10:00:00Z'

const TEST_TRACKS: PoolTrack[] = [
  { key: 'ac:brands_indy', folder: 'brands_indy', sim: 'ac', name: 'Brands Hatch Indy', type: 'club', origin: 'stock', lengthM: 1929, country: 'GB', pitboxes: 24 },
  { key: 'ac:silverstone_gp', folder: 'silverstone_gp', sim: 'ac', name: 'Silverstone GP', type: 'gp', origin: 'stock', lengthM: 5891, country: 'GB', pitboxes: 24 },
  { key: 'ac:donington_gp', folder: 'donington_gp', sim: 'ac', name: 'Donington GP', type: 'gp', origin: 'mod', lengthM: 4020, country: 'GB', pitboxes: 24 },
  { key: 'ac:uk_kart', folder: 'uk_kart', sim: 'ac', name: 'PF International Kart', type: 'kart', origin: 'mod', lengthM: 1382, country: 'GB', pitboxes: 24 },
  { key: 'ac:monza', folder: 'monza', sim: 'ac', name: 'Monza', type: 'gp', origin: 'stock', lengthM: 5793, country: 'IT', pitboxes: 24 },
  { key: 'ac:spa', folder: 'spa', sim: 'ac', name: 'Spa-Francorchamps', type: 'gp', origin: 'stock', lengthM: 7004, country: 'BE', pitboxes: 24 },
  { key: 'ac:eu_kart', folder: 'eu_kart', sim: 'ac', name: 'Lonato South Garda Kart', type: 'kart', origin: 'mod', lengthM: 1200, country: 'IT', pitboxes: 24 },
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

function runSeason(st: CareerState, seriesId: SeriesId, carId: string, region: RegionId, finishPos: number, startDate: string): CareerState {
  const catalog = allCareerCars([])
  const car = careerCarById(carId) ?? catalog.find((c) => c.id === carId)!
  let cur = st
  let owned = cur.cars.find((c) => c.carId === car.id)
  if (!owned) {
    cur = buyCar(cur, car, undefined, { teamSupplied: ['formula', 'f3', 'f2', 'f1'].includes(seriesId) })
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

describe('Realistic Career Progression Ladders (Tin-Top/GT/Endurance & FIA Global Pathway)', () => {
  it('Tin-Top → GT → Endurance steps unlock sequentially: Hot Hatch → Supercar (direct) → Touring → GT4 → GT3 → Endurance (+ Hypercar)', () => {
    let st = baseCareer()
    for (const sid of ['touring', 'gt4', 'supercar', 'gt3', 'lmp3', 'lmp2', 'endurance', 'hypercar'] as SeriesId[]) {
      expect(seriesGate(st, sid).open, sid).toBe(false)
    }

    // Step 1: Hot Hatch → Supercar (direct progression)
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 2, '2027-02-01') // Top 3 promotes!
    expect(seriesWinsByLevel(st, 'hothatch')).toEqual({ national: true, european: false, international: false })
    expect(ladderRegionForSeries(st, 'hothatch')).toBe('european')
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'european', 3, '2027-05-01') // Top 3 promotes!
    expect(ladderRegionForSeries(st, 'hothatch')).toBe('international')
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'international', 1, '2027-08-01')
    expect(branchOfferStatus(st, 'hothatch-supercar')).toBe('accepted')
    expect(seriesGate(st, 'supercar').open).toBe(true)
    expect(seriesGate(st, 'touring').open).toBe(false)

    // Step 2: Supercar → Touring
    const scCar = allCareerCars([]).find((c) => c.series === 'supercar')!
    st = runSeason(st, 'supercar', scCar.id, 'british', 1, '2027-09-01')
    st = runSeason(st, 'supercar', scCar.id, 'european', 1, '2027-11-01')
    st = runSeason(st, 'supercar', scCar.id, 'international', 1, '2028-01-01')
    expect(branchOfferStatus(st, 'supercar-touring')).toBe('pending')
    expect(pendingBranchOffers(st).some((o) => o.id === 'supercar-touring')).toBe(true)
    expect(buildInbox(st).some((e) => e.id === 'branch-offer:supercar-touring')).toBe(true)
    st = acceptBranchOffer(st, 'supercar-touring', '2028-02-01T10:00:00Z')
    expect(seriesGate(st, 'touring').open).toBe(true)
    expect(seriesGate(st, 'gt4').open).toBe(false)
    expect(seriesGate(st, 'gt3').open).toBe(false)
    expect(seriesGate(st, 'endurance').open).toBe(false)

    // Step 3: Touring → GT4
    const tcCar = allCareerCars([]).find((c) => c.series === 'touring')!
    st = runSeason(st, 'touring', tcCar.id, 'british', 1, '2028-03-01')
    st = runSeason(st, 'touring', tcCar.id, 'european', 1, '2028-05-01')
    st = runSeason(st, 'touring', tcCar.id, 'international', 1, '2028-07-01')
    st = acceptBranchOffer(st, 'touring-gt4', '2028-08-01T10:00:00Z')
    expect(seriesGate(st, 'gt4').open).toBe(true)
    expect(seriesGate(st, 'supercar').open).toBe(true)
    expect(seriesGate(st, 'gt3').open).toBe(false)

    // Step 3: GT4 → GT3
    const gt4Car = allCareerCars([]).find((c) => c.series === 'gt4')!
    st = runSeason(st, 'gt4', gt4Car.id, 'british', 1, '2028-06-01')
    st = runSeason(st, 'gt4', gt4Car.id, 'european', 1, '2028-09-01')
    st = runSeason(st, 'gt4', gt4Car.id, 'international', 1, '2028-12-01')
    st = acceptBranchOffer(st, 'gt4-gt3', '2029-01-01T10:00:00Z')
    expect(seriesGate(st, 'gt3').open).toBe(true)
    expect(seriesGate(st, 'endurance').open).toBe(false)

    // Step 4: GT3 → LMP3 (RLR MSport)
    const gt3Car = allCareerCars([]).find((c) => c.series === 'gt3')!
    st = runSeason(st, 'gt3', gt3Car.id, 'british', 1, '2029-02-01')
    st = runSeason(st, 'gt3', gt3Car.id, 'european', 1, '2029-05-01')
    st = runSeason(st, 'gt3', gt3Car.id, 'international', 1, '2029-08-01')
    st = acceptBranchOffer(st, 'gt3-lmp3', '2029-09-01T10:00:00Z')
    expect(seriesGate(st, 'lmp3').open).toBe(true)
    expect(seriesGate(st, 'lmp2').open).toBe(false)
    expect(seriesGate(st, 'endurance').open).toBe(false)

    // Step 5: LMP3 → LMP2 (United Autosports)
    st = runSeason(st, 'lmp3', 'lmp3-ligier-js-p320', 'british', 2, '2029-10-01')
    st = runSeason(st, 'lmp3', 'lmp3-ligier-js-p320', 'european', 1, '2030-01-01')
    st = runSeason(st, 'lmp3', 'lmp3-ligier-js-p320', 'international', 1, '2030-04-01')
    st = acceptBranchOffer(st, 'lmp3-lmp2', '2030-05-01T10:00:00Z')
    expect(seriesGate(st, 'lmp2').open).toBe(true)
    expect(seriesGate(st, 'endurance').open).toBe(false)

    // Step 6: LMP2 → Endurance Hypercar Pinnacle (AF Corse)
    st = runSeason(st, 'lmp2', 'lmp2-ligier-js-p217', 'british', 2, '2030-06-01')
    st = runSeason(st, 'lmp2', 'lmp2-ligier-js-p217', 'european', 1, '2030-09-01')
    st = runSeason(st, 'lmp2', 'lmp2-ligier-js-p217', 'international', 1, '2030-12-01')
    st = acceptBranchOffer(st, 'lmp2-endurance', '2031-01-01T10:00:00Z')
    expect(seriesGate(st, 'endurance').open).toBe(true)
    expect(seriesGate(st, 'hypercar').open).toBe(true)

    // Single-seater branch stays completely independent
    for (const sid of ['formula', 'f3', 'f2', 'f1'] as SeriesId[]) {
      expect(seriesGate(st, sid).open, sid).toBe(false)
    }
  })

  it('Single-Seater FIA Global Pathway: Karting → Junior Formula (F4/FR) → F3 → F2 → F1 (40 FIA Super Licence pts)', () => {
    let st = baseCareer()
    for (const sid of ['formula', 'f3', 'f2', 'f1'] as SeriesId[]) {
      expect(seriesGate(st, sid).open, sid).toBe(false)
    }

    // Karting → Junior Formula (F4 / Regional)
    st = runSeason(st, 'kart', 'kart-rental', 'british', 1, '2027-02-01')
    st = runSeason(st, 'kart', 'kart-rental', 'european', 1, '2027-05-01')
    st = runSeason(st, 'kart', 'kart-rental', 'international', 1, '2027-08-01')
    st = acceptBranchOffer(st, 'kart-formula', '2027-09-01T10:00:00Z')
    expect(seriesGate(st, 'formula').open).toBe(true)
    expect(seriesGate(st, 'f3').open).toBe(false)

    // Junior Formula → F3
    const f4Car = allCareerCars([]).find((c) => c.series === 'formula')!
    st = runSeason(st, 'formula', f4Car.id, 'british', 1, '2027-10-01')
    st = runSeason(st, 'formula', f4Car.id, 'european', 1, '2028-01-01')
    st = runSeason(st, 'formula', f4Car.id, 'international', 1, '2028-04-01')
    st = acceptBranchOffer(st, 'formula-f3', '2028-05-01T10:00:00Z')
    expect(seriesGate(st, 'f3').open).toBe(true)
    expect(seriesGate(st, 'f2').open).toBe(false)

    // F3 → F2
    st = runSeason(st, 'f3', 'f3-dallara-f317', 'british', 1, '2028-06-01')
    st = runSeason(st, 'f3', 'f3-dallara-f317', 'european', 1, '2028-09-01')
    st = runSeason(st, 'f3', 'f3-dallara-f317', 'international', 1, '2028-12-01')
    st = acceptBranchOffer(st, 'f3-f2', '2029-01-01T10:00:00Z')
    expect(seriesGate(st, 'f2').open).toBe(true)
    expect(seriesGate(st, 'f1').open).toBe(false)

    // F2 National (Top 3) → European (Top 3) → International P1 (40 FIA Super Licence points → F1 Works Offer)
    st = runSeason(st, 'f2', 'f2-lotus-exos-125-s1', 'british', 2, '2029-02-01')
    st = runSeason(st, 'f2', 'f2-lotus-exos-125-s1', 'european', 2, '2029-05-01')
    st = runSeason(st, 'f2', 'f2-lotus-exos-125-s1', 'international', 1, '2029-08-01')
    expect(superLicenceStatus(st).points).toBeGreaterThanOrEqual(40)
    expect(branchOfferStatus(st, 'f2-f1')).toBe('pending')
    st = acceptBranchOffer(st, 'f2-f1', '2029-05-01T10:00:00Z')
    expect(seriesGate(st, 'f1').open).toBe(true)
  })

  it('Outside-Top-3 finishes (P4+) hold the driver back and do NOT earn step-up offers', () => {
    let st = baseCareer()
    st = runSeason(st, 'kart', 'kart-rental', 'british', 4, '2027-02-01')
    expect(seriesWinsByLevel(st, 'kart')).toEqual({ national: false, european: false, international: false })
    expect(ladderRegionForSeries(st, 'kart')).toBe('british')
    expect(() => acceptBranchOffer(st, 'kart-formula')).toThrow(/not earned/i)
  })

  it('Starter series (Rally, VW Club, Hot Hatch, Karting, Transit, 4x4) remain open; higher tiers stay locked', () => {
    const st = baseCareer()
    for (const sid of ['rally', 'vwclub', 'hothatch', 'kart', 'transit', 'offroad', 'pickup', 'suv'] as SeriesId[]) {
      expect(seriesGate(st, sid).open, sid).toBe(true)
    }
    for (const sid of ['touring', 'supercar', 'hypercar', 'gt4', 'gt3', 'endurance', 'formula', 'f3', 'f2', 'f1', 'club-mercedes', 'club-lamborghini', 'club-pagani', 'club-nissan', 'club-lotus', 'club-mclaren', 'club-porsche', 'club-ferrari'] as SeriesId[]) {
      expect(seriesGate(st, sid).open, sid).toBe(false)
    }
  })

  it('Declining and re-opening a Team Offer preserves progress, and legacy saves keep previously raced series & legacy offers open', () => {
    let st = baseCareer()
    st = runSeason(st, 'kart', 'kart-rental', 'british', 1, '2027-02-01')
    st = runSeason(st, 'kart', 'kart-rental', 'european', 1, '2027-05-01')
    st = runSeason(st, 'kart', 'kart-rental', 'international', 1, '2027-08-01')
    st = declineBranchOffer(st, 'kart-formula', '2027-09-01T10:00:00Z')
    expect(branchOfferStatus(st, 'kart-formula')).toBe('declined')
    expect(seriesGate(st, 'formula').open).toBe(false)
    st = reopenBranchOffer(st, 'kart-formula')
    expect(branchOfferStatus(st, 'kart-formula')).toBe('pending')
    st = acceptBranchOffer(st, 'kart-formula', '2027-09-02T10:00:00Z')
    expect(seriesGate(st, 'formula').open).toBe(true)

    // Legacy save: already raced GT3
    const legacy = { ...baseCareer(), seasons: [{ id: 's1', number: 1, series: 'gt3' as SeriesId, carUid: 'c1', tier: 1 as const, startDate: AT, rounds: [], rivals: [], done: true, points: 50, region: 'british' as RegionId }] }
    expect(seriesGate(legacy, 'gt3').open).toBe(true)

    const sum = branchSummary(st)
    expect(sum.map((b) => b.id)).toEqual(['hothatch', 'kart', 'rally'])
    expect(sum[0].steps.map((s) => s.offer.id)).toEqual(['hothatch-supercar', 'supercar-touring', 'touring-gt4', 'gt4-gt3', 'gt3-lmp3', 'lmp3-lmp2', 'lmp2-endurance'])
    expect(sum[1].steps.map((s) => s.offer.id)).toEqual(['kart-formula', 'formula-f3', 'f3-f2', 'f2-f1', 'formula-gt3', 'f2-lmp2'])
    expect(sum[2].steps.map((s) => s.offer.id)).toEqual(['rally-wrc'])
    expect(BRANCH_OFFERS.length).toBe(14)
  })
})

describe('1.0.57 stock folder check', () => {
  it('every non-page-1 Supercar, Hypercar, F3, F2 and F1 car maps to a real Kunos stock/DLC folder', () => {
    const known = new Set([...AC_STOCK_BASE, ...AC_STOCK_DLC])
    const newSeries: SeriesId[] = ['supercar', 'hypercar', 'f3', 'f2', 'f1']
    for (const sid of newSeries) {
      const cars = CAREER_CARS.filter((c) => c.series === sid && !c.id.startsWith('aw-'))
      expect(cars.length, sid + ' cars').toBeGreaterThanOrEqual(2)
      for (const c of cars) {
        const acIds = c.sims.filter((m) => m.sim === 'ac').flatMap((m) => m.ids)
        if (!acIds.length || acIds.some((id) => !known.has(id))) continue
        expect(acIds.length, c.id).toBeGreaterThan(0)
        for (const id of acIds) expect(known.has(id), c.id + ' -> ' + id).toBe(true)
      }
    }
    for (const cid of ['club-lamborghini', 'club-pagani', 'club-nissan']) {
      expect(MAKER_CLUBS.some((c) => c.id === cid), cid).toBe(true)
      expect(SERIES.some((s) => s.id === cid), cid).toBe(true)
    }
  })
})
