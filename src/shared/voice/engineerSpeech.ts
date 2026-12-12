// v1.5.7 richer race-engineer lines (request: "update his phrases to contain more in depth speech"). The player is called by the
// Driver Profile name (callName + the pronunciation database / custom override). Core phrases are fixed text so ElevenLabs records
// each one once and the cache replays it forever; data lines (lap times, positions) are only voiced by ElevenLabs if opted in.
import { callName, spokenName } from './names'

const pick = (seed: string, xs: string[]) => { let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0; return xs[Math.abs(h) % xs.length] }
export const sayName = (profileName: string | null | undefined, custom: Record<string, string> = {}) => { const n = callName(profileName); return n ? spokenName(n, custom) : '' }
const withName = (name: string, s: string) => (name ? s.replace(/\{name\}/g, name) : s.replace(/,? ?\{name\}/g, ''))

/** Fixed engineer phrases (pre-recorded once per voice + name, then played from disk). */
export function corePhrases(name: string): string[] {
  return [
    'Radio check, {name}. Loud and clear.', 'Morning, {name}. Car is fuelled, tyres are warm, let us get to work.', 'Nice work, {name}. That is exactly what we needed.',
    'Box this lap, {name}. Box, box.', 'Stay calm, {name}. Breathe, reset, and hit your marks.', 'Good lap, {name}. Keep that rhythm.',
    'Push now, {name}. Everything you have got.', 'Bring it home, {name}. No risks.', 'That is a podium, {name}! Brilliant drive.',
    'Race win, {name}! Absolutely mega. Get yourself up there.', 'Damage on the car, {name}. Talk to me, how does it feel?', 'Sponsors will love that one, {name}.',
    'We are moving up, {name}. Promotion confirmed. The next tier is waiting.', 'Qualifying done, {name}. Let us talk about tomorrow.', 'Practice is over, {name}. I have the data, here is what I see.',
    'Tyres are past their best, {name}. Manage the rears through the long corners.'
  ].map((s) => withName(name, s))
}

export function practiceSpeech(name: string, breakdown: string, laps: number): string {
  const lead = pick(breakdown, [`Practice done${name ? `, ${name}` : ''}. ${laps} laps on the board.`, `Right${name ? ` ${name}` : ''}, practice is over and I have been through all ${laps} laps.`, `Good session${name ? `, ${name}` : ''}. Here is what the data says.`])
  return `${lead} ${breakdown} Take five, have a drink, and we will go again in qualifying.`
}
export function qualifyingSpeech(name: string, pos: number, field: number | null, basis: 'ac' | 'targets'): string {
  const n = name ? `, ${name}` : ''
  const where = basis === 'ac' ? 'in Assetto Corsa' : 'against the pace targets'
  if (pos === 1) return `Pole position${n}! P1 ${where}. Clean air into turn one tomorrow; all you have to do is nail the launch and control the pace.`
  if (pos <= 3) return `Front row territory${n}: P${pos} ${where}. The cars ahead are within reach. Get a good start, be patient through the first lap, and the race will come to you.`
  if (field && pos > field * 0.66) return `P${pos} ${where}${n}. Not where we want to be, but races are long. Look after the tyres early and we will pick people off when they start to struggle.`
  return `Qualified P${pos} ${where}${n}. Solid. There are points on the table from there if we keep it clean through the opening laps.`
}
export function raceSpeech(name: string, o: { pos: number; podium: boolean; clean?: boolean; rival?: string | null; rivalAhead?: boolean; basis: 'ac' | 'targets' }): string {
  const n = name ? `, ${name}` : ''
  const where = o.basis === 'ac' ? '' : ' against the pace targets'
  const rivalLine = o.rival ? (o.rivalAhead ? ` ${o.rival} finished ahead of us today; we will study where they found the time.` : ` And you beat ${o.rival}, which will sting them.`) : ''
  const clean = o.clean ? ' Clean race too, the sponsors notice that.' : ''
  if (o.pos === 1) return `Race win${n}! P1${where}. Absolutely mega drive from start to finish.${rivalLine}${clean} Get yourself up on that top step.`
  if (o.podium) return `That is a podium${n}. P${o.pos}${where}. Great points for the championship.${rivalLine}${clean} Let us look at the debrief and find the last bit for the win.`
  return `P${o.pos}${where}${n}.${rivalLine}${clean} Head up, let us look at the debrief together and find where the time went.`
}
export function briefingIntro(name: string, track: string, round: number, rival?: { name: string; tell: string } | null): string {
  return `${name ? `Morning, ${name}. ` : ''}Round ${round} at ${track}.${rival ? ` Keep an eye on ${rival.name}: ${rival.tell}.` : ''}`
}
