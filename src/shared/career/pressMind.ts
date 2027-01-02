// Short psychological read of a press answer, and the live context a conference should mention.
import { teamOffers } from './engine'
import type { CareerState } from './engine'
import type { InterviewAnswer, InterviewFacts, InterviewTone } from './interviews'
import { ATTITUDE_LABEL, currentAttitude } from './driverAttitude'

const MIND: Record<InterviewTone, string> = {
  'own-it': 'Owning the result shows composure. The room hears a driver who can take a bad day without hiding behind the car.',
  'blame-car': 'Blaming the car is a deflection. It protects the ego for a moment and tells the team the driver is not ready to share the fault.',
  'blame-crew': 'Turning on the crew is aggression pointed inward. Mechanics remember that sentence longer than the journalist does.',
  'sponsor-plug': 'The sponsor line is a show of commercial instinct. It lands when the objective is live, and it sounds rehearsed when the race was the story.',
  technical: 'The technical answer is calculated. It keeps emotion out of the quote and gives the engineers something they can use.',
  'mind-games': 'The mind game is controlled pressure. It can unsettle a rival, and it can also look like the driver is more interested in the headline than the lap.',
  'trash-talk': 'Trash talk is open aggression. Fans split on it, and a rival who finished ahead will treat it as fuel.',
  deflect: 'The deflection is shy of the question. It avoids a mistake and leaves the journalist, and the fans, to fill the silence.',
  'contradict-stewards': 'Contradicting the stewards is rebellious. It reads as conviction to some fans and as a discipline problem to the team.',
  humble: 'The humble answer lowers the temperature. It costs a little swagger and buys trust with the team and the quieter sponsors.',
  bold: 'The bold line is confidence without a hedge. It raises the stakes for the next round, which is the point.',
  diplomatic: 'The diplomatic answer is a team-player move. It keeps every door open and gives nobody a clean quote to attack.'
}

export function psychAnalysis(answer: InterviewAnswer, facts: InterviewFacts): string {
  const base = MIND[answer.tone]
  const extra = facts.dnf
    ? 'After a retirement the same tone is judged harder, because the paddock is listening for excuses.'
    : facts.position === 1
      ? 'A win gives the driver room, so the tone is read as character rather than damage control.'
      : 'The result sits in the middle of the order, so the tone matters more than the finishing position.'
  return `${base} ${extra}`
}

export function livePressHooks(st: CareerState): string[] {
  const hooks: string[] = []
  const offers = teamOffers(st)
  if (offers[0]) hooks.push(`${offers[0].name} have a seat offer on the table.`)
  const sponsor = st.sponsors[0]
  if (sponsor) hooks.push(`${sponsor.id} is watching how the driver talks about the deal.`)
  if (st.team) hooks.push(`The current contract with ${st.team.id} is part of the story.`)
  const rival = st.rivalRoster?.[0]
  if (rival) hooks.push(`${rival.name} is the name the room wants mentioned.`)
  hooks.push(`The paddock currently reads the driver as ${ATTITUDE_LABEL[currentAttitude(st)].toLowerCase()}.`)
  return hooks
}
