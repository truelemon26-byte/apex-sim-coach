// v1.5.46 Rally → Touring Car → Endurance progression branch & 75+ lap Endurance end-game races (Smokey t579u)
import { describe, expect, it } from 'vitest'
import {
  AC_STOCK_BASE, AC_STOCK_DLC, BRANCH_OFFERS, CAREER_CARS, ENDURANCE_MIN_LAPS,
  acceptBranchOffer, allCareerCars, branchOfferStatus, branchSummary, buildInbox, buildRaceIni,
  buyCar, buyGarage, careerCarById, circuitRaceLaps, declineBranchOffer, emptyCareer, endSeason,
  enterRound, eventFormatFor, ladderRegionForSeries, newSeason, pendingBranchOffers, poolForSeries,
  raceLapsForRound, reopenBranchOffer, seriesById, seriesGate, seriesWinsByLevel, settleRound,
  startCareer, type CareerState, type PoolTrack, type RegionId, type SeriesId
} from '../src/shared/career'

const AT = '2027-01-04T10:00:00Z'

const TEST_TRACKS: PoolTrack[] = [
  // British (National)
  { key: 'ac:brands_indy', folder: 'brands_indy', sim: 'ac', name: 'Brands Hatch Indy', type: 'club', origin: 'stock', lengthM: 1929, country: 'GB', pitboxes: 24 },
  { key: 'ac:silverstone_gp', folder: 'silverstone_gp', sim: 'ac', name: 'Silverstone GP', type: 'gp', origin: 'stock', lengthM: 5891, country: 'GB', pitboxes: 24 },
  { key: 'ac:uk_rally', folder: 'uk_rally', sim: 'ac', name: 'Welsh Forest Stage', type: 'rally', origin: 'mod', lengthM: 6400, country: 'GB', pitboxes: 2 },
  { key: 'ac:uk_kart', folder: 'uk_kart', sim: 'ac', name: 'PF International Kart', type: 'kart', origin: 'mod', lengthM: 1382, country: 'GB', pitboxes: 24 },
  // European
  { key: 'ac:monza', folder: 'monza', sim: 'ac', name: 'Monza', type: 'gp', origin: 'stock', lengthM: 5793, country: 'IT', pitboxes: 24 },
  { key: 'ac:spa', folder: 'spa', sim: 'ac', name: 'Spa-Francorchamps', type: 'gp', origin: 'stock', lengthM: 7004, country: 'BE', pitboxes: 24 },
  { key: 'ac:eu_rally', folder: 'eu_rally', sim: 'ac', name: 'Monte Carlo Stage', type: 'rally', origin: 'mod', lengthM: 7200, country: 'MC', pitboxes: 2 },
  { key: 'ac:eu_kart', folder: 'eu_kart', sim: 'ac', name: 'Lonato South Garda Kart', type: 'kart', origin: 'mod', lengthM: 1200, country: 'IT', pitboxes: 24 },
  // International (non-EU / global)
  { key: 'ac:suzuka', folder: 'suzuka', sim: 'ac', name: 'Suzuka GP', type: 'gp', origin: 'mod', lengthM: 5807, country: 'JP', pitboxes: 24 },
  { key: 'ac:laguna', folder: 'laguna', sim: 'ac', name: 'Laguna Seca', type: 'gp', origin: 'stock', lengthM: 3602, country: 'US', pitboxes: 24 },
  { key: 'ac:intl_rally', folder: 'intl_rally', sim: 'ac', name: 'Safari Stage', type: 'rally', origin: 'mod', lengthM: 8500, country: 'KE', pitboxes: 2 },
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
    cur = settleRound(
      cur,
      r.id,
      { position: finishPos, basis: 'ac-result', cleanLaps: 5, incidents: 0, spreadOk: true, cleanRun: 5, spread: 0.2, ...(seriesId === 'rally' ? { stagesTotal: 3, stageTargetsMet: finishPos === 1 ? 3 : 1 } : {}) },
      car,
      rivalOrder,
      startDate + 'T15:00:00Z'
    )
  }
  cur = endSeason(cur, season.id, startDate + 'T18:00:00Z')
  return cur
}

describe('v1.5.46 Rally → Touring Car → Endurance progression branch', () => {
  it('Rally is open at start, while Touring and Endurance are locked until their 3-level gates and team offers are completed', () => {
    let st = baseCareer()
    expect(seriesGate(st, 'rally').open).toBe(true)
    expect(seriesGate(st, 'touring').open).toBe(false)
    expect(seriesGate(st, 'endurance').open).toBe(false)
    expect(branchOfferStatus(st, 'rally-touring')).toBe('locked')
    expect(branchOfferStatus(st, 'touring-endurance')).toBe('locked')

    // Win National (British) Rally
    st = runSeason(st, 'rally', 'rally-595', 'british', 1, '2027-02-01')
    expect(seriesWinsByLevel(st, 'rally')).toEqual({ national: true, european: false, international: false })
    expect(ladderRegionForSeries(st, 'rally')).toBe('european')
    expect(branchOfferStatus(st, 'rally-touring')).toBe('locked')
    expect(seriesGate(st, 'touring').open).toBe(false)

    // Win European Rally
    st = runSeason(st, 'rally', 'rally-595', 'european', 1, '2027-05-01')
    expect(seriesWinsByLevel(st, 'rally')).toEqual({ national: true, european: true, international: false })
    expect(ladderRegionForSeries(st, 'rally')).toBe('international')
    expect(branchOfferStatus(st, 'rally-touring')).toBe('locked')

    // Win International Rally → Touring Car team offer becomes pending in inbox
    st = runSeason(st, 'rally', 'rally-595', 'international', 1, '2027-08-01')
    expect(seriesWinsByLevel(st, 'rally')).toEqual({ national: true, european: true, international: true })
    expect(branchOfferStatus(st, 'rally-touring')).toBe('pending')
    expect(pendingBranchOffers(st).some((o) => o.id === 'rally-touring')).toBe(true)
    expect(buildInbox(st).some((m) => m.id === 'branch-offer:rally-touring')).toBe(true)
    // Still locked until the offer is accepted
    expect(seriesGate(st, 'touring').open).toBe(false)

    // Accept rally-touring offer → Touring unlocked, Endurance still locked
    st = acceptBranchOffer(st, 'rally-touring', '2027-09-01T10:00:00Z')
    expect(seriesGate(st, 'touring').open).toBe(true)
    expect(seriesGate(st, 'endurance').open).toBe(false)
    expect(st.licences).toContain('club')

    // Sweep National, European, International in Touring → Endurance offer pending
    st = runSeason(st, 'touring', 'tc-audi-tt-cup', 'british', 1, '2028-02-01')
    st = runSeason(st, 'touring', 'tc-audi-tt-cup', 'european', 1, '2028-05-01')
    expect(branchOfferStatus(st, 'touring-endurance')).toBe('locked')
    st = runSeason(st, 'touring', 'tc-audi-tt-cup', 'international', 1, '2028-08-01')
    expect(branchOfferStatus(st, 'touring-endurance')).toBe('pending')
    expect(buildInbox(st).some((m) => m.id === 'branch-offer:touring-endurance')).toBe(true)
    expect(seriesGate(st, 'endurance').open).toBe(false)

    // Accept touring-endurance offer → Endurance unlocked + International licence granted
    st = acceptBranchOffer(st, 'touring-endurance', '2028-09-01T10:00:00Z')
    expect(seriesGate(st, 'endurance').open).toBe(true)
    expect(st.licences).toContain('international')
  })

  it('Non-P1 finishes in Rally or Touring do not count and early offer acceptance throws', () => {
    let st = baseCareer()
    st = runSeason(st, 'rally', 'rally-595', 'british', 2, '2027-02-01')
    expect(seriesWinsByLevel(st, 'rally').national).toBe(false)
    expect(ladderRegionForSeries(st, 'rally')).toBe('british')
    expect(() => acceptBranchOffer(st, 'rally-touring')).toThrow(/not earned/i)
    expect(() => acceptBranchOffer(st, 'touring-endurance')).toThrow(/not earned/i)
  })

  it('Strict branch independence: Rally branch never unlocks Hot Hatch or Karting targets, and vice versa', () => {
    // 1. Sweep Rally + Touring and accept both offers
    let r = baseCareer()
    r = runSeason(r, 'rally', 'rally-595', 'british', 1, '2027-02-01')
    r = runSeason(r, 'rally', 'rally-595', 'european', 1, '2027-05-01')
    r = runSeason(r, 'rally', 'rally-595', 'international', 1, '2027-08-01')
    r = acceptBranchOffer(r, 'rally-touring', '2027-09-01T10:00:00Z')
    r = runSeason(r, 'touring', 'tc-audi-tt-cup', 'british', 1, '2028-02-01')
    r = runSeason(r, 'touring', 'tc-audi-tt-cup', 'european', 1, '2028-05-01')
    r = runSeason(r, 'touring', 'tc-audi-tt-cup', 'international', 1, '2028-08-01')
    r = acceptBranchOffer(r, 'touring-endurance', '2028-09-01T10:00:00Z')

    expect(seriesGate(r, 'touring').open).toBe(true)
    expect(seriesGate(r, 'endurance').open).toBe(true)
    for (const sid of ['supercar', 'hypercar', 'gt4', 'gt3', 'club-ferrari', 'f3', 'f2', 'f1'] as SeriesId[]) {
      expect(seriesGate(r, sid).open, sid).toBe(false)
    }

    // 2. Sweep Hot Hatch and accept offer → Touring and Endurance stay locked
    let h = baseCareer()
    h = runSeason(h, 'hothatch', 'hh-abarth500', 'british', 1, '2027-02-01')
    h = runSeason(h, 'hothatch', 'hh-abarth500', 'european', 1, '2027-05-01')
    h = runSeason(h, 'hothatch', 'hh-abarth500', 'international', 1, '2027-08-01')
    h = acceptBranchOffer(h, 'hothatch-pro', '2027-09-01T10:00:00Z')
    expect(seriesGate(h, 'gt3').open).toBe(true)
    expect(seriesGate(h, 'touring').open).toBe(false)
    expect(seriesGate(h, 'endurance').open).toBe(false)

    // 3. Sweep Karting and accept offer → Touring and Endurance stay locked
    let k = baseCareer()
    k = runSeason(k, 'kart', 'kart-rental', 'british', 1, '2027-02-01')
    k = runSeason(k, 'kart', 'kart-rental', 'european', 1, '2027-05-01')
    k = runSeason(k, 'kart', 'kart-rental', 'international', 1, '2027-08-01')
    k = acceptBranchOffer(k, 'kart-f3', '2027-09-01T10:00:00Z')
    expect(seriesGate(k, 'f3').open).toBe(true)
    expect(seriesGate(k, 'touring').open).toBe(false)
    expect(seriesGate(k, 'endurance').open).toBe(false)
  })

  it('Declining and re-opening Rally branch offers works, and legacy saves keep previously raced Touring/Endurance open', () => {
    let st = baseCareer()
    st = runSeason(st, 'rally', 'rally-595', 'british', 1, '2027-02-01')
    st = runSeason(st, 'rally', 'rally-595', 'european', 1, '2027-05-01')
    st = runSeason(st, 'rally', 'rally-595', 'international', 1, '2027-08-01')
    st = declineBranchOffer(st, 'rally-touring', '2027-09-01T10:00:00Z')
    expect(branchOfferStatus(st, 'rally-touring')).toBe('declined')
    expect(seriesGate(st, 'touring').open).toBe(false)
    st = reopenBranchOffer(st, 'rally-touring')
    expect(branchOfferStatus(st, 'rally-touring')).toBe('pending')
    st = acceptBranchOffer(st, 'rally-touring', '2027-09-02T10:00:00Z')
    expect(seriesGate(st, 'touring').open).toBe(true)

    // Legacy saves that already raced Touring or Endurance keep those series open
    const legacyTouring = { ...baseCareer(), seasons: [{ id: 's1', number: 1, series: 'touring' as SeriesId, carUid: 'c1', tier: 1 as const, startDate: AT, rounds: [], rivals: [], done: true, points: 40, region: 'british' as RegionId }] }
    const legacyEndurance = { ...baseCareer(), seasons: [{ id: 's1', number: 1, series: 'endurance' as SeriesId, carUid: 'c1', tier: 4 as const, startDate: AT, rounds: [], rivals: [], done: true, points: 40, region: 'international' as RegionId }] }
    expect(seriesGate(legacyTouring, 'touring').open).toBe(true)
    expect(seriesGate(legacyTouring, 'endurance').open).toBe(false)
    expect(seriesGate(legacyEndurance, 'endurance').open).toBe(true)

    // CareerLadderCard data via branchSummary includes all 3 branches
    const sum = branchSummary(st)
    expect(sum.map((b) => b.id)).toEqual(['hothatch', 'kart', 'rally'])
    expect(sum[2].steps.map((s) => s.offer.id)).toEqual(['rally-touring', 'touring-endurance'])
    expect(BRANCH_OFFERS.length).toBe(6)
  })

  it('Rally stages remain timed stages and are not blocked by circuit rules', () => {
    expect(eventFormatFor('rally', { type: 'rally' })).toBe('stage')
    expect(eventFormatFor('rally', { type: 'hillclimb' })).toBe('stage')
  })
})

describe('v1.5.46 Endurance minimum 75 laps & end-game prototype roster', () => {
  it('Every Endurance race is at least 75 laps across all event tiers and track lengths, while other series keep their lap counts', () => {
    expect(ENDURANCE_MIN_LAPS).toBe(75)
    const lengths = [undefined, 1747, 3602, 5793, 7004, 20832]
    for (const tier of [1, 2, 3, 4] as const) {
      for (const lengthM of lengths) {
        const laps = circuitRaceLaps('endurance', tier, lengthM)
        expect(laps, `tier=${tier} len=${lengthM}`).toBeGreaterThanOrEqual(75)
        const roundLaps = raceLapsForRound({ series: 'endurance', tier }, { track: { type: 'gp', lengthM } })
        expect(roundLaps, `round tier=${tier} len=${lengthM}`).toBeGreaterThanOrEqual(75)
      }
    }
    // Tier 1 long circuit = 75, Tier 4 short circuit = 95, Tier 4 long circuit = 90
    expect(circuitRaceLaps('endurance', 1, 7004)).toBe(75)
    expect(circuitRaceLaps('endurance', 4, 1747)).toBe(95)
    expect(circuitRaceLaps('endurance', 4, 7004)).toBe(90)

    // Other series are completely unchanged
    expect(circuitRaceLaps('hothatch', 1, 1747)).toBe(10)
    expect(circuitRaceLaps('touring', 2, 4000)).toBe(13)
    expect(circuitRaceLaps('gt4', 2, 5000)).toBe(27)
    expect(circuitRaceLaps('gt3', 4, 7004)).toBe(60)
    expect(circuitRaceLaps('formula', 4, 1747)).toBe(65)
  })

  it('Endurance AC race.ini launches as a lap race with LAPS >= 75 and DURATION_MINUTES = 0 (including for existing saves)', () => {
    const legacySeason = {
      id: 's1', number: 1, series: 'endurance' as SeriesId, carUid: 'u1', tier: 4 as const, startDate: AT,
      rounds: [{ id: 's1r1', index: 1, track: { key: 'ac:spa', sim: 'ac' as const, folder: 'spa', layout: 'gp', name: 'Spa', type: 'gp' as const, origin: 'stock' as const, lengthM: 7004, pitboxes: 24 }, fallback: false, date: AT, status: 'entered' as const }],
      rivals: [{ id: 'r1', name: 'Rival One', colour: '#fff', skill: 0.9, consistency: 0.9, aggression: 0.5, points: 0 }],
      done: false, points: 0, region: 'international' as RegionId
    }
    const laps = raceLapsForRound(legacySeason, legacySeason.rounds[0])
    expect(laps).toBeGreaterThanOrEqual(75)
    const ini = buildRaceIni({
      tag: { kind: 'weekend', id: 's1r1', label: 'Endurance Race' },
      session: 'race',
      car: { model: 'ks_porsche_919_hybrid_2016' },
      track: { folder: 'spa', layout: 'gp' },
      driverName: 'Smokey',
      aiLevel: 92,
      laps,
      fixedSetup: false,
      penalties: true,
      jumpStartPenalty: 1,
      ambientC: 20,
      roadC: 26,
      timeMin: 720,
      weather: '3_clear',
      grid: [{ model: 'ks_audi_r18_etron_quattro', skin: '', driverName: 'Rival One', rivalId: 'r1', band: 'mid', aiLevel: 92, aiAggression: 50, duplicate: false }]
    })
    expect(ini).toContain(`LAPS=${laps}`)
    expect(ini).toContain('DURATION_MINUTES=0')
  })

  it('Endurance stock prototype roster uses only verified Kunos stock folder IDs and stays end-game tier 3 with no duplicates', () => {
    const stockSet = new Set([...AC_STOCK_BASE, ...AC_STOCK_DLC].map((s) => s.toLowerCase()))
    const stockEndurance = CAREER_CARS.filter((c) => c.series === 'endurance' && !c.id.startsWith('aw-'))
    expect(stockEndurance.length).toBe(6)
    for (const c of stockEndurance) {
      expect(c.tier, c.id).toBe(3)
      expect(c.body, c.id).toBe('proto')
      const ac = c.sims.find((s) => s.sim === 'ac')
      expect(ac, c.id).toBeTruthy()
      for (const folder of ac?.ids ?? []) {
        expect(stockSet.has(folder.toLowerCase()), `Unverified AC folder: ${folder}`).toBe(true)
      }
    }
    const allEnd = allCareerCars([]).filter((c) => c.series === 'endurance')
    const ids = new Set(allEnd.map((c) => c.id))
    expect(ids.size).toBe(allEnd.length)
    // Top-tier LMH / LMDh mods are also tier 3 end-game
    for (const modName of ['Ferrari 499P LMH 2023', 'Toyota GR010 Hybrid', 'Cadillac V-LMDh', 'D_Peugeot 9X8 2022 LMH']) {
      const m = allEnd.find((c) => c.name === modName)
      expect(m, modName).toBeTruthy()
      expect(m?.tier, modName).toBe(3)
    }
  })
})
