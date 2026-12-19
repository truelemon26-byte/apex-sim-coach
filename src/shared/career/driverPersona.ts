// v1.5.7 AI driver personalities + promotion with the player (request: "each driver in the racing leagues should have there own style
// aggression type skill level etc. As i progress through the ranks some top level Ai drivers should progress with me.").
//
// Every rival (rivals.ts RivalProfile) gets a persistent persona: a driving style with real strengths and weaknesses, an aggression
// type, a skill rating and a consistency rating. The persona is seeded by the driver's NAME, so the same driver keeps the same
// character when they move up to another series with the player.
//
// The aggression type is read from the rival's own AI_AGGRESSION rating (0..100), so the label always matches what goes into
// race.ini: that rating is still mapped into the safe 1.5.5 braking band by aiBraking.ts (25..55, lower on roads / light cars).
//
// Promotion: at the end of a season with real (non-fixture) rounds, the top PROMOTE_COUNT AI drivers in the championship are promoted
// alongside the player. They are remembered in CareerState.promotedDrivers with their season-by-season history, their head-to-head
// record against the player (race finishes) and the rivalry, announced in the inbox / paddock news, and put on the grid of the
// player's next season (as front-runners, with their persona, rivalry and head-to-head carried over).
import { SERIES, type SeriesId } from './catalog'
import { news, rng, type CareerState, type Season } from './engine'
import { progressOf, racecraftAggression, progressSeasonEnd, type RivalProfile, type RivalProgress } from './rivals'

export type DrivingStyle = 'late-braker' | 'smooth-apex' | 'trail-braker' | 'slipstream-hunter' | 'wet-specialist' | 'qualifier' | 'tyre-whisperer'
export type AggressionType = 'clean' | 'defensive' | 'calculated' | 'opportunistic' | 'relentless'
export type SkillTier = 'Rookie' | 'Club' | 'National' | 'Pro' | 'Elite'

export const STYLE_INFO: Record<DrivingStyle, { label: string; strengths: string[]; weaknesses: string[]; tell: string }> = {
  'late-braker': { label: 'Late Braker', strengths: ['Braking zones', 'Lunges into hairpins'], weaknesses: ['Front tyre wear', 'Fast sweepers'], tell: 'brakes later than anyone and dives up the inside' },
  'smooth-apex': { label: 'Smooth Apex', strengths: ['Fast sweepers', 'Lap-to-lap consistency'], weaknesses: ['Wheel-to-wheel defence'], tell: 'carries speed through the quick stuff and never wastes a lap' },
  'trail-braker': { label: 'Trail-Braker', strengths: ['Corner entry', 'Slow corners'], weaknesses: ['Kerb strikes', 'Bumpy braking zones'], tell: 'trails the brake deep into the apex and rotates the car early' },
  'slipstream-hunter': { label: 'Slipstream Hunter', strengths: ['Long straights', 'Race starts'], weaknesses: ['One-lap pace'], tell: 'sits in your tow and pulls out at the end of the straight' },
  'wet-specialist': { label: 'Wet Specialist', strengths: ['Changing grip', 'Car control'], weaknesses: ['Dry outright pace'], tell: 'finds grip where nobody else can when it gets greasy' },
  qualifier: { label: 'Qualifier', strengths: ['One-lap pace', 'Clean air'], weaknesses: ['Race-pace drop-off', 'Pressure from behind'], tell: 'is lightning over one lap and starts at the sharp end' },
  'tyre-whisperer': { label: 'Tyre Whisperer', strengths: ['Long stints', 'Late-race pace'], weaknesses: ['Out-laps', 'Cold tyres'], tell: 'looks after the tyres and comes alive in the last third of a race' }
}
export const DRIVING_STYLES = Object.keys(STYLE_INFO) as DrivingStyle[]
/** Pace offset so the styles are not all the same car. Small on purpose: the band decides who is faster. */
export const STYLE_PACE: Record<DrivingStyle, number> = {
  'late-braker': 1, 'trail-braker': 1, qualifier: 1, 'slipstream-hunter': 0, 'smooth-apex': 0, 'tyre-whisperer': 0, 'wet-specialist': -1,
}
/** Aggression offset so a late-braker is not the same driver as a smooth-apex. Applied before the braking map. */
export const STYLE_AGGRESSION: Record<DrivingStyle, number> = {
  'late-braker': 16, 'trail-braker': 8, 'slipstream-hunter': 6, 'wet-specialist': -4, qualifier: -8, 'tyre-whisperer': -6, 'smooth-apex': -12,
}
export const AGGRESSION_INFO: Record<AggressionType, { label: string; note: string; from: number }> = {
  clean: { label: 'Clean', note: 'gives racing room and never forces a move', from: 0 },
  defensive: { label: 'Defensive', note: 'covers the inside and makes you work for every pass', from: 22 },
  calculated: { label: 'Calculated', note: 'picks the move that sticks and waits for it', from: 34 },
  opportunistic: { label: 'Opportunistic', note: 'pounces on any mistake or lock-up', from: 48 },
  relentless: { label: 'Relentless', note: 'attacks every corner, every lap', from: 62 }
}
/** The aggression type of an AI_AGGRESSION rating (0..100). */
export function aggressionTypeOf(aggression: number): AggressionType {
  const a = Number.isFinite(aggression) ? aggression : 30
  return a >= 62 ? 'relentless' : a >= 48 ? 'opportunistic' : a >= 34 ? 'calculated' : a >= 22 ? 'defensive' : 'clean'
}

export interface DriverPersona { style: DrivingStyle; aggressionType: AggressionType; skill: number; skillTier: SkillTier; consistency: number; strengths: string[]; weaknesses: string[]; bio: string }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
export const skillTierOf = (skill: number): SkillTier => (skill >= 86 ? 'Elite' : skill >= 74 ? 'Pro' : skill >= 62 ? 'National' : skill >= 50 ? 'Club' : 'Rookie')

/** The persona of a rival. Style and consistency are seeded by the driver's name; aggression and skill come from their AI ratings. */
export function personaOf(p: Pick<RivalProfile, 'name' | 'aggression' | 'delta' | 'dev' | 'band'> & Partial<Pick<RivalProfile, 'prog'>>): DriverPersona {
  const r = rng(`persona|${p.name}`)
  const style = DRIVING_STYLES[Math.floor(r() * DRIVING_STYLES.length)]
  const consistency = Math.round(clamp(58 + r() * 34 + (p.band === 'front' ? 4 : p.band === 'back' ? -6 : 0) + (style === 'smooth-apex' || style === 'tyre-whisperer' ? 5 : style === 'late-braker' ? -4 : 0), 30, 99))
  // v1.5.10: progression (rivals.ts progressOf) raises skill and consistency over time; aggression type includes racecraft growth
  const g = progressOf(p)
  const skill = Math.round(clamp(66 + p.delta * 4 + p.dev * 3 + g.pace * 3, 30, 99))
  const consistency2 = Math.round(clamp(consistency + g.consistency, 30, 99))
  const aggressionType = aggressionTypeOf(p.aggression + racecraftAggression(p))
  const s = STYLE_INFO[style]
  const bio = `${p.name.split(' ')[0]} ${s.tell}. ${AGGRESSION_INFO[aggressionType].label} in traffic: ${AGGRESSION_INFO[aggressionType].note}.`
  return { style, aggressionType, skill, skillTier: skillTierOf(skill), consistency: consistency2, strengths: s.strengths, weaknesses: s.weaknesses, bio }
}

// ───────────────────────── promotion through the ranks

export const PROMOTE_COUNT = 3
/** How many promoted drivers follow the player at once (the strongest are kept). */
export const MAX_FOLLOWERS = 6

export interface PromotedSeason { season: number; series: SeriesId; tier: number; position: number; points: number }
export interface PromotedDriver {
  name: string
  /** where they were promoted from (the latest promotion) */
  fromSeries: SeriesId
  lastTier: number
  history: PromotedSeason[]
  promotions: number
  seasonsWithPlayer: number
  /** race finishes against the player: ahead = the player finished ahead of them */
  h2h: { ahead: number; behind: number }
  rivalry: number
  aggression: number
  active: boolean
  promotedAt: string
  /** set when they drop out of the player's path */
  leftAt?: string
  /** v1.5.10: their progression, carried into the next series with the player */
  prog?: RivalProgress
}

/** Race head-to-head for every rival in a season, from the settled real rounds (positions from AC or vs pace targets). */
export function seasonHeadToHead(season: Season): Map<string, { ahead: number; behind: number }> {
  const out = new Map<string, { ahead: number; behind: number }>()
  for (const r of season.rounds) {
    if (r.status !== 'done' || !r.result || r.result.fixture || r.result.dnf) continue
    for (const rr of r.rivalResults ?? []) {
      const rv = season.rivals.find((x) => x.id === rr.id)
      if (!rv) continue
      const h = out.get(rv.name) ?? { ahead: 0, behind: 0 }
      if (r.result.position < rr.position) h.ahead++
      else h.behind++
      out.set(rv.name, h)
    }
  }
  return out
}

/** End of season: the top PROMOTE_COUNT AI drivers move up with the player; followers outside the top 7 stay behind. */
export function promoteDrivers(st: CareerState, season: Season, table: { id: string; name: string; points: number }[], at = new Date().toISOString()): CareerState {
  const settled = season.rounds.some((r) => r.status === 'done' && r.result && !r.result.fixture)
  if (!settled) return st
  st = progressSeasonEnd(st, season.series, table)
  const ai = table.filter((x) => x.id !== 'me')
  const top = ai.slice(0, PROMOTE_COUNT)
  const h2h = seasonHeadToHead(season)
  const list = [...(st.promotedDrivers ?? [])]
  const posOf = (name: string) => table.findIndex((x) => x.name === name) + 1
  const profile = (name: string) => (st.rivalRoster ?? []).find((p) => p.series === season.series && p.name === name)
  const promotedNow: string[] = [], leaving: string[] = []
  for (const row of ai) {
    const isTop = top.some((t) => t.name === row.name)
    const idx = list.findIndex((d) => d.name === row.name)
    if (!isTop && idx < 0) continue
    const rec: PromotedSeason = { season: season.number, series: season.series, tier: season.tier, position: posOf(row.name), points: row.points }
    const hh = h2h.get(row.name) ?? { ahead: 0, behind: 0 }
    const p = profile(row.name)
    const prev = idx >= 0 ? list[idx] : null
    const stays = !!prev?.active && rec.position <= 7
    const next: PromotedDriver = {
      name: row.name, fromSeries: season.series, lastTier: season.tier,
      history: [...(prev?.history ?? []).filter((h) => h.season !== season.number), rec],
      promotions: (prev?.promotions ?? 0) + (isTop ? 1 : 0),
      seasonsWithPlayer: (prev?.seasonsWithPlayer ?? 0) + 1,
      h2h: { ahead: (prev?.h2h.ahead ?? 0) + hh.ahead, behind: (prev?.h2h.behind ?? 0) + hh.behind },
      rivalry: Math.max(prev?.rivalry ?? 0, p?.rivalry ?? 0), aggression: p?.aggression ?? prev?.aggression ?? 35,
      active: isTop || stays, promotedAt: isTop ? at : prev?.promotedAt ?? at, ...(p?.prog || prev?.prog ? { prog: p?.prog ?? prev?.prog } : {}),
      ...(!isTop && prev?.active && !stays ? { leftAt: at } : {})
    }
    if (isTop) promotedNow.push(row.name)
    else if (prev?.active && !next.active) leaving.push(row.name)
    if (idx >= 0) list[idx] = next
    else list.push(next)
  }
  // only the strongest MAX_FOLLOWERS stay active
  const active = list.filter((d) => d.active).sort((a, b) => (a.history.at(-1)?.position ?? 99) - (b.history.at(-1)?.position ?? 99) || b.promotions - a.promotions)
  for (const d of active.slice(MAX_FOLLOWERS)) { d.active = false; d.leftAt = at; leaving.push(d.name) }
  let s: CareerState = { ...st, promotedDrivers: list }
  const ser = st.seriesNames[season.series] ?? SERIES.find((x) => x.id === season.series)?.name ?? season.series
  if (promotedNow.length) s = news(s, 'season', `Promotion: ${promotedNow.map((n) => `${n} (P${posOf(n)})`).join(', ')} move up the ranks with you after Season ${season.number} of the ${ser}. Expect them on your grid next season.`, undefined, at)
  if (leaving.length) s = news(s, 'info', `${leaving.join(', ')} ${leaving.length > 1 ? 'stay' : 'stays'} behind after Season ${season.number}: not quick enough to keep up with you.`, undefined, at)
  return s
}

/** Promoted drivers who join the player's next season at this tier (they never drop down a tier with the player). */
export function followersFor(st: Pick<CareerState, 'promotedDrivers'>, tier: number): PromotedDriver[] {
  return (st.promotedDrivers ?? []).filter((d) => d.active && tier >= d.lastTier).slice(0, MAX_FOLLOWERS)
}

/**
 * After ensureRoster for the new season: each follower's profile in the new series keeps their aggression (so the same aggression
 * type), rivalry and head-to-head, and starts as a front-runner with a little development: they earned the promotion.
 */
export function carryFollowers(st: CareerState, series: SeriesId, names: string[]): CareerState {
  const fol = (st.promotedDrivers ?? []).filter((d) => d.active && names.includes(d.name))
  if (!fol.length) return st
  const roster = (st.rivalRoster ?? []).map((p) => {
    if (p.series !== series) return p
    const d = fol.find((x) => x.name === p.name)
    if (!d) return p
    const pg = d.prog && (!p.prog || d.prog.pace > p.prog.pace) ? { prog: { ...d.prog, seasonStart: d.prog.pace } } : {}
    return { ...p, ...pg, aggression: d.aggression, band: 'front' as const, delta: Math.max(p.delta, 2.5), dev: Math.min(3, Math.max(p.dev, 0.5 * d.promotions)), rivalry: Math.max(p.rivalry, d.rivalry), h2h: { won: Math.max(p.h2h.won, d.h2h.ahead), lost: Math.max(p.h2h.lost, d.h2h.behind) }, meetings: Math.max(p.meetings, d.h2h.ahead + d.h2h.behind) }
  })
  return { ...st, rivalRoster: roster }
}
export const promotedDriver = (st: Pick<CareerState, 'promotedDrivers'>, name: string) => (st.promotedDrivers ?? []).find((d) => d.name === name) ?? null
