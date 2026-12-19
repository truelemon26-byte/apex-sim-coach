// v1.5.45–v1.5.46 Three-Branch Career Progression Ladder (Smokey t578u / t579u):
//   • Hot Hatch branch: hothatch → Clubman Supercar, Clubman Hypercar, Manufacturer Supercar/Hypercar/GT clubs & GT (gt4, gt3)
//   • Karting branch:   kart → F3 → F2 → F1 (distinct gated steps)
//   • Rally branch:     rally → Touring Car (touring) → Endurance (endurance, 75+ lap end-game prototypes)
//   • VW Club & Hot Hatch maker clubs (incl. Mercedes-AMG) stay outside branch locks so they remain playable independently.
//
// Stepping up within a branch requires:
//   1. Finishing P1 (championship winner) with real (non-fixture) settled rounds at all 3 championship levels:
//      National (home championship, e.g. British), European, and International.
//   2. Accepting the resulting Team Offer in the inbox (or Sponsors & Teams tab).
//
// Strict branch independence: winning all 3 levels in Karting unlocks F3 via team offer, but does NOT bypass
// Hot Hatch's 3-level gate for Supercar / Hypercar / GT vehicles (and vice versa).
// Progress is derived directly from st.seasons so legacy saves automatically get credit for existing P1 wins.
import { SERIES, type LicenceId, type SeriesId } from './catalog'
import { CareerError, news, standings, type CareerState, type Season } from './engine'
import { inferRegion, regionById, type RegionId } from './regions'

export type BranchId = 'hothatch' | 'kart' | 'rally'
export type ChampionshipLevel = 'national' | 'european' | 'international'
export const CHAMPIONSHIP_LEVELS: readonly ChampionshipLevel[] = ['national', 'european', 'international']

export type BranchOfferId = 'hothatch-pro' | 'kart-f3' | 'f3-f2' | 'f2-f1' | 'rally-touring' | 'touring-endurance'
export type BranchOfferStatus = 'locked' | 'pending' | 'accepted' | 'declined'

export interface BranchOfferDef {
  id: BranchOfferId
  branch: BranchId
  sourceSeries: SeriesId
  /** Series unlocked when the player accepts this team offer. */
  unlocks: readonly SeriesId[]
  /** Short title shown in UI and inbox. */
  title: string
  /** Team making the progression offer. */
  teamName: string
  teamRole: string
  /** Licences granted on acceptance so the player can race the unlocked tier immediately. */
  grantLicences: readonly LicenceId[]
  /** Description of what this step unlocks. */
  unlockSummary: string
}

export const BRANCH_OFFERS: readonly BranchOfferDef[] = [
  {
    id: 'hothatch-pro',
    branch: 'hothatch',
    sourceSeries: 'hothatch',
    unlocks: [
      'supercar', 'hypercar', 'gt4', 'gt3',
      'club-lamborghini', 'club-pagani', 'club-nissan',
      'club-lotus', 'club-mclaren', 'club-porsche', 'club-ferrari'
    ],
    title: 'Supercar, Hypercar & GT Step-Up Offer',
    teamName: 'Apex Works GT & Supercar Programme',
    teamRole: 'Programme Director',
    grantLicences: ['club', 'national', 'international'],
    unlockSummary: 'Clubman Supercar, Clubman Hypercar, Manufacturer Supercar/Hypercar/GT clubs & GT series (GT4, GT3)'
  },
  {
    id: 'kart-f3',
    branch: 'kart',
    sourceSeries: 'kart',
    unlocks: ['f3', 'formula'],
    title: 'Formula 3 Seat Offer',
    teamName: 'Kestrel Formula 3 Team',
    teamRole: 'Team Principal',
    grantLicences: ['club'],
    unlockSummary: 'Formula 3 Championship (single-seater step 1)'
  },
  {
    id: 'f3-f2',
    branch: 'kart',
    sourceSeries: 'f3',
    unlocks: ['f2'],
    title: 'Formula 2 Seat Offer',
    teamName: 'Kestrel Formula 2 Team',
    teamRole: 'Team Principal',
    grantLicences: ['national'],
    unlockSummary: 'Formula 2 Championship (single-seater step 2)'
  },
  {
    id: 'f2-f1',
    branch: 'kart',
    sourceSeries: 'f2',
    unlocks: ['f1'],
    title: 'Formula 1 Works Seat Offer',
    teamName: 'Apex Works Formula 1',
    teamRole: 'Team Principal',
    grantLicences: ['international'],
    unlockSummary: 'Formula 1 World Championship (pinnacle of single-seaters)'
  },
  {
    id: 'rally-touring',
    branch: 'rally',
    sourceSeries: 'rally',
    unlocks: ['touring'],
    title: 'Touring Car Seat Offer',
    teamName: 'Bramley Touring Motorsport',
    teamRole: 'Team Principal',
    grantLicences: ['club'],
    unlockSummary: 'British Touring Saloon Series (Touring Car step 1)'
  },
  {
    id: 'touring-endurance',
    branch: 'rally',
    sourceSeries: 'touring',
    unlocks: ['endurance'],
    title: 'Endurance Prototype Works Offer',
    teamName: 'Halcyon Endurance Works',
    teamRole: 'Programme Director',
    grantLicences: ['national', 'international'],
    unlockSummary: 'Endurance Prototype Cup (75+ lap endurance races, top-tier prototypes & hypercars)'
  }
]

export const branchOfferById = (id: string): BranchOfferDef | undefined =>
  BRANCH_OFFERS.find((o) => o.id === id)

/** Map a season's region onto the 3 championship levels: National (home), European, International. */
export function levelForRegion(region: RegionId | undefined, home: RegionId = 'british'): ChampionshipLevel {
  const r = region ?? home
  if (r === 'international') return 'international'
  if (r === 'european') return 'european'
  return 'national'
}

export function levelLabel(level: ChampionshipLevel, home: RegionId = 'british'): string {
  if (level === 'national') {
    const h = home === 'european' ? 'National' : (regionById(home)?.short ?? 'British')
    return h === 'National' ? 'National' : 'National (' + h + ')'
  }
  return level === 'european' ? 'European' : 'International'
}

/** True only when every scheduled round of a finished season was completed (not closed early), at least one real (non-fixture) round was settled, AND the player finished P1. */
export function isSeasonChampionshipWin(season: Season): boolean {
  if (!season.done || season.closedEarly) return false
  if (!season.rounds.length || !season.rounds.every((r) => r.status === 'done')) return false
  const settled = season.rounds.some((r) => r.status === 'done' && r.result && !r.result.fixture)
  if (!settled) return false
  const pos = season.finalPosition ?? (standings(season).findIndex((x) => x.id === 'me') + 1)
  return pos === 1
}

export interface LevelWins {
  national: boolean
  european: boolean
  international: boolean
}

/** Which of the 3 championship levels (National / European / International) the player has won P1 in for a specific series. */
export function seriesWinsByLevel(st: Pick<CareerState, 'seasons' | 'ladder'>, seriesId: SeriesId): LevelWins {
  const home = st.ladder?.home ?? 'british'
  const wins: LevelWins = { national: false, european: false, international: false }
  for (const season of st.seasons) {
    if (season.series !== seriesId) continue
    if (!isSeasonChampionshipWin(season)) continue
    const r = season.region ?? inferRegion(season.rounds)
    const lv = levelForRegion(r, home)
    wins[lv] = true
    // If a driver's home region is Europe, winning European counts as their National (home) win too.
    if (home === 'european' && lv === 'european') wins.national = true
  }
  return wins
}

export const hasAllThreeLevelWins = (w: LevelWins): boolean => w.national && w.european && w.international

export function missingLevels(w: LevelWins, home: RegionId = 'british'): string[] {
  return CHAMPIONSHIP_LEVELS.filter((lv) => !w[lv]).map((lv) => levelLabel(lv, home))
}

/** Current status of a branch progression team offer. */
export function branchOfferStatus(st: CareerState, offerId: BranchOfferId): BranchOfferStatus {
  const def = branchOfferById(offerId)
  if (!def) return 'locked'
  const rec = st.inbox?.offers?.['branch:' + offerId]
  if (rec?.status === 'accepted') return 'accepted'
  const wins = seriesWinsByLevel(st, def.sourceSeries)
  if (!hasAllThreeLevelWins(wins)) return 'locked'
  if (rec?.status === 'declined') return 'declined'
  return 'pending'
}

/** Team offers currently earned and waiting for a player decision. */
export function pendingBranchOffers(st: CareerState): BranchOfferDef[] {
  return BRANCH_OFFERS.filter((o) => branchOfferStatus(st, o.id) === 'pending')
}

/** Accept a branch progression team offer: unlocks its target series and issues required licences. */
export function acceptBranchOffer(st: CareerState, offerId: BranchOfferId, at = new Date().toISOString()): CareerState {
  const def = branchOfferById(offerId)
  if (!def) throw new CareerError('Unknown team offer.')
  const wins = seriesWinsByLevel(st, def.sourceSeries)
  if (!hasAllThreeLevelWins(wins)) {
    const home = st.ladder?.home ?? 'british'
    const miss = missingLevels(wins, home).join(', ')
    const src = SERIES.find((s) => s.id === def.sourceSeries)?.short ?? def.sourceSeries
    throw new CareerError('You have not earned the ' + def.title + ' yet. Win P1 in ' + src + ' at: ' + miss + '.')
  }
  const ib = st.inbox ?? { read: [], starred: [], archived: [], replies: {}, offers: {} }
  const emailId = 'branch-offer:' + offerId
  const licences = [...st.licences]
  for (const lic of def.grantLicences) if (!licences.includes(lic)) licences.push(lic)
  const next: CareerState = {
    ...st,
    licences,
    inbox: {
      ...ib,
      read: ib.read.includes(emailId) ? ib.read : [...ib.read, emailId],
      offers: { ...ib.offers, ['branch:' + offerId]: { status: 'accepted', at } }
    }
  }
  return news(next, 'contract', 'Accepted ' + def.teamName + ' offer (' + def.title + '). Unlocked: ' + def.unlockSummary + '.', undefined, at)
}

/** Decline a branch progression team offer (player can still accept from Team/Inbox later). */
export function declineBranchOffer(st: CareerState, offerId: BranchOfferId, at = new Date().toISOString()): CareerState {
  const def = branchOfferById(offerId)
  if (!def) throw new CareerError('Unknown team offer.')
  const ib = st.inbox ?? { read: [], starred: [], archived: [], replies: {}, offers: {} }
  const emailId = 'branch-offer:' + offerId
  const next: CareerState = {
    ...st,
    inbox: {
      ...ib,
      read: ib.read.includes(emailId) ? ib.read : [...ib.read, emailId],
      archived: ib.archived.includes(emailId) ? ib.archived : [...ib.archived, emailId],
      offers: { ...ib.offers, ['branch:' + offerId]: { status: 'declined', at } }
    }
  }
  return news(next, 'info', 'Declined ' + def.teamName + ' offer (' + def.title + ').', undefined, at)
}

/** Re-open a previously declined offer so the player can accept it later without losing their 3-level wins. */
export function reopenBranchOffer(st: CareerState, offerId: BranchOfferId): CareerState {
  const ib = st.inbox ?? { read: [], starred: [], archived: [], replies: {}, offers: {} }
  const emailId = 'branch-offer:' + offerId
  const offers = { ...ib.offers }
  if (offers['branch:' + offerId]?.status === 'declined') delete offers['branch:' + offerId]
  return { ...st, inbox: { ...ib, archived: ib.archived.filter((x) => x !== emailId), offers } }
}

/** Find the branch offer that gates a given series (or null if ungated: hothatch, kart, rally, vwclub, hatch clubs). */
export function requiredOfferForSeries(seriesId: SeriesId): BranchOfferDef | null {
  return BRANCH_OFFERS.find((o) => o.unlocks.includes(seriesId)) ?? null
}

/**
 * v1.5.47: a car whose own class is still locked by the career path (e.g. an Endurance prototype won early as a
 * manufacturer club prize) may only be driven in Free Roam. Returns why it cannot be used outside Free Roam, or null.
 */
export function freeRoamOnlyReason(st: CareerState, car: { name: string; series: SeriesId } | null | undefined): string | null {
  if (!car) return null
  if (seriesGate(st, car.series).open) return null
  const name = SERIES.find((x) => x.id === car.series)?.short ?? car.series
  return `The ${car.name} is a ${name} car and can only be used in Free Roam until ${name} is unlocked through the career progression path.`
}

export interface SeriesGateResult {
  open: boolean
  reason: string | null
  offer: BranchOfferDef | null
  status: BranchOfferStatus | null
  wins: LevelWins | null
}

/**
 * Branch gate check for entering a series:
 *  - Starter & standalone series (hothatch, kart, rally, vwclub, Hot Hatch maker clubs) are always open.
 *  - Legacy saves that already raced a gated series before v1.5.45 remain unlocked for that series.
 *  - Otherwise, all 3 championship wins (National, European, International) on the prerequisite series AND
 *    accepting the resulting Team Offer are required.
 */
export function seriesGate(st: CareerState, seriesId: SeriesId): SeriesGateResult {
  const offer = requiredOfferForSeries(seriesId)
  if (!offer) return { open: true, reason: null, offer: null, status: null, wins: null }
  if (st.seasons.some((s) => s.series === seriesId)) {
    return { open: true, reason: null, offer, status: 'accepted', wins: seriesWinsByLevel(st, offer.sourceSeries) }
  }
  const wins = seriesWinsByLevel(st, offer.sourceSeries)
  const status = branchOfferStatus(st, offer.id)
  if (status === 'accepted') return { open: true, reason: null, offer, status, wins }
  const home = st.ladder?.home ?? 'british'
  const srcName = SERIES.find((s) => s.id === offer.sourceSeries)?.short ?? offer.sourceSeries
  const targetName = SERIES.find((s) => s.id === seriesId)?.short ?? seriesId
  if (status === 'pending' || status === 'declined') {
    return {
      open: false,
      reason: 'All 3 ' + srcName + ' championships won! Accept the ' + offer.teamName + ' offer in your inbox (or Sponsors & Teams) to unlock ' + targetName + '.',
      offer,
      status,
      wins
    }
  }
  const miss = missingLevels(wins, home).join(', ')
  return {
    open: false,
    reason: 'Locked: win P1 in ' + srcName + ' at National, European and International level and accept the team offer to unlock ' + targetName + '. Remaining: ' + miss + '.',
    offer,
    status,
    wins
  }
}

/** Per-series current championship region on the National → European → International ladder. */
export function ladderRegionForSeries(st: CareerState, seriesId: SeriesId): RegionId {
  const home = st.ladder?.home ?? 'british'
  const explicit = st.ladder?.bySeries?.[seriesId]
  if (explicit) return explicit
  const wins = seriesWinsByLevel(st, seriesId)
  if (wins.european) return 'international'
  if (wins.national) return home === 'european' ? 'international' : 'european'
  if (st.ladder?.region && st.seasons.length > 0 && st.seasons.every((s) => s.series === seriesId)) {
    return st.ladder.region
  }
  return home
}

export interface BranchStepSummary {
  offer: BranchOfferDef
  sourceSeriesName: string
  wins: LevelWins
  winsCount: number
  status: BranchOfferStatus
  missing: string[]
}

export interface BranchSummary {
  id: BranchId
  title: string
  subtitle: string
  entrySeries: SeriesId
  steps: BranchStepSummary[]
}

/** Full structured summary of all three independent career branches for the Career UI. */
export function branchSummary(st: CareerState): BranchSummary[] {
  const home = st.ladder?.home ?? 'british'
  const buildSteps = (branch: BranchId): BranchStepSummary[] =>
    BRANCH_OFFERS.filter((o) => o.branch === branch).map((offer) => {
      const wins = seriesWinsByLevel(st, offer.sourceSeries)
      const winsCount = (wins.national ? 1 : 0) + (wins.european ? 1 : 0) + (wins.international ? 1 : 0)
      return {
        offer,
        sourceSeriesName: SERIES.find((s) => s.id === offer.sourceSeries)?.short ?? offer.sourceSeries,
        wins,
        winsCount,
        status: branchOfferStatus(st, offer.id),
        missing: missingLevels(wins, home)
      }
    })
  return [
    {
      id: 'hothatch',
      title: 'Hot Hatch → Supercar, Hypercar & GT',
      subtitle: 'Win National, European & International in Hot Hatch to earn offers for Clubman/Manufacturer Supercar & Hypercar and GT series.',
      entrySeries: 'hothatch',
      steps: buildSteps('hothatch')
    },
    {
      id: 'kart',
      title: 'Karting → F3 → F2 → F1',
      subtitle: 'Win National, European & International at each step and accept your team offer to climb the single-seater ladder.',
      entrySeries: 'kart',
      steps: buildSteps('kart')
    },
    {
      id: 'rally',
      title: 'Rally → Touring Car → Endurance',
      subtitle: 'Win National, European & International in Rally to earn a Touring Car seat, then win all 3 in Touring to unlock 75+ lap Endurance end-game prototypes.',
      entrySeries: 'rally',
      steps: buildSteps('rally')
    }
  ]
}
