// Realistic FIA/ACO-grounded Career Progression Ladder:
//   • Tin-Top, GT & Endurance branch ('hothatch'):
//       Hot Hatch / One-Make Club → Touring Cars (BTCC / TCR) → GT4 & Clubman Supercars →
//       GT3 (GT World Challenge / IMSA GTD / WEC LMGT3) → Endurance Prototypes (WEC Hypercar / LMH / LMDh, 24h Le Mans pinnacle)
//   • Single-Seater branch ('kart' — FIA Global Pathway):
//       Karting (Mini / OK-J / OK / KZ) → Junior Formula (FIA F4 / Formula Regional, 'formula') →
//       FIA Formula 3 ('f3') → FIA Formula 2 ('f2') → FIA Formula 1 ('f1' pinnacle, 40 FIA Super Licence pts)
//       Plus realistic cross-discipline option: F3 → GT3 Factory Crossover ('formula-gt3') into GT & Endurance.
//   • Rally branch ('rally' — FIA Rally Pyramid):
//       National (Rally5 / Rally4) → European (Rally3) → International WRC (Rally2 / Rally1 works pinnacle, 'rally-wrc')
//   • Grassroots / standalone series (VW Club, Transit Cup, Hot Hatch maker clubs, Classic 4x4, Pickup, SUV) remain open.
//
// Results-based progression:
//   - National → European: finish Top 3 (P1–P3) in a completed National season (no relegation from National, the lowest league).
//   - European → International: finish Top 3 (P1–P3) in a completed European season (bottom 3 relegates to National).
//   - International → Next Series Team Offer: clear National (Top 3), European (Top 3), and win P1 in International
//     (International P2–P3 stay at International; only last place in International relegates to European).
//   - Formula 1 ('f2-f1'): requires completing F2 International AND holding ≥ 40 FIA Super Licence points over the
//     last 3 completed seasons (FIA ISC Appendix L, Art. 13 & Supplement 1: F2 P1–P3 = 40 pts, P4 = 30, F3 P1 = 30, etc.).
//
// Save compatibility:
//   - Legacy accepted offers ('hothatch-pro', 'kart-f3', 'rally-touring', 'touring-endurance') automatically map to
//     their unlocked series so existing saves never lose access.
//   - Any series already raced in st.seasons remains open.
import { SERIES, type LicenceId, type SeriesId } from './catalog'
import { CareerError, news, standings, type CareerState, type Season } from './engine'
import { inferRegion, regionById, type RegionId } from './regions'

export type BranchId = 'hothatch' | 'kart' | 'rally'
export type ChampionshipLevel = 'national' | 'european' | 'international'
export const CHAMPIONSHIP_LEVELS: readonly ChampionshipLevel[] = ['national', 'european', 'international']

export type BranchOfferId =
  | 'hothatch-supercar'
  | 'supercar-touring'
  | 'touring-gt4'
  | 'gt4-gt3'
  | 'gt3-lmp3'
  | 'lmp3-lmp2'
  | 'lmp2-endurance'
  | 'kart-formula'
  | 'formula-f3'
  | 'f3-f2'
  | 'f2-f1'
  | 'formula-gt3'
  | 'f2-lmp2'
  | 'rally-wrc'

export type LegacyBranchOfferId = 'hothatch-touring' | 'hothatch-pro' | 'kart-f3' | 'rally-touring' | 'touring-endurance' | 'gt3-endurance'
export type AnyBranchOfferId = BranchOfferId | LegacyBranchOfferId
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
  /** FIA licence grade label for real-world context. */
  fiaGrade: string
  /** Description of what this step unlocks. */
  unlockSummary: string
  /** True when this step is the real-world pinnacle of its discipline. */
  pinnacle?: boolean
  /** True when this step is a realistic cross-discipline move (e.g. F3 → GT3). */
  crossover?: boolean
  /** True when this step unlocks directly on earning the prerequisite wins (no invitation/accept gate). */
  direct?: boolean
  /** Minimum FIA Super Licence points required (40 for Formula 1 per FIA Appendix L Art. 13). */
  minSuperLicencePoints?: number
}

export const SUPER_LICENCE_MIN_POINTS = 40
export const SUPER_LICENCE_WINDOW_SEASONS = 3

/**
 * FIA International Sporting Code Appendix L, Supplement 1 Super Licence points tables (P1..P10).
 * International seasons award the full FIA championship scale; regional/national junior seasons award the national F4/regional scale.
 */
export const SUPER_LICENCE_POINTS_TABLE: Partial<Record<SeriesId, readonly number[]>> = {
  f2: [40, 40, 40, 30, 20, 10, 8, 6, 4, 3],
  f3: [30, 25, 20, 15, 12, 9, 7, 5, 3, 2],
  formula: [25, 20, 15, 10, 7, 5, 3, 2, 1],
  endurance: [30, 25, 20, 15, 12, 9, 7, 5, 3, 2],
  lmp2: [20, 16, 12, 10, 8, 6, 4, 2],
  lmp3: [10, 7, 5, 3, 2, 1],
  gt3: [15, 12, 10, 7, 5, 3, 2, 1],
  touring: [15, 12, 10, 7, 5, 3, 2, 1]
}

const JUNIOR_REGIONAL_SL_POINTS: readonly number[] = [12, 10, 7, 5, 3, 2, 1]

export const BRANCH_OFFERS: readonly BranchOfferDef[] = [
  // ── Tin-Top, GT & Endurance Ladder (Hot Hatch → Supercar → Touring → GT4 → GT3 → Endurance Hypercar Pinnacle)
  {
    id: 'hothatch-supercar',
    branch: 'hothatch',
    sourceSeries: 'hothatch',
    unlocks: ['supercar', 'club-lamborghini', 'club-nissan'],
    title: 'Clubman Supercar Series Progression',
    teamName: 'Clubman Supercar Championship',
    teamRole: 'Series Coordinator',
    grantLicences: ['club', 'national'],
    fiaGrade: 'National / Class A',
    unlockSummary: 'Clubman Supercar Series (National → European → International) & Lamborghini / Nissan Supercar clubs',
    direct: true
  },
  {
    id: 'supercar-touring',
    branch: 'hothatch',
    sourceSeries: 'supercar',
    unlocks: ['touring', 'club-mercedes'],
    title: 'Touring Car Seat Offer',
    teamName: 'Team Dynamics',
    teamRole: 'Team Principal',
    grantLicences: ['club'],
    fiaGrade: 'FIA Grade C (ITC-C)',
    unlockSummary: 'National & International Touring Cars (BTCC / TCR / Group A) & Mercedes-AMG Club'
  },
  {
    id: 'touring-gt4',
    branch: 'hothatch',
    sourceSeries: 'touring',
    unlocks: [
      'gt4',
      'club-lotus', 'club-mclaren', 'club-porsche'
    ],
    title: 'GT4 Programme Offer',
    teamName: 'Garage 59',
    teamRole: 'Programme Director',
    grantLicences: ['national'],
    fiaGrade: 'FIA Grade B (ITB)',
    unlockSummary: 'GT4 Clubsport & Lotus / McLaren / Porsche clubs'
  },
  {
    id: 'gt4-gt3',
    branch: 'hothatch',
    sourceSeries: 'gt4',
    unlocks: ['gt3', 'club-ferrari'],
    title: 'GT3 Factory Seat Offer',
    teamName: 'Manthey Racing',
    teamRole: 'GT Programme Director',
    grantLicences: ['national'],
    fiaGrade: 'FIA Grade B (ITB)',
    unlockSummary: 'GT3 Sprint & Endurance (GT World Challenge / IMSA GTD / WEC LMGT3) & Ferrari Club'
  },
  {
    id: 'gt3-lmp3',
    branch: 'hothatch',
    sourceSeries: 'gt3',
    unlocks: ['lmp3'],
    title: 'LMP3 Prototype Seat Offer',
    teamName: 'RLR MSport',
    teamRole: 'Team Principal',
    grantLicences: ['club', 'national'],
    fiaGrade: 'FIA Grade C / B (ITC-C / ITB)',
    unlockSummary: 'LMP3 Prototype Cup (ELMS / Asian LMS / IMSA VP LMP3 — entry prototype step)'
  },
  {
    id: 'lmp3-lmp2',
    branch: 'hothatch',
    sourceSeries: 'lmp3',
    unlocks: ['lmp2'],
    title: 'LMP2 Endurance Seat Offer',
    teamName: 'United Autosports',
    teamRole: 'Team Principal',
    grantLicences: ['national'],
    fiaGrade: 'FIA Grade B (ITB)',
    unlockSummary: 'LMP2 Endurance Series (ELMS / 24h Le Mans / IMSA LMP2 — final prototype step before Hypercar)'
  },
  {
    id: 'lmp2-endurance',
    branch: 'hothatch',
    sourceSeries: 'lmp2',
    unlocks: ['endurance', 'hypercar', 'club-pagani'],
    title: 'Endurance Hypercar Works Offer',
    teamName: 'AF Corse',
    teamRole: 'Hypercar Programme Director',
    grantLicences: ['international'],
    fiaGrade: 'FIA Grade A (ITA)',
    unlockSummary: 'Endurance Prototype Pinnacle (WEC Hypercar LMH/LMDh, 24h Le Mans, 75+ lap races) & Clubman Hypercars',
    pinnacle: true
  },

  // ── Single-Seater Ladder (FIA Global Pathway: Karting → F4/FR → F3 → F2 → F1 Pinnacle)
  {
    id: 'kart-formula',
    branch: 'kart',
    sourceSeries: 'kart',
    unlocks: ['formula'],
    title: 'Junior Formula (F4 / Regional) Seat Offer',
    teamName: 'PREMA Racing',
    teamRole: 'Junior Academy Director',
    grantLicences: ['club'],
    fiaGrade: 'FIA Grade C (ITC-C)',
    unlockSummary: 'Junior Single-Seaters (FIA Formula 4 & Formula Regional)'
  },
  {
    id: 'formula-f3',
    branch: 'kart',
    sourceSeries: 'formula',
    unlocks: ['f3'],
    title: 'FIA Formula 3 Seat Offer',
    teamName: 'Trident Motorsport',
    teamRole: 'Team Principal',
    grantLicences: ['club', 'national'],
    fiaGrade: 'FIA Grade B (ITB)',
    unlockSummary: 'FIA Formula 3 Championship'
  },
  {
    id: 'f3-f2',
    branch: 'kart',
    sourceSeries: 'f3',
    unlocks: ['f2'],
    title: 'FIA Formula 2 Seat Offer',
    teamName: 'ART Grand Prix',
    teamRole: 'Team Principal',
    grantLicences: ['national'],
    fiaGrade: 'FIA Grade B (ITB)',
    unlockSummary: 'FIA Formula 2 Championship (final feeder step before F1)'
  },
  {
    id: 'f2-f1',
    branch: 'kart',
    sourceSeries: 'f2',
    unlocks: ['f1'],
    title: 'Formula 1 Works Seat Offer',
    teamName: 'Mercedes-AMG Petronas',
    teamRole: 'Team Principal',
    grantLicences: ['international'],
    fiaGrade: 'FIA Super Licence (40+ pts)',
    unlockSummary: 'FIA Formula 1 World Championship (pinnacle of single-seaters)',
    pinnacle: true,
    minSuperLicencePoints: SUPER_LICENCE_MIN_POINTS
  },
  {
    id: 'formula-gt3',
    branch: 'kart',
    sourceSeries: 'f3',
    unlocks: ['gt4', 'gt3', 'club-ferrari'],
    title: 'Single-Seater → GT3 Factory Crossover',
    teamName: 'Iron Lynx',
    teamRole: 'GT3 Sporting Director',
    grantLicences: ['national'],
    fiaGrade: 'FIA Grade B (ITB)',
    unlockSummary: 'Cross-discipline switch into GT4 & GT3 (opens the path to LMP3, LMP2 & Endurance Hypercars)',
    crossover: true
  },
  {
    id: 'f2-lmp2',
    branch: 'kart',
    sourceSeries: 'f2',
    unlocks: ['lmp2'],
    title: 'Formula 2 → LMP2 Prototype Crossover',
    teamName: 'Inter Europol Competition',
    teamRole: 'Sporting Director',
    grantLicences: ['national'],
    fiaGrade: 'FIA Grade B (ITB)',
    unlockSummary: 'Real-world single-seater graduate move into LMP2 (ELMS / 24h Le Mans — one step from WEC Hypercar)',
    crossover: true
  },

  // ── Rally Ladder (FIA Rally Pyramid: National Rally5/4 → European Rally3 → International WRC Rally1 Pinnacle)
  {
    id: 'rally-wrc',
    branch: 'rally',
    sourceSeries: 'rally',
    unlocks: [],
    title: 'WRC Works Factory Seat (Rally1 Pinnacle)',
    teamName: 'Toyota Gazoo Racing WRT',
    teamRole: 'Team Principal',
    grantLicences: ['rally-club', 'rally-national'],
    fiaGrade: 'FIA WRC / Rally1',
    unlockSummary: 'Factory WRC Rally1 works status (pinnacle of the FIA Rally Pyramid)',
    pinnacle: true
  }
]

/**
 * Save-compatibility mapping for legacy accepted offer IDs from v1.5.45–v1.0.56 saves.
 * Existing players who accepted an old offer keep every series it originally unlocked.
 */
export const LEGACY_OFFER_UNLOCKS: Record<LegacyBranchOfferId, readonly SeriesId[]> = {
  'hothatch-touring': ['touring', 'club-mercedes'],
  'hothatch-pro': [
    'touring', 'supercar', 'hypercar', 'gt4', 'gt3',
    'club-lamborghini', 'club-pagani', 'club-nissan',
    'club-lotus', 'club-mclaren', 'club-porsche', 'club-ferrari', 'club-mercedes'
  ],
  'kart-f3': ['formula', 'f3'],
  'rally-touring': ['touring'],
  'touring-endurance': ['endurance'],
  'gt3-endurance': ['lmp3', 'lmp2', 'endurance', 'hypercar', 'club-pagani']
}

/** Legacy offer IDs that count as having accepted a new offer ID on migrated saves. */
export const LEGACY_OFFER_EQUIVALENTS: Partial<Record<BranchOfferId, readonly LegacyBranchOfferId[]>> = {
  'hothatch-supercar': ['hothatch-pro'],
  'supercar-touring': ['hothatch-touring', 'hothatch-pro', 'rally-touring'],
  'touring-gt4': ['hothatch-pro'],
  'gt4-gt3': ['hothatch-pro'],
  'gt3-lmp3': ['gt3-endurance', 'touring-endurance'],
  'lmp3-lmp2': ['gt3-endurance', 'touring-endurance'],
  'lmp2-endurance': ['gt3-endurance', 'touring-endurance'],
  'kart-formula': ['kart-f3'],
  'formula-f3': ['kart-f3']
}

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

function completedSeasonPosition(season: Season): number | null {
  if (!season.done || season.closedEarly) return null
  if (!season.rounds.length || !season.rounds.every((r) => r.status === 'done')) return null
  const settled = season.rounds.some((r) => r.status === 'done' && r.result && !r.result.fixture)
  if (!settled) return null
  return season.finalPosition ?? (standings(season).findIndex((x) => x.id === 'me') + 1)
}

/** True only when every scheduled round of a finished season was completed (not closed early), at least one real (non-fixture) round was settled, AND the player finished P1. */
export function isSeasonChampionshipWin(season: Season): boolean {
  return completedSeasonPosition(season) === 1
}

/** True when every scheduled round of a finished season was completed with a real settled round AND the player finished Top 3 (P1–P3). */
export function isSeasonChampionshipPodium(season: Season): boolean {
  const pos = completedSeasonPosition(season)
  return pos != null && pos >= 1 && pos <= 3
}

export interface LevelWins {
  national: boolean
  european: boolean
  international: boolean
}

/**
 * Championship levels cleared for a specific series:
 *  - National & European: Top 3 championship finish (P1–P3) proves promotion readiness.
 *  - International: P1 championship win (or Top 3 in F2 when paired with 40 FIA Super Licence points).
 */
export function seriesWinsByLevel(st: Pick<CareerState, 'seasons' | 'ladder'>, seriesId: SeriesId): LevelWins {
  const home = st.ladder?.home ?? 'british'
  const wins: LevelWins = { national: false, european: false, international: false }
  for (const season of st.seasons) {
    if (season.series !== seriesId) continue
    const pos = completedSeasonPosition(season)
    if (pos == null) continue
    const r = season.region ?? inferRegion(season.rounds)
    const lv = levelForRegion(r, home)
    if (lv === 'international') {
      if (pos === 1 || (seriesId === 'f2' && pos <= 3)) wins.international = true
    } else if (pos <= 3) {
      wins[lv] = true
      if (home === 'european' && lv === 'european') wins.national = true
    }
  }
  return wins
}

export const hasAllThreeLevelWins = (w: LevelWins): boolean => w.national && w.european && w.international

export function missingLevels(w: LevelWins, home: RegionId = 'british'): string[] {
  return CHAMPIONSHIP_LEVELS.filter((lv) => !w[lv]).map((lv) => levelLabel(lv, home))
}

export interface SuperLicenceSeasonEntry {
  seasonId: string
  series: SeriesId
  level: ChampionshipLevel
  position: number
  points: number
}

export interface SuperLicenceStatus {
  points: number
  required: number
  qualified: boolean
  seasonsCounted: number
  breakdown: SuperLicenceSeasonEntry[]
}

/**
 * Compute FIA Super Licence points earned across the player's last 3 completed qualifying seasons
 * (FIA ISC Appendix L, Article 13 & Supplement 1: 40 points over 3 seasons).
 */
export function superLicenceStatus(st: Pick<CareerState, 'seasons' | 'ladder'>): SuperLicenceStatus {
  const home = st.ladder?.home ?? 'british'
  const completed: SuperLicenceSeasonEntry[] = []
  for (const season of st.seasons) {
    const pos = completedSeasonPosition(season)
    if (pos == null || pos < 1) continue
    const table = SUPER_LICENCE_POINTS_TABLE[season.series]
    if (!table) continue
    const lv = levelForRegion(season.region ?? inferRegion(season.rounds), home)
    const pts = lv === 'international'
      ? (table[pos - 1] ?? 0)
      : (season.series === 'formula' || season.series === 'f3' || season.series === 'f2'
          ? (JUNIOR_REGIONAL_SL_POINTS[pos - 1] ?? 0)
          : 0)
    completed.push({ seasonId: season.id, series: season.series, level: lv, position: pos, points: pts })
  }
  const recent = completed.slice(-SUPER_LICENCE_WINDOW_SEASONS)
  const points = recent.reduce((acc, x) => acc + x.points, 0)
  return {
    points,
    required: SUPER_LICENCE_MIN_POINTS,
    qualified: points >= SUPER_LICENCE_MIN_POINTS,
    seasonsCounted: recent.length,
    breakdown: recent
  }
}

export const superLicencePoints = (st: Pick<CareerState, 'seasons' | 'ladder'>): number => superLicenceStatus(st).points

function isOfferAcceptedDirectlyOrLegacy(st: CareerState, offerId: BranchOfferId): boolean {
  const offers = st.inbox?.offers
  if (!offers) return false
  if (offers['branch:' + offerId]?.status === 'accepted') return true
  const legacyIds = LEGACY_OFFER_EQUIVALENTS[offerId]
  if (legacyIds?.some((lid) => offers['branch:' + lid]?.status === 'accepted')) return true
  return false
}

/** Whether the player has met the on-track sporting criteria for a step-up offer. */
export function hasEarnedBranchOffer(st: Pick<CareerState, 'seasons' | 'ladder'> & { realism?: { fp1PointsEarned?: number; birthYear?: number }; calendar?: { date: string }; createdAt?: string }, def: BranchOfferDef): boolean {
  const wins = seriesWinsByLevel(st, def.sourceSeries)
  if (def.minSuperLicencePoints) {
    const sl = superLicenceStatus(st)
    const fp1Pts = st.realism?.fp1PointsEarned ?? 0
    const totalSl = sl.points + fp1Pts
    // FIA F1 rule: ≥ 40 Super Licence points over the last 3 seasons (incl. FP1 100km points) AND completed F2 International/European
    const hasF2 = st.seasons.some((s) => s.series === 'f2' && completedSeasonPosition(s) != null && levelForRegion(s.region ?? inferRegion(s.rounds), st.ladder?.home ?? 'british') !== 'national')
    return totalSl >= def.minSuperLicencePoints && (hasF2 || hasAllThreeLevelWins(wins))
  }
  // Realistic single-seater promotion speed: don't force 3 separate regional championships at F4 and F3
  if (def.id === 'kart-formula') return wins.european || wins.international
  if (def.id === 'formula-f3') return wins.national || wins.european || wins.international
  if (def.id === 'f3-f2') return wins.european || wins.international
  return hasAllThreeLevelWins(wins)
}

/** Current status of a branch progression team offer. */
export function branchOfferStatus(st: CareerState, offerId: AnyBranchOfferId): BranchOfferStatus {
  // Legacy offer ID query support
  if (offerId in LEGACY_OFFER_UNLOCKS) {
    const rec = st.inbox?.offers?.['branch:' + offerId]
    if (rec?.status === 'accepted') return 'accepted'
    return 'locked'
  }
  const def = branchOfferById(offerId)
  if (!def) return 'locked'
  if (isOfferAcceptedDirectlyOrLegacy(st, def.id)) return 'accepted'
  const rec = st.inbox?.offers?.['branch:' + def.id]
  if (!hasEarnedBranchOffer(st, def)) return 'locked'
  if (def.direct) return 'accepted'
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
  if (!hasEarnedBranchOffer(st, def)) {
    const home = st.ladder?.home ?? 'british'
    const src = SERIES.find((s) => s.id === def.sourceSeries)?.short ?? def.sourceSeries
    if (def.minSuperLicencePoints) {
      const sl = superLicenceStatus(st)
      throw new CareerError('You have not earned the ' + def.title + ' yet. Reach ' + def.minSuperLicencePoints + ' FIA Super Licence points over your last 3 seasons (currently ' + sl.points + '/' + def.minSuperLicencePoints + ') and complete an F2 International season.')
    }
    const wins = seriesWinsByLevel(st, def.sourceSeries)
    const miss = missingLevels(wins, home).join(', ')
    throw new CareerError('You have not earned the ' + def.title + ' yet. Clear ' + src + ' at: ' + miss + ' (Top 3 National/European, P1 International).')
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

/** Re-open a previously declined offer so the player can accept it later without losing earned progress. */
export function reopenBranchOffer(st: CareerState, offerId: BranchOfferId): CareerState {
  const ib = st.inbox ?? { read: [], starred: [], archived: [], replies: {}, offers: {} }
  const emailId = 'branch-offer:' + offerId
  const offers = { ...ib.offers }
  if (offers['branch:' + offerId]?.status === 'declined') delete offers['branch:' + offerId]
  return { ...st, inbox: { ...ib, archived: ib.archived.filter((x) => x !== emailId), offers } }
}

/** Find all branch offers that can unlock a given series (primary path + any realistic crossover). */
export function requiredOffersForSeries(seriesId: SeriesId): BranchOfferDef[] {
  return BRANCH_OFFERS.filter((o) => o.unlocks.includes(seriesId))
}

/** Find the primary branch offer that gates a given series (or null if ungated). */
export function requiredOfferForSeries(seriesId: SeriesId): BranchOfferDef | null {
  return requiredOffersForSeries(seriesId)[0] ?? null
}

/**
 * A car whose own class is still locked by the career path (e.g. an Endurance prototype won early as a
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
 * Career ladder gate check for entering a series:
 *  - Starter & grassroots series (hothatch, kart, rally, vwclub, transit, offroad, pickup, suv, Hot Hatch maker clubs) are always open.
 *  - Legacy saves that already raced a gated series or accepted a legacy offer remain unlocked for that series.
 *  - Otherwise, clearing the prerequisite step (or a realistic cross-discipline crossover) AND accepting the Team Offer is required.
 */
export function seriesGate(st: CareerState, seriesId: SeriesId): SeriesGateResult {
  const offers = requiredOffersForSeries(seriesId)
  if (!offers.length) return { open: true, reason: null, offer: null, status: null, wins: null }
  const primary = offers[0]
  // Legacy save compatibility: already raced this series
  if (st.seasons.some((s) => s.series === seriesId)) {
    return { open: true, reason: null, offer: primary, status: 'accepted', wins: seriesWinsByLevel(st, primary.sourceSeries) }
  }
  // Legacy save compatibility: accepted an old offer that unlocked this series (including older saves where touring-gt4 unlocked supercar)
  const ibOffers = st.inbox?.offers
  if (ibOffers) {
    if ((seriesId === 'supercar' || seriesId === 'club-lamborghini' || seriesId === 'club-nissan') && ibOffers['branch:touring-gt4']?.status === 'accepted') {
      return { open: true, reason: null, offer: primary, status: 'accepted', wins: seriesWinsByLevel(st, primary.sourceSeries) }
    }
    for (const [legacyId, unlocked] of Object.entries(LEGACY_OFFER_UNLOCKS) as [LegacyBranchOfferId, readonly SeriesId[]][]) {
      if (unlocked.includes(seriesId) && ibOffers['branch:' + legacyId]?.status === 'accepted') {
        return { open: true, reason: null, offer: primary, status: 'accepted', wins: seriesWinsByLevel(st, primary.sourceSeries) }
      }
    }
  }
  // Check primary and any crossover offer
  for (const offer of offers) {
    const stt = branchOfferStatus(st, offer.id)
    if (stt === 'accepted') {
      return { open: true, reason: null, offer, status: 'accepted', wins: seriesWinsByLevel(st, offer.sourceSeries) }
    }
  }
  // If any offer (primary or crossover) is pending/declined, tell the player to accept it
  const pendingOrDeclined = offers.find((o) => {
    const s = branchOfferStatus(st, o.id)
    return s === 'pending' || s === 'declined'
  })
  const activeOffer = pendingOrDeclined ?? primary
  const wins = seriesWinsByLevel(st, activeOffer.sourceSeries)
  const status = branchOfferStatus(st, activeOffer.id)
  const home = st.ladder?.home ?? 'british'
  const srcName = SERIES.find((s) => s.id === activeOffer.sourceSeries)?.short ?? activeOffer.sourceSeries
  const targetName = SERIES.find((s) => s.id === seriesId)?.short ?? seriesId
  if (status === 'pending' || status === 'declined') {
    return {
      open: false,
      reason: activeOffer.title + ' earned! Accept the ' + activeOffer.teamName + ' offer in your inbox (or Sponsors & Teams) to unlock ' + targetName + '.',
      offer: activeOffer,
      status,
      wins
    }
  }
  if (activeOffer.minSuperLicencePoints) {
    const sl = superLicenceStatus(st)
    return {
      open: false,
      reason: 'Locked: reach ' + activeOffer.minSuperLicencePoints + ' FIA Super Licence points over your last 3 seasons (currently ' + sl.points + '/' + activeOffer.minSuperLicencePoints + ') and complete an F2 International season, then accept the F1 Works offer to unlock ' + targetName + '.',
      offer: activeOffer,
      status,
      wins
    }
  }
  const miss = missingLevels(wins, home).join(', ')
  return {
    open: false,
    reason: 'Locked: finish Top 3 in ' + srcName + ' at National & European level and win P1 in International, then accept the team offer to unlock ' + targetName + '. Remaining: ' + miss + '.',
    offer: activeOffer,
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

/**
 * Career freedom: every championship region this series has already reached (home, the current league, and any
 * region a season of this series was raced in). Promotion and relegation move the "current" league, but a driver
 * may stay in, or return to, any league already reached, as a real driver can stay in one championship for years.
 */
export function reachedRegionsForSeries(st: CareerState, seriesId: SeriesId): RegionId[] {
  const home = st.ladder?.home ?? 'british'
  const current = ladderRegionForSeries(st, seriesId)
  const out = new Set<RegionId>([home, current])
  for (const season of st.seasons) if (season.series === seriesId) out.add((season.region ?? inferRegion(season.rounds)) as RegionId)
  // Reaching International means the European league was passed on the way (or is the home league).
  if (current === 'international' || out.has('international')) out.add('european')
  return [...out]
}

export interface BranchStepSummary {
  offer: BranchOfferDef
  sourceSeriesName: string
  wins: LevelWins
  winsCount: number
  status: BranchOfferStatus
  missing: string[]
  superLicence?: SuperLicenceStatus
}

export interface BranchSummary {
  id: BranchId
  title: string
  subtitle: string
  pinnacleLabel: string
  entrySeries: SeriesId
  steps: BranchStepSummary[]
  superLicence?: SuperLicenceStatus
}

/** Full structured summary of all three independent career branches for the Career UI. */
export function branchSummary(st: CareerState): BranchSummary[] {
  const home = st.ladder?.home ?? 'british'
  const sl = superLicenceStatus(st)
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
        missing: missingLevels(wins, home),
        ...(offer.minSuperLicencePoints ? { superLicence: sl } : {})
      }
    })
  return [
    {
      id: 'hothatch',
      title: 'Hot Hatch → Supercar → Touring → GT4 → GT3 → LMP3 → LMP2 → Hypercar',
      subtitle: 'Climb from Hot Hatch directly into Clubman Supercars, then Touring Cars (BTCC/TCR), GT4, GT3, LMP3 and LMP2 to WEC Hypercar.',
      pinnacleLabel: 'Pinnacle: WEC Hypercar / 24h Le Mans',
      entrySeries: 'hothatch',
      steps: buildSteps('hothatch')
    },
    {
      id: 'kart',
      title: 'Karting → F4/FR → F3 → F2 → F1',
      subtitle: 'FIA Global Pathway: graduate from Karting through Junior Formula (F4/Regional), F3 and F2, earning 40 FIA Super Licence points for Formula 1 (or pivot from F3 into GT3 or F2 into LMP2).',
      pinnacleLabel: 'Pinnacle: FIA Formula 1 World Championship',
      entrySeries: 'kart',
      steps: buildSteps('kart'),
      superLicence: sl
    },
    {
      id: 'rally',
      title: 'FIA Rally Pyramid (Rally5/4 → Rally3 → WRC Rally1)',
      subtitle: 'Independent rally career: progress from National 2WD stages (Rally5/4) through European 4WD (Rally3) to the International WRC Rally1 works pinnacle.',
      pinnacleLabel: 'Pinnacle: FIA World Rally Championship (Rally1)',
      entrySeries: 'rally',
      steps: buildSteps('rally')
    }
  ]
}
