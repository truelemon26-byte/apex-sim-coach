// Comprehensive tests for Free Roam career progression (Stages 1, 2 & 3),
// save migration, ledger verification, and the ApexFreeRoam CSP Lua app.
import { mkdtempSync, existsSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, describe, expect, it } from 'vitest'
import {
  CAR_MILESTONES, FREE_ROAM_CR_PER_MILE, FREE_ROAM_DAILY_CAP, FREE_ROAM_COLLECTIBLES, KM_PER_MILE, LOCAL_HERO_PURSE,
  LIVERIES, TEST_DRIVE_DISCOUNT_PCT,
  acceptFreeRoamJob, acceptLocalHeroInvite, acceptRivalRoadRun, buildInbox, buildPool, buyCar, buyGarage,
  allCareerCars, careerCarById, collectRentalIncome, completeLocalHeroInvite, computeCruisePayout, driveToTrackBonusForRound,
  emptyCareer, ensureDailyJobs, ensureRivalRoadRuns, freeRoamCareerOf, freeRoamCollectibleStatus, freeRoamDiscountFor,
  freeRoamHubSummary, freeRoamMaps, isCarRented, listCarForRental, newSeason, parseCspFreeRoamTelemetry,
  pendingRentalIncome, planTestDriveFreeRoam, poolForSeries, recallRentedCar, rentalDailyRate,
  serialiseCspFreeRoamState, seriesById, settleFreeRoamSession, startCareer, verifyLedger
} from '../src/shared/career'
import { ensureCspFreeRoamApp, prepareCspFreeRoam, readCspFreeRoamTelemetry } from '../src/main/ac/cspFreeRoamApp'
import { trackKey, type TrackEntry } from '../src/shared/tracklib/library'

const MAP_NEVADA: TrackEntry = {
  key: trackKey('ac', 'horizon_life_nevada_roads', 'north_nevada'),
  sim: 'ac',
  name: 'Nevada Roads North | Horizon Life',
  folder: 'horizon_life_nevada_roads',
  layout: 'north_nevada',
  source: 'mod',
  isMod: true,
  author: 'Horizon Life',
  lengthM: 15000,
  country: 'USA',
  trafficRoute: true,
  routeMarkers: { start: false, timing: false, ab: false, hotlap: false, pits: 27, complete: true },
  aliases: [],
  tags: ['free roam']
} as TrackEntry

const TRACK_LAGUNA: TrackEntry = {
  key: trackKey('ac', 'ks_laguna_seca'),
  sim: 'ac',
  name: 'Laguna Seca',
  folder: 'ks_laguna_seca',
  source: 'scanned',
  isMod: false,
  country: 'USA',
  aiLine: 'ks_laguna_seca/ai/fast_lane.ai',
  aliases: [],
  tags: ['circuit']
} as TrackEntry

function baseCareer() {
  const hh = careerCarById('hh-abarth500')!
  let st = buyGarage(startCareer(emptyCareer(), '2027-01-01T10:00:00Z'), 'unit')
  st = buyCar(st, hh, '2027-01-01T10:01:00Z')
  st = { ...st, links: { 'hh-abarth500': { carId: 'abarth500', sim: 'ac' } as never } }
  return st
}

describe('Stage 1: Cruise credits, multipliers, daily cap, car milestones & Hub summary', () => {
  it('pays credits per mile with night, rain, heavy traffic & clean-drive bonuses and enforces daily cap', () => {
    const p1 = computeCruisePayout({ metres: 10 * KM_PER_MILE * 1000, timeMin: 12 * 60, weather: '3_clear', traffic: 'light', clean: true, dailyEarned: 0 })
    expect(p1.baseCr).toBe(10 * FREE_ROAM_CR_PER_MILE)
    expect(p1.cleanBonusCr).toBeGreaterThanOrEqual(100)
    expect(p1.paid).toBe(p1.baseCr + p1.cleanBonusCr)
    expect(p1.capped).toBe(false)

    const pNightRainBusy = computeCruisePayout({ metres: 10 * KM_PER_MILE * 1000, timeMin: 22 * 60, weather: '7_rain', traffic: 'busy', clean: true, dailyEarned: 0 })
    expect(pNightRainBusy.paid).toBeGreaterThan(p1.paid)
    expect(pNightRainBusy.lines.map((l) => l.label).join(' ')).toMatch(/Night.*Wet.*Heavy traffic.*Clean/s)

    const pDirty = computeCruisePayout({ metres: 10 * KM_PER_MILE * 1000, timeMin: 12 * 60, weather: '3_clear', traffic: 'light', clean: false, dailyEarned: 0 })
    expect(pDirty.cleanBonusCr).toBe(0)

    const pCapped = computeCruisePayout({ metres: 200 * KM_PER_MILE * 1000, timeMin: 22 * 60, weather: '7_rain', traffic: 'busy', clean: true, dailyEarned: 2200 })
    expect(pCapped.paid).toBe(FREE_ROAM_DAILY_CAP - 2200)
    expect(pCapped.capped).toBe(true)
    expect(pCapped.remainingCap).toBe(0)
  })

  it('unlocks per-car 100, 500 and 1,000 mile liveries, helmet and Trophy Room plaques', () => {
    const st = baseCareer()
    const carUid = st.cars[0]!.uid
    const maps = freeRoamMaps([MAP_NEVADA])
    const res = settleFreeRoamSession(st, {
      metres: 1050 * KM_PER_MILE * 1000,
      mapKey: MAP_NEVADA.key,
      carUid,
      timeMin: 12 * 60,
      weather: '3_clear',
      traffic: 'light',
      clean: true,
      mapInfo: maps[0],
      at: '2027-01-02T10:00:00Z'
    })
    expect(res.carMilestones.map((m) => m.miles)).toEqual([100, 500, 1000])
    expect(res.state.liveries).toContain('lv-fr-touring')
    expect(res.state.liveries).toContain('lv-fr-grandtour')
    expect(LIVERIES.some((l) => l.id === 'lv-fr-touring' && l.unlock)).toBe(true)
    expect(res.state.helmets.owned.length).toBeGreaterThan(st.helmets.owned.length)
    expect(res.state.trophies.some((t) => t.title.includes('1,000-Mile Legend'))).toBe(true)
    expect(verifyLedger(res.state).ok).toBe(true)
    expect(CAR_MILESTONES.length).toBe(3)
  })

  it('migrates legacy saves without freeRoam.career safely', () => {
    const legacy = baseCareer()
    expect(legacy.freeRoam).toBeUndefined()
    const c = freeRoamCareerOf(legacy)
    expect(c.dailyCredits.earned).toBe(0)
    expect(c.jobs.items).toEqual([])
    const hub = freeRoamHubSummary(legacy, '2027-01-02T10:00:00Z')
    expect(hub.dailyCap).toBe(FREE_ROAM_DAILY_CAP)
    expect(hub.earnedToday).toBe(0)
  })
})

describe('Stage 2: Sponsor jobs, Dealership test drives, Car rentals, Exploration & Local Hero', () => {
  it('generates daily sponsor jobs and pays credits + reputation on completion', () => {
    let st = baseCareer()
    const maps = freeRoamMaps([MAP_NEVADA])
    st = ensureDailyJobs(st, maps, '2027-01-02T09:00:00Z')
    const jobs = freeRoamCareerOf(st).jobs.items
    expect(jobs.length).toBe(3)
    const delivery = jobs.find((j) => j.kind === 'delivery')!
    st = acceptFreeRoamJob(st, delivery.id)
    expect(freeRoamCareerOf(st).activeJobId).toBe(delivery.id)

    const res = settleFreeRoamSession(st, {
      metres: 6 * KM_PER_MILE * 1000,
      mapKey: MAP_NEVADA.key,
      carUid: st.cars[0]!.uid,
      timeMin: 12 * 60,
      weather: '3_clear',
      traffic: 'light',
      clean: true,
      mapInfo: maps[0],
      at: '2027-01-02T10:00:00Z'
    })
    expect(res.jobsCompleted.some((j) => j.id === delivery.id)).toBe(true)
    expect(res.state.reputation).toBeGreaterThan(st.reputation)
    expect(verifyLedger(res.state).ok).toBe(true)
  })

  it('grants a Dealership test-drive discount after 3+ clean miles and applies it in buyCar', () => {
    let st = baseCareer()
    const targetCar = allCareerCars(st.modList).find((c) => c.series === 'hothatch' && c.id !== 'hh-abarth500')!
    st = { ...st, credits: st.credits + 100_000, ledger: [...st.ledger, { id: 'tx-seed', at: '2027-01-02T08:00:00Z', amount: 100_000, kind: 'prize', label: 'Seed', balanceAfter: st.credits + 100_000 }], links: { ...st.links, [targetCar.id]: { carId: 'test_car', sim: 'ac' } as never } }
    const maps = freeRoamMaps([MAP_NEVADA])
    const tdPlan = planTestDriveFreeRoam(st, [MAP_NEVADA], targetCar, {
      mapKey: MAP_NEVADA.key, timeMin: 660, weather: '3_clear', traffic: 'light', timeMult: 1,
      driverName: 'Smokey', weathers: ['3_clear'], id: 'td-1',
      twoReal: { enabled: false, status: { installed: false, version: null, modeInstalled: false, csp: { present: false, build: null }, trackTraffic: null } }
    })
    expect(tdPlan.ok).toBe(true)
    expect(tdPlan.spec?.tag.kind).toBe('freeroam')

    const res = settleFreeRoamSession(st, {
      metres: 4 * KM_PER_MILE * 1000,
      mapKey: MAP_NEVADA.key,
      carUid: `td:${targetCar.id}`,
      timeMin: 660,
      weather: '3_clear',
      traffic: 'light',
      clean: true,
      testDriveCar: targetCar,
      mapInfo: maps[0],
      at: '2027-01-02T10:00:00Z'
    })
    expect(res.testDriveEarned?.pct).toBe(TEST_DRIVE_DISCOUNT_PCT)
    const disc = freeRoamDiscountFor(res.state, targetCar)
    expect(disc).not.toBeNull()
    const beforeBuy = res.state.credits
    const bought = buyCar(res.state, targetCar, '2027-01-02T11:00:00Z')
    expect(beforeBuy - bought.credits).toBe(disc!.finalPrice)
    expect(freeRoamDiscountFor(bought, targetCar)).toBeNull() // consumed once
    expect(verifyLedger(bought).ok).toBe(true)
  })

  it('rents spare garage & sponsor-storage cars for daily passive income', () => {
    let st = baseCareer()
    const car2 = careerCarById('hh-abarth500')!
    st = { ...st, sponsorStorage: [{ uid: 'sp-1', carId: car2.id, sponsorName: 'Abarth', storedAt: '2027-01-01T10:00:00Z' }] }
    expect(rentalDailyRate(car2.price)).toBeGreaterThanOrEqual(150)

    st = listCarForRental(st, 'sp-1', 'sponsor', '2027-01-01T10:00:00Z')
    expect(isCarRented(st, 'sp-1')).toBe(true)
    const pend = pendingRentalIncome(st, '2027-01-04T10:00:00Z')
    expect(pend.total).toBe(rentalDailyRate(car2.price) * 3)

    const col = collectRentalIncome(st, '2027-01-04T10:00:00Z')
    expect(col.collected).toBe(pend.total)
    expect(verifyLedger(col.state).ok).toBe(true)

    const recalled = recallRentedCar(col.state, 'sp-1', '2027-01-04T10:05:00Z')
    expect(isCarRented(recalled.state, 'sp-1')).toBe(false)
  })

  it('tracks 500 m sectors, unlocks exploration collectibles & triggers Local Hero invite at 100%', () => {
    const st = baseCareer()
    const maps = freeRoamMaps([MAP_NEVADA])
    const sectors = Array.from({ length: 24 }, (_, i) => `${i},0`)
    const res = settleFreeRoamSession(st, {
      metres: 15_000,
      mapKey: MAP_NEVADA.key,
      carUid: st.cars[0]!.uid,
      timeMin: 22 * 60,
      weather: '3_clear',
      traffic: 'light',
      clean: true,
      csp: { sectors, peakKmh: 210, collisions: 0, maxDamage: 0 },
      mapInfo: maps[0],
      entries: [MAP_NEVADA, TRACK_LAGUNA],
      at: '2027-01-02T22:30:00Z'
    })
    expect(res.newSectors).toBe(24)
    expect(res.mapExploredPct).toBe(100)
    expect(res.localHeroUnlocked).not.toBeNull()
    expect(res.localHeroUnlocked!.trackName).toBe('Laguna Seca')
    expect(res.collectiblesUnlocked).toContain('fr-col-compass')
    expect(res.collectiblesUnlocked).toContain('fr-col-local-hero')
    expect(freeRoamCollectibleStatus(res.state).length).toBe(FREE_ROAM_COLLECTIBLES.length)

    let s2 = acceptLocalHeroInvite(res.state, res.localHeroUnlocked!.id)
    s2 = completeLocalHeroInvite(s2, res.localHeroUnlocked!.id, '2027-01-03T10:00:00Z')
    expect(s2.credits).toBe(res.state.credits + LOCAL_HERO_PURSE)
    expect(verifyLedger(s2).ok).toBe(true)
  })
})

describe('Stage 3: CSP zones, Rival Road Runs, Drive-to-Track, Inbox & Lua app installer', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'apex-fr-csp-'))
  afterAll(() => rmSync(tmp, { recursive: true, force: true }))

  it('awards speed trap / avg-speed / P2P PBs, beats time-based Rival Road Runs, earns Drive-to-Track & generates Inbox emails', () => {
    let st = baseCareer()
    const hh = careerCarById('hh-abarth500')!
    const tracks = poolForSeries(seriesById('hothatch')!, buildPool([TRACK_LAGUNA]), ['ac']).tracks
    st = newSeason(st, { series: 'hothatch', car: hh, carUid: st.cars[0]!.uid, tier: 1, tracks, fallback: true, level: 'casual', startDate: '2027-01-02T09:00:00Z', seed: 'fr-test' })
    const maps = freeRoamMaps([MAP_NEVADA])
    st = ensureRivalRoadRuns(st, maps, '2027-01-02T09:00:00Z')
    const run = freeRoamCareerOf(st).rivalRuns[0]!
    st = acceptRivalRoadRun(st, run.id)

    const res = settleFreeRoamSession(st, {
      metres: 5 * KM_PER_MILE * 1000,
      mapKey: MAP_NEVADA.key,
      carUid: st.cars[0]!.uid,
      timeMin: 12 * 60,
      weather: '3_clear',
      traffic: 'light',
      clean: true,
      csp: {
        peakKmh: 245,
        collisions: 0,
        maxDamage: 0,
        best1kmSec: 18.2,
        best3kmSec: run.targetSec - 3.5,
        sectors: ['0,0', '1,0'],
        zoneHits: [
          { id: 'st_1', name: 'Speed Trap #1', kind: 'speedtrap', value: 238 },
          { id: 'avg_1', name: 'Avg Speed #1', kind: 'avgspeed', value: 162, distanceM: 1200 },
          { id: 'p2p_1', name: 'Timed Run #1', kind: 'p2p', value: 52.4, distanceM: 2500 }
        ]
      },
      mapInfo: maps[0],
      entries: [MAP_NEVADA, TRACK_LAGUNA],
      at: '2027-01-02T11:00:00Z'
    })

    expect(res.zonePbs.length).toBe(3)
    expect(res.rivalsBeaten.length).toBe(1)
    expect(res.driveToTrackEarned).not.toBeNull()
    expect(driveToTrackBonusForRound(res.state, res.driveToTrackEarned!.roundId)).not.toBeNull()
    expect(verifyLedger(res.state).ok).toBe(true)

    const mail = buildInbox(res.state)
    expect(mail.some((m) => m.id.startsWith('fr-rival:'))).toBe(true)
    expect(mail.some((m) => m.id.startsWith('fr-log:'))).toBe(true)
  })

  it('installs ApexFreeRoam CSP Lua app, serialises INI state and parses JSON session telemetry', async () => {
    const acRoot = join(tmp, 'ac')
    const docs = join(tmp, 'docs')
    mkdirSync(acRoot, { recursive: true })
    mkdirSync(join(docs, 'out'), { recursive: true })

    const updated = await ensureCspFreeRoamApp(acRoot)
    expect(updated).toEqual(['manifest.ini', 'ApexFreeRoam.lua'])
    expect(existsSync(join(acRoot, 'apps', 'lua', 'ApexFreeRoam', 'ApexFreeRoam.lua'))).toBe(true)

    const ini = serialiseCspFreeRoamState({ enabled: true, sessionId: 'fr-1', mapFolder: 'horizon_life_nevada_roads', mapKey: MAP_NEVADA.key, carModel: 'abarth500', carUid: 'car1', rivalTargetSec: 75, rivalDistanceM: 3000, updatedAt: '2027-01-02T10:00:00Z' })
    expect(ini).toContain('ENABLED=1')
    expect(ini).toContain('RIVAL_TARGET_SEC=75')

    const prep = await prepareCspFreeRoam(acRoot, docs, { tag: { kind: 'freeroam', id: 'fr-1', label: 'FR' }, session: 'freeroam', car: { model: 'abarth500' }, track: { folder: 'horizon_life_nevada_roads', layout: null }, driverName: 'Smokey', grid: [], aiLevel: 90, weather: '3_clear', timeMin: 660, timeMult: 1, ambientC: 22, roadC: 30, penalties: false, jumpStartPenalty: 0, fixedSetup: false })
    expect(prep.installed).toBe(true)
    expect(readFileSync(prep.stateFile!, 'utf8')).toContain('SESSION_ID=fr-1')

    writeFileSync(join(docs, 'out', 'apex_freeroam_session.json'), JSON.stringify({
      sessionId: 'fr-1', mapFolder: 'horizon_life_nevada_roads', metres: 4200, peakKmh: 215, collisions: 0, maxDamage: 0,
      sectors: ['0,0', '1,0', '1,0'], best1kmSec: 19.5, best3kmSec: 61.2,
      zoneHits: [{ id: 'st_1', name: 'Speed Trap #1', kind: 'speedtrap', value: 214.6 }]
    }))
    const parsed = await readCspFreeRoamTelemetry(docs, 'fr-1')
    expect(parsed).not.toBeNull()
    expect(parsed!.sectors).toEqual(['0,0', '1,0'])
    expect(parsed!.zoneHits?.[0]?.value).toBeCloseTo(214.6, 1)
    expect(parseCspFreeRoamTelemetry('not-json')).toBeNull()
  })
})
