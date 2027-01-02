// Driver attitude for the career press room. It starts from the choice on Driver & kit
// and then moves with press answers and results. Teams and sponsors prefer an attitude;
// a close match raises the offer, a clash lowers it.
import type { CareerState } from './engine'
import type { InterviewTone } from './interviews'

export const DRIVER_ATTITUDES = ['confident', 'humble', 'show-off', 'shy', 'aggressive', 'calculated', 'rebellious', 'team-player'] as const
export type DriverAttitude = (typeof DRIVER_ATTITUDES)[number]

export const ATTITUDE_LABEL: Record<DriverAttitude, string> = {
  confident: 'Confident', humble: 'Humble', 'show-off': 'Show-off', shy: 'Shy',
  aggressive: 'Aggressive', calculated: 'Calculated', rebellious: 'Rebellious', 'team-player': 'Team player'
}

export function isDriverAttitude(v: unknown): v is DriverAttitude {
  return typeof v === 'string' && (DRIVER_ATTITUDES as readonly string[]).includes(v)
}

const TONE_PULL: Partial<Record<InterviewTone, DriverAttitude>> = {
  bold: 'confident', humble: 'humble', 'sponsor-plug': 'show-off', deflect: 'shy',
  'trash-talk': 'aggressive', technical: 'calculated', 'contradict-stewards': 'rebellious',
  diplomatic: 'team-player', 'own-it': 'humble', 'mind-games': 'calculated', 'blame-car': 'rebellious', 'blame-crew': 'aggressive'
}

export function chosenAttitude(st: Pick<CareerState, 'driverAttitude'>): DriverAttitude {
  return isDriverAttitude(st.driverAttitude) ? st.driverAttitude : 'calculated'
}

/** Attitude after the saved choice, recent press tones, and the last results. */
export function currentAttitude(st: CareerState): DriverAttitude {
  const scores: Record<DriverAttitude, number> = {
    confident: 0, humble: 0, 'show-off': 0, shy: 0, aggressive: 0, calculated: 1, rebellious: 0, 'team-player': 0
  }
  scores[chosenAttitude(st)] += 4
  for (const done of Object.values(st.interviews?.done ?? {})) {
    for (const aid of Object.values(done.answers)) {
      const tone = aid.split(':').pop() as InterviewTone
      const pull = TONE_PULL[tone]
      if (pull) scores[pull] += 1
    }
  }
  const recent = st.seasons.flatMap((s) => s.rounds).filter((r) => r.result && !r.result.fixture).slice(-6)
  const wins = recent.filter((r) => r.result && !r.result.dnf && r.result.position === 1).length
  const dnfs = recent.filter((r) => r.result?.dnf).length
  if (wins >= 2) scores.confident += 2
  if (dnfs >= 2) scores.aggressive += 1
  if (recent.length >= 3 && wins === 0 && dnfs === 0) scores.calculated += 1
  return (Object.entries(scores) as [DriverAttitude, number][]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]
}

export function setDriverAttitude(st: CareerState, attitude: DriverAttitude): CareerState {
  if (!isDriverAttitude(attitude)) return st
  return { ...st, driverAttitude: attitude }
}

const TEAM_PREF: DriverAttitude[] = ['team-player', 'calculated', 'confident', 'humble', 'aggressive', 'show-off', 'shy', 'rebellious']
const SPONSOR_PREF: DriverAttitude[] = ['show-off', 'confident', 'team-player', 'calculated', 'humble', 'aggressive', 'shy', 'rebellious']

function hashPick(id: string, pool: DriverAttitude[]): DriverAttitude {
  let h = 0
  for (const ch of id) h = (h * 33 + ch.charCodeAt(0)) >>> 0
  return pool[h % pool.length]
}

export function teamAttitude(teamId: string): DriverAttitude { return hashPick(teamId, TEAM_PREF) }
export function sponsorAttitude(sponsorId: string): DriverAttitude { return hashPick(sponsorId, SPONSOR_PREF) }

/** 0 clash … 1 same attitude. Neighbours on the list count as a partial match. */
export function attitudeFit(driver: DriverAttitude, preferred: DriverAttitude): number {
  if (driver === preferred) return 1
  const near: Record<DriverAttitude, DriverAttitude[]> = {
    confident: ['calculated', 'show-off'], humble: ['team-player', 'shy'], 'show-off': ['confident', 'aggressive'],
    shy: ['humble', 'calculated'], aggressive: ['rebellious', 'confident'], calculated: ['confident', 'team-player'],
    rebellious: ['aggressive', 'show-off'], 'team-player': ['humble', 'calculated']
  }
  return near[driver].includes(preferred) ? 0.55 : 0.15
}

/** Salary and bonus multiplier from attitude fit. Match pays up to +12%, a clash costs up to 10%. */
export function attitudePayFactor(driver: DriverAttitude, preferred: DriverAttitude): number {
  const fit = attitudeFit(driver, preferred)
  if (fit >= 1) return 1.12
  if (fit >= 0.5) return 1.04
  return 0.9
}

export function attitudeNote(driver: DriverAttitude, preferred: DriverAttitude, who: string): string {
  const fit = attitudeFit(driver, preferred)
  if (fit >= 1) return `${who} want a ${ATTITUDE_LABEL[preferred].toLowerCase()} driver. Your attitude matches, so the offer is stronger.`
  if (fit >= 0.5) return `${who} lean ${ATTITUDE_LABEL[preferred].toLowerCase()}. Your attitude is close enough.`
  return `${who} want a ${ATTITUDE_LABEL[preferred].toLowerCase()} driver. Your ${ATTITUDE_LABEL[driver].toLowerCase()} attitude costs you on this offer.`
}
