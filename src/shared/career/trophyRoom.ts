// Trophy Room (v1.5): Liam's Meshy 3D trophies on the career's real achievements, plus three award types for the
// extra models. Everything here is derived from real records only:
//  · achievements: the existing trophy UNLOCKS (careerFacts excludes FIXTURE rounds and fixture credits);
//  · regional championships: finished seasons won (P1 in the final standings) with at least one real, settled round;
//  · circuit awards: real (non-FIXTURE) round wins, one award per venue (repeat wins are counted on it);
//  · Car of the Month: the player's own recorded laps (demo/simulated sessions never count) — the car that beat one of
//    its own personal bests by the biggest margin in a finished calendar month.
// Nothing is stored: awards are recomputed from the save and the session files, so they can't drift from the data.
import { EVENT_TIERS, SERIES } from './catalog'
import type { CareerState, Round, Season } from './engine'
import { REGIONS, inferRegion, regionById, type RegionId } from './regions'
import { TROPHY_TIERS, UNLOCKS, isUnlocked, type CareerFacts, type Progress, type TrophyTier, type UnlockDef } from './unlocks'
import { ACHIEVEMENT_TROPHY_MODELS } from './trophyModels'
import { PODIUM_PLACES, PODIUM_TROPHIES, isPodiumPlace, type PodiumPlace } from './bundledTrophies'

export interface TrophyModelDef {
  /** trophy UNLOCKS id */
  id: string
  /** GLB in assets/trophies3d (null = no Meshy model yet; the replica image is shown instead) */
  file: string | null
  /** still in assets/trophies (studio render of the model, or the replica image) */
  still: string
  /** Liam's Meshy model name */
  meshy: string | null
  /** the real trophy the replica copies */
  replicaOf: string | null
  look: string
  /** Wikimedia Commons reference photo the replica image was made from */
  refPage: string | null; refAuthor: string | null; refLicence: string | null
  /** v1.5.42: Liam's own full-detail model bundled in resources/trophies (apexaward://), not part of the Trophy Pack install; no real-trophy reference (replicaOf/ref* null) */
  bundled?: boolean
}

export const TROPHY_PERSONAL_USE = 'A replica of a real motorsport trophy: 3D model made by Liam Gate in Meshy from a reference image of the real trophy. The design belongs to its owners; not affiliated with or endorsed by them.'
export const trophyModelFor = (id: string): TrophyModelDef | undefined => ACHIEVEMENT_TROPHY_MODELS.find((m) => m.id === id)

// ───────────────────────────── extra award models

export type AwardKind = 'region' | 'circuit' | 'month' | 'cup' | 'podium'
export type PodiumModelKey = 'podium-1st' | 'podium-2nd' | 'podium-3rd'
export type AwardModelKey = 'region-british' | 'region-european' | 'region-international' | 'circuit' | 'month'
export interface AwardModelDef { key: AwardModelKey | PodiumModelKey; file: string; still: string; meshy: string; name: string; look: string; credit: string }
const MESHY_AWARD = (model: string, extra = '') => `3D model made by Liam Gate in Meshy (${model}).${extra}`
export const AWARD_MODELS: Record<AwardModelKey, AwardModelDef> = {
  'region-british': { key: 'region-british', file: 'award_british-lion.glb', still: 'award_british-lion.webp', meshy: 'Meshy_AI_Lion_Shield_Globe_Trophy_20261203', name: 'British Championship trophy', look: 'Gold globe over a Union Flag shield held by a lion', credit: MESHY_AWARD('Lion Shield Globe Trophy') },
  'region-european': { key: 'region-european', file: 'award_european-winged-victory.glb', still: 'award_european-winged-victory.webp', meshy: 'Meshy_AI_Winged_Victory_Trophy_20261128', name: 'European Championship trophy', look: 'Gilt winged Victory on a red-and-gold column', credit: MESHY_AWARD('Winged Victory Trophy') },
  'region-international': { key: 'region-international', file: 'award_international-piston-cup.glb', still: 'award_international-piston-cup.webp', meshy: 'Meshy_AI_Piston_Cup_Trophy_3D_20261203', name: 'International Series trophy', look: 'The big one: a gold-and-chrome piston-and-engine cup', credit: MESHY_AWARD('Piston Cup Trophy', ' The Piston Cup design comes from Disney/Pixar’s Cars films; Disney/Pixar own it.') },
  circuit: { key: 'circuit', file: 'award_circuit-victory.glb', still: 'award_circuit-victory.webp', meshy: 'Meshy_AI_Victory_Trophy_20260719', name: 'Circuit winner’s cup', look: 'Gold cup with a winner’s ribbon', credit: MESHY_AWARD('Victory Trophy') },
  month: { key: 'month', file: 'award_car-of-the-month.glb', still: 'award_car-of-the-month.webp', meshy: 'Meshy_AI_Vehicle_Of_The_Month_Trophy_20261129', name: 'Car of the Month award', look: 'Gold shield and star on silver flag points, with a “Vehicle of the Month” plate', credit: MESHY_AWARD('Vehicle Of The Month Trophy') }
}
/** Home and regional titles use the regional trophy. Europe and International keep their own. */
export const regionModel = (r: RegionId): AwardModelDef => AWARD_MODELS[r === 'international' ? 'region-international' : r === 'european' ? 'region-european' : 'region-british']

export interface Award {
  id: string; kind: AwardKind; name: string; detail: string; event: string; at: string; model: AwardModelDef
  /** circuit awards: wins at this venue; regional: titles in this region so far (including this one) */
  count?: number
  region?: RegionId; trackKey?: string; month?: string; seasonId?: string
  /** Clubman Cup awards: the award id (clubman-cup/<series>/<kind>) */
  awardId?: string
}

export const AWARD_RULES: Record<AwardKind, { title: string; rule: string }> = {
  region: { title: 'Regional championships', rule: 'Win a season (P1 in the final standings). Your home region keeps the regional trophy, Europe keeps the European trophy, and the International Series keeps its own. One trophy per title, from real, settled rounds only.' },
  circuit: { title: 'Circuit winners', rule: 'Win a career round at a circuit or stage road (real results only, never FIXTURE). One cup per venue; more wins there are counted on the plinth.' },
  cup: { title: 'Clubman Cup awards', rule: 'Earned in the invite-only Clubman Cup (one-make, beside a Clubman season): champion, runner-up or third in the cup standings, a cup round win, or a perfect cup season. Real Assetto Corsa results only; repeat awards are counted on the plinth.' },
  podium: { title: 'Podium trophies', rule: 'Finish a career race or rally round in the top three (real, settled results only, never FIXTURE). 1st, 2nd and 3rd place each have their own trophy; more finishes in that place are counted on the plinth.' },
  month: { title: 'Car of the Month', rule: 'At the end of each calendar month, the car you drove that beat its own personal best on a track by the biggest margin that month wins. It needs a previous best on that car and track, so a first visit can’t win; simulated sessions never count.' }
}

const realRounds = (s: Season) => s.rounds.filter((r) => r.status === 'done' && !!r.result && !r.result.fixture)
/** When a round was actually settled (race or last stage), else its calendar date. */
export const settledAt = (r: Round): string => r.race?.at ?? r.stages?.[r.stages.length - 1]?.at ?? r.date
const seriesName = (st: CareerState, id: string) => st.seriesNames?.[id as keyof typeof st.seriesNames] ?? SERIES.find((x) => x.id === id)?.name ?? id
const byAt = (a: { at: string }, b: { at: string }) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)

/** One trophy per regional title: a finished season won outright that has at least one real, settled round. */
export function regionalAwards(st: CareerState): Award[] {
  const won = st.seasons.filter((s) => s.done && s.finalPosition === 1 && realRounds(s).length > 0)
  const out = won.map((s) => {
    const region = (s.region && regionById(s.region) ? s.region : inferRegion(s.rounds)) as RegionId
    const def = regionById(region)!
    const last = realRounds(s).map(settledAt).sort().pop()!
    return { id: `aw-region-${s.id}`, kind: 'region' as const, name: `${def.name} — champion`, detail: `${seriesName(st, s.series)} · ${EVENT_TIERS[s.tier - 1]?.name ?? `Tier ${s.tier}`} tier`, event: `Season ${s.number}: ${realRounds(s).length} of ${s.rounds.length} rounds raced, ${s.points} points`, at: last, model: regionModel(region), region, seasonId: s.id }
  }).sort(byAt)
  const seen = new Map<RegionId, number>()
  return out.map((a) => { const n = (seen.get(a.region!) ?? 0) + 1; seen.set(a.region!, n); return { ...a, count: n } })
}

/** One cup per venue at which a real round was won; repeat wins add to its count. */
export function circuitAwards(st: CareerState): Award[] {
  const wins = st.seasons.flatMap((s) => realRounds(s).filter((r) => r.result!.position === 1).map((r) => ({ s, r, at: settledAt(r) }))).sort(byAt)
  const map = new Map<string, Award>()
  for (const { s, r, at } of wins) {
    const key = r.track.key || r.track.name
    const have = map.get(key)
    if (have) { have.count = (have.count ?? 1) + 1; continue }
    map.set(key, { id: `aw-circuit-${key}`, kind: 'circuit', name: `${r.track.name} — winner`, detail: `${seriesName(st, s.series)} · ${r.result!.basis === 'ac-result' ? 'Assetto Corsa result' : 'vs pace targets'}`, event: `Season ${s.number}, round ${r.index}`, at, model: AWARD_MODELS.circuit, trackKey: key, count: 1 })
  }
  return [...map.values()]
}

// ───────────────────────────── podium trophies (v1.5.42)

/** Liam's bundled 1st / 2nd / 3rd place trophies as award models (full detail in resources/trophies). */
export const PODIUM_MODELS: Record<PodiumPlace, AwardModelDef> = Object.fromEntries(PODIUM_PLACES.map((p) => {
  const t = PODIUM_TROPHIES[p]
  return [p, { key: t.id as PodiumModelKey, file: t.file, still: t.still, meshy: t.meshy, name: t.name, look: t.look, credit: t.credit }]
})) as unknown as Record<PodiumPlace, AwardModelDef>
const PLACE_LABEL: Record<PodiumPlace, string> = { 1: '1st place', 2: '2nd place', 3: '3rd place' }
/** One podium trophy per place (1st, 2nd, 3rd) reached in a real, settled round; more finishes there add to its count. */
export function podiumAwards(st: CareerState): Award[] {
  const hits = st.seasons.flatMap((s) => realRounds(s).filter((r) => isPodiumPlace(r.result!.position)).map((r) => ({ s, r, at: settledAt(r) }))).sort(byAt)
  const map = new Map<PodiumPlace, Award>()
  for (const { s, r, at } of hits) {
    const p = r.result!.position as PodiumPlace
    const ev = `Season ${s.number}, round ${r.index} at ${r.track.name}`
    const have = map.get(p)
    if (have) { have.count = (have.count ?? 1) + 1; have.at = at; have.event = ev; continue }
    map.set(p, { id: `aw-podium-${p}`, kind: 'podium', name: `${PLACE_LABEL[p]} trophy`, detail: `${seriesName(st, s.series)} · ${r.result!.basis === 'ac-result' ? 'Assetto Corsa result' : 'vs pace targets'}`, event: ev, at, model: PODIUM_MODELS[p], count: 1 })
  }
  return PODIUM_PLACES.flatMap((p) => (map.has(p) ? [map.get(p)!] : []))
}

// v1.5.43 (t571u): podium trophy counts per event tier (Clubman, Intermediate, …), for the ×2, ×3, … badge on the podium celebration.
export interface PodiumTierCount { key: string; label: string; count: number }
const tierKeyOf = (tier: number) => 'tier-' + tier
const tierLabelOf = (tier: number) => { const t = EVENT_TIERS[tier - 1]; return t ? 'Tier ' + tier + ' · ' + t.name : 'Tier ' + tier }
/** Real, settled finishes in `place`, per event tier: career seasons by their tier, Clubman Cup rounds as their own "Clubman Cup" tier. */
export function podiumTierCounts(st: CareerState, place: PodiumPlace): PodiumTierCount[] {
  const map = new Map<string, PodiumTierCount>()
  const bump = (key: string, label: string) => { const h = map.get(key); if (h) h.count++; else map.set(key, { key, label, count: 1 }) }
  for (const s of st.seasons) for (const r of realRounds(s)) if (r.result!.position === place) bump(tierKeyOf(s.tier), tierLabelOf(s.tier))
  for (const c of st.cup?.seasons ?? []) for (const r of realRounds(c as unknown as Season)) if (r.result!.position === place) bump('cup', 'Clubman Cup')
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key))
}
/** The tier of a round (season round or Clubman Cup round), or null when the round is unknown. */
export function podiumRoundTier(st: CareerState, roundId: string | null | undefined): { key: string; label: string } | null {
  if (!roundId) return null
  for (const s of st.seasons) if (s.rounds.some((r) => r.id === roundId)) return { key: tierKeyOf(s.tier), label: tierLabelOf(s.tier) }
  for (const c of st.cup?.seasons ?? []) if (c.rounds.some((r) => r.id === roundId)) return { key: 'cup', label: 'Clubman Cup' }
  return null
}
/**
 * How many times `place` was reached in the tier of `roundId` (the round just celebrated). Without a known round, the tier of the
 * latest real finish in that place. Also returns the tier label and the overall count across all tiers.
 */
export function podiumTierCountFor(st: CareerState, place: PodiumPlace, roundId?: string | null): { count: number; tier: string | null; total: number } {
  const counts = podiumTierCounts(st, place)
  const total = counts.reduce((a, c) => a + c.count, 0)
  let tier = podiumRoundTier(st, roundId)
  if (!tier) {
    const hits: { key: string; label: string; at: string }[] = []
    for (const s of st.seasons) for (const r of realRounds(s)) if (r.result!.position === place) hits.push({ key: tierKeyOf(s.tier), label: tierLabelOf(s.tier), at: settledAt(r) })
    for (const c of st.cup?.seasons ?? []) for (const r of realRounds(c as unknown as Season)) if (r.result!.position === place) hits.push({ key: 'cup', label: 'Clubman Cup', at: settledAt(r) })
    hits.sort((a, b) => a.at.localeCompare(b.at))
    tier = hits.at(-1) ?? null
  }
  if (!tier) return { count: 0, tier: null, total }
  return { count: counts.find((c) => c.key === tier!.key)?.count ?? 0, tier: tier.label, total }
}
/** "×2", "×3", … only from 2 upwards; null for a first (or no) win. */
export const podiumCountBadge = (count: number): string | null => (count >= 2 ? '×' + count : null)

// ───────────────────────────── Clubman Cup awards (release-demo integration)

/** Clubman Cup series and award kinds as stored on Trophy.award by cup.ts (clubman-cup/<series>/<kind>). */
const CUP_AWARD_RE = /^clubman-cup\/(hothatch|vwclub|touring)\/(champion|runner-up|third|round-win|perfect-season)$/
const SUPER_CUP_AWARD_RE = /^super-car-cup\/(national|european|international)\/(champion|runner-up|third|round-win|perfect-season)$/
const CUP_SERIES_LABEL: Record<string, string> = { hothatch: 'Hot Hatch Cup', vwclub: 'VW Club Cup', touring: 'Touring Cup' }
const CUP_KIND_LABEL: Record<string, string> = { champion: 'champion', 'runner-up': 'runner-up', third: 'third place', 'round-win': 'round winner', 'perfect-season': 'perfect season' }
const CUP_KIND_ORDER = ['perfect-season', 'champion', 'runner-up', 'third', 'round-win']
/** One award per Clubman Cup award id earned (from the career's trophies); repeats add to its count. Shown with the existing Meshy victory cup. */
export function cupAwards(st: CareerState): Award[] {
  const map = new Map<string, Award>()
  for (const t of [...(st.trophies ?? [])].sort(byAt)) {
    const m = t.award ? CUP_AWARD_RE.exec(t.award) : null
    const sm = !m && t.award ? SUPER_CUP_AWARD_RE.exec(t.award) : null
    if (!m && !sm) continue
    const have = map.get(t.award!)
    if (have) { have.count = (have.count ?? 1) + 1; have.at = t.at; have.event = t.title; continue }
    if (sm) { map.set(t.award!, { id: `aw-supercup-${sm[1]}-${sm[2]}`, kind: 'cup', name: `${sm[1][0].toUpperCase()}${sm[1].slice(1)} Super Car Cup — ${CUP_KIND_LABEL[sm[2]]}`, detail: t.detail, event: t.title, at: t.at, model: AWARD_MODELS.circuit, count: 1, seasonId: t.seasonId, awardId: t.award }); continue }
    map.set(t.award!, { id: `aw-cup-${m![1]}-${m![2]}`, kind: 'cup', name: `${CUP_SERIES_LABEL[m![1]]} — ${CUP_KIND_LABEL[m![2]]}`, detail: t.detail, event: t.title, at: t.at, model: AWARD_MODELS.circuit, count: 1, seasonId: t.seasonId, awardId: t.award })
  }
  return [...map.values()].sort((a, b) => CUP_KIND_ORDER.indexOf(a.awardId!.split('/')[2]) - CUP_KIND_ORDER.indexOf(b.awardId!.split('/')[2]) || byAt(a, b))
}

// ───────────────────────────── Car of the Month (recorded laps)

export interface LapLike { time: number; valid: boolean; kind?: 'timed' | 'out' | 'in'; timing?: 'official' | 'estimated' | 'unreliable' }
export interface SessionLike { id: string; sim?: string; car: string; track: string; trackKey?: string; date: string; demo?: boolean; laps: LapLike[] }
/** A lap that can stand as a best: valid, timed (not an out/in lap) and not flagged unreliable. */
export const lapCounts = (l: LapLike) => l.valid && Number.isFinite(l.time) && l.time > 0 && l.kind !== 'out' && l.kind !== 'in' && l.timing !== 'unreliable'
export const monthKey = (iso: string) => new Date(iso).toISOString().slice(0, 7)
export const monthLabel = (key: string) => new Date(`${key}-01T12:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
export function fmtLapTime(t: number): string { const m = Math.floor(t / 60); const s = t - m * 60; return m ? `${m}:${s.toFixed(3).padStart(6, '0')}` : s.toFixed(3) }
/** "ks_mazda_mx5_cup" → "Mazda Mx5 Cup" (Assetto Corsa car folders), names with spaces kept as they are. */
const ACRONYMS = new Set(['bmw', 'amg', 'gt', 'gtr', 'gte', 'gts', 'rsr', 'sls', 'lms', 'dtm', 'wrc', 'vw', 'ktm', 'rs', 'sti', 'tcr', 'f1', 'gp'])
export function carLabel(car: string): string {
  if (/\s/.test(car.trim())) return car.trim()
  return car.replace(/^ks_|^rss_|^vrc_|^urd_/i, '').split(/[_-]+/).filter(Boolean).map((w) => ((/\d/.test(w) && w.length <= 4) || ACRONYMS.has(w.toLowerCase()) ? w.toUpperCase() : w[0]!.toUpperCase() + w.slice(1))).join(' ')
}

/** "s2s_howdon_road_north_3d406fd3" → "Howdon Road North" (AC track folders); names with spaces kept as they are. */
export function trackLabel(track: string): string {
  if (/\s/.test(track.trim())) return track.trim()
  return carLabel(track.replace(/_[0-9a-f]{8}$/i, '').replace(/^(ks|s2s|rt|vrc|lilski|acu)_/i, ''))
}

interface Hit { combo: string; car: string; track: string; time: number; at: string; session: string }
function lapHits(sessions: SessionLike[]): Hit[] {
  const out: Hit[] = []
  for (const s of sessions) {
    if (s.demo || s.sim === 'demo') continue
    const combo = `${s.sim ?? ''}|${s.trackKey ?? s.track}|${s.car}`
    for (const l of s.laps ?? []) if (lapCounts(l)) out.push({ combo, car: s.car, track: s.track, time: l.time, at: s.date, session: s.id })
  }
  return out
}

/** The month's winner: biggest % gain on a personal best that existed before the month started. */
function monthWinner(hits: Hit[], key: string) {
  const start = `${key}-01T00:00:00.000Z`
  let best: { h: Hit; prior: number; gain: number } | null = null
  const combos = new Set(hits.filter((h) => monthKey(h.at) === key).map((h) => h.combo))
  for (const c of combos) {
    const prior = Math.min(...hits.filter((h) => h.combo === c && h.at < start).map((h) => h.time))
    if (!Number.isFinite(prior)) continue
    const inMonth = hits.filter((h) => h.combo === c && monthKey(h.at) === key).sort((a, b) => a.time - b.time || (a.at < b.at ? -1 : 1))[0]!
    if (inMonth.time >= prior) continue
    const gain = (prior - inMonth.time) / prior
    if (!best || gain > best.gain) best = { h: inMonth, prior, gain }
  }
  return best
}
const toAward = (key: string, w: NonNullable<ReturnType<typeof monthWinner>>, provisional = false): Award => ({
  id: `aw-month-${key}`, kind: 'month', month: key, at: w.h.at, model: AWARD_MODELS.month,
  name: `Car of the Month — ${monthLabel(key)}${provisional ? ' (so far)' : ''}`,
  detail: `${carLabel(w.h.car)} at ${trackLabel(w.h.track)}`,
  event: `${fmtLapTime(w.h.time)}, ${(w.prior - w.h.time).toFixed(3)} s under your previous best of ${fmtLapTime(w.prior)}`
})

/** Awards for finished calendar months only (UTC months); the current month is shown separately as provisional. */
export function monthlyAwards(sessions: SessionLike[], now = new Date()): Award[] {
  const hits = lapHits(sessions)
  const cur = monthKey(now.toISOString())
  const keys = [...new Set(hits.map((h) => monthKey(h.at)))].filter((k) => k < cur).sort()
  return keys.map((k) => { const w = monthWinner(hits, k); return w ? toAward(k, w) : null }).filter((a): a is Award => !!a)
}
export function monthLeader(sessions: SessionLike[], now = new Date()): Award | null {
  const hits = lapHits(sessions); const cur = monthKey(now.toISOString())
  const w = monthWinner(hits.filter((h) => h.at <= now.toISOString()), cur)
  return w ? toAward(cur, w, true) : null
}

export interface AwardSummary { region: Award[]; circuit: Award[]; month: Award[]; monthSoFar: Award | null; cup: Award[]; podium: Award[] }
export function awardSummary(st: CareerState, sessions: SessionLike[], now = new Date()): AwardSummary {
  return { region: regionalAwards(st), circuit: circuitAwards(st), month: monthlyAwards(sessions, now), monthSoFar: monthLeader(sessions, now), cup: cupAwards(st), podium: podiumAwards(st) }
}

// ───────────────────────────── achievements in the room

export interface RoomTrophy { def: UnlockDef; model: TrophyModelDef | undefined; earned: boolean; at?: string; event?: string; progress: Progress }
/** What the trophy was earned at: the licence bought, else the last real round settled by the unlock time. */
export function eventFor(st: CareerState, def: UnlockDef, at: string): string {
  if (def.id === 'tr-licence' || def.id === 'tr-international') {
    const l = st.ledger.filter((e) => e.kind === 'licence' && e.at <= at).pop()
    if (l) return `${l.label} bought`
  }
  const rounds = st.seasons.flatMap((s) => realRounds(s).map((r) => ({ s, r, at: settledAt(r) }))).filter((x) => x.at <= at).sort(byAt)
  const last = rounds[rounds.length - 1]
  if (!last) return 'Career milestone'
  return `Season ${last.s.number}, round ${last.r.index} at ${last.r.track.name} (P${last.r.result!.position})`
}
export function roomTrophies(st: CareerState, facts: CareerFacts): RoomTrophy[] {
  return TROPHY_TIERS.flatMap((tier: TrophyTier) => UNLOCKS.filter((u) => u.kind === 'trophy' && u.tier === tier)).map((def) => {
    const rec = st.unlocked.find((u) => u.id === def.id)
    const earned = isUnlocked(st, def.id)
    return { def, model: trophyModelFor(def.id), earned, at: rec?.at, event: earned && rec ? eventFor(st, def, rec.at) : undefined, progress: def.progress(facts) }
  })
}

// ───────────────────────────── collectibles
// v1.5.40: the figures are rare career achievements with their own Collectibles Room (collectibles.ts).
export { COLLECTIBLES, COLLECTIBLES_PERSONAL_USE, RARITY_COLOUR, RARITY_LABEL, RARITY_ORDER, collectibleById, collectibleModelUrl, collectibleStatus, isCollectibleId, rareFacts, type CollectibleDef, type CollectibleRarity, type CollectibleStatus, type RareFacts } from './collectibles'

export const REGION_IDS = REGIONS.map((r) => r.id)
