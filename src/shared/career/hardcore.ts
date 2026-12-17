// v1.4.4 Hardcore mode (career setting, default ON for new careers).
// ON:  restarting or quitting a career race/event = DNF (0 points, retirement, no prize; rivals and standings
//      move on). Practice restarts are fine; a qualifying restart forfeits the time (start from the back);
//      a rival challenge is a single attempt. AC crashing (no result written) gets a "crash, not a restart"
//      prompt with one appeal per season.
// OFF: restarts allowed; the result carries a "restarted" badge and a modest penalty (−10% prize per
//      restart, max −30%, and −1 reputation). Turning Hardcore off mid-career marks the career non-hardcore for good.
import { deliverRdPackages } from './upgradeSystem'
import { EVENT_TIERS, POINTS } from './catalog'
import type { CareerState, Round, RoundResult, SessionKind } from './engine'
import { CareerError, findRound, mapRound, news } from './engine'
import { updateRivalry } from './rivals'
import type { TelemetryFrame } from '../types'
import type { ParsedResult } from './acLaunch'
import { AC_FLAG_CHECKERED } from './sessionEnd'

export const HARDCORE_BANNER = 'Hardcore: restarting or quitting = DNF'
export type DnfReason = 'restart' | 'quit' | 'ac-closed'
export const DNF_TEXT: Record<DnfReason, string> = { restart: 'Restarted the session (Hardcore)', quit: 'Quit before the finish (Hardcore)', 'ac-closed': 'Assetto Corsa closed before the finish (Hardcore)' }
export const RESTART_PRIZE_CUT = 0.1, RESTART_PRIZE_CUT_MAX = 0.3

const fail = (m: string): never => { throw new CareerError(m) }

/** A hardcore career = Hardcore on now and never switched off. */
export const isHardcore = (st: Pick<CareerState, 'hardcore' | 'hardcoreBroken'>) => st.hardcore === true && !st.hardcoreBroken
/** Rules in force right now (a career that turned Hardcore back on still plays by the rules, but keeps its mark). */
export const hardcoreRules = (st: Pick<CareerState, 'hardcore'>) => st.hardcore === true
export function careerModeLabel(st: Pick<CareerState, 'hardcore' | 'hardcoreBroken' | 'started'>): { label: string; tone: 'red' | 'amber' | 'dim'; detail: string } {
  if (isHardcore(st)) return { label: 'Hardcore career', tone: 'red', detail: 'Restarting or quitting a career race = DNF. Never switched off.' }
  if (st.hardcoreBroken?.reason === 'turned-off') return { label: 'Non-hardcore career', tone: 'amber', detail: `Hardcore was switched off on ${new Date(st.hardcoreBroken.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}; this career stays marked non-hardcore${st.hardcore ? ' (Hardcore rules are back on)' : ''}.` }
  return { label: 'Standard career', tone: 'dim', detail: st.hardcore ? 'Hardcore rules on.' : 'Restarts allowed (badged, small penalty).' }
}

/** Settings toggle. Turning it off on a hardcore career needs confirm=true and marks the career permanently. */
export function setHardcore(st: CareerState, on: boolean, o: { confirm?: boolean; at?: string } = {}): CareerState {
  const at = o.at ?? new Date().toISOString()
  if (on === !!st.hardcore) return st
  if (!on) {
    if (st.started && isHardcore(st) && !o.confirm) fail('Confirm first: switching Hardcore off marks this career non-hardcore permanently.')
    const broken = st.hardcoreBroken ?? (st.started ? { at, reason: 'turned-off' as const } : undefined)
    const s = { ...st, hardcore: false, hardcoreBroken: broken }
    return st.started ? news(s, 'info', 'Hardcore mode switched off. Restarts are allowed now (badged, with a small penalty); this career is marked non-hardcore for good.', undefined, at) : s
  }
  const s = { ...st, hardcore: true }
  return st.started ? news(s, 'info', `Hardcore mode switched on: restarting or quitting a career race is a DNF.${st.hardcoreBroken ? ' The career keeps its non-hardcore mark.' : ''}`, undefined, at) : s
}

// ───────────────────────── restart detection (shared memory frames)

export interface RestartSignal { at: number; reasons: string[]; simSession?: number }
/**
 * Watches AC shared-memory frames for a session restart: completed laps going backwards, distance driven
 * this session dropping, the session clock jumping back up, or the current-lap clock jumping back without a
 * lap being completed (confirmed by one of the others). A session-type change (practice → race) is a new
 * session, not a restart. Pauses (status PAUSE) and pit-lane teleports (Esc → pits in practice) are ignored.
 */
export class RestartDetector {
  private prev: { laps: number; lapTime?: number; dist?: number; left?: number; session?: number } | null = null
  private lastFire = -Infinity
  /** Chequered flag seen: the results screen resetting the lap counter is not a restart. */
  private finished = false
  constructor(private o: { minDistDrop?: number; minClockJump?: number; cooldownS?: number } = {}) {}
  reset() { this.prev = null; this.finished = false }
  /** v1.5.33: the session-end monitor latched a finish. Nothing after that (results screen, cool-down lap, the
   * player quitting, AC resetting its counters) is a restart. Cleared by reset() when AC closes. */
  markFinished() { this.finished = true }
  get isFinished() { return this.finished }
  push(f: Pick<TelemetryFrame, 'lap' | 'lapTime' | 'distanceTraveled' | 'sessionTimeLeft' | 'simSession' | 'paused' | 'time' | 'flag' | 'simStatus'> & Partial<Pick<TelemetryFrame, 'numberOfLaps'>>, now = f.time): RestartSignal | null {
    if (f.paused || f.simStatus === 3) return null
    // Replay or the menu (status not live). The next live frame is a new session.
    if (f.simStatus != null && f.simStatus !== 2) { this.prev = null; return null }
    const cur = { laps: Math.max(0, (f.lap ?? 1) - 1), lapTime: f.lapTime, dist: f.distanceTraveled, left: f.sessionTimeLeft, session: f.simSession }
    if (f.flag === AC_FLAG_CHECKERED && cur.laps > 0) this.finished = true
    // v1.5.33: the race distance is done (AC numberOfLaps), with or without a flag reading
    if (f.simSession === 2 && typeof f.numberOfLaps === 'number' && f.numberOfLaps > 0 && cur.laps >= f.numberOfLaps) this.finished = true
    const p = this.prev
    this.prev = cur
    if (this.finished) return null
    if (!p) return null
    if (p.session !== undefined && cur.session !== undefined && p.session !== cur.session) return null // new session
    const reasons: string[] = []
    const distDrop = p.dist !== undefined && cur.dist !== undefined && p.dist - cur.dist > (this.o.minDistDrop ?? 50)
    if (cur.laps < p.laps) reasons.push(`completed laps reset ${p.laps} → ${cur.laps}`)
    if (distDrop) reasons.push(`distance this session reset ${Math.round(p.dist!)} m → ${Math.round(cur.dist!)} m`)
    if (p.left !== undefined && cur.left !== undefined && p.left > 0 && cur.left - p.left > (this.o.minClockJump ?? 10)) reasons.push(`session clock jumped back ${Math.round(cur.left - p.left)} s`)
    const lapClockBack = p.lapTime !== undefined && cur.lapTime !== undefined && cur.laps === p.laps && p.lapTime - cur.lapTime > 3
    if (lapClockBack && reasons.length) reasons.push('current-lap clock (iCurrentTime) jumped back')
    else if (lapClockBack && p.laps === 0 && p.dist === undefined) reasons.push('current-lap clock (iCurrentTime) jumped back on lap 1') // no distance channel: the lap-1 clock reset is the only sign
    if (!reasons.length) return null
    if (now - this.lastFire < (this.o.cooldownS ?? 5)) return null
    this.lastFire = now
    return { at: now, reasons, simSession: cur.session }
  }
}

/** Evidence of a restart or early quit from AC's race_out.json compared with what Apex saw live. */
export function resultChecks(res: ParsedResult | null, o: { kind: SessionKind; liveLaps?: number }): { quit: boolean; restarted: boolean; detail: string } {
  if (!res || !res.ok) return { quit: false, restarted: false, detail: '' }
  const n = res.playerLaps.length
  // An empty lap list with live laps still on the clock is a missing file, not a restart.
  const fileOmittedLaps = n === 0 && (o.liveLaps ?? 0) > 0
  const restarted = !fileOmittedLaps && (o.liveLaps ?? 0) > n
  const quit = o.kind === 'race' && (res.lapsCount ?? 0) > 0 && n < (res.lapsCount ?? 0) && !fileOmittedLaps
  return { quit, restarted, detail: [quit ? `${n} of ${res.lapsCount} laps completed` : '', restarted ? `Apex saw ${o.liveLaps} laps but AC's result has ${n} (the session was restarted)` : ''].filter(Boolean).join('; ') }
}

// ───────────────────────── outcomes

export type RestartOutcome = { action: 'allowed' | 'dnf' | 'quali-forfeit' | 'badge'; message: string }
/** What a detected restart means for this session kind under the career's current rules. */
export function restartRule(st: Pick<CareerState, 'hardcore'>, kind: SessionKind | 'challenge'): RestartOutcome {
  if (kind === 'practice') return { action: 'allowed', message: 'Practice restart: fine, practice laps carry on.' }
  if (!hardcoreRules(st)) return { action: 'badge', message: `Restart allowed (Hardcore off): the result gets a “restarted” badge and −${RESTART_PRIZE_CUT * 100}% prize per restart (max −${RESTART_PRIZE_CUT_MAX * 100}%).` }
  if (kind === 'qualifying') return { action: 'quali-forfeit', message: 'Hardcore: qualifying restart forfeits your time. You start from the back.' }
  if (kind === 'challenge') return { action: 'dnf', message: 'Hardcore: a challenge is a single attempt. Restarting ends it as a loss.' }
  return { action: 'dnf', message: 'Hardcore: restarting the race is a DNF.' }
}

/** Non-hardcore restart: count it on the round (badge + penalty at settlement) and −1 reputation. */
export function recordRestart(st: CareerState, roundId: string, kind: SessionKind, at = new Date().toISOString()): CareerState {
  const f = findRound(st, roundId) ?? fail('Round not found.')
  if (kind === 'practice') return st
  let s = mapRound(st, roundId, (r) => ({ ...r, restarts: (r.restarts ?? 0) + 1, restartLog: [...(r.restartLog ?? []), { at, kind }] }))
  s = { ...s, reputation: Math.max(0, (s.reputation ?? 0) - 1) }
  return news(s, 'info', `R${f.round.index} ${kind} restarted at ${f.round.track.name}: “restarted” badge on the result, −1 reputation.`, undefined, at)
}

/** Hardcore qualifying restart: the time is forfeit, you start from the back. */
export function forfeitQualifying(st: CareerState, roundId: string, at = new Date().toISOString()): CareerState {
  const f = findRound(st, roundId) ?? fail('Round not found.')
  let s = mapRound(st, roundId, (r) => ({ ...r, qualiForfeit: { at, reason: 'Qualifying restarted (Hardcore)' }, qualifying: r.qualifying ? { ...r.qualifying, position: undefined } : r.qualifying }))
  s = { ...s, active: s.active?.roundId === roundId && s.active.kind === 'qualifying' ? null : s.active }
  return news(s, 'info', `Hardcore: qualifying restarted at ${f.round.track.name}. Time forfeit, you start R${f.round.index} from the back.`, undefined, at)
}

/** Rivals' finishing order when you retire: AC's order when known, else by their pace (deterministic). */
export function dnfRivalOrder(season: { rivals: { id: string; name: string; pace: number }[] }, acOrder?: { id: string; position: number }[]) {
  if (acOrder?.length) return acOrder
  return [...season.rivals].sort((a, b) => a.pace - b.pace || a.id.localeCompare(b.id)).map((r, i) => ({ id: r.id, position: i + 1 }))
}

/** Retire from a race/event: 0 points, retirement recorded, no prize; rivals score and rivalries move on. */
export function settleDnf(st: CareerState, roundId: string, reason: DnfReason, o: { detail?: string; acOrder?: { id: string; position: number }[]; fixture?: boolean; at?: string } = {}): CareerState {
  const at = o.at ?? new Date().toISOString()
  const f = findRound(st, roundId) ?? fail('Round not found.')
  const { season, round } = f
  if (round.status === 'done') fail('Round already settled.')
  if (round.status !== 'entered') fail('Enter the round first.')
  const order = dnfRivalOrder(season, o.acOrder)
  const field = season.rivals.length + 1
  const result: RoundResult = { position: field, points: 0, prize: 0, bonuses: [], costs: 0, basis: o.acOrder?.length ? 'ac-result' : 'pace-target', clean: false, fixture: o.fixture, dnf: { reason, detail: o.detail ?? DNF_TEXT[reason] } }
  if (o.fixture) return mapRound(st, roundId, (r) => ({ ...r, result }))
  const rivalPts = new Map(order.map((x) => [x.id, POINTS[x.position - 1] ?? 0]))
  let s: CareerState = {
    ...st, active: st.active?.roundId === roundId ? null : st.active,
    stats: { ...st.stats, races: st.stats.races + 1, retirements: (st.stats.retirements ?? 0) + 1 },
    seasons: st.seasons.map((ss) => (ss.id !== season.id ? ss : { ...ss, rivals: ss.rivals.map((rv) => ({ ...rv, points: rv.points + (rivalPts.get(rv.id) ?? 0) })), rounds: ss.rounds.map((r) => (r.id === roundId ? { ...r, status: 'done' as const, result, rivalResults: order.map((x) => ({ id: x.id, quali: 0, race: 0, position: x.position, points: rivalPts.get(x.id) ?? 0 })) } : r)) }))
  }
  s = updateRivalry(s, season.series, field, order.map((x) => ({ name: season.rivals.find((r) => r.id === x.id)?.name ?? x.id, position: x.position })))
  void EVENT_TIERS
  // v1.5.43 mid-season R&D packages fall due on DNF rounds too
  return deliverRdPackages(news(s, 'result', `DNF at ${round.track.name} (R${round.index}): ${o.detail ?? DNF_TEXT[reason]}. 0 points, no prize money.`, undefined, at), season.id, at)
}

// ───────────────────────── crash appeals

export const appealsLeft = (st: CareerState, seasonNo: number) => ((st.appeals ?? []).some((a) => a.season === seasonNo) ? 0 : 1)
/** "Crash, not a restart": one appeal per season. The round stays open (no DNF) and can be launched again. */
export function appealCrash(st: CareerState, roundId: string, at = new Date().toISOString()): CareerState {
  const f = findRound(st, roundId) ?? fail('Round not found.')
  const pc = st.pendingCrash
  if (!pc || pc.roundId !== roundId) return fail('There is no crash to appeal for this round.')
  if (!appealsLeft(st, f.season.number)) fail(`Your one crash appeal for Season ${f.season.number} is used. The session counts as a DNF.`)
  const s: CareerState = { ...st, pendingCrash: null, appeals: [...(st.appeals ?? []), { season: f.season.number, roundId, at, kind: pc.kind }], active: st.active?.roundId === roundId ? { ...st.active, laps: [] } : st.active }
  return news(s, 'info', `Crash appeal accepted for R${f.round.index} ${f.round.track.name} (Season ${f.season.number}'s only appeal). Re-run the ${pc.kind}; no DNF.`, undefined, at)
}
/** Accept the DNF for a pending crash (or when no appeal is left). Qualifying: time forfeit instead. */
export function acceptCrashDnf(st: CareerState, at = new Date().toISOString()): CareerState {
  const p = st.pendingCrash ?? fail('Nothing to settle.')
  const base = { ...st, pendingCrash: null }
  if (p.kind === 'qualifying') return forfeitQualifying(base, p.roundId, at)
  if (p.kind === 'practice') return { ...base, active: null }
  return settleDnf(base, p.roundId, 'ac-closed', { at })
}

export const roundBadges = (r: Round) => [...(r.restarts ? [`Restarted ×${r.restarts}`] : []), ...(r.qualiForfeit ? ['Quali forfeited'] : []), ...(r.result?.dnf ? ['DNF'] : [])]
