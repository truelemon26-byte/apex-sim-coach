// Monthly Car Auction: once per in-game month, players with at least one free garage bay
// receive an inbox invite to a 5-car live online auction starting at 50% of dealership price.
// Listings run for exactly one in-game day (sentDate) and expire as soon as the in-game day passes.
// Auctioned car IDs are logged permanently in career state so vehicles are never repeated across months.
// Bids are held from Apex Coins via tx(), refunded on outbid, and kept permanently on win.

import { SERIES, fmtCr, type CareerCar } from './catalog'
import { carBrand } from './dealerBrands'
import { carBayCheck, garageCapacity } from './garageCapacity'
import { allCareerCars } from './mapping'
import { indexFor, pwOf } from './perf'
import { carPerfIndex, stockCarClass } from './carClass'
import { calendarDate } from './calendar'
import { daysBetween, fmtDay, hashStr } from './conditions'
import { CareerError, news, tx, type CareerState, type OwnedCar } from './engine'
import type { Email, EmailAction, EmailSection } from './inbox'

export const AUCTION_LOTS_PER_MONTH = 5
export const AUCTION_START_RATIO = 0.5
export const AUCTION_LOT_INITIAL_SEC = 18
export const AUCTION_EXTENSION_THRESHOLD_SEC = 6
export const AUCTION_EXTENSION_RESET_SEC = 7
const INVITE_HISTORY_CAP = 24

export type AuctionInviteStatus = 'open' | 'accepted' | 'declined' | 'expired' | 'completed'
export type AuctionLotOutcome = 'won' | 'lost' | 'unsold'

export interface AuctionLotSnapshot {
  carId: string
  /** Dealership price at the time the monthly invite was generated */
  dealerPrice: number
  /** Starting bid: 50% of dealership price */
  startingPrice: number
  outcome?: AuctionLotOutcome
  finalPrice?: number
  winnerName?: string
}

export interface AuctionInvite {
  id: string
  /** In-game month YYYY-MM */
  month: string
  /** In-game date YYYY-MM-DD when the invite was sent */
  sentDate: string
  /** Last in-game date YYYY-MM-DD the listing is live (exact 1 in-game day window: live while currentDate <= expiresOn) */
  expiresOn: string
  status: AuctionInviteStatus
  lots: AuctionLotSnapshot[]
  decidedAt?: string
}

export interface AuctionLogEntry {
  carId: string
  month: string
  date: string
  outcome?: AuctionLotOutcome
  finalPrice?: number
}

export interface AuctionHold {
  inviteId: string
  carId: string
  carName: string
  amount: number
}

export interface AuctionState {
  version: 1
  /** Every car ID ever listed at auction, never repeated in future months */
  auctionedCarIds: string[]
  /** Chronological log of auctioned cars */
  history: AuctionLogEntry[]
  /** In-game months (YYYY-MM) that have already received an invite */
  sentMonths: string[]
  /** Monthly invites, newest first */
  invites: AuctionInvite[]
  /** Invite currently open in the auction UI, or null */
  activeInviteId: string | null
  /** Currently held Apex Coins for the player's leading bid on the active lot */
  activeHold: AuctionHold | null
}

export const emptyAuction = (): AuctionState => ({
  version: 1,
  auctionedCarIds: [],
  history: [],
  sentMonths: [],
  invites: [],
  activeInviteId: null,
  activeHold: null,
})

/** Normalise auction state safely for old saves or partially migrated data. */
export function auctionOf(st: Pick<CareerState, 'auction'>): AuctionState {
  const raw = st.auction
  if (!raw || typeof raw !== 'object') return emptyAuction()
  return {
    version: 1,
    auctionedCarIds: Array.isArray(raw.auctionedCarIds) ? [...new Set(raw.auctionedCarIds.filter((x): x is string => typeof x === 'string'))] : [],
    history: Array.isArray(raw.history) ? raw.history : [],
    sentMonths: Array.isArray(raw.sentMonths) ? [...new Set(raw.sentMonths.filter((x): x is string => typeof x === 'string'))] : [],
    invites: Array.isArray(raw.invites) ? raw.invites : [],
    activeInviteId: typeof raw.activeInviteId === 'string' ? raw.activeInviteId : null,
    activeHold: raw.activeHold && typeof raw.activeHold.amount === 'number' && raw.activeHold.amount > 0 ? raw.activeHold : null,
  }
}

/** Deterministic PRNG (Mulberry32) seeded from a string. */
export function seededRng(seed: string): () => number {
  let a = hashStr(seed) || 1
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Starting price is always 50% of the dealership price (rounded to nearest integer, min 1). */
export function auctionStartingPrice(dealerPrice: number): number {
  return Math.max(1, Math.round(dealerPrice * AUCTION_START_RATIO))
}

/** Listing is live for exactly one in-game day (sentDate). Once currentDate > expiresOn, it is expired. */
export function isAuctionInviteExpired(invite: Pick<AuctionInvite, 'sentDate' | 'expiresOn'>, currentDate: string): boolean {
  const exp = invite.expiresOn || invite.sentDate
  return daysBetween(exp, currentDate) >= 1
}

export function effectiveInviteStatus(invite: AuctionInvite, currentDate: string): AuctionInviteStatus {
  if (invite.status === 'open' && isAuctionInviteExpired(invite, currentDate)) return 'expired'
  return invite.status
}

/** Pick up to count distinct random cars from the full catalogue that have never been auctioned. */
export function pickMonthlyAuctionCars(
  catalog: CareerCar[],
  alreadyAuctioned: readonly string[],
  count = AUCTION_LOTS_PER_MONTH,
  rng: () => number = Math.random,
): CareerCar[] {
  const seen = new Set(alreadyAuctioned)
  const pool = catalog.filter((c) => c && c.id && c.price > 0 && !seen.has(c.id))
  if (!pool.length) return []
  // Fisher-Yates partial shuffle over a copy
  const copy = [...pool]
  const n = Math.min(count, copy.length)
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(rng() * (copy.length - i))
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy.slice(0, n)
}

/**
 * Synchronise the monthly auction state with the career's in-game date:
 * 1. Expire any open invite whose 1-in-game-day window has passed.
 * 2. If the career has started, has at least one free garage bay, and no invite has been sent
 *    for the current in-game month (YYYY-MM), generate a fresh 5-car invite and log those cars.
 * Returns the same state object when nothing changed.
 */
export function syncAuction<T extends CareerState>(
  st: T,
  opts: { catalog?: CareerCar[]; rng?: () => number; today?: string } = {},
): T {
  if (!st.started) return st
  const currentDate = opts.today ?? calendarDate(st)
  const month = currentDate.slice(0, 7)
  const prev = auctionOf(st)
  let changed = false

  // 1. Expire open invites whose 1-in-game-day window has passed
  const invites = prev.invites.map((inv) => {
    if (inv.status === 'open' && isAuctionInviteExpired(inv, currentDate)) {
      changed = true
      return { ...inv, status: 'expired' as const }
    }
    return inv
  })

  // Clear activeInviteId if its invite is no longer accepted/open or expired
  let activeInviteId = prev.activeInviteId
  if (activeInviteId) {
    const actInv = invites.find((x) => x.id === activeInviteId)
    if (!actInv || (actInv.status !== 'accepted' && actInv.status !== 'open')) {
      activeInviteId = null
      changed = true
    }
  }

  let auctionedCarIds = prev.auctionedCarIds
  let history = prev.history
  let sentMonths = prev.sentMonths
  let nextInvites = invites

  // 2. Send monthly invite if not yet sent this in-game month AND player has valid free garage space
  const cap = garageCapacity(st)
  const hasSpace = !!cap && cap.free > 0
  if (hasSpace && !sentMonths.includes(month)) {
    const catalog = opts.catalog ?? allCareerCars(st.modList)
    const rng = opts.rng ?? seededRng(`${st.startedAt ?? 'career'}:auction:${month}:${auctionedCarIds.length}`)
    const picked = pickMonthlyAuctionCars(catalog, auctionedCarIds, AUCTION_LOTS_PER_MONTH, rng)
    if (picked.length > 0) {
      const lots: AuctionLotSnapshot[] = picked.map((car) => ({
        carId: car.id,
        dealerPrice: car.price,
        startingPrice: auctionStartingPrice(car.price),
      }))
      const invite: AuctionInvite = {
        id: `auction:${month}`,
        month,
        sentDate: currentDate,
        expiresOn: currentDate,
        status: 'open',
        lots,
      }
      auctionedCarIds = [...auctionedCarIds, ...picked.map((c) => c.id)]
      history = [...history, ...picked.map((c) => ({ carId: c.id, month, date: currentDate }))]
      sentMonths = [...sentMonths, month]
      nextInvites = [invite, ...invites].slice(0, INVITE_HISTORY_CAP)
      changed = true
    }
  }

  if (!changed) return st
  return {
    ...st,
    auction: {
      version: 1,
      auctionedCarIds,
      history,
      sentMonths,
      invites: nextInvites,
      activeInviteId,
      activeHold: prev.activeHold,
    },
  }
}

// ───────────────────────────── invite decisions

export function acceptAuctionInvite(st: CareerState, inviteId: string, at = new Date().toISOString()): CareerState {
  const a = auctionOf(st)
  const inv = a.invites.find((x) => x.id === inviteId)
  if (!inv) throw new CareerError('Auction invite not found.')
  const today = calendarDate(st)
  if (inv.status === 'expired' || isAuctionInviteExpired(inv, today)) {
    throw new CareerError('This auction listing has expired. Listings are only live for one in-game day.')
  }
  if (inv.status === 'declined') throw new CareerError('You already declined this auction invite.')
  if (inv.status === 'completed') throw new CareerError('This auction has already finished.')
  const invites = a.invites.map((x) => (x.id === inviteId ? { ...x, status: 'accepted' as const, decidedAt: at } : x))
  return {
    ...st,
    auction: { ...a, invites, activeInviteId: inviteId },
  }
}

export function declineAuctionInvite(st: CareerState, inviteId: string, at = new Date().toISOString()): CareerState {
  const a = auctionOf(st)
  const inv = a.invites.find((x) => x.id === inviteId)
  if (!inv) throw new CareerError('Auction invite not found.')
  if (inv.status !== 'open') throw new CareerError('This auction invite is no longer open.')
  const invites = a.invites.map((x) => (x.id === inviteId ? { ...x, status: 'declined' as const, decidedAt: at } : x))
  const s: CareerState = {
    ...st,
    auction: { ...a, invites, activeInviteId: a.activeInviteId === inviteId ? null : a.activeInviteId },
  }
  return news(s, 'info', `Declined the ${inv.month} Monthly Car Auction invite.`, undefined, at)
}

// ───────────────────────────── Apex Coin bidding: holds, refunds, permanent win settlement

/**
 * Place a player bid on an auction lot.
 * - Requires at least one free garage bay right now.
 * - Requires sufficient available Apex Coins.
 * - Reserves (holds) the bid amount via tx() so it appears in the ledger.
 */
export function placeAuctionBid(
  st: CareerState,
  inviteId: string,
  car: CareerCar,
  amount: number,
  at = new Date().toISOString(),
): CareerState {
  const bid = Math.round(amount)
  if (!Number.isFinite(bid) || bid <= 0) throw new CareerError('Bid amount must be positive.')

  // Garage space must be available at the time of the bid
  const bay = carBayCheck(st)
  if (!bay.ok) throw new CareerError(bay.reason!)

  const a = auctionOf(st)
  // If there was somehow an existing hold on this same lot, refund it first before placing the new hold
  let base = st
  if (a.activeHold && a.activeHold.inviteId === inviteId && a.activeHold.carId === car.id) {
    base = refundAuctionHold(base, at)
  } else if (a.activeHold) {
    base = refundAuctionHold(base, at)
  }

  if (base.credits < bid) {
    throw new CareerError(`Insufficient Apex Coins: bid is ${fmtCr(bid)}, available balance is ${fmtCr(base.credits)}.`)
  }

  const held = tx(base, -bid, 'car', `Auction bid hold: ${car.name}`, `auction-hold:${inviteId}:${car.id}`, at)
  const nextA = auctionOf(held)
  return {
    ...held,
    auction: {
      ...nextA,
      activeHold: { inviteId, carId: car.id, carName: car.name, amount: bid },
    },
  }
}

/**
 * Refund the player's currently held bid (called when outbid by a competitor or if exiting with a live hold).
 */
export function refundAuctionHold(st: CareerState, at = new Date().toISOString()): CareerState {
  const a = auctionOf(st)
  if (!a.activeHold) return st
  const { inviteId, carId, carName, amount } = a.activeHold
  const refunded = tx(st, amount, 'refund', `Auction bid refunded (outbid): ${carName}`, `auction-refund:${inviteId}:${carId}`, at)
  const nextA = auctionOf(refunded)
  return {
    ...refunded,
    auction: { ...nextA, activeHold: null },
  }
}

/**
 * Settle a lot when the hammer falls.
 * - If playerWon: the active hold is kept permanently (not refunded) and the car is delivered to the garage.
 * - If lost/unsold: any active hold is refunded.
 */
export function settleAuctionLot(
  st: CareerState,
  inviteId: string,
  car: CareerCar,
  result: { outcome: AuctionLotOutcome; finalPrice: number; winnerName: string },
  at = new Date().toISOString(),
): CareerState {
  let s = st
  const a = auctionOf(s)

  if (result.outcome === 'won') {
    const bay = carBayCheck(s)
    if (!bay.ok) {
      // Safety net: if garage filled up unexpectedly, refund hold and fail
      s = refundAuctionHold(s, at)
      throw new CareerError(bay.reason!)
    }
    const hold = a.activeHold
    const finalPrice = Math.round(result.finalPrice)
    if (hold && hold.carId === car.id && hold.inviteId === inviteId) {
      // Hold is already deducted via tx(); adjust if finalPrice differs (normally identical)
      const diff = finalPrice - hold.amount
      if (diff > 0) {
        s = tx(s, -diff, 'car', `Auction final settlement: ${car.name}`, `auction-win:${inviteId}:${car.id}`, at)
      } else if (diff < 0) {
        s = tx(s, -diff, 'refund', `Auction hold adjustment: ${car.name}`, `auction-adj:${inviteId}:${car.id}`, at)
      }
      s = { ...s, auction: { ...auctionOf(s), activeHold: null } }
    } else {
      // Direct settlement without prior hold (e.g. programmatic test)
      if (s.credits < finalPrice) throw new CareerError(`Insufficient Apex Coins to settle ${car.name}.`)
      s = tx(s, -finalPrice, 'car', `Auction win: ${car.name}`, `auction-win:${inviteId}:${car.id}`, at)
    }

    // Deliver car to garage (matching buyCar's OwnedCar structure)
    const seq = s.seq + 1
    const uid = `car${seq.toString(36)}`
    const owned: OwnedCar = {
      uid,
      carId: car.id,
      stage: 'street',
      livery: null,
      skins: [],
      activeSkin: null,
      boughtAt: at,
      spent: finalPrice,
      events: 0,
    }
    s = {
      ...s,
      seq,
      cars: [...s.cars, owned],
      activeCar: s.activeCar ?? uid,
    }
    const saved = Math.max(0, car.price - finalPrice)
    s = news(
      s,
      'purchase',
      `Won ${car.name} at the Monthly Car Auction for ${fmtCr(finalPrice)}${saved > 0 ? ` (saved ${fmtCr(saved)} vs dealership)` : ''}.`,
      undefined,
      at,
    )
  } else {
    // Lost or unsold: ensure any hold is returned
    s = refundAuctionHold(s, at)
  }

  // Record lot outcome on the invite and history log
  const curA = auctionOf(s)
  const invites = curA.invites.map((inv) => {
    if (inv.id !== inviteId) return inv
    return {
      ...inv,
      lots: inv.lots.map((l) =>
        l.carId === car.id
          ? { ...l, outcome: result.outcome, finalPrice: result.finalPrice, winnerName: result.winnerName }
          : l,
      ),
    }
  })
  const history = curA.history.map((h) =>
    h.carId === car.id && h.month === (curA.invites.find((x) => x.id === inviteId)?.month ?? h.month)
      ? { ...h, outcome: result.outcome, finalPrice: result.finalPrice }
      : h,
  )

  return {
    ...s,
    auction: { ...curA, invites, history },
  }
}

/** Mark the auction invite completed and close the active auction screen (refunding any dangling hold). */
export function completeAuction(st: CareerState, inviteId: string, at = new Date().toISOString()): CareerState {
  const s = refundAuctionHold(st, at)
  const a = auctionOf(s)
  const invites = a.invites.map((inv) =>
    inv.id === inviteId ? { ...inv, status: 'completed' as const, decidedAt: inv.decidedAt ?? at } : inv,
  )
  return {
    ...s,
    auction: {
      ...a,
      invites,
      activeInviteId: a.activeInviteId === inviteId ? null : a.activeInviteId,
      activeHold: null,
    },
  }
}

// ───────────────────────────── real car specs & metadata (never invented)

export interface AuctionCarSpecItem {
  label: string
  value: string
}

export interface AuctionCarDetails {
  manufacturer: string
  modelName: string
  year: string | null
  seriesName: string | null
  category: string | null
  racingClass: string | null
  pi: number | null
  specs: AuctionCarSpecItem[]
}

export interface OptionalCarBio {
  brand?: string
  year?: number | string
  country?: string
  class?: string
  specs?: {
    bhp?: string
    torque?: string
    weight?: string
    topspeed?: string
    acceleration?: string
    pwratio?: string
  }
}

/** Extract manufacturer, model name, year, and only real specs present in the catalogue (or installed ui_car.json bio). */
export function auctionCarDetails(car: CareerCar, bio?: OptionalCarBio | null): AuctionCarDetails {
  const manufacturer = car.manufacturer || bio?.brand || carBrand(car) || 'Independent'
  const modelName = car.name
  const yearNum = car.credit?.year ?? (typeof bio?.year === 'number' ? bio.year : undefined)
  const year =
    yearNum && Number.isFinite(yearNum)
      ? String(yearNum)
      : bio?.year && String(bio.year).trim()
        ? String(bio.year).trim()
        : car.era && car.era !== 'mod' && car.era.trim()
          ? car.era.trim()
          : null

  const seriesName = SERIES.find((s) => s.id === car.series)?.name ?? null
  const category = car.category ?? null

  // Real PI & class from catalogue helpers
  let pi: number | null = null
  if (car.specs?.bhp && car.specs?.weightKg) {
    pi = indexFor(pwOf(car.specs.bhp, car.specs.weightKg), car.drivetrain)
  } else {
    const computed = carPerfIndex(car as unknown as Record<string, unknown>, undefined)
    if (typeof computed === 'number' && Number.isFinite(computed)) pi = Math.round(computed)
  }
  const cls = stockCarClass(car as unknown as Record<string, unknown>, undefined)
  const racingClass = typeof cls === 'string' && cls ? `Class ${cls}` : null

  const specs: AuctionCarSpecItem[] = []
  const power = car.specs?.raw?.bhp || (car.specs?.bhp ? `${car.specs.bhp} bhp` : bio?.specs?.bhp)
  if (power) specs.push({ label: 'Power', value: power })

  const torque = car.specs?.raw?.torque || (car.specs?.torqueNm ? `${car.specs.torqueNm} Nm` : bio?.specs?.torque)
  if (torque) specs.push({ label: 'Torque', value: torque })

  const weight = car.specs?.raw?.weight || (car.specs?.weightKg ? `${car.specs.weightKg} kg` : bio?.specs?.weight)
  if (weight) specs.push({ label: 'Weight', value: weight })

  const pw = car.specs?.raw?.pwratio || (car.specs?.kgPerBhp ? `${car.specs.kgPerBhp} kg/bhp` : bio?.specs?.pwratio)
  if (pw) specs.push({ label: 'Power / Weight', value: pw })

  const topSpeed = car.specs?.raw?.topspeed || (car.specs?.topSpeedKmh ? `${car.specs.topSpeedKmh} km/h` : bio?.specs?.topspeed)
  if (topSpeed) specs.push({ label: 'Top Speed', value: topSpeed })

  const accel = car.specs?.raw?.acceleration || (car.specs?.accel0to100 ? `${car.specs.accel0to100} s` : bio?.specs?.acceleration)
  if (accel) specs.push({ label: '0–100 km/h', value: accel })

  if (car.drivetrain) specs.push({ label: 'Drivetrain', value: car.drivetrain })
  if (car.class) specs.push({ label: 'Vehicle Class', value: car.class.toUpperCase() })
  if (racingClass) specs.push({ label: 'Racing Class', value: pi != null ? `${racingClass} (PI ${pi})` : racingClass })
  else if (pi != null) specs.push({ label: 'Perf Index', value: `PI ${pi}` })

  if (car.surfaces?.length) specs.push({ label: 'Surfaces', value: car.surfaces.map((s) => s[0].toUpperCase() + s.slice(1)).join(' / ') })
  const country = car.credit?.country || bio?.country
  if (country) specs.push({ label: 'Origin', value: country })

  return { manufacturer, modelName, year, seriesName, category, racingClass, pi, specs }
}

// ───────────────────────────── simulated online competitor bidding engine

export interface AuctionBidder {
  id: string
  handle: string
  location: string
  /** Private maximum valuation this bidder is willing to pay */
  maxBid: number
  /** Typical reaction delay in seconds */
  paceSec: number
  style: 'early' | 'steady' | 'snipe'
}

export interface BidFeedEntry {
  id: string
  bidderId: string
  handle: string
  location: string
  amount: number
  isPlayer: boolean
  /** Seconds elapsed in this lot */
  atSec: number
  note?: string
}

export interface LiveLotState {
  carId: string
  dealerPrice: number
  startingPrice: number
  currentBid: number
  highBidderId: string | null
  highBidderName: string | null
  highBidderLocation: string | null
  playerLeading: boolean
  secondsLeft: number
  elapsedSec: number
  extendedCount: number
  watchers: number
  bidders: AuctionBidder[]
  feed: BidFeedEntry[]
  /** Next timestamp (elapsedSec) when a rival may place a bid */
  nextRivalCheckSec: number
  closed: boolean
  outcome: AuctionLotOutcome | null
}

export const AUCTION_BIDDER_POOL: readonly { handle: string; location: string }[] = [
  { handle: 'ApexCollector_UK', location: 'Silverstone, UK' },
  { handle: 'ScuderiaVeloce', location: 'Modena, IT' },
  { handle: 'Nordschleife88', location: 'Nürburg, DE' },
  { handle: 'TokyoTrackWorks', location: 'Yokohama, JP' },
  { handle: 'PacificGT_Club', location: 'Monterey, US' },
  { handle: 'AlpsMotorsport', location: 'Zurich, CH' },
  { handle: 'LeMansHeritage', location: 'Sarthe, FR' },
  { handle: 'BavariaGarage', location: 'Munich, DE' },
  { handle: 'KyotoSpec', location: 'Osaka, JP' },
  { handle: 'CotswoldClassics', location: 'Oxford, UK' },
  { handle: 'MarbellaSupercars', location: 'Malaga, ES' },
  { handle: 'NordicRally', location: 'Jyväskylä, FI' },
  { handle: 'SydneyTrackDay', location: 'Sydney, AU' },
  { handle: 'BelgianSpa', location: 'Francorchamps, BE' },
  { handle: 'MilanPaddock', location: 'Milan, IT' },
  { handle: 'TexasApex', location: 'Austin, US' },
]

/** Clean bid increment scaled to the car's price bracket. */
export function bidIncrementFor(currentOrDealerPrice: number): number {
  if (currentOrDealerPrice < 10_000) return 250
  if (currentOrDealerPrice < 30_000) return 500
  if (currentOrDealerPrice < 100_000) return 1_000
  if (currentOrDealerPrice < 300_000) return 2_500
  if (currentOrDealerPrice < 1_000_000) return 5_000
  return 10_000
}

/** Minimum valid next bid for a lot. */
export function minimumNextBid(lot: Pick<LiveLotState, 'currentBid' | 'startingPrice' | 'dealerPrice' | 'highBidderId'>): number {
  if (!lot.highBidderId) return lot.startingPrice
  return lot.currentBid + bidIncrementFor(Math.max(lot.currentBid, lot.dealerPrice))
}

/** Auctioneer callout phase based on remaining seconds. */
export function hammerCallout(lot: Pick<LiveLotState, 'closed' | 'secondsLeft' | 'highBidderId'>): {
  label: string
  tone: 'live' | 'warn' | 'hot' | 'sold'
} {
  if (lot.closed) return { label: lot.highBidderId ? 'SOLD!' : 'UNSOLD', tone: 'sold' }
  if (lot.secondsLeft <= 1) return { label: 'FINAL CALL!', tone: 'hot' }
  if (lot.secondsLeft <= 3) return { label: 'GOING TWICE…', tone: 'hot' }
  if (lot.secondsLeft <= 5) return { label: 'GOING ONCE…', tone: 'warn' }
  return { label: 'LIVE BIDDING', tone: 'live' }
}

/**
 * Initialise a live online auction lot with simulated rival bidders.
 * Valuations are tuned to keep auctions lucrative on average (most lots settle 62%–84% of dealership),
 * with occasional competitive lots pushing 85%–96% and rare bidding wars up to ~103%.
 */
export function createLiveLot(
  lot: Pick<AuctionLotSnapshot, 'carId' | 'dealerPrice' | 'startingPrice'>,
  seed: string,
  rng: () => number = seededRng(seed),
): LiveLotState {
  const numBidders = 3 + Math.floor(rng() * 3) // 3..5 active bidders
  const poolCopy = [...AUCTION_BIDDER_POOL]
  for (let i = 0; i < numBidders; i++) {
    const j = i + Math.floor(rng() * (poolCopy.length - i))
    const tmp = poolCopy[i]
    poolCopy[i] = poolCopy[j]
    poolCopy[j] = tmp
  }

  // Decide lot heat: ~72% lucrative bargain, ~23% competitive, ~5% bidding war
  const heatRoll = rng()
  const ceilingRatio =
    heatRoll < 0.72
      ? 0.62 + rng() * 0.22 // 62%..84% of dealership
      : heatRoll < 0.95
        ? 0.85 + rng() * 0.11 // 85%..96% of dealership
        : 0.97 + rng() * 0.06 // 97%..103% of dealership

  const styles: AuctionBidder['style'][] = ['early', 'steady', 'snipe']
  const bidders: AuctionBidder[] = poolCopy.slice(0, numBidders).map((p, idx) => {
    // Lead rival gets up to ceilingRatio; others fall between 54% and ceilingRatio
    const ratio = idx === 0 ? ceilingRatio : 0.54 + rng() * Math.max(0.05, ceilingRatio - 0.54)
    const inc = bidIncrementFor(lot.dealerPrice)
    const rawMax = Math.round((lot.dealerPrice * ratio) / inc) * inc
    const maxBid = Math.max(lot.startingPrice, rawMax)
    return {
      id: `rival-${idx + 1}`,
      handle: p.handle,
      location: p.location,
      maxBid,
      paceSec: 1.5 + rng() * 2.5,
      style: styles[idx % styles.length],
    }
  })

  const watchers = 16 + Math.floor(rng() * 48) + Math.min(35, Math.floor(lot.dealerPrice / 40_000))

  return {
    carId: lot.carId,
    dealerPrice: lot.dealerPrice,
    startingPrice: lot.startingPrice,
    currentBid: lot.startingPrice,
    highBidderId: null,
    highBidderName: null,
    highBidderLocation: null,
    playerLeading: false,
    secondsLeft: AUCTION_LOT_INITIAL_SEC,
    elapsedSec: 0,
    extendedCount: 0,
    watchers,
    bidders,
    feed: [],
    nextRivalCheckSec: 1.5 + rng() * 2,
    closed: false,
    outcome: null,
  }
}

/** Apply a player bid into the LiveLotState (UI should call placeAuctionBid on CareerState alongside this). */
export function applyPlayerBidToLot(
  lot: LiveLotState,
  amount: number,
  playerHandle = 'You',
  playerLocation = 'Paddock',
): LiveLotState {
  if (lot.closed) return lot
  const minBid = minimumNextBid(lot)
  const bid = Math.round(amount)
  if (bid < minBid) return lot
  const extended = lot.secondsLeft <= AUCTION_EXTENSION_THRESHOLD_SEC
  const secondsLeft = extended ? AUCTION_EXTENSION_RESET_SEC : lot.secondsLeft
  const entry: BidFeedEntry = {
    id: `bid-${lot.feed.length + 1}`,
    bidderId: 'player',
    handle: playerHandle,
    location: playerLocation,
    amount: bid,
    isPlayer: true,
    atSec: Math.round(lot.elapsedSec * 10) / 10,
    note: extended ? '+Time extended' : undefined,
  }
  return {
    ...lot,
    currentBid: bid,
    highBidderId: 'player',
    highBidderName: playerHandle,
    highBidderLocation: playerLocation,
    playerLeading: true,
    secondsLeft,
    extendedCount: lot.extendedCount + (extended ? 1 : 0),
    feed: [entry, ...lot.feed],
    nextRivalCheckSec: lot.elapsedSec + 1.4,
  }
}

/**
 * Advance a live lot by `dtSec` seconds.
 * Returns the updated lot plus whether a rival just outbid the player (so caller refunds the player's hold).
 */
export function tickLiveLot(
  lot: LiveLotState,
  dtSec = 1,
  rng: () => number = Math.random,
): { lot: LiveLotState; playerWasOutbid: boolean } {
  if (lot.closed) return { lot, playerWasOutbid: false }

  let next: LiveLotState = {
    ...lot,
    elapsedSec: lot.elapsedSec + dtSec,
    secondsLeft: Math.max(0, lot.secondsLeft - dtSec),
  }
  let playerWasOutbid = false

  // Check if a rival wants to bid
  if (next.secondsLeft > 0 && next.elapsedSec >= next.nextRivalCheckSec) {
    const minBid = minimumNextBid(next)
    const eligible = next.bidders.filter((b) => {
      if (b.id === next.highBidderId) return false
      if (b.maxBid < minBid) return false
      // Snipers wait until timer is under 9s unless nobody has bid yet
      if (b.style === 'snipe' && next.highBidderId !== null && next.secondsLeft > 9) return false
      return true
    })

    if (eligible.length > 0) {
      // Prefer a random eligible bidder
      const chosen = eligible[Math.floor(rng() * eligible.length)]
      const inc = bidIncrementFor(Math.max(next.currentBid, next.dealerPrice))
      // Occasionally jump by 2 increments when far below maxBid
      const jump = chosen.maxBid >= minBid + inc && rng() < 0.2 ? minBid + inc : minBid
      const extended = next.secondsLeft <= AUCTION_EXTENSION_THRESHOLD_SEC
      const secondsLeft = extended ? AUCTION_EXTENSION_RESET_SEC : next.secondsLeft
      const wasPlayer = next.playerLeading
      const entry: BidFeedEntry = {
        id: `bid-${next.feed.length + 1}`,
        bidderId: chosen.id,
        handle: chosen.handle,
        location: chosen.location,
        amount: jump,
        isPlayer: false,
        atSec: Math.round(next.elapsedSec * 10) / 10,
        note: extended ? '+Time extended' : undefined,
      }
      next = {
        ...next,
        currentBid: jump,
        highBidderId: chosen.id,
        highBidderName: chosen.handle,
        highBidderLocation: chosen.location,
        playerLeading: false,
        secondsLeft,
        extendedCount: next.extendedCount + (extended ? 1 : 0),
        feed: [entry, ...next.feed],
        nextRivalCheckSec: next.elapsedSec + chosen.paceSec,
      }
      if (wasPlayer) playerWasOutbid = true
    } else {
      next = { ...next, nextRivalCheckSec: next.elapsedSec + 1.5 }
    }
  }

  // Hammer falls at 0 seconds
  if (next.secondsLeft <= 0) {
    const outcome: AuctionLotOutcome = !next.highBidderId ? 'unsold' : next.playerLeading ? 'won' : 'lost'
    next = { ...next, closed: true, outcome }
  }

  return { lot: next, playerWasOutbid }
}

/** Fast-forward a lot to completion (used when player clicks "Pass / Next Lot"). */
export function fastForwardLiveLot(
  lot: LiveLotState,
  rng: () => number = seededRng(lot.carId + ':ff:' + lot.feed.length),
): { lot: LiveLotState; playerWasOutbid: boolean } {
  let cur = lot
  let outbid = false
  let guard = 0
  while (!cur.closed && guard < 240) {
    const step = tickLiveLot(cur, 1, rng)
    cur = step.lot
    if (step.playerWasOutbid) outbid = true
    guard++
  }
  return { lot: cur, playerWasOutbid: outbid }
}

// ───────────────────────────── inbox email builder

export function auctionEmails(st: CareerState): Email[] {
  const a = auctionOf(st)
  if (!a.invites.length) return []
  const catalog = allCareerCars(st.modList)
  const byId = new Map(catalog.map((c) => [c.id, c]))
  const today = calendarDate(st)
  const cap = garageCapacity(st)

  return a.invites.map((inv): Email => {
    const status = effectiveInviteStatus(inv, today)
    const rows = inv.lots.map((l, idx) => {
      const car = byId.get(l.carId)
      const details = car ? auctionCarDetails(car) : null
      const nameCol = details ? `${details.manufacturer} — ${details.modelName}` : l.carId
      const yearCol = details?.year ?? '—'
      const classCol = details?.racingClass ?? (car?.class ? car.class.toUpperCase() : '—')
      return [
        `#${idx + 1}`,
        nameCol,
        yearCol,
        classCol,
        fmtCr(l.dealerPrice),
        fmtCr(l.startingPrice),
      ]
    })

    const statusBadge =
      status === 'open'
        ? 'LIVE TODAY (1 in-game day)'
        : status === 'expired'
          ? 'EXPIRED'
          : status === 'declined'
            ? 'DECLINED'
            : status === 'accepted'
              ? 'IN PROGRESS'
              : 'COMPLETED'

    const subjectPrefix =
      status === 'expired'
        ? '[EXPIRED] '
        : status === 'declined'
          ? '[DECLINED] '
          : status === 'completed'
            ? '[FINISHED] '
            : ''

    const intro =
      status === 'open'
        ? `The ${inv.month} Monthly Car Auction is live today (${fmtDay(inv.sentDate)}) with ${inv.lots.length} exclusive vehicles starting at 50% of dealership price. This listing runs for one in-game day only — if the day passes without accepting, the offer expires.`
        : status === 'expired'
          ? `This ${inv.month} Monthly Car Auction listing was only live on ${fmtDay(inv.sentDate)} (one in-game day) and has now expired. Watch your inbox next month for 5 fresh vehicles.`
          : status === 'declined'
            ? `You declined the ${inv.month} Monthly Car Auction invite. No auction was launched. A new set of 5 vehicles will be offered next month.`
            : status === 'completed'
              ? `The ${inv.month} Monthly Car Auction has finished. Here is the summary of the ${inv.lots.length} lots offered.`
              : `Your ${inv.month} Monthly Car Auction session is open.`

    const sections: EmailSection[] = [
      { kind: 'text', text: intro },
      {
        kind: 'table',
        title: `Auction Catalogue (${inv.lots.length} Lots · Starting at 50% of Dealership)`,
        head: ['Lot', 'Vehicle', 'Year', 'Class', 'Dealership', 'Start (50%)'],
        rows,
      },
      {
        kind: 'terms',
        title: 'Auction Terms',
        rows: [
          { label: 'Status', value: statusBadge },
          { label: 'Listing Window', value: `${fmtDay(inv.sentDate)} (1 in-game day)` },
          { label: 'Garage Space', value: cap ? `${cap.free} free bay${cap.free === 1 ? '' : 's'} (${cap.used}/${cap.capacity})` : 'No garage' },
          { label: 'Payment', value: 'Apex Coins · Held on bid, refunded if outbid' },
        ],
      },
    ]

    const actions: EmailAction[] =
      status === 'open'
        ? [
            { kind: 'accept-auction', id: inv.id, label: 'Accept & Attend Auction' },
            { kind: 'decline-auction', id: inv.id, label: 'Decline' },
          ]
        : status === 'accepted'
          ? [{ kind: 'accept-auction', id: inv.id, label: 'Resume Auction' }]
          : []

    return {
      id: `auction:${inv.month}`,
      at: `${inv.sentDate}T08:00:00.000Z`,
      from: { name: 'Apex Auction House', role: 'Monthly Private Sale' },
      category: 'offer',
      filters: ['offers'],
      subject: `${subjectPrefix}Monthly Car Auction · ${inv.lots.length} Lots (${fmtDay(inv.sentDate)})`,
      preview:
        status === 'expired'
          ? `Expired after ${fmtDay(inv.sentDate)} · ${inv.lots.length} lots missed`
          : `${inv.lots.length} cars from 50% off dealership · Live for 1 in-game day (${fmtDay(inv.sentDate)})`,
      sections,
      actions,
      priority: status === 'open' ? 'high' : 'normal',
    }
  })
}
