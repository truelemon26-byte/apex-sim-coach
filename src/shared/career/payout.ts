// v1.5.4 session pay (request: "Ensure after every session i get a minimum 250 apex coins rising with performance as well
// as sponsorship and race winnings").
//
// Every completed career session (practice, qualifying, each timed stage, sprint, race, Clubman Cup race) pays at least
// SESSION_PAYOUT_MIN Apex Credits, plus performance bonuses from the session's own recorded data: clean laps, pace vs the
// round's reference, finishing / grid position, consistency, a clean session and a personal best. It is its own ledger
// entry (kind 'session'), paid on top of — never instead of — prize money, bonuses, sponsor retainers and objectives.
// FIXTURE sessions are shown but never paid. Paying twice for the same session is impossible (ledger ref).
import { fmtCr } from './catalog'
import { mapRound, news, tx, type CareerLap, type CareerState, type SessionKind } from './engine'

export const SESSION_PAYOUT_MIN = 250
export const SESSION_BONUS = {
  cleanLap: 20, cleanLapCap: 12,
  paceAtTarget: 200, paceWithin1: 120, paceWithin2: 60,
  position: [400, 260, 180, 100, 100, 40, 40, 40, 40, 40] as readonly number[],
  consistency: 80, cleanSession: 60, personalBest: 100
} as const

export type PayoutKind = SessionKind | 'cup'
export interface PayoutLine { label: string; amount: number }
export interface SessionPayout { total: number; lines: PayoutLine[]; floor: number }
export interface SessionPayoutInput {
  kind: PayoutKind
  laps: Pick<CareerLap, 'time' | 'valid' | 'timing'>[]
  /** the round's pace reference (s), when there is one */
  ref?: number | null
  /** grid / finishing position (qualifying, race, sprint, cup), null for practice and stages */
  position?: number | null
  /** best lap before this session on this track in this car (s), for the personal-best bonus */
  previousBest?: number | null
  /** the session ended with damage on the car */
  damaged?: boolean
  /** false = did not finish (DNF): only the minimum is paid */
  finished?: boolean
}

export function sessionPayout(i: SessionPayoutInput): SessionPayout {
  const lines: PayoutLine[] = [{ label: 'Session pay (minimum)', amount: SESSION_PAYOUT_MIN }]
  const counted = i.laps.filter((l) => l.timing !== 'unreliable')
  const valid = counted.filter((l) => l.valid && l.time > 0)
  if (i.finished !== false) {
    const clean = Math.min(SESSION_BONUS.cleanLapCap, valid.length)
    if (clean) lines.push({ label: `${clean} clean lap${clean > 1 ? 's' : ''} × ${SESSION_BONUS.cleanLap}`, amount: clean * SESSION_BONUS.cleanLap })
    const best = valid.length ? Math.min(...valid.map((l) => l.time)) : null
    if (best && i.ref && i.ref > 0) {
      const ratio = best / i.ref
      const amt = ratio <= 1 ? SESSION_BONUS.paceAtTarget : ratio <= 1.01 ? SESSION_BONUS.paceWithin1 : ratio <= 1.02 ? SESSION_BONUS.paceWithin2 : 0
      if (amt) lines.push({ label: ratio <= 1 ? 'Pace: on or under the target lap' : `Pace: within ${ratio <= 1.01 ? 1 : 2}% of the target lap`, amount: amt })
    }
    if (i.position && i.position >= 1 && (i.kind === 'qualifying' || i.kind === 'race' || i.kind === 'cup' || i.kind === 'stage')) {
      const base = SESSION_BONUS.position[i.position - 1] ?? 0
      const amt = Math.round(base * (i.kind === 'qualifying' ? 0.5 : 1))
      if (amt) lines.push({ label: `${i.kind === 'qualifying' ? 'Grid' : 'Finish'} P${i.position}`, amount: amt })
    }
    if (valid.length >= 3) {
      const t = valid.map((l) => l.time)
      if (Math.max(...t) - Math.min(...t) <= 1.0) lines.push({ label: 'Consistency (lap spread ≤ 1.0 s)', amount: SESSION_BONUS.consistency })
    }
    if (counted.length && counted.every((l) => l.valid) && !i.damaged) lines.push({ label: 'Clean session: no cuts, no damage', amount: SESSION_BONUS.cleanSession })
    if (best && i.previousBest && best < i.previousBest) lines.push({ label: 'Personal best here', amount: SESSION_BONUS.personalBest })
  }
  const total = Math.max(SESSION_PAYOUT_MIN, lines.reduce((a, l) => a + l.amount, 0))
  return { total, lines, floor: SESSION_PAYOUT_MIN }
}

export interface SessionReward { key: string; kind: PayoutKind; label: string; total: number; lines: PayoutLine[]; at: string; fixture?: boolean }
export const sessionRewardRef = (key: string) => `session:${key}`

/** Pay a session (one ledger entry, ref session:<key>) and keep the breakdown on the round. FIXTURE: recorded, not paid. Idempotent. */
export function paySession(st: CareerState, o: { key: string; roundId?: string; kind: PayoutKind; label: string; payout: SessionPayout; fixture?: boolean; at?: string }): CareerState {
  const at = o.at ?? new Date().toISOString()
  const ref = sessionRewardRef(o.key)
  if (st.ledger.some((e) => e.ref === ref)) return st
  const reward: SessionReward = { key: o.key, kind: o.kind, label: o.label, total: o.payout.total, lines: o.payout.lines, at, ...(o.fixture ? { fixture: true } : {}) }
  let s = st
  if (!o.fixture) s = tx(s, o.payout.total, 'session', `${o.label}: session pay (${o.payout.lines.length - 1} bonus line${o.payout.lines.length === 2 ? '' : 's'})`, ref, at)
  if (o.roundId) s = mapRound(s, o.roundId, (r) => ({ ...r, rewards: [...(r.rewards ?? []).filter((x) => x.key !== o.key), reward] }))
  return o.fixture ? s : news(s, 'result', `${o.label}: +${fmtCr(o.payout.total)} session pay.`, undefined, at)
}
