// Attempt validation and progression. Pure functions: the renderer feeds laps from the recorder's
// lap events (sim lap counter + official lap time + validity, 1.2 timing model) and saves the state.
import type { CarClass } from '../cars'
import { classifyCar } from '../cars'
import type { CarEntry } from '../cars'
import type { Lap, SimId } from '../types'
import { LEGENDS } from '../legends'
import type { Challenge } from './schema'
import { weatherVerifiable } from './schema'
import { ALL_CHALLENGES, GATE_TESTS, STAGES } from './stages'
import { fmt, fmtTotal, type LockedTarget } from './targets'

export interface AttemptLap {
  n: number
  time: number
  valid: boolean
  kind: 'timed' | 'out' | 'in'
  timing: 'official' | 'estimated' | 'unreliable'
  sim: SimId
  car: string
  carClass: CarClass
  cardId: string | null
  conditions?: Lap['conditions']
  maxWheelsOut?: number
  fuelUsed?: number
  demo?: boolean
  /** Screenshot/test fixture laps: shown, never saved as a real pass. */
  fixture?: boolean
  sessionId: string
  at: string
}

export interface Check { label: string; ok: boolean | null; detail: string }
export interface AttemptEval {
  status: 'running' | 'passed' | 'failed'
  reason?: string
  /** Laps in the current consecutive run (or the counted laps). */
  run: AttemptLap[]
  needed: number
  lapsDriven: number
  budget: number | null
  resets: { n: number; reason: string }[]
  ignored: { n: number; reason: string }[]
  passedWith?: AttemptLap[]
  totalUsed?: number
  durationS?: number
  distanceKm?: number
  invalidCount?: number
  pitStops?: number
  fuelBaseline?: number
  weatherVerified: boolean
  weatherNote: string
  checks: Check[]
}

/** AC publishes no lap-validity flag: Apex treats 3+ wheels outside track limits as a cut (numberOfTyresOut). */
export const AC_CUT_WHEELS = 3

export function carClassOf(sim: SimId, car: string, library: CarEntry[] = []): CarClass {
  const id = car.toLowerCase()
  const hit = library.find((c) => c.sim === sim && (c.id.toLowerCase() === id || c.name.toLowerCase() === id))
  return hit ? hit.class : classifyCar(car.replace(/[_-]+/g, ' '))
}

function lapValid(l: AttemptLap): boolean {
  if (!l.valid) return false
  if (l.sim === 'ac' && l.maxWheelsOut !== undefined && l.maxWheelsOut >= AC_CUT_WHEELS) return false
  return true
}

const isDry = (c: NonNullable<Lap['conditions']>) => c.rainMax <= 0.02 && (c.wetMax ?? 0) < 0.5
const isWet = (c: NonNullable<Lap['conditions']>) => c.rainMax >= 0.2 || (c.wetMax ?? 0) >= 0.5
function changed(laps: AttemptLap[]): boolean {
  const cs = laps.map((l) => l.conditions).filter(Boolean) as NonNullable<Lap['conditions']>[]
  if (!cs.length) return false
  const rain = Math.max(...cs.map((c) => c.rainMax)) - Math.min(...cs.map((c) => c.rainMin))
  const wets = cs.flatMap((c) => [c.wetMin, c.wetMax]).filter((x): x is number => x !== undefined)
  const wet = wets.length ? Math.max(...wets) - Math.min(...wets) : 0
  return rain >= 0.2 || wet >= 0.3
}

export const lapBudget = (c: Challenge) => (c.endurance ? null : c.laps.consecutive ? c.laps.count * 2 + 5 : Math.max(10, c.laps.count * 3))

export function evaluateAttempt(c: Challenge, target: { lap: number | null; total: number | null }, laps: AttemptLap[]): AttemptEval {
  const resets: AttemptEval['resets'] = []
  const ignored: AttemptEval['ignored'] = []
  const card = LEGENDS.cards.find((x) => x.id === c.track.card)
  const eligible: AttemptLap[] = []
  for (const l of laps) {
    if (l.demo) { ignored.push({ n: l.n, reason: 'Demo laps never count.' }); continue }
    if (!c.sims.includes(l.sim)) { ignored.push({ n: l.n, reason: `Wrong sim (${l.sim}).` }); continue }
    if (l.cardId !== c.track.card) { ignored.push({ n: l.n, reason: `Wrong track — needs ${card?.venueName ?? c.track.card} ${card?.layoutName ?? ''}.`.trim() }); continue }
    if (!c.car.classes.includes(l.carClass)) { ignored.push({ n: l.n, reason: `Wrong car class (${l.carClass}) — needs ${c.car.label}.` }); continue }
    eligible.push(l)
  }
  const sims = new Set(eligible.map((l) => l.sim))
  const hasWx = eligible.some((l) => l.conditions)
  const weatherVerified = c.weather === 'any' || (hasWx && [...sims].every(weatherVerifiable))
  const weatherNote = c.weather === 'any' ? 'Any conditions.'
    : weatherVerified ? `Verified from the sim (${eligible.find((l) => l.conditions)?.conditions?.source ?? 'weather channels'}).`
      : `Set ${c.weather} conditions in the sim — honour system: ${[...sims].length ? [...sims].map((s) => s.toUpperCase()).join('/') : 'this sim'} doesn’t publish weather to Apex.`
  const timed = eligible.filter((l) => l.kind === 'timed')
  const budget = lapBudget(c)
  const base: AttemptEval = { status: 'running', run: [], needed: c.laps.count, lapsDriven: timed.length, budget, resets, ignored, weatherVerified, weatherNote, checks: [] }

  // ── endurance: time on track
  if (c.endurance) {
    const durationS = eligible.reduce((a, l) => a + l.time, 0)
    const distanceKm = card?.lengthM ? (eligible.filter((l) => l.kind !== 'out').length * card.lengthM) / 1000 : undefined
    const invalidCount = timed.filter((l) => !lapValid(l) || l.timing === 'unreliable').length
    const pitStops = eligible.filter((l) => l.kind === 'in').length
    const minS = (c.endurance.minDurationMin ?? 0) * 60
    const checks: Check[] = [
      { label: 'Duration', ok: durationS >= minS, detail: `${fmtTotal(durationS)} of ${fmtTotal(minS)}` },
      ...(c.endurance.minDistanceKm ? [{ label: 'Distance', ok: (distanceKm ?? 0) >= c.endurance.minDistanceKm, detail: `${(distanceKm ?? 0).toFixed(1)} of ${c.endurance.minDistanceKm} km` }] : []),
      ...(c.endurance.maxInvalid !== undefined ? [{ label: 'Invalid laps', ok: invalidCount <= c.endurance.maxInvalid, detail: `${invalidCount} (max ${c.endurance.maxInvalid})` }] : []),
      ...(c.rules?.noPitStop ? [{ label: 'No pit stop', ok: pitStops === 0, detail: pitStops ? 'Pitted' : 'No stops' }] : []),
      ...(c.rules?.mandatoryPitStop ? [{ label: 'Pit stop', ok: pitStops >= 1 ? true : null, detail: pitStops ? `${pitStops} stop(s)` : 'Still to do' }] : []),
      ...(c.weather === 'changing' ? [{ label: 'Changing weather', ok: weatherVerified ? (changed(eligible) ? true : null) : null, detail: weatherVerified ? (changed(eligible) ? 'Conditions changed' : 'Waiting for the weather to change') : 'Honour system' }] : [])
    ]
    const r = { ...base, run: eligible, durationS, distanceKm, invalidCount, pitStops, checks }
    if (c.rules?.noPitStop && pitStops > 0) return { ...r, status: 'failed', reason: 'You pitted — this stint must be driven without stopping.' }
    if (c.endurance.maxInvalid !== undefined && invalidCount > c.endurance.maxInvalid) return { ...r, status: 'failed', reason: `${invalidCount} invalid laps — the limit is ${c.endurance.maxInvalid}.` }
    const done = checks.every((x) => x.ok === true || (x.ok === null && x.label === 'Changing weather' && !weatherVerified))
    return done ? { ...r, status: 'passed', passedWith: eligible } : r
  }

  // ── fuel calibration laps
  let fuelBaseline: number | undefined
  let calib = 0
  const fuelPct = c.rules?.fuelSavePct
  const N = c.laps.count
  const T = target
  const lapOk = (l: AttemptLap): string | null => {
    if (l.timing === 'unreliable') return 'Timing unreliable — the lap can’t be verified.'
    if (l.timing !== 'official') return 'The sim didn’t publish an official time for this lap.'
    if (c.laps.mustBeValid && !lapValid(l)) return l.sim === 'ac' && l.valid ? `Track limits: ${l.maxWheelsOut} wheels off.` : 'Invalid lap.'
    if (T.lap !== null && c.target.lapMode === 'every' && l.time > T.lap) return `Too slow: ${fmt(l.time)} vs ${fmt(T.lap)}.`
    if (c.weather === 'dry' && l.conditions && !isDry(l.conditions)) return 'Not dry — this stage is a dry stage.'
    if (c.weather === 'wet' && l.conditions && !isWet(l.conditions)) return 'Not wet enough — rain or a damp/wet track is required.'
    if (fuelPct && fuelBaseline !== undefined) {
      if (l.fuelUsed === undefined) return 'Fuel use not published for this lap.'
      if (l.fuelUsed > fuelBaseline * (1 - fuelPct / 100)) return `Fuel ${l.fuelUsed.toFixed(2)} L — needs ≤ ${(fuelBaseline * (1 - fuelPct / 100)).toFixed(2)} L.`
    }
    return null
  }
  const windowCheck = (w: AttemptLap[]): Check[] => {
    const out: Check[] = []
    const times = w.map((l) => l.time)
    if (T.total !== null) { const sum = times.reduce((a, b) => a + b, 0); out.push({ label: 'Total time', ok: w.length === N ? sum <= T.total : null, detail: `${fmtTotal(sum)} / ${fmtTotal(T.total)}` }) }
    if (c.consistencyS !== undefined) { const band = times.length ? Math.max(...times) - Math.min(...times) : 0; out.push({ label: 'Consistency', ok: w.length === N ? band <= c.consistencyS : (band <= c.consistencyS ? null : false), detail: `${band.toFixed(2)} s band (max ${c.consistencyS} s)` }) }
    if (T.lap !== null && c.target.lapMode === 'best') { const b = times.length ? Math.min(...times) : Infinity; out.push({ label: 'Best lap', ok: b <= T.lap ? true : null, detail: `${isFinite(b) ? fmt(b) : '—'} / ${fmt(T.lap)}` }) }
    if (T.lap !== null && c.target.lapMode === 'average') { const a = times.length ? times.reduce((x, y) => x + y, 0) / times.length : Infinity; out.push({ label: 'Average lap', ok: w.length === N ? a <= T.lap : null, detail: `${isFinite(a) ? fmt(a) : '—'} / ${fmt(T.lap)}` }) }
    if (T.lap !== null && c.target.lapMode === 'every') out.push({ label: 'Every lap under', ok: w.length === N ? true : null, detail: fmt(T.lap) })
    if (c.weather === 'changing') out.push({ label: 'Changing weather', ok: weatherVerified ? (changed(w) ? true : null) : null, detail: weatherVerified ? (changed(w) ? 'Conditions changed' : 'Not changed yet') : 'Honour system' })
    return out
  }
  const windowPasses = (w: AttemptLap[]) => w.length >= N && windowCheck(w).every((x) => x.ok === true || (x.label === 'Changing weather' && !weatherVerified))

  const pending = c.target.method !== 'none' && T.lap === null && T.total === null
  const calibLaps: number[] = []
  let run: AttemptLap[] = []
  let passedWith: AttemptLap[] | undefined
  for (const l of eligible) {
    if (passedWith) break
    if (l.kind !== 'timed') { if (run.length && c.laps.consecutive) resets.push({ n: l.n, reason: l.kind === 'in' ? 'Pit lane — the run restarts.' : 'Out lap — the run restarts.' }); if (c.laps.consecutive) run = []; continue }
    if (fuelPct && fuelBaseline === undefined) {
      if (lapValid(l) && l.timing === 'official' && l.fuelUsed !== undefined) calibLaps.push(l.fuelUsed)
      if (calibLaps.length >= 2) fuelBaseline = calibLaps.reduce((a, b) => a + b, 0) / calibLaps.length
      continue
    }
    const why = lapOk(l)
    if (why) { resets.push({ n: l.n, reason: why }); if (c.laps.consecutive) run = []; continue }
    run.push(l)
    if (pending) continue
    if (c.laps.consecutive) {
      if (run.length > N) run.shift()
      if (windowPasses(run)) passedWith = [...run]
    } else if (T.lap !== null && c.target.lapMode === 'best') {
      if (l.time <= T.lap) passedWith = [l]
    } else if (run.length >= N && windowPasses(run.slice(-N))) passedWith = run.slice(-N)
  }
  const checks = [...(pending ? [{ label: 'Target', ok: null, detail: 'Pending — set a baseline first (3 timed laps here).' } as Check] : []), ...(fuelPct ? [{ label: 'Fuel saving', ok: fuelBaseline === undefined ? null : true, detail: fuelBaseline === undefined ? `Calibrating (${calibLaps.length}/2 normal laps)` : `≤ ${(fuelBaseline * (1 - fuelPct / 100)).toFixed(2)} L per lap` } as Check] : []), ...windowCheck(passedWith ?? run)]
  const totalUsed = T.total !== null ? (passedWith ?? run).reduce((a, l) => a + l.time, 0) : undefined
  const r: AttemptEval = { ...base, run: passedWith ?? run, passedWith, checks, totalUsed, fuelBaseline }
  if (passedWith) return { ...r, status: 'passed' }
  if (budget !== null && timed.length >= budget) return { ...r, status: 'failed', reason: `${timed.length} laps driven without completing the challenge — start a fresh attempt when you’re ready.` }
  return r
}

/** Live HUD numbers for the lap in progress. */
export function liveNumbers(c: Challenge, target: { lap: number | null; total: number | null }, ev: AttemptEval, currentLapTime?: number) {
  const cur = currentLapTime && currentLapTime > 0 ? currentLapTime : 0
  const done = ev.run.length
  const out: { remainingS?: number; projectedS?: number; paceDelta?: number; lapDelta?: number } = {}
  if (target.total !== null) {
    const used = ev.run.reduce((a, l) => a + l.time, 0) + cur
    out.remainingS = target.total - used
    const avg = done ? ev.run.reduce((a, l) => a + l.time, 0) / done : target.total / c.laps.count
    out.projectedS = ev.run.reduce((a, l) => a + l.time, 0) + Math.max(0, c.laps.count - done) * avg
    out.paceDelta = out.projectedS - target.total
  }
  if (target.lap !== null && done) out.lapDelta = ev.run[done - 1].time - target.lap
  if (c.endurance?.minDurationMin) out.remainingS = c.endurance.minDurationMin * 60 - (ev.durationS ?? 0) - cur
  return out
}

// ───────────────────────────────────────── progression & rewards

export interface Attempt { id: string; stageId: string; startedAt: string; endedAt?: string; status: 'running' | 'passed' | 'failed' | 'abandoned'; laps: AttemptLap[]; target: { lap: number | null; total: number | null }; reason?: string; weatherVerified?: boolean; fixture?: boolean; summary?: string }
export interface Pass { at: string; attemptId: string; target: { lap: number | null; total: number | null }; best?: number; total?: number; weatherVerified: boolean; summary: string }
export interface ChallengeState {
  version: 1
  attempts: Attempt[]
  passes: Record<string, Pass>
  targets: Record<string, LockedTarget>
  xp: number
  badges: { id: string; at: string; stageId: string }[]
  /** Programme months already open when 1.3.0 was installed (they stay open without their test). */
  grandfatheredMonth: number
  active: { attemptId: string; stageId: string } | null
}
export const EMPTY_STATE: ChallengeState = { version: 1, attempts: [], passes: {}, targets: {}, xp: 0, badges: [], grandfatheredMonth: 0, active: null }

export type StageStatus = 'locked' | 'unlocked' | 'passed'
export function stageStatus(c: Challenge, st: ChallengeState): StageStatus {
  if (st.passes[c.id]) return 'passed'
  if (c.kind === 'gate' && c.month && c.month <= st.grandfatheredMonth + 1) return 'unlocked'
  return c.prerequisites.every((p) => st.passes[p]) ? 'unlocked' : 'locked'
}

/** Highest programme month that is open: grandfathered months plus one month per consecutive gate passed. */
export function unlockedMonth(st: ChallengeState): number {
  let m = Math.max(1, st.grandfatheredMonth)
  for (const g of GATE_TESTS) if (st.passes[g.id] && g.month! >= m) m = Math.max(m, g.month! + 1)
  return Math.min(12, m)
}

export function xpLevel(xp: number) {
  let level = 1, need = 300, floor = 0
  while (xp >= floor + need) { floor += need; level++; need = Math.round(need * 1.25) }
  return { level, into: xp - floor, need }
}

export interface Reward { xp: number; badge?: string; title?: string; unlocked: string[]; levelUp?: number }

/** Records a pass (fixture attempts are refused) and returns the reward to celebrate. */
export function applyPass(st: ChallengeState, c: Challenge, attempt: Attempt, ev: AttemptEval, now = new Date()): { state: ChallengeState; reward: Reward } {
  if (attempt.fixture) throw new Error('fixture attempts are never recorded as passes')
  if (st.passes[c.id]) return { state: st, reward: { xp: 0, unlocked: [] } }
  const before = new Set(ALL_CHALLENGES.filter((x) => stageStatus(x, st) !== 'locked').map((x) => x.id))
  const lv0 = xpLevel(st.xp).level
  const times = (ev.passedWith ?? []).map((l) => l.time)
  const pass: Pass = {
    at: now.toISOString(), attemptId: attempt.id, target: attempt.target, best: times.length ? Math.min(...times) : undefined,
    total: ev.totalUsed, weatherVerified: ev.weatherVerified,
    summary: c.endurance ? `${fmtTotal(ev.durationS ?? 0)} driven, ${ev.invalidCount ?? 0} invalid` : `${times.length} lap${times.length === 1 ? '' : 's'}${times.length ? `, best ${fmt(Math.min(...times))}` : ''}${ev.totalUsed ? `, total ${fmtTotal(ev.totalUsed)}` : ''}`
  }
  const next: ChallengeState = {
    ...st, passes: { ...st.passes, [c.id]: pass }, xp: st.xp + c.reward.xp,
    badges: c.reward.badge ? [...st.badges, { id: c.reward.badge, at: pass.at, stageId: c.id }] : st.badges,
    attempts: st.attempts.map((a) => (a.id === attempt.id ? { ...a, status: 'passed', endedAt: pass.at, summary: pass.summary, weatherVerified: ev.weatherVerified } : a)),
    active: st.active?.attemptId === attempt.id ? null : st.active
  }
  const unlocked = ALL_CHALLENGES.filter((x) => !before.has(x.id) && stageStatus(x, next) === 'unlocked').map((x) => x.title)
  const lv1 = xpLevel(next.xp).level
  return { state: next, reward: { xp: c.reward.xp, badge: c.reward.badge, title: c.reward.title, unlocked: [...unlocked, ...(c.reward.unlocks ?? [])], levelUp: lv1 > lv0 ? lv1 : undefined } }
}

export const currentTitle = (st: ChallengeState) => [...STAGES].reverse().find((s) => s.reward.title && st.passes[s.id])?.reward.title ?? null

/** Small, capped academy-score bonus for programme tests (0.5 per test, max 5). */
export const academyBonus = (st: ChallengeState) => Math.min(5, GATE_TESTS.filter((g) => st.passes[g.id]).length * 0.5)
