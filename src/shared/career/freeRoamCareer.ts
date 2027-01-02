// Free Roam career progression (Stages 1, 2 & 3):
// - Stage 1: Credits per mile with daily cap, night/rain/busy-traffic multipliers, clean-drive bonus,
//            per-car 100/500/1000-mile cosmetic unlocks & Trophy Room plaques, Hub daily summary.
// - Stage 2: Daily Sponsor Free Roam jobs, Dealership test drives with purchase discount,
//            Garage & Sponsor-storage car rentals, Map exploration sectors/collectibles & Local Hero race invites.
// - Stage 3: CSP Lua speed traps / average-speed zones / point-to-point timed runs (player-placed or auto-recorded),
//            time-based Rival Road Runs, Drive-to-Track pre-weekend bonus, Inbox & Narrator event records.
//
// Solo and offline only. Every credit movement goes through tx() so verifyLedger() always passes.
// Old saves without freeRoam.career migrate cleanly via freeRoamCareerOf().

import { HELMET_LIVERIES, RIVAL_NAMES, SPONSORS, fmtCr, type CareerCar, type HelmetLiveryId } from './catalog'
import { tx, news, type CareerState, type OwnedCar, type Trophy } from './engine'
import { KM_PER_MILE, folderOfKey, freeRoamOf, mapId, mapTitleFor, recordFreeRoam, regionLabelFor, type FreeRoamMap, type TrafficLevel } from './freeRoam'
import type { FreeRoamCspTelemetry, FreeRoamZoneHit } from './cspFreeRoam'
import { allCareerCars } from './mapping'
import { countryCode } from './regions'
import type { TrackEntry } from '../tracklib/library'

// ───────────────────────────── Economy constants (balanced vs clubman/national race payouts)

/** Base cruise pay per mile driven in Free Roam. */
export const FREE_ROAM_CR_PER_MILE = 35
/** Minimum miles in a session before cruise credits are paid. */
export const FREE_ROAM_MIN_PAY_MILES = 0.5
/** Maximum cruise credits earned per calendar day (prevents farming; ~1-2 clubman race weekends). */
export const FREE_ROAM_DAILY_CAP = 2500

export const NIGHT_BONUS_PCT = 0.30
export const RAIN_BONUS_PCT = 0.25
export const BUSY_TRAFFIC_BONUS_PCT = 0.20
export const CLEAN_DRIVE_BONUS_PCT = 0.25
export const CLEAN_DRIVE_MIN_CR = 100
export const CLEAN_DRIVE_MAX_CR = 300
export const CLEAN_DRIVE_MIN_MILES = 1.0

export const TEST_DRIVE_MIN_MILES = 3.0
export const TEST_DRIVE_DISCOUNT_PCT = 7
export const TEST_DRIVE_DISCOUNT_MAX_CR = 15000

export const RENTAL_RATE_PCT = 0.012
export const RENTAL_MIN_DAILY_CR = 150
export const RENTAL_MAX_DAILY_CR = 1800
export const RENTAL_TOTAL_DAILY_CAP = 3500
export const RENTAL_MAX_BANK_DAYS = 7

export const ZONE_PB_PAY = { speedtrap: 120, avgspeed: 180, p2p: 250 } as const
export const ZONE_PB_SESSION_CAP = 3

export const LOCAL_HERO_PURSE = 1500
export const DRIVE_TO_TRACK_MIN_MILES = 2.0
export const DRIVE_TO_TRACK_CLEAN_BONUS = 150
export const DRIVE_TO_TRACK_CREDIT_PCT = 10

export const CAR_MILESTONES = [
  { miles: 100, id: 'car-100', title: 'Road Tested: 100 miles', rewardKind: 'livery' as const, liveryId: 'lv-fr-touring', rewardLabel: 'Road Touring livery + Trophy Room plaque' },
  { miles: 500, id: 'car-500', title: 'Grand Tourer: 500 miles', rewardKind: 'helmet' as const, rewardLabel: 'Free Helmet Livery unlock + Trophy Room plaque' },
  { miles: 1000, id: 'car-1000', title: '1,000-Mile Legend', rewardKind: 'livery' as const, liveryId: 'lv-fr-grandtour', rewardLabel: '1,000-Mile Club livery + Trophy Room gold plaque' }
] as const

// ───────────────────────────── Types

export type FreeRoamJobKind = 'photoshoot' | 'delivery' | 'allweather'
export interface FreeRoamJob {
  id: string
  date: string
  kind: FreeRoamJobKind
  sponsorName: string
  title: string
  detail: string
  mapFolder: string
  mapTitle: string
  carUid?: string
  carName?: string
  minMiles: number
  requireClean?: boolean
  requireNightOrDusk?: boolean
  requireRainOrBusy?: boolean
  rewardCr: number
  rewardRep: number
  status: 'open' | 'accepted' | 'done'
  completedAt?: string
}

export interface TestDriveDiscount {
  carId: string
  carName: string
  pct: number
  maxCr: number
  earnedAt: string
  used?: boolean
}

export interface RentedCarEntry {
  uid: string
  carId: string
  carName: string
  source: 'garage' | 'sponsor'
  dailyRate: number
  listedAt: string
  lastCollectedAt: string
  totalEarned: number
}

export interface MapExplorationState {
  folder: string
  title: string
  country?: string
  region: string
  /** Unique 500 m × 500 m world grid sector keys ("gx,gz") recorded by ApexFreeRoam.lua */
  sectors: string[]
  /** Target unique sectors for 100% exploration (scaled from map nominal length, 12–40) */
  targetSectors: number
  /** Total metres driven on this map (fallback progress when CSP app hasn't logged sectors) */
  exploredMetres: number
  completedAt?: string
}

export interface LocalHeroInvite {
  id: string
  mapFolder: string
  mapTitle: string
  country?: string
  region: string
  trackName: string
  trackKey?: string
  purse: number
  status: 'open' | 'accepted' | 'completed' | 'declined'
  invitedAt: string
  completedAt?: string
}

export interface FreeRoamZoneRecord {
  id: string
  name: string
  kind: 'speedtrap' | 'avgspeed' | 'p2p'
  /** Best km/h for speedtrap/avgspeed; fastest seconds for p2p */
  best: number
  distanceM?: number
  carName?: string
  attempts: number
  bestAt: string
}

export interface FreeRoamRivalRun {
  id: string
  rivalId: string
  rivalName: string
  mapFolder: string
  mapTitle: string
  /** Target distance in metres (3000 m rolling road run, or player P2P distance) */
  distanceM: number
  /** Rival's benchmark time in seconds (time-based; no AI line required) */
  targetSec: number
  rewardCr: number
  rewardRep: number
  status: 'open' | 'accepted' | 'won' | 'declined'
  issuedAt: string
  playerBestSec?: number
  completedAt?: string
}

export interface DriveToTrackBonus {
  roundId: string
  roundTrackName: string
  mapTitle: string
  earnedAt: string
  cleanBonusCr: number
  creditBonusPct: number
  applied?: boolean
}

export interface FreeRoamLogEntry {
  id: string
  at: string
  kind: 'cruise' | 'milestone' | 'job' | 'testdrive' | 'rental' | 'exploration' | 'localhero' | 'record' | 'rival' | 'drivetotrack'
  title: string
  detail: string
  credits?: number
}

export interface FreeRoamCareerData {
  dailyCredits: { date: string; earned: number }
  carMilestones: Record<string, number[]>
  jobs: { date: string; items: FreeRoamJob[] }
  activeJobId: string | null
  testDriveDiscounts: Record<string, TestDriveDiscount>
  rentals: Record<string, RentedCarEntry>
  exploration: Record<string, MapExplorationState>
  collectiblesAwarded: string[]
  localHeroInvites: LocalHeroInvite[]
  zones: Record<string, Record<string, FreeRoamZoneRecord>>
  rivalRuns: FreeRoamRivalRun[]
  driveToTrack: DriveToTrackBonus | null
  records: {
    peakKmh: number
    best1kmSec: number | null
    best3kmSec: number | null
    totalCleanDrives: number
    totalJobsDone: number
    totalRivalsBeaten: number
    nightMiles: number
  }
  recentLog: FreeRoamLogEntry[]
}

export const emptyFreeRoamCareer = (): FreeRoamCareerData => ({
  dailyCredits: { date: '', earned: 0 },
  carMilestones: {},
  jobs: { date: '', items: [] },
  activeJobId: null,
  testDriveDiscounts: {},
  rentals: {},
  exploration: {},
  collectiblesAwarded: [],
  localHeroInvites: [],
  zones: {},
  rivalRuns: [],
  driveToTrack: null,
  records: { peakKmh: 0, best1kmSec: null, best3kmSec: null, totalCleanDrives: 0, totalJobsDone: 0, totalRivalsBeaten: 0, nightMiles: 0 },
  recentLog: []
})

/** Safe migration accessor: always returns a fully shaped FreeRoamCareerData even on legacy saves. */
export function freeRoamCareerOf(st: Pick<CareerState, 'freeRoam'>): FreeRoamCareerData {
  const base = emptyFreeRoamCareer()
  const raw = st.freeRoam?.career
  if (!raw || typeof raw !== 'object') return base
  return {
    dailyCredits: raw.dailyCredits && typeof raw.dailyCredits.date === 'string' ? { date: raw.dailyCredits.date, earned: Number(raw.dailyCredits.earned) || 0 } : base.dailyCredits,
    carMilestones: raw.carMilestones && typeof raw.carMilestones === 'object' ? { ...raw.carMilestones } : {},
    jobs: raw.jobs && Array.isArray(raw.jobs.items) ? { date: String(raw.jobs.date ?? ''), items: raw.jobs.items } : base.jobs,
    activeJobId: typeof raw.activeJobId === 'string' ? raw.activeJobId : null,
    testDriveDiscounts: raw.testDriveDiscounts && typeof raw.testDriveDiscounts === 'object' ? { ...raw.testDriveDiscounts } : {},
    rentals: raw.rentals && typeof raw.rentals === 'object' ? { ...raw.rentals } : {},
    exploration: raw.exploration && typeof raw.exploration === 'object' ? { ...raw.exploration } : {},
    collectiblesAwarded: Array.isArray(raw.collectiblesAwarded) ? [...raw.collectiblesAwarded] : [],
    localHeroInvites: Array.isArray(raw.localHeroInvites) ? [...raw.localHeroInvites] : [],
    zones: raw.zones && typeof raw.zones === 'object' ? { ...raw.zones } : {},
    rivalRuns: Array.isArray(raw.rivalRuns) ? [...raw.rivalRuns] : [],
    driveToTrack: raw.driveToTrack ?? null,
    records: { ...base.records, ...(raw.records ?? {}) },
    recentLog: Array.isArray(raw.recentLog) ? raw.recentLog.slice(0, 40) : []
  }
}

const isoDate = (at: string) => at.slice(0, 10)
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const hashStr = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const withCareer = (st: CareerState, career: FreeRoamCareerData): CareerState => ({ ...st, freeRoam: { ...freeRoamOf(st), career } })
const appendLog = (c: FreeRoamCareerData, entry: Omit<FreeRoamLogEntry, 'id'>): FreeRoamCareerData => ({
  ...c,
  recentLog: [{ ...entry, id: `frlog-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}` }, ...c.recentLog].slice(0, 40)
})

// ───────────────────────────── Stage 1: Cruise credits & multipliers

export const isNightTime = (timeMin: number) => timeMin < 6.5 * 60 || timeMin >= 19 * 60
export const isGoldenOrNight = (timeMin: number) => timeMin < 7.5 * 60 || timeMin >= 17 * 60
export const isWetWeather = (weather: string | null | undefined) => !!weather && /(rain|storm|drizzle|wet|thunder|shower|heavy_cloud.*rain)/i.test(weather)

export interface CruisePayoutLine { label: string; amount: number }
export interface CruisePayout {
  miles: number
  baseCr: number
  multiplier: number
  cleanBonusCr: number
  rawTotal: number
  paid: number
  capped: boolean
  remainingCap: number
  lines: CruisePayoutLine[]
}

export function computeCruisePayout(i: {
  metres: number
  timeMin: number
  weather: string | null | undefined
  traffic: TrafficLevel
  clean: boolean
  dailyEarned: number
}): CruisePayout {
  const miles = Math.max(0, i.metres) / 1000 / KM_PER_MILE
  const remainingBefore = Math.max(0, FREE_ROAM_DAILY_CAP - Math.max(0, i.dailyEarned))
  if (miles < FREE_ROAM_MIN_PAY_MILES) {
    return { miles, baseCr: 0, multiplier: 1, cleanBonusCr: 0, rawTotal: 0, paid: 0, capped: false, remainingCap: remainingBefore, lines: [] }
  }
  const baseCr = Math.round(miles * FREE_ROAM_CR_PER_MILE)
  const lines: CruisePayoutLine[] = [{ label: `Cruise distance (${miles.toFixed(1)} mi × ${FREE_ROAM_CR_PER_MILE} Cr)`, amount: baseCr }]

  let multBonus = 0
  if (isNightTime(i.timeMin)) {
    const b = Math.round(baseCr * NIGHT_BONUS_PCT)
    multBonus += b
    lines.push({ label: 'Night driving (+30%)', amount: b })
  }
  if (isWetWeather(i.weather)) {
    const b = Math.round(baseCr * RAIN_BONUS_PCT)
    multBonus += b
    lines.push({ label: 'Wet / rain conditions (+25%)', amount: b })
  }
  if (i.traffic === 'busy') {
    const b = Math.round(baseCr * BUSY_TRAFFIC_BONUS_PCT)
    multBonus += b
    lines.push({ label: 'Heavy traffic (+20%)', amount: b })
  }

  let cleanBonusCr = 0
  if (i.clean && miles >= CLEAN_DRIVE_MIN_MILES) {
    cleanBonusCr = clamp(Math.round(baseCr * CLEAN_DRIVE_BONUS_PCT), CLEAN_DRIVE_MIN_CR, CLEAN_DRIVE_MAX_CR)
    lines.push({ label: 'Clean drive (no contact)', amount: cleanBonusCr })
  }

  const rawTotal = baseCr + multBonus + cleanBonusCr
  const paid = Math.min(rawTotal, remainingBefore)
  const capped = paid < rawTotal
  const multiplier = baseCr > 0 ? Math.round(((baseCr + multBonus) / baseCr) * 100) / 100 : 1
  return { miles, baseCr, multiplier, cleanBonusCr, rawTotal, paid, capped, remainingCap: Math.max(0, remainingBefore - paid), lines }
}

// ───────────────────────────── Stage 1: Per-car mileage milestones (100 / 500 / 1,000 mi)

export interface CarMilestoneAward {
  carUid: string
  carName: string
  miles: number
  title: string
  rewardText: string
  liveryId?: string
  helmetId?: HelmetLiveryId
}

export function applyCarMileageMilestones(st: CareerState, carUid: string, carName: string, at: string): { state: CareerState; awarded: CarMilestoneAward[] } {
  const fr = freeRoamOf(st)
  const career = freeRoamCareerOf(st)
  const miles = (fr.stats.perCar[carUid] ?? 0) / 1000 / KM_PER_MILE
  const done = new Set(career.carMilestones[carUid] ?? [])
  const awarded: CarMilestoneAward[] = []

  let next = st
  let seq = next.seq
  const trophies: Trophy[] = [...next.trophies]
  const liveries = [...next.liveries]
  const helmetsOwned: HelmetLiveryId[] = [...((next.helmets?.owned ?? ['hl-rookie']) as HelmetLiveryId[])]

  for (const m of CAR_MILESTONES) {
    if (done.has(m.miles) || miles < m.miles) continue
    done.add(m.miles)
    let rewardText: string = m.rewardLabel
    let liveryId: string | undefined
    let helmetId: HelmetLiveryId | undefined

    if (m.rewardKind === 'livery') {
      liveryId = m.liveryId
      if (!liveries.includes(liveryId)) liveries.push(liveryId)
    } else {
      const nextHelmet = HELMET_LIVERIES.find((h) => h.id !== 'hl-rookie' && !helmetsOwned.includes(h.id))
      if (nextHelmet) {
        helmetId = nextHelmet.id
        helmetsOwned.push(nextHelmet.id)
        rewardText = `Unlocked helmet "${nextHelmet.name}" + Trophy Room plaque`
      } else {
        rewardText = 'Trophy Room 500-mile plaque (all helmets already owned)'
      }
    }

    seq += 1
    trophies.push({
      id: `tr${seq}`,
      at,
      title: `${m.title} — ${carName}`,
      detail: `Drove ${m.miles.toLocaleString()} Free Roam miles in ${carName}. ${rewardText}.`,
      tier: m.miles >= 1000 ? 'gold' : 'special'
    })
    awarded.push({ carUid, carName, miles: m.miles, title: `${m.title} — ${carName}`, rewardText, liveryId, helmetId })
  }

  if (!awarded.length) return { state: st, awarded: [] }
  let updatedCareer: FreeRoamCareerData = {
    ...career,
    carMilestones: { ...career.carMilestones, [carUid]: [...done].sort((a, b) => a - b) }
  }
  for (const a of awarded) {
    updatedCareer = appendLog(updatedCareer, { at, kind: 'milestone', title: a.title, detail: a.rewardText })
  }
  next = {
    ...next,
    seq,
    trophies,
    liveries,
    helmets: { owned: helmetsOwned, equipped: next.helmets?.equipped ?? helmetsOwned[0] ?? 'hl-rookie' }
  }
  next = withCareer(next, updatedCareer)
  for (const a of awarded) {
    next = news(next, 'info', `Free Roam milestone: ${a.title} (${a.rewardText}).`, undefined, at)
  }
  return { state: next, awarded }
}

// ───────────────────────────── Stage 2: Daily Sponsor Free Roam Jobs

const JOB_SPONSORS = ['Apex Touring Club', 'Meridian Motor Co.', 'Horizon Auto Press', 'Crown Concierge', 'Continental Tyres UK']

export function ensureDailyJobs(st: CareerState, maps: FreeRoamMap[], at = new Date().toISOString()): CareerState {
  const date = isoDate(at)
  const career = freeRoamCareerOf(st)
  if (career.jobs.date === date && career.jobs.items.length > 0) return st
  if (maps.length === 0) return st

  const catalog = allCareerCars(st.modList)
  const owned = st.cars.map((o) => ({ own: o, car: catalog.find((c) => c.id === o.carId) })).filter((x): x is { own: OwnedCar; car: CareerCar } => !!x.car)
  const sponsorNames = st.sponsors.length
    ? st.sponsors.map((s) => SPONSORS.find((d) => d.id === s.id)?.name ?? s.id)
    : JOB_SPONSORS

  const uniqueMaps: FreeRoamMap[] = []
  const seenFolders = new Set<string>()
  for (const m of maps) {
    const f = mapId(m.folder)
    if (!seenFolders.has(f)) { seenFolders.add(f); uniqueMaps.push(m) }
  }

  const pick = <T,>(arr: T[], salt: string): T => arr[hashStr(`${date}:${salt}`) % arr.length]!
  const m1 = pick(uniqueMaps, 'photo')
  const m2 = pick(uniqueMaps, 'delivery')
  const m3 = pick(uniqueMaps, 'weather')
  const c1 = owned.length ? pick(owned, 'car1') : null
  const c2 = owned.length ? pick(owned, 'car2') : null

  const items: FreeRoamJob[] = [
    {
      id: `frjob-${date}-photo`,
      date,
      kind: 'photoshoot',
      sponsorName: pick(sponsorNames, 'sp1'),
      title: `Golden Hour Photo Shoot — ${m1.title}`,
      detail: `Drive at least 3 miles on ${m1.title} at dawn, golden hour or night${c1 ? ` in your ${c1.car.name}` : ''}.`,
      mapFolder: mapId(m1.folder),
      mapTitle: m1.title,
      carUid: c1?.own.uid,
      carName: c1?.car.name,
      minMiles: 3,
      requireNightOrDusk: true,
      rewardCr: 750,
      rewardRep: 1,
      status: 'open'
    },
    {
      id: `frjob-${date}-delivery`,
      date,
      kind: 'delivery',
      sponsorName: pick(sponsorNames, 'sp2'),
      title: `Clean Delivery Run — ${m2.title}`,
      detail: `Complete a spotless 5-mile drive on ${m2.title} with zero contact or damage${c2 ? ` in your ${c2.car.name}` : ''}.`,
      mapFolder: mapId(m2.folder),
      mapTitle: m2.title,
      carUid: c2?.own.uid,
      carName: c2?.car.name,
      minMiles: 5,
      requireClean: true,
      rewardCr: 1000,
      rewardRep: 1,
      status: 'open'
    },
    {
      id: `frjob-${date}-weather`,
      date,
      kind: 'allweather',
      sponsorName: pick(sponsorNames, 'sp3'),
      title: `All-Weather Showcase — ${m3.title}`,
      detail: `Cover 4 miles on ${m3.title} in rain/wet weather or busy traffic.`,
      mapFolder: mapId(m3.folder),
      mapTitle: m3.title,
      minMiles: 4,
      requireRainOrBusy: true,
      rewardCr: 900,
      rewardRep: 1,
      status: 'open'
    }
  ]

  return withCareer(st, { ...career, jobs: { date, items }, activeJobId: null })
}

export function acceptFreeRoamJob(st: CareerState, jobId: string): CareerState {
  const career = freeRoamCareerOf(st)
  const exists = career.jobs.items.some((j) => j.id === jobId && j.status !== 'done')
  if (!exists) return st
  const items = career.jobs.items.map((j) => (j.id === jobId ? { ...j, status: 'accepted' as const } : j))
  return withCareer(st, { ...career, jobs: { ...career.jobs, items }, activeJobId: jobId })
}

// ───────────────────────────── Stage 2: Dealership Test Drives

export function freeRoamDiscountFor(st: Pick<CareerState, 'freeRoam'>, car: Pick<CareerCar, 'id' | 'price'>): { pct: number; amount: number; finalPrice: number } | null {
  const d = freeRoamCareerOf(st).testDriveDiscounts[car.id]
  if (!d || d.used) return null
  const amount = Math.min(d.maxCr, Math.round(car.price * (d.pct / 100)))
  if (amount <= 0) return null
  return { pct: d.pct, amount, finalPrice: Math.max(0, car.price - amount) }
}

export function markTestDriveDiscountUsed(st: CareerState, carId: string): CareerState {
  const career = freeRoamCareerOf(st)
  const d = career.testDriveDiscounts[carId]
  if (!d || d.used) return st
  return withCareer(st, { ...career, testDriveDiscounts: { ...career.testDriveDiscounts, [carId]: { ...d, used: true } } })
}

// ───────────────────────────── Stage 2: Garage & Sponsor-Storage Car Rentals

export function rentalDailyRate(carPrice: number): number {
  return clamp(Math.round(carPrice * RENTAL_RATE_PCT), RENTAL_MIN_DAILY_CR, RENTAL_MAX_DAILY_CR)
}

export function isCarRented(st: Pick<CareerState, 'freeRoam'>, uid: string): boolean {
  return !!freeRoamCareerOf(st).rentals[uid]
}

export function listCarForRental(st: CareerState, uid: string, source: 'garage' | 'sponsor', at = new Date().toISOString()): CareerState {
  const career = freeRoamCareerOf(st)
  if (career.rentals[uid]) return st
  if (source === 'garage' && st.activeCar === uid) return st // never rent out the active race car
  const catalog = allCareerCars(st.modList)
  let carId = ''
  if (source === 'garage') {
    const own = st.cars.find((c) => c.uid === uid)
    if (!own) return st
    carId = own.carId
  } else {
    const sp = (st.sponsorStorage ?? []).find((c) => c.uid === uid)
    if (!sp) return st
    carId = sp.carId
  }
  const car = catalog.find((c) => c.id === carId)
  if (!car) return st
  const dailyRate = rentalDailyRate(car.price)
  const entry: RentedCarEntry = { uid, carId, carName: car.name, source, dailyRate, listedAt: at, lastCollectedAt: at, totalEarned: 0 }
  return withCareer(st, { ...career, rentals: { ...career.rentals, [uid]: entry } })
}

export function pendingRentalIncome(st: Pick<CareerState, 'freeRoam'>, at = new Date().toISOString()): { total: number; daysByCar: Record<string, { days: number; amount: number }> } {
  const career = freeRoamCareerOf(st)
  const nowMs = Date.parse(at)
  const daysByCar: Record<string, { days: number; amount: number }> = {}
  let rawTotal = 0
  let totalDailyRate = 0
  for (const r of Object.values(career.rentals)) totalDailyRate += r.dailyRate
  const scale = totalDailyRate > RENTAL_TOTAL_DAILY_CAP ? RENTAL_TOTAL_DAILY_CAP / totalDailyRate : 1

  for (const [uid, r] of Object.entries(career.rentals)) {
    const prevMs = Date.parse(r.lastCollectedAt)
    const elapsedDays = Number.isFinite(nowMs) && Number.isFinite(prevMs) ? Math.floor((nowMs - prevMs) / 86_400_000) : 0
    const days = clamp(elapsedDays, 0, RENTAL_MAX_BANK_DAYS)
    const amount = Math.round(days * r.dailyRate * scale)
    daysByCar[uid] = { days, amount }
    rawTotal += amount
  }
  return { total: rawTotal, daysByCar }
}

export function collectRentalIncome(st: CareerState, at = new Date().toISOString()): { state: CareerState; collected: number } {
  const pending = pendingRentalIncome(st, at)
  if (pending.total <= 0) return { state: st, collected: 0 }
  const career = freeRoamCareerOf(st)
  const nextRentals: Record<string, RentedCarEntry> = {}
  for (const [uid, r] of Object.entries(career.rentals)) {
    const p = pending.daysByCar[uid]
    nextRentals[uid] = p && p.days > 0 ? { ...r, lastCollectedAt: at, totalEarned: r.totalEarned + p.amount } : r
  }
  let next = tx(st, pending.total, 'bonus', `Car rental income (${Object.keys(career.rentals).length} car${Object.keys(career.rentals).length === 1 ? '' : 's'})`, 'freeroam:rental', at)
  let updatedCareer = appendLog({ ...career, rentals: nextRentals }, {
    at,
    kind: 'rental',
    title: 'Car rental income collected',
    detail: `Collected ${fmtCr(pending.total)} from ${Object.keys(career.rentals).length} rented car${Object.keys(career.rentals).length === 1 ? '' : 's'}.`,
    credits: pending.total
  })
  next = withCareer(next, updatedCareer)
  next = news(next, 'info', `Collected ${fmtCr(pending.total)} in Free Roam car rental income.`, undefined, at)
  return { state: next, collected: pending.total }
}

export function recallRentedCar(st: CareerState, uid: string, at = new Date().toISOString()): { state: CareerState; collected: number } {
  const { state: s1, collected } = collectRentalIncome(st, at)
  const career = freeRoamCareerOf(s1)
  if (!career.rentals[uid]) return { state: s1, collected }
  const nextRentals = { ...career.rentals }
  delete nextRentals[uid]
  return { state: withCareer(s1, { ...career, rentals: nextRentals }), collected }
}

// ───────────────────────────── Stage 2: Map Exploration Collectibles & Local Hero Invite

export interface FreeRoamCollectibleDef {
  id: string
  name: string
  rarity: 'rare' | 'epic' | 'legendary'
  colour: string
  icon: 'compass' | 'map' | 'moon' | 'award' | 'globe'
  rule: string
  check: (c: FreeRoamCareerData, st: CareerState) => { current: number; target: number; done: boolean; readout: string }
}

export const totalExploredSectors = (c: FreeRoamCareerData) =>
  Object.values(c.exploration).reduce((acc, m) => acc + m.sectors.length, 0)

export const completedMapsCount = (c: FreeRoamCareerData) =>
  Object.values(c.exploration).filter((m) => !!m.completedAt).length

export function mapExplorationPct(m: MapExplorationState): number {
  const sectorPct = m.targetSectors > 0 ? m.sectors.length / m.targetSectors : 0
  // Fallback distance progress when CSP app hasn't recorded sectors (caps at 80% unless sectors are logged, or 100% at 30 miles)
  const distancePct = m.exploredMetres / (30 * KM_PER_MILE * 1000)
  return clamp(Math.round(Math.max(sectorPct, distancePct) * 100), 0, 100)
}

export const FREE_ROAM_COLLECTIBLES: FreeRoamCollectibleDef[] = [
  {
    id: 'fr-col-compass',
    name: 'Road Navigator Compass',
    rarity: 'rare',
    colour: '#38bdf8',
    icon: 'compass',
    rule: 'Explore 10 unique 500 m map sectors across any Free Roam maps (or drive 15 miles in Free Roam).',
    check: (c, st) => {
      const sec = totalExploredSectors(c)
      const mi = Math.floor(freeRoamOf(st).stats.metres / 1000 / KM_PER_MILE)
      const done = sec >= 10 || mi >= 15
      return { current: done ? 10 : Math.min(10, Math.max(sec, Math.floor((mi / 15) * 10))), target: 10, done, readout: sec > 0 ? `${Math.min(sec, 10)} / 10 sectors` : `${Math.min(mi, 15)} / 15 mi` }
    }
  },
  {
    id: 'fr-col-sectors-30',
    name: 'Surveyor’s Roadbook',
    rarity: 'rare',
    colour: '#34d399',
    icon: 'map',
    rule: 'Explore 30 unique 500 m map sectors across your Free Roam maps (or drive 50 miles).',
    check: (c, st) => {
      const sec = totalExploredSectors(c)
      const mi = Math.floor(freeRoamOf(st).stats.metres / 1000 / KM_PER_MILE)
      const done = sec >= 30 || mi >= 50
      return { current: done ? 30 : Math.min(30, Math.max(sec, Math.floor((mi / 50) * 30))), target: 30, done, readout: sec > 0 ? `${Math.min(sec, 30)} / 30 sectors` : `${Math.min(mi, 50)} / 50 mi` }
    }
  },
  {
    id: 'fr-col-night-owl',
    name: 'Midnight Cruiser Emblem',
    rarity: 'epic',
    colour: '#a78bfa',
    icon: 'moon',
    rule: 'Drive 25 miles at night in Free Roam.',
    check: (c) => {
      const mi = Math.floor(c.records.nightMiles)
      return { current: Math.min(mi, 25), target: 25, done: mi >= 25, readout: `${Math.min(mi, 25)} / 25 night mi` }
    }
  },
  {
    id: 'fr-col-local-hero',
    name: 'Local Hero Crest',
    rarity: 'epic',
    colour: '#f59e0b',
    icon: 'award',
    rule: 'Fully explore (100%) any Free Roam map.',
    check: (c) => {
      const n = completedMapsCount(c)
      return { current: Math.min(n, 1), target: 1, done: n >= 1, readout: `${Math.min(n, 1)} / 1 map fully explored` }
    }
  },
  {
    id: 'fr-col-cartographer',
    name: 'Grand Cartographer Globe',
    rarity: 'legendary',
    colour: '#fbbf24',
    icon: 'globe',
    rule: 'Fully explore (100%) 3 different Free Roam maps.',
    check: (c) => {
      const n = completedMapsCount(c)
      return { current: Math.min(n, 3), target: 3, done: n >= 3, readout: `${Math.min(n, 3)} / 3 maps fully explored` }
    }
  }
]

export function freeRoamCollectibleStatus(st: CareerState) {
  const c = freeRoamCareerOf(st)
  return FREE_ROAM_COLLECTIBLES.map((def) => {
    const prog = def.check(c, st)
    const earned = c.collectiblesAwarded.includes(def.id) || prog.done
    return { def, earned, ...prog }
  })
}

export function targetSectorsForMap(nominalLengthM?: number): number {
  if (!nominalLengthM || nominalLengthM <= 0) return 16
  return clamp(Math.round((nominalLengthM / 1000) * 1.5), 12, 40)
}

function findLocalHeroTrack(entries: TrackEntry[], country?: string, region?: string): { name: string; key?: string } {
  const code = countryCode(country)
  const careerTracks = entries.filter((e) => e.sim === 'ac' && !!e.aiLine && !e.folder?.startsWith('horizon_'))
  if (code) {
    const sameCountry = careerTracks.find((e) => countryCode(e.country) === code)
    if (sameCountry) return { name: sameCountry.name, key: sameCountry.key }
  }
  if (region) {
    const sameRegion = careerTracks.find((e) => regionLabelFor(e.country) === region)
    if (sameRegion) return { name: sameRegion.name, key: sameRegion.key }
  }
  if (careerTracks[0]) return { name: careerTracks[0].name, key: careerTracks[0].key }
  return { name: region === 'British' ? 'Brands Hatch' : region === 'European' ? 'Monza' : 'Laguna Seca' }
}

export function acceptLocalHeroInvite(st: CareerState, inviteId: string): CareerState {
  const c = freeRoamCareerOf(st)
  const localHeroInvites = c.localHeroInvites.map((inv) => (inv.id === inviteId && inv.status === 'open' ? { ...inv, status: 'accepted' as const } : inv))
  return withCareer(st, { ...c, localHeroInvites })
}

export function declineLocalHeroInvite(st: CareerState, inviteId: string): CareerState {
  const c = freeRoamCareerOf(st)
  const localHeroInvites = c.localHeroInvites.map((inv) => (inv.id === inviteId && inv.status === 'open' ? { ...inv, status: 'declined' as const } : inv))
  return withCareer(st, { ...c, localHeroInvites })
}

export function completeLocalHeroInvite(st: CareerState, inviteId: string, at = new Date().toISOString()): CareerState {
  const c = freeRoamCareerOf(st)
  const inv = c.localHeroInvites.find((x) => x.id === inviteId && (x.status === 'open' || x.status === 'accepted'))
  if (!inv) return st
  let next = tx(st, inv.purse, 'prize', `Local Hero Invitational — ${inv.trackName}`, `localhero:${inv.id}`, at)
  const seq = next.seq + 1
  const trophies: Trophy[] = [...next.trophies, { id: `tr${seq}`, at, title: `Local Hero — ${inv.mapTitle}`, detail: `Completed the Local Hero race invite at ${inv.trackName} after fully exploring ${inv.mapTitle}.`, tier: 'special' }]
  const localHeroInvites = c.localHeroInvites.map((x) => (x.id === inviteId ? { ...x, status: 'completed' as const, completedAt: at } : x))
  const updatedCareer = appendLog({ ...c, localHeroInvites }, { at, kind: 'localhero', title: `Local Hero won — ${inv.trackName}`, detail: `Earned ${fmtCr(inv.purse)} and the Local Hero trophy.`, credits: inv.purse })
  next = withCareer({ ...next, seq, trophies, reputation: next.reputation + 1 }, updatedCareer)
  return news(next, 'info', `Local Hero Invitational complete at ${inv.trackName}! Earned ${fmtCr(inv.purse)}.`, undefined, at)
}

// ───────────────────────────── Stage 3: Rival Road Runs (time-based)

export function ensureRivalRoadRuns(st: CareerState, maps: FreeRoamMap[], at = new Date().toISOString()): CareerState {
  const c = freeRoamCareerOf(st)
  if (maps.length === 0) return st
  const active = c.rivalRuns.filter((r) => r.status === 'open' || r.status === 'accepted')
  if (active.length >= 2) return st

  const roster = st.rivalRoster ?? []
  const rivals = roster.length > 0 ? roster.map((r) => ({ id: r.id, name: r.name })) : RIVAL_NAMES.slice(0, 12).map((name, idx) => ({ id: `fr-riv-${idx}`, name }))
  if (rivals.length === 0) return st

  const uniqueMaps: FreeRoamMap[] = []
  const seen = new Set<string>()
  for (const m of maps) {
    const f = mapId(m.folder)
    if (!seen.has(f)) { seen.add(f); uniqueMaps.push(m) }
  }

  const nextRuns = [...c.rivalRuns]
  const usedMaps = new Set(active.map((r) => r.mapFolder))
  const date = isoDate(at)

  for (let i = 0; i < 2 - active.length; i++) {
    const map = uniqueMaps.find((m) => !usedMaps.has(mapId(m.folder))) ?? uniqueMaps[i % uniqueMaps.length]!
    const rival = rivals[hashStr(`${date}:rival:${i}:${map.folder}`) % rivals.length]!
    usedMaps.add(mapId(map.folder))
    // 3 km rolling road run benchmark: 120–160 km/h average depending on rival pace (67.5 s – 90 s)
    const avgKmh = 120 + (hashStr(rival.id + map.folder) % 41)
    const distanceM = 3000
    const targetSec = Math.round((distanceM / (avgKmh / 3.6)) * 10) / 10
    const rewardCr = 800 + (hashStr(rival.id) % 5) * 100
    nextRuns.push({
      id: `frrival-${date}-${mapId(map.folder)}-${i}`,
      rivalId: rival.id,
      rivalName: rival.name,
      mapFolder: mapId(map.folder),
      mapTitle: map.title,
      distanceM,
      targetSec,
      rewardCr,
      rewardRep: 1,
      status: 'open',
      issuedAt: at
    })
  }

  return withCareer(st, { ...c, rivalRuns: nextRuns })
}

export function acceptRivalRoadRun(st: CareerState, runId: string): CareerState {
  const c = freeRoamCareerOf(st)
  return withCareer(st, { ...c, rivalRuns: c.rivalRuns.map((r) => (r.id === runId && r.status === 'open' ? { ...r, status: 'accepted' as const } : r)) })
}

export function declineRivalRoadRun(st: CareerState, runId: string): CareerState {
  const c = freeRoamCareerOf(st)
  return withCareer(st, { ...c, rivalRuns: c.rivalRuns.map((r) => (r.id === runId && r.status === 'open' ? { ...r, status: 'declined' as const } : r)) })
}

// ───────────────────────────── Stage 3: Drive-to-Track Pre-Weekend Bonus

export function upcomingRoundFor(st: CareerState): { id: string; trackName: string; country?: string } | null {
  const season = st.seasons.find((s) => s.id === st.currentSeason && !s.done) ?? st.seasons.find((s) => !s.done)
  if (!season) return null
  const next = season.rounds.find((r) => r.status !== 'done')
  if (!next) return null
  return { id: next.id, trackName: next.track.name }
}

export function driveToTrackBonusForRound(st: Pick<CareerState, 'freeRoam'>, roundId: string | null | undefined): DriveToTrackBonus | null {
  if (!roundId) return null
  const d = freeRoamCareerOf(st).driveToTrack
  if (!d || d.roundId !== roundId || d.applied) return null
  return d
}

// ───────────────────────────── Master Session Settlement (Stages 1, 2, 3)

export interface FreeRoamSessionInput {
  metres: number
  mapKey: string
  carUid: string
  carName?: string
  timeMin: number
  weather: string | null
  traffic: TrafficLevel
  /** True when zero AC carDamage and zero CSP collisions were recorded */
  clean: boolean
  /** Optional: dealership test-drive car (unowned) */
  testDriveCar?: Pick<CareerCar, 'id' | 'name' | 'price'> | null
  /** Optional: launched as a Drive-to-Track pre-weekend cruise for this round */
  driveToTrackRound?: { id: string; trackName: string } | null
  /** Optional: telemetry written by ApexFreeRoam.lua */
  csp?: FreeRoamCspTelemetry | null
  /** Optional: map metadata & track library entries for exploration/Local Hero matching */
  mapInfo?: Pick<FreeRoamMap, 'folder' | 'title' | 'country' | 'region' | 'nominalLengthM'> | null
  entries?: TrackEntry[]
  at?: string
}

export interface FreeRoamSessionSummary {
  state: CareerState
  cruise: CruisePayout
  milestonesAwarded: { id: string; title: string; detail: string }[]
  carMilestones: CarMilestoneAward[]
  jobsCompleted: FreeRoamJob[]
  testDriveEarned: TestDriveDiscount | null
  newSectors: number
  mapExploredPct: number
  collectiblesUnlocked: string[]
  localHeroUnlocked: LocalHeroInvite | null
  zonePbs: { hit: FreeRoamZoneHit; credits: number }[]
  rivalsBeaten: FreeRoamRivalRun[]
  driveToTrackEarned: DriveToTrackBonus | null
  totalCreditsEarned: number
}

export function settleFreeRoamSession(st: CareerState, input: FreeRoamSessionInput): FreeRoamSessionSummary {
  const at = input.at ?? new Date().toISOString()
  const date = isoDate(at)
  const effectiveMetres = Math.max(input.metres, input.csp?.metres ?? 0)
  const clean = input.clean && (input.csp?.collisions ?? 0) === 0 && (input.csp?.maxDamage ?? 0) < 0.5

  // 1. Legacy mileage & overall/map milestone trophies (preserved untouched)
  const baseRec = input.testDriveCar
    ? { state: st, awarded: [] as { id: string; title: string; detail: string }[] }
    : recordFreeRoam(st, { metres: effectiveMetres, mapKey: input.mapKey, carUid: input.carUid, at })
  let next = baseRec.state
  let career = freeRoamCareerOf(next)
  let totalCreditsEarned = 0

  // Reset daily cap counter on new calendar date
  if (career.dailyCredits.date !== date) {
    career = { ...career, dailyCredits: { date, earned: 0 } }
  }

  // 2. Stage 1: Cruise credits + multipliers + clean drive + daily cap
  const cruise = computeCruisePayout({
    metres: effectiveMetres,
    timeMin: input.timeMin,
    weather: input.weather,
    traffic: input.traffic,
    clean,
    dailyEarned: career.dailyCredits.earned
  })
  const folder = mapId(input.mapInfo?.folder ?? folderOfKey(input.mapKey))
  const mapTitle = input.mapInfo?.title ?? mapTitleFor(folder)

  if (cruise.paid > 0) {
    next = tx(next, cruise.paid, 'bonus', `Free Roam cruise — ${mapTitle} (${cruise.miles.toFixed(1)} mi)`, `freeroam:cruise:${folder}`, at)
    totalCreditsEarned += cruise.paid
    career = { ...career, dailyCredits: { date, earned: career.dailyCredits.earned + cruise.paid } }
    career = appendLog(career, {
      at,
      kind: 'cruise',
      title: `Cruise pay — ${mapTitle}`,
      detail: `${cruise.miles.toFixed(1)} mi${clean ? ' · clean drive' : ''}${cruise.capped ? ' (daily cap reached)' : ''}`,
      credits: cruise.paid
    })
  }

  // Update career records (night miles, clean drives, peak speed, rolling runs)
  const miles = effectiveMetres / 1000 / KM_PER_MILE
  const records = { ...career.records }
  if (isNightTime(input.timeMin)) records.nightMiles = Math.round((records.nightMiles + miles) * 10) / 10
  if (clean && miles >= CLEAN_DRIVE_MIN_MILES) records.totalCleanDrives += 1
  if (input.csp?.peakKmh && input.csp.peakKmh > records.peakKmh) records.peakKmh = Math.round(input.csp.peakKmh * 10) / 10
  if (input.csp?.best1kmSec && (records.best1kmSec == null || input.csp.best1kmSec < records.best1kmSec)) records.best1kmSec = Math.round(input.csp.best1kmSec * 100) / 100
  if (input.csp?.best3kmSec && (records.best3kmSec == null || input.csp.best3kmSec < records.best3kmSec)) records.best3kmSec = Math.round(input.csp.best3kmSec * 100) / 100
  career = { ...career, records }
  next = withCareer(next, career)

  // 3. Stage 1: Per-car 100 / 500 / 1,000 mile milestones
  const catalog = allCareerCars(next.modList)
  const ownedCar = next.cars.find((c) => c.uid === input.carUid)
  const carName = input.carName ?? input.testDriveCar?.name ?? catalog.find((c) => c.id === ownedCar?.carId)?.name ?? 'Your car'
  const carMs = input.testDriveCar ? { state: next, awarded: [] as CarMilestoneAward[] } : applyCarMileageMilestones(next, input.carUid, carName, at)
  next = carMs.state
  career = freeRoamCareerOf(next)

  // 4. Stage 2: Daily Sponsor Jobs completion
  const jobsCompleted: FreeRoamJob[] = []
  if (career.jobs.items.length > 0 && miles >= 0.5) {
    const nextItems = career.jobs.items.map((j) => {
      if (j.status === 'done') return j
      if (j.mapFolder !== folder) return j
      if (j.carUid && j.carUid !== input.carUid) return j
      if (miles < j.minMiles) return j
      if (j.requireClean && !clean) return j
      if (j.requireNightOrDusk && !isGoldenOrNight(input.timeMin)) return j
      if (j.requireRainOrBusy && !isWetWeather(input.weather) && input.traffic !== 'busy') return j
      const doneJob: FreeRoamJob = { ...j, status: 'done', completedAt: at }
      jobsCompleted.push(doneJob)
      return doneJob
    })
    if (jobsCompleted.length > 0) {
      career = { ...career, jobs: { ...career.jobs, items: nextItems }, activeJobId: jobsCompleted.some((j) => j.id === career.activeJobId) ? null : career.activeJobId, records: { ...career.records, totalJobsDone: career.records.totalJobsDone + jobsCompleted.length } }
      for (const j of jobsCompleted) {
        next = tx(next, j.rewardCr, 'sponsor', `Free Roam job: ${j.title}`, `freeroam:job:${j.id}`, at)
        totalCreditsEarned += j.rewardCr
        next = { ...next, reputation: next.reputation + j.rewardRep }
        career = appendLog(career, { at, kind: 'job', title: `Job complete: ${j.title}`, detail: `${j.sponsorName} paid ${fmtCr(j.rewardCr)} and +${j.rewardRep} reputation.`, credits: j.rewardCr })
        next = news(next, 'info', `Sponsor job done: ${j.title} (+${fmtCr(j.rewardCr)}, +${j.rewardRep} rep).`, undefined, at)
      }
      next = withCareer(next, career)
    }
  }

  // 5. Stage 2: Dealership Test Drive discount
  let testDriveEarned: TestDriveDiscount | null = null
  if (input.testDriveCar && miles >= TEST_DRIVE_MIN_MILES && clean && !career.testDriveDiscounts[input.testDriveCar.id]) {
    testDriveEarned = {
      carId: input.testDriveCar.id,
      carName: input.testDriveCar.name,
      pct: TEST_DRIVE_DISCOUNT_PCT,
      maxCr: TEST_DRIVE_DISCOUNT_MAX_CR,
      earnedAt: at
    }
    career = { ...career, testDriveDiscounts: { ...career.testDriveDiscounts, [input.testDriveCar.id]: testDriveEarned } }
    career = appendLog(career, { at, kind: 'testdrive', title: `Test drive discount unlocked — ${input.testDriveCar.name}`, detail: `${TEST_DRIVE_DISCOUNT_PCT}% off (up to ${fmtCr(TEST_DRIVE_DISCOUNT_MAX_CR)}) at the Dealership.` })
    next = withCareer(next, career)
    next = news(next, 'info', `Dealership test drive complete: ${TEST_DRIVE_DISCOUNT_PCT}% off ${input.testDriveCar.name}!`, undefined, at)
  }

  // 6. Stage 2: Map Sector Exploration + Collectibles + Local Hero Race Invite
  const prevExp: MapExplorationState = career.exploration[folder] ?? {
    folder,
    title: mapTitle,
    country: input.mapInfo?.country,
    region: input.mapInfo?.region ?? regionLabelFor(input.mapInfo?.country),
    sectors: [],
    targetSectors: targetSectorsForMap(input.mapInfo?.nominalLengthM),
    exploredMetres: 0
  }
  const sectorSet = new Set(prevExp.sectors)
  let newSectors = 0
  for (const s of input.csp?.sectors ?? []) {
    if (!sectorSet.has(s)) { sectorSet.add(s); newSectors += 1 }
  }
  const nextExp: MapExplorationState = {
    ...prevExp,
    title: mapTitle,
    country: input.mapInfo?.country ?? prevExp.country,
    region: input.mapInfo?.region ?? prevExp.region,
    sectors: [...sectorSet],
    exploredMetres: prevExp.exploredMetres + Math.round(effectiveMetres)
  }
  const mapExploredPct = mapExplorationPct(nextExp)
  let localHeroUnlocked: LocalHeroInvite | null = null
  if (mapExploredPct >= 100 && !nextExp.completedAt) {
    nextExp.completedAt = at
    if (!career.localHeroInvites.some((x) => x.mapFolder === folder)) {
      const trk = findLocalHeroTrack(input.entries ?? [], nextExp.country, nextExp.region)
      localHeroUnlocked = {
        id: `lh-${folder}`,
        mapFolder: folder,
        mapTitle,
        country: nextExp.country,
        region: nextExp.region,
        trackName: trk.name,
        trackKey: trk.key,
        purse: LOCAL_HERO_PURSE,
        status: 'open',
        invitedAt: at
      }
      career = { ...career, localHeroInvites: [localHeroUnlocked, ...career.localHeroInvites] }
      career = appendLog(career, { at, kind: 'localhero', title: `Local Hero Invite — ${trk.name}`, detail: `100% exploration on ${mapTitle} unlocked a ${fmtCr(LOCAL_HERO_PURSE)} one-off race invite at ${trk.name}.` })
      next = news(next, 'info', `100% of ${mapTitle} explored! Local Hero race invite unlocked at ${trk.name}.`, undefined, at)
    }
  }
  career = { ...career, exploration: { ...career.exploration, [folder]: nextExp } }
  next = withCareer(next, career)

  const collectiblesUnlocked: string[] = []
  for (const col of FREE_ROAM_COLLECTIBLES) {
    if (career.collectiblesAwarded.includes(col.id)) continue
    if (col.check(career, next).done) {
      collectiblesUnlocked.push(col.id)
      career = { ...career, collectiblesAwarded: [...career.collectiblesAwarded, col.id] }
      career = appendLog(career, { at, kind: 'exploration', title: `Collectible unlocked: ${col.name}`, detail: col.rule })
      next = news(next, 'info', `Collectibles Room: unlocked ${col.name}.`, undefined, at)
    }
  }
  next = withCareer(next, career)

  // 7. Stage 3: CSP Speed Traps, Average-Speed Zones & Point-to-Point Timed Runs
  const zonePbs: { hit: FreeRoamZoneHit; credits: number }[] = []
  const mapZones = { ...(career.zones[folder] ?? {}) }
  for (const hit of input.csp?.zoneHits ?? []) {
    const prev = mapZones[hit.id]
    const isBetter = !prev || (hit.kind === 'p2p' ? hit.value < prev.best : hit.value > prev.best)
    mapZones[hit.id] = {
      id: hit.id,
      name: hit.name,
      kind: hit.kind,
      best: isBetter ? Math.round(hit.value * 100) / 100 : prev.best,
      distanceM: hit.distanceM ?? prev?.distanceM,
      carName: isBetter ? carName : prev?.carName,
      attempts: (prev?.attempts ?? 0) + 1,
      bestAt: isBetter ? at : prev.bestAt
    }
    if (isBetter && zonePbs.length < ZONE_PB_SESSION_CAP) {
      const credits = ZONE_PB_PAY[hit.kind]
      zonePbs.push({ hit, credits })
      next = tx(next, credits, 'bonus', `Free Roam PB: ${hit.name} (${hit.kind === 'p2p' ? `${hit.value.toFixed(1)}s` : `${Math.round(hit.value)} km/h`})`, `freeroam:zone:${hit.id}`, at)
      totalCreditsEarned += credits
      career = appendLog(career, {
        at,
        kind: 'record',
        title: `New ${hit.kind === 'speedtrap' ? 'Speed Trap' : hit.kind === 'avgspeed' ? 'Avg Speed' : 'Timed Run'} PB — ${hit.name}`,
        detail: `${hit.kind === 'p2p' ? `${hit.value.toFixed(1)} s` : `${Math.round(hit.value)} km/h`} in ${carName} on ${mapTitle}.`,
        credits
      })
    }
  }
  if (Object.keys(mapZones).length > 0) {
    career = { ...career, zones: { ...career.zones, [folder]: mapZones } }
    next = withCareer(next, career)
  }

  // 8. Stage 3: Time-based Rival Road Runs
  const rivalsBeaten: FreeRoamRivalRun[] = []
  const runTimeSec = input.csp?.best3kmSec ?? null
  if (runTimeSec != null && runTimeSec > 0) {
    const nextRuns = career.rivalRuns.map((r) => {
      if (r.status !== 'accepted') return r
      if (r.mapFolder !== folder) return r
      if (runTimeSec <= r.targetSec) {
        const won: FreeRoamRivalRun = { ...r, status: 'won', playerBestSec: Math.round(runTimeSec * 10) / 10, completedAt: at }
        rivalsBeaten.push(won)
        return won
      }
      return { ...r, playerBestSec: r.playerBestSec != null ? Math.min(r.playerBestSec, Math.round(runTimeSec * 10) / 10) : Math.round(runTimeSec * 10) / 10 }
    })
    if (rivalsBeaten.length > 0) {
      career = { ...career, rivalRuns: nextRuns, records: { ...career.records, totalRivalsBeaten: career.records.totalRivalsBeaten + rivalsBeaten.length } }
      for (const r of rivalsBeaten) {
        next = tx(next, r.rewardCr, 'challenge', `Rival Road Run vs ${r.rivalName} — ${r.mapTitle}`, `freeroam:rival:${r.id}`, at)
        totalCreditsEarned += r.rewardCr
        next = { ...next, reputation: next.reputation + r.rewardRep }
        career = appendLog(career, { at, kind: 'rival', title: `Beat ${r.rivalName} on ${r.mapTitle}`, detail: `Ran ${r.playerBestSec?.toFixed(1)} s vs target ${r.targetSec.toFixed(1)} s. Paid ${fmtCr(r.rewardCr)} and +${r.rewardRep} rep.`, credits: r.rewardCr })
        next = news(next, 'info', `Rival Road Run won! Beat ${r.rivalName} on ${r.mapTitle} (+${fmtCr(r.rewardCr)}).`, undefined, at)
      }
      next = withCareer(next, career)
    } else {
      career = { ...career, rivalRuns: nextRuns }
      next = withCareer(next, career)
    }
  }

  // 9. Stage 3: Drive-to-Track Pre-Weekend Bonus
  let driveToTrackEarned: DriveToTrackBonus | null = null
  const targetRound = input.driveToTrackRound ?? upcomingRoundFor(next)
  if (targetRound && miles >= DRIVE_TO_TRACK_MIN_MILES && clean && career.driveToTrack?.roundId !== targetRound.id) {
    driveToTrackEarned = {
      roundId: targetRound.id,
      roundTrackName: targetRound.trackName,
      mapTitle,
      earnedAt: at,
      cleanBonusCr: DRIVE_TO_TRACK_CLEAN_BONUS,
      creditBonusPct: DRIVE_TO_TRACK_CREDIT_PCT
    }
    career = { ...career, driveToTrack: driveToTrackEarned }
    career = appendLog(career, {
      at,
      kind: 'drivetotrack',
      title: `Drive-to-Track bonus ready — ${targetRound.trackName}`,
      detail: `Clean ${miles.toFixed(1)}-mile cruise on ${mapTitle} earned +${DRIVE_TO_TRACK_CLEAN_BONUS} Cr clean-weekend bonus & +${DRIVE_TO_TRACK_CREDIT_PCT}% setup confidence note for ${targetRound.trackName}.`
    })
    next = withCareer(next, career)
    next = news(next, 'info', `Drive-to-Track complete! Pre-weekend bonus ready for ${targetRound.trackName}.`, undefined, at)
  }

  return {
    state: next,
    cruise,
    milestonesAwarded: baseRec.awarded,
    carMilestones: carMs.awarded,
    jobsCompleted,
    testDriveEarned,
    newSectors,
    mapExploredPct,
    collectiblesUnlocked,
    localHeroUnlocked,
    zonePbs,
    rivalsBeaten,
    driveToTrackEarned,
    totalCreditsEarned
  }
}

export function freeRoamHubSummary(st: CareerState, at = new Date().toISOString()) {
  const c = freeRoamCareerOf(st)
  const date = isoDate(at)
  const earnedToday = c.dailyCredits.date === date ? c.dailyCredits.earned : 0
  const remainingCap = Math.max(0, FREE_ROAM_DAILY_CAP - earnedToday)
  const jobs = c.jobs.date === date ? c.jobs.items : []
  const pendingRentals = pendingRentalIncome(st, at)
  const openInvites = c.localHeroInvites.filter((i) => i.status === 'open' || i.status === 'accepted')
  const activeRivals = c.rivalRuns.filter((r) => r.status === 'open' || r.status === 'accepted')
  const upcoming = upcomingRoundFor(st)
  const driveBonus = driveToTrackBonusForRound(st, upcoming?.id)
  return {
    earnedToday,
    dailyCap: FREE_ROAM_DAILY_CAP,
    remainingCap,
    jobs,
    activeJobId: c.activeJobId,
    rentedCount: Object.keys(c.rentals).length,
    pendingRentalCr: pendingRentals.total,
    openInvites,
    activeRivals,
    upcomingRound: upcoming,
    driveToTrackBonus: driveBonus,
    totalSectors: totalExploredSectors(c)
  }
}
