// v1.4.2 rivals: persistent named fictional rivals with their own AI skill and aggression, the
// AI-level distribution for a grid, per-event form, slow development across a season, rivalry
// intensity, head-to-head records, and rival challenges (generate → accept/decline → expire → settle).
//
// AI_LEVEL / AI_AGGRESSION are written per car into AC's race.ini ([CAR_n] AI_LEVEL, AI_AGGRESSION),
// both on a 0–100 scale. Verified in Content Manager's source (gro-ove/actools):
//   AcTools/Processes/Game.Properties.cs → SetBots() writes ["AI_LEVEL"] = car.AiLevel and
//   ["AI_AGGRESSION"] = car.AiAggression into each CAR_n section; AiCar defaults AiLevel = 100,
//   AiAggression = 0; AcManager.Controls/ViewModels/RaceGridEntry.cs clamps aggression to 0..100.
//
// The driver's own level comes only from real data: settled, non-fixture rounds where a reference
// lap exists (pace vs target). With no real data the career's suggested level is used unchanged.
import { SERIES, RIVAL_NAMES, fmtCr, type SeriesId, type Stage, type TrackType } from './catalog'
import { nextWeekdayEvent, practiceDay, weekdayUtc } from './seasonCalendar'
import { addDays, dayOf } from './conditions'
import { CareerError, rng, tx, type CareerState } from './engine'
import type { PoolTrack } from './tracks'
import { isNorthTynesideTrack, isParisRaceRoute, isRetiredTrack } from '../tracklib/retired'
import { seriesTypeFits, suitableForSeries } from './suitability'

const fail = (m: string): never => { throw new CareerError(m) }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// ───────────────────────────── tunables

/** AI level suggested per event tier (1..4) before upgrades. AC's own UI range for AI strength is 70–100. */
export const TIER_AI_BASE = [84, 87, 90, 93] as const
/** v1.5.5: no AI uplift from upgrades (request: "dont increase Ai"); a table of zeros kept for older callers. */
export const STAGE_AI_BONUS: Record<Stage, number> = { street: 0, stage1: 0, stage2: 0, race: 0 }
export const AI_MIN = 70, AI_MAX = 100
/** Share of front-runners and backmarkers in a grid. Midfield takes the rest. */
export const FRONT_SHARE = 0.18, BACK_SHARE = 0.2
/** Per-event form swing (± AI points). Small, so one bad day does not open a multi-second gap. */
export const FORM_SWING = 0.8
/**
 * Race AI_LEVEL stays close to the player's measured level.
 * The app's own scale is 2 AI points per 1% of lap time (try-out and playerLevel).
 * On Liam's Wales best of 123.916s, 1 AI point is about 0.6s.
 * Front runners sit about +1 to +2 (sometimes a little faster than him, sometimes not).
 * The back of the field sits about 3 points behind, roughly 2s, not the old 5s.
 */
export const BAND_AI: Record<RivalBand, number> = { front: 1.1, mid: 0, back: -1.8 }
/** Stored deltas used to run from about -7 to +6. Scale them so an old save stays tight without rewriting it. */
export const DELTA_SCALE = 0.22
/** Development and season progress still raise a driver, but only by a little. */
export const GROWTH_SCALE = 0.18
export const GROWTH_CAP = 1.4
/** Win streak strengthens the field; a losing streak eases it. AI points, capped. */
export const RUBBER_STEP = 0.5
export const RUBBER_CAP = 2
/** Development per settled round a rival takes part in (AI points), capped. */
export const DEV_PER_ROUND = 0.15, DEV_CAP = 3
/** Rival-challenge eligibility: only rivals whose AI level is within ± this many points of Liam's measured level. */
export const CHALLENGE_BAND = 3
/** Max open challenges at once; how long a challenge stays open (career days). */
export const MAX_OPEN_CHALLENGES = 2, CHALLENGE_EXPIRY_DAYS = 7
/** Wager limits: at most this share of current credits, and never more than the cap. */
export const WAGER_SHARE = 0.1, WAGER_CAP = 2500, WAGER_MIN = 100
export const REP_DECLINE = -1, REP_EXPIRE = -1, REP_WIN = 2, REP_LOSS = 0, REP_ACCEPT = 1

// ───────────────────────────── profiles

export type RivalBand = 'front' | 'mid' | 'back'
export type ChallengeFormat = 'sprint' | 'bo3' | 'hotlap' | 'stage' | 'minigrid'
export const FORMAT_LABEL: Record<ChallengeFormat, string> = { sprint: '1v1 sprint', bo3: 'Best of 3 sprints', hotlap: 'Hotlap duel', stage: 'Rally stage time-off', minigrid: 'Small-grid race' }
export const BAND_LABEL: Record<RivalBand, string> = { front: 'Front-runner', mid: 'Midfield', back: 'Backmarker' }

export interface RivalProfile {
  id: string
  name: string
  series: SeriesId
  /** AI points relative to the event's suggested level (+ = faster). */
  delta: number
  /** Accumulated development across the career (AI points, capped at DEV_CAP). */
  dev: number
  aggression: number
  band: RivalBand
  prefers: TrackType[]
  format: ChallengeFormat
  /** 0..100 rivalry intensity */
  rivalry: number
  meetings: number
  h2h: { won: number; lost: number }
  createdAt: string
  /** v1.5.10 long-term progression (absent on older saves = no growth yet; see progressOf / progressRivals). */
  prog?: RivalProgress
}

// ───────────────────────────── v1.5.10 progression: rivals get better over time, as the player does
// Request: "ensure Ai driver rivals progress with me also they dont stay fixed on there individual stats they get better over time
// as i do". Every settled real round develops EVERY AI driver in that series (pace = AI points on top of their rating, racecraft =
// extra AI_AGGRESSION/wheel-to-wheel, consistency). Rising talents (seeded by name) develop fastest, veterans slowest; podiums, wins
// and racing close to the player speed it up, and being beaten by the player makes them push to keep up. Growth tapers toward hard
// caps so grids stay inside AC's 70..100 AI band and stay competitive. Progress persists in the save and follows promoted drivers.
export type RivalPotential = 'rising' | 'steady' | 'veteran'
export interface RivalProgress {
  /** AI points gained (added to AI_LEVEL), 0..PROG_PACE_CAP */
  pace: number
  /** racecraft gained, 0..PROG_RACECRAFT_CAP (adds up to RACECRAFT_AGGRESSION_MAX to AI_AGGRESSION) */
  racecraft: number
  /** consistency gained, 0..PROG_CONSISTENCY_CAP */
  consistency: number
  races: number
  podiums: number
  wins: number
  /** pace at the start of the current season (for the "+N this season" badge) */
  seasonStart: number
}
export const PROG_PACE_CAP = 8, PROG_RACECRAFT_CAP = 12, PROG_CONSISTENCY_CAP = 15
export const PROG_PER_ROUND = 0.12, RACECRAFT_AGGRESSION_MAX = 6
export const POTENTIAL_MULT: Record<RivalPotential, number> = { rising: 1.6, steady: 1, veteran: 0.55 }
export const POTENTIAL_LABEL: Record<RivalPotential, string> = { rising: 'Rising talent', steady: 'Steady developer', veteran: 'Experienced' }
/** Seeded by name, so a driver keeps the same development curve in every series. ~30% rising, ~50% steady, ~20% veterans. */
export function potentialOf(name: string): RivalPotential {
  const x = rng(`potential|${name}`)()
  return x < 0.3 ? 'rising' : x < 0.8 ? 'steady' : 'veteran'
}
export const NO_PROGRESS: RivalProgress = { pace: 0, racecraft: 0, consistency: 0, races: 0, podiums: 0, wins: 0, seasonStart: 0 }
export const progressOf = (p: Partial<Pick<RivalProfile, 'prog'>>): RivalProgress => ({ ...NO_PROGRESS, ...(p.prog ?? {}) })
const grow = (cur: number, gain: number, cap: number) => +clamp(cur + gain * Math.max(0, 1 - cur / cap), 0, cap).toFixed(3)
/** One settled round for one rival. position: their finish (undefined = not classified); myPos: the player's finish. */
export function progressRival(p: RivalProfile, position: number | undefined, myPos: number): RivalProfile {
  const g = progressOf(p); const m = POTENTIAL_MULT[potentialOf(p.name)]
  const raced = position != null
  const podium = raced && position! <= 3, win = raced && position === 1
  const near = raced && Math.abs(position! - myPos) <= 2
  const beatenByMe = raced && myPos < position!
  const pace = PROG_PER_ROUND * m * (1 + (raced ? 0.3 : 0) + (podium ? 0.6 : 0) + (win ? 0.6 : 0) + (near ? 0.4 : 0) + (beatenByMe ? 0.3 : 0))
  const craft = 0.3 * m * (1 + (near ? 1 : 0) + (podium ? 0.5 : 0))
  const cons = 0.25 * m * (1 + (raced ? 0.5 : 0))
  return { ...p, prog: { ...g, pace: grow(g.pace, pace, PROG_PACE_CAP), racecraft: grow(g.racecraft, craft, PROG_RACECRAFT_CAP), consistency: grow(g.consistency, cons, PROG_CONSISTENCY_CAP), races: g.races + (raced ? 1 : 0), podiums: g.podiums + (podium ? 1 : 0), wins: g.wins + (win ? 1 : 0) } }
}
/** After a real round: develop every AI driver of the series (those who raced, faster). */
export function progressRivals(st: CareerState, series: SeriesId, myPos: number, order: { name: string; position: number }[], fixture = false): CareerState {
  if (fixture) return st
  const roster = (st.rivalRoster ?? []).map((p) => p.series !== series ? p : progressRival(p, order.find((x) => x.name === p.name)?.position, myPos))
  return { ...st, rivalRoster: roster }
}
/** End of a season with real rounds: an off-season step for everyone in the series (bigger for the top 3), then a new baseline. */
export function progressSeasonEnd(st: CareerState, series: SeriesId, table: { id: string; name: string }[]): CareerState {
  const ai = table.filter((x) => x.id !== 'me')
  const roster = (st.rivalRoster ?? []).map((p) => {
    if (p.series !== series) return p
    const g = progressOf(p); const m = POTENTIAL_MULT[potentialOf(p.name)]
    const rank = ai.findIndex((x) => x.name === p.name)
    const pace = grow(g.pace, 0.5 * m * (rank >= 0 && rank < 3 ? 1.6 : 1), PROG_PACE_CAP)
    return { ...p, prog: { ...g, pace, racecraft: grow(g.racecraft, 0.6 * m, PROG_RACECRAFT_CAP), seasonStart: pace } }
  })
  return { ...st, rivalRoster: roster }
}
/** Growth to show in the UI: total AI points gained, and this season. */
export function rivalGrowth(p: Partial<Pick<RivalProfile, 'prog'>> & Pick<RivalProfile, 'name'>) {
  const g = progressOf(p)
  return { total: +g.pace.toFixed(1), season: +(g.pace - g.seasonStart).toFixed(1), racecraft: Math.round(g.racecraft), consistency: Math.round(g.consistency), potential: potentialOf(p.name) }
}
/** Extra AI_AGGRESSION from racecraft growth (bounded). */
export const racecraftAggression = (p: Partial<Pick<RivalProfile, 'prog'>>) => Math.round((progressOf(p).racecraft / PROG_RACECRAFT_CAP) * RACECRAFT_AGGRESSION_MAX)

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/** Delta (AI points vs suggested) for slot i of n, giving ~18% front-runners, ~20% backmarkers, rest midfield. */
export function bandFor(i: number, n: number): RivalBand {
  const front = Math.max(1, Math.round(n * FRONT_SHARE)), back = Math.max(1, Math.round(n * BACK_SHARE))
  return i < front ? 'front' : i >= n - back ? 'back' : 'mid'
}
export function deltaFor(band: RivalBand, r: () => number) {
  // Tight stored skill. aiLevelFor also scales older, wider deltas, so a save made before this change races the same way.
  return band === 'front' ? +(0.4 + r() * 0.8).toFixed(1) : band === 'back' ? -(0.4 + r() * 0.8).toFixed(1) : +((r() - 0.5) * 1.2).toFixed(1)
}

/** Make sure every named rival in `names` has a persistent profile for this series. Existing ones keep their ratings. */
export function ensureRoster(st: CareerState, series: SeriesId, names: string[], at = new Date().toISOString()): CareerState {
  const roster = [...(st.rivalRoster ?? [])]
  const ser = SERIES.find((s) => s.id === series)!
  const fresh = names.filter((nm) => !roster.some((p) => p.series === series && p.name === nm))
  if (!fresh.length) return st
  const all = names.length
  names.forEach((nm, i) => {
    if (!fresh.includes(nm)) return
    const r = rng(`rival-${series}-${nm}`)
    const band = bandFor(i, all)
    const types = [...ser.trackTypes, ...ser.fallbackTypes]
    const formats: ChallengeFormat[] = ser.discipline === 'rally' ? ['stage', 'hotlap'] : ['sprint', 'bo3', 'hotlap', 'minigrid']
    roster.push({
      id: `${series}-${slug(nm)}`, name: nm, series, delta: deltaFor(band, r), dev: 0,
      aggression: Math.round(clamp((band === 'front' ? 45 : band === 'mid' ? 30 : 18) + (r() - 0.5) * 30, 0, 100)),
      band, prefers: [types[Math.floor(r() * types.length)]], format: formats[Math.floor(r() * formats.length)],
      rivalry: 0, meetings: 0, h2h: { won: 0, lost: 0 }, createdAt: at
    })
  })
  return { ...st, rivalRoster: roster }
}
export const rosterFor = (st: CareerState, series: SeriesId) => (st.rivalRoster ?? []).filter((p) => p.series === series)
export const profileByName = (st: CareerState, series: SeriesId, name: string) => (st.rivalRoster ?? []).find((p) => p.series === series && p.name === name)

// ───────────────────────────── AI level

/** The career's suggested AI level for an event tier and car upgrade stage. */
export const suggestedAiLevel = (tier: number, stage: Stage = 'street') => clamp(TIER_AI_BASE[clamp(tier, 1, 4) - 1] + STAGE_AI_BONUS[stage], AI_MIN, AI_MAX)

/** AI level for a career event: the try-out profile (+1 per event tier above 1, + the car's upgrade-stage bonus), else the tier suggestion. */
export function careerAiLevel(st: Pick<CareerState, 'aiProfile'>, tier: number, stage: Stage = 'street'): number {
  const p = st.aiProfile
  if (!p) return suggestedAiLevel(tier, stage)
  return clamp(Math.round(p.level + (clamp(tier, 1, 4) - 1) + STAGE_AI_BONUS[stage]), AI_MIN, AI_MAX)
}
/** Offset added to each rival's own AI_AGGRESSION (rivals average ~30). */
export const careerAggressionOffset = (st: Pick<CareerState, 'aiProfile'>) => (st.aiProfile ? st.aiProfile.aggression - 30 : 0)

/** Per-event form for a rival: deterministic per (rival, event), so a result can be reproduced. */
export const formFor = (rivalId: string, eventId: string) => +(((rng(`form-${rivalId}-${eventId}`)() - 0.5) * 2) * FORM_SWING).toFixed(1)

/** AI_LEVEL for this rival at this event. Clustered on `suggested`, which the launch sets from the player's measured pace. */
export function aiLevelFor(p: RivalProfile, suggested: number, eventId: string) {
  const skill = clamp(p.delta * DELTA_SCALE, -1.4, 1.2)
  const growth = Math.min(GROWTH_CAP, (p.dev + progressOf(p).pace) * GROWTH_SCALE)
  return Math.round(clamp(suggested + BAND_AI[p.band] + skill + growth + formFor(p.id, eventId), AI_MIN, AI_MAX))
}

/**
 * Field centre for the next race. Uses the player's recent practice, qualifying and race bests
 * against each round's reference when those exist, otherwise the try-out / tier level.
 * A win streak adds up to RUBBER_CAP; a streak of bottom-half finishes subtracts the same.
 */
export function fieldAiLevel(st: CareerState, tier: number, stage: Stage = 'street'): number {
  const suggested = careerAiLevel(st, tier, stage)
  const measured = playerLevel(st, suggested)
  const center = measured.samples ? measured.level : suggested
  return clamp(Math.round((center + rubberBand(st)) * 10) / 10, AI_MIN, AI_MAX)
}

/** Recent real race results, oldest first. Fixtures and DNFs do not move the field. */
export function rubberBand(st: CareerState): number {
  const results: { position: number; field: number }[] = []
  for (const s of st.seasons) for (const r of s.rounds) {
    if (r.status !== 'done' || !r.result || r.result.fixture || r.result.dnf || r.result.basis !== 'ac-result') continue
    results.push({ position: r.result.position, field: s.rivals.length + 1 })
  }
  let wins = 0, losses = 0
  for (let i = results.length - 1; i >= 0; i--) {
    const row = results[i]
    if (row.position === 1) { if (losses) break; wins++ }
    else if (row.position > row.field / 2) { if (wins) break; losses++ }
    else break
  }
  if (wins) return Math.min(RUBBER_CAP, wins * RUBBER_STEP)
  if (losses) return -Math.min(RUBBER_CAP, losses * RUBBER_STEP)
  return 0
}

/**
 * Liam's measured level on the AI scale, from real data only: each settled, non-fixture round with a
 * reference lap and a real best lap gives pace vs target; 1% slower than the target ≈ 2 AI points lower.
 * Falls back to `suggested` when there's nothing real to measure.
 */
export function playerLevel(st: CareerState, suggested: number): { level: number; samples: number; basis: string } {
  const ratios: number[] = []
  for (const s of st.seasons) for (const r of s.rounds) {
    if (r.status !== 'done' || !r.result || r.result.fixture || !r.reference?.lap) continue
    const best = [r.practice, r.race, r.qualifying, ...(r.stages ?? [])].filter((x) => x && !x.fixture && x.best).map((x) => x!.best!)
    if (!best.length) continue
    ratios.push(Math.min(...best) / r.reference.lap)
  }
  if (!ratios.length) return { level: suggested, samples: 0, basis: 'no real races yet, so the career suggestion is used' }
  const recent = ratios.slice(-6)
  const avg = recent.reduce((a, b) => a + b, 0) / recent.length
  const level = Math.round(clamp(suggested - (avg - 1) * 200, AI_MIN, AI_MAX) * 10) / 10
  return { level, samples: recent.length, basis: `Pace vs target over your last ${recent.length} real round${recent.length > 1 ? 's' : ''}.` }
}

/** Rivals allowed to challenge: AI level within ±CHALLENGE_BAND of Liam's measured level. */
export function eligibleChallengers(roster: RivalProfile[], level: number, suggested: number, eventId = 'challenge') {
  return roster.filter((p) => Math.abs(aiLevelFor(p, suggested, eventId) - level) <= CHALLENGE_BAND)
}
/** Challenger AI level: their own level, clamped inside the band around Liam. */
export const challengeAiLevel = (p: RivalProfile, level: number, suggested: number, eventId: string) =>
  Math.round(clamp(aiLevelFor(p, suggested, eventId), level - CHALLENGE_BAND, level + CHALLENGE_BAND))

/** After a real (non-fixture) round: rivalry grows from close finishes and repeated meetings; rivals develop slightly. */
export function updateRivalry(st: CareerState, series: SeriesId, myPos: number, order: { name: string; position: number }[], fixture = false): CareerState {
  if (fixture) return st
  const roster = (st.rivalRoster ?? []).map((p) => {
    if (p.series !== series) return p
    const o = order.find((x) => x.name === p.name)
    if (!o) return p
    const gap = Math.abs(o.position - myPos)
    const bump = gap <= 1 ? 12 : gap <= 3 ? 5 : 1
    return { ...p, meetings: p.meetings + 1, rivalry: clamp(p.rivalry + bump, 0, 100), dev: +Math.min(DEV_CAP, p.dev + DEV_PER_ROUND).toFixed(2) }
  })
  // v1.5.10: and every AI driver of the series progresses (see progressRivals)
  return progressRivals({ ...st, rivalRoster: roster }, series, myPos, order)
}

// ───────────────────────────── rival challenges

export type StakeKind = 'credits' | 'cosmetic' | 'reputation'
export interface Stake { kind: StakeKind; amount: number; item?: string }
export type ChallengeStatus = 'open' | 'accepted' | 'declined' | 'expired' | 'won' | 'lost' | 'void'
export interface RivalChallenge {
  id: string
  rivalId: string
  rivalName: string
  series: SeriesId
  createdAt: string
  expiresAt: string
  /** In-game day of the rival race. Monday to Thursday, never a championship weekend. */
  eventDay?: string
  format: ChallengeFormat
  track: PoolTrack
  /** Liam's garage car he must use (OwnedCar.uid) and its AC model id. */
  carUid: string
  carModel: string
  /** The rival's car: same class; the same model when installed. */
  rivalCar: { model: string; skin: string | null }
  conditions: { weather: string; timeMin: number }
  laps: number
  aiLevel: number
  aggression: number
  stake: Stake
  message: string
  status: ChallengeStatus
  result?: { won: boolean; fixture: boolean; at: string; detail: string }
  /** best-of-3: heat results so far (true = Liam won the heat), from AC results */
  heats?: boolean[]
}

export interface ChallengeContext {
  now: Date
  /** installed AC tracks the career knows about (already filtered to installed) */
  tracks: PoolTrack[]
  /** installed AC car folders → their skins */
  installedCars: { id: string; skins: string[] }[]
  /** AC folder for a garage car (OwnedCar) — undefined when the car has no installed AC version */
  acModelFor: (uid: string) => string | undefined
  /** series of an owned car */
  seriesFor: (uid: string) => SeriesId | undefined
  /** same-class installed car models for a series (see grid.ts classPool) */
  classPool: (series: SeriesId, carUid?: string) => string[]
  suggested: number
  /** weather folders installed (content/weather) */
  weathers: string[]
}

const TAUNTS: Record<ChallengeFormat, string[]> = {
  sprint: ['Fancy settling this one-on-one? {laps} laps at {track}. Bring the {car}.', 'You were lucky last time. {track}, {laps} laps, just us two.'],
  bo3: ['Best of three at {track}. Lose two and you buy the coffees.', 'Three short sprints at {track}. Let’s see who’s consistent.'],
  hotlap: ['Hotlap duel at {track}. One flying lap each — no excuses.', 'Put a time on the board at {track}. I’ll beat it.'],
  stage: ['Stage time-off on {track}. Clock starts when you do.', 'One stage, {track}. Fastest time takes it.'],
  minigrid: ['Small grid at {track}, {laps} laps. I’ve asked a couple of friends along.', 'Mini race at {track}. Don’t get lost in the pack.']
}

/** Stake within limits; FIXTURE never pays out (see settleChallenge). */
export function stakeFor(st: CareerState, p: RivalProfile, r: () => number): Stake {
  const cap = Math.min(WAGER_CAP, Math.floor(st.credits * WAGER_SHARE))
  if (cap >= WAGER_MIN && r() < 0.6) return { kind: 'credits', amount: Math.max(WAGER_MIN, Math.round((cap * (0.4 + r() * 0.6)) / 50) * 50) }
  return r() < 0.5 ? { kind: 'reputation', amount: 2 } : { kind: 'cosmetic', amount: 0, item: 'ti-giant-killer' }
}

/**
 * New challenges for today. Only eligible rivals (±band), only cars Liam owns with an installed AC version,
 * only installed tracks of a type the class races on, the rival in the same class (same model if installed).
 */
export function generateChallenges(st: CareerState, ctx: ChallengeContext): CareerState {
  if (!st.started) return st
  const open = (st.challenges ?? []).filter((c) => c.status === 'open' || c.status === 'accepted')
  if (open.length >= MAX_OPEN_CHALLENGES) return st
  const day = ctx.now.toISOString().slice(0, 10)
  if ((st.challenges ?? []).some((c) => c.createdAt.slice(0, 10) === day)) return st // at most one a day
  const r = rng(`challenge-${day}-${st.stats.races}`)
  // frequency scales with career stage: none before the first real race; then more often as races pile up
  const chance = st.stats.races === 0 ? 0 : clamp(0.25 + st.stats.races * 0.02, 0.25, 0.6)
  const roll = r()
  const level = playerLevel(st, ctx.suggested).level
  const cands: { p: RivalProfile; carUid: string; model: string; series: SeriesId; w: number }[] = []
  for (const car of st.cars) {
    const series = ctx.seriesFor(car.uid)
    const model = ctx.acModelFor(car.uid)
    if (!series || !model || !ctx.installedCars.some((c) => c.id === model)) continue
    for (const p of eligibleChallengers(rosterFor(st, series), level, ctx.suggested, `ch-${day}`)) {
      cands.push({ p, carUid: car.uid, model, series, w: 1 + p.rivalry / 25 + p.meetings / 10 })
    }
  }
  if (!cands.length) return st
  const boost = Math.max(...cands.map((c) => c.p.rivalry)) / 200
  if (roll > chance + boost) return st
  // weighted pick (rivalry & meetings raise the odds)
  const total = cands.reduce((a, c) => a + c.w, 0)
  let x = r() * total, pick = cands[0]
  for (const c of cands) { x -= c.w; if (x <= 0) { pick = c; break } }
  const ser = SERIES.find((s) => s.id === pick.series)!
  const okTypes = [...ser.trackTypes, ...ser.fallbackTypes]
  // v1.4.4: a rival can't call you out to Howdon Road in an F1 car — circuit-only classes get race circuits only
  const tracks = ctx.tracks.filter((t) => t.sim === 'ac' && seriesTypeFits(t, ser) && suitableForSeries(t, pick.series).ok)
  if (!tracks.length) return st
  const pref = tracks.filter((t) => pick.p.prefers.includes(t.type))
  const pool = pref.length ? pref : tracks
  const track = [...pool].sort((a, b) => a.key.localeCompare(b.key))[Math.floor(r() * pool.length)]
  const format: ChallengeFormat = ser.discipline === 'rally' ? (pick.p.format === 'hotlap' ? 'hotlap' : 'stage') : pick.p.format === 'stage' ? 'sprint' : pick.p.format
  const sameModel = ctx.installedCars.find((c) => c.id === pick.model)
  const classModels = ctx.classPool(pick.series, pick.carUid).filter((m) => ctx.installedCars.some((c) => c.id === m))
  const rivalModel = sameModel ? pick.model : classModels[0]
  if (!rivalModel) return st
  const skins = ctx.installedCars.find((c) => c.id === rivalModel)?.skins ?? []
  const playerSkin = st.cars.find((c) => c.uid === pick.carUid)?.activeSkin
  const rivalSkin = skins.filter((s) => s !== playerSkin)[Math.floor(r() * Math.max(1, skins.length - 1))] ?? skins[0] ?? null
  const weather = ctx.weathers.length ? ctx.weathers[Math.floor(r() * ctx.weathers.length)] : '3_clear'
  const laps = format === 'hotlap' || format === 'stage' ? 1 : format === 'bo3' ? 3 : format === 'minigrid' ? 8 : 5
  const eventId = `ch-${day}-${pick.p.id}`
  const stake = stakeFor(st, pick.p, r)
  const taunts = TAUNTS[format].filter((t) => pick.p.meetings > 0 || !/last time/.test(t)) // no "last time" before you've met
  const tpl = taunts[Math.floor(r() * taunts.length)]
  const carName = st.cars.find((c) => c.uid === pick.carUid)?.carId ?? 'car'
  const message = `${tpl.replace('{laps}', String(laps)).replace('{track}', track.name).replace('{car}', carName)}${stake.kind === 'credits' ? ` ${fmtCr(stake.amount)} says I win.` : stake.kind === 'reputation' ? ' Reputation on the line.' : ' Winner takes the “Giant Killer” title.'}`
  const [id, seq] = [`ch${(st.seq + 1).toString(36)}`, st.seq + 1]
  const ch: RivalChallenge = {
    id, rivalId: pick.p.id, rivalName: pick.p.name, series: pick.series, createdAt: ctx.now.toISOString(),
    expiresAt: new Date(ctx.now.getTime() + CHALLENGE_EXPIRY_DAYS * 86400000).toISOString(),
    format, track, carUid: pick.carUid, carModel: pick.model, rivalCar: { model: rivalModel, skin: rivalSkin },
    conditions: { weather, timeMin: 10 * 60 + Math.floor(r() * 7) * 60 }, laps,
    aiLevel: challengeAiLevel(pick.p, level, ctx.suggested, eventId), aggression: pick.p.aggression, stake, message, status: 'open',
    eventDay: challengeEventDay(st, day)
  }
  return { ...st, seq, challenges: [...(st.challenges ?? []), ch] }
}

/** Rival races sit on a free Monday–Thursday, never on a championship Friday–Sunday. */
export function challengeEventDay(st: CareerState, from: string): string {
  const taken = new Set<string>()
  for (const s of st.seasons) for (const r of s.rounds) {
    const sun = dayOf(r.date)
    if (weekdayUtc(sun) === 0) { taken.add(practiceDay(sun)); taken.add(addDays(sun, -1)); taken.add(sun) }
  }
  for (const c of st.cup?.seasons ?? []) for (const r of c.rounds) taken.add(dayOf(r.date))
  for (const c of st.challenges ?? []) if (c.eventDay && (c.status === 'open' || c.status === 'accepted')) taken.add(c.eventDay)
  return nextWeekdayEvent(from, taken)
}

/** v1.4.4: open/accepted challenges whose track doesn't suit the car's class get a suitable track re-picked
 * (deterministically); with none available the challenge is voided with the reason. */
export function repickUnsuitableChallenges(st: CareerState, tracks: PoolTrack[]): { state: CareerState; changed: { id: string; from: string; to: string | null; reason: string }[] } {
  const changed: { id: string; from: string; to: string | null; reason: string }[] = []
  const list = (st.challenges ?? []).map((c) => {
    if (c.status !== 'open' && c.status !== 'accepted') return c
    const v = suitableForSeries(c.track, c.series)
    if (v.ok) return c
    const ser = SERIES.find((s) => s.id === c.series)!
    const okTypes = [...ser.trackTypes, ...ser.fallbackTypes]
    const cands = tracks.filter((t) => t.sim === 'ac' && seriesTypeFits(t, ser) && suitableForSeries(t, c.series).ok).sort((a, b) => a.key.localeCompare(b.key))
    const r = rng(`repick-${c.id}`)
    const paris = (isRetiredTrack(c.track) || isNorthTynesideTrack(c.track)) ? cands.filter((t) => isParisRaceRoute(t)) : []
    const pickFrom = paris.length ? paris : cands
    const to = pickFrom.length ? pickFrom[Math.floor(r() * pickFrom.length)] : null
    changed.push({ id: c.id, from: c.track.name, to: to?.name ?? null, reason: v.reason })
    if (!to) return { ...c, status: 'void' as const, message: `${c.message} (Voided: ${v.reason} No suitable installed circuit.)` }
    return { ...c, track: to, message: c.message.split(c.track.name).join(to.name) }
  })
  let out: CareerState = changed.length ? { ...st, challenges: list } : st
  // a voided accepted challenge hands the escrowed stake back
  for (const c of list) { const was = (st.challenges ?? []).find((x) => x.id === c.id); if (c.status === 'void' && was?.status === 'accepted' && c.stake.kind === 'credits') out = tx(out, c.stake.amount, 'wager', `Stake returned: challenge vs ${c.rivalName} voided (track unsuitable)`, `wager-void:${c.id}`) }
  return { state: out, changed }
}

const setCh = (st: CareerState, id: string, f: (c: RivalChallenge) => RivalChallenge): CareerState => ({ ...st, challenges: (st.challenges ?? []).map((c) => (c.id === id ? f(c) : c)) })
const getCh = (st: CareerState, id: string) => (st.challenges ?? []).find((c) => c.id === id) ?? fail('Challenge not found.')

/** Accept: a credit stake is held in escrow (debited now, returned or doubled on settle). */
export function acceptChallenge(st: CareerState, id: string, at = new Date().toISOString()): CareerState {
  const c = getCh(st, id)
  if (c.status !== 'open') fail('That challenge is no longer open.')
  if (new Date(at) > new Date(c.expiresAt)) fail('That challenge has expired.')
  if (!st.cars.some((x) => x.uid === c.carUid)) fail('You no longer own the car this challenge needs.')
  let s = st
  if (c.stake.kind === 'credits') {
    if (st.credits < c.stake.amount) fail(`You need ${fmtCr(c.stake.amount)} to match the stake.`)
    s = tx(s, -c.stake.amount, 'wager', `Stake held: challenge vs ${c.rivalName}`, `wager:${c.id}`, at)
  }
  return setCh({ ...s, reputation: s.reputation + REP_ACCEPT }, id, (x) => ({ ...x, status: 'accepted' }))
}
export function declineChallenge(st: CareerState, id: string): CareerState {
  const c = getCh(st, id)
  if (c.status !== 'open') fail('That challenge is no longer open.')
  return setCh({ ...st, reputation: st.reputation + REP_DECLINE }, id, (x) => ({ ...x, status: 'declined' }))
}
/** Open challenges past their expiry lapse (small reputation cost). Accepted-but-unraced ones are voided and the stake returned. */
export function expireChallenges(st: CareerState, now = new Date()): CareerState {
  let s = st
  for (const c of st.challenges ?? []) {
    if (new Date(c.expiresAt) > now) continue
    if (c.status === 'open') s = setCh({ ...s, reputation: s.reputation + REP_EXPIRE }, c.id, (x) => ({ ...x, status: 'expired' }))
    else if (c.status === 'accepted') {
      if (c.stake.kind === 'credits') s = tx(s, c.stake.amount, 'wager', `Stake returned: challenge vs ${c.rivalName} expired unraced`, `wager:${c.id}`, now.toISOString())
      s = setCh(s, c.id, (x) => ({ ...x, status: 'void' }))
    }
  }
  return s
}
/**
 * Settle an accepted challenge from a real result. A FIXTURE result never pays out: the stake is returned
 * and the head-to-head record is untouched.
 */
export function settleChallenge(st: CareerState, id: string, o: { won: boolean; fixture?: boolean; detail: string }, at = new Date().toISOString()): CareerState {
  const c = getCh(st, id)
  if (c.status !== 'accepted') fail('Accept the challenge before racing it.')
  let s = st
  if (o.fixture) {
    if (c.stake.kind === 'credits') s = tx(s, c.stake.amount, 'wager', `Stake returned (FIXTURE result): vs ${c.rivalName}`, `wager:${c.id}`, at)
    return setCh(s, id, (x) => ({ ...x, status: 'void', result: { won: o.won, fixture: true, at, detail: `FIXTURE — not paid. ${o.detail}` } }))
  }
  if (o.won) {
    if (c.stake.kind === 'credits') s = tx(s, c.stake.amount * 2, 'wager', `Challenge won vs ${c.rivalName}: stake + winnings`, `wager:${c.id}`, at)
    s = { ...s, reputation: s.reputation + REP_WIN + (c.stake.kind === 'reputation' ? c.stake.amount : 0) }
  } else {
    s = { ...s, reputation: s.reputation + REP_LOSS - (c.stake.kind === 'reputation' ? c.stake.amount : 0) }
  }
  s = { ...s, rivalRoster: (s.rivalRoster ?? []).map((p) => (p.id !== c.rivalId ? p : { ...p, meetings: p.meetings + 1, rivalry: clamp(p.rivalry + 15, 0, 100), h2h: { won: p.h2h.won + (o.won ? 1 : 0), lost: p.h2h.lost + (o.won ? 0 : 1) } })) }
  return setCh(s, id, (x) => ({ ...x, status: o.won ? 'won' : 'lost', result: { won: o.won, fixture: false, at, detail: o.detail } }))
}

/** Real (non-fixture) challenge facts for trophies/unlocks. */
export function challengeFacts(st: CareerState) {
  const real = (st.challenges ?? []).filter((c) => c.result && !c.result.fixture)
  const won = real.filter((c) => c.status === 'won')
  const byRival = new Map<string, number>()
  for (const c of won) byRival.set(c.rivalId, (byRival.get(c.rivalId) ?? 0) + 1)
  return { challengesRaced: real.length, challengesWon: won.length, bestVsOneRival: Math.max(0, ...byRival.values()), cosmeticStakesWon: won.filter((c) => c.stake.kind === 'cosmetic').length, rivalsBeaten: byRival.size }
}

export { RIVAL_NAMES }
