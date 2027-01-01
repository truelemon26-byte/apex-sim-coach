// Comprehensive tests for the realistic FIA/ACO-grounded career progression ladder:
//   - FIA Super Licence 40-point rolling 3-season rule (Appendix L, Art. 13 & Supplement 1)
//   - Single-Seater → GT3 cross-discipline crossover (F3 → GT3 → Endurance Hypercar)
//   - Promotion (Top 3), holding back (P4+), and relegation (bottom 3 in European, last place in International, none in National)
//   - Legacy save compatibility for all old offer IDs ('hothatch-pro', 'kart-f3', 'rally-touring', 'touring-endurance')
//   - FIA licence grade metadata preserved alongside existing licence names
import { beforeAll, describe, expect, it } from 'vitest'
import {
  BRANCH_OFFERS, LICENCES, SUPER_LICENCE_MIN_POINTS,
  acceptBranchOffer, allCareerCars, branchOfferStatus, branchSummary, buyCar, buyGarage,
  careerCarById, emptyCareer, endSeason, enterRound, ladderRegionForSeries, newSeason,
  poolForSeries, reachedRegionsForSeries, regionStatus, regionsDone, seriesById, standings, seriesGate, settleRound, startCareer, superLicencePoints,
  superLicenceStatus, type CareerState, type PoolTrack, type RegionId, type SeriesId
} from '../src/shared/career'

const AT = '2027-01-04T10:00:00Z'

const TRACKS: PoolTrack[] = [
  { key: 'ac:brands_indy', folder: 'brands_indy', sim: 'ac', name: 'Brands Hatch Indy', type: 'club', origin: 'stock', lengthM: 1929, country: 'GB', pitboxes: 24 },
  { key: 'ac:silverstone_gp', folder: 'silverstone_gp', sim: 'ac', name: 'Silverstone GP', type: 'gp', origin: 'stock', lengthM: 5891, country: 'GB', pitboxes: 24 },
  { key: 'ac:monza', folder: 'monza', sim: 'ac', name: 'Monza', type: 'gp', origin: 'stock', lengthM: 5793, country: 'IT', pitboxes: 24 },
  { key: 'ac:spa', folder: 'spa', sim: 'ac', name: 'Spa-Francorchamps', type: 'gp', origin: 'stock', lengthM: 7004, country: 'BE', pitboxes: 24 },
  { key: 'ac:suzuka', folder: 'suzuka', sim: 'ac', name: 'Suzuka GP', type: 'gp', origin: 'mod', lengthM: 5807, country: 'JP', pitboxes: 24 },
  { key: 'ac:laguna', folder: 'laguna', sim: 'ac', name: 'Laguna Seca', type: 'gp', origin: 'stock', lengthM: 3602, country: 'US', pitboxes: 24 },
  { key: 'ac:uk_kart', folder: 'uk_kart', sim: 'ac', name: 'PF International Kart', type: 'kart', origin: 'mod', lengthM: 1382, country: 'GB', pitboxes: 24 },
  { key: 'ac:eu_kart', folder: 'eu_kart', sim: 'ac', name: 'Lonato Kart', type: 'kart', origin: 'mod', lengthM: 1200, country: 'IT', pitboxes: 24 },
  { key: 'ac:intl_kart', folder: 'intl_kart', sim: 'ac', name: 'Suzuka Kart', type: 'kart', origin: 'mod', lengthM: 1264, country: 'JP', pitboxes: 24 }
]

function baseCareer(): CareerState {
  let st = startCareer(emptyCareer(), AT)
  st = { ...st, credits: 5_000_000, licences: ['novice', 'club', 'national', 'international', 'rally-novice'] }
  return buyGarage(st, 'compound')
}

function runSeason(st: CareerState, seriesId: SeriesId, carId: string, region: RegionId, finishPos: number, startDate: string, exactLast = false): CareerState {
  const catalog = allCareerCars([])
  const car = careerCarById(carId) ?? catalog.find((c) => c.id === carId)!
  let cur = st
  let owned = cur.cars.find((c) => c.carId === car.id)
  if (!owned) {
    cur = buyCar(cur, car)
    owned = cur.cars.find((c) => c.carId === car.id)!
  }
  const ser = seriesById(seriesId)!
  const tracks = poolForSeries(ser, TRACKS, ['ac'], region).tracks
  cur = newSeason(cur, { series: seriesId, car, carUid: owned.uid, tier: 1, tracks, fallback: true, level: 'casual', startDate, region })
  const season = cur.seasons.at(-1)!
  const rivalOrder = season.rivals.map((rv, idx) => ({ id: rv.id, position: idx + 1 >= finishPos ? idx + 2 : idx + 1 }))
  for (const r of season.rounds) {
    cur = enterRound(cur, r.id, car, 'casual', new Date(startDate + 'T10:00:00Z'))
    cur = settleRound(cur, r.id, { position: finishPos, basis: 'ac-result', cleanLaps: 5, incidents: 0, spreadOk: true, cleanRun: 5, spread: 0.2 }, car, rivalOrder, startDate + 'T15:00:00Z')
  }
  if (exactLast) {
    // Race results can tie on championship points; set the final championship table explicitly.
    cur = { ...cur, seasons: cur.seasons.map((s) => s.id === season.id ? { ...s, points: -1000, rivals: s.rivals.map((r, i) => ({ ...r, points: 1000 - i })) } : s) }
  }
  return endSeason(cur, season.id, startDate + 'T18:00:00Z')
}

function completedDummySeason(id: string, series: SeriesId, region: RegionId, finalPosition: number) {
  return {
    id, number: 1, series, carUid: 'c1', tier: 1 as const, startDate: AT,
    rounds: [{ id: id + 'r1', index: 1, track: TRACKS[0], fallback: false, date: AT, status: 'done' as const, result: { position: finalPosition, points: 25, prize: 1000, bonuses: [], costs: 0, basis: 'ac-result' as const, clean: true } }],
    rivals: [], done: true, points: 100, finalPosition, region
  }
}

describe('FIA Super Licence points & Formula 1 qualification', () => {
  it('Awards FIA Appendix L Supplement 1 points over the last 3 completed seasons (40 pts required for F1)', () => {
    expect(SUPER_LICENCE_MIN_POINTS).toBe(40)
    const base = baseCareer()

    // F2 International P3 = 40 pts → qualifies immediately
    const f2P3: CareerState = { ...base, seasons: [completedDummySeason('s1', 'f2', 'international', 3)] }
    expect(superLicencePoints(f2P3)).toBe(40)
    expect(superLicenceStatus(f2P3).qualified).toBe(true)
    expect(branchOfferStatus(f2P3, 'f2-f1')).toBe('pending')

    // F2 International P4 (30 pts) + F3 International P6 (9 pts) = 39 pts → NOT enough
    const short: CareerState = {
      ...base,
      seasons: [
        completedDummySeason('s1', 'f3', 'international', 6),
        completedDummySeason('s2', 'f2', 'international', 4)
      ]
    }
    expect(superLicencePoints(short)).toBe(39)
    expect(superLicenceStatus(short).qualified).toBe(false)
    expect(branchOfferStatus(short, 'f2-f1')).toBe('locked')

    // F2 International P4 (30 pts) + F3 International P5 (12 pts) = 42 pts → qualifies!
    const combo: CareerState = {
      ...base,
      seasons: [
        completedDummySeason('s1', 'f3', 'international', 5),
        completedDummySeason('s2', 'f2', 'international', 4)
      ]
    }
    expect(superLicencePoints(combo)).toBe(42)
    expect(superLicenceStatus(combo).qualified).toBe(true)
    expect(branchOfferStatus(combo, 'f2-f1')).toBe('pending')

    // Only the last 3 completed qualifying seasons count
    const oldDropped: CareerState = {
      ...base,
      seasons: [
        completedDummySeason('s1', 'f3', 'international', 1), // 30 pts — drops out of 3-season window
        completedDummySeason('s2', 'f3', 'international', 8), // 5 pts
        completedDummySeason('s3', 'f3', 'international', 8), // 5 pts
        completedDummySeason('s4', 'f2', 'international', 5)  // 20 pts → total 30 < 40
      ]
    }
    expect(superLicencePoints(oldDropped)).toBe(30)
    expect(branchOfferStatus(oldDropped, 'f2-f1')).toBe('locked')
  })
})

describe('Cross-discipline crossover: Single-Seater (F3) → GT3 → Endurance Hypercar', () => {
  it('Completing F3 opens the Iron Lynx F3 → GT3 Factory Crossover without needing Hot Hatch or Touring', () => {
    let st: CareerState = {
      ...baseCareer(),
      seasons: [
        completedDummySeason('s1', 'f3', 'british', 2),
        completedDummySeason('s2', 'f3', 'european', 1),
        completedDummySeason('s3', 'f3', 'international', 1)
      ]
    }
    expect(branchOfferStatus(st, 'formula-gt3')).toBe('pending')
    expect(seriesGate(st, 'gt3').open).toBe(false)
    st = acceptBranchOffer(st, 'formula-gt3', '2028-01-01T10:00:00Z')
    expect(seriesGate(st, 'gt4').open).toBe(true)
    expect(seriesGate(st, 'gt3').open).toBe(true)
    // Touring and Hot Hatch steps were not bypassed, and Endurance still requires proving yourself in GT3
    expect(seriesGate(st, 'touring').open).toBe(false)
    expect(seriesGate(st, 'endurance').open).toBe(false)
  })
})

describe('Results-based promotion, holding back & relegation', () => {
  it('Top 3 promotes National → European → International; P4 holds back; last place relegates down one league', () => {
    let st = baseCareer()
    // P4 in National holds back
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 4, '2027-02-01')
    expect(ladderRegionForSeries(st, 'hothatch')).toBe('british')
    // P3 in National promotes to European
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 3, '2027-05-01')
    expect(ladderRegionForSeries(st, 'hothatch')).toBe('european')
    // Last place in European relegates back to National (british)
    const fieldSize = st.seasons.at(-1)!.rivals.length + 1
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'european', fieldSize, '2027-08-01', true)
    expect(st.seasons.at(-1)!.finalPosition).toBe(st.seasons.at(-1)!.rivals.length + 1)
    expect(ladderRegionForSeries(st, 'hothatch')).toBe('british')
    // Re-promote from National to European (P1), then P2 in European promotes to International
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 1, '2027-11-01')
    expect(ladderRegionForSeries(st, 'hothatch')).toBe('european')
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'european', 2, '2028-02-01')
    expect(ladderRegionForSeries(st, 'hothatch')).toBe('international')
    // Last place in International relegates to European
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'international', fieldSize, '2028-02-01', true)
    expect(st.seasons.at(-1)!.finalPosition).toBe(st.seasons.at(-1)!.rivals.length + 1)
    expect(ladderRegionForSeries(st, 'hothatch')).toBe('european')
  })
})

describe('Save compatibility for legacy offer IDs', () => {
  it('Maps legacy accepted offers (hothatch-pro, kart-f3, rally-touring, touring-endurance) without losing any unlocked series', () => {
    const withLegacyOffer = (legacyId: string): CareerState => ({
      ...baseCareer(),
      inbox: { read: [], starred: [], archived: [], replies: {}, offers: { ['branch:' + legacyId]: { status: 'accepted', at: AT } } }
    })

    const hh = withLegacyOffer('hothatch-pro')
    for (const s of ['touring', 'gt4', 'gt3', 'supercar', 'hypercar', 'club-ferrari', 'club-porsche'] as SeriesId[]) {
      expect(seriesGate(hh, s).open, s).toBe(true)
    }

    const kf = withLegacyOffer('kart-f3')
    expect(seriesGate(kf, 'formula').open).toBe(true)
    expect(seriesGate(kf, 'f3').open).toBe(true)
    expect(seriesGate(kf, 'f2').open).toBe(false)

    const rt = withLegacyOffer('rally-touring')
    expect(seriesGate(rt, 'touring').open).toBe(true)

    const te = withLegacyOffer('touring-endurance')
    expect(seriesGate(te, 'endurance').open).toBe(true)
  })
})

describe('Pinnacles and FIA licence grades', () => {
  it('Each discipline ends at its true real-world pinnacle and LICENCES carry FIA grade metadata', () => {
    const pinnacles = BRANCH_OFFERS.filter((o) => o.pinnacle).map((o) => o.id)
    expect(pinnacles).toEqual(['lmp2-endurance', 'f2-f1', 'rally-wrc'])
    const sum = branchSummary(baseCareer())
    expect(sum[0].pinnacleLabel).toMatch(/Hypercar|Le Mans/i)
    expect(sum[1].pinnacleLabel).toMatch(/Formula 1/i)
    expect(sum[2].pinnacleLabel).toMatch(/Rally1|World Rally/i)
    for (const lic of LICENCES) {
      expect(lic.fiaGrade, lic.id).toBeTruthy()
    }
  })
})

describe('Per-league relegation positions', () => {
  let ready: CareerState

  beforeAll(() => {
    let cur = baseCareer()
    const car = careerCarById('hh-abarth500')!
    cur = buyCar(cur, car)
    const owned = cur.cars.find((c) => c.carId === car.id)!
    const tracks = poolForSeries(seriesById('hothatch')!, TRACKS, ['ac'], 'british').tracks
    cur = newSeason(cur, { series: 'hothatch', car, carUid: owned.uid, tier: 1, tracks, fallback: true, level: 'casual', startDate: '2027-02-01', region: 'british' })
    const season = cur.seasons.at(-1)!
    cur = enterRound(cur, season.rounds[0].id, car, 'casual', new Date('2027-02-01T10:00:00Z'))
    cur = settleRound(cur, season.rounds[0].id, { position: 4, basis: 'ac-result', cleanLaps: 5, incidents: 0, spreadOk: true, cleanRun: 5, spread: 0.2 }, car,
      season.rivals.map((rv, idx) => ({ id: rv.id, position: idx + 1 >= 4 ? idx + 2 : idx + 1 })), '2027-02-01T15:00:00Z')
    ready = cur
  })

  function finish(region: RegionId, pos: number, field = 12): CareerState {
    const cur = structuredClone(ready)
    const season = cur.seasons.at(-1)!
    const settled = season.rounds[0]
    const template = season.rivals[0]
    const rivals = Array.from({ length: field - 1 }, (_, i) => {
      const place = i + 1 >= pos ? i + 2 : i + 1
      return { ...structuredClone(season.rivals[i] ?? template), id: 'relegation-rival-' + i, points: 1000 - place }
    })
    const changed = {
      ...season, region, points: 1000 - pos, rivals, penaltyMoves: undefined,
      rounds: season.rounds.map((r) => ({ ...r, status: 'done' as const, result: settled.result }))
    }
    const prepared: CareerState = {
      ...cur,
      seasons: cur.seasons.map((s) => s.id === season.id ? changed : s),
      ladder: { home: 'british', region, classIndex: 0, bySeries: { hothatch: region } }
    }
    const table = standings(changed)
    expect(table).toHaveLength(field)
    expect(table.findIndex((x) => x.id === 'me') + 1).toBe(pos)
    const ended = endSeason(prepared, season.id, '2027-02-28T18:00:00Z')
    expect(ended.seasons.at(-1)!.finalPosition).toBe(pos)
    return ended
  }

  const league = (st: CareerState) => ladderRegionForSeries(st, 'hothatch')

  it('International: last place relegates to European; second-to-last stays', () => {
    const last = finish('international', 12)
    expect(league(last)).toBe('european')
    const reached = reachedRegionsForSeries(last, 'hothatch')
    const status = regionStatus(regionsDone(last), TRACKS, { home: 'british', region: league(last), reached })
    expect(status.find((x) => x.region.id === 'international')!.unlocked).toBe(true)
    expect(league(finish('international', 11))).toBe('international')
    for (let pos = 1; pos <= 11; pos++) expect(league(finish('international', pos)), 'International P' + pos).toBe('international')
  })

  it('European: bottom 3 relegate to National; the place above them stays', () => {
    expect(league(finish('european', 9))).toBe('european')
    for (const pos of [10, 11, 12]) {
      const st = finish('european', pos)
      expect(league(st), 'European P' + pos).toBe('british')
      expect(reachedRegionsForSeries(st, 'hothatch')).toContain('european')
    }
  })

  it('National: no relegation, including last places', () => {
    for (let pos = 4; pos <= 12; pos++) expect(league(finish('british', pos)), 'National P' + pos).toBe('british')
    expect(league(finish('americas', 12))).toBe('americas')
  })

  it('Promotion is unchanged on every grid size, and Top 3 is never relegated', () => {
    for (let field = 1; field <= 12; field++) {
      for (let pos = 1; pos <= field; pos++) {
        const label = 'field ' + field + ', P' + pos
        const national = finish('british', pos, field)
        const european = finish('european', pos, field)
        const international = finish('international', pos, field)
        if (pos <= 3) {
          expect(league(national), label).toBe('european')
          expect(league(european), label).toBe('international')
          expect(league(international), label).toBe('international')
          if (pos === 1) expect(JSON.stringify(international)).toContain('International champion!')
        } else {
          expect(league(national), label).toBe('british')
          expect(league(european), label).toBe(pos >= field - 2 ? 'british' : 'european')
          expect(league(international), label).toBe(pos === field ? 'european' : 'international')
        }
      }
    }
  }, 60000)

  it('International P1 clears the series when National and European are cleared', () => {
    ready = structuredClone(ready)
    const original = ready
    const prior: CareerState['seasons'] = [
      completedDummySeason('prior-national', 'hothatch', 'british', 1),
      completedDummySeason('prior-european', 'hothatch', 'european', 1)
    ]
    try {
      ready = { ...original, seasons: [...prior, ...original.seasons] }
      const won = finish('international', 1)
      expect(won.ladder?.bySeries?.supercar).toBe('british')
      for (const pos of [2, 3]) {
        const stayed = finish('international', pos)
        expect(league(stayed)).toBe('international')
        expect(stayed.ladder?.bySeries?.supercar).toBeUndefined()
      }
    } finally {
      ready = original
    }
  })
})
