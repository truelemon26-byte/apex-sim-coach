// Parc fermé: from Friday practice until the Sunday race is settled, the car stays as it is.
// Repairs, a service, and the Eco / Standard / Aggressive engine map stay open.
import { CareerError, type CareerState } from './engine'
import { practiceDay } from './seasonCalendar'
import { dayOf, fmtDay } from './conditions'

export function parcFermeRound(st: Pick<CareerState, 'seasons'>) {
  const season = st.seasons.find((s) => !s.done)
  return season?.rounds.find((r) => r.status === 'entered') ?? null
}

export function parcFermeLocked(st: Pick<CareerState, 'seasons'>): boolean {
  return !!parcFermeRound(st)
}

export function parcFermeReason(st: Pick<CareerState, 'seasons'>, what: string): string | null {
  const round = parcFermeRound(st)
  if (!round) return null
  const friday = practiceDay(round.date)
  const sunday = dayOf(round.date)
  return `${what} unavailable: parc fermé is in force for R${round.index} ${round.track.name}, from Friday practice (${fmtDay(friday)}) until the Sunday race (${fmtDay(sunday)}) is over. Repairs, a service, and the Eco / Standard / Aggressive engine map stay available. This unlocks after the race is settled.`
}

export function assertParcFermeOpen(st: Pick<CareerState, 'seasons'>, what: string): void {
  const reason = parcFermeReason(st, what)
  if (reason) throw new CareerError(reason)
}
