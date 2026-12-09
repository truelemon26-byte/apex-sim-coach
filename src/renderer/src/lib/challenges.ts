// Live challenge attempts: arms a stage, validates every lap the recorder reports (sim lap counter,
// official time, validity, weather where published) and celebrates or explains the result.
import { create } from 'zustand'
import {
  ALL_CHALLENGES, EMPTY_STATE, applyPass, carClassOf, challengeById, evaluateAttempt, refreshTargets,
  type Attempt, type AttemptEval, type AttemptLap, type ChallengeState, type Reward
} from '@shared/challenges'
import { cardForSession } from '@shared/legends'
import type { Lap, SimId } from '@shared/types'
import { api } from './api'
import { useApp } from './store'
import { speak } from './voice'

interface LapEvent { lap: Lap; sessionId: string; sim: SimId; track: string; trackKey?: string; car: string; demo?: boolean }

interface CState {
  st: ChallengeState
  loaded: boolean
  evalNow: AttemptEval | null
  celebration: { stageId: string; reward: Reward; fixture?: boolean } | null
  failure: { stageId: string; reason: string } | null
  toast: string | null
  hudMin: boolean
  focus: string | null
  load: () => Promise<void>
  save: (st: ChallengeState) => Promise<void>
  start: (stageId: string) => Promise<void>
  end: (reason?: string) => Promise<void>
  onLap: (e: LapEvent) => Promise<void>
  ingest: (l: AttemptLap) => Promise<void>
  recalc: () => Promise<void>
  setFocus: (id: string | null) => void
  setHudMin: (v: boolean) => void
  dismiss: () => void
  /** Screenshot/demo hook: plays fixture laps through the validator; never saved as a pass. */
  fixture: (stageId: string, laps: Partial<AttemptLap>[], celebrate?: boolean) => void
}

const activeAttempt = (st: ChallengeState): Attempt | undefined => st.active ? st.attempts.find((a) => a.id === st.active!.attemptId) : undefined

export const useChallenges = create<CState>((set, get) => ({
  st: EMPTY_STATE,
  loaded: false,
  evalNow: null,
  celebration: null,
  failure: null,
  toast: null,
  hudMin: false,
  focus: null,
  setFocus: (focus) => set({ focus }),
  setHudMin: (hudMin) => set({ hudMin }),
  dismiss: () => set({ celebration: null, failure: null }),
  load: async () => {
    const st = { ...EMPTY_STATE, ...((await api.challenges.get()) as ChallengeState) }
    set({ st, loaded: true })
    const a = activeAttempt(st)
    if (a) { const c = challengeById(a.stageId); if (c) set({ evalNow: evaluateAttempt(c, a.target, a.laps) }) }
    await get().recalc()
  },
  save: async (st) => { set({ st }); if (!activeAttempt(st)?.fixture) await api.challenges.set(st) },
  recalc: async () => {
    const app = useApp.getState()
    const st = get().st
    const next = refreshTargets(st, ALL_CHALLENGES, { level: app.profile.level, sessions: app.sessions, entries: app.library.entries, cars: app.carLibrary.cars })
    if (next !== st) {
      // tell Liam when an unpassed target moved (never silent)
      const moved = ALL_CHALLENGES.filter((c) => st.targets[c.id] && next.targets[c.id].history.length > st.targets[c.id].history.length)
      if (moved.length) set({ toast: `${moved.length} challenge target${moved.length > 1 ? 's' : ''} updated — see the stage for why.` })
      await get().save(next)
    }
  },
  start: async (stageId) => {
    const c = challengeById(stageId)
    const st = get().st
    if (!c) return
    if (activeAttempt(st)) await get().end('Replaced by a new attempt')
    const t = get().st.targets[stageId]
    const a: Attempt = { id: `att_${Date.now().toString(36)}`, stageId, startedAt: new Date().toISOString(), status: 'running', laps: [], target: { lap: t?.lap ?? null, total: t?.total ?? null } }
    const next = { ...get().st, attempts: [...get().st.attempts, a].slice(-200), active: { attemptId: a.id, stageId } }
    set({ evalNow: evaluateAttempt(c, a.target, []), failure: null, hudMin: false })
    await get().save(next)
    speak(`Challenge armed: ${c.title}. ${c.brief}`, { priority: 'coach' })
  },
  end: async (reason = 'Ended by you') => {
    const st = get().st
    const a = activeAttempt(st)
    if (!a) return
    const next: ChallengeState = { ...st, active: null, attempts: st.attempts.map((x) => (x.id === a.id ? { ...x, status: x.status === 'running' ? 'abandoned' : x.status, endedAt: new Date().toISOString(), reason } : x)) }
    set({ evalNow: null })
    await get().save(a.fixture ? { ...next, attempts: next.attempts.filter((x) => x.id !== a.id) } : next)
  },
  onLap: async (e) => {
    const app = useApp.getState()
    const card = cardForSession({ sim: e.sim, track: e.track, trackKey: e.trackKey }, app.library.entries)
    const l = e.lap
    await get().ingest({
      n: l.number, time: l.time, valid: l.valid, kind: l.kind ?? 'timed', timing: l.timing ?? 'estimated', sim: e.sim, car: e.car,
      carClass: carClassOf(e.sim, e.car, app.carLibrary.cars), cardId: card?.id ?? null, conditions: l.conditions, maxWheelsOut: l.maxWheelsOut,
      fuelUsed: l.fuelUsed, demo: e.demo, sessionId: e.sessionId, at: new Date().toISOString()
    })
  },
  ingest: async (lapIn) => {
    const st = get().st
    const a = activeAttempt(st)
    if (!a) return
    const c = challengeById(a.stageId)!
    const laps = [...a.laps, lapIn]
    const prev = get().evalNow
    const ev = evaluateAttempt(c, a.target, laps)
    let next: ChallengeState = { ...st, attempts: st.attempts.map((x) => (x.id === a.id ? { ...x, laps, weatherVerified: ev.weatherVerified } : x)) }
    set({ evalNow: ev })
    const newReset = ev.resets.length > (prev?.resets.length ?? 0) ? ev.resets[ev.resets.length - 1] : null
    const newIgnore = ev.ignored.length > (prev?.ignored.length ?? 0) ? ev.ignored[ev.ignored.length - 1] : null
    if (ev.status === 'passed') {
      if (a.fixture) {
        set({ celebration: { stageId: c.id, reward: { xp: c.reward.xp, badge: c.reward.badge, title: c.reward.title, unlocked: [] }, fixture: true } })
      } else {
        const r = applyPass(next, c, { ...a, laps }, ev)
        next = r.state
        set({ celebration: { stageId: c.id, reward: r.reward } })
        speak(`Challenge passed! ${c.title}. Plus ${r.reward.xp} XP${r.reward.badge ? `, and the ${r.reward.badge} badge` : ''}.${r.reward.unlocked.length ? ` Unlocked: ${r.reward.unlocked[0]}.` : ''}`, { priority: 'coach' })
      }
    } else if (ev.status === 'failed') {
      next = { ...next, active: null, attempts: next.attempts.map((x) => (x.id === a.id ? { ...x, status: 'failed', endedAt: new Date().toISOString(), reason: ev.reason } : x)) }
      set({ failure: { stageId: c.id, reason: ev.reason ?? 'Attempt over.' } })
      speak(`Attempt over. ${ev.reason ?? ''} Have another go when you're ready.`, { priority: 'coach' })
    } else if (newReset && c.laps.consecutive && (prev?.run.length ?? 0) > 0) {
      speak(`${newReset.reason} Counter back to zero.`, { priority: 'coach' })
    } else if (newIgnore && !lapIn.demo) {
      set({ toast: `Lap ${lapIn.n} not counted: ${newIgnore.reason}` })
    }
    await get().save(next)
  },
  fixture: (stageId, laps, celebrate = false) => {
    const c = challengeById(stageId)!
    const st = get().st
    const t = st.targets[stageId]
    const a: Attempt = { id: `fixture_${Date.now()}`, stageId, startedAt: new Date().toISOString(), status: 'running', laps: [], target: { lap: t?.lap ?? null, total: t?.total ?? null }, fixture: true }
    const full = laps.map((p, i) => ({ n: i + 1, time: 60, valid: true, kind: 'timed' as const, timing: 'official' as const, sim: c.sims[0], car: 'fixture', carClass: c.car.classes[0], cardId: c.track.card, sessionId: 'fixture', at: '', fixture: true, ...p }))
    a.laps = full
    const ev = evaluateAttempt(c, a.target, full)
    set({ st: { ...st, attempts: [...st.attempts, a], active: { attemptId: a.id, stageId } }, evalNow: ev, hudMin: false, celebration: celebrate ? { stageId, reward: { xp: c.reward.xp, badge: c.reward.badge, title: c.reward.title, unlocked: ALL_CHALLENGES.filter((x) => x.prerequisites.includes(stageId)).map((x) => x.title) }, fixture: true } : null })
  }
}))

export function installChallenges() {
  const off = api.telemetry.onLap((e) => { useChallenges.getState().onLap(e as LapEvent) })
  useChallenges.getState().load()
  // targets follow new sessions, library scans and level changes
  let last = ''
  const unsub = useApp.subscribe((s) => {
    const key = `${s.sessions.length}|${s.library.entries.length}|${s.carLibrary.cars.length}|${s.profile.level}`
    if (key !== last && useChallenges.getState().loaded) { last = key; useChallenges.getState().recalc() }
  })
  if (api.screenshotMode) (window as unknown as Record<string, unknown>).__apexChallenges = useChallenges
  return () => { off?.(); unsub() }
}
