// Parc fermé: once a championship weekend is entered (Friday practice) the car's build stays
// as it is until the Sunday race is settled. Repairs, a service, and the engine map stay open.
import type { CareerState, Round } from './engine'
import { weekendSessionDate, WEEKEND_DAY_NAME } from './conditions'

export interface ParcFermeLock {
  locked: boolean
  round: Round | null
  unlocks: string | null
  message: string | null
}

const ACTIONS: Record<string, string> = {
  philosophy: 'Changing the build philosophy is',
  rebuild: 'An engine rebuild is',
  upgrade: 'Upgrades are',
  dyno: 'Dyno testing is'
}

/** The championship round currently under parc fermé, if any. */
export function parcFermeRound(st: Pick<CareerState, 'seasons'>): Round | null {
  for (const season of st.seasons) {
    if (season.done) continue
    const round = season.rounds.find((r) => r.status === 'entered')
    if (round) return round
  }
  return null
}

export function parcFermeMessage(st: Pick<CareerState, 'seasons'>, action: keyof typeof ACTIONS | string = 'upgrade'): string | null {
  const round = parcFermeRound(st)
  if (!round) return null
  const what = ACTIONS[action] ?? 'That change is'
  const friday = weekendSessionDate(round.date, 'practice')
  const sunday = weekendSessionDate(round.date, 'race')
  return `${what} unavailable: parc fermé is in force for R${round.index} ${round.track.name}, from ${WEEKEND_DAY_NAME.practice} practice (${friday}) until the ${WEEKEND_DAY_NAME.race} race (${sunday}) is over. Repairs, a service, and the Eco / Standard / Aggressive engine map stay available. This unlocks after the race is settled.`
}

export function parcFermeLock(st: Pick<CareerState, 'seasons'>): ParcFermeLock {
  const round = parcFermeRound(st)
  if (!round) return { locked: false, round: null, unlocks: null, message: null }
  return { locked: true, round, unlocks: weekendSessionDate(round.date, 'race'), message: parcFermeMessage(st, 'upgrade') }
}

/** Message when the action is locked, otherwise null. Callers throw their own career error. */
export function parcFermeBlock(st: Pick<CareerState, 'seasons'>, action: keyof typeof ACTIONS | string): string | null {
  return parcFermeMessage(st, action)
}
