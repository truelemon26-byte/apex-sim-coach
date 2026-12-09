// Career mode store: loads/saves career.json, wraps every engine action (errors become toasts), runs
// race-weekend sessions from live laps, and pays challenge/programme-test bonuses.
import { create } from 'zustand'
import * as careerEngine from '@shared/career'
import {
  CareerError, EVENT_TIERS, allCareerCars, autoLinks, careerCarById, classify, claimTraining, emptyCareer, enterRound, findRound, fmtCr, lapAccepted, mapRound,
  outcomeFromRace, referenceFor, referenceFromSession, settleRound, stageTarget, summarise, tx,
  type CareerCar, type CareerLap, type CareerState, type SessionKind
} from '@shared/career'
import { ALL_CHALLENGES, type ChallengeState } from '@shared/challenges'
import { cardForSession } from '@shared/legends'
import type { Lap, Progress, Session, SimId } from '@shared/types'
import { api } from './api'
import { useApp } from './store'
import { speak } from './voice'

interface LapEvent { lap: Lap; sessionId: string; sim: SimId; track: string; trackKey?: string; car: string; demo?: boolean }
export interface Celebration { kind: 'purchase' | 'podium' | 'result' | 'garage' | 'licence' | 'season' | 'car'; title: string; sub?: string; amount?: number; fixture?: boolean; carId?: string }

interface CareerUI {
  st: CareerState
  loaded: boolean
  toast: { text: string; tone: 'ok' | 'err' | 'info' } | null
  celebration: Celebration | null
  lastTable: { roundId: string; kind: string; rows: { id: string; name: string; colour: string; time: number; me?: boolean; position: number; gap: number }[] } | null
  load: () => Promise<void>
  save: (st: CareerState) => Promise<void>
  act: (f: (st: CareerState) => CareerState, o?: { ok?: string; celebrate?: Celebration; say?: string }) => boolean
  cars: () => CareerCar[]
  enter: (roundId: string) => Promise<boolean>
  startSession: (roundId: string, kind: SessionKind, stageIndex?: number, fixture?: boolean) => void
  endSession: () => Promise<void>
  onLap: (e: LapEvent) => Promise<void>
  ingest: (l: CareerLap, meta: { track: string; trackKey?: string; demo?: boolean; kind?: string }) => Promise<void>
  claim: (progress: Progress, ch: ChallengeState) => void
  relink: () => void
  dismiss: () => void
  setToast: (text: string, tone?: 'ok' | 'err' | 'info') => void
}

const carFor = (st: CareerState, uid: string) => { const o = st.cars.find((c) => c.uid === uid); return o ? allCareerCars(st.modList).find((c) => c.id === o.carId) ?? careerCarById(o.carId) : undefined }
const targetLaps = (tier: number, kind: SessionKind) => { const ev = EVENT_TIERS[tier - 1]; return kind === 'practice' ? ev.practiceLaps : kind === 'qualifying' ? ev.qualiLaps : kind === 'race' ? ev.raceLaps : 1 }

export const useCareer = create<CareerUI>((set, get) => ({
  st: emptyCareer(),
  loaded: false,
  toast: null,
  celebration: null,
  lastTable: null,
  setToast: (text, tone = 'info') => set({ toast: { text, tone } }),
  dismiss: () => set({ celebration: null }),
  load: async () => { const st = (await api.career.get()) as CareerState; set({ st, loaded: true }) },
  save: async (st) => { set({ st }); if (!st.active?.fixture) await api.career.set(st) },
  cars: () => allCareerCars(get().st.modList),
  act: (f, o = {}) => {
    try {
      const next = f(get().st)
      get().save(next)
      if (o.celebrate) set({ celebration: o.celebrate })
      if (o.ok) set({ toast: { text: o.ok, tone: 'ok' } })
      if (o.say) speak(o.say, { priority: 'coach' })
      return true
    } catch (e) {
      set({ toast: { text: e instanceof CareerError ? e.message : `Something went wrong: ${(e as Error).message}`, tone: 'err' } })
      return false
    }
  },
  enter: async (roundId) => {
    const st = get().st
    const f = findRound(st, roundId)
    if (!f) return false
    const car = carFor(st, f.season.carUid)!
    const level = useApp.getState().profile.level
    if (!get().act((s) => enterRound(s, roundId, car, level), { ok: 'Entered — costs paid. Check the briefing.' })) return false
    // pace reference: own baseline on this track+car, else a record-based estimate, else set by practice
    const app = useApp.getState()
    const round = findRound(get().st, roundId)!.round
    const candidates = app.sessions.filter((s) => !s.demo && s.lapCount > 0).slice(0, 80)
    const full: Session[] = []
    for (const s of candidates) { const x = app.sessionCache[s.id] ?? (await app.loadSession(s.id)); if (x) full.push(x) }
    const card = cardForSession({ sim: round.track.sim, track: round.track.folder, trackKey: round.track.key }, app.library.entries)
    const ref = referenceFor(round, car, full, card, get().st.links[car.id])
    if (ref) await get().save(mapRound(get().st, roundId, (r) => ({ ...r, reference: ref })))
    return true
  },
  startSession: (roundId, kind, stageIndex, fixture) => {
    const st = get().st
    const f = findRound(st, roundId)
    if (!f) return
    const active = { seasonId: f.season.id, roundId, kind, stageIndex, laps: [], startedAt: new Date().toISOString(), target: targetLaps(f.season.tier, kind), fixture }
    get().save({ ...st, active })
    const car = carFor(st, f.season.carUid)
    const label = kind === 'stage' ? `Stage ${(stageIndex ?? 0) + 1}` : kind[0].toUpperCase() + kind.slice(1)
    speak(kind === 'stage' && st.staff.includes('codriver') ? `Stage ${(stageIndex ?? 0) + 1}. ${f.round.track.name}. Three, two, one, go.` : `${label} is live at ${f.round.track.name}. ${active.target} lap${active.target > 1 ? 's' : ''} in the ${car?.name ?? 'car'}.`, { priority: 'coach' })
  },
  endSession: async () => {
    const st = get().st
    const a = st.active
    if (!a) return
    const f = findRound(st, a.roundId)!
    const car = carFor(st, f.season.carUid)!
    const res = summarise(a.kind, a.laps)
    let next: CareerState = { ...st, active: null }
    if (a.kind === 'practice') {
      next = mapRound(next, a.roundId, (r) => ({ ...r, practice: res, reference: r.reference ?? referenceFromSession(res, 'practice') ?? undefined }))
      if (!a.fixture && res.laps.length) next = claimTraining(next, [{ id: `practice-${a.roundId}`, xp: 30 + 5 * res.cleanRun, attr: 'fitness' }]).state
      speak(`Practice done. ${res.best ? `Best lap ${res.best.toFixed(2)}.` : 'No clean timed laps.'}`, { priority: 'coach' })
    } else if (a.kind === 'qualifying') {
      next = mapRound(next, a.roundId, (r) => ({ ...r, qualifying: res, reference: r.reference ?? referenceFromSession(res, 'qualifying') ?? undefined }))
      const rd = findRound(next, a.roundId)!
      if (rd.round.reference && res.best) {
        const c = classify(rd.season, rd.round, rd.round.reference.lap, res, 'qualifying')
        next = mapRound(next, a.roundId, (r) => ({ ...r, qualifying: { ...res, position: c.position } }))
        set({ lastTable: { roundId: a.roundId, kind: 'qualifying', rows: c.table } })
        speak(`Qualified P${c.position} against the pace targets.`, { priority: 'coach' })
      }
    } else {
      const rd0 = findRound(next, a.roundId)!
      let race = res
      let kind: 'race' | 'rally' = 'race'
      if (a.kind === 'stage') {
        const stages = [...(rd0.round.stages ?? [])]
        stages[a.stageIndex ?? 0] = res
        next = mapRound(next, a.roundId, (r) => ({ ...r, stages }))
        const total = EVENT_TIERS[rd0.season.tier - 1].stages
        if (stages.filter(Boolean).length < total) { await get().save(next); return }
        race = summarise('stage', stages.flatMap((s) => s.laps))
        kind = 'rally'
      } else next = mapRound(next, a.roundId, (r) => ({ ...r, race: res }))
      const rd = findRound(next, a.roundId)!
      const ref = rd.round.reference?.lap ?? referenceFromSession(race, 'qualifying')?.lap
      if (!ref) { set({ toast: { text: 'No valid laps — the round can’t be scored. Drive it again.', tone: 'err' } }); await get().save(next); return }
      const out = outcomeFromRace(rd.season, rd.round, ref, race, kind, kind === 'rally' ? stageTarget(ref, rd.round.stage ?? 'street') : undefined)
      try {
        next = settleRound(next, a.roundId, { ...out.outcome, fixture: a.fixture || out.outcome.fixture }, car, out.order)
        next = mapRound(next, a.roundId, (r) => ({ ...r, rivalResults: out.table.filter((x) => !x.me).map((x) => ({ id: x.id, quali: 0, race: x.time, position: x.position, points: 0 })) }))
      } catch (e) { set({ toast: { text: (e as Error).message, tone: 'err' } }) }
      const pos = out.outcome.position
      set({ lastTable: { roundId: a.roundId, kind, rows: out.table }, celebration: { kind: pos <= 3 ? 'podium' : 'result', title: pos <= 3 ? `P${pos} — podium!` : `P${pos}`, sub: `${rd.round.track.name} · vs pace targets${a.fixture ? ` · would pay ${fmtCr(findRound(next, a.roundId)!.round.result?.prize ?? 0)}` : ''}`, amount: a.fixture ? undefined : findRound(next, a.roundId)!.round.result?.prize, fixture: a.fixture } })
      speak(pos <= 3 ? `That's a podium. P${pos} against the pace targets.` : `P${pos} against the targets. Let's look at the debrief.`, { priority: 'coach' })
    }
    await get().save(next)
  },
  onLap: async (e) => {
    const l = e.lap
    await get().ingest({ n: l.number, time: l.time, valid: l.valid, timing: l.timing ?? 'estimated', sessionId: e.sessionId, car: e.car, sim: e.sim }, { track: e.track, trackKey: e.trackKey, demo: e.demo, kind: l.kind ?? 'timed' })
  },
  ingest: async (lap, meta) => {
    const st = get().st
    const a = st.active
    if (!a) return
    const f = findRound(st, a.roundId)
    if (!f) return
    const car = carFor(st, f.season.carUid)!
    const ok = a.fixture ? { ok: true } : lapAccepted(f.round, car, st.links[car.id], { sim: lap.sim, car: lap.car, track: meta.track, trackKey: meta.trackKey, demo: meta.demo, timing: lap.timing, kind: meta.kind })
    if (!ok.ok) { set({ toast: { text: `Lap ${lap.n} not counted: ${'reason' in ok ? ok.reason : ''}`, tone: 'err' } }); return }
    const laps = [...a.laps, lap]
    await get().save({ ...st, active: { ...a, laps } })
    if (laps.filter((x) => x.timing !== 'unreliable').length >= a.target) await get().endSession()
  },
  claim: (progress, ch) => {
    const st = get().st
    if (!st.started) return
    const sources = [
      ...progress.completedLessons.map((id) => ({ id: `lesson-${id}`, xp: 40, attr: 'racecraft' as const })),
      ...[...new Set(progress.drillResults.filter((d) => d.passed).map((d) => d.drillId))].map((id) => ({ id: `drill-${id}`, xp: 60, attr: 'consistency' as const })),
      ...Object.keys(ch.passes).map((id) => { const c = ALL_CHALLENGES.find((x) => x.id === id); return { id: `ch-${id}`, xp: 100, attr: (c?.weather === 'wet' || c?.weather === 'changing' ? 'wet' : c?.endurance ? 'fitness' : 'pace') as 'wet' | 'fitness' | 'pace' } })
    ]
    let { state: next, gained } = claimTraining(st, sources)
    // challenge / programme-test credit bonuses: passes made since the career started, paid once
    for (const [id, p] of Object.entries(ch.passes)) {
      if (!st.startedAt || p.at < st.startedAt || next.ledger.some((e) => e.ref === `ch:${id}`)) continue
      const c = ALL_CHALLENGES.find((x) => x.id === id)
      if (!c) continue
      const amt = c.kind === 'gate' ? 600 : ({ rookie: 200, bronze: 300, silver: 450, gold: 650, pro: 900 } as Record<string, number>)[c.tier] ?? 200
      next = tx(next, amt, 'challenge', `${c.kind === 'gate' ? 'Programme test' : 'Challenge'} passed: ${c.title}`, `ch:${id}`)
      gained += 0
    }
    if (next !== st) get().save(next)
  },
  relink: () => {
    const st = get().st
    const links = autoLinks(allCareerCars(st.modList), useApp.getState().carLibrary.cars, st.links)
    if (JSON.stringify(links) !== JSON.stringify(st.links)) {
      const added = Object.keys(links).filter((k) => !st.links[k])
      get().save({ ...st, links })
      if (added.length) set({ toast: { text: `Auto-linked ${added.length} installed mod car${added.length > 1 ? 's' : ''} to career cars.`, tone: 'ok' } })
    }
  }
}))

export function installCareer() {
  const off = api.telemetry.onLap((e) => { useCareer.getState().onLap(e as LapEvent) })
  useCareer.getState().load().then(() => useCareer.getState().relink())
  let last = ''
  const unsub = useApp.subscribe((s) => { const k = `${s.carLibrary.cars.length}`; if (k !== last && useCareer.getState().loaded) { last = k; useCareer.getState().relink() } })
  if (api.screenshotMode) { (window as unknown as Record<string, unknown>).__apexCareer = useCareer; (window as unknown as Record<string, unknown>).__apexCareerEngine = careerEngine }
  return () => { off?.(); unsub() }
}
export { fmtCr }
