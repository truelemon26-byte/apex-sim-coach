export * from './schema'
export * from './targets'
export * from './stages'
export * from './engine'
import type { SessionSummary } from '../types'
import type { CarEntry } from '../cars'
import type { TrackEntry } from '../tracklib/library'
import { cardForSession, LEGENDS } from '../legends'
import type { Challenge } from './schema'
import { carClassOf } from './engine'
import { deriveTarget, recalibrate, type Baseline, type LockedTarget } from './targets'
import type { ChallengeState } from './engine'
import type { LearningLevel } from '../types'

/** Liam's best official valid lap on the stage's layout, in an allowed sim and car class (non-demo, ≥3 laps in the session). */
export function baselineFor(c: Challenge, sessions: SessionSummary[], entries: TrackEntry[], cars: CarEntry[] = []): Baseline | null {
  let best: Baseline | null = null
  for (const s of sessions) {
    if (s.demo || !s.bestLap || s.bestLap <= 0 || s.lapCount < 3 || !c.sims.includes(s.sim)) continue
    if (!c.car.classes.includes(carClassOf(s.sim, s.car, cars))) continue
    if (cardForSession(s, entries)?.id !== c.track.card) continue
    if (!best || s.bestLap < best.best) best = { best: s.bestLap, laps: s.lapCount, sessionId: s.id, car: s.car }
  }
  return best
}

/** Derives every stage's target and applies it to the locked targets (logging changes, never touching passes). */
export function refreshTargets(st: ChallengeState, all: Challenge[], ctx: { level: LearningLevel; sessions: SessionSummary[]; entries: TrackEntry[]; cars: CarEntry[] }, now = new Date()): ChallengeState {
  const targets: Record<string, LockedTarget> = { ...st.targets }
  let changed = false
  for (const c of all) {
    const card = LEGENDS.cards.find((x) => x.id === c.track.card)
    const fresh = deriveTarget(c, card, { level: ctx.level, baseline: baselineFor(c, ctx.sessions, ctx.entries, ctx.cars) })
    const next = recalibrate(targets[c.id], fresh, !!st.passes[c.id], now)
    if (JSON.stringify(next) !== JSON.stringify(targets[c.id])) { targets[c.id] = next; changed = true }
  }
  return changed ? { ...st, targets } : st
}
export * from './circuit'
