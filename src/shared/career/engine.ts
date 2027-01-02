// Career engine: pure functions over CareerState. Every credit movement goes through tx(), so the
// ledger always replays to the balance (verifyLedger). Race results are scored against pace targets
// built from Liam's own recorded laps (or a record-based estimate), never against an invented AI race.
import { gridFor, TEAM_NAMES, type GridSetting, type Team } from './gridSize'
import { realGridForSeries } from './realGrids'
import { entryLengthScale, hardshipEligible, prizeLengthScale, wearFactor, type HardshipRecord } from './seasonEconomy'
import { carEligibleFor, isMakerClub, makerClubById, seriesPrizeCar } from './makerClubs'
import { seasonClassMismatch } from './carClass'
import { allCareerCars } from './mapping'
import { GARAGE_REPAIR_DISCOUNT, carBayCheck, garageCapacity, garageOffers, normaliseGarage } from './garageCapacity'
import type { LearningLevel } from '../types'
import { roundsFor } from './seasonLength'
import type { SimId } from '../types'
import {
  CLEAN_LAP_BONUS, CONSISTENCY_BONUS, CONSUMABLES, EVENT_TIERS, FACILITIES, GARAGES, LICENCES, LIVERIES, MAINTENANCE_RATE, POINTS, RACEWEAR, REPAIR_PER_INCIDENT,
  HELMET_DEFAULT_OWNED, HELMET_LIVERIES, RESALE, RETIRED_PHOTO_HELMETS, RETIRED_PHOTO_HELMET_IDS, RIVAL_NAMES, RIVAL_NAMES_EXTRA, rivalNamePool, ROOKIE_LOAN, SERIES, SERIES_TRAVEL, SKIN_UNLOCK_PRICE, SPONSORS, SPONSOR_BAILOUT, STAFF, STAGES, STAGE_COST, STAGE_EVENT_TIER, STAGE_LABEL, STAGE_RIVAL_PACE,
  STARTING_CREDITS, TEAMS, TRANSPORT, TRAVEL, WEAR_LICENCE_NAME, championshipPrize, fmtCr, garageById, licenceById,
  type CareerCar, type FacilityId, type GarageTier, type LicenceDef, type LicenceId, type SeriesId, type Stage, type StaffId, type TransportId, type WearSlot, type WearItem,
  REPAIR_COST_CAP, RETIRED_FLAT_ATTIRE, RETIRED_FLAT_ATTIRE_IDS, STARTER_KIT
} from './catalog'
import { DEFAULT_DRIVER_MODEL_ID, EMOTES, REMOVED_DRIVERS, emoteById } from './driver3d'
import type { CarLink, ModListEntry } from './mapping'
import { mixCalendar, travelBand, type PoolTrack } from './tracks'
import { rotateLayouts } from './layoutRotation'
import type { ContentNotice, ContentSnapshot } from './content'
import { CIRCUIT_ONLY_LABEL, SERIES_GROUP, CLASS_GROUP_LABEL, CLASS_GROUP_RULE, restrictionFor, suitableForSeries, trackSuitable } from './suitability'
import { inRegion, inferRegion, regionById, regionStatus, homeRegionFor, promoteRegion, relegateRegion, type RegionId } from './regions'
import { BRANCH_OFFERS, branchOfferStatus, freeRoamOnlyReason, hasAllThreeLevelWins, ladderRegionForSeries, reachedRegionsForSeries, seriesGate, seriesWinsByLevel, hasEarnedBranchOffer } from './branches'
import { isParisRaceRoute } from '../tracklib/retired'
import { fullLengthOnly } from './eventFormat'
import { isCompleteCircuit } from './completeCircuit'
import { hasStoryFlag, moraleRetainerBonus } from './storyline'
import { contractSalary, podiumBonusFor } from './teamLife'
import { tierPrizeScale, tierReputation } from './tierProfiles'

import { addDays, dayOf, raceSunday } from './conditions'
import { migrateSponsors, reviewSponsorSeason, sponsorClash, sponsorDeal, sponsorSlotCount } from './sponsorCareer'
import { restoreTeamId } from './brandRestore'
import { parcFermeBlock } from './parcFerme'
import { ensureRoster, type RivalChallenge, type RivalProfile } from './rivals'
import { addFp1Distance, annualLicenceRenewalDue, checkLicenceAge, currentCareerYear, gradeSuperLicenceTheory, initDriverRealism, type DriverRealismState } from './driverRealism'
import { academyById, defaultFundingState, managerById, releaseClauseCost, resolveTeamOrder, type DriverManagerDef, type FundingContractsState } from './fundingAndContracts'
import { carryFollowers, followersFor, promoteDrivers } from './driverPersona'
import type { CupState } from './cup'

import { deliverRdPackages } from './upgradeSystem'
import { ENGINE_TYPES } from './engineTypes'
import { ENGINE_PARTS, PART_MAX_LEVEL, partLevel, partLevelAllowed } from './engineParts'
import { isRallySeries } from './fourByFour'
/** v3 (v1.5): seasons carry a region; the driver can set track lengths (lengthOverrides). */
export const CAREER_VERSION = 3

export type LedgerKind = 'start' | 'garage' | 'car' | 'upgrade' | 'livery' | 'racewear' | 'helmet' | 'refund' | 'licence' | 'entry' | 'travel' | 'tyres' | 'fuel' | 'maintenance' | 'repair' | 'media' | 'emote'
  | 'wages' | 'staff' | 'transport' | 'facility' | 'prize' | 'bonus' | 'sponsor' | 'salary' | 'challenge' | 'loan' | 'repayment' | 'bailout' | 'sale' | 'migration' | 'wager' | 'session'
export interface LedgerEntry { id: string; at: string; amount: number; kind: LedgerKind; label: string; balanceAfter: number; ref?: string }

export interface SponsorStoredCar { uid: string; carId: string; sponsorName: string; storedAt: string }
export interface OwnedCar { uid: string; carId: string; stage: Stage; livery: string | null; skins: string[]; activeSkin: string | null; boughtAt: string; spent: number; events: number; setup?: Record<string, unknown>; /** v1.5.4 damage carried from earlier sessions until repaired (damage.ts) */ damage?: import('./damage').CarDamage; /** v1.5.7 engine-bay part upgrade levels 0..3 (engineParts.ts) */ parts?: Partial<Record<import('./engineParts').EnginePartId, number>>; /** v1.5.7 paddle-shift conversion fitted (stick-shift-only cars) */ paddleShiftConverted?: boolean; /** v1.5.43 calibration % (0..100) of newly fitted engine parts; missing = fully calibrated (upgradeSystem.ts) */ calibration?: Partial<Record<import('./engineParts').EnginePartId, number>>; /** v1.5.43 engine wear % (0..100); missing = fresh */ wear?: number; /** v1.5.43 engine map; missing = standard */ engineMap?: import('./upgradeSystem').EngineMap; /** v1.5.43 cooling & reliability package level 0..3; missing = stock */ cooling?: number; /** v1.5.43 engine rebuilds done */ rebuilds?: number; /** Engine type fitted in the bay. Missing = the car's original engine (engineTypes.ts). */ engineType?: import('./engineTypes').EngineTypeId }
export interface Avatar { skin: string; suit: string; gloves: string; boots: string; number: number }
export interface CareerLap { n: number; time: number; valid: boolean; timing: 'official' | 'estimated' | 'unreliable'; sessionId: string; car: string; sim: SimId; fixture?: boolean; /** v1.5.4 sector splits (s) when AC's result file has them */ sectors?: number[]; /** v1.5.4 track-limit cuts AC counted on the lap */ cuts?: number }
export type SessionKind = 'practice' | 'qualifying' | 'race' | 'stage'
export interface SessionResult { kind: SessionKind; laps: CareerLap[]; best: number | null; avg: number | null; spread: number | null; invalid: number; cleanRun: number; total: number | null; position?: number; at: string; fixture?: boolean; variantUsed?: boolean; dnf?: { reason: 'quit'; detail: string }; /** AC teleported the car to the pits for a jump start. No time is added. */ jumpStart?: string }
export interface Rival { id: string; name: string; pace: number; cons: number; colour: string; points: number; /** v1.5.1 team leagues: 2 drivers per team; absent = independent (Clubman) */ teamId?: string }
export interface RoundResult { position: number; points: number; prize: number; bonuses: { label: string; amount: number }[]; costs: number; basis: 'pace-target' | 'ac-result'; stageTargetsMet?: number; fixture?: boolean; clean?: boolean; dnf?: { reason: 'restart' | 'quit' | 'ac-closed'; detail: string }; restarted?: number; /** AC teleported the car to the pits for a jump start. No time is added. */ jumpStart?: string }
export interface Round {
  id: string; index: number; track: PoolTrack; date: string; fallback: boolean
  status: 'upcoming' | 'entered' | 'done'
  stage?: Stage; enteredAt?: string
  reference?: { lap: number; source: 'baseline' | 'record' | 'practice' | 'qualifying'; note: string }
  practice?: SessionResult; qualifying?: SessionResult; race?: SessionResult; stages?: SessionResult[]
  result?: RoundResult
  rivalResults?: { id: string; quali: number; race: number; position: number; points: number }[]
  /** Drive-19 post-race stewards. Points already moved on the season table. */
  stewards?: import('./stewards').StewardOffence[]
  /** v1.4.4: this locked round's venue was swapped (track uninstalled / unsuitable for the class) */
  swappedFrom?: { name: string; reason: string; at: string }
  /** v1.4.4 Hardcore off: restarts made in this round (badge + prize penalty) */
  restarts?: number
  restartLog?: { at: string; kind: SessionKind }[]
  /** v1.4.4 Hardcore: qualifying restarted → time forfeit, start from the back */
  qualiForfeit?: { at: string; reason: string }
  /** v1.5.4 standings of every completed session of the round (standings.ts), latest last */
  standings?: import('./standings').SessionStandings[]
  /** v1.5.4 session pay for each completed session (payout.ts) */
  rewards?: import('./payout').SessionReward[]
  /** v1.5.4 damage recorded in each session (damage.ts, % per zone) */
  sessionDamage?: { key: string; zones: import('./damage').Zones }[]
  /** Crashes on the AI cars this session (practice, qualifying or race). Index 0 is the player and is not listed. */
  fieldDamage?: import('./damage').FieldHit[]
  /** v1.5.34 the conditions the race was launched in (Pure weather kind + time of day), for the press and the narrator */
  raceConditions?: { weather: string; timeOfDay: 'day' | 'dusk' | 'night'; at: string }
}
export interface Season { id: string; number: number; series: SeriesId; carUid: string; tier: 1 | 2 | 3 | 4; startDate: string; rounds: Round[]; rivals: Rival[]; done: boolean; closedEarly?: boolean; points: number; finalPosition?: number; /** v1.5 regional tier. */ region?: RegionId; /** v1.5.1 team league: teams of 2 (Liam's team = playerTeam); absent = all independents */ teams?: Team[]; playerTeam?: string; /** v1.5.43 mid-season R&D packages the AI field brought (upgradeSystem.ts); absent = none yet */ rdPackages?: import('./upgradeSystem').RdPackage[]; /** Championship prize paid once when the season ends. */ championshipPrize?: { position: number; amount: number }; /** Drive-19 net stewards' points, keyed by 'me' or rival id. */ penaltyMoves?: Record<string, number> }
export interface NewsItem { id: string; at: string; kind: 'result' | 'purchase' | 'contract' | 'sponsor' | 'licence' | 'season' | 'pb' | 'info'; text: string; sessionId?: string }
export interface Trophy { id: string; at: string; title: string; detail: string; tier: 'gold' | 'silver' | 'bronze' | 'championship' | 'special'; seasonId?: string; /** v1.4.4: earned in a hardcore career */ hardcore?: boolean; /** v1.5.2: award id for the Trophy Room (Clubman Cup awards: clubman-cup/<series>/<kind>, see cup.ts) */ award?: string }
export interface ActiveSession { seasonId: string; roundId: string; kind: SessionKind; stageIndex?: number; laps: CareerLap[]; startedAt: string; target: number; fixture?: boolean }

export interface CareerState {
  version: number
  started: boolean
  startedAt: string | null
  credits: number
  ledger: LedgerEntry[]
  garage: { tier: GarageTier; slots: number; facilities: FacilityId[] } | null
  cars: OwnedCar[]
  /** Free manufacturer-sponsored cars held when the player has no garage or no free bay. Owned, but cannot be raced until moved to the garage. */
  sponsorStorage?: SponsorStoredCar[]
  activeCar: string | null
  liveries: string[]
  /** v1.4.6 helmet liveries (catalogue ids from HELMET_LIVERIES): owned + the one shown on the driver */
  helmets: { owned: string[]; equipped: string | null }
  /** v1.4.9 3D driver model picked in Driver & kit (DRIVER_MODELS id). Missing = the default model. */
  driverModel?: string
  /** v1.4.9 driver models whose unlock celebration has been shown (so it plays once). */
  driverModelsSeen?: string[]
  /** v1.4.9 show the driver model's own (Meshy) helmet instead of the equipped livery helmet. */
  driverOwnHelmet?: boolean
  /** v1.4.9 career wins already celebrated by the 3D driver (the victory clip plays once per new win). */
  driverVictorySeen?: number
  avatar: Avatar
  wardrobe: string[]
  /** v1.5.8 Emotes bought in the shop (DRIVER_CLIPS clip names of kind 'emote'). Idles and the 5-clip base pack are free. */
  emotes?: string[]
  /** v1.5.8 Helmet On/Off in the 3D viewer (true = helmet off, bare head). */
  helmetOff?: boolean
  licences: LicenceId[]
  staff: StaffId[]
  transport: TransportId
  tyreStock: number
  loan: { balance: number; season: number } | null
  bailouts: { season: number; at: string }[]
  seasons: Season[]
  currentSeason: string | null
  sponsors: { id: string; since: string; met: string[]; lengthId?: 'trial' | 'season' | 'multi2' | 'multi3'; lengthRounds?: number; roundsLeft?: number; seasonsLeft?: number; retainer?: number; winBonus?: number; podiumBonus?: number; category?: string; exclusive?: boolean; hits?: number; misses?: number; objectiveEase?: number }[]
  team: { id: string; since: string } | null
  news: NewsItem[]
  trophies: Trophy[]
  training: { claimed: Record<string, { xp: number; attr: Attr; at: string }> }
  trackTypes: Record<string, string>
  /** Track keys the player removed from the career pool (Settings → Career → Tracks). */
  blockedTracks?: string[]
  /** Home country championship, the league they are in now, per-series regional progression, and legacy classIndex. */
  ladder?: { home: RegionId; region: RegionId; classIndex: number; bySeries?: Partial<Record<SeriesId, RegionId>> }
  /** v1.5: track lengths (m) set by the driver where the author's ui_track.json value is wrong or missing. */
  lengthOverrides: Record<string, number>
  links: Record<string, CarLink>
  modList: ModListEntry[]
  seriesNames: Partial<Record<SeriesId, string>>
  active: ActiveSession | null
  stats: { races: number; cleanRaces: number; podiums: number; wins: number; rallyStages: number; seasons: number; retirements?: number }
  /** Wins per career car id, for manufacturer invitations. */
  carWins?: Record<string, number>
  /** v1.4.1 unlockables earned from real career events (ids from unlocks.ts) */
  unlocked: { id: string; at: string }[]
  cosmetics: { title: string | null; badge: string | null; theme: string | null; decor: string[] }
  /** v1.4.2: persistent named rivals (skill, aggression, personality, rivalry, head-to-head) — see rivals.ts */
  rivalRoster: RivalProfile[]
  /** v1.4.2: rival challenges (inbox) — see rivals.ts */
  challenges: RivalChallenge[]
  /** v1.4.2: reputation (rival challenges accepted/declined/won) */
  reputation: number
  /** v1.4.2: optional driver photo the user picked from disk (absolute path in the app's data folder) */
  driverPhoto: string | null
  seq: number
  /** Drive-19 stewards' log. Contact moves sum to 0; cut deductions are not awarded. */
  penaltyLog?: { roundId: string; at: string; offences: import('./stewards').StewardOffence[]; moves: import('./stewards').PointsMove[]; playerName?: string; playerNumber?: number | null; parties?: { car: number; name: string; number: number | null }[]; session?: string; placeBefore?: number; placeAfter?: number; pointsBefore?: number; pointsAfter?: number }[]
  /** v1.4.4: what the last content rescan saw (AC car folders + track keys) */
  contentSeen?: ContentSnapshot
  /** v1.4.4: latest "New content detected" notice */
  contentNotice?: ContentNotice | null
  /** v1.4.4 Hardcore mode: undefined on careers started before 1.4.4 (= off, "Standard career") */
  hardcore?: boolean
  /** set the first time Hardcore is switched off on a started career: permanent non-hardcore mark */
  hardcoreBroken?: { at: string; reason: 'turned-off' }
  /** crash appeals (one per season) */
  appeals?: { season: number; roundId: string; at: string; kind: SessionKind }[]
  /** AC closed without a result during a hardcore session: waiting for "crash, not a restart" / accept DNF */
  pendingCrash?: { roundId: string; kind: SessionKind; at: string; crashHint: string | null } | null
  /** v1.5.1 sponsor try-out (tryout.ts). Missing = a career from before the try-out (never gated). */
  tryout?: TryoutState
  /** v1.5.1 AI difficulty set by the try-out and adapted from real results (tryout.ts). Missing = tier suggestion. */
  aiProfile?: AiProfile | null
  /** v1.5.1 grid size accepted from the try-out benchmark (or set by hand); absent = 12 cars */
  gridSize?: GridSetting | null
  /** v1.5.2 Clubman Cup (invite-only one-make cup beside the Clubman season): decisions, cup seasons, awards. Missing = never invited. */
  cup?: CupState
  /** Vintage decade cups. Missing = never entered. */
  vintage?: { seasons: { id: string; decade: string; startedAt: string; done: boolean; rounds: { id: string; index: number; status: string; position?: number; at?: string; laps?: number; track: { name: string; folder?: string; layout?: string }; car?: { name: string } }[] }[] }
  /** Endurance Series cups. Missing = never entered. */
  endurance?: { seasons: { id: string; cup: string; carId: string; startedAt: string; done: boolean; champion?: boolean; rounds: { id: string; index: number; status: string; position?: number; at?: string }[] }[] }
  /** Ford Transit Series. Missing = never entered. */
  transit?: { seasons: { id: string; carId: string; startedAt: string; done: boolean; champion?: boolean; rounds: { id: string; index: number; status: string; position?: number; at?: string; laps?: number; track: { name: string; folder?: string; layout?: string } }[] }[] }
  /** 4x4 Off-Road Series. Missing = never entered. */
  offroad4x4?: { seasons: { id: string; carId: string; startedAt: string; done: boolean; champion?: boolean; rounds: { id: string; index: number; status: string; position?: number; at?: string; laps?: number; track: { name: string; folder?: string; layout?: string } }[] }[] }
  /** v1.5.3 Free Roam: map overrides, miles driven and milestones. Missing = nothing driven yet. */
  freeRoam?: import('./freeRoam').FreeRoamState
  /** v1.5.7 AI drivers promoted up the ranks with the player (driverPersona.ts). Missing = none yet. */
  promotedDrivers?: import('./driverPersona').PromotedDriver[]
  /** v1.5.7 inbox state: read / starred / archived emails, replies and offer decisions (inbox.ts). Missing = all unread. */
  inbox?: import('./inbox').InboxState
  /** v1.5.7 driver interviews given (each pays once) */
  interviews?: import('./interviews').InterviewState
  /** Attitude chosen on Driver & kit. Press answers and results can move the live reading. */
  driverAttitude?: import('./driverAttitude').DriverAttitude
  /** v1.5.34 chosen animated garage door style (garageDoors.ts); missing / locked = the starter door */
  garageDoor?: string | null
  /** v1.5.7 paddock feed likes / reposts / bookmarks / follows */
  social?: import('./socialFeed').SocialState
  /** v1.5.11 in-game calendar: date, published emails / news, what has arrived, simulation reports (calendar.ts). Missing = migrated on load. */
  calendar?: import('./calendar').CalendarState
  /** v1.5.36 career storyline: act, beats seen, story flags, meters and dilemmas (storyline.ts). Missing = caught up on load. */
  story?: import('./storyline').StoryState
  /** v1.5.36 end-of-season seat offers and negotiations (teamLife.ts) */
  seatTalks?: import('./teamLife').SeatTalks
  /** v1.5.36 negotiated team contract (salary per round + podium bonus); missing = the team's standard terms */
  contract?: import('./teamLife').Contract
  /** Phase 2 (B3): hardship waivers used (entry + travel waived once per season after the loan / bailout; seasonEconomy.ts) */
  hardship?: HardshipRecord[]
  /** Monthly car auction invites, no-repeat car log, and active bid hold (auction.ts). */
  auction?: import('./auction').AuctionState
  /** Driver realism profile: age/birthYear, ARDS, medical, annual renewal, Super Licence theory & FP1 running. */
  realism?: import('./driverRealism').DriverRealismState
  /** Funding, scholarships, driver manager, manufacturer academy, reserve role, shootouts & team orders. */
  funding?: import('./fundingAndContracts').FundingContractsState
  /** Racing realism: rolling 12-month licence penalty points, race bans, injuries, training & pit strategy. */
  racingRealism?: import('./racingRealism').RacingRealismState
  /** Save-compatible repeat memory for dynamic emails, offers, press questions and Paddock Feed articles (mediaText.ts). */
  mediaMemory?: import('./mediaText').MediaTextMemory
}

// ───────────────────────────── v1.5.1 sponsor try-out (types + gate; the logic lives in tryout.ts)

export interface TryoutLapStat { n: number; time: number; valid: boolean; timing: CareerLap['timing'] }
export interface TryoutResult {
  id: string
  at: string
  laps: TryoutLapStat[]
  best: number
  avg: number
  /** standard deviation of the counted laps (s) */
  spread: number
  invalid: number
  /** weighted pace point (70% best, 30% average) ÷ the fast reference */
  ratio: number
  /** % of the fast reference (107%-rule style) */
  pct: number
  level: number
  aggression: number
  band: 'rookie' | 'developing' | 'strong' | 'elite'
  reasons: string[]
  sponsorId: string | null
  bonus: number
  reassess?: boolean
  fixture?: boolean
}
export interface TryoutState {
  status: 'required' | 'live' | 'done'
  attempts: number
  live: { id: string; startedAt: string; laps: CareerLap[]; reassess?: boolean; fixture?: boolean } | null
  result: TryoutResult | null
  lastFail: { at: string; reason: string } | null
}
/**
 * One class's AI difficulty (Zero to Apex style: a level per category, plus a manual trim and a lock).
 * `level` is the field centre before trim. Older saves have no `classes` map; the try-out profile is the seed.
 */
export interface ClassAi {
  level: number
  /** Manual trim in AC points, -10..+10. Applied on top of `level`, then clamped to 70–100. */
  trim: number
  /** When set, pace adaptation does not move `level`. The trim still applies. */
  locked: boolean
  /** Clean races that have already moved or confirmed this class. The first ones may step a little further. */
  races: number
  /** Raw pace proposals (AC points, before smoothing) from the last few races. */
  proposals: number[]
  /** What the player last saw: the level, and why it did or did not move. */
  note: string
  source: 'tryout' | 'related' | 'average' | 'tier'
  relatedFrom?: string
}
export interface AiProfile {
  level: number
  aggression: number
  /** the try-out level. Until a class has its own pace samples, the field stays within a few points of this. */
  base: number
  source: 'tryout'
  updatedAt: string
  history: { at: string; roundId: string; delta: number; level: number; reason: string; anomalous?: boolean; series?: string; gapPct?: number | null }[]
  /** Per-series difficulty. Missing on saves from before the pace scaler. */
  classes?: Partial<Record<string, ClassAi>>
}
/** A new career (started with the try-out) can't buy a garage or a car until the try-out is done. */
export const tryoutPending = (st: CareerState) => !!st.started && !!st.tryout && st.tryout.status !== 'done' && !st.tryout.result && st.cars.length === 0
export const TRYOUT_LOCK_MESSAGE = 'Complete your sponsor try-out first: 5 laps at Magione in the Alfa Romeo Giulietta QV. It sets your AI difficulty and wins your first sponsor.'
export type Attr = 'pace' | 'consistency' | 'racecraft' | 'wet' | 'fitness'

export const RALLY_PRIZE_FACTOR = 1.3
export const CLEAN_STAGE_BONUS = 80
export const STAGE_TARGET_BONUS = 120

export class CareerError extends Error {}
const fail = (msg: string): never => { throw new CareerError(msg) }

export const DEFAULT_AVATAR: Avatar = { skin: '#e0b394', suit: STARTER_KIT.suit, gloves: STARTER_KIT.gloves, boots: STARTER_KIT.boots, number: 27 }

export function emptyCareer(): CareerState {
  return {
    version: CAREER_VERSION, started: false, startedAt: null, credits: 0, ledger: [], garage: null, cars: [], activeCar: null, liveries: [], helmets: { owned: [...HELMET_DEFAULT_OWNED], equipped: HELMET_DEFAULT_OWNED[0] }, avatar: { ...DEFAULT_AVATAR },
    wardrobe: RACEWEAR.filter((w) => w.price === 0 && !w.unlock).map((w) => w.id), emotes: [], licences: [], staff: [], transport: 'trailer', tyreStock: 0, loan: null, bailouts: [], seasons: [],
    currentSeason: null, sponsors: [], team: null, news: [], trophies: [], training: { claimed: {} }, trackTypes: {}, lengthOverrides: {}, blockedTracks: [], links: {}, modList: [], seriesNames: {}, active: null, unlocked: [], cosmetics: { title: null, badge: null, theme: null, decor: [] }, rivalRoster: [], challenges: [], reputation: 0, driverPhoto: null,
    stats: { races: 0, cleanRaces: 0, podiums: 0, wins: 0, rallyStages: 0, seasons: 0 }, seq: 0, penaltyLog: []
  }
}

/**
 * Migrations. v1 = the shape sketched in the career plan draft (credits, licence {grade, points},
 * reputation, team, offers, sponsors, seasons, rivals, news, trophies). It carries over credits (as a
 * single ledger entry), licence grade, news and trophies; old seasons/rivals have no garage or car and
 * are dropped (listed in a news item).
 */
export function migrateCareer(raw: unknown): CareerState {
  const base = emptyCareer()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Record<string, unknown>
  const v = typeof r.version === 'number' ? r.version : ('credits' in r || 'division' in r ? 1 : 0)
  if (v >= 2) {
    const merged = { ...base, ...(r as Partial<CareerState>), version: CAREER_VERSION } as CareerState
    merged.stats = { ...base.stats, ...(merged.stats ?? {}) }
    merged.training = { claimed: { ...(merged.training?.claimed ?? {}) } }
    merged.avatar = { ...DEFAULT_AVATAR, ...(merged.avatar ?? {}) }
    if (typeof merged.garageDoor !== 'string') merged.garageDoor = null // v1.5.34 garage door choice (garageDoors.ts)
    // v1.5.34: one consistent bay count on load (garageCapacity.ts): unknown tier, missing / stale / out-of-range slots repaired
    merged.garage = normaliseGarage(merged.garage)
    merged.unlocked = Array.isArray(merged.unlocked) ? merged.unlocked.filter((u) => u && typeof u.id === 'string') : []
    merged.cosmetics = { ...base.cosmetics, ...(merged.cosmetics ?? {}), decor: Array.isArray(merged.cosmetics?.decor) ? merged.cosmetics.decor : [] }
    merged.rivalRoster = Array.isArray(merged.rivalRoster) ? merged.rivalRoster : []
    merged.challenges = Array.isArray(merged.challenges) ? merged.challenges : []
    merged.reputation = typeof merged.reputation === 'number' ? merged.reputation : 0
    merged.driverPhoto = typeof merged.driverPhoto === 'string' ? merged.driverPhoto : null
    // v1.4.6: saves from before helmet liveries start with the free Rookie livery owned and equipped; unknown ids are dropped
    const known = new Set(HELMET_LIVERIES.map((h) => h.id as string))
    const owned = [...new Set([...HELMET_DEFAULT_OWNED as string[], ...(Array.isArray(merged.helmets?.owned) ? merged.helmets.owned : []).filter((x) => known.has(x))])]
    const eq = merged.helmets?.equipped
    merged.helmets = { owned, equipped: typeof eq === 'string' && owned.includes(eq) ? eq : HELMET_DEFAULT_OWNED[0] }
    // v1.5 (save v3): every season gets a region (legacy ones from where their rounds were); length overrides start empty
    merged.lengthOverrides = merged.lengthOverrides && typeof merged.lengthOverrides === 'object' ? Object.fromEntries(Object.entries(merged.lengthOverrides).filter(([, m]) => typeof m === 'number' && m > 0)) : {}
    merged.blockedTracks = Array.isArray(merged.blockedTracks) ? [...new Set(merged.blockedTracks.filter((k) => typeof k === 'string' && k))] : []
    merged.seasons = (Array.isArray(merged.seasons) ? merged.seasons : []).map((se) => (se.region && regionById(se.region) ? se : { ...se, region: inferRegion(Array.isArray(se.rounds) ? se.rounds : []) }))
    merged.penaltyLog = Array.isArray(merged.penaltyLog) ? merged.penaltyLog : []
    if (merged.team?.id) merged.team = { ...merged.team, id: restoreTeamId(merged.team.id) }
    if (merged.contract?.teamId) merged.contract = { ...merged.contract, teamId: restoreTeamId(merged.contract.teamId) }
    // Drive-19: an old 4x4 season follows the car into Pickup or Performance SUV.
    merged.seasons = merged.seasons.map((se) => {
      if (se.series !== 'offroad') return se
      const own = merged.cars.find((c) => c.uid === se.carUid)
      const def = own ? allCareerCars(merged.modList).find((c) => c.id === own.carId) : undefined
      return def && (def.series === 'pickup' || def.series === 'suv') ? { ...se, series: def.series } : se
    })
    if (!merged.ladder) {
      const last = [...merged.seasons].reverse().find((se) => se.done) ?? merged.seasons.at(-1)
      const home = (last?.region && last.region !== 'international' ? last.region : 'british') as RegionId
      merged.ladder = { home, region: (last?.region ?? home) as RegionId, classIndex: 0 }
    }
    // Sponsor storage: old saves default to an empty list
    merged.sponsorStorage = Array.isArray(merged.sponsorStorage)
      ? merged.sponsorStorage.filter((x) => x && typeof x.uid === 'string' && typeof x.carId === 'string')
      : []
    // Legacy invite-only Super Car Cup migration: restore any paused ladder/offers, preserve earned trophies in cup.awards, and drop cup.super
    if (merged.cup && typeof merged.cup === 'object' && 'super' in merged.cup) {
      const legacyCup = merged.cup as typeof merged.cup & {
        super?: {
          pause?: { ladder?: CareerState['ladder']; offers?: Record<string, unknown>; hadInbox?: boolean }
          awards?: { id: string; at: string; cupSeasonId: string; title: string }[]
        }
      }
      const sc = legacyCup.super
      if (sc && typeof sc === 'object') {
        if (sc.pause?.ladder) merged.ladder = sc.pause.ladder
        if (sc.pause?.hadInbox && sc.pause.offers && merged.inbox) {
          merged.inbox = { ...merged.inbox, offers: sc.pause.offers as NonNullable<CareerState['inbox']>['offers'] }
        }
        if (Array.isArray(sc.awards) && sc.awards.length) {
          const existing = Array.isArray(legacyCup.awards) ? legacyCup.awards : []
          const seen = new Set(existing.map((a) => a.id))
          const extra = sc.awards.filter((a) => a && typeof a.id === 'string' && !seen.has(a.id))
          legacyCup.awards = [...existing, ...extra]
        }
      }
      const { super: _drop, ...cleanCup } = legacyCup
      merged.cup = cleanCup
    }
    // v1.5.8: owned emotes are known clip names only
    merged.emotes = [...new Set((Array.isArray(merged.emotes) ? merged.emotes : []).filter((x) => typeof x === 'string' && !!emoteById(x)))]
    return migrateSponsors(retireOtherDrivers(retireFlatAttire(retirePhotoHelmets(merged))))
  }
  if (v === 1) {
    let st: CareerState = { ...base }
    const credits = typeof r.credits === 'number' && r.credits > 0 ? Math.round(r.credits) : 0
    st = tx({ ...st, started: true, startedAt: new Date().toISOString() }, STARTING_CREDITS, 'start', 'Starting credits')
    if (credits) st = tx(st, credits, 'migration', 'Credits carried over from the career plan prototype (v1)')
    const grade = Number((r.licence as { grade?: unknown } | undefined)?.grade ?? 0)
    const lic = LICENCES.filter((l) => l.path === 'circuit' && l.grade <= Math.min(4, grade)).map((l) => l.id)
    st.licences = lic
    st.news = Array.isArray(r.news) ? (r.news as NewsItem[]).filter((n) => n && typeof n.text === 'string').slice(0, 50) : []
    st.trophies = Array.isArray(r.trophies) ? (r.trophies as Trophy[]).filter((t) => t && typeof t.title === 'string') : []
    const dropped = Array.isArray(r.seasons) ? r.seasons.length : 0
    st = news(st, 'info', `Career save upgraded from v1 to v${CAREER_VERSION}.${dropped ? ` ${dropped} prototype season(s) had no garage or car and weren't carried over.` : ''}`)
    return migrateSponsors(retireOtherDrivers({ ...st, version: CAREER_VERSION }))
  }
  return base
}

/**
 * v1.4.7: the old photo helmets are gone (helmets are the six 3D liveries). Anyone who bought one gets the full price back in
 * the ledger (one "Photo helmet retired, refund" entry per helmet, ref helmet-refund:<id>), the item leaves the kit bag, and the
 * avatar's helmet field is dropped (the equipped livery, or Rookie, shows instead). Idempotent: nothing left to retire = no change.
 */
export function retirePhotoHelmets(st: CareerState): CareerState {
  let s = st
  const bought = RETIRED_PHOTO_HELMETS.filter((h) => s.wardrobe.includes(h.id) && !s.ledger.some((e) => e.ref === `helmet-refund:${h.id}`))
  for (const h of bought) s = tx(s, h.price, 'refund', `Photo helmet retired, refund: ${h.name}`, `helmet-refund:${h.id}`)
  if (bought.length) s = news(s, 'info', `Photo helmets were retired in favour of the 3D helmet liveries. Refunded ${fmtCr(bought.reduce((a, h) => a + h.price, 0))} for ${bought.map((h) => h.name).join(', ')}.`)
  const wardrobe = s.wardrobe.filter((id) => !RETIRED_PHOTO_HELMET_IDS.includes(id))
  const avatar = { ...s.avatar } as Record<string, unknown>
  delete avatar.helmet
  return { ...s, wardrobe, avatar: avatar as unknown as CareerState['avatar'] }
}

/**
 * v1.5.8: racewear without a 3D model is gone from the shop. Each paid one in the kit bag is refunded in full (ledger entry
 * "Racewear retired, refund", ref attire-refund:<id>), every retired id leaves the kit bag, the free 3D starter kit is added,
 * and any slot that was wearing a retired (or unknown) item goes back to the starter piece. Idempotent.
 */
export function retireFlatAttire(st: CareerState): CareerState {
  let s = st
  const bought = RETIRED_FLAT_ATTIRE.filter((w) => s.wardrobe.includes(w.id) && !s.ledger.some((e) => e.ref === 'attire-refund:' + w.id))
  for (const w of bought) s = tx(s, w.price, 'refund', 'Racewear retired, refund: ' + w.name, 'attire-refund:' + w.id)
  if (bought.length) s = news(s, 'info', 'Racewear without a 3D model was retired from the shop. Refunded ' + fmtCr(bought.reduce((a, w) => a + w.price, 0)) + ' for ' + bought.map((w) => w.name).join(', ') + '.')
  const known = new Set(RACEWEAR.map((w) => w.id))
  const wardrobe = [...new Set([...s.wardrobe.filter((id) => !RETIRED_FLAT_ATTIRE_IDS.includes(id) && (known.has(id) || id.startsWith('h-'))), ...Object.values(STARTER_KIT)])]
  const avatar = { ...s.avatar }
  for (const slot of ['suit', 'gloves', 'boots'] as WearSlot[]) {
    const w = RACEWEAR.find((x) => x.id === avatar[slot])
    if (!w || w.slot !== slot || !wardrobe.includes(w.id)) avatar[slot] = STARTER_KIT[slot]
  }
  return { ...s, wardrobe, avatar }
}

/**
 * v1.5.12: the only driver body is driver_158 (apex-driver). A save that still names the White Suit body or the
 * Blue Renault racer is moved onto it. A purchased driver body is refunded in full and the refund is a ledger line.
 * Credits already in the save are left alone. Idempotent once driverModel is apex-driver.
 */
export function retireOtherDrivers(st: CareerState): CareerState {
  let s = st
  const id = s.driverModel
  if (id && id !== DEFAULT_DRIVER_MODEL_ID) {
    const gone = REMOVED_DRIVERS.find((d) => d.id === id)
    if (gone && gone.price > 0 && !s.ledger.some((e) => e.ref === 'driver-refund:' + gone.id)) {
      s = tx(s, gone.price, 'refund', 'Driver model retired, refund: ' + gone.name, 'driver-refund:' + gone.id)
    }
    const name = gone?.name ?? id
    if (!s.news.some((n) => n.text.includes('Your driver is now the Apex driver'))) {
      s = news(s, 'info', `${name} is no longer in the app. Your driver is now the Apex driver (the finger-rigged body). Your credits are unchanged.`)
    }
  }
  return { ...s, driverModel: DEFAULT_DRIVER_MODEL_ID, driverModelsSeen: [DEFAULT_DRIVER_MODEL_ID] }
}

// ───────────────────────────── ledger

const nextId = (st: CareerState, p: string): [string, number] => [`${p}${(st.seq + 1).toString(36)}`, st.seq + 1]

export function tx(st: CareerState, amount: number, kind: LedgerKind, label: string, ref?: string, at = new Date().toISOString()): CareerState {
  amount = Math.round(amount)
  if (st.credits + amount < 0) fail(`Not enough credits: ${label} costs ${fmtCr(-amount)}, you have ${fmtCr(st.credits)}.`)
  const [id, seq] = nextId(st, 'tx')
  const credits = st.credits + amount
  return { ...st, seq, credits, ledger: [...st.ledger, { id, at, amount, kind, label, balanceAfter: credits, ref }] }
}

export function verifyLedger(st: CareerState): { ok: boolean; problems: string[] } {
  const problems: string[] = []
  let bal = 0
  const ids = new Set<string>()
  for (const e of st.ledger) {
    if (ids.has(e.id)) problems.push(`Duplicate entry ${e.id}`)
    ids.add(e.id)
    if (!Number.isInteger(e.amount)) problems.push(`${e.id}: non-integer amount`)
    bal += e.amount
    if (bal !== e.balanceAfter) problems.push(`${e.id}: balance ${e.balanceAfter} ≠ replayed ${bal}`)
    if (bal < 0) problems.push(`${e.id}: balance went negative`)
  }
  if (bal !== st.credits) problems.push(`Balance ${st.credits} ≠ ledger total ${bal}`)
  if (st.ledger.filter((e) => e.kind === 'start').length > 1) problems.push('More than one starting grant')
  return { ok: problems.length === 0, problems }
}

export function news(st: CareerState, kind: NewsItem['kind'], text: string, sessionId?: string, at = new Date().toISOString()): CareerState {
  const [id, seq] = nextId(st, 'n')
  return { ...st, seq, news: [{ id, at, kind, text, sessionId }, ...st.news].slice(0, 120) }
}

// ───────────────────────────── start, garage, cars

export function startCareer(st: CareerState, at?: string, o: { hardcore?: boolean; tryout?: boolean; startingAge?: number; nationality?: string } = {}): CareerState {
  if (st.started) return st
  // v1.4.4: Hardcore is chosen at the start and defaults ON for new careers
  const hardcore = o.hardcore ?? st.hardcore ?? true
  // v1.5.1: new careers from the Start screen begin with the sponsor try-out (o.tryout)
  const tryout: TryoutState | undefined = o.tryout ? { status: 'required', attempts: 0, live: null, result: null, lastFail: null } : st.tryout
  const s = tx({ ...st, started: true, startedAt: at ?? new Date().toISOString(), hardcore, ...(tryout ? { tryout } : {}) }, STARTING_CREDITS, 'start', 'Starting credits', undefined, at)
  const home = homeRegionFor(o.nationality)
  const realism = initDriverRealism(s, o.startingAge, at)
  return news({ ...s, realism, ladder: { home, region: home, classIndex: 0 } }, 'info', `Career started with ${fmtCr(STARTING_CREDITS)}${hardcore ? ' in Hardcore mode (restarting or quitting a race = DNF)' : ''}. ${o.tryout ? 'First job: the sponsor try-out.' : 'First job: find a garage.'} Home championship: ${regionById(home)?.name ?? 'British'}.`, undefined, at)
}

const facilityOk = (tier: GarageTier, min: GarageTier) => GARAGES.findIndex((g) => g.id === tier) >= GARAGES.findIndex((g) => g.id === min)

export function buyGarage(st: CareerState, tier: GarageTier): CareerState {
  if (!st.started) fail('Start your career first.')
  if (tryoutPending(st)) fail(TRYOUT_LOCK_MESSAGE)
  const g = GARAGES.find((x) => x.id === tier)
  if (!g) fail('That garage is not on the market.')
  // v1.5.34: one capacity source (garageCapacity.ts): the current tier, its trade-in and bought bays come from the normalised save
  const cap = garageCapacity(st)
  const cur = cap ? garageById(cap.tier) : null
  if (cur && GARAGES.indexOf(g!) <= GARAGES.indexOf(cur)) fail(`You already have a ${cur.name}${GARAGES.indexOf(g!) < GARAGES.indexOf(cur) ? ', which is bigger' : ''}.`)
  const offer = garageOffers(st).find((o) => o.def.id === tier)!
  if (st.credits < offer.cost) fail(`The ${g!.name} costs ${fmtCr(offer.cost)}${cur ? ` after the ${fmtCr(offer.tradeIn)} trade-in` : ''}. You need ${fmtCr(offer.cost - st.credits)} more.`)
  let s = tx(st, -offer.cost, 'garage', cur ? `${g!.name} (minus ${fmtCr(offer.tradeIn)} trade-in on the ${cur.name})` : g!.name)
  s = { ...s, garage: { tier, slots: offer.baysAfter, facilities: normaliseGarage(st.garage)?.facilities ?? [] } }
  if (!cur) s = { ...s, licences: [...new Set([...s.licences, 'novice' as LicenceId, 'rally-novice' as LicenceId])], tyreStock: s.tyreStock + 1 }
  return news(s, 'purchase', cur ? `Moved up to a ${g!.name}: ${offer.baysAfter} bays${GARAGE_REPAIR_DISCOUNT[tier] ? `, ${Math.round(GARAGE_REPAIR_DISCOUNT[tier] * 100)}% off repairs` : ''}.` : `Signed the lease on a ${g!.name}. Novice permits issued.`)
}

export function buySlot(st: CareerState): CareerState {
  const cap = garageCapacity(st)
  if (!cap) fail('Buy a garage first.')
  if (!cap!.canAddBay) fail(`The ${cap!.name} is full: it already has all ${cap!.max} bays it can hold. Move up a garage tier for more space.`)
  if (st.credits < cap!.bayPrice) fail(`An extra bay costs ${fmtCr(cap!.bayPrice)}. You need ${fmtCr(cap!.bayPrice - st.credits)} more.`)
  const s = tx(st, -cap!.bayPrice, 'garage', `Extra car bay (${cap!.name})`)
  const g = normaliseGarage(s.garage)!
  return news({ ...s, garage: { ...g, slots: cap!.capacity + 1 } }, 'purchase', `Extra bay marked out: your ${cap!.name} now holds ${cap!.capacity + 1} cars (${cap!.used} parked, ${cap!.capacity + 1 - cap!.used} free).`)
}

export function buyFacility(st: CareerState, id: FacilityId): CareerState {
  const f = FACILITIES.find((x) => x.id === id)!
  if (!st.garage) fail('Buy a garage first.')
  st = { ...st, garage: normaliseGarage(st.garage) }
  if (st.garage!.facilities.includes(id)) fail(`You already have a ${f.name}.`)
  if (!facilityOk(st.garage!.tier, f.minGarage)) fail(`A ${f.name} needs at least a ${garageById(f.minGarage).name}.`)
  const s = tx(st, -f.price, 'facility', f.name)
  return news({ ...s, garage: { ...s.garage!, facilities: [...s.garage!.facilities, id] } }, 'purchase', `New facility: ${f.name}.`)
}

export function buyCar(st: CareerState, car: CareerCar, at?: string, opts?: { fromAuction?: boolean; teamSupplied?: boolean }): CareerState {
  if (tryoutPending(st)) fail(TRYOUT_LOCK_MESSAGE)
  // Realism rule: modern Formula cars (F4/F3/F2/F1) are supplied by teams under contract, not bought in the regular dealership.
  // Private/ex-formula cars acquired via monthly auction are permitted for track days/collection, but NEVER grant a Formula championship seat.
  if (!opts?.fromAuction && !opts?.teamSupplied) {
    if (car.series === 'formula' || car.series === 'f3' || car.series === 'f2' || car.series === 'f1') {
      fail('Formula cars are supplied by your contracted team and cannot be bought in the regular dealership. Win a team contract, or acquire historic/private cars at the monthly auction for track days.')
    }
  }
  // v1.5.34: the same check the Dealership button uses (garageCapacity.ts)
  const bay = carBayCheck(st)
  if (!bay.ok) fail(bay.reason!)
  const td = st.freeRoam?.career?.testDriveDiscounts?.[car.id]
  const discountAmt = td && !td.used && !opts?.fromAuction && !opts?.teamSupplied ? Math.min(td.maxCr, Math.round(car.price * (td.pct / 100))) : 0
  const finalPrice = Math.max(0, car.price - discountAmt)
  let s = tx(st, -finalPrice, 'car', discountAmt > 0 ? `${car.name} (${td!.pct}% test-drive discount)` : car.name, car.id, at)
  if (discountAmt > 0 && s.freeRoam?.career?.testDriveDiscounts?.[car.id]) {
    s = { ...s, freeRoam: { ...s.freeRoam, career: { ...s.freeRoam.career, testDriveDiscounts: { ...s.freeRoam.career.testDriveDiscounts, [car.id]: { ...s.freeRoam.career.testDriveDiscounts[car.id]!, used: true } } } } }
  }
  const [uid, seq] = nextId(s, 'car')
  s = { ...s, seq, cars: [...s.cars, { uid, carId: car.id, stage: 'street', livery: null, skins: [], activeSkin: null, boughtAt: at ?? new Date().toISOString(), spent: finalPrice, events: 0 }], activeCar: s.activeCar ?? uid }
  return news(s, 'purchase', discountAmt > 0 ? `Bought a ${car.name} with ${td!.pct}% Free Roam test-drive discount (-${fmtCr(discountAmt)}).` : `Bought a ${car.name}.`, undefined, at)
}

export function hireDriverManager(st: CareerState, managerId: DriverManagerDef['id'], at?: string): CareerState {
  const mgr = managerById(managerId) ?? fail('Unknown driver manager.')
  const cur = st.funding ?? defaultFundingState()
  if (cur.managerId === managerId) fail(`${mgr.name} already represents you.`)
  const s = tx(st, -mgr.hiringFee, 'staff', `Driver manager: ${mgr.name}`, `manager:${mgr.id}`, at)
  const funding: FundingContractsState = { ...cur, managerId: mgr.id }
  return news({ ...s, funding }, 'info', `Hired ${mgr.name} (${Math.round(mgr.commissionPct * 100)}% commission, +${Math.round(mgr.negotiationBonus * 100)}% contract negotiation).`, undefined, at)
}

export function joinManufacturerAcademy(st: CareerState, academyId: string, at?: string): CareerState {
  const ac = academyById(academyId) ?? fail('Unknown manufacturer academy.')
  const cur = st.funding ?? defaultFundingState()
  const when = at ?? st.calendar?.date ?? new Date().toISOString()
  const funding: FundingContractsState = {
    ...cur,
    academy: { academyId: ac.id, name: ac.name, joinedAt: when, budgetSupportPct: ac.budgetSupportPct, poorSeasonsInRow: 0, status: 'active' }
  }
  return news({ ...st, funding }, 'info', `Accepted into ${ac.name} (${Math.round(ac.budgetSupportPct * 100)}% junior season budget support & seat priority).`, undefined, when)
}

export function claimScholarship(st: CareerState, scholarshipId: string, at?: string): CareerState {
  const cur = st.funding ?? defaultFundingState()
  const found = cur.scholarships.find(x => x.id === scholarshipId && !x.claimed) ?? fail('Scholarship not available.')
  const s = tx(st, found.amount, 'sponsor', `Scholarship: ${found.name}`, `scholarship:${found.id}`, at)
  const funding: FundingContractsState = {
    ...cur,
    scholarships: cur.scholarships.map(x => x.id === scholarshipId ? { ...x, claimed: true } : x)
  }
  return news({ ...s, funding }, 'sponsor', `Claimed ${found.name} (+${fmtCr(found.amount)}).`, undefined, at)
}

export function signReserveDriverRole(st: CareerState, teamId: string, teamName: string, series: SeriesId, retainerPerRound: number, at?: string): CareerState {
  const cur = st.funding ?? defaultFundingState()
  const when = at ?? st.calendar?.date ?? new Date().toISOString()
  const funding: FundingContractsState = {
    ...cur,
    reserveRole: { teamId, teamName, series, retainerPerRound, simSessionsCompleted: 0, fp1SessionsCompleted: 0, standInRaces: 0, signedAt: when }
  }
  return news({ ...st, funding }, 'info', `Signed as Reserve & Simulator Driver for ${teamName} (${series.toUpperCase()}, ${fmtCr(retainerPerRound)}/round retainer).`, undefined, when)
}

export function buyOutContractReleaseClause(st: CareerState, contract: { salary?: number; lengthSeasons?: number; seasonsCompleted?: number; releaseClauseFee?: number }, paidByNewTeam = false, at?: string): { state: CareerState; fee: number } {
  const fee = releaseClauseCost(contract)
  const s = paidByNewTeam || fee <= 0 ? st : tx(st, -fee, 'entry', 'Contract release clause buyout', 'release-clause', at)
  return {
    state: news(s, 'info', paidByNewTeam ? `New team triggered your release clause (${fmtCr(fee)} buyout covered).` : `Triggered release clause (${fmtCr(fee)} paid) to exit contract early.`, undefined, at),
    fee
  }
}

export function settleActiveTeamOrder(st: CareerState, playerPos: number, teammatePos: number, at?: string): CareerState {
  const cur = st.funding ?? defaultFundingState()
  if (!cur.activeOrder || cur.activeOrder.resolved) return st
  const res = resolveTeamOrder(cur.activeOrder, playerPos, teammatePos)
  const funding: FundingContractsState = {
    ...cur,
    teamTrust: Math.max(0, Math.min(100, cur.teamTrust + res.trustDelta)),
    activeOrder: { ...cur.activeOrder, resolved: res }
  }
  return news({ ...st, funding }, 'info', res.summary, undefined, at)
}

// v1.5.5 Dealership selling (request: "Allow me to sell cars in the dealership for - 50% price."): a car sells for 50% of
// its purchase price, plus 50% of what was spent upgrading it. Same rule in the Dealership and the Garage.
export const SELL_RATE = RESALE.car
export interface SaleQuote { purchasePrice: number; upgradesSpent: number; carValue: number; upgradeValue: number; total: number; rate: number }
export function sellValue(own: Pick<OwnedCar, 'spent'>, car: Pick<CareerCar, 'price'>): SaleQuote {
  const upgradesSpent = Math.max(0, (Number(own.spent) || car.price) - car.price)
  const carValue = Math.round(car.price * RESALE.car), upgradeValue = Math.round(upgradesSpent * RESALE.upgrades)
  return { purchasePrice: car.price, upgradesSpent, carValue, upgradeValue, total: carValue + upgradeValue, rate: RESALE.car }
}
/** Why this car can't be sold right now (null = it can). */
export function sellBlocker(st: Pick<CareerState, 'cars' | 'seasons' | 'currentSeason' | 'active' | 'pendingCrash'>, uid: string): string | null {
  if (!st.cars.some((x) => x.uid === uid)) return 'Car not found.'
  const season = st.seasons.find((x) => x.id === st.currentSeason && !x.done)
  if (season?.carUid === uid) return 'That car is entered in the current season. Finish the season before selling it.'
  if (st.active) { const s = st.seasons.find((x) => x.id === st.active!.seasonId); if (s?.carUid === uid) return 'That car is out on track in a live session.' }
  if (st.pendingCrash) return 'Settle the crash prompt first.'
  return null
}
export function sellCar(st: CareerState, uid: string, car: CareerCar, at?: string): CareerState {
  const c = st.cars.find((x) => x.uid === uid) ?? fail('Car not found.')
  const why = sellBlocker(st, uid)
  if (why) fail(why)
  const q = sellValue(c, car)
  let s = tx(st, q.total, 'sale', `Sold ${car.name} (50% of ${fmtCr(q.purchasePrice)}${q.upgradeValue ? ` + 50% of ${fmtCr(q.upgradesSpent)} upgrades` : ''})`, car.id, at)
  const rest = s.cars.filter((x) => x.uid !== uid)
  s = { ...s, cars: rest, activeCar: s.activeCar === uid ? (rest[0]?.uid ?? null) : s.activeCar }
  return news(s, 'purchase', `Sold the ${car.name} for ${fmtCr(q.total)}.${rest.length ? '' : ' Your garage is empty: buy a car in the Dealership before your next event.'}`, undefined, at)
}

export const nextStage = (s: Stage): Stage | null => STAGES[STAGES.indexOf(s) + 1] ?? null
export const upgradeCost = (car: CareerCar, to: Stage) => Math.round(car.price * STAGE_COST[to])

export function upgradeCar(st: CareerState, uid: string, car: CareerCar): CareerState {
  const locked = parcFermeBlock(st, 'upgrade')
  if (locked) fail(locked)
  const c = st.cars.find((x) => x.uid === uid) ?? fail('Car not found.')
  const to = nextStage(c.stage) ?? fail('Already at full race spec.')
  const cost = upgradeCost(car, to)
  const s = tx(st, -cost, 'upgrade', `${car.name}: ${to === 'race' ? 'Race' : to.replace('stage', 'Stage ')} upgrade`, car.id)
  return news({ ...s, cars: s.cars.map((x) => (x.uid === uid ? { ...x, stage: to, spent: x.spent + cost } : x)) }, 'purchase', `${car.name} upgraded to ${STAGE_LABEL[to]}: more power for your car, and the AI field runs the same spec. AI strength is unchanged.`)
}

export function liveryPrice(st: CareerState, id: string) {
  const d = LIVERIES.find((l) => l.id === id) ?? fail('Unknown livery.')
  return Math.round(d.price * (st.garage?.facilities.includes('paintbooth') ? 0.7 : 1))
}
export function buyLivery(st: CareerState, id: string): CareerState {
  if (st.liveries.includes(id)) fail('You already own this design.')
  const d = LIVERIES.find((l) => l.id === id) ?? fail('Unknown livery.')
  if (d.unlock) fail('This design is earned in the career, not sold. Check the trophy cabinet for how to unlock it.')
  const s = tx(st, -liveryPrice(st, id), 'livery', `Livery design: ${d.name}`)
  return { ...s, liveries: [...s.liveries, id] }
}
export function applyLivery(st: CareerState, uid: string, id: string | null): CareerState {
  if (id && !st.liveries.includes(id)) fail('Buy the design first.')
  return { ...st, cars: st.cars.map((c) => (c.uid === uid ? { ...c, livery: id } : c)) }
}
export function unlockSkin(st: CareerState, uid: string, skin: string): CareerState {
  const c = st.cars.find((x) => x.uid === uid) ?? fail('Car not found.')
  if (c.skins.includes(skin)) fail('Skin already unlocked.')
  const s = tx(st, -SKIN_UNLOCK_PRICE, 'livery', `Unlocked in-game skin "${skin}"`)
  return { ...s, cars: s.cars.map((x) => (x.uid === uid ? { ...x, skins: [...x.skins, skin], activeSkin: skin } : x)) }
}
/** v1.5.5: pin the car's AC skin (its factory paint, free) so every launch writes the same SKIN= (playerSkin.ts). */
export function pinSkin(st: CareerState, uid: string, skin: string | null): CareerState {
  if (!skin) return st
  const c = st.cars.find((x) => x.uid === uid)
  if (!c || (c.activeSkin === skin && c.skins.includes(skin))) return st
  return { ...st, cars: st.cars.map((x) => (x.uid === uid ? { ...x, skins: x.skins.includes(skin) ? x.skins : [...x.skins, skin], activeSkin: skin } : x)) }
}
export function setSkin(st: CareerState, uid: string, skin: string | null): CareerState {
  const c = st.cars.find((x) => x.uid === uid) ?? fail('Car not found.')
  if (skin && !c.skins.includes(skin)) fail('Unlock the skin first.')
  return { ...st, cars: st.cars.map((x) => (x.uid === uid ? { ...x, activeSkin: skin } : x)) }
}

export function buyWear(st: CareerState, id: string, opts: { driverUnlocked?: (driverId: string) => boolean } = {}): CareerState {
  const w = RACEWEAR.find((x) => x.id === id) ?? fail('Unknown item.')
  if (st.wardrobe.includes(id)) fail('Already in your kit bag.')
  // v1.5: a driver model's own kit is sold once that driver is unlocked (Legends challenge for the Renault racer)
  if (w.driver && !opts.driverUnlocked?.(w.driver)) fail(`${w.name} is part of the Blue Renault kit: complete the Oulton Park Island Legends challenge first (Driver & kit links to it).`)
  if (w.unlock) fail('This item is earned in the career, not sold. Check the trophy cabinet for how to unlock it.')
  if (!wearLicenceOk(st, w)) fail(`${w.name} needs the ${WEAR_LICENCE_NAME[w.licence!]} first. Licences tab shows what's left to pass.`)
  const s = tx(st, -w.price, 'racewear', w.name)
  return equip({ ...s, wardrobe: [...s.wardrobe, id] }, w.slot, id)
}
/** v1.5.8 Emotes: bought once with Apex Credits through the ledger, playable straight away in the 3D viewer. */
export function buyEmote(st: CareerState, clip: string): CareerState {
  const e = emoteById(clip) ?? fail('Unknown emote.')
  const owned = st.emotes ?? []
  if (owned.includes(clip)) fail('You already own the ' + e.name + ' emote.')
  const s = tx(st, -e.price, 'emote', 'Emote: ' + e.name, 'emote:' + clip)
  return { ...s, emotes: [...owned, clip] }
}
export const emoteOwned = (st: CareerState, clip: string) => (st.emotes ?? []).includes(clip)
export const EMOTE_COUNT = EMOTES.length
/** Highest licence grade held (0 = none). */
export const licenceGradeHeld = (st: CareerState) => Math.max(0, ...st.licences.map((id) => licenceById(id)?.grade ?? 0))
/** Race-attire items can need a licence grade before they're sold. */
export const wearLicenceOk = (st: CareerState, w: WearItem) => !w.licence || licenceGradeHeld(st) >= w.licence
export function equip(st: CareerState, slot: WearSlot, id: string): CareerState {
  if (!st.wardrobe.includes(id)) fail('Buy it first.')
  return { ...st, avatar: { ...st.avatar, [slot]: id } }
}

// ───────────────────────────── licences

export interface LicenceContext { programmeTests: number; challenges: number; passedTiers: string[] }
export function licenceProgress(st: CareerState, l: LicenceDef, ctx: LicenceContext) {
  const rows: { label: string; have: number; need: number; ok: boolean }[] = []
  const add = (label: string, have: number, need?: number) => { if (need) rows.push({ label, have, need, ok: have >= need }) }
  add('Programme tests passed', ctx.programmeTests, l.req.programmeTests)
  add('Challenges passed', ctx.challenges, l.req.challenges)
  add('Clean race finishes', st.stats.cleanRaces, l.req.cleanRaces)
  add('Rally stages completed', st.stats.rallyStages, l.req.rallyStages)
  if (l.req.challengeTier) rows.push({ label: `A ${l.req.challengeTier} tier challenge passed`, have: ctx.passedTiers.includes(l.req.challengeTier) ? 1 : 0, need: 1, ok: ctx.passedTiers.includes(l.req.challengeTier) })
  const prev = LICENCES.find((x) => x.path === l.path && x.grade === l.grade - 1)
  if (prev) rows.unshift({ label: `Hold the ${prev.name}`, have: st.licences.includes(prev.id) ? 1 : 0, need: 1, ok: st.licences.includes(prev.id) })
  return { rows, ok: rows.every((r) => r.ok) }
}
export function buyLicence(st: CareerState, id: LicenceId, ctx: LicenceContext): CareerState {
  const l = licenceById(id)
  if (st.licences.includes(id)) fail('Already held.')
  const p = licenceProgress(st, l, ctx)
  if (!p.ok) fail(`Requirements not met: ${p.rows.filter((r) => !r.ok).map((r) => `${r.label} ${r.have}/${r.need}`).join('; ')}`)
  if (st.realism) {
    const ageCheck = checkLicenceAge(st, id)
    if (!ageCheck.ok) fail(ageCheck.reason ?? `Minimum age ${ageCheck.minAge} required for ${l.name}.`)
  }
  const year = currentCareerYear(st)
  const nextRealism: DriverRealismState = st.realism
    ? {
        ...st.realism,
        ards: st.realism.ards.passed ? st.realism.ards : { passed: true, passedAt: st.calendar?.date ?? new Date().toISOString(), method: 'ards-session' },
        medical: { cleared: true, validYear: year, lastCheckAt: st.calendar?.date ?? new Date().toISOString() },
        licenceRenewedYear: year
      }
    : initDriverRealism(st)
  const s = tx(st, -l.price, 'licence', l.name)
  return news({ ...s, licences: [...s.licences, id], realism: nextRealism }, 'licence', `Licence upgraded: ${l.name} (medical & ARDS endorsed for ${year}).`)
}

export function completeArdsAssessment(st: CareerState, bestLapMs?: number, at?: string): CareerState {
  const cur = st.realism ?? initDriverRealism(st)
  const when = at ?? st.calendar?.date ?? new Date().toISOString()
  const realism: DriverRealismState = { ...cur, ards: { passed: true, passedAt: when, method: 'ards-session', bestLapMs } }
  return news({ ...st, realism }, 'licence', 'ARDS Circuit Racing Assessment passed — cleared for Motorsport UK / FIA competition licence.', undefined, when)
}

export function renewAnnualLicences(st: CareerState, at?: string): CareerState {
  const due = annualLicenceRenewalDue(st)
  if (!due.due) return st
  const when = at ?? st.calendar?.date ?? new Date().toISOString()
  const cur = st.realism ?? initDriverRealism(st)
  const charge = st.credits >= due.totalFee ? due.totalFee : Math.max(0, st.credits)
  let s = charge > 0 ? tx(st, -charge, 'licence', `${due.year} Annual ASN Licence & Medical Renewal`, `licence-renewal:${due.year}`, when) : st
  const realism: DriverRealismState = {
    ...cur,
    medical: { cleared: true, validYear: due.year, lastCheckAt: when },
    licenceRenewedYear: due.year
  }
  return news({ ...s, realism }, 'licence', `${due.year} competition licence & medical renewed (valid 01 Jan – 31 Dec ${due.year}).`, undefined, when)
}

export function submitSuperLicenceTheory(st: CareerState, answers: number[], at?: string): { state: CareerState; passed: boolean; score: number; total: number } {
  const res = gradeSuperLicenceTheory(answers)
  const cur = st.realism ?? initDriverRealism(st)
  const when = at ?? st.calendar?.date ?? new Date().toISOString()
  const realism: DriverRealismState = {
    ...cur,
    superLicenceTheory: { passed: res.passed || !!cur.superLicenceTheory?.passed, score: res.score, passedAt: res.passed ? when : cur.superLicenceTheory?.passedAt }
  }
  const state = res.passed
    ? news({ ...st, realism }, 'licence', `FIA Super Licence ISC Theory Test passed (${res.score}/${res.total}).`, undefined, when)
    : { ...st, realism }
  return { state, ...res }
}

export function logFp1Running(st: CareerState, distanceKm: number, trackName?: string, at?: string): { state: CareerState; pointsAdded: number } {
  const cur = st.realism ?? initDriverRealism(st)
  const { realism, pointsAdded } = addFp1Distance(cur, distanceKm)
  const when = at ?? st.calendar?.date ?? new Date().toISOString()
  const state = pointsAdded > 0
    ? news({ ...st, realism }, 'licence', `F1 FP1 Free Practice Super Licence: +${pointsAdded} SL pt (${realism.fp1KmLogged} km logged${trackName ? ` at ${trackName}` : ''}).`, undefined, when)
    : { ...st, realism }
  return { state, pointsAdded }
}
export const licenceTier = (st: CareerState, path: 'circuit' | 'rally') => Math.max(0, ...LICENCES.filter((l) => l.path === path && st.licences.includes(l.id)).map((l) => l.eventTier))
export const licenceGrade = (st: CareerState) => Math.max(0, ...LICENCES.filter((l) => st.licences.includes(l.id)).map((l) => l.grade))

// ───────────────────────────── staff, transport, tyres, sponsors, teams, loans

export function hireStaff(st: CareerState, id: StaffId): CareerState {
  const d = STAFF.find((x) => x.id === id)!
  if (st.staff.includes(id)) fail(`${d.name} already works for you.`)
  if (!st.garage) fail('Buy a garage first.')
  const s = tx(st, -d.hire, 'staff', `Hired ${d.name} (${d.role})`)
  return news({ ...s, staff: [...s.staff, id] }, 'contract', `${d.name} joins as ${d.role.toLowerCase()}.`)
}
export const fireStaff = (st: CareerState, id: StaffId): CareerState => ({ ...st, staff: st.staff.filter((x) => x !== id) })
export function buyTransport(st: CareerState, id: TransportId): CareerState {
  const t = TRANSPORT.find((x) => x.id === id)!
  if (TRANSPORT.findIndex((x) => x.id === st.transport) >= TRANSPORT.indexOf(t)) fail('You already have this or better.')
  const s = tx(st, -t.price, 'transport', t.name)
  return news({ ...s, transport: id }, 'purchase', `New wheels for the paddock: ${t.name}.`)
}
export const tyreCapacity = (st: CareerState) => TRANSPORT.find((t) => t.id === st.transport)!.tyreStock + (st.garage?.facilities.includes('tyrebay') ? 12 : 0)
export function tyreSetPrice(st: CareerState, series: SeriesId, bulk: boolean) { return Math.round(CONSUMABLES[series].tyreSet * (bulk && st.garage?.facilities.includes('tyrebay') ? 0.85 : 1)) }
export function buyTyres(st: CareerState, series: SeriesId, n: number): CareerState {
  if (st.tyreStock + n > tyreCapacity(st)) fail(`Only room for ${tyreCapacity(st)} sets.`)
  const s = tx(st, -tyreSetPrice(st, series, n >= 3) * n, 'tyres', `${n} tyre set${n > 1 ? 's' : ''} for stock`)
  return { ...s, tyreStock: s.tyreStock + n }
}
export function signSponsor(st: CareerState, id: string): CareerState {
  const sp = SPONSORS.find((x) => x.id === id)!
  if (st.sponsors.some((x) => x.id === id)) fail('Already sponsored.')
  const slots = sponsorSlotCount(st)
  if (st.sponsors.length >= slots) fail(`${slots} sponsor slot${slots === 1 ? '' : 's'} at this level — drop one first.`)
  if (licenceGrade(st) < sp.minLicenceGrade) fail(`${sp.name} wants a grade ${sp.minLicenceGrade} licence.`)
  if (!hasStoryFlag(st, sp.requiresFlag)) fail(`${sp.name} is a storyline deal: it opens after the right story choice (Career → Storyline).`)
  const clash = sponsorClash(st, sp)
  if (clash) fail(clash)
  // Cooldown: cannot sign straight back with the same company
  const last = (st as any).lastDroppedSponsor
  if (last && last.id === id) {
    const days = (Date.now() - new Date(last.at).getTime()) / 86400000
    if (days < 14) fail(`You left ${sp.name} recently. Wait a bit or look for other offers.`)
  }
  return news({ ...st, sponsors: [...st.sponsors, sponsorDeal(sp)] }, 'sponsor', `${sp.name} come on board as a sponsor.`)
}
export function dropSponsor(st: CareerState, id: string): CareerState {
  const dropped = { ...st, sponsors: st.sponsors.filter((x) => x.id !== id), lastDroppedSponsor: { id, at: new Date().toISOString() } }
  return dropped
}
export function teamOffers(st: CareerState): typeof TEAMS {
  const done = st.seasons.flatMap((s) => s.rounds.filter((r) => r.result && !r.result.fixture))
  if (done.length < 4) return []
  const avg = done.slice(-8).reduce((a, r) => a + r.result!.position, 0) / Math.min(8, done.length)
  return TEAMS.filter((t) => licenceGrade(st) >= t.minGrade && avg <= (t.minGrade >= 3 ? 4 : 7) && st.team?.id !== t.id)
}
export function signTeam(st: CareerState, id: string): CareerState {
  const t = TEAMS.find((x) => x.id === id)!
  if (!teamOffers(st).some((x) => x.id === id)) fail('No offer from this team yet.')
  return news({ ...st, team: { id, since: new Date().toISOString() } }, 'contract', `Contract signed with ${t.name}: ${fmtCr(t.salary)} a round${t.coversEntry ? ', entry fees covered' : ''}.`)
}
export function takeLoan(st: CareerState): CareerState {
  const season = currentSeasonNo(st)
  if (st.loan && st.loan.balance > 0) fail('Repay your current loan first.')
  if (st.ledger.filter((e) => e.kind === 'loan' && (e.ref ?? '') === `s${season}`).length >= ROOKIE_LOAN.maxPerSeason) fail('One rookie loan per season.')
  const s = tx(st, ROOKIE_LOAN.amount, 'loan', `Rookie loan (repaid from ${Math.round(ROOKIE_LOAN.repayRate * 100)}% of prize money)`, `s${season}`)
  return news({ ...s, loan: { balance: ROOKIE_LOAN.amount, season } }, 'info', `Took a ${fmtCr(ROOKIE_LOAN.amount)} rookie loan.`)
}
export function canBailout(st: CareerState) { const season = currentSeasonNo(st); return st.started && st.credits < SPONSOR_BAILOUT.threshold && !st.bailouts.some((b) => b.season === season) }
export function bailout(st: CareerState): CareerState {
  if (!canBailout(st)) fail(`A bailout is only offered once a season when you're under ${fmtCr(SPONSOR_BAILOUT.threshold)}.`)
  const season = currentSeasonNo(st)
  const s = tx(st, SPONSOR_BAILOUT.amount, 'bailout', 'Sponsor bailout — "keep the show on the road"')
  return news({ ...s, bailouts: [...s.bailouts, { season, at: new Date().toISOString() }] }, 'sponsor', 'A sponsor stepped in with an emergency grant.')
}
export const currentSeasonNo = (st: CareerState) => st.seasons.length ? st.seasons[st.seasons.length - 1].number : 0

// ───────────────────────────── seasons & calendar

export const EVENTS_PER_WEEK: Record<LearningLevel, number> = { casual: 1, semipro: 2, pro: 3 }

/** Seeded RNG (mulberry32) so a season's rivals and pace spread are reproducible. */
export function rng(seed: string) {
  let h = 1779033703 ^ seed.length
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19) }
  let a = h >>> 0
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
const RIVAL_COLOURS = ['#ff6f8a', '#22d3ee', '#ffb020', '#35f29a', '#a78bfa', '#f472b6', '#60a5fa', '#facc15', '#fb7185', '#34d399', '#c084fc']

export function maxEventTier(st: CareerState, carUid: string, series: SeriesId): number {
  const c = st.cars.find((x) => x.uid === carUid)
  if (!c) return 0
  return Math.min(STAGE_EVENT_TIER[c.stage], licenceTier(st, SERIES.find((s) => s.id === series)!.licencePath))
}

/** Regions with at least one completed season (legacy seasons without a region count by where they raced). */
export function regionsDone(st: CareerState): Set<RegionId> {
  return new Set(st.seasons.filter((s) => s.done).map((s) => s.region ?? inferRegion(s.rounds)))
}

/**
 * Replace the venue of an unfinished round. Clears practice/qualifying times (they were set on the old track)
 * and records the swap. Works mid-season, including a round already entered.
 */
export function swapRoundTrack(st: CareerState, roundId: string, next: PoolTrack, reason = 'Track replaced'): CareerState {
  const f = findRound(st, roundId)
  if (!f) throw new CareerError('Round not found.')
  const found = f
  if (found.round.status === 'done') fail('That round is already finished.')
  if (found.round.track.key === next.key) fail('That is the same track.')
  // v1.5.44: a race round only moves to a complete circuit; rally rounds (timed stages) may use any stage road
  if (SERIES_GROUP[found.season.series] !== 'rally') { const cc = isCompleteCircuit(next); if (!cc.complete) fail(cc.reason) }
  const prev = found.round.track.name
  const updated: Round = {
    ...found.round,
    track: next,
    swappedFrom: { name: prev, reason, at: new Date().toISOString() },
    practice: undefined, qualifying: undefined, race: undefined, stages: undefined, reference: undefined, standings: undefined, rewards: undefined, sessionDamage: undefined
  }
  const seasons = st.seasons.map((s) => s.id !== found.season.id ? s : { ...s, rounds: s.rounds.map((r) => r.id === roundId ? updated : r) })
  return { ...st, seasons, active: st.active?.roundId === roundId ? null : st.active }
}

/** Slot `next` into every unfinished round (career and Clubman Cup) that still uses `oldKey`, and keep the old track off future calendars. */
export function replaceTrackInCalendar(st: CareerState, oldKey: string, next: PoolTrack): CareerState {
  if (!oldKey || oldKey === next.key) fail('Pick a different track.')
  // v1.5.44: if any unfinished race round (career non-rally or Clubman Cup) uses the old track, the new one must be a complete circuit
  const racesIt = st.seasons.some((s) => SERIES_GROUP[s.series] !== 'rally' && s.rounds.some((r) => r.status !== 'done' && r.track?.key === oldKey))
    || (st.cup?.seasons ?? []).some((c) => c.rounds.some((r) => r.status !== 'done' && r.track?.key === oldKey))
  if (racesIt) { const cc = isCompleteCircuit(next); if (!cc.complete) fail(cc.reason) }
  const changed = new Set<string>()
  const at = new Date().toISOString()
  const mapRound = (r: Round): Round => {
    if (r.status === 'done' || r.track?.key !== oldKey) return r
    changed.add(r.id)
    return {
      ...r, track: next,
      swappedFrom: { name: r.track.name, reason: 'Replaced from Settings', at },
      practice: undefined, qualifying: undefined, race: undefined, stages: undefined,
      reference: undefined, standings: undefined, rewards: undefined, sessionDamage: undefined
    }
  }
  const seasons = st.seasons.map((s) => ({ ...s, rounds: s.rounds.map(mapRound) }))
  const cup = st.cup
    ? { ...st.cup, seasons: st.cup.seasons.map((c) => ({ ...c, rounds: c.rounds.map((r) => mapRound(r) as typeof r) })) }
    : st.cup
  const blocked = [...new Set([...(st.blockedTracks ?? []).filter((k) => k !== next.key), oldKey])]
  return { ...st, seasons, cup, blockedTracks: blocked, active: st.active && changed.has(st.active.roundId) ? null : st.active }
}

export function unblockTrack(st: CareerState, key: string): CareerState {
  return { ...st, blockedTracks: (st.blockedTracks ?? []).filter((k) => k !== key) }
}

export function blockTrack(st: CareerState, key: string): CareerState {
  if ((st.blockedTracks ?? []).includes(key)) return st
  return { ...st, blockedTracks: [...(st.blockedTracks ?? []), key] }
}

export function newSeason(st: CareerState, o: { series: SeriesId; car: CareerCar; carUid: string; tier: 1 | 2 | 3 | 4; tracks: PoolTrack[]; fallback: boolean; level: LearningLevel; startDate: string; seed?: string; region?: RegionId }): CareerState {
  if (st.seasons.some((s) => !s.done)) fail('Finish the current season first.')
  if (!carEligibleFor(o.series, o.car)) { const club = makerClubById(o.series); fail(club ? `${club.name} is for ${club.brand} owners: enter in a ${club.brand} you own.` : `The ${o.car.name} isn't eligible for this series.`) }
  if ((st.sponsorStorage ?? []).some((c) => c.uid === o.carUid)) fail('That car is in Sponsor storage. Move it into your garage first before racing it.')
  const ownedEntry = st.cars.find((c) => c.uid === o.carUid)
  if (!ownedEntry) fail('You don’t own that car.')
  {
    const mismatch = seasonClassMismatch(ownedEntry, o.car, o.series, undefined, st)
    if (mismatch) fail(mismatch)
  }
  if (ownedEntry && ownedEntry.carId !== o.car.id) fail('That isn’t the car in your garage.')
  // v1.5.9 manufacturer clubs: the entered car's own class still needs its licence (a GT3 in the Porsche Club needs what GT3 needs)
  if (isMakerClub(o.series) || o.series === 'vwclub') {
    const invite = st.inbox?.offers?.[`invite:${o.series}`]
    if (invite?.status !== 'accepted') fail('That series is invitation only. The invite arrives in your inbox once you have earned it, and you have to accept it.')
    const home = SERIES.find((x) => x.id === o.car.series); if (home?.minLicence && !st.licences.includes(home.minLicence)) fail(`Racing the ${o.car.name} needs the ${licenceById(home.minLicence).name} first.`)
  }
  const ser = SERIES.find((x) => x.id === o.series)
  if (ser?.minLicence && !st.licences.includes(ser.minLicence)) fail(`${ser.name} needs the ${licenceById(ser.minLicence).name} first.`)
  // v1.5.45: Two-branch career progression gate (Hot Hatch → Supercar/Hypercar/GT; Karting → F3 → F2 → F1; Rally → Touring → Endurance)
  const gate = seriesGate(st, o.series)
  if (!gate.open) fail(gate.reason ?? `${ser?.name ?? o.series} is locked until you win National, European and International championships and accept the team offer.`)
  // v1.5.47: Higher-class cars unlocked early (e.g. manufacturer club prize cars) may only be used in Free Roam until their class is unlocked
  const carGate = seriesGate(st, o.car.series)
  if (!carGate.open) {
    const carSeriesName = SERIES.find((x) => x.id === o.car.series)?.short ?? o.car.series
    fail(`The ${o.car.name} is a ${carSeriesName} car and can only be used in Free Roam until ${carSeriesName} is unlocked through the career progression path.`)
  }
  const max = maxEventTier(st, o.carUid, o.series)
  if (o.tier > max) fail(`Tier ${o.tier} needs ${STAGE_EVENT_TIER.race >= o.tier ? 'a higher upgrade stage and/or licence' : ''} — your car + licence allow tier ${max}.`)
  if (!o.tracks.length) fail('No tracks of the right type are available for this series in your sims.')
  const blocked = new Set(st.blockedTracks ?? [])
  o = { ...o, tracks: o.tracks.filter((t) => !blocked.has(t.key)) }
  if (!o.tracks.length) fail('Every track for this series has been removed in Settings. Put one back, or replace it with another.')
  // v1.4.4: the calendar is built from the pool installed right now, filtered by class suitability (circuit-only classes)
  const restriction = restrictionFor(o.series, o.car)
  const circuitOk = o.tracks.filter((t) => trackSuitable(t, restriction).ok)
  if (!circuitOk.length) fail(`${CIRCUIT_ONLY_LABEL}: none of your installed tracks for this series is a recognised race circuit.`)
  // v1.5: class / length / AI-line rules, then the region
  const group = SERIES_GROUP[o.series]
  // v1.5.3: Clubman road rounds are sprints, run on the full layout only (no cut-down "Short" / "Section" layouts)
  const classOk0 = circuitOk.filter((t) => suitableForSeries(t, o.series).ok)
  const classOk = group === 'clubman' ? fullLengthOnly(classOk0) : classOk0
  if (!classOk.length) fail(`${CLASS_GROUP_LABEL[group]} rules: ${CLASS_GROUP_RULE[group]} None of your installed tracks for this series fits.`)
  const seriesLadder = st.ladder ? { home: st.ladder.home, region: ladderRegionForSeries(st, o.series), reached: reachedRegionsForSeries(st, o.series) } : undefined
  if (o.region && seriesLadder && o.region !== seriesLadder.region && o.region !== seriesLadder.home && !seriesLadder.reached.includes(o.region)) fail(`${regionById(o.region)?.name ?? 'That region'} is locked. You race the ${regionById(seriesLadder.region)?.short ?? 'current'} championship in ${ser?.short ?? o.series}.`)
  if (o.region) {
    const status = regionStatus(regionsDone(st), o.tracks, seriesLadder).find((x) => x.region.id === o.region)
    if (!status) fail('Unknown region.')
    if (!status!.unlocked) fail(`${status!.region.name} is locked. ${status!.reason}`)
  }
  const suitable = classOk.filter((t) => inRegion(t, o.region) || (o.region === 'british' && isParisRaceRoute(t)))
  if (!suitable.length) fail(`No installed track for this series is in the ${regionById(o.region)?.short ?? ''} region yet. Pick another region or install track packs.`)
  o = { ...o, tracks: suitable }
  const series = SERIES.find((s) => s.id === o.series)!
  // v1.5: length by tier and discipline (seasonLength.ts); seasons already created keep their own rounds
  const n = roundsFor(o.series, o.tier, o.level)
  const number = currentSeasonNo(st) + 1
  const seed = o.seed ?? `${o.series}-${number}-${o.startDate}`
  const r = rng(seed)
  // v1.5: stock and modded tracks (roads and circuits) are dealt round-robin so neither crowds the other out. The calendar
  // has its own random stream; one draw per track is still taken here so rival grids for a given seed are unchanged.
  for (let i = 0; i < o.tracks.length; i++) r()
  const unique = mixCalendar(o.tracks, Math.ceil(n / 2), rng(`${seed}|calendar`), { byArea: o.region === 'international' })
  // First half: each track once in daylight. Second half: the same tracks at night, shuffled so a track is never back-to-back.
  const half = Math.ceil(n / 2)
  const dayTracks = Array.from({ length: half }, (_, i) => unique[i % unique.length])
  const nightOrder = [...dayTracks]
  const nr = rng(`${seed}|night-order`)
  for (let i = nightOrder.length - 1; i > 0; i--) { const j = Math.floor(nr() * (i + 1)); [nightOrder[i], nightOrder[j]] = [nightOrder[j], nightOrder[i]] }
  // if the shuffle left the last day track next to the first night track, rotate the night half
  if (nightOrder[0]?.key === dayTracks[dayTracks.length - 1]?.key && nightOrder.length > 1) nightOrder.push(nightOrder.shift()!)
  const tracks = [...dayTracks, ...nightOrder].slice(0, n)
  // Every round is its own weekend: practice Friday, qualifying Saturday, race Sunday. The stored date is the Sunday.
  const firstSunday = raceSunday(dayOf(o.startDate))
  const rounds: Round[] = Array.from({ length: n }, (_, i) => ({
    id: `s${number}r${i + 1}`, index: i + 1, track: tracks[i], fallback: o.fallback || !series.trackTypes.includes(tracks[i].type),
    date: addDays(firstSunday, i * 7) + 'T12:00:00.000Z', status: 'upcoming'
  }))
  // v1.5.1 field size from the accepted grid (try-out benchmark): drivers include Liam
  const field = gridFor(st, o.series, o.tier)
  // New seasons rotate through the suitable layouts of each venue. Rounds already stored on a save are left as they are.
  rounds.splice(0, rounds.length, ...rotateLayouts(rounds, o.tracks, o.series, number, field.drivers).map((r) => ({ ...r, fallback: o.fallback || !series.trackTypes.includes(r.track.type) })))
  const nRivals = Math.max(1, field.drivers - 1)
  // Real-world series use verified 2025 official driver & team rosters; fictional/clubman series keep rivalNamePool.
  const realRoster = realGridForSeries(o.series)
  const namePool = rivalNamePool(o.region)
  let names: string[]
  if (realRoster && realRoster.entries.length > 0) {
    names = realRoster.entries.map((x) => x.driver).slice(0, nRivals)
    if (names.length < nRivals) {
      const xr = rng(`${seed}|grid`)
      const extras = [...namePool.main, ...namePool.extra].filter((x) => !names.includes(x)).map((x) => ({ x, k: xr() })).sort((a, b) => a.k - b.k).map((x) => x.x)
      names = [...names, ...extras].slice(0, nRivals)
    }
  } else {
    // v1.5.42: European / International seasons draw a fresh field from their own pool (rivalNamePool); British and the rest keep the home pool
    names = [...namePool.main].map((x) => ({ x, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.x).slice(0, Math.min(11, nRivals))
    if (nRivals > 11) {
      const left = [...namePool.main].filter((x) => !names.includes(x)), xr = rng(`${seed}|grid`)
      names = [...names, ...[...left, ...namePool.extra].map((x) => ({ x, k: xr() })).sort((a, b) => a.k - b.k).map((x) => x.x).slice(0, nRivals - 11)]
    }
  }
  // v1.5.7: AI drivers promoted with the player join fictional/clubman grids as front-runners; real series preserve authentic rosters
  const fol = realRoster ? [] : followersFor(st, o.tier).map((d) => d.name)
  if (fol.length) names = [...fol.slice(0, names.length), ...names.filter((x) => !fol.includes(x))].slice(0, names.length)
  const shift = o.level === 'casual' ? 0.01 : o.level === 'pro' ? -0.008 : 0
  const spreadN = Math.max(10, names.length - 1)
  let rivals: Rival[] = names.map((name, i) => ({ id: `rv${i}`, name, pace: +(0.975 + (i / spreadN) * 0.075 + (r() - 0.5) * 0.006 + shift).toFixed(4), cons: +(0.002 + r() * 0.006).toFixed(4), colour: realRoster?.entries.find((e) => e.driver === name)?.teamColour ?? RIVAL_COLOURS[i % RIVAL_COLOURS.length], points: 0 }))
  // team leagues: pair drivers with their real 2026 teams when available, keeping exact teamCount (2 per team, 1 teammate in tm0) and stable tm0..tmN ids
  let teams: Team[] | undefined
  if (field.teams) {
    const targetTeams = Math.ceil((rivals.length + 1) / 2)
    if (realRoster && realRoster.entries.length > 0) {
      const playerTeamDef = st.team ? TEAMS.find((t) => t.id === st.team!.id) : undefined
      const groups = new Map<string, { name: string; colour: string; drivers: (typeof realRoster.entries)[number][] }>()
      for (const e of realRoster.entries) {
        const g = groups.get(e.team) ?? { name: e.team, colour: e.teamColour, drivers: [] }
        g.drivers.push(e)
        groups.set(e.team, g)
      }
      const allGroups = [...groups.values()]
      // Prefer real teams that field 2+ drivers so every AI team has authentic teammates
      const pairGroups = allGroups.filter((g) => g.drivers.length >= 2)
      const singleGroups = allGroups.filter((g) => g.drivers.length === 1)
      const tm0Name = playerTeamDef?.name ?? allGroups[0].name
      const tm0Col = playerTeamDef?.colour ?? allGroups[0].colour
      teams = [{ id: 'tm0', name: tm0Name, colour: tm0Col }]
      const assigned: { driver: string; teamId: string; colour: string }[] = []
      const usedDrivers = new Set<string>()

      // 1. Pick 1 teammate for tm0 (preferring a driver from tm0Name if present, else a driver from a single-driver entry or the first pair)
      const tm0Group = groups.get(tm0Name)
      const mateEntry = tm0Group?.drivers[0] ?? singleGroups[0]?.drivers[0] ?? pairGroups[0]?.drivers[0] ?? realRoster.entries[0]
      if (mateEntry) {
        assigned.push({ driver: mateEntry.driver, teamId: 'tm0', colour: tm0Col })
        usedDrivers.add(mateEntry.driver)
      }

      // 2. Build exactly targetTeams - 1 AI teams, each with 2 drivers from their real team when available
      const usedTeamNames = new Set<string>([tm0Name])
      const orderedGroups = [...pairGroups, ...singleGroups].filter((g) => !usedTeamNames.has(g.name))
      for (const g of orderedGroups) {
        if (teams.length >= targetTeams) break
        const avail = g.drivers.filter((d) => !usedDrivers.has(d.driver))
        if (avail.length < 2) continue
        const tid = `tm${teams.length}`
        teams.push({ id: tid, name: g.name, colour: g.colour })
        usedTeamNames.add(g.name)
        for (const d of avail.slice(0, 2)) {
          assigned.push({ driver: d.driver, teamId: tid, colour: g.colour })
          usedDrivers.add(d.driver)
        }
      }
      // 3. Fill any remaining AI team slots (if a real grid has fewer than targetTeams - 1 two-driver teams) with unused real drivers, then fallback pool
      const remainingEntries = realRoster.entries.filter((e) => !usedDrivers.has(e.driver))
      const fallbackPool = [...namePool.main, ...namePool.extra].filter((n) => !usedDrivers.has(n))
      let tni = 0
      while (teams.length < targetTeams) {
        const first = remainingEntries.shift()
        const second = remainingEntries.shift()
        let tName = first && !usedTeamNames.has(first.team) ? first.team : TEAM_NAMES[tni++ % TEAM_NAMES.length]
        while (usedTeamNames.has(tName)) tName = `${TEAM_NAMES[tni++ % TEAM_NAMES.length]} ${teams.length}`
        const tCol = first?.teamColour ?? RIVAL_COLOURS[teams.length % RIVAL_COLOURS.length]
        const tid = `tm${teams.length}`
        teams.push({ id: tid, name: tName, colour: tCol })
        usedTeamNames.add(tName)
        const d1 = first?.driver ?? fallbackPool.shift() ?? `Driver ${assigned.length + 1}`
        const d2 = second?.driver ?? fallbackPool.shift() ?? `Driver ${assigned.length + 2}`
        assigned.push({ driver: d1, teamId: tid, colour: tCol })
        assigned.push({ driver: d2, teamId: tid, colour: tCol })
        usedDrivers.add(d1); usedDrivers.add(d2)
      }

      const trimmed = assigned.slice(0, nRivals)
      names = trimmed.map((a) => a.driver)
      rivals = trimmed.map((a, i) => ({
        id: `rv${i}`,
        name: a.driver,
        pace: +(0.975 + (i / spreadN) * 0.075 + (r() - 0.5) * 0.006 + shift).toFixed(4),
        cons: +(0.002 + r() * 0.006).toFixed(4),
        colour: a.colour,
        points: 0,
        teamId: a.teamId,
      }))
    } else {
      const tr = rng(`${seed}|teams`)
      const tn = [...TEAM_NAMES].map((x) => ({ x, k: tr() })).sort((a, b) => a.k - b.k).map((x) => x.x)
      teams = Array.from({ length: targetTeams }, (_, i) => ({ id: `tm${i}`, name: tn[i % tn.length] + (i >= tn.length ? ` ${Math.floor(i / tn.length) + 1}` : ''), colour: RIVAL_COLOURS[i % RIVAL_COLOURS.length] }))
      const mate = Math.floor(rivals.length / 2)
      const others = rivals.map((_, i) => i).filter((i) => i !== mate)
      rivals = rivals.map((rv, i) => ({ ...rv, teamId: i === mate ? 'tm0' : `tm${Math.floor(others.indexOf(i) / 2) + 1}` }))
    }
  }
  const season: Season = { id: `season${number}`, number, series: o.series, carUid: o.carUid, tier: o.tier, startDate: o.startDate, rounds, rivals, done: false, points: 0, region: o.region ?? inferRegion(rounds), ...(teams ? { teams, playerTeam: 'tm0' } : {}) }
  // v1.4.2: every season rival gets (or keeps) a persistent profile with an AI rating for AC grids
  st = ensureRoster(st, o.series, names, o.startDate)
  if (fol.length) st = carryFollowers(st, o.series, names)
  return news({ ...st, seasons: [...st.seasons, season], currentSeason: season.id }, 'season', `Season ${number} of the ${st.seriesNames[o.series] ?? series.name} is on: ${n} rounds, ${EVENT_TIERS[o.tier - 1].name} tier.`)
}

export interface CostLine { kind: LedgerKind; label: string; amount: number; note?: string }
export function eventCosts(st: CareerState, season: Season, round: Round, car: CareerCar): CostLine[] {
  const ev = EVENT_TIERS[season.tier - 1]
  const team = st.team ? TEAMS.find((t) => t.id === st.team!.id) : undefined
  const lines: CostLine[] = []
  lines.push({ kind: 'entry', label: `Entry fee (${ev.name})`, amount: team?.coversEntry ? 0 : Math.round(ev.entry * entryLengthScale(season.rounds.length)), note: team?.coversEntry ? `Covered by ${team.name}` : entryLengthScale(season.rounds.length) < 1 ? `Season-ticket discount (${season.rounds.length} rounds)` : undefined })
  const band = travelBand(round.track.country)
  const tf = TRANSPORT.find((t) => t.id === st.transport)!.travelFactor
  lines.push({ kind: 'travel', label: `Travel & logistics (${band.band}, ~${TRAVEL[band.band].km} km)`, amount: Math.round(TRAVEL[band.band].cost * tf * SERIES_TRAVEL[season.series]), note: band.nominal ? 'Fictional/unknown venue — nominal domestic cost.' : undefined })
  const cons = CONSUMABLES[season.series]
  lines.push({ kind: 'tyres', label: st.tyreStock > 0 ? 'Tyres (1 set from stock)' : 'Tyres (1 set, bought at the track)', amount: st.tyreStock > 0 ? 0 : cons.tyreSet })
  lines.push({ kind: 'fuel', label: 'Fuel', amount: Math.round(cons.fuel * (1 + (season.tier - 1) * 0.25)) })
  const red = (st.garage?.facilities.includes('partsstore') ? 0.8 : 1) * (st.staff.includes('mechanic') ? 0.85 : 1)
  // Phase 2 (B3): mechanical wear: upkeep rises after the car's 12th event (capped), see seasonEconomy.ts
  const wf = wearFactor(st.cars.find((c) => c.uid === season.carUid)?.events ?? 0)
  lines.push({ kind: 'maintenance', label: 'Maintenance & wear', amount: Math.round(car.price * MAINTENANCE_RATE * red * wf), note: wf > 1 ? `Mechanical wear +${Math.round((wf - 1) * 100)}%` : undefined })
  const wages = st.staff.filter((id) => !(id === 'codriver' && !isRallySeries(season.series))).reduce((a, id) => a + STAFF.find((x) => x.id === id)!.wage, 0)
  if (wages) lines.push({ kind: 'wages', label: 'Staff wages', amount: wages })
  return lines
}
export const costTotal = (lines: CostLine[]) => lines.reduce((a, l) => a + l.amount, 0)

export function enterRound(st: CareerState, roundId: string, car: CareerCar, level: LearningLevel, now = new Date()): CareerState {
  const season = st.seasons.find((s) => !s.done && s.rounds.some((r) => r.id === roundId)) ?? fail('Round not found in the current season.')
  const round = season.rounds.find((r) => r.id === roundId)!
  if (round.status !== 'upcoming') fail('Already entered.')
  // v1.5.47: an early-obtained higher-class car is Free Roam only, also for seasons already in progress
  const frOnly = freeRoamOnlyReason(st, car)
  if (frOnly) fail(frOnly)
  const prev = season.rounds.find((r) => r.index === round.index - 1)
  if (prev && prev.status !== 'done') fail(`Finish round ${prev.index} first.`)
  let lines = eventCosts(st, season, round, car)
  // Phase 2 (B3): hardship waiver: entry + travel waived once per season after the loan / bailout (no unfair bankruptcy)
  let waiver: HardshipRecord | null = null
  if (hardshipEligible({ credits: st.credits, total: costTotal(lines), seasonNo: season.number, loanSeason: st.loan?.season ?? null, bailoutSeasons: st.bailouts.map((b) => b.season), used: st.hardship ?? [] })) {
    const waived = lines.filter((l) => l.kind === 'entry' || l.kind === 'travel').reduce((a, l) => a + l.amount, 0)
    const relieved = lines.map((l) => (l.kind === 'entry' || l.kind === 'travel' ? { ...l, amount: 0, note: 'Hardship waiver from the organisers' } : l))
    if (st.credits >= costTotal(relieved) && waived > 0) { lines = relieved; waiver = { season: season.number, roundId, at: now.toISOString(), waived } }
  }
  if (st.credits < costTotal(lines)) fail(`This weekend costs ${fmtCr(costTotal(lines))} and you have ${fmtCr(st.credits)}. Take a rookie loan, a sponsor bailout, or sell something.`)
  let s: CareerState = waiver ? { ...st, hardship: [...(st.hardship ?? []), waiver] } : st
  const at = now.toISOString()
  if (waiver) s = news(s, 'info', `Hardship waiver: the organisers covered ${fmtCr(waiver.waived)} of entry and travel for R${round.index} ${round.track.name}. One per season.`, undefined, at)
  for (const l of lines) if (l.amount) s = tx(s, -l.amount, l.kind, `R${round.index} ${round.track.name}: ${l.label}`, round.id, at)
  if (st.tyreStock > 0) s = { ...s, tyreStock: s.tyreStock - 1 }
  for (const sp of s.sponsors) {
    const d = SPONSORS.find((x) => x.id === sp.id)!
    const pay = sp.retainer ?? d.retainer
    s = tx(s, pay, 'sponsor', `${d.name} retainer (R${round.index})`, round.id, at)
    // v1.5.36 storyline: high sponsor morale (≥ 75) adds 10% to every retainer
    const extra = moraleRetainerBonus(s, pay)
    if (extra) s = tx(s, extra, 'sponsor', `${d.name} morale bonus (R${round.index})`, round.id, at)
  }
  if (s.team) { const t = TEAMS.find((x) => x.id === s.team!.id)!; s = tx(s, contractSalary(s), 'salary', `${t.name} salary (R${round.index})`, round.id, at) }
  const c = s.cars.find((x) => x.uid === season.carUid)!
  return mapRound({ ...s, cars: s.cars.map((x) => (x.uid === c.uid ? { ...x, events: x.events + 1 } : x)) }, roundId, (r) => ({ ...r, status: 'entered', enteredAt: at, stage: c.stage }))
}

export function mapRound(st: CareerState, roundId: string, f: (r: Round, s: Season) => Round): CareerState {
  return { ...st, seasons: st.seasons.map((s) => (s.rounds.some((r) => r.id === roundId) ? { ...s, rounds: s.rounds.map((r) => (r.id === roundId ? f(r, s) : r)) } : s)) }
}
export const findRound = (st: CareerState, roundId: string) => { for (const s of st.seasons) { const r = s.rounds.find((x) => x.id === roundId); if (r) return { season: s, round: r } } return null }

// ───────────────────────────── scoring

export function summarise(kind: SessionKind, laps: CareerLap[]): SessionResult {
  const counted = laps.filter((l) => l.timing !== 'unreliable')
  const valid = counted.filter((l) => l.valid && l.timing === 'official')
  const times = valid.map((l) => l.time)
  let run = 0, best = 0
  for (const l of counted) { if (l.valid && l.timing === 'official') { run++; best = Math.max(best, run) } else run = 0 }
  const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : null
  const spread = times.length >= 2 ? Math.max(...times) - Math.min(...times) : null
  const invalid = counted.filter((l) => !l.valid).length
  const total = counted.length ? counted.reduce((a, l) => a + l.time, 0) + invalid * 5 : null
  return { kind, laps, best: times.length ? Math.min(...times) : null, avg, spread, invalid, cleanRun: best, total, at: new Date().toISOString(), fixture: laps.some((l) => l.fixture) }
}

/** Rival times for a round (deterministic). quali = best lap; race = total for `laps` laps (or stage total for rally). */
export function rivalTimes(season: Season, round: Round, ref: number, laps: number) {
  const stageF = STAGE_RIVAL_PACE[round.stage ?? 'street']
  return season.rivals.map((rv) => {
    const r = rng(`${season.id}-${round.id}-${rv.id}`)
    const mean = ref * rv.pace * stageF * (1 + (r() - 0.5) * 0.008)
    const quali = mean * (1 - 0.004 + (r() - 0.5) * 0.004)
    let race = 0
    for (let i = 0; i < laps; i++) race += mean * (1 + Math.abs(r() - 0.5) * 2 * rv.cons + (i === 0 ? 0.03 : 0))
    return { id: rv.id, name: rv.name, colour: rv.colour, quali, race }
  })
}

export interface Outcome { position: number; cleanLaps: number; spreadOk: boolean; incidents: number; cleanRun: number; spread: number | null; stageTargetsMet?: number; stagesTotal?: number; fixture?: boolean; sessionId?: string; /** v1.4.2: position read from AC's race_out.json instead of vs pace targets */ basis?: 'pace-target' | 'ac-result' }

/** Rare sponsor gift: about 1 in 16 real race podiums, a sponsor hands over a part, an engine, or a car. */
export const SPONSOR_GIFT_CHANCE = 1 / 16

/** After a real classified podium, a sponsor may gift a part, an engine or a car. Nothing is charged. */
export function sponsorGift(st: CareerState, season: Season, car: CareerCar, roundId: string, at: string): CareerState {
  if (!st.sponsors.length) return st
  const roll = rng(`sponsor-gift-${roundId}`)()
  if (roll >= SPONSOR_GIFT_CHANCE) return st
  const sp = st.sponsors[Math.floor(rng(`sponsor-gift-who-${roundId}`)() * st.sponsors.length)]
  const name = SPONSORS.find((x) => x.id === sp.id)?.name ?? 'A sponsor'
  const own = st.cars.find((c) => c.uid === season.carUid) ?? st.cars.find((c) => c.carId === car.id)
  const kind = rng(`sponsor-gift-kind-${roundId}`)()
  if (kind < 0.5 && own) {
    const open = ENGINE_PARTS.filter((p) => partLevel(own, p.id) < PART_MAX_LEVEL && partLevelAllowed(own.stage, partLevel(own, p.id) + 1))
    if (open.length) {
      const p = open[Math.floor(rng(`sponsor-gift-part-${roundId}`)() * open.length)]
      const next = partLevel(own, p.id) + 1
      const s = {
        ...st,
        cars: st.cars.map((c) => (c.uid === own.uid ? { ...c, parts: { ...(c.parts ?? {}), [p.id]: next }, calibration: { ...(c.calibration ?? {}), [p.id]: 0 } } : c)),
      }
      return news(s, 'sponsor', `${name} gifted a ${p.short} upgrade (level ${next}) for the ${car.name}.`, undefined, at)
    }
  }
  if (kind < 0.8 && own) {
    const current = own.engineType ?? 'stock'
    const pool = ENGINE_TYPES.filter((e) => e.id !== 'stock' && e.id !== current)
    if (pool.length) {
      const e = pool[Math.floor(rng(`sponsor-gift-engine-${roundId}`)() * pool.length)]
      const s = { ...st, cars: st.cars.map((c) => (c.uid === own.uid ? { ...c, engineType: e.id } : c)) }
      return news(s, 'sponsor', `${name} gifted a ${e.name} for the ${car.name}. ${e.style}.`, undefined, at)
    }
  }
  const owned = new Set(st.cars.map((c) => c.carId))
  const bay = carBayCheck(st)
  const pool = allCareerCars().filter((c) => c.series === season.series && !owned.has(c.id) && seriesGate(st, c.series).open)
  if (bay.ok && pool.length) {
    const gift = pool[Math.floor(rng(`sponsor-gift-car-${roundId}`)() * pool.length)]
    const [uid, seq] = nextId(st, 'car')
    const s = { ...st, seq, cars: [...st.cars, { uid, carId: gift.id, stage: 'street' as const, livery: null, skins: [], activeSkin: null, boughtAt: at, spent: 0, events: 0 }], activeCar: st.activeCar ?? uid }
    return news(s, 'sponsor', `${name} gifted a ${gift.name}. It is in the garage.`, undefined, at)
  }
  return st
}

/** Settle a race: points, prize, bonuses, repairs, loan repayment, sponsor objectives, standings, news. */
export function settleRound(st: CareerState, roundId: string, o: Outcome, car: CareerCar, rivalOrder: { id: string; position: number }[] = [], at = new Date().toISOString()): CareerState {
  const found = findRound(st, roundId) ?? fail('Round not found.')
  const { season, round } = found
  if (round.status === 'done') fail('Round already settled.')
  if (round.status !== 'entered') fail('Enter the round first.')
  const ev = EVENT_TIERS[season.tier - 1]
  const pos = Math.max(1, Math.min(Math.max(12, season.rivals.length + 1), Math.round(o.position)))
  const points = POINTS[pos - 1] ?? 0
  const rally = isRallySeries(season.series)
  // v1.5.1 bigger grids: beyond P12 the prize tapers from the P12 prize (5% a place, at least half)
  const basePrize = ev.prize[pos - 1] ?? Math.round(ev.prize[ev.prize.length - 1] * Math.max(0.5, 1 - 0.05 * (pos - ev.prize.length)))
  // v1.5.36 (A1): GT4 / GT3 / Endurance / Formula prizes scale with the tier profile (tierProfiles.ts); 1 elsewhere
  let prize = basePrize * (rally ? RALLY_PRIZE_FACTOR : 1) * tierPrizeScale(season.series) * prizeLengthScale(season.rounds.length) * (1 + (st.staff.includes('engineer') ? 0.05 : 0) + (rally && st.staff.includes('codriver') ? 0.03 : 0))
  const bonuses: { label: string; amount: number }[] = []
  // v1.4.4: restarts with Hardcore off are allowed but cost 10% of the prize each (max 30%)
  const restarts = round.restarts ?? 0
  const cut = restarts ? Math.min(0.3, 0.1 * restarts) : 0
  const prizeFull = prize
  if (cut) prize = prize * (1 - cut)
  const per = rally ? CLEAN_STAGE_BONUS : CLEAN_LAP_BONUS
  if (o.cleanLaps) bonuses.push({ label: `${o.cleanLaps} clean ${rally ? 'stage' : 'lap'}${o.cleanLaps > 1 ? 's' : ''} × ${per}`, amount: o.cleanLaps * per })
  if (rally && o.stageTargetsMet) bonuses.push({ label: `${o.stageTargetsMet} stage target${o.stageTargetsMet > 1 ? 's' : ''} beaten`, amount: o.stageTargetsMet * STAGE_TARGET_BONUS })
  if (o.spreadOk) bonuses.push({ label: 'Consistency bonus', amount: CONSISTENCY_BONUS })
  let s = st
  if (o.fixture) {
    // fixture outcomes are shown but never paid
    return mapRound(s, roundId, (r) => ({ ...r, result: { position: pos, points, prize: Math.round(prize), bonuses, costs: 0, basis: o.basis ?? 'pace-target', fixture: true } }))
  }
  s = tx(s, prize, 'prize', `R${round.index} ${round.track.name}: P${pos} ${o.basis === 'ac-result' ? 'in AC' : 'vs pace targets'}`, roundId, at)
  for (const b of bonuses) s = tx(s, b.amount, 'bonus', `R${round.index}: ${b.label}`, roundId, at)
  if (o.incidents > 0) {
    const red = (s.garage?.facilities.includes('partsstore') ? 0.8 : 1) * (s.staff.includes('mechanic') ? 0.85 : 1)
    // v1.5.6: never more than the repair cap (below the lowest race win)
    const cost = Math.min(REPAIR_COST_CAP, Math.round(car.price * REPAIR_PER_INCIDENT * o.incidents * red))
    s = tx(s, -Math.min(cost, s.credits), 'repair', `R${round.index}: repairs after ${o.incidents} incident${o.incidents > 1 ? 's' : ''}`, roundId, at)
  }
  if (s.loan && s.loan.balance > 0) {
    const pay = Math.min(s.loan.balance, Math.round(prize * ROOKIE_LOAN.repayRate), s.credits)
    if (pay > 0) { s = tx(s, -pay, 'repayment', `Loan repayment (R${round.index})`, roundId, at); s = { ...s, loan: { ...s.loan!, balance: s.loan!.balance - pay } } }
    if (s.loan!.balance <= 0) s = news({ ...s, loan: null }, 'info', 'Rookie loan fully repaid.', undefined, at)
  }
  // sponsor objectives (per race)
  for (const sp of [...s.sponsors]) {
    const d = SPONSORS.find((x) => x.id === sp.id)
    if (!d) continue
    let deal = sp
    for (const ob of d.objectives) {
      const target = ob.kind === 'top-n' ? Math.max(1, ob.n + (deal.objectiveEase ?? 0)) : ob.n
      const met = ob.kind === 'clean-run' ? o.cleanRun >= ob.n : ob.kind === 'top-n' ? pos <= target : ob.kind === 'spread' ? (o.spread ?? 99) <= ob.n : ob.kind === 'stage-target' ? !!o.stagesTotal && o.stageTargetsMet === o.stagesTotal : ob.kind === 'clean-race' ? o.incidents === 0 : false
      if (met) s = tx(s, ob.pay, 'sponsor', `${d.name}: ${ob.label}`, roundId, at)
      deal = { ...deal, met: met && !deal.met.includes(ob.id) ? [...deal.met, ob.id] : deal.met, hits: (deal.hits ?? 0) + (met ? 1 : 0), misses: (deal.misses ?? 0) + (met ? 0 : 1) }
    }
    if (deal.roundsLeft != null) deal = { ...deal, roundsLeft: Math.max(0, deal.roundsLeft - 1) }
    s = { ...s, sponsors: s.sponsors.map((x) => x.id === sp.id ? deal : x) }
    if (deal.roundsLeft === 0) {
      s = { ...s, sponsors: s.sponsors.filter((x) => x.id !== sp.id) }
      s = news(s, 'sponsor', `${d.name}: the 5-race deal has run its course.`, roundId, at)
    }
    if (pos === 1 && (deal.winBonus ?? d.winBonus)) s = tx(s, deal.winBonus ?? d.winBonus ?? 0, 'sponsor', `${d.name}: win bonus`, roundId, at)
    else if (pos <= 3 && (deal.podiumBonus ?? d.podiumBonus)) s = tx(s, deal.podiumBonus ?? d.podiumBonus ?? 0, 'sponsor', `${d.name}: podium bonus`, roundId, at)
  }
  if (o.basis === 'ac-result' && pos <= 3) s = sponsorGift(s, season, car, roundId, at)
  // v1.5.36 (A3): negotiated podium bonus from the team contract
  const podiumBonus = podiumBonusFor(s, pos)
  if (podiumBonus) s = tx(s, podiumBonus, 'salary', `${TEAMS.find((t) => t.id === s.team?.id)?.name ?? 'Team'} podium bonus (R${round.index})`, roundId, at)
  // v1.5.36 (A1): podiums in the later tiers build reputation
  const rep = tierReputation(season.series, pos)
  if (rep) s = { ...s, reputation: (s.reputation ?? 0) + rep }
  const clean = o.incidents === 0
  s = { ...s, stats: { ...s.stats, races: s.stats.races + 1, cleanRaces: s.stats.cleanRaces + (clean ? 1 : 0), podiums: s.stats.podiums + (pos <= 3 ? 1 : 0), wins: s.stats.wins + (pos === 1 ? 1 : 0), rallyStages: s.stats.rallyStages + (rally ? o.stagesTotal ?? 0 : 0) } }
  if (pos === 1) s = { ...s, carWins: { ...(s.carWins ?? {}), [car.id]: ((s.carWins ?? {})[car.id] ?? 0) + 1 } }
  const result: RoundResult = { position: pos, points, prize: Math.round(prize), bonuses, costs: 0, basis: o.basis ?? 'pace-target', stageTargetsMet: o.stageTargetsMet, clean, ...(restarts ? { restarted: restarts } : {}) }
  if (cut) s = news(s, 'info', `R${round.index}: restarted ×${restarts} — prize cut ${Math.round(cut * 100)}% (${fmtCr(Math.round(prizeFull - prize))}).`, undefined, at)
  const rivalPts = new Map(rivalOrder.map((x) => [x.id, POINTS[x.position - 1] ?? 0]))
  s = { ...s, seasons: s.seasons.map((ss) => (ss.id !== season.id ? ss : { ...ss, points: ss.points + points, rivals: ss.rivals.map((rv) => ({ ...rv, points: rv.points + (rivalPts.get(rv.id) ?? 0) })), rounds: ss.rounds.map((r) => (r.id === roundId ? { ...r, status: 'done' as const, result } : r)) })) }
  if (pos <= 3) {
    const [id, seq] = nextId(s, 'tr')
    s = { ...s, seq, trophies: [...s.trophies, { id, at, hardcore: s.hardcore === true && !s.hardcoreBroken, title: `${pos === 1 ? 'Win' : pos === 2 ? '2nd place' : '3rd place'} — ${round.track.name}`, detail: `Season ${season.number}, round ${round.index} ${o.basis === 'ac-result' ? '(Assetto Corsa result)' : '(vs pace targets)'}`, tier: pos === 1 ? 'gold' : pos === 2 ? 'silver' : 'bronze', seasonId: season.id }] }
  }
  // v1.5.43 mid-season R&D: the AI field's upgrade packages fall due as rounds are settled (upgradeSystem.ts)
  return deliverRdPackages(news(s, 'result', `${pos <= 3 ? 'Podium! ' : ''}P${pos} ${o.basis === 'ac-result' ? 'in Assetto Corsa' : 'vs the pace targets'} at ${round.track.name}${clean ? ', clean race' : ` with ${o.incidents} incident${o.incidents > 1 ? 's' : ''}`}. +${fmtCr(Math.round(prize))}.`, o.sessionId, at), season.id, at)
}

export function standings(season: Season): { id: string; name: string; points: number; colour: string; team?: string; penalty?: number }[] {
  const team = (id?: string) => season.teams?.find((t) => t.id === id)?.name
  const pen = (id: string) => season.penaltyMoves?.[id] ?? 0
  return [{ id: 'me', name: 'You', points: season.points, colour: '#ffffff', penalty: pen('me'), ...(season.playerTeam ? { team: team(season.playerTeam) } : {}) }, ...season.rivals.map((r) => ({ id: r.id, name: r.name, points: r.points, colour: r.colour, penalty: pen(r.id), ...(r.teamId ? { team: team(r.teamId) } : {}) }))].sort((a, b) => b.points - a.points)
}

/** Move league points after the race. Contact awards and deductions cancel; cut deductions do not. */
export function applyStewards(st: CareerState, roundId: string, offences: import('./stewards').StewardOffence[], idFor: (car: number) => string | null, at = new Date().toISOString(), record?: { playerName?: string; playerNumber?: number | null; parties?: { car: number; name: string; number: number | null }[]; session?: string }): CareerState {
  const found = findRound(st, roundId)
  if (!found || !offences.length) return st
  const { season } = found
  const before = standings(season)
  const placeBefore = before.findIndex((r) => r.id === 'me') + 1
  const pointsBefore = season.points
  const moves = (awaitImportMoves(offences, idFor))
  const delta = new Map(moves.map((m) => [m.id, m.delta]))
  const seasons = st.seasons.map((ss) => {
    if (ss.id !== season.id) return ss
    const penaltyMoves = { ...(ss.penaltyMoves ?? {}) }
    for (const m of moves) penaltyMoves[m.id] = (penaltyMoves[m.id] ?? 0) + m.delta
    return {
      ...ss,
      points: ss.points + (delta.get('me') ?? 0),
      penaltyMoves,
      rivals: ss.rivals.map((rv) => ({ ...rv, points: rv.points + (delta.get(rv.id) ?? 0) })),
      rounds: ss.rounds.map((r) => (r.id === roundId ? { ...r, stewards: offences } : r))
    }
  })
  const afterSeason = seasons.find((ss) => ss.id === season.id) ?? season
  const after = standings(afterSeason)
  const log = [...(st.penaltyLog ?? []), { roundId, at, offences, moves, playerName: record?.playerName, playerNumber: record?.playerNumber ?? st.avatar?.number ?? null, parties: record?.parties, session: record?.session ?? 'race', placeBefore, placeAfter: after.findIndex((r) => r.id === 'me') + 1, pointsBefore, pointsAfter: afterSeason.points }]
  return news({ ...st, seasons, penaltyLog: log }, 'result', `Stewards: ${offences.length} offence${offences.length === 1 ? '' : 's'} after the race. League points moved.`, undefined, at)
}

function awaitImportMoves(offences: import('./stewards').StewardOffence[], idFor: (car: number) => string | null) {
  // Local copy of the points move so engine.ts does not create an import cycle with stewards.ts.
  const delta = new Map<string, number>()
  const add = (id: string, n: number) => delta.set(id, (delta.get(id) ?? 0) + n)
  for (const o of offences) {
    const off = idFor(o.offender)
    if (!off) continue
    add(off, -o.points)
    if (o.victim != null) {
      const vic = idFor(o.victim)
      if (vic) add(vic, o.points)
    }
  }
  return [...delta.entries()].map(([id, d]) => ({ id, delta: d })).filter((m) => m.delta !== 0)
}
/** v1.5.1 team league table (2 drivers per team); empty for Clubman (independents). */
export function teamStandings(season: Season): { id: string; name: string; points: number; colour: string; drivers: string[]; mine: boolean }[] {
  if (!season.teams) return []
  return season.teams.map((t) => {
    const ds = season.rivals.filter((r) => r.teamId === t.id)
    const mine = t.id === season.playerTeam
    return { id: t.id, name: t.name, colour: t.colour, mine, drivers: [...(mine ? ['You'] : []), ...ds.map((d) => d.name)], points: ds.reduce((a, d) => a + d.points, 0) + (mine ? season.points : 0) }
  }).sort((a, b) => b.points - a.points)
}

/** Top 3 promotes a league (National → European → International). Clearing all levels (or 40 FIA Super Licence pts in F2) earns a step-up Team Offer. Bottom three in European relegate to National; last place in International relegates to European. National has no relegation. Top 3 is never relegated. */
function applyLadder(st: CareerState, season: Season, pos: number, field: number, at: string, completed = true): CareerState {
  const ladder = st.ladder ?? { home: (season.region ?? 'british') as RegionId, region: (season.region ?? 'british') as RegionId, classIndex: 0 }
  const bySeries: Partial<Record<SeriesId, RegionId>> = { ...(ladder.bySeries ?? {}) }
  const region = (season.region ?? ladderRegionForSeries(st, season.series)) as RegionId
  const base = `Season ${season.number} over: P${pos} in the championship with ${season.points} points.`
  const withRegion = (nextReg: RegionId): CareerState => ({ ...st, ladder: { ...ladder, region: nextReg, bySeries: { ...bySeries, [season.series]: nextReg } } })
  if (!completed) {
    return news(withRegion(region), 'season', `Season ${season.number} closed early: championship win, rewards and progression forfeited (complete all scheduled rounds to win a championship).`, undefined, at)
  }
  const earnedOffersFor = (s: CareerState) =>
    BRANCH_OFFERS.filter((o) => o.sourceSeries === season.series && hasEarnedBranchOffer(s, o) && branchOfferStatus(s, o.id) === 'pending')

  const applyDirectHothatchProgression = (s: CareerState): { state: CareerState; progressed: boolean } => {
    if (season.series !== 'hothatch') return { state: s, progressed: false }
    if (!hasAllThreeLevelWins(seriesWinsByLevel(s, 'hothatch'))) return { state: s, progressed: false }
    const nextBySeries: Partial<Record<SeriesId, RegionId>> = { ...(s.ladder?.bySeries ?? {}) }
    if (!nextBySeries.supercar) nextBySeries.supercar = ladder.home
    const licences = [...s.licences]
    for (const lic of ['club', 'national'] as const) if (!licences.includes(lic)) licences.push(lic)
    return {
      state: { ...s, licences, ladder: { ...(s.ladder ?? ladder), bySeries: nextBySeries } },
      progressed: true
    }
  }

  if (region === 'international') {
    let s = withRegion('international')
    const direct = applyDirectHothatchProgression(s)
    if (direct.progressed) {
      s = direct.state
      return news(s, 'contract', `${base} Hot Hatch National, European and International titles complete! You have progressed directly into the Clubman Supercar Series (National), and a supercar manufacturer sponsorship offer has arrived in your inbox.`, undefined, at)
    }
    const earned = earnedOffersFor(s)
    if (earned.length) {
      const primary = earned[0]
      const extra = earned.length > 1 ? ` (plus ${earned.slice(1).map((o) => o.title).join(', ')})` : ''
      return news(s, 'contract', `${base} Step-up earned! ${primary.teamName} have sent a ${primary.title} to your inbox${extra}.`, undefined, at)
    }
    if (pos === 1) {
      return news(s, 'season', `${base} International champion! Clear National and European (Top 3) to receive a Team Offer for the next tier.`, undefined, at)
    }
    // P1 clears the series; P2 and P3 stay at International. Only last place below the Top 3 is relegated.
    if (pos > 3 && pos === field) {
      const down = relegateRegion(ladder.home, 'international')
      return news(withRegion(down), 'season', `${base} Last place in the International Series. The ${regionById(down)?.name} is your current league next season, but you can choose to stay in the International Series.`, undefined, at)
    }
    return news(s, 'season', `${base} You stay in the International Series. Win P1 (or earn 40 FIA Super Licence points in F2) to step up.`, undefined, at)
  }
  if (pos <= 3) {
    const up = promoteRegion(ladder.home, region)
    if (up) {
      let s = withRegion(up)
      const direct = applyDirectHothatchProgression(s)
      if (direct.progressed) {
        s = direct.state
        return news(s, 'contract', `${base} Top-3 finish! All Hot Hatch levels cleared — you have progressed directly into the Clubman Supercar Series (National), and a supercar manufacturer sponsorship offer has arrived in your inbox.`, undefined, at)
      }
      const earned = earnedOffersFor(s)
      if (earned.length) {
        const primary = earned[0]
        return news(s, 'contract', `${base} Top-3 finish! All levels cleared — ${primary.teamName} have sent a ${primary.title} to your inbox.`, undefined, at)
      }
      return news(s, 'season', `${base} ${pos === 1 ? 'Champion (P1)' : `P${pos} podium`}! The ${regionById(up)?.name} is open next season. Move up, or stay in the ${regionById(region)?.short} championship if you prefer.`, undefined, at)
    }
  }
  // National is the lowest league and has no relegation. European Top 3 never relegates, even on small grids.
  if (region === 'european' && pos > 3 && pos >= field - 2) {
    const down = relegateRegion(ladder.home, 'european')
    if (down !== region) {
      return news(withRegion(down), 'season', `${base} Bottom three in the European Championship. The ${regionById(down)?.name} is your current league next season, but you can choose to stay in the European Championship.`, undefined, at)
    }
  }
  return news(withRegion(region), 'season', `${base} Top 3 advances — you stay in the ${regionById(region)?.short} championship to build pace.`, undefined, at)
}

export function endSeason(st: CareerState, seasonId: string, at = new Date().toISOString()): CareerState {
  const season = st.seasons.find((s) => s.id === seasonId) ?? fail('Season not found.')
  if (season.done) fail('Season already finished.')
  const table = standings(season)
  const pos = table.findIndex((x) => x.id === 'me') + 1
  const ev = EVENT_TIERS[season.tier - 1]
  const allDone = season.rounds.length > 0 && season.rounds.every((r) => r.status === 'done')
  const closedEarly = !allDone
  let s: CareerState = { ...st, seasons: st.seasons.map((x) => (x.id === seasonId ? { ...x, done: true, ...(closedEarly ? { closedEarly: true } : {}), finalPosition: pos } : x)), currentSeason: null, stats: { ...st.stats, seasons: st.stats.seasons + 1 } }
  // a championship position only counts when every scheduled round is finished and at least one real (non-fixture) round was settled
  const settled = season.rounds.some((r) => r.status === 'done' && r.result && !r.result.fixture)
  const completed = allDone && settled
  const champBonus = pos <= 3 && completed && !season.championshipPrize ? championshipPrize(season.series, season.tier, pos) : 0
  if (champBonus) {
    s = tx(s, champBonus, 'prize', `Season ${season.number} championship: P${pos}`, seasonId, at)
    s = { ...s, seasons: s.seasons.map((x) => (x.id === seasonId ? { ...x, championshipPrize: { position: pos, amount: champBonus } } : x)) }
  }
  if (allDone) for (const sp of s.sponsors) { const d = SPONSORS.find((x) => x.id === sp.id)!; for (const ob of d.objectives.filter((o) => o.kind === 'all-rounds')) s = tx(s, ob.pay, 'sponsor', `${d.name}: ${ob.label}`, seasonId, at) }
  s = reviewSponsorSeason(s, seasonId, pos, at)
  if (pos <= 3 && completed) { const [id, seq] = nextId(s, 'tr'); s = { ...s, seq, trophies: [...s.trophies, { id, at, hardcore: s.hardcore === true && !s.hardcoreBroken, title: pos === 1 ? `Champion — Season ${season.number}` : `Championship P${pos} — Season ${season.number}`, detail: `${SERIES.find((x) => x.id === season.series)!.name}, ${ev.name} tier (vs pace targets)`, tier: pos === 1 ? 'championship' : pos === 2 ? 'silver' : 'bronze', seasonId }] } }
  // v1.5.9: manufacturer clubs (and the VW Club) award the champion the brand's flagship car
  if (pos === 1 && completed) s = awardPrizeCar(s, season, at)
  // v1.5.7: the top AI drivers move up the ranks with the player
  s = promoteDrivers(s, { ...season, done: true, ...(closedEarly ? { closedEarly: true } : {}), finalPosition: pos }, table, at)
  s = applyLadder(s, season, pos, table.length, at, completed)
  return s
}

/** v1.5.9: deliver a series' prize car to the garage; if it's already owned or there's no free bay, pay its resale value instead. */
export function awardPrizeCar(st: CareerState, season: Pick<Season, 'id' | 'number' | 'series'>, at = new Date().toISOString(), catalog?: CareerCar[]): CareerState {
  const prizeId = seriesPrizeCar(season.series)
  if (!prizeId) return st
  const car = (catalog ?? allCareerCars(st.modList)).find((c) => c.id === prizeId)
  if (!car) return st
  const label = SERIES.find((x) => x.id === season.series)?.name ?? season.series
  const owned = st.cars.some((c) => c.carId === car.id)
  const full = (garageCapacity(st)?.free ?? 0) <= 0
  if (owned || full) {
    const cash = Math.round(car.price * RESALE.car)
    const s = tx(st, cash, 'prize', `${label} champion: ${car.name} prize paid as cash (${owned ? 'already in your garage' : 'no free bay'})`, season.id, at)
    return news(s, 'season', `${label} champion! The prize ${car.name} is ${owned ? 'already in your garage' : 'yours, but your garage has no free bay'}, so you get its value: ${fmtCr(cash)}.`, undefined, at)
  }
  const [uid, seq] = nextId(st, 'car')
  const s: CareerState = { ...st, seq, cars: [...st.cars, { uid, carId: car.id, stage: 'street', livery: null, skins: [], activeSkin: null, boughtAt: at, spent: car.price, events: 0 }] }
  return news(s, 'season', `${label} champion! Your prize ${car.name} is in the garage.`, undefined, at)
}

/** Move a free manufacturer-sponsored car from Sponsor storage into the player's garage once space is available. */
export function moveSponsorCarToGarage(st: CareerState, uid: string, at = new Date().toISOString()): CareerState {
  const storage = st.sponsorStorage ?? []
  const item = storage.find((x) => x.uid === uid)
  if (!item) throw new CareerError('Stored sponsor car not found.')
  if (!st.garage) throw new CareerError('Buy a garage before moving a car out of Sponsor storage.')
  const cap = garageCapacity(st)
  if (!cap || cap.free <= 0) throw new CareerError(`No free bay in your ${cap?.name ?? 'garage'} (${cap?.used ?? 0}/${cap?.capacity ?? 0} in use). Upgrade your garage or add a bay first.`)
  const carDef = allCareerCars(st.modList).find((c) => c.id === item.carId)
  const owned: OwnedCar = { uid: item.uid, carId: item.carId, stage: 'street', livery: null, skins: [], activeSkin: null, boughtAt: at, spent: 0, events: 0 }
  const next: CareerState = {
    ...st,
    cars: [...st.cars, owned],
    activeCar: st.activeCar ?? owned.uid,
    sponsorStorage: storage.filter((x) => x.uid !== uid)
  }
  return news(next, 'sponsor', `Moved ${carDef?.name ?? item.carId} from Sponsor storage into your ${cap.name}.`, undefined, at)
}

// ───────────────────────────── training & attributes

export const TRAINING_PER_ATTR = 300
export function trainingMultiplier(st: CareerState) { return 1 + (st.garage?.facilities.includes('simroom') ? 0.25 : 0) + (st.staff.includes('trainer') ? 0.15 : 0) }
export function claimTraining(st: CareerState, sources: { id: string; xp: number; attr: Attr }[], at = new Date().toISOString()): { state: CareerState; gained: number } {
  const m = trainingMultiplier(st)
  const claimed = { ...st.training.claimed }
  let gained = 0
  for (const src of sources) if (!claimed[src.id]) { const xp = Math.round(src.xp * m); claimed[src.id] = { xp, attr: src.attr, at }; gained += xp }
  return { state: { ...st, training: { claimed } }, gained }
}
export function trainingXp(st: CareerState) { const by: Record<Attr, number> = { pace: 0, consistency: 0, racecraft: 0, wet: 0, fitness: 0 }; for (const c of Object.values(st.training.claimed)) by[c.attr] += c.xp; return by }
/** v1.4.7: attribute shown on the Driver page: whole number 0–100 (raw telemetry scores are floats). null = no data yet. */
export const attrValue = (base: number | null | undefined, bonus = 0): number | null => (base == null || !Number.isFinite(base) ? null : Math.max(0, Math.min(100, Math.round(base + (Number.isFinite(bonus) ? bonus : 0)))))
export function trainingBonus(st: CareerState): Record<Attr, number> { const xp = trainingXp(st); return Object.fromEntries(Object.entries(xp).map(([k, v]) => [k, Math.min(5, Math.floor(v / TRAINING_PER_ATTR))])) as Record<Attr, number> }
