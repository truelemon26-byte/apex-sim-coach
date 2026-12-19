// v1.5.7 Driver Interviews (request: "add driver interviews rewarding apex coins for good answers make answers tricky and detailed
// not one line boring text"). Press sessions are built from the real career: the last result, grid slot, damage, the closest rival,
// the active sponsor and its open objective, the team and the championship. Every answer is a 2–4 sentence quote with a genuine
// trade-off; nothing marks the "right" one. Scoring reads the situation (blaming the car after your own crash backfires, a natural
// sponsor mention while their objective is live pays extra, composure under a rival's jab earns top marks, contradicting the stewards
// costs you). Each interview pays once (CareerState.interviews), through the ledger.
import { CAREER_CARS, SPONSORS, TEAMS } from './catalog'
import { news, rng, tx, type CareerState, type Round, type Season } from './engine'
import { damageOf, performanceImpact } from './damage'
import { addDays, dayOf } from './conditions'
import { calendarDate } from './calendar'
import { practiceDay } from './seasonCalendar'

export type InterviewTone = 'own-it' | 'blame-car' | 'blame-crew' | 'sponsor-plug' | 'technical' | 'mind-games' | 'trash-talk' | 'deflect' | 'contradict-stewards' | 'humble' | 'bold' | 'diplomatic'
export type InterviewContext = 'post-race' | 'win' | 'podium' | 'incident' | 'damage' | 'post-quali' | 'rival' | 'sponsor' | 'team' | 'championship' | 'paddock'
export interface InterviewFacts {
  track: string; series: string; car: string; round: number
  position?: number; grid?: number; field?: number; dnf?: boolean; dnfReason?: string
  damagePct: number; fault: 'self' | 'other' | 'none'; clean?: boolean
  rival?: { name: string; position: number; ahead: boolean }
  sponsor?: { name: string; objective: string | null }
  team?: string
  champPos?: number; champGap?: number
}
export interface InterviewAnswer { id: string; tone: InterviewTone; text: string }
export interface InterviewQuestion { id: string; context: InterviewContext; journalist: string; outlet: string; tag: string; text: string; answers: InterviewAnswer[] }
export interface Interview { id: string; at: string; title: string; tag: string; facts: InterviewFacts; questions: InterviewQuestion[] }
export interface InterviewScore { points: number; credits: number; sponsorBonus: number; fanBonus: number; fine: number; rep: number; reaction: string }
export interface InterviewResult { at: string; title: string; answers: Record<string, string>; scores: Record<string, InterviewScore>; credits: number; fine: number; rep: number; breakdown: { label: string; amount: number }[]; headline: string; quote: string }
export interface InterviewMiss { at: string; title: string; status: 'expired' }
export interface InterviewState { done: Record<string, InterviewResult>; missed?: Record<string, InterviewMiss> }

export const MEDIA_BONUS: Record<number, number> = { 3: 200, 2: 130, 1: 60, 0: 0, [-1]: 0, [-2]: 0, [-3]: 0 }
export const INTERVIEW_CAP = 650
const clampPts = (n: number) => Math.max(-3, Math.min(3, n))

/** How an answer lands in this situation: points −3..+3 plus the journalist's reasoning. */
export function scoreAnswer(tone: InterviewTone, ctx: InterviewContext, f: InterviewFacts): InterviewScore {
  let p = 0, reaction = '', sponsorBonus = 0, fanBonus = 0
  const bad = !!f.dnf || f.damagePct >= 20
  const behindRival = !!f.rival && f.rival.ahead
  switch (tone) {
    case 'own-it':
      p = f.fault === 'self' ? 3 : bad ? 2 : ctx === 'win' || ctx === 'podium' ? 0 : 1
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
      p = ctx === 'post-quali' || ctx === 'damage' || ctx === 'post-race' ? 2 : 1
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
      p = ctx === 'win' || ctx === 'podium' ? 2 : 1
      reaction = ctx === 'win' || ctx === 'podium' ? 'Gracious in victory: the quote people share is the one that thanks the crew.' : 'Grounded and likeable.'
      break
    case 'bold':
      p = f.champPos && f.champPos <= 2 ? 3 : f.champPos && f.champPos > 5 ? -1 : ctx === 'win' ? 2 : 0
      fanBonus = p >= 2 ? 70 : 0
      reaction = p >= 2 ? 'Confident, backed by the results, and it set the narrative for the next round.' : p < 0 ? 'Big talk from deep in the standings. The odds compilers chuckled.' : 'Bold, but the numbers do not back it up yet.'
      break
    case 'diplomatic':
      p = ctx === 'team' || ctx === 'sponsor' ? 2 : 1
      reaction = ctx === 'team' || ctx === 'sponsor' ? 'Diplomatic and smart: doors stay open and nobody inside the team feels slighted.' : 'Careful words. Nobody upset, nobody inspired.'
      break
  }
  p = clampPts(p)
  const credits = MEDIA_BONUS[p] ?? 0
  const pos = p >= 2
  return { points: p, credits, sponsorBonus: pos ? sponsorBonus : 0, fanBonus: pos ? fanBonus : 0, fine: p <= -3 ? 100 : 0, rep: p >= 3 ? 2 : p >= 2 ? 1 : p <= -3 ? -2 : p <= -2 ? -1 : 0, reaction }
}

// ───────────────────────── question bank (every answer: 2–4 sentences, no labels)

const JOURNALISTS: [string, string][] = [['Hollie Brannigan', 'Paddock Wire'], ['Marcus Thewlis', 'Motorsport Gazette'], ['Tom Ashby', 'Clubman Weekly'], ['Ravi Mistry', 'Late Braking Podcast']]
type Tpl = { id: string; ctx: InterviewContext; tag: string; when: (f: InterviewFacts) => boolean; q: (f: InterviewFacts, v?: number) => string; a: Partial<Record<InterviewTone, (f: InterviewFacts) => string>> }
const P = (n?: number) => (n ? `P${n}` : 'that result')
const rv = (f: InterviewFacts) => f.rival?.name ?? 'the driver ahead'
const rf = (f: InterviewFacts) => (f.rival?.name ?? 'them').split(' ')[0]
const sp = (f: InterviewFacts) => f.sponsor?.name ?? 'our partners'

const BANK: Tpl[] = [
  { id: 'race-pace', ctx: 'post-race', tag: 'Post-Race Parc Fermé', when: (f) => !!f.position && !f.dnf,
    q: (f) => `${P(f.position)} at ${f.track}. From the outside the gap to the front seemed to open up in the second half of the race, just as the tyres went off. Was that pace, a tyre call, or something you would rather keep inside the garage?`,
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
    q: (f) => `The car came back with ${Math.round(f.damagePct)}% damage${f.dnf ? ' and a retirement' : ''}. The stewards have looked at the footage and the replays are already all over social media. Talk us through what happened from inside the cockpit.`,
    a: {
      'own-it': () => `That is on me. I went for a gap that was closing and by the time I knew it I was already committed. The mechanics have a long night ahead because of my mistake, and I owe them one.`,
      'blame-crew': () => `The set-up we went with made the car very nervous on the brakes, and I did say that before the race. When the guys get it wrong in the garage it ends up looking like a driver error on track. We need to have some conversations.`,
      deflect: () => `It is with the stewards and I would rather not prejudge what they decide. Racing is racing and these things happen when you fight wheel to wheel. I will look at the footage properly before I say anything more.`,
      'contradict-stewards': () => `Whatever the stewards say, I know what I felt and I was not at fault. The telemetry can be read however you want, but I was there. I do not accept any of it.`
    } },
  { id: 'repair-bill', ctx: 'damage', tag: 'Workshop Briefing', when: (f) => f.damagePct >= 8,
    q: (f) => `Repair bills in this series can wreck a season budget. With ${Math.round(f.damagePct)}% damage on the car after ${f.track}, how worried are you about the cost, and does it change how you race next time?`,
    a: {
      technical: () => `We looked at the damage zones straight away and most of it is bodywork and cooling, not the core of the car. The repair is capped and planned for, so it will not change how I race. It does make me think harder about which kerbs I use.`,
      'blame-car': () => `The car is fragile, plain and simple. You touch a kerb and something breaks, and that is not how a race car should be. It is costing us money we should be spending on going faster.`,
      'own-it': () => `I made the bill bigger than it needed to be and I know it. Next time I will pick my battles with the budget in mind. That is part of growing up as a driver.`,
      'sponsor-plug': (f) => `This is where having partners like ${sp(f)} matters. They help cover days like this so we can stay focused on racing. We will get the car turned round and be back on the pace.`
    } },
  { id: 'quali', ctx: 'post-quali', tag: 'Qualifying Mixed Zone', when: (f) => !!f.grid,
    q: (f) => `You start ${P(f.grid)} tomorrow. Your middle sector looked strong but the final sector cost you. Is the race car better than the qualifying car, or are you just hoping for a chaotic start?`,
    a: {
      technical: () => `We set the car up for long runs, so it is a bit soft over one lap in the last sector. That was a deliberate choice and I am comfortable with it. On old tyres I think we will be quicker than the people around us.`,
      bold: (f) => `From ${P(f.grid)} I can see the front. I do not need chaos, I need two clean corners and the people ahead of me to feel me in their mirrors. Tomorrow will be a lot more fun than today.`,
      'own-it': () => `I left time on the table, simple as that. I went in too hot at the final chicane and the lap was gone. The car deserves a better grid slot than I gave it.`,
      'sponsor-plug': (f) => `The car feels good and the whole ${sp(f)} crew has done a great job this weekend. Grid slots are only half the story here. We will see where we are once the lights go out.`
    } },
  { id: 'rival-jab', ctx: 'rival', tag: 'Paddock Mic', when: (f) => !!f.rival,
    q: (f) => `${rv(f)} told our microphone earlier that you "drive like the mirrors are optional" and that it is only a matter of time before you make a big mistake. Do you want to respond?`,
    a: {
      'mind-games': (f) => `It is nice to know ${rf(f)} spends that much time looking at my car. Maybe if those mirrors were pointed forward a bit more, we would be having this chat about ${rf(f)}'s pace instead. I will keep racing hard and fair.`,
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
  { id: 'title-fight', ctx: 'championship', tag: 'Championship Desk', when: (f) => !!f.champPos,
    q: (f) => `You are ${P(f.champPos)} in the championship${f.champGap ? `, ${f.champGap} points off the top` : ''}. The bookmakers have strong opinions on how this title goes. Are you a genuine contender, or is this a learning year?`,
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
    } },
  { id: 'race-pace-b', ctx: 'post-race', tag: 'Post-Race Parc Fermé', when: (f) => !!f.position && !f.dnf,
    q: (f) => `After ${P(f.position)} at ${f.track}, where did the race get away from the plan you had on the grid?`,
    a: {
      technical: () => `The plan held for the first stint and then the balance moved as the fuel came down. I adapted rather than forcing the original lap time. That is why the result looks steadier than the middle of the race felt.`,
      humble: () => `I did not execute the plan as cleanly as I wanted, and that is on me more than on the car. The pace was there in patches. I need to join those patches together next time.`,
      diplomatic: () => `The team gave me a workable plan and I would rather review it with them than rewrite it in public. Some of it worked and some of it did not. We will be honest about both.`,
      bold: () => `The plan was to be in the fight, and I was. I am not satisfied with the finishing position, and I do not intend to sound satisfied. Next time the same plan gets a sharper driver.`
    } },
  { id: 'podium-close-b', ctx: 'podium', tag: 'Podium Pen', when: (f) => !!f.position && f.position > 1 && f.position <= 3,
    q: (f) => `${P(f.position)} at ${f.track}. What would have had to go differently for that to be a win?`,
    a: {
      humble: () => `A win needs a cleaner middle stint than I managed, and I am not going to pretend otherwise on the podium. The team put me close enough to see it. I have to finish the job next time.`,
      technical: () => `The gap came from one sector where I was protecting the rear. If that sector is cleaner, the last lap looks different. That is the work, not a speech about bad luck.`,
      bold: () => `I was close enough to know I can win from here. Second or third is not the target I set on Thursday. I will be less patient with the next chance.`,
      diplomatic: () => `The people ahead of me drove well and I am not going to take that away from them. I will enjoy the podium and keep the frustration for the debrief. Both things can be true.`
    } },
  { id: 'incident-b', ctx: 'incident', tag: 'Paddock Mic', when: (f) => !!f.dnf || f.damagePct >= 20,
    q: (f) => `There is ${Math.round(f.damagePct)}% damage on the car after ${f.track}. Who do you think the paddock will blame by tonight?`,
    a: {
      'own-it': () => `If the replay shows me arriving too fast, I will own that before anyone else writes the story. I would rather be the driver who says it first. The crew should not have to carry my mistake.`,
      diplomatic: () => `I am not going to hand out blame while the footage is still being argued over. Racing close produces damage. We will look at it properly and then speak.`,
      humble: () => `I do not enjoy seeing the car come back like that, whoever caused it. The mechanics have the hard part now. I will help them however I can.`,
      deflect: () => `The stewards have the footage and I will wait for them rather than guess in front of a microphone. Anything I say now becomes the headline. I would rather it was accurate.`
    } },
  { id: 'repair-bill-b', ctx: 'damage', tag: 'Workshop Briefing', when: (f) => f.damagePct >= 8,
    q: (f) => `The workshop has ${Math.round(f.damagePct)}% to put right after ${f.track}. Does that bill change the next race?`,
    a: {
      technical: () => `The bill is real, but most of it is panels and cooling rather than the parts that set the lap time. We can repair that without rewriting the race plan. I will still be more careful with the kerbs.`,
      humble: () => `Every damaged panel is money and hours the team did not plan to spend. I feel that, even if the car can be fixed. I will race the next one with that in mind.`,
      diplomatic: () => `The budget is a team conversation, not something I should settle on a microphone. I will drive to the plan they give me. They know the numbers better than I do.`,
      bold: () => `A repair bill does not make me lift. If I start racing scared of the invoice, the season is already over. We will fix the car and go again properly.`
    } },
  { id: 'quali-b', ctx: 'post-quali', tag: 'Qualifying Mixed Zone', when: (f) => !!f.grid,
    q: (f) => `Starting ${P(f.grid)}: was that the lap you had, or the lap the traffic allowed?`,
    a: {
      technical: () => `The lap was clean enough to trust, and the time I lost was in one braking zone rather than in traffic. I know which corner that was. We will look at it before tomorrow.`,
      humble: () => `I left a little on the table and I would rather say that than blame the cars around me. The grid slot is mine. I have to race from it.`,
      bold: () => `The grid is not the result. I have started further back than this and still been in the fight. Tomorrow is the session that counts.`,
      diplomatic: () => `Qualifying is one lap and the race is another conversation. I am not going to criticise anyone who was on a quick lap near me. We all had the same track.`
    } },
  { id: 'rival-jab-b', ctx: 'rival', tag: 'Paddock Mic', when: (f) => !!f.rival,
    q: (f) => `${rv(f)} has been talking about your racing again. Are you going to answer that before the next start?`,
    a: {
      diplomatic: (f) => `I heard what ${rf(f)} said and I am not going to turn it into a feud on a microphone. We can race hard without writing each other off. I would rather leave it there.`,
      humble: () => `If someone felt crowded, I will look at the footage before I defend myself. I am not above getting that wrong. The next race is a better answer than a quote.`,
      'mind-games': (f) => `It is useful when ${rf(f)} spends the week talking about me. That is a week they are not talking about their own lap time. I will let them carry on.`,
      bold: (f) => `I am not going to apologise for racing ${rf(f)} hard. If they want an easier afternoon they are in the wrong series. I will see them on track.`
    } },
  { id: 'sponsor-call-b', ctx: 'sponsor', tag: 'Sponsor Press Call', when: (f) => !!f.sponsor,
    q: (f) => `${sp(f)} are watching this weekend closely. What do you owe them beyond a result?`,
    a: {
      'sponsor-plug': (f) => `I owe ${sp(f)} a professional weekend: the car home, the name visible, and no silly headlines. They have backed the programme properly. I want them to feel that was the right call.`,
      diplomatic: () => `I owe them honesty and a serious effort, not a performance for the cameras. The result will be what it is. The way we go about it is the part I control.`,
      humble: () => `I owe them more than I have always delivered, and I know that. Support like this is not automatic. I do not take it for granted.`,
      technical: () => `I owe them consistency, because that is what their targets actually measure. A wild lap and a damaged car helps nobody. I will drive the weekend they planned for.`
    } },
  { id: 'team-rumour-b', ctx: 'team', tag: 'Transfer Window', when: () => true,
    q: (f) => `Paddock talk says other teams have noticed you${f.team ? `, even with ${f.team} still on the contract` : ''}. How seriously should anyone take that?`,
    a: {
      diplomatic: () => `People can talk, and I am not going to feed it. I have a job this season and the people who gave it to me deserve my attention. Anything else can wait until the right moment.`,
      humble: () => `It is flattering and it is also early. I have not done enough yet for anyone to build a story around me. I would rather earn the next step quietly.`,
      bold: () => `If teams are watching, good, because I intend to give them a reason to keep watching. I am not going to pretend ambition is a secret. The results will decide who calls.`,
      technical: () => `Rumours do not change the set-up sheet. I will judge any future by whether this car keeps improving. That is the only evidence I trust.`
    } },
  { id: 'title-fight-b', ctx: 'championship', tag: 'Championship Desk', when: (f) => !!f.champPos,
    q: (f) => `The table has you ${P(f.champPos)}. Is the championship still a live conversation in your garage?`,
    a: {
      bold: (f) => `Yes, it is live, and I am not going to retire from the conversation while the maths still works. ${P(f.champPos)} is not the end of the story. I intend to keep taking points off the people above me.`,
      humble: () => `The garage talks about the next race more than the title, and I think that is healthy. If the points add up, we will notice. I am not going to declare a campaign I have not earned.`,
      technical: () => `We look at the gap in points per round, not in headlines. If our average stays where it is, the table can still move. That is a calculation, not a slogan.`,
      diplomatic: () => `Everyone still in the fight deserves to be talked about, including the people ahead of me. I am not going to write them off to make my own story louder. The last rounds will sort it.`
    } },
  { id: 'track-limits-b', ctx: 'paddock', tag: 'Paddock Mic', when: () => true,
    q: (f) => `After the deleted laps at ${f.track}, do you want the rule tightened or left alone?`,
    a: {
      technical: () => `I want the same rule applied the same way every lap, because that is what drivers can plan around. A tighter rule is fine if it is consistent. An inconsistent one is what causes the arguments.`,
      diplomatic: () => `The officials have a hard job and I would rather raise this in the briefing than on a microphone. I can live with the rule if the decisions match from one session to the next. That is the ask.`,
      humble: () => `I lost laps to it myself, so I am not the person to demand a rewrite. I need to be more precise. The rule did what it says on the tin.`,
      bold: () => `I would rather have a clear penalty than a debate after every session. If the line is the line, police it properly and let us race. Half measures help nobody.`
    } },
  { id: 'win-again', ctx: 'win', tag: 'Podium Pen', when: (f) => f.position === 1,
    q: (f, v = 0) => [
      `Another look at the win at ${f.track}: was the margin comfortable, or did it only look that way from the grandstand?`,
      `You won at ${f.track}. What was the moment the race actually turned?`,
      `Victory at ${f.track}. Which part of that win do you trust enough to repeat?`
    ][v % 3],
    a: {
      humble: () => `The margin on the timing screen is kinder than it felt from the car. I had to work for every lap of that, and the crew gave me something I could trust when the tyres started to go. I will enjoy it tonight and then get back to the ordinary work.`,
      bold: () => `I came here expecting to be in that fight, and the race went the way I wanted once I got the first stint right. A win like that is not a surprise to me. I intend to be in the same place next time the lights go out.`,
      technical: () => `The race turned in the middle stint, when the rear stayed with me and the people around me started to slide. I managed the gap instead of chasing a lap record. The data from those laps is what I will take to the next round.`,
      diplomatic: () => `A lot of people made that win possible, from the garage to the people who backed the weekend. I drove the laps, but I did not do it on my own. I would rather share the credit than pretend otherwise.`
    } },
  { id: 'form-streak', ctx: 'post-race', tag: 'Form Guide', when: (f) => !!f.position && !f.dnf,
    q: (f, v = 0) => [
      `${P(f.position)} at ${f.track}. Is this a streak you can trust, or one good afternoon?`,
      `People are starting to talk about your recent form after ${f.track}. How much of that is real pace?`,
      `After ${P(f.position)} here, what does the last few rounds actually say about you?`
    ][v % 3],
    a: {
      bold: () => `The results are stacking up and I am not going to pretend that is luck. We have been quick for more than one weekend, and the people around me know it. I expect that to continue, and I am not interested in talking it down.`,
      humble: () => `One result does not make a season, and I know how quickly this field can turn it around. I am pleased with the day, and I am also aware of how much is still left to prove. Ask me again after a few more rounds.`,
      technical: () => `The lap time is more consistent than it was a month ago, and that is set-up work plus cleaner exits rather than a speech. We are using the tyres in a narrower window now. That is the part I trust, not the headline.`,
      diplomatic: () => `The team has given me a car I can lean on, and if the form holds it is their work as much as mine. I would rather keep the garage together than start claiming a streak. The next round will say more than I can today.`
    } },
  { id: 'dnf-plain', ctx: 'incident', tag: 'Retirement Desk', when: (f) => !!f.dnf,
    q: (f, v = 0) => [
      `You did not finish at ${f.track}. What happened, in your own words?`,
      `A retirement at ${f.track} changes the championship maths. How do you see it tonight?`,
      `The car stopped at ${f.track}. Was that reliability, a mistake, or racing?`
    ][v % 3],
    a: {
      'own-it': () => `I will look at the data before I dress it up for anyone. If it was my mistake, I will say so in this room rather than hide behind the car. If it was the car, the engineers will say so and I will back them.`,
      diplomatic: () => `It is a bad day, not a verdict on the season, and I am not going to start blaming people while the car is still warm. We will repair it, reset the plan and go again. That is the only useful thing to say tonight.`,
      bold: () => `Retirements happen in this series, and they do not change what I think we can do next time out. I would rather lose a Sunday than pretend the pace was not there. We will be back on it at the next round.`,
      humble: () => `I hate letting the crew down with a car that does not see the flag, because they put the hours in before I ever left the garage. That sits with me tonight. I owe them a cleaner weekend.`
    } },
  { id: 'weather-call', ctx: 'paddock', tag: 'Weather Desk', when: () => true,
    q: (f, v = 0) => [
      `The forecast for ${f.track} kept changing. How much did the weather decide the race?`,
      `Was ${f.track} a weather race, or did the pace just come out in the wash?`,
      `Drivers were split on the conditions at ${f.track}. Where did you stand once the track changed?`
    ][v % 3],
    a: {
      technical: () => `We watched the radar and the tyre temperatures, not the gossip in the paddock. When the track moved, we moved with it, and that is why the last stint held together. The weather was a factor, not an excuse.`,
      humble: () => `I got one call right and one call late, and the weather does not care about either of those. I would rather admit the late one than pretend I read the sky perfectly. There is a lesson in that for the next wet weekend.`,
      bold: () => `Changing conditions suit me, and I would rather race a moving track than a procession where nothing happens. I felt comfortable once the grip started to shift. That is the kind of race I want more of.`,
      diplomatic: () => `Everyone had the same forecast, and the teams that adapted quickest looked clever afterwards. I am not going to criticise anyone who got caught out by it. We will take what we learned and leave the rest.`
    } }
]

const PRE_BANK: Tpl[] = [
  { id: 'pre-title', ctx: 'championship', tag: 'Pre-Race Media Day', when: () => true,
    q: (f, v = 0) => [
      `You arrive at ${f.track} ${P(f.champPos)} in the championship. What does this weekend need to do for the title?`,
      `Media day at ${f.track}: are you racing the championship, or just the next start?`,
      `${f.track} is next. With the table as it is, where is the pressure?`
    ][v % 3],
    a: {
      bold: (f) => `I am here to take points off the people ahead of me, and I am not going to dress that up as a learning weekend. ${P(f.champPos)} is a position, not a ceiling. Sunday is where that gets tested.`,
      humble: () => `I will treat it as one weekend and let the table wait until Sunday night. Talking about the championship on Thursday has never made a car faster. I would rather do the practice properly.`,
      diplomatic: () => `Everyone in the fight has a case, and I would rather talk about the car than the permutations. The people ahead of me have earned that. I will try to make their weekend uncomfortable without making enemies of the paddock.`,
      'mind-games': (f) => `The people ahead of me have more to lose this weekend than I do, and they know it even if they will not say so. ${f.rival ? `${rf(f)} can spend Thursday checking the table.` : 'They can spend Thursday checking the table.'} I will spend it on the car.`
    } },
  { id: 'pre-rival', ctx: 'rival', tag: 'Pre-Race Media Day', when: () => true,
    q: (f, v = 0) => [
      `${rv(f)} is the name next to yours on the entry list. Are you expecting a fight?`,
      `Before ${f.track}, how do you see the battle with ${rf(f)}?`,
      `The paddock wants a ${rf(f)} versus you story this weekend. Is that fair?`
    ][v % 3],
    a: {
      diplomatic: (f) => `I expect ${rf(f)} to be quick, and that is useful because it keeps me honest. We have raced each other hard before and I expect the same again. I would rather it stayed on the track.`,
      bold: (f) => `If ${rf(f)} is close, good, because I would rather beat the quick ones than inherit a quiet race. I know where I was stronger last time. I intend to use that on Sunday.`,
      'trash-talk': (f) => `${rf(f)} has had enough weekends of talking about me, and this one is mine if the car comes to me. I am not interested in a polite little battle for the cameras. They can read the result afterwards.`,
      humble: () => `I will race whoever is alongside me, because names on a graphic do not change the braking point. If I get that wrong, the other driver will take the place and they will deserve it. That is all I am thinking about.`
    } },
  { id: 'pre-track', ctx: 'paddock', tag: 'Pre-Race Media Day', when: () => true,
    q: (f, v = 0) => [
      `What does ${f.track} usually ask of you, and what are you changing this time?`,
      `Media day question: is ${f.track} a track you trust, or one you are still learning?`,
      `Before practice at ${f.track}, where do you expect the lap time to come from?`
    ][v % 3],
    a: {
      technical: (f) => `${f.track} rewards a stable rear and a clean exit, and that is what we will chase on Friday rather than a headline lap. If the car is nervous on entry, the race will be long. I would rather find that out in practice.`,
      humble: () => `I have homework to do before I talk about the race, and practice will tell us more than I can today. I would rather sound careful on Thursday than confident and wrong on Sunday. The track will answer soon enough.`,
      bold: () => `I like this place, and if the car comes to me I expect to be in the fight from the first stint. I am not here to circulate and hope for retirements. Friday will show whether that confidence is earned.`,
      diplomatic: () => `Every team says the same thing on Thursday, and the stopwatch on Friday is the honest answer. I am not going to promise a result before we have turned a wheel. We will talk again when the times are real.`
    } },
  { id: 'pre-sponsor', ctx: 'sponsor', tag: 'Pre-Race Media Day', when: (f) => !!f.sponsor,
    q: (f, v = 0) => [
      `${sp(f)} are on the car this weekend. What do they need to see from you?`,
      `Sponsor day at ${f.track}: how do you balance their targets with the race?`,
      `${sp(f)} have been visible all week. Does that change how you approach ${f.track}?`
    ][v % 3],
    a: {
      'sponsor-plug': (f) => `${sp(f)} back the work, not just the result, and I want them to see a clean, serious weekend. Their name is on the car for a reason. I intend to drive like that matters.`,
      diplomatic: () => `Their support matters, and my job on track stays the same whether the cameras are on the sponsor or not. I will not turn a media day into an advert. I will also not pretend the partnership is irrelevant.`,
      humble: () => `I am grateful for the backing, and the best thanks is a tidy race rather than a speech on Thursday. I know what a bad weekend costs the people who pay for this. That is enough motivation.`,
      bold: () => `They did not sign up to watch me circulate, and I intend to give them something to shout about. A quiet weekend does nobody any good. I would rather be talked about for the right reasons on Sunday.`
    } }
]

// ───────────────────────── building sessions from the career

function shuffle<T>(xs: T[], r: () => number): T[] { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

export function factsFor(st: CareerState, season: Season, r: Round): InterviewFacts {
  const res = r.result
  const car = st.cars.find((c) => c.uid === season.carUid)
  const zones = r.sessionDamage?.at(-1)?.zones ?? null
  const damagePct = zones ? Math.max(0, Math.round(100 - performanceImpact(zones).conditionPct)) : 0
  const fault: InterviewFacts['fault'] = (res?.dnf && res.dnf.reason !== 'ac-closed') || (damagePct >= 20 && res?.clean === false) ? 'self' : damagePct >= 20 ? 'other' : 'none'
  const me = res?.position ?? 99
  const rr = (r.rivalResults ?? []).map((x) => ({ x, p: season.rivals.find((v) => v.id === x.id) })).filter((y) => y.p).sort((a, b) => Math.abs(a.x.position - me) - Math.abs(b.x.position - me))[0]
  const spDef = st.sponsors.map((s) => ({ s, d: SPONSORS.find((d) => d.id === s.id) })).find((x) => x.d)
  const open = spDef?.d?.objectives.find((o) => !spDef.s.met.includes(o.id))
  const tbl = standingsLite(season)
  const mePos = tbl.findIndex((x) => x.id === 'me') + 1
  return {
    track: r.track.name, series: st.seriesNames[season.series] ?? season.series, car: (car && CAREER_CARS.find((c) => c.id === car.carId)?.name) || 'the car', round: r.index,
    position: res?.dnf ? undefined : res?.position, grid: r.qualifying?.position, field: season.rivals.length + 1, dnf: !!res?.dnf, dnfReason: res?.dnf?.reason,
    damagePct, fault, clean: res?.clean,
    rival: rr?.p ? { name: rr.p.name, position: rr.x.position, ahead: rr.x.position < me } : undefined,
    sponsor: spDef?.d ? { name: spDef.d.name, objective: open?.label ?? null } : undefined,
    team: st.team ? TEAMS.find((t) => t.id === st.team!.id)?.name : undefined,
    champPos: mePos || undefined, champGap: mePos > 1 ? tbl[0].points - (tbl[mePos - 1]?.points ?? 0) : undefined
  }
}
function standingsLite(season: Season): { id: string; points: number }[] {
  const pts = new Map<string, number>([['me', season.points]])
  for (const r of season.rounds) for (const x of r.rivalResults ?? []) pts.set(x.id, (pts.get(x.id) ?? 0) + x.points)
  return [...pts].map(([id, points]) => ({ id, points })).sort((a, b) => b.points - a.points)
}

const CLASSIC = new Set(['race-pace', 'win-real-deal', 'podium-close', 'incident', 'repair-bill', 'quali', 'rival-jab', 'sponsor-call', 'team-rumour', 'title-fight', 'track-limits'])
const CTX_ORDER = (f: InterviewFacts): InterviewContext[] => [f.position === 1 ? 'win' : f.position && f.position <= 3 ? 'podium' : 'post-race', ...(f.dnf || f.damagePct >= 20 ? ['incident' as const] : []), 'rival', 'championship', 'sponsor', 'damage', 'post-quali', 'team', 'paddock']

/** A press session (3 questions) for a settled real round. */
export function interviewFor(st: CareerState, season: Season, r: Round): Interview | null {
  if (r.status !== 'done' || !r.result || r.result.fixture) return null
  const f = factsFor(st, season, r)
  const rnd = rng(`interview|${season.id}|${r.id}`)
  const recent = recentQuestionIds(st)
  const picked: Tpl[] = []
  for (const ctx of CTX_ORDER(f)) {
    const opts = BANK.filter((t) => t.ctx === ctx && t.when(f) && !picked.includes(t))
    const fresh = opts.filter((t) => !recent.has(t.id))
    const use = fresh.length ? fresh : opts
    const classic = use.filter((t) => CLASSIC.has(t.id))
    const pool = classic.length ? classic : use
    if (pool.length) picked.push(pool[Math.floor(rnd() * pool.length)])
    if (picked.length >= 3) break
  }
  const journalists = shuffle(JOURNALISTS, rnd)
  const questions: InterviewQuestion[] = picked.map((t, i) => ({
    id: t.id, context: t.ctx, tag: t.tag, journalist: journalists[i % journalists.length][0], outlet: journalists[i % journalists.length][1], text: t.q(f, Math.floor(rnd() * 3)),
    answers: shuffle(Object.entries(t.a).map(([tone, fn]) => ({ id: `${t.id}:${tone}`, tone: tone as InterviewTone, text: fn!(f) })), rnd)
  }))
  const tag = questions[0]?.tag ?? 'Paddock Mic'
  return { id: `iv:${season.id}:${r.id}`, at: r.date, title: `${f.position ? `P${f.position}` : f.dnf ? 'DNF' : 'Result'} · R${r.index} ${f.track}`, tag, facts: f, questions }
}

/** Friday of the next race weekend, or the Friday after a finale. */
export function postRaceDeadline(season: Season, r: Round): string {
  const next = season.rounds.find((x) => x.index === r.index + 1)
  return next ? practiceDay(next.date) : addDays(dayOf(r.date), 5)
}
export function preRaceDeadline(r: Round): string { return practiceDay(r.date) }
export function preRaceOpens(r: Round): string { return addDays(practiceDay(r.date), -1) }

const recentQuestionIds = (st: CareerState): Set<string> => {
  const ids = new Set<string>()
  const done = Object.values(st.interviews?.done ?? {}).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6)
  for (const r of done) for (const aid of Object.values(r.answers)) ids.add(aid.split(':')[0])
  return ids
}

/** Pre-race media day: Thursday or Friday before the next unfinished round. */
export function preRaceInterview(st: CareerState, season: Season, r: Round): Interview | null {
  if (r.status === 'done') return null
  const f = factsFor(st, season, r)
  const rnd = rng(`prerace|${season.id}|${r.id}`)
  const recent = recentQuestionIds(st)
  const pool = PRE_BANK.filter((t) => t.when(f))
  const fresh = pool.filter((t) => !recent.has(t.id))
  const picked = shuffle(fresh.length >= 3 ? fresh : pool, rnd).slice(0, 3)
  if (!picked.length) return null
  const journalists = shuffle(JOURNALISTS, rnd)
  const questions: InterviewQuestion[] = picked.map((t, i) => ({
    id: t.id, context: t.ctx, tag: t.tag, journalist: journalists[i % journalists.length][0], outlet: journalists[i % journalists.length][1],
    text: t.q(f, Math.floor(rnd() * 3)),
    answers: shuffle(Object.entries(t.a).map(([tone, fn]) => ({ id: `${t.id}:${tone}`, tone: tone as InterviewTone, text: fn!(f) })), rnd)
  }))
  return { id: `ivpre:${season.id}:${r.id}`, at: `${preRaceOpens(r)}T09:00:00.000Z`, title: `Media day · R${r.index} ${f.track}`, tag: 'Pre-Race Media Day', facts: f, questions }
}

/** Every interview that can still be given: open pre-race media days and post-race sessions that have not expired. */
export function pendingInterviews(st: CareerState): Interview[] {
  const done = st.interviews?.done ?? {}
  const missed = st.interviews?.missed ?? {}
  const today = calendarDate(st)
  const seasons = st.seasons.slice(-2)
  const out: Interview[] = []
  for (const s of seasons) for (const r of s.rounds) {
    const post = interviewFor(st, s, r)
    if (post && !done[post.id] && !missed[post.id] && today <= postRaceDeadline(s, r)) out.push(post)
    const pre = preRaceInterview(st, s, r)
    if (pre && !done[pre.id] && !missed[pre.id] && today >= preRaceOpens(r) && today <= preRaceDeadline(r)) out.push(pre)
  }
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 6)
}

/** Mark conferences whose Friday deadline has passed. No credits, reputation or rivalry change. */
export function expireStaleInterviews(st: CareerState): CareerState {
  if (!st.started) return st
  const today = calendarDate(st)
  const done = st.interviews?.done ?? {}
  const missed = { ...(st.interviews?.missed ?? {}) }
  let changed = false
  for (const s of st.seasons) for (const r of s.rounds) {
    const post = interviewFor(st, s, r)
    if (post && !done[post.id] && !missed[post.id] && today > postRaceDeadline(s, r)) {
      missed[post.id] = { at: today, title: post.title, status: 'expired' }
      changed = true
    }
    if (r.status !== 'done' || today > preRaceDeadline(r)) {
      const id = `ivpre:${s.id}:${r.id}`
      if (!done[id] && !missed[id] && (r.status === 'done' || today > preRaceDeadline(r)) && today >= preRaceOpens(r)) {
        missed[id] = { at: today, title: `Media day · R${r.index} ${r.track.name}`, status: 'expired' }
        changed = true
      }
    }
  }
  if (!changed) return st
  return { ...st, interviews: { done, missed } }
}
export function findInterview(st: CareerState, id: string): Interview | null {
  for (const s of st.seasons) for (const r of s.rounds) {
    const iv = interviewFor(st, s, r); if (iv?.id === id) return iv
    const pre = preRaceInterview(st, s, r); if (pre?.id === id) return pre
  }
  return null
}

const HEADLINE: Record<InterviewTone, string> = {
  'own-it': 'holds hands up', 'blame-car': 'points finger at the car', 'blame-crew': 'turns on own crew', 'sponsor-plug': 'delivers for the partners', technical: 'talks tyres and telemetry',
  'mind-games': 'plays mind games', 'trash-talk': 'fires broadside at rival', deflect: 'stays tight-lipped', 'contradict-stewards': 'slams the stewards', humble: 'keeps feet on the ground', bold: 'issues title warning', diplomatic: 'keeps every door open'
}

/** Give the interview: score each answer, pay the media bonus (capped) once, apply reputation / rivalry and post the headline. */
export function answerInterview(st: CareerState, id: string, answers: Record<string, string>, driverName = 'Our driver', at = new Date().toISOString()): CareerState {
  if (st.interviews?.done[id]) throw new Error('That interview has already been given.')
  if (st.interviews?.missed?.[id]) throw new Error('That press conference has expired.')
  const iv = findInterview(st, id)
  if (!iv) throw new Error('Interview not found.')
  if (!pendingInterviews(st).some((x) => x.id === id)) throw new Error('That press conference has expired.')
  const scores: Record<string, InterviewScore> = {}
  let media = 0, sponsor = 0, fan = 0, fine = 0, rep = 0, best: InterviewAnswer | null = null, worst: InterviewAnswer | null = null, bp = -9, wp = 9
  for (const q of iv.questions) {
    const a = q.answers.find((x) => x.id === answers[q.id])
    if (!a) throw new Error('Answer every question first.')
    const s = scoreAnswer(a.tone, q.context, iv.facts)
    scores[q.id] = s
    media += s.credits; sponsor += s.sponsorBonus; fan += s.fanBonus; fine += s.fine; rep += s.rep
    if (s.points > bp) { bp = s.points; best = a }
    if (s.points < wp) { wp = s.points; worst = a }
  }
  const raw = media + sponsor + fan
  const scale = raw > INTERVIEW_CAP ? INTERVIEW_CAP / raw : 1
  const breakdown = [{ label: 'Media bonus', amount: Math.round(media * scale) }, { label: 'Sponsor bonus', amount: Math.round(sponsor * scale) }, { label: 'Fan-buzz bonus', amount: Math.round(fan * scale) }].filter((x) => x.amount > 0)
  const credits = breakdown.reduce((n, x) => n + x.amount, 0)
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
  s = { ...s, interviews: { done: { ...(s.interviews?.done ?? {}), [id]: result } } }
  return news(s, 'info', `Press: "${headline}". ${credits ? `+${credits} cr in media bonuses.` : 'No media bonus.'}${fineApplied ? ` Fined ${fineApplied} cr.` : ''}`, undefined, at)
}
