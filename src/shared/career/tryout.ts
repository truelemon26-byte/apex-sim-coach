// v1.5.1 sponsor try-out: before a new career can buy a garage or a car, the driver does 5 laps of an easy
// stock circuit in a top-of-the-range stock hot hatch. The laps come only from real data (live AC telemetry,
// or AC's own race_out.json when AC closes). They are scored against a published lap-time reference and
// mapped to AC's AI_LEVEL / AI_AGGRESSION, which the career's later races use and adapt within bounds.
import { SPONSORS } from './catalog'
import { news, tx, type AiProfile, type CareerLap, type CareerState, type TryoutLapStat, type TryoutResult, type TryoutState } from './engine'
import type { LaunchSpec } from './acLaunch'
import { pickWeather, DEFAULT_TIME_MIN } from './careerLaunch'
import { AI_MAX, AI_MIN, FIELD_LEVEL_CAP } from './rivals'
import { STOCK_TRACKS, trackMatches } from './tracks'
import type { PoolTrack } from './tracks'
import type { SimId } from '../types'

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

/**
 * The try-out car and circuit.
 * - Car: Alfa Romeo Giulietta Quadrifoglio Verde (AC folder `alfa_romeo_giulietta_qv`). It is the top of the
 *   Giulietta range (1750 TBi, 235 PS), ships with the AC base game (acStock.ts AC_STOCK_BASE) and is the
 *   fastest stock-AC hot hatch in the career catalogue (`hh-giulietta`, tier 2). The other stock hot hatches
 *   (Abarth 500 / 595, MiTo QV) are entry-level models of their ranges.
 * - Circuit: Magione (AC folder `magione`, one layout). Base-game track every AC owner has, 2.5 km, short
 *   straights, slow-to-medium corners and wide run-off: the circuit Kunos use for AC's beginner hotlap events.
 */
const MAGIONE = STOCK_TRACKS.find((t) => t.folder === 'magione')!
export const TRYOUT = {
  carId: 'hh-giulietta',
  carName: 'Alfa Romeo Giulietta QV',
  model: 'alfa_romeo_giulietta_qv',
  track: MAGIONE as PoolTrack,
  laps: 5,
  /**
   * Reference laps for this exact car + track in Assetto Corsa, from Track Titan's track guide
   * ("What is a good time for Alfa Romeo Giulietta QV on Magione"), read 11 Dec 2026.
   * fast = the top 5% of their drivers, club = the time they tell newcomers to aim for, top = their best lap.
   */
  ref: {
    fast: 92.823, club: 95.599, top: 90.362,
    source: 'Track Titan track guide: Alfa Romeo Giulietta QV at Magione (Assetto Corsa), top 5% of drivers ≈ 1:32.823, newcomer target ≈ 1:35.599, best 1:30.362 (read 11 Dec 2026).',
    url: 'https://app.tracktitan.io/track-guides/en/alfa_romeo_giulietta_qv-magione-assettoCorsa-Track-Guide'
  }
} as const

/** AI level scale: pace at the fast reference = 98; each 1% slower = 2 AI points (same scale as rivals.playerLevel). */
export const TRYOUT_AI_AT_REF = 98
export const AI_POINTS_PER_PCT = 2
export const AI_ADAPT_RANGE = 6
/** Starting sponsor by try-out band: better result, better offer. */
export const TRYOUT_SPONSOR_TIERS: Record<TryoutResult['band'], { label: string; minLevel: number; sponsorId: string; bonus: number }> = {
  elite: { label: 'Elite', minLevel: 94, sponsorId: 'gridlock', bonus: 2500 },
  strong: { label: 'Strong club racer', minLevel: 88, sponsorId: 'brakeline', bonus: 1500 },
  developing: { label: 'Developing', minLevel: 80, sponsorId: 'kerbside', bonus: 750 },
  rookie: { label: 'Rookie', minLevel: 0, sponsorId: 'kerbside', bonus: 0 }
}
export const tryoutBandFor = (level: number): TryoutResult['band'] => (level >= 94 ? 'elite' : level >= 88 ? 'strong' : level >= 80 ? 'developing' : 'rookie')

const fmt = (s: number) => { const m = Math.floor(s / 60); const r = s - m * 60; return m ? `${m}:${r.toFixed(3).padStart(6, '0')}` : r.toFixed(3) }
export const fmtLap = fmt

/** Only real AC laps in the try-out car at the try-out track count (never demo, out/in or unreliable laps). */
export function tryoutLapAccepted(l: { sim: SimId; car: string; track: string; trackKey?: string; demo?: boolean; timing: CareerLap['timing']; kind?: string }): { ok: true } | { ok: false; reason: string } {
  if (l.demo) return { ok: false, reason: 'Demo laps never count.' }
  if (l.kind && l.kind !== 'timed') return { ok: false, reason: 'Out/in lap.' }
  if (l.sim !== 'ac') return { ok: false, reason: 'The try-out runs in Assetto Corsa.' }
  if (!trackMatches(TRYOUT.track, l.sim, l.track, l.trackKey)) return { ok: false, reason: `Wrong track: the try-out is at ${TRYOUT.track.name}.` }
  if (norm(l.car) !== norm(TRYOUT.model)) return { ok: false, reason: `Wrong car (${l.car}): the try-out is in the ${TRYOUT.carName}.` }
  if (l.timing === 'unreliable') return { ok: false, reason: 'Timing unreliable: lap not counted.' }
  return { ok: true }
}

export type Assessment = { ok: true; result: Omit<TryoutResult, 'id' | 'at' | 'sponsorId' | 'bonus' | 'reassess' | 'fixture'> } | { ok: false; reason: string; laps: number }

/** Score 5 completed laps. Fewer than 5 = doesn't count (retry). */
export function assessTryout(laps: CareerLap[]): Assessment {
  const counted = laps.filter((l) => l.timing !== 'unreliable' && Number.isFinite(l.time) && l.time > 0).slice(0, TRYOUT.laps)
  if (counted.length < TRYOUT.laps) return { ok: false, laps: counted.length, reason: `Only ${counted.length} of ${TRYOUT.laps} laps completed. All ${TRYOUT.laps} laps are needed: launch the try-out again.` }
  const valid = counted.filter((l) => l.valid)
  const invalid = counted.length - valid.length
  const pace = valid.length >= 2 ? valid : counted
  const best = Math.min(...(valid.length ? valid : counted).map((l) => l.time))
  const avg = pace.reduce((a, l) => a + l.time, 0) / pace.length
  const spread = Math.sqrt(pace.reduce((a, l) => a + (l.time - avg) ** 2, 0) / pace.length)
  const point = 0.7 * best + 0.3 * avg
  const ratio = point / TRYOUT.ref.fast
  const pct = ratio * 100
  const reasons: string[] = []
  const raw = TRYOUT_AI_AT_REF - (ratio - 1) * 100 * AI_POINTS_PER_PCT
  reasons.push(`Pace: best ${fmt(best)} and average ${fmt(avg)} → weighted ${fmt(point)} = ${pct.toFixed(1)}% of the fast reference ${fmt(TRYOUT.ref.fast)} (top 5% of drivers). At the reference the AI is ${TRYOUT_AI_AT_REF}; each 1% slower is ${AI_POINTS_PER_PCT} points lower → ${raw.toFixed(1)}.`)
  const consAdj = spread < 0.5 ? 1 : spread <= 1.5 ? 0 : spread <= 3 ? -1 : -2
  reasons.push(`Consistency: lap spread ${spread.toFixed(2)} s → ${consAdj > 0 ? '+' : ''}${consAdj} (under 0.5 s +1, up to 1.5 s 0, up to 3 s −1, over 3 s −2).`)
  const offAdj = -Math.min(3, invalid)
  reasons.push(invalid ? `Off-track: ${invalid} invalid lap${invalid > 1 ? 's' : ''} (cuts) → ${offAdj}. Invalid laps are left out of the best and average.` : 'Off-track: every lap valid → no penalty.')
  if (best > TRYOUT.ref.fast * 1.07) reasons.push(`Best lap is outside 107% of the fast reference (${fmt(TRYOUT.ref.fast * 1.07)}): the field starts gentle and grows with you.`)
  else reasons.push(`Best lap is inside 107% of the fast reference (${fmt(TRYOUT.ref.fast * 1.07)}).`)
  const level = Math.round(clamp(raw + consAdj + offAdj, AI_MIN, AI_MAX))
  const aggression = Math.round(clamp(10 + (level - AI_MIN) + (spread < 1 ? 5 : 0) - 5 * invalid, 5, 45))
  reasons.push(`AI_LEVEL ${level} (bounded ${AI_MIN}–${AI_MAX}); AI_AGGRESSION ${aggression} (more pace and cleaner laps = rivals who race you harder; bounded 5–45).`)
  const lapStats: TryoutLapStat[] = counted.map((l) => ({ n: l.n, time: l.time, valid: l.valid, timing: l.timing }))
  return { ok: true, result: { laps: lapStats, best, avg, spread, invalid, ratio, pct, level, aggression, band: tryoutBandFor(level), reasons } }
}

const blank = (): TryoutState => ({ status: 'required', attempts: 0, live: null, result: null, lastFail: null })

/** Open a try-out attempt (new career, retry, or an optional re-assessment from Settings). */
export function startTryout(st: CareerState, o: { id: string; at?: string; reassess?: boolean; fixture?: boolean }): CareerState {
  if (!st.started) return st
  const t = st.tryout ?? blank()
  return { ...st, tryout: { ...t, status: 'live', live: { id: o.id, startedAt: o.at ?? new Date().toISOString(), laps: [], reassess: o.reassess || !!t.result || st.cars.length > 0 || undefined, fixture: o.fixture } } }
}
export function cancelTryout(st: CareerState): CareerState {
  const t = st.tryout
  if (!t) return st
  return { ...st, tryout: { ...t, live: null, status: t.result ? 'done' : 'required' } }
}
export function addTryoutLap(st: CareerState, lap: CareerLap): CareerState {
  const t = st.tryout
  if (!t?.live) return st
  return { ...st, tryout: { ...t, live: { ...t.live, laps: [...t.live.laps, lap] } } }
}
export const tryoutLive = (st: CareerState) => !!st.tryout?.live
export const tryoutLapsDone = (st: CareerState) => (st.tryout?.live?.laps ?? []).filter((l) => l.timing !== 'unreliable').length

/**
 * Finish the attempt from real laps. Under 5 laps → recorded as a failed attempt (retry). Otherwise the
 * assessment sets the AI profile; on a new career the starting sponsor is signed and its signing bonus paid.
 * A FIXTURE attempt (screenshots) records the result but pays nothing and signs nobody.
 */
export function completeTryout(st: CareerState, laps: CareerLap[], at = new Date().toISOString()): { state: CareerState; ok: boolean; message: string } {
  const t = st.tryout
  if (!t?.live) return { state: st, ok: false, message: 'No try-out is running.' }
  const live = t.live
  const a = assessTryout(laps)
  if (!a.ok) {
    return { state: { ...st, tryout: { ...t, live: null, status: t.result ? 'done' : 'required', attempts: t.attempts + 1, lastFail: { at, reason: a.reason } } }, ok: false, message: a.reason }
  }
  const tier = TRYOUT_SPONSOR_TIERS[a.result.band]
  const award = !live.reassess && !live.fixture
  const sp = SPONSORS.find((x) => x.id === tier.sponsorId)!
  const result: TryoutResult = { ...a.result, id: live.id, at, sponsorId: live.reassess ? null : tier.sponsorId, bonus: live.reassess ? 0 : tier.bonus, reassess: live.reassess, fixture: live.fixture }
  const profile: AiProfile = { level: result.level, aggression: result.aggression, base: result.level, source: 'tryout', updatedAt: at, history: [] }
  let s: CareerState = { ...st, aiProfile: profile, tryout: { ...t, status: 'done', live: null, attempts: t.attempts + 1, result, lastFail: null } }
  if (award) {
    if (!s.sponsors.some((x) => x.id === sp.id) && s.sponsors.length < 2) s = { ...s, sponsors: [...s.sponsors, { id: sp.id, since: at, met: [] }] }
    if (tier.bonus) s = tx(s, tier.bonus, 'sponsor', `${sp.name} try-out signing bonus`, `tryout:${live.id}`, at)
    s = news(s, 'sponsor', `Try-out done: ${fmt(result.best)} best at ${TRYOUT.track.name}. ${sp.name} sign you${tier.bonus ? ` with a ${tier.bonus.toLocaleString('en-GB')} cr signing bonus` : ''}. AI set to ${result.level}.`, undefined, at)
  } else s = news(s, 'info', `${live.reassess ? 'Re-assessment' : 'Try-out'}${live.fixture ? ' (FIXTURE)' : ''}: AI difficulty set to ${result.level}, aggression ${result.aggression}.`, undefined, at)
  return { state: s, ok: true, message: live.reassess ? `Re-assessed: AI level ${result.level}.` : `Try-out complete: AI level ${result.level}${award ? `, ${sp.name} signed` : ''}.` }
}

/**
 * Launch spec: a solo 5-lap race at Magione in the Giulietta QV (no AI).
 * It has to be a race (TYPE=3, LAPS=5, DURATION_MINUTES=0). A hotlap ignores the lap count, so the
 * session never finished and the driver had to quit AC by hand. AI level is unused and left neutral.
 */
export function specForTryout(o: { id: string; driverName: string; weathers: string[]; skin: string | null; fixture?: boolean; bench?: boolean }): LaunchSpec {
  const weather = pickWeather(o.weathers, 'tryout') ?? null
  if (!weather) throw new Error('No weather presets found in your AC content/weather folder.')
  return {
    tag: { kind: o.bench ? 'bench' : 'tryout', id: o.id, label: o.bench ? `Benchmark run — ${TRYOUT.track.name}` : `Sponsor try-out — ${TRYOUT.track.name}`, fixture: o.fixture }, session: 'race',
    car: { model: TRYOUT.model, skin: o.skin }, track: { folder: TRYOUT.track.folder, layout: TRYOUT.track.layout ?? null }, driverName: o.driverName,
    grid: [], aiLevel: 90, laps: TRYOUT.laps, weather, timeMin: DEFAULT_TIME_MIN, ambientC: 20, roadC: 26, penalties: true, jumpStartPenalty: 0, fixedSetup: false
  }
}


/**
 * After a real AC race result (not a fixture, not a DNF, not a pace-target classification): the AI scales to
 * the player's result, not to the fastest AI and not to a track reference time. Last place drops it hard,
 * a bottom-half finish drops it, a top-quarter finish raises it by one. The field stays below the cap so
 * the front runners can sit 1–2 above without everyone landing on 100.
 */
export function adaptAiAfterRound(st: CareerState, roundId: string, at = new Date().toISOString()): CareerState {
  const p = st.aiProfile
  if (!p) return st
  if (p.history.some((h) => h.roundId === roundId)) return st
  const season = st.seasons.find((s) => s.rounds.some((r) => r.id === roundId))
  const round = season?.rounds.find((r) => r.id === roundId)
  const res = round?.result
  if (!season || !round || !res || res.fixture || res.dnf || res.basis !== 'ac-result') return st
  const field = season.rivals.length + 1
  const top = Math.max(1, Math.round(field / 4))
  const last = res.position >= field
  const delta = last ? -3 : res.position <= top ? 1 : res.position > field / 2 ? -1 : 0
  if (!delta) return { ...st, aiProfile: { ...p, history: [...p.history, { at, roundId, delta: 0, level: p.level, reason: `P${res.position} of ${field}: mid-field, no change.` }].slice(-30) } }
  const level = clamp(p.level + delta, AI_MIN, FIELD_LEVEL_CAP)
  const reason = level === p.level ? `P${res.position} of ${field}: at the bound, no change.` : `P${res.position} of ${field}: ${delta > 0 ? 'top quarter → AI +1' : last ? 'last → AI −3' : 'bottom half → AI −1'}.`
  return { ...st, aiProfile: { ...p, level, updatedAt: at, history: [...p.history, { at, roundId, delta: level - p.level, level, reason }].slice(-30) } }
}
