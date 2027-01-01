// Career freedom: players never have to move up the career ladder. They can stay in club level (Hot Hatch) or
// BTCC (Touring) for as many seasons as they like, decline every team offer and keep racing at the same level,
// and re-sign with their current team.
import { describe, expect, it } from 'vitest'
import {
  TEAMS, acceptBranchOffer, acceptSeat, allCareerCars, branchOfferStatus, buyCar, buyGarage, careerCarById,
  declineBranchOffer, declineSeat, emptyCareer, endSeason, enterRound, ladderRegionForSeries, newSeason,
  pendingBranchOffers, poolForSeries, reachedRegionsForSeries, regionStatus, regionsDone, seatOffers, seriesById,
  seriesGate, settleRound, startCareer, type CareerState, type PoolTrack, type RegionId, type SeriesId
} from '../src/shared/career'

const AT = '2027-01-04T10:00:00Z'

const TRACKS: PoolTrack[] = [
  { key: 'ac:brands_indy', folder: 'brands_indy', sim: 'ac', name: 'Brands Hatch Indy', type: 'club', origin: 'stock', lengthM: 1929, country: 'GB', pitboxes: 24 },
  { key: 'ac:silverstone_gp', folder: 'silverstone_gp', sim: 'ac', name: 'Silverstone GP', type: 'gp', origin: 'stock', lengthM: 5891, country: 'GB', pitboxes: 24 },
  { key: 'ac:donington_gp', folder: 'donington_gp', sim: 'ac', name: 'Donington GP', type: 'gp', origin: 'mod', lengthM: 4020, country: 'GB', pitboxes: 24 },
  { key: 'ac:monza', folder: 'monza', sim: 'ac', name: 'Monza', type: 'gp', origin: 'stock', lengthM: 5793, country: 'IT', pitboxes: 24 },
  { key: 'ac:spa', folder: 'spa', sim: 'ac', name: 'Spa-Francorchamps', type: 'gp', origin: 'stock', lengthM: 7004, country: 'BE', pitboxes: 24 },
  { key: 'ac:suzuka', folder: 'suzuka', sim: 'ac', name: 'Suzuka GP', type: 'gp', origin: 'mod', lengthM: 5807, country: 'JP', pitboxes: 24 },
  { key: 'ac:laguna', folder: 'laguna', sim: 'ac', name: 'Laguna Seca', type: 'gp', origin: 'stock', lengthM: 3602, country: 'US', pitboxes: 24 }
]

function baseCareer(): CareerState {
  let st = startCareer(emptyCareer(), AT)
  st = { ...st, credits: 5_000_000, licences: ['novice', 'club', 'national', 'international', 'rally-novice'] }
  return buyGarage(st, 'compound')
}

function runSeason(st: CareerState, seriesId: SeriesId, carId: string, region: RegionId, finishPos: number, startDate: string): CareerState {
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
  expect(season.series).toBe(seriesId)
  expect(season.region).toBe(region)
  const rivalOrder = season.rivals.map((rv, idx) => ({ id: rv.id, position: idx + 1 >= finishPos ? idx + 2 : idx + 1 }))
  for (const r of season.rounds) {
    cur = enterRound(cur, r.id, car, 'casual', new Date(startDate + 'T10:00:00Z'))
    cur = settleRound(cur, r.id, { position: finishPos, basis: 'ac-result', cleanLaps: 5, incidents: 0, spreadOk: true, cleanRun: 5, spread: 0.2 }, car, rivalOrder, startDate + 'T15:00:00Z')
  }
  return endSeason(cur, season.id, startDate + 'T18:00:00Z')
}

const selectable = (st: CareerState, series: SeriesId, region: RegionId) => {
  const ladder = st.ladder ? { home: st.ladder.home, region: ladderRegionForSeries(st, series), reached: reachedRegionsForSeries(st, series) } : undefined
  return regionStatus(regionsDone(st), TRACKS, ladder).find((x) => x.region.id === region)!.unlocked
}

/** Hot Hatch through National, European and International, each won, so the Touring step-up offer is earned. */
function clubToTouringOffer(): CareerState {
  let st = baseCareer()
  st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 1, '2027-02-01')
  st = runSeason(st, 'hothatch', 'hh-abarth500', 'european', 1, '2027-05-01')
  st = runSeason(st, 'hothatch', 'hh-abarth500', 'international', 1, '2027-08-01')
  const scCar = allCareerCars([]).find((c) => c.series === 'supercar')!
  st = runSeason(st, 'supercar', scCar.id, 'british', 1, '2027-10-01')
  st = runSeason(st, 'supercar', scCar.id, 'european', 1, '2028-01-01')
  st = runSeason(st, 'supercar', scCar.id, 'international', 1, '2028-04-01')
  return st
}

describe('Career freedom: staying at club level', () => {
  it('a Top 3 finish opens the next league but the club (National) league stays selectable, for several seasons', () => {
    let st = baseCareer()
    for (let i = 0; i < 4; i++) {
      st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 1, `${2027 + i}-03-01`)
      expect(seriesGate(st, 'hothatch').open).toBe(true)
      expect(selectable(st, 'hothatch', 'british')).toBe(true)
    }
    expect(st.seasons.filter((s) => s.series === 'hothatch' && s.region === 'british')).toHaveLength(4)
    // the ladder still records the promotion (existing behaviour), it just no longer locks the lower league
    expect(ladderRegionForSeries(st, 'hothatch')).toBe('european')
  })

  it('after reaching International, the European and National club leagues can still be raced', () => {
    let st = clubToTouringOffer()
    expect(ladderRegionForSeries(st, 'hothatch')).toBe('international')
    expect(selectable(st, 'hothatch', 'european')).toBe(true)
    expect(selectable(st, 'hothatch', 'british')).toBe(true)
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'european', 5, '2027-11-01')
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 5, '2028-02-01')
    expect(st.seasons.at(-1)!.series).toBe('hothatch')
  })

  it('a league not yet reached stays locked', () => {
    const st = baseCareer()
    expect(selectable(st, 'hothatch', 'european')).toBe(false)
    expect(selectable(st, 'hothatch', 'international')).toBe(false)
    const car = careerCarById('hh-abarth500')!
    const owned = buyCar(st, car)
    const tracks = poolForSeries(seriesById('hothatch')!, TRACKS, ['ac'], 'european').tracks
    expect(() => newSeason(owned, { series: 'hothatch', car, carUid: owned.cars.find((c) => c.carId === car.id)!.uid, tier: 1, tracks, fallback: true, level: 'casual', startDate: '2027-02-01', region: 'european' })).toThrow(/locked/)
  })
})

describe('Career freedom: staying in BTCC (Touring)', () => {
  it('Touring can be raced for several seasons, in any league already reached, without moving up', () => {
    let st = acceptBranchOffer(clubToTouringOffer(), 'supercar-touring', '2027-09-01T10:00:00Z')
    expect(seriesGate(st, 'touring').open).toBe(true)
    const touringCar = allCareerCars([]).find((c) => c.series === 'touring' && c.id === 'tc-audi-tt-cup') ?? allCareerCars([]).find((c) => c.series === 'touring')!
    for (let i = 0; i < 3; i++) {
      st = runSeason(st, 'touring', touringCar.id, 'british', 1, `${2027 + i}-10-01`)
      expect(seriesGate(st, 'touring').open).toBe(true)
      expect(selectable(st, 'touring', 'british')).toBe(true)
    }
    st = runSeason(st, 'touring', touringCar.id, 'european', 1, '2030-10-01')
    st = runSeason(st, 'touring', touringCar.id, 'international', 1, '2031-10-01')
    // reached International: European and National Touring stay open
    expect(selectable(st, 'touring', 'european')).toBe(true)
    expect(selectable(st, 'touring', 'british')).toBe(true)
    st = runSeason(st, 'touring', touringCar.id, 'british', 2, '2032-10-01')
    st = runSeason(st, 'touring', touringCar.id, 'european', 2, '2033-10-01')
    expect(st.seasons.filter((s) => s.series === 'touring')).toHaveLength(7)
    // the next step up (GT4) was never accepted and stays locked
    expect(seriesGate(st, 'gt4').open).toBe(false)
  })

  it('a last-place finish does not force the driver out of the league they were in', () => {
    let st = acceptBranchOffer(clubToTouringOffer(), 'supercar-touring', '2027-09-01T10:00:00Z')
    const touringCar = allCareerCars([]).find((c) => c.series === 'touring')!
    st = runSeason(st, 'touring', touringCar.id, 'british', 1, '2027-10-01')
    st = runSeason(st, 'touring', touringCar.id, 'european', 2, '2028-10-01')
    const field = st.seasons.at(-1)!.rivals.length + 1
    st = runSeason(st, 'touring', touringCar.id, 'international', field, '2029-10-01')
    expect(selectable(st, 'touring', 'international')).toBe(true)
    st = runSeason(st, 'touring', touringCar.id, 'international', 3, '2030-10-01')
    expect(st.seasons.at(-1)!.region).toBe('international')
  })
})

describe('Career freedom: declining offers', () => {
  it('declining the step-up offer keeps club level open, and the offer can be re-opened later', () => {
    let st = clubToTouringOffer()
    expect(branchOfferStatus(st, 'supercar-touring')).toBe('pending')
    st = declineBranchOffer(st, 'supercar-touring', '2027-09-01T10:00:00Z')
    expect(branchOfferStatus(st, 'supercar-touring')).toBe('declined')
    expect(seriesGate(st, 'touring').open).toBe(false)
    for (const region of ['british', 'european', 'international'] as RegionId[]) {
      expect(selectable(st, 'hothatch', region)).toBe(true)
      st = runSeason(st, 'hothatch', 'hh-abarth500', region, 4, region === 'british' ? '2028-02-01' : region === 'european' ? '2028-05-01' : '2028-08-01')
    }
    expect(seriesGate(st, 'hothatch').open).toBe(true)
  })

  it('declining every seat offer leaves the current team and contract in place', () => {
    const team = TEAMS.find((t) => t.minGrade <= 1) ?? TEAMS[0]
    let st = baseCareer()
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 1, '2027-02-01')
    st = { ...st, team: { id: team.id, since: AT } }
    const offers = seatOffers(st)
    expect(offers.some((o) => o.kind === 'renewal' && o.teamId === team.id)).toBe(true)
    for (const o of offers) st = declineSeat(st, o.teamId, AT)
    expect(seatOffers(st).every((o) => o.status === 'declined')).toBe(true)
    expect(st.team?.id).toBe(team.id)
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 3, '2027-06-01')
    expect(st.team?.id).toBe(team.id)
  })

  it('declining every seat offer with no team still leaves club racing open (self-funded)', () => {
    let st = baseCareer()
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 1, '2027-02-01')
    expect(st.team).toBeFalsy()
    for (const o of seatOffers(st)) st = declineSeat(st, o.teamId, AT)
    expect(st.team).toBeFalsy()
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 2, '2027-06-01')
    expect(st.seasons.filter((s) => s.series === 'hothatch')).toHaveLength(2)
  })
})

describe('Career freedom: re-signing the current contract', () => {
  it('the renewal from the current team can be accepted, keeping the same team, season after season', () => {
    const team = TEAMS.find((t) => t.minGrade <= 1) ?? TEAMS[0]
    let st = baseCareer()
    st = { ...st, team: { id: team.id, since: AT } }
    for (let i = 0; i < 3; i++) {
      st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 2, `${2027 + i}-03-01`)
      const renewal = seatOffers(st).find((o) => o.kind === 'renewal')!
      expect(renewal.teamId).toBe(team.id)
      st = acceptSeat(st, team.id, AT)
      expect(st.team?.id).toBe(team.id)
      expect(st.contract?.teamId).toBe(team.id)
    }
  })

  it('declining other teams and accepting the renewal re-signs with the current team', () => {
    const team = TEAMS.find((t) => t.minGrade <= 1) ?? TEAMS[0]
    let st = baseCareer()
    st = { ...st, team: { id: team.id, since: AT } }
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 1, '2027-02-01')
    for (const o of seatOffers(st).filter((x) => x.kind === 'new')) st = declineSeat(st, o.teamId, AT)
    st = acceptSeat(st, team.id, AT)
    expect(st.team?.id).toBe(team.id)
    expect(seatOffers(st).find((o) => o.teamId === team.id)!.status).toBe('accepted')
  })
})
