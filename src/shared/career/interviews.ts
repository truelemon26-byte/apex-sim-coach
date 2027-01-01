// v1.5.7 Driver Interviews (request: "add driver interviews rewarding apex coins for good answers make answers tricky and detailed
// not one line boring text"). Press sessions are built from the real career: the last result, grid slot, damage, the closest rival,
// the active sponsor and its open objective, the team and the championship. Every answer is a 2–4 sentence quote with a genuine
// trade-off; nothing marks the "right" one. Scoring reads the situation (blaming the car after your own crash backfires, a natural
// sponsor mention while their objective is live pays extra, composure under a rival's jab earns top marks, contradicting the stewards
// costs you). Each interview pays once (CareerState.interviews), through the ledger.
// v1.5.34: the bank is 85+ templates (interviewBank.ts), sessions are 4 questions picked by context (outcome, story, people,
// paddock), and a question asked in any of the previous INTERVIEW_COOLDOWN_ROUNDS press sessions is never asked again until it
// has rested (chronological plan over every settled round + the persisted CareerState.interviews.recent history).
import { SPONSORS, TEAMS } from './catalog'
import { news, rng, teamOffers, tx, type CareerState, type Round, type Season } from './engine'
import { formatCarLabel, carWithArticle, fnvHash, mediaMemoryOf, pickWithoutRepeat, recordMediaUse, resolvePlayerCar, seriesDisplayName } from './mediaText'
import { teammateView } from './teamLife'
import { performanceImpact } from './damage'
import { addDays, dayOf, nightPlanFor } from './conditions'
import { calendarDate } from './calendar'
import { EXTRA_BANK, P, rf, rv, sp, type Tpl } from './interviewBank'
import { currentAttitude, attitudePayFactor, sponsorAttitude, teamAttitude } from './driverAttitude'
import { livePressHooks, psychAnalysis } from './pressMind'

export type InterviewTone = 'own-it' | 'blame-car' | 'blame-crew' | 'sponsor-plug' | 'technical' | 'mind-games' | 'trash-talk' | 'deflect' | 'contradict-stewards' | 'humble' | 'bold' | 'diplomatic'
export type InterviewContext = 'pre-race' | 'post-race' | 'win' | 'podium' | 'incident' | 'damage' | 'post-quali' | 'rival' | 'sponsor' | 'team' | 'championship' | 'paddock'
  | 'points' | 'midfield' | 'backmarker' | 'comeback' | 'dropped' | 'weather' | 'milestone' | 'streak' | 'contract' | 'cup' | 'strategy'
export interface InterviewFacts {
  track: string; series: string; car: string; round: number
  position?: number; grid?: number; field?: number; dnf?: boolean; dnfReason?: string
  damagePct: number; fault: 'self' | 'other' | 'none'; clean?: boolean
  rival?: { name: string; position: number; ahead: boolean }
  sponsor?: { name: string; objective: string | null }
  team?: string
  champPos?: number; champGap?: number
  /** v1.5.34: grid minus finish (positive = places gained) */
  gained?: number
  /** v1.5.34: conditions the race really ran in (recorded at launch; time of day falls back to the round's night plan) */
  wet?: boolean; timeOfDay?: 'day' | 'dusk' | 'night'
  /** v1.5.34: career milestones from real settled rounds */
  firstWin?: boolean; firstPodium?: boolean; races?: number; winStreak?: number; podiumStreak?: number
  /** v1.5.34: rounds still to run in this season, and whether a Clubman Cup season is live */
  roundsLeft?: number; cupActive?: boolean
  /** v1.5.56: richer car, teammate, steward, gap, offer, tier & track-history context */
  carMake?: string; carModel?: string; carYear?: number
  teammate?: string
  penalties?: number
  gapToWin?: number
  seriesTier?: number
  hasTeamOffer?: boolean; teamOfferName?: string
  trackVisits?: number
  isPreRace?: boolean
}
export interface InterviewAnswer { id: string; tone: InterviewTone; text: string }
export interface InterviewQuestion { id: string; context: InterviewContext; journalist: string; outlet: string; tag: string; text: string; answers: InterviewAnswer[] }
export interface Interview { id: string; at: string; title: string; tag: string; facts: InterviewFacts; questions: InterviewQuestion[] }
export interface InterviewScore { points: number; credits: number; sponsorBonus: number; fanBonus: number; fine: number; rep: number; reaction: string; analysis?: string }
export interface InterviewResult { at: string; title: string; answers: Record<string, string>; scores: Record<string, InterviewScore>; credits: number; fine: number; rep: number; breakdown: { label: string; amount: number }[]; headline: string; quote: string }
export interface InterviewRecent { id: string; roundAt: string; interview: string }
export interface InterviewMiss { at: string; title: string; status: 'expired' }
export interface InterviewState { done: Record<string, InterviewResult>; /** v1.5.34: question ids asked in recent press sessions (newest last, capped) */ recent?: InterviewRecent[]; /** Closed once the weekend moved on. No fine. */ missed?: Record<string, InterviewMiss> }
/** Questions in a press session. */
export const INTERVIEW_QUESTIONS = 4
/** A question rests for this many press sessions before it can be asked again. */
export const INTERVIEW_COOLDOWN_ROUNDS = 12
/** How many asked questions the save remembers. */
export const INTERVIEW_RECENT_KEEP = 64

export const MEDIA_BONUS: Record<number, number> = { 3: 200, 2: 130, 1: 60, 0: 0, [-1]: 0, [-2]: 0, [-3]: 0 }
export const INTERVIEW_CAP = 650
const clampPts = (n: number) => Math.max(-3, Math.min(3, n))

/** How an answer lands in this situation: points −3..+3 plus the journalist's reasoning. */
export function scoreAnswer(tone: InterviewTone, ctx: InterviewContext, f: InterviewFacts): InterviewScore {
  let p = 0, reaction = '', sponsorBonus = 0, fanBonus = 0
  const bad = !!f.dnf || f.damagePct >= 20
  const behindRival = !!f.rival && f.rival.ahead
  const glory = ctx === 'win' || ctx === 'podium' || ctx === 'milestone' || ctx === 'streak'
  const techy = ctx === 'post-quali' || ctx === 'damage' || ctx === 'post-race' || ctx === 'strategy' || ctx === 'weather' || ctx === 'dropped' || ctx === 'midfield' || ctx === 'backmarker' || ctx === 'points' || ctx === 'comeback'
  switch (tone) {
    case 'own-it':
      p = f.fault === 'self' ? 3 : bad ? 2 : glory ? 0 : 1
      reaction = f.fault === 'self' ? 'Owning a mistake the replay already showed earned instant respect in the paddock.' : bad ? 'Taking the hit for the team reads well, even if it was not all on you.' : ctx === 'win' || ctx === 'podium' ? 'Self-criticism on a good day sounded oddly flat; the fans wanted a bit of joy.' : 'Honest and measured. Nobody will quote it, nobody will hold it against you.'
      break
    case 'blame-car':
      p = f.fault === 'self' ? -3 : bad && f.fault === 'other' ? 0 : -1
      reaction = f.fault === 'self' ? 'The onboard shows a driver error, so blaming the car went down terribly with the mechanics and the press.' : bad ? 'With that much damage the car complaint is fair, but it still sounds like an excuse.' : 'Pointing at the car when it ran fine raised eyebrows in the garage.'
      break
    case 'blame-crew':
      p = -3; reaction = 'Throwing the crew under the bus in public is the fastest way to lose a garage. The story is now about morale, not the race.'
      break
    case 'sponsor-plug':
      p = f.sponsor ? (f.sponsor.objective ? 3 : 1) : -1
      sponsorBonus = f.sponsor ? (f.sponsor.objective ? 150 : 50) : 0
      reaction = f.sponsor ? (f.sponsor.objective ? `${f.sponsor.name} loved hearing their campaign woven in naturally while the objective is live.` : `A tidy mention for ${f.sponsor.name}; it pleased the partner without sounding scripted.`) : 'Name-dropping partners you do not have sounded like an audition for an advert.'
      break
    case 'technical':
      p = techy ? 2 : 1
      reaction = 'Specific and credible: engineers nodded along and the specialist press ran the detail.'
      break
    case 'mind-games':
      p = f.rival ? (ctx === 'rival' || ctx === 'championship' ? 3 : 2) : 1
      fanBonus = f.rival ? 80 : 0
      reaction = f.rival ? `Calm, sharp, and it clearly got under ${f.rival.name.split(' ')[0]}'s skin without crossing a line. Perfect paddock theatre.` : 'A clever line, though without a clear target it drifted a little.'
      break
    case 'trash-talk':
      p = behindRival ? -3 : ctx === 'win' ? 0 : -2
      fanBonus = !behindRival && ctx === 'win' ? 60 : 0
      reaction = behindRival ? `Trash-talking someone who finished ahead of you is a gift to them. ${f.rival?.name ?? 'Your rival'} will be smiling at that one.` : ctx === 'win' ? 'The fans lapped it up, the stewards and sponsors less so. A coin-flip of a quote.' : 'Reckless. It made headlines, but not the kind sponsors pay for.'
      break
    case 'deflect':
      p = f.fault === 'other' ? 1 : f.fault === 'self' ? -1 : 0
      reaction = f.fault === 'self' ? 'Dodging a question the replay already answered made it look worse.' : f.fault === 'other' ? 'Sensible to stay out of the stewards\' way while the incident is reviewed.' : 'A non-answer. Polite, forgettable.'
      break
    case 'contradict-stewards':
      p = -3; reaction = 'Publicly contradicting the stewards and the telemetry is a PR own goal and invites a closer look next time.'
      break
    case 'humble':
      p = glory || ctx === 'backmarker' ? 2 : 1
      reaction = glory ? 'Gracious in victory: the quote people share is the one that thanks the crew.' : 'Grounded and likeable.'
      break
    case 'bold':
      p = f.champPos && f.champPos <= 2 ? 3 : f.champPos && f.champPos > 5 ? -1 : ctx === 'win' ? 2 : 0
      fanBonus = p >= 2 ? 70 : 0
      reaction = p >= 2 ? 'Confident, backed by the results, and it set the narrative for the next round.' : p < 0 ? 'Big talk from deep in the standings. The odds compilers chuckled.' : 'Bold, but the numbers do not back it up yet.'
      break
    case 'diplomatic':
      p = ctx === 'team' || ctx === 'sponsor' || ctx === 'contract' ? 2 : 1
      reaction = ctx === 'team' || ctx === 'sponsor' || ctx === 'contract' ? 'Diplomatic and smart: doors stay open and nobody inside the team feels slighted.' : 'Careful words. Nobody upset, nobody inspired.'
      break
  }
  p = clampPts(p)
  const credits = MEDIA_BONUS[p] ?? 0
  const pos = p >= 2
  return { points: p, credits, sponsorBonus: pos ? sponsorBonus : 0, fanBonus: pos ? fanBonus : 0, fine: p <= -3 ? 100 : 0, rep: p >= 3 ? 2 : p >= 2 ? 1 : p <= -3 ? -2 : p <= -2 ? -1 : 0, reaction }
}

// ───────────────────────── question bank (every answer: 2–4 sentences, no labels)

const JOURNALISTS: [string, string][] = [['Hollie Brannigan', 'Paddock Wire'], ['Marcus Thewlis', 'Apex Autosport'], ['Daniela Ferro', 'Circuit Chronicle'], ['Ravi Mistry', 'Grid Talk Radio'], ['Siobhan Kerr', 'StageSide Rally'], ['Tom Ashby', 'Clubman Weekly'],
  ['Priya Lennox', 'The Pit Straight'], ['Callum Ferris', 'BBC Radio Motorsport'], ['Ingrid Halvorsen', 'Racecraft Monthly'], ['Jamal Okafor', 'Trackside Live'], ['Fiona McAllister', 'The Chequered Post'], ['Dominic Rourke', 'Late Braking Podcast'], ['Elena Vasquez', 'Grid Insider'], ['Gareth Pryce', 'Motorsport Gazette']]

const LEGACY_BANK: Tpl[] = [
  { id: 'race-pace', ctx: 'post-race', tag: 'Post-Race Parc Fermé', when: (f) => !!f.position && f.position > 1 && !f.dnf,
    q: (f) => `${P(f.position)} at ${f.track} in ${carWithArticle(f.car)}. From the outside the gap to the front seemed to open up in the second half of the race, just as the tyres went off. Was that pace, a tyre call, or something you would rather keep inside the garage?`,
    a: {
      technical: (f) => `Honestly, the rear started to go away about two-thirds of the way in and I had to manage it through the long corners. I protected the tyres instead of chasing lap times, which cost a few tenths a lap but kept ${P(f.position)} safe. We have the data to understand it and I already know where I am leaving time.`,
      'blame-car': () => `The car just was not there today. Every time I pushed, it pushed back, and there is only so much a driver can do when the balance is all over the place. We need to look hard at what we brought to this track.`,
      'own-it': () => `Some of that is on me. I overdrove it early to build a gap and paid for it at the end, which is exactly what we spoke about avoiding in the briefing. Lesson learned, and I would rather say that here than pretend it was something else.`,
      'sponsor-plug': (f) => `It was a long, hard race and the car stayed in one piece, which is what ${sp(f)} back us for. We will take the points, go through everything together, and be stronger next round. Thanks to everyone who made the trip.`
    } },
  { id: 'win-real-deal', ctx: 'win', tag: 'Podium Pen', when: (f) => f.position === 1,
    q: (f) => `Victory at ${f.track}. Some in the paddock are already saying ${rv(f)} simply had an off day and that this win flatters you. Are you the real deal, or is this one result people will forget by the next round?`,
    a: {
      humble: () => `I will let other people decide what it means. Today the crew gave me a car I could lean on for every lap and all I had to do was not mess it up. Ask me again at the end of the season.`,
      'trash-talk': (f) => `Off day? ${rf(f)} has those quite a lot from where I am sitting. If people want to keep making excuses for my rivals, that is fine by me. I will keep collecting trophies.`,
      'mind-games': (f) => `I like that people think it was an off day for ${rf(f)}. It means they will expect a different result next time, and so will ${rf(f)}. I am happy to be underestimated for one more round.`,
      bold: () => `I came here to win races, not to make up the numbers. This is the first one and it will not be the last. If that sounds arrogant, check the timing screens next weekend.`
    } },
  { id: 'podium-close', ctx: 'podium', tag: 'Podium Pen', when: (f) => !!f.position && f.position > 1 && f.position <= 3,
    q: (f) => `A podium, ${P(f.position)}, but you were close to the leader for long spells. Fans watching felt you had the speed to win and maybe did not commit to a move. Did you settle, or was the risk simply not worth it today?`,
    a: {
      humble: () => `A podium in this field is not something I will ever complain about. The team worked all night on the set-up and this is their result as much as mine. I will enjoy it tonight and push for the top step next time.`,
      technical: () => `There was one chance into the hairpin, but I was on the dirty side and the tyres were past their best. A failed move there costs a whole stack of points, not one place. The data will tell us if I was too cautious, and if I was, I will fix it.`,
      'own-it': () => `Maybe I did settle a little. I saw the gap once and hesitated, and in this championship hesitation is expensive. I will be sharper with that next time.`,
      bold: () => `I was not settling, I was studying. I know exactly where the leader is weak now, and that is going to matter more than one move today. Next time I will not wait.`
    } },
  { id: 'incident', ctx: 'incident', tag: 'Paddock Mic', when: (f) => !!f.dnf || f.damagePct >= 20,
    q: (f) => `${f.damagePct >= 5 ? `${carWithArticle(f.car)[0].toUpperCase() + carWithArticle(f.car).slice(1)} came back with ${Math.round(f.damagePct)}% damage${f.dnf ? ' and a retirement' : ''}` : `Your race in ${carWithArticle(f.car)} ended in retirement at ${f.track}`}. The stewards have looked at the footage and the replays are already all over social media. Talk us through what happened from inside the cockpit.`,
    a: {
      'own-it': () => `That is on me. I went for a gap that was closing and by the time I knew it I was already committed. The mechanics have a long night ahead because of my mistake, and I owe them one.`,
      'blame-crew': () => `The set-up we went with made the car very nervous on the brakes, and I did say that before the race. When the guys get it wrong in the garage it ends up looking like a driver error on track. We need to have some conversations.`,
      deflect: () => `It is with the stewards and I would rather not prejudge what they decide. Racing is racing and these things happen when you fight wheel to wheel. I will look at the footage properly before I say anything more.`,
      'contradict-stewards': () => `Whatever the stewards say, I know what I felt and I was not at fault. The telemetry can be read however you want, but I was there. I do not accept any of it.`
    } },
  { id: 'repair-bill', ctx: 'damage', tag: 'Workshop Briefing', when: (f) => f.damagePct >= 8,
    q: (f) => `Repair bills in this series can wreck a season budget. With ${Math.round(f.damagePct)}% damage on ${carWithArticle(f.car)} after ${f.track}, how worried are you about the cost, and does it change how you race next time?`,
    a: {
      technical: () => `We looked at the damage zones straight away and most of it is bodywork and cooling, not the core of the car. The repair is capped and planned for, so it will not change how I race. It does make me think harder about which kerbs I use.`,
      'blame-car': () => `The car is fragile, plain and simple. You touch a kerb and something breaks, and that is not how a race car should be. It is costing us money we should be spending on going faster.`,
      'own-it': () => `I made the bill bigger than it needed to be and I know it. Next time I will pick my battles with the budget in mind. That is part of growing up as a driver.`,
      'sponsor-plug': (f) => `This is where having partners like ${sp(f)} matters. They help cover days like this so we can stay focused on racing. We will get the car turned round and be back on the pace.`
    } },
  { id: 'quali', ctx: 'post-quali', tag: 'Qualifying Mixed Zone', when: (f) => !f.isPreRace && !!f.grid,
    q: (f) => `You started ${P(f.grid)} at ${f.track}. Your middle sector looked strong in qualifying, but the final sector cost you. Was ${carWithArticle(f.car)} stronger on race pace than over one lap?`,
    a: {
      technical: () => `We set the car up for long runs, so it is a bit soft over one lap in the last sector. That was a deliberate choice and I am comfortable with it. On old tyres I think we will be quicker than the people around us.`,
      bold: (f) => `From ${P(f.grid)} I can see the front. I do not need chaos, I need two clean corners and the people ahead of me to feel me in their mirrors. Tomorrow will be a lot more fun than today.`,
      'own-it': () => `I left time on the table, simple as that. I went in too hot at the final chicane and the lap was gone. The car deserves a better grid slot than I gave it.`,
      'sponsor-plug': (f) => `The car feels good and the whole ${sp(f)} crew has done a great job this weekend. Grid slots are only half the story here. We will see where we are once the lights go out.`
    } },
  { id: 'rival-jab', ctx: 'rival', tag: 'Paddock Mic', when: (f) => !!f.rival,
    q: (f) => `${rv(f)} told our microphone earlier that you "drive like the mirrors are optional" and that it is only a matter of time before you make a big mistake. Do you want to respond?`,
    a: {
      'mind-games': (f) => `It is nice to know ${rf(f)} spends that much time looking at the back of ${carWithArticle(f.car)}. Maybe if those mirrors were pointed forward a bit more, we would be having this chat about ${rf(f)}'s pace instead. I will keep racing hard and fair.`,
      'trash-talk': (f) => `${rf(f)} talks a lot for someone who keeps finding my gearbox in their visor. If they have a problem, they can sort it out on the track instead of whining to journalists. Frankly, I do not rate them.`,
      diplomatic: (f) => `I respect ${rf(f)}, we have had some great battles and I hope there are more to come. We race hard but I have never seen us cross the line. I am happy to sit down and talk about it if there is a concern.`,
      humble: () => `If I have made someone uncomfortable on track, I will look at the footage and learn from it. Every driver in this field races close. I would rather answer with clean racing than with words.`
    } },
  { id: 'sponsor-call', ctx: 'sponsor', tag: 'Sponsor Press Call', when: (f) => !!f.sponsor,
    q: (f) => `${sp(f)} have invested heavily in your programme${f.sponsor?.objective ? ` and their campaign this month is built around "${f.sponsor.objective}"` : ''}. Some say sponsor targets distract drivers from the racing. Is that pressure real for you?`,
    a: {
      'sponsor-plug': (f) => `It is not pressure, it is alignment. What ${sp(f)} want from us is exactly what wins races: consistency, clean laps and bringing the car home. I am proud to have their name on the car and I want to deliver on it.`,
      technical: () => `I treat the targets like any other part of the race plan. We talk about them in the briefing, then I put them out of my head once I am in the car. If I drive the lap properly, the targets usually take care of themselves.`,
      deflect: () => `I just drive the car. Contracts and objectives are for the people in suits to worry about. My job is the steering wheel.`,
      bold: () => `If anything, the targets make me faster. I like having something to aim for beyond the chequered flag. Watch this space.`
    } },
  { id: 'team-rumour', ctx: 'team', tag: 'Transfer Window', when: () => true,
    q: (f) => `There are rumours that ${f.team ? 'rival outfits are circling you, despite your current deal' : 'a couple of established teams have asked about you'}. Would you leave your current set-up for a bigger seat, and what would it take?`,
    a: {
      diplomatic: () => `I am focused on this season and on the people who gave me this chance. If something comes along later, my manager will deal with it at the right time. Right now all my energy is on the next race.`,
      bold: () => `Every driver wants the fastest seat on the grid, and anyone who says otherwise is lying. I am going to keep winning and let the offers come to me. When the right one comes, I will know.`,
      'trash-talk': () => `Let's be honest, this programme has limits and everyone can see them. If a proper team calls, I am not going to pretend I would not pick up. Some people here know exactly what they have been holding back.`,
      humble: () => `It is flattering to be talked about, but I have a lot to learn yet. I would rather earn a bigger seat by beating people than by talking. Ask me again in a year.`
    } },
  { id: 'title-fight', ctx: 'championship', tag: 'Championship Desk', when: (f) => !!f.champPos && f.champPos <= 5,
    q: (f) => `You sit ${P(f.champPos)} in the ${f.series} standings${f.champGap ? `, ${f.champGap} points off the top` : ''}. The bookmakers have strong opinions on how this title goes. Are you a genuine contender in ${carWithArticle(f.car)}, or is this still a building year?`,
    a: {
      bold: (f) => `I am a contender. ${f.champPos === 1 ? 'I am leading, and I intend to stay there.' : 'The gap is nothing over the races left.'} I did not come into this season to learn quietly. The bookmakers can keep their opinions.`,
      humble: () => `Every round I learn something new about this car and these tracks. If that turns into a title push, brilliant. If not, I will be a better driver next year.`,
      'mind-games': (f) => `I will let the people ahead of me worry about the standings. I am just chipping away, and the pressure is not on me. ${f.rival ? `I suspect ${rf(f)} checks the table more than I do.` : 'Somebody up there is checking the table a lot more than I am.'}`,
      technical: () => `We look at it race by race: qualifying position, tyre wear, consistency. If we keep getting those right, the points take care of themselves. The maths is something to worry about in the last two rounds.`
    } },
  { id: 'track-limits', ctx: 'paddock', tag: 'Paddock Mic', when: () => true,
    q: (f) => `Track limits at ${f.track} have been a hot topic, with several laps deleted across the field. Some drivers want the rules relaxed, others want gravel instead of kerbs. Where do you stand?`,
    a: {
      technical: () => `The white line is the white line. We all know where it is, and the cars that respect it lose a little time but keep their laps. I would prefer a physical penalty like gravel because it removes the guesswork.`,
      'contradict-stewards': () => `Half of the decisions this weekend were nonsense and the stewards know it. They are inconsistent and everyone in the paddock thinks so. Something has to change.`,
      diplomatic: () => `It is a difficult job for the officials and they apply the same rule to everybody. I would like to see more consistency between tracks, but I trust the process. We will raise it in the drivers' briefing.`,
      humble: () => `I had a couple of laps deleted myself, so I am not in a position to lecture anyone. I just need to be more precise. The rule is fine.`
    } }
]

export const PRE_BANK: Tpl[] = [
  { id: 'pre-car', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: () => true,
    q: (f) => `${carWithArticle(f.car)[0].toUpperCase() + carWithArticle(f.car).slice(1)} rolls out at ${f.track} this weekend. What do you want to feel from it in first practice?`,
    a: {
      technical: () => `I want a balance I can trust from the first flying lap, not a car that only works for one corner. Friday is for finding that. Saturday is for using it.`,
      humble: () => `I want it to be honest. If it is nervous I would rather know on Friday than discover it in the race. The team and I will work through that properly.`,
      diplomatic: () => `I want the car the team planned, and I will tell them clearly if it is not that. There is no point dressing it up on media day.`,
      bold: () => `I want it ready to fight. We have not come here to tour the circuit. Friday sets it up and Sunday is where it has to be quick.`
    } },
  { id: 'pre-expect', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: () => true,
    q: (f) => `Media day before ${f.track}. What does a good weekend look like before you have turned a wheel?`,
    a: {
      humble: () => `A tidy car and a lap I can repeat. I would rather sound careful today than confident and wrong on Sunday. The stopwatch will answer soon enough.`,
      technical: () => `Friday is for the balance and Saturday is for one clean lap. I am not going to promise a grid slot before we have the data. The plan is the work, not the quote.`,
      diplomatic: () => `Every team says the same thing on media day, and the times are the honest answer. I will not promise a result before we have turned a wheel.`,
      bold: () => `I came here to be in the fight, and I am not going to pretend otherwise. The result is on Sunday. The intent is already set.`
    } },
  { id: 'pre-rival', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: (f) => !!f.rival,
    q: (f) => `${rv(f)} is already talking about this weekend. Do you answer that before the start?`,
    a: {
      diplomatic: (f) => `I heard what ${rf(f)} said and I am not going to turn it into a feud on a microphone. We can race hard without writing each other off.`,
      'mind-games': (f) => `It is useful when ${rf(f)} spends the week talking about me. That is a week they are not talking about their own lap time.`,
      humble: () => `If someone felt crowded last time, I will look at the footage before I defend myself. The next race is a better answer than a quote.`,
      bold: (f) => `I am not going to apologise for racing ${rf(f)} hard. If they want an easier afternoon they are in the wrong series.`
    } },
  { id: 'pre-title', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: (f) => !!f.champPos,
    q: (f) => `You are P${f.champPos} in the table. How much of that are you carrying into ${f.track}?`,
    a: {
      humble: () => `I will treat it as one weekend and let the table wait until Sunday night. Talking about the championship on media day has never made a car faster.`,
      technical: () => `The table does not change the set-up sheet. I will judge the weekend by whether the car is better on Friday than it was last time.`,
      bold: () => `I know where I am and I know what this round is worth. I am not going to race as if the points do not exist.`,
      diplomatic: () => `The people around me have their own weekends to drive. I will keep my attention on our car and talk about the table when the race is done.`
    } },
  { id: 'pre-sponsor', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: (f) => !!f.sponsor,
    q: (f) => `${sp(f)} are in the paddock today. What do you owe them before the race?`,
    a: {
      'sponsor-plug': (f) => `I owe ${sp(f)} a professional weekend: the car home, the name visible, and no silly headlines. They have backed the programme properly.`,
      diplomatic: () => `I owe them a serious effort, not a performance for the cameras. The result will be what it is. The way we go about it is the part I control.`,
      humble: () => `The best thanks is a tidy race rather than a speech. I know what a bad weekend costs the people who pay for this.`,
      technical: (f) => `I owe them consistency, because that is what their targets actually measure. A wild lap and a damaged ${formatCarLabel(f.car)} helps nobody.`
    } },
  { id: 'pre-tyres', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: () => true,
    q: (f) => `${f.track} is notoriously hard on tyres. How are you approaching set-up on ${carWithArticle(f.car)} before practice?`,
    a: {
      technical: (f) => `We are starting with a conservative rear balance on ${carWithArticle(f.car)} so the tyres survive the final third of the race. Qualifying pace means nothing if you fall off a cliff with five laps to go.`,
      bold: () => `Qualify at the front and run in clean air — that is the best tyre management there is. We are setting it up to attack from lap one.`,
      humble: () => `We have a decent starting baseline from the engineers, and Friday practice will tell us where the real wear is.`
    } },
  { id: 'pre-weather', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: (f) => !!f.wet,
    q: (f) => `Rain is in the forecast for ${f.track}. Does a wet track play into the hands of ${carWithArticle(f.car)}?`,
    a: {
      bold: (f) => `Bring it on. Wet weather levels the field and ${carWithArticle(f.car)} gives great feedback on a damp kerb.`,
      technical: (f) => `We will soften the roll bars slightly and look for traction off the slower corners. In the rain at ${f.track}, keeping the nose clean on lap one is half the battle.`,
      humble: () => `Nobody truly relaxes in the rain here, so it is about patience, clear visors and staying on the island.`
    } },
  { id: 'pre-night', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: (f) => !!f.timeOfDay && f.timeOfDay !== 'day',
    q: (f) => `We are running ${f.timeOfDay === 'dusk' ? 'into the dusk' : 'under the lights'} at ${f.track}. How does that change your preparation?`,
    a: {
      technical: (f) => `Track temperature will drop quickly as the light goes, which shifts the balance of ${carWithArticle(f.car)} towards understeer. We have planned for that in the set-up sheet.`,
      humble: () => `Braking references look completely different once the sun drops, so I want plenty of laps in practice to lock them in.`,
      bold: () => `Night and twilight sessions are where the best drivers separate themselves. I cannot wait to get out there.`
    } },
  { id: 'pre-teammate', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: (f) => !!f.teammate,
    q: (f) => `You and ${f.teammate} share the awning this weekend at ${f.track}. How much set-up work do you split in practice?`,
    a: {
      technical: (f) => `We usually split aero and damper runs in FP1 so ${carWithArticle(f.car)} gets twice the data before qualifying. It is the smartest way to work a tight schedule.`,
      diplomatic: (f) => `${f.teammate} and I work well together until the visor goes down. After that, we both want to beat each other cleanly.`,
      bold: () => `We share the baseline, then I go my own way for qualifying. Everybody wants to be the quicker side of the garage.`
    } },
  { id: 'pre-return-track', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: (f) => (f.trackVisits ?? 0) >= 1,
    q: (f) => `You have raced at ${f.track} before. Does having laps in the bank here give you an early edge in ${carWithArticle(f.car)}?`,
    a: {
      technical: (f) => `Knowing the bumps and kerb heights saves us half a session. It lets us spend practice fine-tuning ${carWithArticle(f.car)} rather than learning the layout.`,
      humble: () => `Every visit is slightly different with the weather and the grid, so we will not take anything for granted.`,
      bold: (f) => `I know every millimetre of ${f.track}. We are unloading ready to fight for pole.`
    } },
  { id: 'pre-streak', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: (f) => (f.winStreak ?? 0) >= 2 || (f.podiumStreak ?? 0) >= 3,
    q: (f) => `You arrive at ${f.track} on a blistering run of form. Do you feel like the driver everyone else is trying to beat?`,
    a: {
      humble: (f) => `Form only lasts as long as the work you put in. ${f.track} owes us nothing, so we start from zero on Friday morning.`,
      bold: (f) => `Look at the trophy shelf — of course we are the target. Let them chase ${carWithArticle(f.car)} if they can.`,
      technical: () => `We are in a good rhythm because our process is calm and repeatable. Keep the execution tidy and the results look after themselves.`
    } },
  { id: 'pre-offer', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: (f) => !!f.hasTeamOffer && !!f.teamOfferName,
    q: (f) => `With ${f.teamOfferName} reportedly keen to sign you, is contract noise a distraction heading into ${f.track}?`,
    a: {
      diplomatic: (f) => `Not at all. It is nice to be wanted by outfits like ${f.teamOfferName}, but the best way to handle contract talk is to put ${carWithArticle(f.car)} on the front row.`,
      deflect: () => `No comment on paddock gossip before a race weekend. Ask me again after the chequered flag.`,
      bold: (f) => `Good drivers always have options. Right now my only focus is winning at ${f.track}.`
    } },
  { id: 'pre-quali-plan', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: () => true,
    q: (f) => `How crucial is qualifying position at ${f.track} in ${f.series}?`,
    a: {
      technical: (f) => `Track position is huge here because the slipstream is short and the braking zones are tight. Getting ${carWithArticle(f.car)} onto the first two rows makes Sunday twice as manageable.`,
      bold: (f) => `I would rather start on pole, obviously, but ${carWithArticle(f.car)} has the overtaking punch to come through if we have to.`,
      humble: () => `Qualifying well keeps you out of the turn-one chaos, which is always priority number one.`
    } },
  { id: 'pre-finale', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: (f) => (f.roundsLeft ?? 5) <= 2,
    q: (f) => `We are into the closing stretch of the ${f.series} season at ${f.track}. Does the pressure feel different when the championship is on the line?`,
    a: {
      humble: () => `You feel the extra edge in the paddock, definitely. The trick is keeping the routine exactly the same once you buckle into the seat.`,
      bold: (f) => `This is the part of the season I live for. Big weekends at places like ${f.track} are where careers are made.`,
      diplomatic: (f) => `Every point matters double now. We want ${carWithArticle(f.car)} quick, reliable and out of the stewards\' room.`
    } },
  { id: 'pre-damage-reset', ctx: 'pre-race', tag: 'Pre-Race Media Day', when: (f) => f.damagePct >= 10,
    q: (f) => `${carWithArticle(f.car)[0].toUpperCase() + carWithArticle(f.car).slice(1)} is carrying battle scars into ${f.track}. Does that make you more cautious into turn one?`,
    a: {
      technical: (f) => `We know exactly what the condition is and we will respect the kerbs a little more, but you cannot drive timidly in ${f.series} or you get swallowed up.`,
      humble: () => `The crew have worked hard to keep us rolling, so I owe them a clean weekend and a tidy return to parc fermé.`,
      bold: () => `Scars or no scars, when the lights go out I am racing for every position.`
    } }
]

/** Every press question template (v1.5.7 originals + the v1.5.34 expansion). Pre-race media day is separate and is not drawn from this bank. */
export const BANK: Tpl[] = [...LEGACY_BANK, ...EXTRA_BANK]
export const INTERVIEW_BANK_SIZE = BANK.length
export const PRE_INTERVIEW_BANK_SIZE = PRE_BANK.length

// ───────────────────────── building sessions from the career


/** Running career history before a round (real settled rounds only), for milestones and streaks. */
export interface InterviewHistory { races: number; wins: number; podiums: number; winStreak: number; podiumStreak: number }
const EMPTY_HIST: InterviewHistory = { races: 0, wins: 0, podiums: 0, winStreak: 0, podiumStreak: 0 }
const WET = new Set(['drizzle', 'light_rain', 'rain'])

export function factsFor(st: CareerState, season: Season, r: Round, hist: InterviewHistory = EMPTY_HIST): InterviewFacts {
  const res = r.result
  const carInfo = resolvePlayerCar(st, season.carUid, season)
  const zones = r.sessionDamage?.at(-1)?.zones ?? null
  const damagePct = zones ? Math.max(0, Math.round(100 - performanceImpact(zones).conditionPct)) : 0
  const fault: InterviewFacts['fault'] = (res?.dnf && res.dnf.reason !== 'ac-closed') || (damagePct >= 20 && res?.clean === false) ? 'self' : damagePct >= 20 ? 'other' : 'none'
  const me = res?.position ?? 99
  const rr = (r.rivalResults ?? []).map((x) => ({ x, p: season.rivals.find((v) => v.id === x.id) })).filter((y) => y.p).sort((a, b) => Math.abs(a.x.position - me) - Math.abs(b.x.position - me))[0]
  const spDef = st.sponsors.map((s) => ({ s, d: SPONSORS.find((d) => d.id === s.id) })).find((x) => x.d)
  const open = spDef?.d?.objectives.find((o) => !spDef.s.met.includes(o.id))
  const tbl = standingsLite(season)
  const mePos = tbl.findIndex((x) => x.id === 'me') + 1
  const position = res?.dnf ? undefined : res?.position
  const grid = r.qualifying?.position
  const win = position === 1, podium = !!position && position <= 3
  let timeOfDay: InterviewFacts['timeOfDay']
  try { timeOfDay = r.raceConditions?.timeOfDay ?? nightPlanFor(season, r).timeOfDay } catch { timeOfDay = undefined }
  const idx = season.rounds.findIndex((x) => x.id === r.id)
  const raceStand = r.standings?.find((x) => x.kind === 'race')
  const myRow = raceStand?.rows.find((x) => x.me)
  const gapToWin = myRow?.gap != null && Number.isFinite(myRow.gap) ? Math.abs(myRow.gap) : undefined
  const mate = teammateView(st, season)
  const offers = teamOffers(st)
  const trackVisits = st.seasons.reduce((acc, s) => acc + s.rounds.filter((x) => x.status === 'done' && x.track.name === r.track.name).length, 0)
  return {
    track: r.track.name, series: seriesDisplayName(st, season.series), car: carInfo.label, round: r.index,
    carMake: carInfo.make, carModel: carInfo.model, carYear: carInfo.year,
    position, grid, field: season.rivals.length + 1, dnf: !!res?.dnf, dnfReason: res?.dnf?.reason,
    damagePct, fault, clean: res?.clean,
    rival: rr?.p ? { name: rr.p.name, position: rr.x.position, ahead: rr.x.position < me } : undefined,
    sponsor: spDef?.d ? { name: spDef.d.name, objective: open?.label ?? null } : undefined,
    team: st.team ? TEAMS.find((t) => t.id === st.team!.id)?.name : undefined,
    teammate: mate?.name,
    penalties: r.stewards?.length ?? 0,
    gapToWin,
    seriesTier: season.tier,
    hasTeamOffer: offers.length > 0,
    teamOfferName: offers[0]?.name,
    trackVisits,
    champPos: mePos || undefined, champGap: mePos > 1 ? tbl[0].points - (tbl[mePos - 1]?.points ?? 0) : undefined,
    gained: position && grid ? grid - position : undefined,
    wet: r.raceConditions ? WET.has(r.raceConditions.weather) : undefined,
    timeOfDay,
    firstWin: win && hist.wins === 0, firstPodium: podium && hist.podiums === 0,
    races: hist.races + 1,
    winStreak: win ? hist.winStreak + 1 : 0, podiumStreak: podium ? hist.podiumStreak + 1 : 0,
    roundsLeft: idx >= 0 ? season.rounds.length - idx - 1 : undefined,
    cupActive: (st.cup?.seasons ?? []).some((c) => c.rounds.some((x) => x.status !== 'done'))
  }
}
function standingsLite(season: Season): { id: string; points: number }[] {
  const pts = new Map<string, number>([['me', season.points]])
  for (const r of season.rounds) for (const x of r.rivalResults ?? []) pts.set(x.id, (pts.get(x.id) ?? 0) + x.points)
  return [...pts].map(([id, points]) => ({ id, points })).sort((a, b) => b.points - a.points)
}

/** Context priority for a session: outcome first, then the story of the race, then the people, then the paddock. */
export function contextOrder(f: InterviewFacts): InterviewContext[] {
  const field = f.field ?? 20
  const outcome: InterviewContext = f.dnf ? 'incident' : f.position === 1 ? 'win' : f.position && f.position <= 3 ? 'podium' : f.position && f.position <= 10 ? 'points' : f.position && f.position > Math.ceil(field * 0.7) ? 'backmarker' : f.position ? 'midfield' : 'post-race'
  const story: InterviewContext[] = []
  if (f.firstWin || f.firstPodium || (f.races && [1, 5, 10, 25, 50, 75, 100].includes(f.races))) story.push('milestone')
  if ((f.winStreak ?? 0) >= 2 || (f.podiumStreak ?? 0) >= 3) story.push('streak')
  if ((f.gained ?? 0) >= 4) story.push('comeback')
  if ((f.gained ?? 0) <= -3) story.push('dropped')
  if (f.wet || (f.timeOfDay && f.timeOfDay !== 'day')) story.push('weather')
  if (!f.dnf && f.damagePct >= 20) story.push('incident')
  if (f.damagePct >= 8) story.push('damage')
  const people: InterviewContext[] = ['rival', 'championship', 'sponsor', ...(f.cupActive ? ['cup' as const] : []), 'team', 'contract']
  return [...new Set<InterviewContext>([outcome, 'post-race', ...story, 'post-quali', ...people, 'strategy', 'paddock'])]
}

function shuffle<T>(xs: T[], r: () => number): T[] { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

/**
 * Pick the questions for one session. Candidates already asked in the cooldown window are excluded; one question per context in
 * priority order (outcome first, at most one "post-race" generic), then any eligible rested question, and only if every eligible
 * question is resting does the least recently asked one come back.
 */
export function pickQuestions(f: InterviewFacts, recentIds: readonly string[], rnd: () => number, n = INTERVIEW_QUESTIONS): Tpl[] {
  const resting = new Set(recentIds)
  const eligible = BANK.filter((t) => { try { return t.when(f) } catch { return false } })
  const picked: Tpl[] = []
  const take = (pool: Tpl[]) => { const opts = pool.filter((t) => !picked.includes(t) && !resting.has(t.id)); if (opts.length) picked.push(opts[Math.floor(rnd() * opts.length)]); return opts.length > 0 }
  const order = contextOrder(f)
  // the first question is always about the result itself
  take(eligible.filter((t) => t.ctx === order[0])) || take(eligible.filter((t) => t.ctx === 'post-race'))
  for (const ctx of order.slice(1)) {
    if (picked.length >= n) break
    if (ctx === 'post-race' && picked.some((t) => t.ctx === order[0])) continue
    take(eligible.filter((t) => t.ctx === ctx))
  }
  while (picked.length < n && take(eligible)) { /* any rested eligible question */ }
  if (picked.length < n) {
    // everything eligible is resting: bring back the ones asked longest ago
    const age = (id: string) => { const i = recentIds.lastIndexOf(id); return i < 0 ? -1 : i }
    const back = eligible.filter((t) => !picked.includes(t)).sort((a, b) => age(a.id) - age(b.id))
    picked.push(...back.slice(0, n - picked.length))
  }
  return picked
}

const realRound = (r: Round) => r.status === 'done' && !!r.result && !r.result.fixture
interface Plan { byRound: Map<string, Interview>; order: string[] }
const PLAN_CACHE = new WeakMap<CareerState, Plan>()

/** Every settled real round in race order, each with its press session; each excludes the questions of the sessions before it. */
export function interviewPlan(st: CareerState): Plan {
  const hit = PLAN_CACHE.get(st)
  if (hit) return hit
  const rounds: { season: Season; r: Round; si: number }[] = []
  st.seasons.forEach((season, si) => { for (const r of season.rounds) if (realRound(r)) rounds.push({ season, r, si }) })
  rounds.sort((a, b) => a.r.date.localeCompare(b.r.date) || a.si - b.si || a.r.index - b.r.index)
  const saved = st.interviews?.recent ?? []
  const byRound = new Map<string, Interview>()
  const order: string[] = []
  const asked: string[][] = []
  let hist: InterviewHistory = { ...EMPTY_HIST }
  for (const { season, r } of rounds) {
    const f = factsFor(st, season, r, hist)
    const id = 'iv:' + season.id + ':' + r.id
    const done = st.interviews?.done?.[id]
    // questions asked in the previous sessions of this plan + those the save remembers from earlier rounds
    const window = asked.slice(-INTERVIEW_COOLDOWN_ROUNDS).flat()
    const remembered = [...(mediaMemoryOf(st).recent.interview ?? []), ...saved.filter((x) => x.roundAt < r.date && x.interview !== id).slice(-INTERVIEW_RECENT_KEEP).map((x) => x.id)]
    const recentIds = [...remembered, ...window]
    const rnd = rng('interview|' + season.id + '|' + r.id)
    // an interview already given keeps the questions it was given with (answer keys are question ids)
    const givenIds = done ? Object.keys(done.answers) : null
    const picked = givenIds && givenIds.every((q) => BANK.some((t) => t.id === q)) ? givenIds.map((q) => BANK.find((t) => t.id === q)!) : pickQuestions(f, recentIds, rnd)
    const journalists = shuffle(JOURNALISTS, rnd)
    const questions: InterviewQuestion[] = picked.map((t, i) => ({
      id: t.id, context: t.ctx, tag: t.tag, journalist: journalists[i % journalists.length][0], outlet: journalists[i % journalists.length][1], text: t.q(f),
      answers: shuffle(Object.entries(t.a).map(([tone, fn]) => ({ id: t.id + ':' + tone, tone: tone as InterviewTone, text: fn!(f) })), rnd)
    }))
    const tag = questions[0]?.tag ?? 'Paddock Mic'
    byRound.set(r.id + '|' + season.id, { id, at: r.date, title: (f.position ? 'P' + f.position : f.dnf ? 'DNF' : 'Result') + ' · R' + r.index + ' ' + f.track, tag, facts: f, questions })
    order.push(r.id + '|' + season.id)
    asked.push(givenIds ?? picked.map((t) => t.id))
    const pos = r.result!.dnf ? 0 : r.result!.position
    hist = { races: hist.races + 1, wins: hist.wins + (pos === 1 ? 1 : 0), podiums: hist.podiums + (pos >= 1 && pos <= 3 ? 1 : 0), winStreak: pos === 1 ? hist.winStreak + 1 : 0, podiumStreak: pos >= 1 && pos <= 3 ? hist.podiumStreak + 1 : 0 }
  }
  const plan = { byRound, order }
  PLAN_CACHE.set(st, plan)
  return plan
}

/** A press session (4 questions) for a settled real round. */
export function interviewFor(st: CareerState, season: Season, r: Round): Interview | null {
  if (!realRound(r)) return null
  const iv = interviewPlan(st).byRound.get(r.id + '|' + season.id) ?? null
  return iv ? withLiveHook(st, iv) : null
}

const todayOf = (st: CareerState) => calendarDate(st)

/** Post-race stays open until the day before the next round. The last round of a season stays open for six days. */
export function postRaceDeadline(season: Season, r: Round): string {
  const i = season.rounds.findIndex((x) => x.id === r.id)
  const next = i >= 0 ? season.rounds[i + 1] : undefined
  return next ? addDays(dayOf(next.date), -1) : addDays(dayOf(r.date), 6)
}
/** Pre-race media day opens the day before the round and closes on the round date, or as soon as the round is settled. */
export function preRaceOpens(r: Round): string { return addDays(dayOf(r.date), -1) }
export function preRaceDeadline(r: Round): string { return dayOf(r.date) }

function sessionFrom(st: CareerState, season: Season, r: Round, id: string, at: string, title: string, tag: string, pool: Tpl[], n: number): Interview {
  const f: InterviewFacts = { ...factsFor(st, season, r), isPreRace: true }
  const rnd = rng('interview|' + id)
  const eligible = pool.filter((t) => { try { return t.when(f) } catch { return false } })
  const recent = [...(st.interviews?.recent ?? []).map((x) => x.id), ...(mediaMemoryOf(st).recent.preInterview ?? [])]
  const picked: Tpl[] = []
  const localRecent = [...recent]
  for (let i = 0; i < n && picked.length < eligible.length; i++) {
    const remaining = eligible.filter((t) => !picked.includes(t))
    if (!remaining.length) break
    const chosen = pickWithoutRepeat(remaining, localRecent, `${id}|q${i}`, 10)
    picked.push(chosen)
    localRecent.push(chosen.id)
  }
  const journalists = shuffle(JOURNALISTS, rnd)
  const questions: InterviewQuestion[] = picked.map((t, i) => ({
    id: t.id, context: t.ctx, tag: t.tag, journalist: journalists[i % journalists.length][0], outlet: journalists[i % journalists.length][1], text: t.q(f),
    answers: shuffle(Object.entries(t.a).map(([tone, fn]) => ({ id: t.id + ':' + tone, tone: tone as InterviewTone, text: fn!(f) })), rnd)
  }))
  return { id, at, title, tag, facts: f, questions }
}

/** Thursday-style media day for a round that has not been settled yet. */
export function preRaceInterview(st: CareerState, season: Season, r: Round): Interview | null {
  if (r.result?.fixture || r.fallback) return null
  const iv = sessionFrom(st, season, r, `ivpre:${season.id}:${r.id}`, `${preRaceOpens(r)}T09:00:00.000Z`, `Media day · R${r.index} ${r.track.name}`, 'Pre-Race Media Day', PRE_BANK, 3)
  return withLiveHook(st, iv)
}

function postStillOpen(st: CareerState, season: Season, r: Round, today: string): Interview | null {
  const iv = interviewFor(st, season, r)
  if (!iv || st.interviews?.done?.[iv.id] || st.interviews?.missed?.[iv.id]) return null
  return today <= postRaceDeadline(season, r) ? iv : null
}
function preStillOpen(st: CareerState, season: Season, r: Round, today: string): Interview | null {
  if (r.status === 'done') return null
  const iv = preRaceInterview(st, season, r)
  if (!iv || st.interviews?.done?.[iv.id] || st.interviews?.missed?.[iv.id]) return null
  return today >= preRaceOpens(r) && today <= preRaceDeadline(r) ? iv : null
}

/** Open pre-race media days and post-race sessions that have not expired. Newest first. */
export function pendingInterviews(st: CareerState): Interview[] {
  const today = todayOf(st)
  const seasons = st.seasons.slice(-2)
  const out: Interview[] = []
  for (const s of seasons) for (const r of s.rounds) {
    const post = postStillOpen(st, s, r, today)
    const pre = preStillOpen(st, s, r, today)
    if (post) out.push(post)
    if (pre) out.push(pre)
  }
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6)
}

/** Mark conferences the calendar has moved past. Nothing is charged and reputation does not move. */
export function expireStaleInterviews<T extends CareerState>(st: T): T {
  const today = todayOf(st)
  const missed = { ...(st.interviews?.missed ?? {}) }
  let changed = false
  for (const s of st.seasons.slice(-2)) for (const r of s.rounds) {
    const post = interviewFor(st, s, r)
    if (post && !st.interviews?.done?.[post.id] && !missed[post.id] && today > postRaceDeadline(s, r)) {
      missed[post.id] = { at: today, title: post.title, status: 'expired' }
      changed = true
    }
    const preId = `ivpre:${s.id}:${r.id}`
    if (!st.interviews?.done?.[preId] && !missed[preId] && today >= preRaceOpens(r) && (r.status === 'done' || today > preRaceDeadline(r))) {
      missed[preId] = { at: today, title: `Media day · R${r.index} ${r.track.name}`, status: 'expired' }
      changed = true
    }
  }
  if (!changed) return st
  return { ...st, interviews: { done: st.interviews?.done ?? {}, recent: st.interviews?.recent, missed } }
}
function withLiveHook(st: CareerState, iv: Interview): Interview {
  const hooks = livePressHooks(st)
  if (!hooks.length || !iv.questions[0]) return iv
  const hook = hooks[fnvHash(iv.id) % hooks.length]
  const q = iv.questions[0]
  return { ...iv, questions: [{ ...q, text: `${q.text} ${hook}` }, ...iv.questions.slice(1)] }
}

export function findInterview(st: CareerState, id: string): Interview | null {
  for (const iv of interviewPlan(st).byRound.values()) if (iv.id === id) return iv
  for (const s of st.seasons) for (const r of s.rounds) {
    const pre = preRaceInterview(st, s, r)
    if (pre?.id === id) return pre
  }
  return null
}

const HEADLINE: Record<InterviewTone, string> = {
  'own-it': 'holds hands up', 'blame-car': 'points finger at the car', 'blame-crew': 'turns on own crew', 'sponsor-plug': 'delivers for the partners', technical: 'talks tyres and telemetry',
  'mind-games': 'plays mind games', 'trash-talk': 'fires broadside at rival', deflect: 'stays tight-lipped', 'contradict-stewards': 'slams the stewards', humble: 'keeps feet on the ground', bold: 'issues title warning', diplomatic: 'keeps every door open'
}

/** Give the interview: score each answer, pay the media bonus (capped) once, apply reputation / rivalry and post the headline. */
export function answerInterview(st: CareerState, id: string, answers: Record<string, string>, driverName = 'the driver', at = new Date().toISOString()): CareerState {
  if (st.interviews?.done[id]) throw new Error('That interview has already been given.')
  if (st.interviews?.missed?.[id] || !pendingInterviews(st).some((x) => x.id === id)) throw new Error('That press conference has expired.')
  const iv = findInterview(st, id)
  if (!iv) throw new Error('Interview not found.')
  const scores: Record<string, InterviewScore> = {}
  let media = 0, sponsor = 0, fan = 0, fine = 0, rep = 0, best: InterviewAnswer | null = null, worst: InterviewAnswer | null = null, bp = -9, wp = 9
  for (const q of iv.questions) {
    const a = q.answers.find((x) => x.id === answers[q.id])
    if (!a) throw new Error('Answer every question first.')
    const s = { ...scoreAnswer(a.tone, q.context, iv.facts), analysis: psychAnalysis(a, iv.facts) }
    scores[q.id] = s
    media += s.credits; sponsor += s.sponsorBonus; fan += s.fanBonus; fine += s.fine; rep += s.rep
    if (s.points > bp) { bp = s.points; best = a }
    if (s.points < wp) { wp = s.points; worst = a }
  }
  const raw = media + sponsor + fan
  const scale = raw > INTERVIEW_CAP ? INTERVIEW_CAP / raw : 1
  const breakdown = [{ label: 'Media bonus', amount: Math.round(media * scale) }, { label: 'Sponsor bonus', amount: Math.round(sponsor * scale) }, { label: 'Fan-buzz bonus', amount: Math.round(fan * scale) }].filter((x) => x.amount > 0)
  const attitude = currentAttitude(st)
  const sponsorId = st.sponsors[0]?.id
  const teamId = st.team?.id
  const fit = sponsorId ? attitudePayFactor(attitude, sponsorAttitude(sponsorId)) : teamId ? attitudePayFactor(attitude, teamAttitude(teamId)) : 1
  const credits = Math.round(breakdown.reduce((n, x) => n + x.amount, 0) * fit)
  const lead = wp <= -3 ? worst! : best!
  const headline = `${driverName} ${HEADLINE[lead.tone]} after ${iv.facts.track}`
  let s: CareerState = st
  if (credits > 0) s = tx(s, credits, 'media', `Driver interview: ${breakdown.map((b) => `${b.label.toLowerCase()} ${b.amount}`).join(', ')} (${iv.title})`, id, at)
  const fineApplied = fine > 0 && s.credits >= fine ? fine : 0
  if (fineApplied) s = tx(s, -fineApplied, 'media', `Media fine: PR blunder (${iv.title})`, `${id}:fine`, at)
  const rivalName = iv.facts.rival?.name
  const spiky = Object.entries(answers).some(([, aid]) => /:(trash-talk|mind-games)$/.test(aid))
  s = { ...s, reputation: Math.max(0, (s.reputation ?? 0) + rep), rivalRoster: spiky && rivalName ? s.rivalRoster.map((p) => (p.name === rivalName ? { ...p, rivalry: Math.min(100, p.rivalry + 8) } : p)) : s.rivalRoster }
  const result: InterviewResult = { at, title: iv.title, answers, scores, credits, fine: fineApplied, rep, breakdown, headline, quote: lead.text.split('. ')[0].replace(/\.$/, '') + '.' }
  const recent = [...(s.interviews?.recent ?? []).filter((x) => x.interview !== id), ...iv.questions.map((q) => ({ id: q.id, roundAt: iv.at, interview: id }))].slice(-INTERVIEW_RECENT_KEEP)
  s = { ...s, interviews: { done: { ...(s.interviews?.done ?? {}), [id]: result }, recent, missed: s.interviews?.missed } }
  s = recordMediaUse(s, id.startsWith('ivpre:') ? 'preInterview' : 'interview', iv.questions.map((q) => q.id), INTERVIEW_RECENT_KEEP)
  return news(s, 'info', `Press: "${headline}". ${credits ? `+${credits} cr in media bonuses.` : 'No media bonus.'}${fineApplied ? ` Fined ${fineApplied} cr.` : ''}`, undefined, at)
}
