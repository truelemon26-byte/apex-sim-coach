// v1.5.2 Clubman Cup: an invite-only, one-make cup that runs alongside the Clubman (tier-1) season.
// Hot Hatch, VW Club and Touring each get a cup whose every entry — Liam and the AI — drives the identical
// car (same manufacturer and model, stock spec, default setup, ballast 0, restrictor 0). Pure functions over
// CareerState: the renderer supplies installed content and the track pool, the main process launches AC.
//
// Design rules (see docs/CLUBMAN-CUP.md):
//  • Invite: derived from state — 3 normal career races done, an active Clubman season, ≥3 rounds still to run.
//    Declining is recorded per season; the next Clubman season invites again.
//  • Calendar: cup rounds are interleaved — each runs in the gap after a normal round (half a gap later), and
//    can only be entered once that normal round is done. The main season is untouched.
//  • Fair grids: identical car / stock upgrade level / fixed default setup / BALLAST 0 / RESTRICTOR 0 are written into
//    race.ini and verified from the generated file (cupFairness). General performance balancing is the `fair-grids`
//    branch's job and is deliberately not duplicated here.
import type { LearningLevel, SimId } from '../types'
import { fitToPitboxes, gridFor } from './gridSize'
import {
  CONSISTENCY_BONUS, POINTS, REPAIR_PER_INCIDENT, ROOKIE_LOAN, fmtCr, type CareerCar
} from './catalog'
import { news, rng, tx, eventCosts, type CareerState, type CostLine, type Rival, type Round, type Season, type Trophy } from './engine'
import { suitableForSeries } from './suitability'
import { inRegion, type RegionId } from './regions'
import { mixCalendar, type PoolTrack } from './tracks'
import { EVENT_SESSION_NAME, SPRINT_LAPS, fullLengthOnly, isRoadEventTrack, lengthLapAdjust } from './eventFormat'
import { buildOneMakeGrid, type GridPlan, type InstalledAcCar } from './grid'
import { checkOneMake } from './balance'
import { acModelFor, pickWeather, DEFAULT_TIME_MIN, type LaunchContext } from './careerLaunch'
import { buildRaceIni, oneMakeLaunch, parseIni, type LaunchSpec } from './acLaunch'
import { careerAggressionOffset, careerAiLevel, profileByName } from './rivals'
import { freeRoamOnlyReason } from './branches'
import { SUPER_CUP_PAY_SCALE, activeSuperCup, finishSuperCup, superCupAwardId, superCupBrand, syncSuperCup } from './superCarCup'
import { allCareerCars } from './mapping'
import type { CarLink } from './mapping'

export type CupSeriesId = 'hothatch' | 'vwclub' | 'touring'
export type AnyCupSeriesId = CupSeriesId | 'supercar'
/** Super Car Cup level (superCarCup.ts). */
export type SuperCupLevel = 'national' | 'european' | 'international'
export const CUP_SERIES: CupSeriesId[] = ['hothatch', 'vwclub', 'touring']
export const isCupSeries = (s: string): s is CupSeriesId => (CUP_SERIES as string[]).includes(s)

/** App settings for the cup (Settings → Career). Both default to the values below. */
export interface CupOptions { invites?: boolean; skins?: 'varied' | 'identical' }
export const CUP_DEFAULT_OPTIONS: Required<CupOptions> = { invites: true, skins: 'varied' }
export const cupOptions = (o?: CupOptions): Required<CupOptions> => ({ ...CUP_DEFAULT_OPTIONS, ...(o ?? {}) })

// ───────────────────────────── numbers (all fictional Apex Credits)
/** Normal career races that must be completed before the invitation arrives. */
export const CUP_INVITE_AFTER_RACES = 3
/** The cup needs at least this many rounds left in the Clubman season to be worth joining. */
export const CUP_MIN_ROUNDS = 3
/** Cup rounds by learning level (about half the normal season: 6 / 8 / 10 rounds). Never more than normal rounds still to run. */
export const CUP_ROUNDS: Record<LearningLevel, number> = { casual: 4, semipro: 5, pro: 6 }
/** Cup races on a short circuit: 10 laps, no practice or qualifying (grid drawn). Longer circuits run up to 5 fewer. */
export const CUP_RACE_LAPS = 10
/** v1.5.3: a cup round on a street / rally / hillclimb road is a sprint, one lap of the full layout; circuits stay near CUP_RACE_LAPS. */
export const cupLapsFor = (track: { type: PoolTrack['type']; lengthM?: number }) => (isRoadEventTrack(track) ? SPRINT_LAPS : Math.max(5, CUP_RACE_LAPS + lengthLapAdjust(track.lengthM)))
/** Cup entry fee (Clubman entry is 150). */
export const CUP_ENTRY = 90
/** Prize by finishing position: ~70% of the Clubman race purse (1,600 / 1,200 / …). */
export { CUP_PRIZE } from './catalog'
import { CUP_PRIZE, REPAIR_COST_CAP } from './catalog'
import { damageOf, emptyZones } from './damage'
export const CUP_CLEAN_LAP_BONUS = 15
/** Cup championship bonus by final position (Clubman pays 3,200 / 1,920 / 1,280). */
export const CUP_CHAMPION_BONUS = [2400, 1500, 1000]
/** Loan-car hire per round: 2% of the car's catalogue price (min 60) — rather more than the 1.2% an owner pays for maintenance, so owning the cup car pays. */
export const CUP_LOAN_RATE = 0.02
export const CUP_LOAN_MIN = 60
export const cupLoanFee = (car: Pick<CareerCar, 'price'>) => Math.max(CUP_LOAN_MIN, Math.round(car.price * CUP_LOAN_RATE))
/** Highest career-car tier allowed as a cup car: club-level cars only. */
export const CUP_MAX_CAR_TIER = 2
/** Rival pace spread in a one-make cup is 60% of the normal Clubman spread. */
export const CUP_PACE_SQUEEZE = 0.6

// ───────────────────────────── types
export interface CupCarChoice { carId: string; name: string; model: string; /** uid of Liam's own matching car; null = loaned cup car */ ownedUid: string | null }
export interface CupRound extends Round { /** the normal round this cup round follows */ afterMain: number }
export interface CupSeason {
  id: string
  number: number
  /** the normal Clubman season this cup runs alongside */
  seasonId: string
  seasonNumber: number
  series: AnyCupSeriesId
  name: string
  car: CupCarChoice
  loan: boolean
  rounds: CupRound[]
  rivals: Rival[]
  points: number
  done: boolean
  finalPosition?: number
  startDate: string
  region?: RegionId
  skins: 'varied' | 'identical'
  /** award id of the cup trophy, set when the cup season ends on the podium */
  awardId?: string
  closedBy?: 'complete' | 'season-ended'
  /** Super Car Cup: the level of this cup season (series 'supercar'). Absent = Clubman Cup. */
  superLevel?: SuperCupLevel
}
export interface CupDecision { seasonId: string; series: CupSeriesId; status: 'accepted' | 'declined'; at: string }
export interface CupAward { id: string; at: string; cupSeasonId: string; title: string }
/** Ladder position saved when a Super Car Cup is accepted and restored when it ends. */
export interface SuperCupPause {
  cupId: string
  ladder?: CareerState['ladder']
  /** st.inbox.offers as it was (branch step-up offers live here). */
  offers?: Record<string, unknown>
  hadInbox: boolean
}
export interface SuperCupDecision { seasonId: string; level: SuperCupLevel; status: 'accepted' | 'declined'; at: string }
/** Super Car Cup: permanent level unlocks, per-season decisions, its cup seasons and awards. */
export interface SuperCupState {
  unlocked: { national: boolean; european: boolean; international: boolean }
  decisions: SuperCupDecision[]
  seasons: CupSeason[]
  awards: CupAward[]
  pause?: SuperCupPause
}
export interface CupState { decisions: CupDecision[]; seasons: CupSeason[]; awards: CupAward[]; /** Super Car Cup (absent on older saves). */ super?: SuperCupState }
export const emptyCup = (): CupState => ({ decisions: [], seasons: [], awards: [] })
export const cupOf = (st: Pick<CareerState, 'cup'>): CupState => ({ ...emptyCup(), ...(st.cup ?? {}) })

class CupError extends Error {}
const fail = (m: string): never => { throw new CupError(m) }
export { CupError }

// ───────────────────────────── award ids (hook for the Trophy Room)
export type CupAwardKind = 'champion' | 'runner-up' | 'third' | 'round-win' | 'perfect-season'
export const cupAwardId = (series: CupSeriesId, kind: CupAwardKind) => `clubman-cup/${series}/${kind}`
export const CUP_AWARD_KINDS: CupAwardKind[] = ['champion', 'runner-up', 'third', 'round-win', 'perfect-season']
export const CUP_AWARD_IDS: string[] = CUP_SERIES.flatMap((s) => CUP_AWARD_KINDS.map((k) => cupAwardId(s, k)))
export const parseCupAwardId = (id: string): { series: CupSeriesId; kind: CupAwardKind } | null => {
  const m = /^clubman-cup\/(hothatch|vwclub|touring)\/(champion|runner-up|third|round-win|perfect-season)$/.exec(id)
  return m ? { series: m[1] as CupSeriesId, kind: m[2] as CupAwardKind } : null
}

// ───────────────────────────── invitation (derived)
export type CupInviteState = 'off' | 'none' | 'pending' | 'accepted' | 'declined' | 'late'
export interface CupInvite {
  state: CupInviteState
  /** normal career races completed (fixture results excluded) */
  racesDone: number
  need: number
  season?: Season
  series?: CupSeriesId
  remaining: number
  /** why there is no invitation (shown, never a dead end) */
  reason: string
}
export const careerRacesDone = (st: Pick<CareerState, 'seasons'>) => st.seasons.reduce((a, s) => a + s.rounds.filter((r) => r.status === 'done' && !r.result?.fixture).length, 0)
export const clubmanSeason = (st: Pick<CareerState, 'seasons'>): Season | undefined => st.seasons.find((s) => !s.done && s.tier === 1 && isCupSeries(s.series))

export function cupInvite(st: CareerState, opts?: CupOptions): CupInvite {
  const o = cupOptions(opts)
  const racesDone = careerRacesDone(st)
  const base = { racesDone, need: CUP_INVITE_AFTER_RACES, remaining: 0 }
  if (!st.started) return { ...base, state: 'none', reason: 'Start your career first.' }
  if (!o.invites) return { ...base, state: 'off', reason: 'Cup invitations are switched off in Settings → Career.' }
  const season = clubmanSeason(st)
  if (!season) return { ...base, state: 'none', reason: 'The Clubman Cup runs alongside a Clubman season (Hot Hatch, VW Club or Touring at the Clubman tier). Start one from Season planner & logistics.' }
  const series = season.series as CupSeriesId
  const remaining = season.rounds.filter((r) => r.status !== 'done').length
  const d = cupOf(st).decisions.find((x) => x.seasonId === season.id)
  if (d?.status === 'accepted') return { ...base, state: 'accepted', season, series, remaining, reason: 'You are in the Cup this season.' }
  if (d?.status === 'declined') return { ...base, state: 'declined', season, series, remaining, reason: 'You declined this season. The invitation comes round again next season.' }
  if (racesDone < CUP_INVITE_AFTER_RACES) return { ...base, state: 'none', season, series, remaining, reason: `The invitation arrives after ${CUP_INVITE_AFTER_RACES} normal career races. ${racesDone} of ${CUP_INVITE_AFTER_RACES} done.` }
  if (remaining < CUP_MIN_ROUNDS) return { ...base, state: 'late', season, series, remaining, reason: `Only ${remaining} normal round${remaining === 1 ? '' : 's'} left this season, too few for a cup calendar. The invitation comes again next season.` }
  return { ...base, state: 'pending', season, series, remaining, reason: 'You have been invited to the Clubman Cup.' }
}

// ───────────────────────────── which car the cup uses
export interface CupCarOption { car: CareerCar; model: string; installed: boolean; owned: string | null; rank: number }
/** Preference order per cup (regexes on the career car name). Cars matching earlier entries win. Club-level cars only. */
export const CUP_PREFERENCE: Record<CupSeriesId, RegExp[]> = {
  hothatch: [/abarth 500/i, /mito/i, /giulietta/i, /golf/i, /civic/i, /clio/i, /208|206|106|205/i, /corsa|uno|focus|i20/i],
  vwclub: [/golf.*mk2|mk2.*golf/i, /golf.*mk1|mk1.*golf/i, /golf/i, /polo/i, /scirocco|corrado/i, /lupo/i, /gol\b|passat/i, /beetle/i],
  touring: [/m3 e30/i, /mondeo/i, /accord/i, /civic/i, /laguna/i, /volvo/i, /sierra/i, /190e|155|m235/i]
}
export const CUP_BRAND = 'Clubman Cup'
export const CUP_SERIES_LABEL: Record<CupSeriesId, string> = { hothatch: 'Hot Hatch', vwclub: 'VW Club', touring: 'Touring' }

/** "Hot Hatch Abarth 500 EsseEsse Cup", "VW Club Golf Mk1 GTI Cup". */
export function cupTitle(series: CupSeriesId, carName: string): string {
  const label = CUP_SERIES_LABEL[series]
  const stem = series === 'vwclub' ? carName.replace(/^(volkswagen|vw)\s+/i, '') : carName
  return `${label} ${stem} Cup`
}

/** Clubman cups accept every installed car from the cup's manufacturer or series. The race itself stays one model and one class. */
export function cupCarEligible(series: CupSeriesId, car: CareerCar): boolean {
  if (series === 'vwclub') return car.manufacturer === 'Volkswagen' || car.series === 'vwclub'
  if (series === 'touring') return car.series === 'touring' || car.category === 'btcc'
  return car.series === 'hothatch' || car.category === 'road'
}
/** Every installed career car that could be this cup's car, best first. */

export function cupCarOptions(st: Pick<CareerState, 'links' | 'cars'>, series: CupSeriesId, o: { cars: CareerCar[]; installed: InstalledAcCar[] }): CupCarOption[] {
  const have = new Set(o.installed.map((c) => c.id.toLowerCase()))
  const pref = CUP_PREFERENCE[series]
  const out: CupCarOption[] = []
  for (const car of o.cars) {
    if (!cupCarEligible(series, car)) continue
    const model = acModelFor(car, st.links[car.id] as CarLink | undefined, 'street')
    if (!model || !have.has(model.toLowerCase())) continue
    const idx = pref.findIndex((re) => re.test(car.name))
    const owned = st.cars.find((c) => c.carId === car.id)?.uid ?? null
    out.push({ car, model: model.toLowerCase(), installed: true, owned, rank: idx < 0 ? pref.length : idx })
  }
  // owned cars first (Liam drives his own car when it matches), then by preference, then the cheaper car
  return out.sort((a, b) => Number(!!b.owned) - Number(!!a.owned) || a.rank - b.rank || a.car.price - b.car.price)
}
/** What to install when the cup has no car yet (never a dead end). */
export function cupCarNeeds(series: CupSeriesId, cars: CareerCar[]): string[] {
  const pref = CUP_PREFERENCE[series]
  const names = cars.filter((c) => cupCarEligible(series, c)).sort((a, b) => { const ia = pref.findIndex((re) => re.test(a.name)), ib = pref.findIndex((re) => re.test(b.name)); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) }).map((c) => c.name)
  return names.slice(0, 3)
}
export type CupCarResult = { ok: true; choice: CupCarChoice; loan: boolean; options: CupCarOption[] } | { ok: false; reason: string; need: string[] }
export function chooseCupCar(st: Pick<CareerState, 'links' | 'cars'>, series: CupSeriesId, o: { cars: CareerCar[]; installed: InstalledAcCar[] }): CupCarResult {
  const options = cupCarOptions(st, series, o)
  if (!options.length) {
    const need = cupCarNeeds(series, o.cars)
    return { ok: false, need, reason: `No cup car installed for the ${CUP_SERIES_LABEL[series]} Cup yet. Install ${need.length ? need.join(', or ') : `a club-level ${CUP_SERIES_LABEL[series]} car`} from the mod list, then rescan cars. The invitation stays open.` }
  }
  const best = options[0]
  return { ok: true, loan: !best.owned, options, choice: { carId: best.car.id, name: best.car.name, model: best.model, ownedUid: best.owned } }
}
/** One line per cup: the car it would run, or what is missing. */
export function cupAvailability(st: Pick<CareerState, 'links' | 'cars'>, o: { cars: CareerCar[]; installed: InstalledAcCar[] }) {
  return CUP_SERIES.map((series) => ({ series, label: CUP_SERIES_LABEL[series], result: chooseCupCar(st, series, o) }))
}

// ───────────────────────────── accepting, declining, building the season
const asSeason = (c: CupSeason): Season => ({ id: c.id, number: c.number, series: c.series, carUid: c.car.ownedUid ?? '', tier: 1, startDate: c.startDate, rounds: c.rounds, rivals: c.rivals, done: c.done, points: c.points, finalPosition: c.finalPosition, region: c.region })

export const activeCup = (st: Pick<CareerState, 'cup'>): CupSeason | undefined => cupOf(st).seasons.find((c) => !c.done)
export const superSeasons = (st: Pick<CareerState, 'cup'>): CupSeason[] => st.cup?.super?.seasons ?? []
export const findCupRound = (st: Pick<CareerState, 'cup'>, roundId: string) => { for (const c of [...cupOf(st).seasons, ...superSeasons(st)]) { const r = c.rounds.find((x) => x.id === roundId); if (r) return { cup: c, round: r } } return null }

/** Cup rounds follow `afterMain`, spread evenly over the normal rounds still to run (one per gap at most). */
export function interleavePlan(remainingMain: number[], n: number): number[] {
  const R = remainingMain.length
  if (!R || n <= 0) return []
  const m = Math.min(n, R)
  return Array.from({ length: m }, (_, i) => remainingMain[Math.min(R - 1, Math.floor(((i + 1) * R) / m) - 1)])
}

export function declineCup(st: CareerState, at = new Date().toISOString()): CareerState {
  const inv = cupInvite(st)
  if (inv.state !== 'pending' || !inv.season) fail('There is no invitation to decline.')
  const cup = cupOf(st)
  return news({ ...st, cup: { ...cup, decisions: [...cup.decisions, { seasonId: inv.season!.id, series: inv.series!, status: 'declined', at }] } }, 'info', 'You declined the Clubman Cup invitation. It will be offered again next season.', undefined, at)
}

export interface AcceptOptions { car: CupCarChoice; tracks: PoolTrack[]; level: LearningLevel; skins?: 'varied' | 'identical'; now?: string; seed?: string }
export function acceptCup(st: CareerState, o: AcceptOptions): CareerState {
  const at = o.now ?? new Date().toISOString()
  const inv = cupInvite(st)
  if (inv.state !== 'pending' || !inv.season || !inv.series) fail(inv.state === 'accepted' ? 'You are already in the Cup this season.' : inv.reason)
  const parent = inv.season!, series = inv.series!
  if (activeCup(st)) fail('Finish the current Cup season first.')
  if (activeSuperCup(st)) fail('Finish the Super Car Cup first.')
  const remainingRounds = parent.rounds.filter((r) => r.status !== 'done').sort((a, b) => a.index - b.index)
  const afterMain = interleavePlan(remainingRounds.map((r) => r.index), CUP_ROUNDS[o.level])
  const n = afterMain.length
  if (n < CUP_MIN_ROUNDS) fail(`Only ${n} cup round${n === 1 ? '' : 's'} would fit this season.`)
  // Clubman track rules: street roads and circuits, stock and mod, same region as the normal season, tracks with an AI line
  // v1.5.3: road sprints only on full-length layouts (eventFormat.ts fullLengthOnly)
  const ok = fullLengthOnly(o.tracks.filter((t) => t.sim === 'ac' && !!t.folder && suitableForSeries(t, series).ok && inRegion(t, parent.region)))
  if (!ok.length) fail('No installed track fits the Clubman rules in this season’s region. Install a track pack from Settings → Assetto Corsa track packs.')
  const used = new Set(parent.rounds.map((r) => r.track.key))
  const fresh = ok.filter((t) => !used.has(t.key))
  const pool = fresh.length >= Math.min(n, 4) ? fresh : ok
  const number = cupOf(st).seasons.length + 1
  const seed = o.seed ?? `${parent.id}|cup${number}`
  const tracks = mixCalendar(pool, n, rng(`${seed}|calendar`))
  // never the same venue as the normal rounds either side of a cup round, when there is a choice
  const venue = (idx: number) => parent.rounds.find((r) => r.index === idx)?.track.folder
  const clash = (t: PoolTrack, am: number) => t.folder === venue(am) || t.folder === venue(am + 1)
  for (let i = 0; i < tracks.length; i++) {
    if (!clash(tracks[i], afterMain[i])) continue
    const j = tracks.findIndex((t, k) => k !== i && !clash(t, afterMain[i]) && !clash(tracks[i], afterMain[k]))
    if (j >= 0) [tracks[i], tracks[j]] = [tracks[j], tracks[i]]
  }
  const dates = parent.rounds.map((r) => new Date(r.date).getTime())
  const gap = dates.length > 1 ? (dates[1] - dates[0]) : 3.5 * 86400000
  const rounds: CupRound[] = afterMain.map((am, i) => {
    const main = parent.rounds.find((r) => r.index === am)!
    return { id: `c${number}r${i + 1}`, index: i + 1, afterMain: am, track: tracks[i], fallback: false, date: new Date(new Date(main.date).getTime() + gap / 2).toISOString(), status: 'upcoming' as const }
  })
  const rivals: Rival[] = parent.rivals.map((r) => ({ id: r.id, name: r.name, colour: r.colour, points: 0, cons: r.cons, pace: +(1 + (r.pace - 1) * CUP_PACE_SQUEEZE).toFixed(4) }))
  const cup: CupSeason = {
    id: `cup${number}`, number, seasonId: parent.id, seasonNumber: parent.number, series, name: cupTitle(series, o.car.name), car: o.car, loan: !o.car.ownedUid, rounds, rivals, points: 0, done: false,
    startDate: at, region: parent.region, skins: o.skins ?? 'varied'
  }
  const c0 = cupOf(st)
  const s = { ...st, cup: { ...c0, seasons: [...c0.seasons, cup], decisions: [...c0.decisions, { seasonId: parent.id, series, status: 'accepted' as const, at }] } }
  return news(s, 'season', `Invitation accepted: the ${cup.name} runs alongside Season ${parent.number}, ${n} rounds in a ${cup.loan ? 'loaned' : 'your own'} ${o.car.name}.`, undefined, at)
}

// ───────────────────────────── calendar
export type CalendarItem = { kind: 'main'; round: Round } | { kind: 'cup'; round: CupRound }
/** The normal season and the cup on one timeline: each cup round sits right after the normal round it follows. */
export function mergedCalendar(parent: Season, cup: CupSeason | undefined): CalendarItem[] {
  const items: CalendarItem[] = parent.rounds.map((round) => ({ kind: 'main' as const, round }))
  if (cup) for (const round of cup.rounds) items.push({ kind: 'cup' as const, round })
  return items.sort((a, b) => new Date(a.round.date).getTime() - new Date(b.round.date).getTime() || (a.kind === b.kind ? a.round.index - b.round.index : a.kind === 'main' ? -1 : 1))
}
/** Why a cup round can't be entered yet (null = open). */
export function cupRoundBlock(st: CareerState, cup: CupSeason, round: CupRound): string | null {
  if (round.status === 'done') return 'Already raced.'
  const parent = st.seasons.find((s) => s.id === cup.seasonId)
  const main = parent?.rounds.find((r) => r.index === round.afterMain)
  if (parent && !parent.done && main && main.status !== 'done') return `Opens once round ${main.index} of Season ${parent.number} (${main.track.name}) is done.`
  const prev = cup.rounds.find((r) => r.index === round.index - 1)
  if (prev && prev.status !== 'done') return `Race cup round ${prev.index} first.`
  return null
}
export const nextCupRound = (cup: CupSeason | undefined) => cup?.rounds.find((r) => r.status !== 'done')

// ───────────────────────────── costs, entry, settlement
export function cupCosts(st: CareerState, cup: CupSeason, round: CupRound, car: CareerCar): CostLine[] {
  const lines = eventCosts(st, asSeason(cup), round, car)
  return lines.map((l): CostLine => {
    if (l.kind === 'entry') return { ...l, label: `${cup.superLevel ? superCupBrand(cup.superLevel) : CUP_BRAND} entry fee`, amount: l.amount === 0 ? 0 : CUP_ENTRY }
    if (l.kind === 'tyres') return { kind: 'tyres', label: 'Control tyres (supplied by the Cup)', amount: 0 }
    if (l.kind === 'maintenance' && cup.loan) return { kind: 'maintenance', label: `Loan-car hire (${car.name})`, amount: cupLoanFee(car), note: 'Covers servicing and damage to the loaned car.' }
    return l
  })
}
const weekStart = (d: Date) => { const x = new Date(d); const day = (x.getDay() + 6) % 7; x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - day); return x.getTime() }
const mapCup = (st: CareerState, cupId: string, f: (c: CupSeason) => CupSeason): CareerState => {
  if (superSeasons(st).some((c) => c.id === cupId)) {
    const c0 = cupOf(st)
    return { ...st, cup: { ...c0, super: { ...c0.super!, seasons: c0.super!.seasons.map((c) => (c.id === cupId ? f(c) : c)) } } }
  }
  return { ...st, cup: { ...cupOf(st), seasons: cupOf(st).seasons.map((c) => (c.id === cupId ? f(c) : c)) } }
}
const mapCupRound = (st: CareerState, roundId: string, f: (r: CupRound, c: CupSeason) => CupRound): CareerState => {
  const found = findCupRound(st, roundId)
  return found ? mapCup(st, found.cup.id, (c) => ({ ...c, rounds: c.rounds.map((r) => (r.id === roundId ? f(r, c) : r)) })) : st
}

/** Pay entry and costs and open the round. One cup entry per calendar week, separate from the normal plan's allowance. */
export function enterCupRound(st: CareerState, roundId: string, car: CareerCar, now = new Date()): CareerState {
  const found = findCupRound(st, roundId) ?? fail('Cup round not found.')
  const { cup, round } = found
  if (cup.done) fail('This Cup season is over.')
  if (round.status !== 'upcoming') fail('Already entered.')
  // v1.5.47: an owned cup car whose own class is still locked is Free Roam only
  { const frOnly = cup.car.ownedUid ? freeRoamOnlyReason(st, car) : null; if (frOnly) fail(frOnly) }
  const block = cupRoundBlock(st, cup, round)
  if (block) fail(block)
  const ws = weekStart(now)
  if ([...cupOf(st).seasons, ...superSeasons(st)].flatMap((c) => c.rounds).some((r) => r.enteredAt && weekStart(new Date(r.enteredAt)) === ws)) fail('One Cup round a week. The next one opens from Monday.')
  const lines = cupCosts(st, cup, round, car)
  const total = lines.reduce((a, l) => a + l.amount, 0)
  if (st.credits < total) fail(`This Cup round costs ${fmtCr(total)} and you have ${fmtCr(st.credits)}. Take a rookie loan, a sponsor bailout, or sell something.`)
  const at = now.toISOString()
  let s = st
  for (const l of lines) if (l.amount) s = tx(s, -l.amount, l.kind, `Cup R${round.index} ${round.track.name}: ${l.label}`, round.id, at)
  if (cup.car.ownedUid) s = { ...s, cars: s.cars.map((x) => (x.uid === cup.car.ownedUid ? { ...x, events: x.events + 1 } : x)) }
  return mapCupRound(s, roundId, (r) => ({ ...r, status: 'entered', enteredAt: at, stage: 'street' }))
}

export interface CupOutcome {
  position: number
  /** false = didn't complete the race distance: 0 points, no prize */
  finished: boolean
  cleanLaps: number
  incidents: number
  /** the AI finishing order from AC's result (rival ids) */
  order?: { id: string; position: number }[]
  fixture?: boolean
  spreadOk?: boolean
}
export const cupPrize = (pos: number) => CUP_PRIZE[pos - 1] ?? Math.round(CUP_PRIZE[CUP_PRIZE.length - 1] * Math.max(0.5, 1 - 0.05 * (pos - CUP_PRIZE.length)))

export function settleCupRound(st: CareerState, roundId: string, o: CupOutcome, car: CareerCar, at = new Date().toISOString()): CareerState {
  const found = findCupRound(st, roundId) ?? fail('Cup round not found.')
  const { cup, round } = found
  if (round.status === 'done') fail('Round already settled.')
  if (round.status !== 'entered') fail('Enter the round first.')
  const field = cup.rivals.length + 1
  const pos = Math.max(1, Math.min(field, Math.round(o.finished ? o.position : field)))
  const points = o.finished ? POINTS[pos - 1] ?? 0 : 0
  const scale = cup.superLevel ? SUPER_CUP_PAY_SCALE[cup.superLevel] : 1
  let prize = o.finished ? Math.round(cupPrize(pos) * scale) * (1 + (st.staff.includes('engineer') ? 0.05 : 0)) : 0
  const bonuses: { label: string; amount: number }[] = []
  const cleanBonus = Math.round(CUP_CLEAN_LAP_BONUS * scale)
  if (o.finished && o.cleanLaps) bonuses.push({ label: `${o.cleanLaps} clean lap${o.cleanLaps > 1 ? 's' : ''} × ${cleanBonus}`, amount: o.cleanLaps * cleanBonus })
  if (o.finished && o.spreadOk) bonuses.push({ label: 'Consistency bonus', amount: CONSISTENCY_BONUS })
  const result: Round['result'] = { position: pos, points, prize: Math.round(prize), bonuses, costs: 0, basis: 'ac-result', clean: o.incidents === 0, fixture: o.fixture, ...(o.finished ? {} : { dnf: { reason: 'quit' as const, detail: 'Did not complete the race distance.' } }) }
  const rivalPts = new Map((o.order ?? []).map((x) => [x.id, POINTS[x.position - 1] ?? 0]))
  const settledCup = (s: CareerState, paid: boolean) => mapCup(s, cup.id, (c) => ({
    ...c, points: c.points + (paid ? points : 0), rivals: c.rivals.map((rv) => ({ ...rv, points: rv.points + (rivalPts.get(rv.id) ?? 0) })),
    rounds: c.rounds.map((r) => (r.id === roundId ? { ...r, status: 'done' as const, result } : r))
  }))
  if (o.fixture) return settledCup(st, true) // shown, never paid (FIXTURE)
  let s = st
  if (prize > 0) s = tx(s, prize, 'prize', `Cup R${round.index} ${round.track.name}: P${pos} in AC`, roundId, at)
  for (const b of bonuses) s = tx(s, b.amount, 'bonus', `Cup R${round.index}: ${b.label}`, roundId, at)
  // a loaned car's damage is covered by the hire fee; an owned car is repaired at the usual rate
  if (o.incidents > 0 && !cup.loan) {
    const red = (s.garage?.facilities.includes('partsstore') ? 0.8 : 1) * (s.staff.includes('mechanic') ? 0.85 : 1)
    // v1.5.6: never more than the repair cap (below the lowest race win)
    const cost = Math.min(REPAIR_COST_CAP, Math.round(car.price * REPAIR_PER_INCIDENT * o.incidents * red))
    s = tx(s, -Math.min(cost, s.credits), 'repair', `Cup R${round.index}: repairs after ${o.incidents} incident${o.incidents > 1 ? 's' : ''}`, roundId, at)
  }
  if (s.loan && s.loan.balance > 0 && prize > 0) {
    const pay = Math.min(s.loan.balance, Math.round(prize * ROOKIE_LOAN.repayRate), s.credits)
    if (pay > 0) { s = tx(s, -pay, 'repayment', `Loan repayment (Cup R${round.index})`, roundId, at); s = { ...s, loan: { ...s.loan!, balance: s.loan!.balance - pay } } }
    if (s.loan!.balance <= 0) s = news({ ...s, loan: null }, 'info', 'Rookie loan fully repaid.', undefined, at)
  }
  s = settledCup(s, true)
  if (o.finished && pos === 1) s = addAward(s, cup, 'round-win', `Cup win — ${round.track.name}`, `${cup.name}, round ${round.index} (Assetto Corsa result)`, 'gold', at)
  s = news(s, 'result', `${cup.name} R${round.index}: ${o.finished ? `P${pos}` : 'did not finish'} at ${round.track.name}${o.finished ? `, +${fmtCr(Math.round(prize))}` : ''}.`, undefined, at)
  return syncCup(s, at)
}

function addAward(st: CareerState, cup: CupSeason, kind: CupAwardKind, title: string, detail: string, tier: Trophy['tier'], at: string): CareerState {
  const id = cup.superLevel ? superCupAwardId(cup.superLevel, kind) : cupAwardId(cup.series as CupSeriesId, kind)
  const tid = `tr${(st.seq + 1).toString(36)}`
  const trophy: Trophy = { id: tid, at, title, detail, tier, seasonId: cup.seasonId, award: id, hardcore: st.hardcore === true && !st.hardcoreBroken }
  const c = cupOf(st)
  if (cup.superLevel && c.super) return { ...st, seq: st.seq + 1, trophies: [...st.trophies, trophy], cup: { ...c, super: { ...c.super, awards: [...c.super.awards, { id, at, cupSeasonId: cup.id, title }] } } }
  return { ...st, seq: st.seq + 1, trophies: [...st.trophies, trophy], cup: { ...c, awards: [...c.awards, { id, at, cupSeasonId: cup.id, title }] } }
}

export function cupStandings(cup: CupSeason): { id: string; name: string; points: number; colour: string }[] {
  return [{ id: 'me', name: 'You', points: cup.points, colour: '#ffffff' }, ...cup.rivals.map((r) => ({ id: r.id, name: r.name, points: r.points, colour: r.colour }))]
    .sort((a, b) => b.points - a.points || (a.id === 'me' ? -1 : b.id === 'me' ? 1 : a.name.localeCompare(b.name)))
}

/** Finish the cup season: championship bonus and trophy (only when real, non-fixture rounds were settled). */
export function endCupSeason(st: CareerState, cupId: string, at = new Date().toISOString(), why: CupSeason['closedBy'] = 'complete'): CareerState {
  const cup = [...cupOf(st).seasons, ...superSeasons(st)].find((c) => c.id === cupId) ?? fail('Cup season not found.')
  if (cup.done) fail('Cup season already finished.')
  const pos = cupStandings(cup).findIndex((x) => x.id === 'me') + 1
  const settled = cup.rounds.some((r) => r.status === 'done' && r.result && !r.result.fixture)
  const raced = cup.rounds.filter((r) => r.status === 'done' && r.result && r.result.points >= 0 && !r.result.dnf).length
  let s = mapCup(st, cupId, (c) => ({ ...c, done: true, finalPosition: pos, closedBy: why }))
  const bonus = pos <= 3 && settled ? Math.round(CUP_CHAMPION_BONUS[pos - 1] * (cup.superLevel ? SUPER_CUP_PAY_SCALE[cup.superLevel] : 1)) : 0
  if (bonus) s = tx(s, bonus, 'prize', `${cup.name} championship: P${pos}`, cupId, at)
  const done = cup.rounds.filter((r) => r.status === 'done' && r.result && !r.result.fixture)
  const perfect = settled && done.length === cup.rounds.length && done.every((r) => r.result!.position === 1)
  if (pos <= 3 && settled) {
    const kind: CupAwardKind = pos === 1 ? 'champion' : pos === 2 ? 'runner-up' : 'third'
    s = addAward(s, cup, kind, pos === 1 ? `${cup.name} champion` : `${cup.name}: P${pos}`, `Season ${cup.seasonNumber}, ${CUP_BRAND}, one-make (${cup.car.name})`, pos === 1 ? 'championship' : pos === 2 ? 'silver' : 'bronze', at)
    s = mapCup(s, cupId, (c) => ({ ...c, awardId: cup.superLevel ? superCupAwardId(cup.superLevel, kind) : cupAwardId(cup.series as CupSeriesId, kind) }))
  }
  if (perfect) s = addAward(s, cup, 'perfect-season', `${cup.name}: perfect season`, `Won all ${cup.rounds.length} cup rounds`, 'special', at)
  void raced
  if (cup.superLevel) s = finishSuperCup(s, cupId, pos === 1 && settled, at)
  return news(s, 'season', `${cup.name} over: P${pos} with ${cup.points} points${why === 'season-ended' ? ' (the normal season ended first)' : ''}.`, undefined, at)
}

/** Closes the cup when its last round is settled or its normal season has ended. Safe to call any time. */
export function syncCup(st: CareerState, at = new Date().toISOString()): CareerState {
  st = syncSuperCup(st, at)
  const cup = activeCup(st)
  if (!cup) return st
  if (cup.rounds.every((r) => r.status === 'done')) return endCupSeason(st, cup.id, at, 'complete')
  const parent = st.seasons.find((s) => s.id === cup.seasonId)
  if (parent?.done) return endCupSeason(st, cup.id, at, 'season-ended')
  return st
}

// ───────────────────────────── launching in Assetto Corsa
export interface CupLaunchContext extends LaunchContext { model: string; skin: string | null }
export interface CupFairnessRow { label: string; value: string; ok: boolean }
export interface CupFairness { ok: boolean; rows: CupFairnessRow[]; problems: string[]; cars: number }

/**
 * Reads the race.ini that would be written for a launch and checks the one-make guarantee: every car the same model,
 * the stock-spec model (no upgrade-stage variant), empty SETUP everywhere with FIXED_SETUP=1, BALLAST 0 and RESTRICTOR 0.
 */
export function cupFairness(spec: LaunchSpec, stockModel: string, skins: 'varied' | 'identical' = 'varied'): CupFairness {
  const ini = parseIni(buildRaceIni(spec))
  const race = ini.RACE ?? {}
  const carKeys = Object.keys(ini).filter((k) => /^CAR_\d+$/.test(k))
  const player = (race.MODEL ?? '').toLowerCase()
  const aiModels = carKeys.filter((k) => k !== 'CAR_0').map((k) => (ini[k].MODEL ?? '').toLowerCase())
  const problems: string[] = []
  const sameModel = aiModels.every((m) => m === player)
  if (!sameModel) problems.push('Not every car is the same model.')
  const stock = player === stockModel.toLowerCase()
  if (!stock) problems.push('The cup car is not the stock-spec model.')
  const setupEmpty = carKeys.every((k) => (ini[k].SETUP ?? '') === '')
  const fixed = race.FIXED_SETUP === '1'
  if (!setupEmpty) problems.push('A car has a setup file.')
  if (!fixed) problems.push('FIXED_SETUP is not on.')
  const ballast0 = carKeys.every((k) => Number(ini[k].BALLAST ?? 0) === 0)
  const restrictor0 = carKeys.every((k) => Number(ini[k].RESTRICTOR ?? 0) === 0)
  if (!ballast0) problems.push('Ballast is not 0.')
  if (!restrictor0) problems.push('Restrictor is not 0.')
  const restrictors = new Set(carKeys.map((k) => String(ini[k].RESTRICTOR ?? '0')))
  if (restrictors.size > 1) problems.push('Cars are not in the same class.')
  const skinSet = new Set(carKeys.map((k) => (k === 'CAR_0' ? race.SKIN ?? '' : ini[k].SKIN ?? '')))
  const skinOk = skins === 'identical' ? skinSet.size <= 1 : true
  if (!skinOk) problems.push('Skins are not identical.')
  // the shared fair-grids one-make guarantee on the spec itself (same model, ballast 0, restrictor 0, player included)
  for (const p of checkOneMake(spec).problems) if (!problems.includes(p)) problems.push(p)
  const rows: CupFairnessRow[] = [
    { label: 'Car', value: `Identical: ${player || '—'} for all ${carKeys.length} cars`, ok: sameModel },
    { label: 'Upgrade level', value: 'Stock spec for everyone: no stage upgrades or tuned variants', ok: stock },
    { label: 'Setup', value: 'Fixed default setup, no setup files (FIXED_SETUP=1)', ok: setupEmpty && fixed },
    { label: 'Ballast', value: '0 kg on every car (BALLAST=0)', ok: ballast0 },
    { label: 'Restrictor', value: '0 % on every car (RESTRICTOR=0)', ok: restrictor0 },
    { label: 'Skins', value: skins === 'identical' ? 'One skin for the whole grid' : `${skinSet.size} skin${skinSet.size === 1 ? '' : 's'} of the same car, varied so you can tell cars apart`, ok: skinOk }
  ]
  return { ok: problems.length === 0, rows, problems, cars: carKeys.length }
}

/** AC launch spec for one cup round: a single race, one-make grid, drawn grid slot, fixed default setup, ballast and restrictor 0. */
export function specForCupRound(st: CareerState, cup: CupSeason, round: CupRound, o: CupLaunchContext): { spec: LaunchSpec; grid: GridPlan; fairness: CupFairness } {
  if (round.track.sim !== 'ac' || !round.track.folder) throw new Error('Cup rounds run in Assetto Corsa — this round has no AC track.')
  {
    // v1.5.47: an owned cup car whose own class is still locked is Free Roam only
    const cupCar = cup.car.ownedUid ? allCareerCars(st.modList).find((c) => c.id === cup.car.carId) : undefined
    const frOnly = freeRoamOnlyReason(st, cupCar)
    if (frOnly) throw new Error(frOnly)
  }
  const model = cup.car.model.toLowerCase()
  const suggested = careerAiLevel(st, 1, 'street', cup.region, cup.series)
  const eventId = `${cup.id}-${round.id}`
  const rivals = cup.rivals.map((r) => profileByName(st, cup.series, r.name)).filter((p): p is NonNullable<typeof p> => !!p)
  // Clubman independents sizing, clamped to the layout's pit boxes
  const cars = fitToPitboxes(cup.rivals.length + 1, round.track.pitboxes, false)
  // fair-grids one-make helper: identical car for every entry, ballast 0 / restrictor 0, no PI band selection
  const grid = buildOneMakeGrid({ series: cup.series, playerModel: model, playerSkin: o.skin, installed: o.installed, rivals, size: Math.min(cars - 1, rivals.length), suggested, eventId, aggressionOffset: careerAggressionOffset(st), trackType: round.track.type })
  // one-make: every AI car is the cup model
  let entries = grid.entries.map((e) => ({ ...e, model, duplicate: false }))
  if (cup.skins === 'identical') {
    const skin = o.skin ?? o.installed.find((c) => c.id === model)?.skins[0] ?? null
    entries = entries.map((e) => ({ ...e, skin }))
  }
  const skin = cup.skins === 'identical' ? (o.skin ?? o.installed.find((c) => c.id === model)?.skins[0] ?? null) : o.skin
  const weather = pickWeather(o.weathers, eventId)
  if (!weather) throw new Error('No weather presets found in your AC content/weather folder.')
  const draw = Math.floor(rng(`${eventId}|grid`)() * (entries.length + 1)) + 1
  const spec: LaunchSpec = oneMakeLaunch({
    tag: { kind: 'cup', id: `${round.id}:race`, label: `${cup.name} — ${round.track.name}${isRoadEventTrack(round.track) ? ' (Sprint)' : ''}`, fixture: o.fixture }, sessionName: isRoadEventTrack(round.track) ? EVENT_SESSION_NAME.sprint : undefined, session: 'race', car: { model, skin }, track: { folder: round.track.folder, layout: round.track.layout ?? null }, driverName: o.driverName,
    grid: entries, aiLevel: suggested, laps: cupLapsFor(round.track), weather, timeMin: DEFAULT_TIME_MIN, ambientC: 20, roadC: 26,
    penalties: true, jumpStartPenalty: 1, fixedSetup: true, startingPosition: draw, trackType: round.track.type,
    // v1.5.6: an owned car carries its Garage damage into AC (a loaned cup car's damage is covered by the hire fee)
    ...(cup.car.ownedUid && !cup.loan ? { carDamage: { carUid: cup.car.ownedUid, zones: o.fixture ? emptyZones() : damageOf(st.cars.find((c) => c.uid === cup.car.ownedUid)) } } : {})
  } as LaunchSpec)
  return { spec, grid: { ...grid, entries }, fairness: cupFairness(spec, model, cup.skins) }
}

/** The briefing: the cup in plain words, with the fair-grid guarantee verified from the real race.ini. */
export function cupBriefing(st: CareerState, cup: CupSeason, round: CupRound | undefined, installed: InstalledAcCar[] = [], carPrice = 6400) {
  const r = round ?? cup.rounds[0]
  const fairness = specFairnessPreview(st, cup, r, installed)
  const carLine = cup.loan ? `${cup.car.name}: loaned by the Cup (free to use, ${fmtCr(cupLoanFee({ price: carPrice }))} hire per round, damage covered)` : `${cup.car.name}: your own car`
  const grid = gridFor(st, cup.superLevel ? 'hothatch' : cup.series, 1)
  const bScale = cup.superLevel ? SUPER_CUP_PAY_SCALE[cup.superLevel] : 1
  return {
    title: cup.name, car: carLine, loan: cup.loan, laps: r ? cupLapsFor(r.track) : CUP_RACE_LAPS, rounds: cup.rounds.length, entry: CUP_ENTRY, winPrize: Math.round(CUP_PRIZE[0] * bScale), championBonus: Math.round(CUP_CHAMPION_BONUS[0] * bScale),
    field: Math.min(cup.rivals.length + 1, grid.drivers), fairness,
    upgradeNote: cup.car.ownedUid ? 'Your own car’s upgrade stage and setup do not apply: the Cup runs everyone on the stock-spec model with the default setup.' : 'Loaned cup cars are stock spec with the default setup.'
  }
}
function specFairnessPreview(st: CareerState, cup: CupSeason, round: CupRound | undefined, installed: InstalledAcCar[]): CupFairness {
  const track = round?.track ?? { key: 'preview', sim: 'ac' as SimId, name: 'Preview', type: 'club' as const, origin: 'stock' as const, folder: 'preview', layout: undefined }
  const names = cup.rivals.map((r) => r.name)
  const ensure = (st.rivalRoster ?? []).length ? st : { ...st, rivalRoster: names.map((n, i) => ({ id: `p${i}`, name: n, series: cup.series, delta: 0, dev: 0, aggression: 30, band: 'mid' as const, prefers: [], format: 'sprint' as const, rivalry: 0, meetings: 0, h2h: { won: 0, lost: 0 }, createdAt: '' })) }
  const pr = { ...(round ?? ({} as CupRound)), track: track as PoolTrack } as CupRound
  return specForCupRound(ensure, cup, pr, { driverName: 'You', installed, weathers: ['3_clear'], pool: [cup.car.model], model: cup.car.model, skin: null }).fairness
}
