import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import * as career from '../src/shared/career'
import {
  GARAGES, GARAGE_TRADE_IN, SUPERCAR_SPONSOR_BRANDS, SUPERCAR_STEPUP_SPONSOR_ID,
  acceptBranchOffer, acceptSponsorOffer, allCareerCars, branchOfferStatus, buildInbox,
  buyCar, buyGarage, careerCarById, emptyCareer, endSeason, enterRound, garageCapacity,
  ladderRegionForSeries, migrateCareer, moveSponsorCarToGarage, newSeason, poolForSeries,
  reachedRegionsForSeries, seriesById, seriesGate, settleRound, startCareer,
  supercarGarageUpgradeGrant, supercarManufacturerOffer, type CareerState, type PoolTrack, type RegionId, type SeriesId
} from '../src/shared/career'

const AT = '2027-01-04T10:00:00Z'

const TRACKS: PoolTrack[] = [
  { key: 'ac:brands_indy', folder: 'brands_indy', sim: 'ac', name: 'Brands Hatch Indy', type: 'club', origin: 'stock', lengthM: 1929, country: 'GB', pitboxes: 24 },
  { key: 'ac:silverstone_gp', folder: 'silverstone_gp', sim: 'ac', name: 'Silverstone GP', type: 'gp', origin: 'stock', lengthM: 5891, country: 'GB', pitboxes: 24 },
  { key: 'ac:donington_gp', folder: 'donington_gp', sim: 'ac', name: 'Donington GP', type: 'gp', origin: 'mod', lengthM: 4020, country: 'GB', pitboxes: 24 },
  { key: 'ac:monza', folder: 'monza', sim: 'ac', name: 'Monza', type: 'gp', origin: 'stock', lengthM: 5793, country: 'IT', pitboxes: 24 },
  { key: 'ac:spa', folder: 'spa', sim: 'ac', name: 'Spa-Francorchamps', type: 'gp', origin: 'stock', lengthM: 7004, country: 'BE', pitboxes: 24 },
  { key: 'ac:imola', folder: 'imola', sim: 'ac', name: 'Imola', type: 'gp', origin: 'stock', lengthM: 4909, country: 'IT', pitboxes: 24 },
  { key: 'ac:suzuka', folder: 'suzuka', sim: 'ac', name: 'Suzuka GP', type: 'gp', origin: 'mod', lengthM: 5807, country: 'JP', pitboxes: 24 },
  { key: 'ac:laguna', folder: 'laguna', sim: 'ac', name: 'Laguna Seca', type: 'gp', origin: 'stock', lengthM: 3602, country: 'US', pitboxes: 24 },
  { key: 'ac:interlagos', folder: 'interlagos', sim: 'ac', name: 'Interlagos', type: 'gp', origin: 'mod', lengthM: 4309, country: 'BR', pitboxes: 24 }
]

function makeCareer(opts?: { garage?: 'lockup' | 'unit' | 'none' }): CareerState {
  let st = startCareer(emptyCareer(), AT)
  st = { ...st, credits: 500_000, licences: ['novice', 'club', 'national'] }
  if (opts?.garage === 'none') {
    st = { ...st, garage: null }
  } else {
    st = buyGarage(st, opts?.garage ?? 'lockup')
  }
  return st
}

function runSeason(st: CareerState, series: SeriesId, carId: string, region: RegionId, finishPos: number, startDate: string): CareerState {
  const catalog = allCareerCars(st.modList)
  const car = careerCarById(carId) ?? catalog.find((c) => c.id === carId)!
  let cur = st
  let owned = cur.cars.find((c) => c.carId === car.id)
  if (!owned) {
    cur = buyCar(cur, car, startDate + 'T08:00:00Z')
    owned = cur.cars.find((c) => c.carId === car.id)!
  }
  const pool = poolForSeries(seriesById(series)!, TRACKS, ['ac'], region).tracks
  cur = newSeason(cur, { series, car, carUid: owned.uid, tier: 1, tracks: pool, fallback: true, level: 'casual', startDate, region })
  const season = cur.seasons.at(-1)!
  const rivalOrder = season.rivals.map((rv, idx) => ({ id: rv.id, position: idx + 1 >= finishPos ? idx + 2 : idx + 1 }))
  for (const r of season.rounds) {
    cur = enterRound(cur, r.id, car, 'casual', new Date(startDate + 'T10:00:00Z'))
    cur = settleRound(cur, r.id, { position: finishPos, basis: 'ac-result', cleanLaps: 5, incidents: 0, spreadOk: true, cleanRun: 5, spread: 0.2 }, car, rivalOrder, startDate + 'T15:00:00Z')
  }
  return endSeason(cur, season.id, startDate + 'T18:00:00Z')
}

function winHotHatchTriple(st: CareerState): CareerState {
  let s = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 1, '2027-02-01')
  s = runSeason(s, 'hothatch', 'hh-abarth500', 'european', 1, '2027-05-01')
  s = runSeason(s, 'hothatch', 'hh-abarth500', 'international', 1, '2027-08-01')
  return s
}

describe('Super Car series direct progression & manufacturer sponsorship', () => {
  it('removes the old invite-only Super Car Cup exports and invitation emails', () => {
    expect('superCupInvite' in career).toBe(false)
    expect('acceptSuperCup' in career).toBe(false)
    expect('activeSuperCup' in career).toBe(false)
    const st = winHotHatchTriple(makeCareer({ garage: 'unit' }))
    const mail = buildInbox(st)
    expect(mail.some((e) => e.id.startsWith('supercup-invite:'))).toBe(false)
  })

  it('Hot Hatch National, European & International P1 progresses directly into Super Car National', () => {
    let st = makeCareer({ garage: 'unit' })
    expect(seriesGate(st, 'supercar').open).toBe(false)

    st = runSeason(st, 'hothatch', 'hh-abarth500', 'british', 1, '2027-02-01')
    expect(seriesGate(st, 'supercar').open).toBe(false)
    st = runSeason(st, 'hothatch', 'hh-abarth500', 'european', 1, '2027-05-01')
    expect(seriesGate(st, 'supercar').open).toBe(false)

    st = runSeason(st, 'hothatch', 'hh-abarth500', 'international', 1, '2027-08-01')
    // Direct progression: no pending invitation or accept gate required
    expect(branchOfferStatus(st, 'hothatch-supercar')).toBe('accepted')
    expect(seriesGate(st, 'supercar').open).toBe(true)
    expect(ladderRegionForSeries(st, 'supercar')).toBe('british')
    expect(st.licences).toContain('national')
  })

  it('sends an official manufacturer sponsorship email with logo, letterhead header, free installed supercar and exact L1->L2 garage upgrade grant', () => {
    // Verify every configured manufacturer brand logo asset exists on disk
    const brandsDir = path.resolve(process.cwd(), 'src/renderer/src/assets/brands')
    const files = fs.readdirSync(brandsDir).map((f) => f.replace(/\.[^.]+$/, '').toLowerCase())
    for (const b of SUPERCAR_SPONSOR_BRANDS) {
      expect(files, `missing brand logo asset for ${b.logoKey}`).toContain(b.logoKey)
    }

    let st = makeCareer({ garage: 'unit' })
    // Mark a specific supercar as installed/linked in AC; selection must prefer installed cars
    st = { ...st, links: { 'sc-mclaren-570s': { sim: 'ac', carId: 'ks_mclaren_570s', name: 'McLaren 570S' } } }
    st = winHotHatchTriple(st)

    const offer = supercarManufacturerOffer(st)!
    expect(offer.earned).toBe(true)
    expect(offer.claimed).toBe(false)
    expect(offer.installed).toBe(true)
    expect(offer.car.id).toBe('sc-mclaren-570s')
    expect(offer.brand.logoKey).toBe('mclaren')

    // Exact cash award = Level 1 (Lock-up) -> Level 2 (Industrial unit) net upgrade cost
    const expectedGrant = GARAGES[1].price - Math.round(GARAGES[0].price * GARAGE_TRADE_IN)
    expect(expectedGrant).toBe(39000)
    expect(supercarGarageUpgradeGrant().amount).toBe(expectedGrant)
    expect(offer.garageUpgradeGrant).toBe(expectedGrant)

    const mail = buildInbox(st)
    const email = mail.find((e) => e.id === `offer:sponsor:${SUPERCAR_STEPUP_SPONSOR_ID}`)
    expect(email).toBeDefined()
    expect(email!.brand?.logo).toBe('mclaren')
    expect(email!.brand?.org).toContain('McLaren')
    const docSec = email!.sections.find((s) => s.kind === 'manufacturer-award-doc')
    expect(docSec).toBeDefined()
    if (docSec && docSec.kind === 'manufacturer-award-doc') {
      expect(docSec.doc.logoKey).toBe('mclaren')
      expect(docSec.doc.manufacturerName).toContain('McLaren')
      expect(docSec.doc.documentTitle).toContain('OFFICIAL MANUFACTURER SPONSORSHIP')
      expect(docSec.doc.carId).toBe('sc-mclaren-570s')
      expect(docSec.doc.garageUpgradeGrant).toBe(expectedGrant)
    }

    // Accepting in a garage with a free bay delivers the free supercar straight to the garage + exact 39,000 cr grant
    const creditsBefore = st.credits
    const accepted = acceptSponsorOffer(st, SUPERCAR_STEPUP_SPONSOR_ID, '2027-08-05T10:00:00Z')
    expect(accepted.credits - creditsBefore).toBe(expectedGrant)
    const delivered = accepted.cars.find((c) => c.carId === 'sc-mclaren-570s')
    expect(delivered).toBeDefined()
    expect(delivered!.spent).toBe(0)
    expect(accepted.sponsorStorage ?? []).toHaveLength(0)
    // Cannot be claimed twice
    expect(() => acceptSponsorOffer(accepted, SUPERCAR_STEPUP_SPONSOR_ID)).toThrow(/already claimed/)
  })

  it('sends the free supercar to Sponsor storage when garage is full or absent, blocks racing it, and moves it to the garage once space frees up', () => {
    // Player has a 1-bay Lock-up garage occupied by their Hot Hatch (0 free bays)
    let st = makeCareer({ garage: 'lockup' })
    st = { ...st, links: { 'sc-ferrari-458': { sim: 'ac', carId: 'ferrari_458', name: 'Ferrari 458 Italia' } } }
    st = winHotHatchTriple(st)
    expect(garageCapacity(st)!.free).toBe(0)

    const creditsBefore = st.credits
    const expectedGrant = supercarGarageUpgradeGrant().amount
    st = acceptSponsorOffer(st, SUPERCAR_STEPUP_SPONSOR_ID, '2027-08-05T10:00:00Z')
    expect(st.credits - creditsBefore).toBe(expectedGrant)
    // Free car went to Sponsor storage, NOT into st.cars
    expect(st.cars.some((c) => c.carId === 'sc-ferrari-458')).toBe(false)
    expect(st.sponsorStorage).toHaveLength(1)
    const stored = st.sponsorStorage![0]
    expect(stored.carId).toBe('sc-ferrari-458')

    // Stored car cannot be raced until moved to the garage
    const ferrariDef = allCareerCars(st.modList).find((c) => c.id === 'sc-ferrari-458')!
    const pool = poolForSeries(seriesById('supercar')!, TRACKS, ['ac'], 'british').tracks
    expect(() => newSeason(st, { series: 'supercar', car: ferrariDef, carUid: stored.uid, tier: 1, tracks: pool, fallback: true, level: 'casual', startDate: '2027-09-01', region: 'british' }))
      .toThrow(/Sponsor storage/)

    // Cannot move while garage still has 0 free bays
    expect(() => moveSponsorCarToGarage(st, stored.uid)).toThrow(/No free bay/)

    // Upgrade from Lock-up (L1) to Industrial unit (L2) using the sponsorship grant, then move car to garage
    st = buyGarage(st, 'unit')
    expect(garageCapacity(st)!.free).toBeGreaterThan(0)
    st = moveSponsorCarToGarage(st, stored.uid, '2027-08-06T10:05:00Z')
    expect(st.sponsorStorage).toHaveLength(0)
    const moved = st.cars.find((c) => c.uid === stored.uid)
    expect(moved).toBeDefined()
    expect(moved!.spent).toBe(0)

    // Now it CAN enter Super Car National!
    st = newSeason(st, { series: 'supercar', car: ferrariDef, carUid: moved!.uid, tier: 1, tracks: pool, fallback: true, level: 'casual', startDate: '2027-09-01', region: 'british' })
    expect(st.seasons.at(-1)!.series).toBe('supercar')
    expect(st.seasons.at(-1)!.region).toBe('british')
  })

  it('also places the free supercar in Sponsor storage when the player owns no garage at all', () => {
    let st = winHotHatchTriple(makeCareer({ garage: 'unit' }))
    st = { ...st, garage: null, links: { 'sc-audi-r8-plus': { sim: 'ac', carId: 'ks_audi_r8_plus', name: 'Audi R8 V10 Plus' } } }
    st = acceptSponsorOffer(st, SUPERCAR_STEPUP_SPONSOR_ID, '2027-08-05T10:00:00Z')
    expect(st.sponsorStorage).toHaveLength(1)
    expect(st.sponsorStorage![0].carId).toBe('sc-audi-r8-plus')
    expect(() => moveSponsorCarToGarage(st, st.sponsorStorage![0].uid)).toThrow(/Buy a garage/)
  })

  it('winning Super Car National, European & International progresses to Touring (next stage) while keeping reached leagues selectable', () => {
    let st = makeCareer({ garage: 'unit' })
    st = winHotHatchTriple(st)
    const scCar = allCareerCars([]).find((c) => c.series === 'supercar')!

    st = runSeason(st, 'supercar', scCar.id, 'british', 1, '2027-09-01')
    expect(ladderRegionForSeries(st, 'supercar')).toBe('european')
    expect(branchOfferStatus(st, 'supercar-touring')).toBe('locked')

    st = runSeason(st, 'supercar', scCar.id, 'european', 1, '2027-11-01')
    expect(ladderRegionForSeries(st, 'supercar')).toBe('international')
    expect(branchOfferStatus(st, 'supercar-touring')).toBe('locked')

    st = runSeason(st, 'supercar', scCar.id, 'international', 1, '2028-01-01')
    expect(branchOfferStatus(st, 'supercar-touring')).toBe('pending')
    // Career freedom: every reached supercar league remains selectable
    expect(reachedRegionsForSeries(st, 'supercar')).toEqual(expect.arrayContaining(['british', 'european', 'international']))

    st = acceptBranchOffer(st, 'supercar-touring', '2028-02-01T10:00:00Z')
    expect(seriesGate(st, 'touring').open).toBe(true)
  })

  it('migrates old saves with legacy cup.super data: restores paused ladder/offers, keeps trophies, strips cup.super, and defaults sponsorStorage', () => {
    const base = makeCareer({ garage: 'unit' })
    const legacy = {
      ...base,
      ladder: { home: 'british', region: 'british', classIndex: 0, bySeries: { hothatch: 'british' } },
      inbox: { read: [], starred: [], archived: [], replies: {}, offers: {} },
      cup: {
        decisions: [],
        seasons: [],
        awards: [],
        super: {
          unlocked: { national: true, european: false, international: false },
          decisions: [],
          seasons: [],
          awards: [{ id: 'super-car-cup/national/champion', at: '2027-06-01T12:00:00Z', cupSeasonId: 'sc1', title: 'National Super Car Cup champion' }],
          pause: {
            cupId: 'sc1',
            ladder: { home: 'british', region: 'european', classIndex: 0, bySeries: { hothatch: 'european' } },
            offers: { 'branch:touring-gt4': { status: 'accepted', at: '2027-05-01T10:00:00Z' } },
            hadInbox: true
          }
        }
      }
    }
    const migrated = migrateCareer(legacy)
    expect('super' in (migrated.cup ?? {})).toBe(false)
    expect(migrated.ladder?.region).toBe('european')
    expect(migrated.ladder?.bySeries?.hothatch).toBe('european')
    expect(migrated.inbox?.offers['branch:touring-gt4']?.status).toBe('accepted')
    expect(migrated.cup?.awards.some((a) => a.id === 'super-car-cup/national/champion')).toBe(true)
    expect(migrated.sponsorStorage).toEqual([])
  })
})
