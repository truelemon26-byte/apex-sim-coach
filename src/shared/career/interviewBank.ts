// v1.5.34 press conference expansion (Liam: "press conference questions need much more variety ... 4 races in a row had the same
// 4 questions"). 60+ extra question templates on top of the v1.5.7 bank, each tied to a real fact of the round (result, grid,
// places gained or lost, night running, the championship, the rival, the sponsor, the team, the Clubman Cup). Every answer is a
// 2–4 sentence quote with a genuine trade-off; nothing marks the "right" one. Selection, cooldown and scoring live in interviews.ts.
import type { InterviewContext, InterviewFacts, InterviewTone } from './interviews'

export type Tpl = { id: string; ctx: InterviewContext; tag: string; when: (f: InterviewFacts) => boolean; q: (f: InterviewFacts) => string; a: Partial<Record<InterviewTone, (f: InterviewFacts) => string>> }

export const P = (n?: number) => (n ? 'P' + n : 'that result')
export const rv = (f: InterviewFacts) => f.rival?.name ?? 'the driver ahead'
export const rf = (f: InterviewFacts) => (f.rival?.name ?? 'them').split(' ')[0]
export const sp = (f: InterviewFacts) => f.sponsor?.name ?? 'our partners'
const tm = (f: InterviewFacts) => f.team ?? 'the team'
const gn = (f: InterviewFacts) => Math.abs(f.gained ?? 0)
const placesWord = (n: number) => (n === 1 ? 'one place' : n + ' places')
const fin = (f: InterviewFacts) => !!f.position && !f.dnf
const field = (f: InterviewFacts) => f.field ?? 20
const night = (f: InterviewFacts) => (f.timeOfDay === 'dusk' ? 'dusk' : 'night')

export const EXTRA_BANK: Tpl[] = [
  // ───────────── wins
  { id: 'win-control', ctx: 'win', tag: 'Winner\'s Press Conference', when: (f) => f.position === 1,
    q: (f) => 'You led home a ' + field(f) + '-car field at ' + f.track + '. From the grandstand it looked almost controlled. Was it as calm in the cockpit as it looked from outside?',
    a: {
      humble: () => 'Not even close. My heart rate was through the roof for the last five laps and I was talking to the car the whole way round. The crew made it look calm because they gave me something I could trust.',
      technical: () => 'We had the rear tyres in the window from lap three and I could manage the gap through the slow corners. Once I saw the delta stay steady I stopped taking risks on the kerbs. It was calm because the car let it be calm.',
      bold: () => 'That is what it is supposed to look like. When you are faster than everyone else you do not need drama, you just need discipline. Get used to it.',
      'mind-games': (f) => 'I was cruising for most of it, to be honest. I hope ' + rf(f) + ' was watching the gap, because there was more in hand than the timing screens showed.'
    } },
  { id: 'win-from-grid', ctx: 'win', tag: 'Winner\'s Press Conference', when: (f) => f.position === 1 && !!f.grid && f.grid > 1,
    q: (f) => 'You started ' + P(f.grid) + ' and won it. Plenty of people had written you off after qualifying. Where did the race turn your way?',
    a: {
      technical: () => 'The long run in practice told us we had pace on worn tyres, so we gave up a little over one lap on purpose. Once the leaders started sliding in the second half, the gaps came down a tenth at a time. It was patience more than heroics.',
      bold: (f) => 'I never wrote myself off, so I did not need anyone else to believe it. ' + P(f.grid) + ' is just a number on a grid. The flag is the only number that matters.',
      humble: () => 'Honestly, I had a bit of luck with the traffic and the car came alive when it mattered. The crew deserve this one because they never stopped believing in the set-up. I just had to stay out of trouble.',
      'own-it': () => 'Qualifying was my fault and I knew I had to fix it on Sunday. I was angry with myself last night and used that today. Next time I would rather not make it so hard for myself.'
    } },
  { id: 'win-pressure', ctx: 'win', tag: 'Winner\'s Press Conference', when: (f) => f.position === 1 && !!f.rival,
    q: (f) => rv(f) + ' finished ' + P(f.rival?.position) + ' and has been quick all weekend. Did you feel the pressure behind you, or was this a win you could enjoy?',
    a: {
      'mind-games': (f) => 'Pressure is something ' + rf(f) + ' will have to deal with now, not me. I know where I was quicker and so does their engineer. Let them spend the week trying to work it out.',
      humble: (f) => rf(f) + ' was quick, no question, and made me earn every lap. I enjoyed it because it was hard. Beating someone that good means far more than a walkover.',
      'trash-talk': (f) => 'Pressure? I barely saw ' + rf(f) + ' in my mirrors after the first stint. If that is their best, the rest of the season will be fun for me.',
      technical: () => 'I could see the gap on the pit board every lap and it never got under a second through the final sector. I kept the car in the middle of the track and did not give them a sniff at the braking zones. That is the job.'
    } },
  { id: 'win-celebrate', ctx: 'win', tag: 'Podium Pen', when: (f) => f.position === 1,
    q: (f) => 'Victory at ' + f.track + ' in the ' + f.car + '. How are you celebrating tonight, and how quickly do you switch your focus to the next round?',
    a: {
      humble: () => 'A proper meal with the crew and probably far too much talking about the first corner. They have worked late every night this week, so tonight is theirs. Tomorrow morning we are back on the data.',
      'sponsor-plug': (f) => 'With a coffee from ' + sp(f) + ' first, then the whole team together. They have backed us through the tough rounds, so they deserve to share the good one. Then straight back to work.',
      bold: () => 'I will enjoy it for one evening and then I want another one. Wins are addictive and this one has given me a taste. The next circuit should be worried.',
      diplomatic: () => 'Quietly. There are a lot of people in this paddock who had a hard day, and I know what that feels like. We will celebrate as a team and then get back to the debrief.'
    } },
  { id: 'win-luck', ctx: 'win', tag: 'Paddock Mic', when: (f) => f.position === 1 && (f.gained ?? 0) >= 3,
    q: (f) => 'You gained ' + placesWord(gn(f)) + ' on the way to the win. Some rivals are muttering that the race fell into your lap. What do you say to that?',
    a: {
      technical: () => 'Every one of those places was a pass or a better strategy, and the onboard shows it. We stayed out of the trouble at the start and the tyres held on longer than theirs. That is preparation, not luck.',
      'trash-talk': () => 'They can mutter all they like from behind me. If the race fell into anyone\'s lap, it was because they kept dropping it. I picked it up and ran.',
      humble: () => 'I will happily take a bit of fortune after the rounds we have had. Racing evens itself out over a season. I just made sure I was there to take it.'
    } },
  { id: 'win-dominant-season', ctx: 'win', tag: 'Championship Desk', when: (f) => f.position === 1 && f.champPos === 1,
    q: (f) => 'That win keeps you top of the championship. Is this the moment you start thinking about the title, or is it still one round at a time?',
    a: {
      bold: () => 'I have been thinking about the title since the first test. Pretending otherwise would be daft. The plan is to keep winning and make the maths easy.',
      diplomatic: () => 'One round at a time, genuinely. A single DNF can turn this table upside down, and I have seen it happen to better drivers than me. We keep stacking clean weekends.',
      humble: () => 'It is a lovely place to be, but the people behind me are good and they will not give up. I will look at the table properly after the final round. For now, I am just proud of the crew.'
    } },

  // ───────────── podiums
  { id: 'podium-step', ctx: 'podium', tag: 'Podium Pen', when: (f) => !!f.position && f.position > 1 && f.position <= 3,
    q: (f) => P(f.position) + ' and silverware at ' + f.track + '. Is this a podium you celebrate, or one that stings because you can see how close the top step was?',
    a: {
      humble: () => 'I celebrate it. A year ago I would have given anything to be up there, and I will not lose sight of that. The top step will come if we keep doing the basics right.',
      'own-it': () => 'It stings a little. I left time on the table in the middle sector and that is the gap to the winner. I will take the trophy, but I know where I was beaten.',
      technical: () => 'We were a few tenths short in the slow corners and that is purely traction. The engineers already know what to look at. It is a podium that tells us exactly what to fix.',
      bold: () => 'It stings, and it should. I am not here to collect bronze and silver for the shelf. Next time I am going for the win from the first lap.'
    } },
  { id: 'podium-fight', ctx: 'podium', tag: 'Podium Pen', when: (f) => !!f.position && f.position > 1 && f.position <= 3 && (f.gained ?? 0) > 0,
    q: (f) => 'You climbed ' + placesWord(gn(f)) + ' to finish ' + P(f.position) + '. Which pass are you proudest of, and which one nearly went wrong?',
    a: {
      technical: () => 'The move into the braking zone after the long straight was the one I had planned all weekend. I set it up a lap early by getting a better exit. The one that nearly went wrong was the switchback, where I ran slightly wide.',
      bold: () => 'Proud of all of them, and none of them nearly went wrong. When I commit to a move it is because I already know it will stick. That is how you climb a field.',
      humble: () => 'The drivers I passed raced me hard and fair, and that is the best compliment I can give. One move was closer than I would like, but we both left room. That is proper racing.'
    } },
  { id: 'podium-consistency', ctx: 'podium', tag: 'Championship Desk', when: (f) => !!f.position && f.position > 1 && f.position <= 3 && !!f.champPos,
    q: (f) => 'Another podium and you are ' + P(f.champPos) + ' in the standings. Are consistent podiums enough, or do you need wins to change the shape of this championship?',
    a: {
      diplomatic: () => 'Consistency wins titles more often than people think. The drivers who throw it away chasing every win usually end up watching from the side. We will take the points while the car comes to us.',
      bold: () => 'Podiums keep you in the fight, wins end it. I want to be the one ending it. From here on I am racing for the top step.',
      technical: () => 'The numbers say a podium every round puts us right there at the end. But the car is getting quicker and the gap to the win is shrinking. The wins will come from the development we are doing now.'
    } },
  { id: 'podium-team', ctx: 'podium', tag: 'Podium Pen', when: (f) => !!f.position && f.position > 1 && f.position <= 3,
    q: (f) => 'Who is the first person you want to thank for ' + P(f.position) + ' at ' + f.track + ', and why?',
    a: {
      humble: () => 'The mechanic who rebuilt the car on Thursday night when it would have been easy to go home. Nobody sees that work on television. That trophy is partly his.',
      'sponsor-plug': (f) => 'Honestly, ' + sp(f) + '. Without them the car does not make the grid, never mind the podium. Their faith has been huge for us this season.',
      diplomatic: () => 'Everyone in the garage, and I mean that. You cannot pick one person out in a team this size. We win and lose together.'
    } },

  // ───────────── points (P4–P10)
  { id: 'points-solid', ctx: 'points', tag: 'Post-Race Parc Fermé', when: (f) => fin(f) && f.position! >= 4 && f.position! <= 10,
    q: (f) => P(f.position) + ' and solid points at ' + f.track + '. Is that the maximum the car had today, or did you leave something out there?',
    a: {
      technical: () => 'That was the maximum on the day. We were half a second off the podium pace in the long corners, and you cannot drive around that. Points are points and we know where the gap is.',
      'own-it': () => 'I left something out there in the first stint. I was too cautious in traffic and lost touch with the group ahead. That cost me a couple of places at least.',
      'blame-car': () => 'The car was a handful from the start and I was fighting it every lap. I drove the wheels off it to get those points. We need more from the package.',
      humble: () => 'I am happy with it. Every point counts at the end of the year, and a clean, tidy result is worth more than people think. Not every day is a podium day.'
    } },
  { id: 'points-traffic', ctx: 'points', tag: 'Post-Race Parc Fermé', when: (f) => fin(f) && f.position! >= 4 && f.position! <= 10,
    q: (f) => 'You spent a long spell in a train of cars before finishing ' + P(f.position) + '. How frustrating is it to have pace and nowhere to use it?',
    a: {
      technical: () => 'Very. In dirty air the front tyres overheat and you lose the very thing you need to make a move. I backed off for two laps to cool them, then came back at it. That is just how this car races.',
      'mind-games': (f) => 'Not frustrating at all. I learned exactly where everyone ahead was weak, ' + rf(f) + ' included. That knowledge is worth more than one place today.',
      diplomatic: () => 'It is part of racing in a field this close. Everyone is fighting for the same tenths and nobody gives anything away. I am pleased we came away with points and a clean car.'
    } },
  { id: 'points-step', ctx: 'points', tag: 'Post-Race Parc Fermé', when: (f) => fin(f) && f.position! >= 4 && f.position! <= 10,
    q: (f) => P(f.position) + ', and the podium places were right there in front of you. What is the one thing that would turn a points finish like this into a trophy next time?',
    a: {
      technical: () => 'Qualifying. Starting two rows further up changes everything in a race this short. We need a better one-lap set-up without hurting the long runs.',
      'own-it': () => 'Me, honestly. My braking into the slower corners is not consistent enough yet. I lose a tenth there one lap and gain it the next, and that adds up.',
      bold: () => 'Nothing dramatic. We are closer than the result looks. Give it two rounds and I will be answering podium questions in here instead.'
    } },
  { id: 'points-budget', ctx: 'points', tag: 'Workshop Briefing', when: (f) => fin(f) && f.position! >= 4 && f.position! <= 10,
    q: (f) => P(f.position) + ' keeps the prize money flowing. How much does the budget pressure shape the way you race in the middle of a pack like that?',
    a: {
      diplomatic: () => 'It is always in the back of your mind. A repair bill can undo two rounds of prize money, so you pick your moments. I am not racing scared, but I am racing smart.',
      'sponsor-plug': (f) => 'That is where partners like ' + sp(f) + ' make all the difference. They give us room to race properly instead of tiptoeing. Today was a good return for them.',
      bold: () => 'I do not think about money when the visor is down. If I did I would never make a move. The way to earn more is to finish higher, simple as that.'
    } },

  // ───────────── midfield (outside the points, upper half)
  { id: 'mid-reset', ctx: 'midfield', tag: 'Post-Race Parc Fermé', when: (f) => fin(f) && f.position! > 10 && f.position! <= Math.ceil(field(f) * 0.7),
    q: (f) => P(f.position) + ' and no points at ' + f.track + '. What went missing this weekend?',
    a: {
      technical: () => 'We never found the balance. The car would turn in but then push wide on exit, and every change we made in practice moved the problem somewhere else. We will go back to the baseline and start again.',
      'own-it': () => 'Mostly me. I tried too hard in qualifying, put myself out of position and spent the race recovering. I need to be calmer on Saturday.',
      'blame-car': () => 'The car was not good enough today and there is no point pretending otherwise. I could not attack the kerbs or carry speed into the long corners. We need answers before the next round.',
      diplomatic: () => 'A bit of everything. These weekends happen to every driver and every team. The important thing is we understand why before we go again.'
    } },
  { id: 'mid-positives', ctx: 'midfield', tag: 'Paddock Mic', when: (f) => fin(f) && f.position! > 10 && f.position! <= Math.ceil(field(f) * 0.7),
    q: (f) => P(f.position) + ' is a quiet result on paper. Is there anything positive you can take from a race like that, or is it one to forget?',
    a: {
      humble: () => 'There is always something. I kept the car clean, my lap times were consistent, and we learned a lot about the tyres. Those are not headlines, but they matter.',
      technical: () => 'The final stint pace was genuinely good, close to the top ten. That tells us the race set-up is right and the problem is earlier in the weekend. That is useful to know.',
      deflect: () => 'I would rather not dwell on it. We will look at the data in private and move on. There is nothing to be gained from picking it apart in public.'
    } },
  { id: 'mid-pressure', ctx: 'midfield', tag: 'Paddock Mic', when: (f) => fin(f) && f.position! > 10,
    q: (f) => P(f.position) + ' again. A couple of results like this and people start asking whether you belong at this level. Do you feel that pressure?',
    a: {
      bold: () => 'Not for a second. I know what I can do and I have shown it already this season. One bad weekend does not change that.',
      humble: () => 'Of course. Every driver feels it, and anyone who says they do not is lying. The answer is to keep working and let the stopwatch speak.',
      'own-it': () => 'Yes, and it is fair to ask. I have not been good enough these last few rounds. I have to turn it around, and I know it.'
    } },
  { id: 'mid-setup', ctx: 'midfield', tag: 'Workshop Briefing', when: (f) => fin(f) && f.position! > 10,
    q: (f) => 'After ' + P(f.position) + ' at ' + f.track + ', did you and your engineer agree on the set-up this weekend, or were there differences of opinion in the garage?',
    a: {
      diplomatic: () => 'We talked a lot, which is healthy. Not every idea comes from one side and the best answers come out of an argument. In the end we agreed on the direction together.',
      'blame-crew': () => 'Put it this way, I did not get the car I asked for. I said on Friday it would be too stiff over the bumps and that is exactly what happened. Hopefully they listen next time.',
      technical: () => 'We went softer at the rear for the long corners, and in hindsight that cost us too much on the brakes. It was a logical call that did not work. We will swing it back.'
    } },

  // ───────────── backmarker (lower part of the field)
  { id: 'back-hard', ctx: 'backmarker', tag: 'Paddock Mic', when: (f) => fin(f) && f.position! > Math.ceil(field(f) * 0.7),
    q: (f) => P(f.position) + ' of ' + field(f) + '. That is near the back by anyone\'s measure. Be honest: how hard is a day like this?',
    a: {
      humble: () => 'Hard. You drive just as hard at the back as you do at the front, you just do not get the cameras. I will go home, sleep on it and come back stronger.',
      'own-it': () => 'It is hard because it is mostly on me. I made mistakes early and never recovered. I would rather say that now than make excuses.',
      'blame-car': () => 'Days like this are hard when you know the car is the problem. I was flat out and still going backwards on the straights. We need serious upgrades.'
    } },
  { id: 'back-rebuild', ctx: 'backmarker', tag: 'Workshop Briefing', when: (f) => fin(f) && f.position! > Math.ceil(field(f) * 0.7),
    q: (f) => P(f.position) + ' at ' + f.track + '. Is this about the car, the driver or the preparation? If you had to rebuild one area before the next round, which would it be?',
    a: {
      technical: () => 'The car. We are down on traction and the gearing is wrong for this kind of circuit. I would put the budget there before anything else.',
      'own-it': () => 'The driver, honestly. I need more laps in the simulator and a tidier approach to the braking zones. The car is better than the result.',
      diplomatic: () => 'Preparation, because it covers everything. If we arrive with a better plan, the car and I both look better. That is a team job.'
    } },
  { id: 'back-fight', ctx: 'backmarker', tag: 'Paddock Mic', when: (f) => fin(f) && f.position! > Math.ceil(field(f) * 0.7),
    q: (f) => 'You were still racing hard for ' + P(f.position) + ' in the closing laps. What keeps you pushing when the result is already gone?',
    a: {
      humble: () => 'Respect for the people who built the car. They did not stop working when it got hard, so neither do I. And every lap is a chance to learn something.',
      bold: () => 'Because I hate losing more than I love winning. Even a battle for the last place is a battle. I want to win every single one of them.',
      technical: () => 'Those laps are free testing. I tried different lines and braking points that I would never risk while fighting for points. The data from that is gold.'
    } },
  { id: 'back-sponsor', ctx: 'backmarker', tag: 'Sponsor Press Call', when: (f) => fin(f) && f.position! > Math.ceil(field(f) * 0.7) && !!f.sponsor,
    q: (f) => 'Results like this are hard to sell to backers. Have you spoken to ' + sp(f) + ' since the flag, and are they still with you?',
    a: {
      'sponsor-plug': (f) => 'I spoke to ' + sp(f) + ' straight after the race. They know racing has bad days and they have been brilliant about it. We will repay their faith.',
      diplomatic: () => 'Those conversations stay private. What I will say is every partner knew this would be a building year. We are honest with them, good weekend or bad.',
      'own-it': () => 'Yes, and I told them it was not good enough. Partners deserve honesty. I owe them a much better result next time.'
    } },

  // ───────────── incidents / DNFs
  { id: 'dnf-heartbreak', ctx: 'incident', tag: 'Paddock Mic', when: (f) => !!f.dnf,
    q: (f) => 'A retirement at ' + f.track + '. When did you know the race was over, and what went through your head?',
    a: {
      'own-it': () => 'The moment it happened I knew it was my mistake. I asked too much of the tyres on a cold lap and the car bit back. It hurts, but I put my hand up.',
      deflect: () => 'It is too early to say exactly what happened. I want to sit down with the engineers and the replays first. I will not guess in front of a microphone.',
      technical: () => 'I felt it go on the entry and there was nothing to catch it with. We will check the data for anything that changed on the car. Then we reset.',
      'blame-car': () => 'The car let go without any warning. One lap it was fine, the next it was a passenger. We need to find out why before it happens again.'
    } },
  { id: 'dnf-hardcore', ctx: 'incident', tag: 'Paddock Mic', when: (f) => !!f.dnf && f.dnfReason !== 'ac-closed',
    q: (f) => 'A DNF at ' + f.track + ' means points lost and a repair bill on top. How do you stop one bad Sunday turning into a bad run of form?',
    a: {
      humble: () => 'You do not dwell. I will watch the replay once, learn the lesson and then put it away. The next race does not care about this one.',
      'own-it': () => 'By being honest about what I did wrong. If I pretend it was bad luck, I will do the same thing again. I made a poor call and I will make a better one next time.',
      bold: () => 'Easy: go and win the next one. Nothing fixes a bad weekend like a good one. Watch this space. The car will be fixed and I will be hungrier for it.'
    } },
  { id: 'dnf-closed', ctx: 'incident', tag: 'Paddock Mic', when: (f) => !!f.dnf && f.dnfReason === 'ac-closed',
    q: (f) => 'Your race at ' + f.track + ' ended early without a crash on the replays. What exactly went wrong out there?',
    a: {
      technical: () => 'It was a problem off track rather than a driving error, and we are going through the logs now. The car itself was fine when it stopped. These things happen and we will fix it.',
      deflect: () => 'We are still looking into it, so I would rather not speculate. It is frustrating, but it is not a story about the driving. We go again next round.',
      humble: () => 'Just one of those days where things beyond your control decide the result. The crew did everything right. We will come back with nothing to prove except pace.'
    } },
  { id: 'crash-contact', ctx: 'incident', tag: 'Stewards\' Room Door', when: (f) => f.damagePct >= 20 && f.fault === 'other',
    q: (f) => 'The car came back with ' + Math.round(f.damagePct) + '% damage, and from the outside it looked like someone else made the mistake. Are you angry?',
    a: {
      deflect: () => 'The stewards will look at it and I trust them to get it right. Getting angry in front of a camera does not fix the car. I will save my energy for the next race.',
      diplomatic: () => 'Disappointed more than angry. Racing is close and mistakes happen in a field this tight. I will speak to the driver privately.',
      'trash-talk': () => 'Of course I am. Some people in this field drive like they have never seen a mirror. Someone needs to teach them some respect.',
      'contradict-stewards': () => 'Whatever the stewards decide, I know what I saw. If they do not penalise that, they are telling everyone it is fine to drive into people. I will not accept it.'
    } },

  // ───────────── damage
  { id: 'damage-carry', ctx: 'damage', tag: 'Workshop Briefing', when: (f) => f.damagePct >= 8 && !f.dnf,
    q: (f) => 'You finished with ' + Math.round(f.damagePct) + '% damage on the car. How much did it cost you on track, and will it be fixed before the next round?',
    a: {
      technical: () => 'It cost a few tenths in the fast corners because the aero was not right after the contact. The mechanics already have a list. It will be fixed before we load up.',
      'own-it': () => 'It cost me a lot, and most of it was self-inflicted. I touched a kerb too hard and paid for it lap after lap. The bill will remind me.',
      'sponsor-plug': (f) => 'It hurt, but this is where ' + sp(f) + ' have our backs. The car will be turned around properly. We will not cut corners on the repair.'
    } },
  { id: 'damage-limp', ctx: 'damage', tag: 'Post-Race Parc Fermé', when: (f) => f.damagePct >= 15 && fin(f),
    q: (f) => 'You nursed a damaged car home to ' + P(f.position) + '. Was there ever a moment you thought about bringing it in?',
    a: {
      technical: () => 'I kept an eye on the temperatures and the steering pull the whole way. As long as the numbers were stable it was safe to carry on. Bringing it home was worth the points.',
      bold: () => 'Never. You do not retire a car that can still move. Every point I saved today might decide the championship. I would rather limp home than watch from the pit wall.',
      humble: () => 'Once or twice, yes. The car was getting harder to drive every lap. But the team told me it was safe, and I trust them completely.'
    } },

  // ───────────── comebacks
  { id: 'comeback-charge', ctx: 'comeback', tag: 'Post-Race Parc Fermé', when: (f) => fin(f) && (f.gained ?? 0) >= 4,
    q: (f) => 'From ' + P(f.grid) + ' to ' + P(f.position) + ' at ' + f.track + ': ' + placesWord(gn(f)) + ' gained. Was that a plan, or did the race simply open up for you?',
    a: {
      technical: () => 'A bit of both. We knew the race pace was strong, so we planned to be patient for the first few laps and attack when the tyres came in. The overtakes came where we expected them.',
      bold: () => 'That was a plan. I told the crew this morning I would come through the field, and I did. Put me at the back and I will still come looking for you.',
      humble: () => 'The race opened up and I was ready to take it. Some of the drivers ahead had problems and I tried to stay out of everyone\'s way. It is a good day, not a heroic one.',
      'mind-games': (f) => 'I hope ' + rf(f) + ' saw it. If I can do that from ' + P(f.grid) + ', imagine what happens when I start at the front. That is a thought I want living in their head all week.'
    } },
  { id: 'comeback-start', ctx: 'comeback', tag: 'Paddock Mic', when: (f) => fin(f) && (f.gained ?? 0) >= 4,
    q: () => 'You made up a lot of ground early. Talk us through the opening lap. Was it brave or reckless?',
    a: {
      technical: () => 'Neither. I picked the outside line into turn one because the inside always jams up there. I was ready to lift if the gap closed. It was calculated.',
      bold: () => 'Brave. Lap one is where races are won from that far back, and you cannot win if you will not commit. I would do it again tomorrow.',
      'own-it': () => 'Closer to reckless than I would like, if I am honest. I got away with one move that could have ended badly. I will be smarter about it next time.'
    } },
  { id: 'comeback-quali', ctx: 'comeback', tag: 'Qualifying Mixed Zone', when: (f) => fin(f) && (f.gained ?? 0) >= 4 && !!f.grid,
    q: (f) => 'Starting ' + P(f.grid) + ' made today far harder than it needed to be. What went wrong on Saturday?',
    a: {
      'own-it': () => 'I made a mess of my best lap. I had the time in the first two sectors and threw it away at the last corner. Today was the price.',
      technical: () => 'We were too conservative on tyre pressures for one lap. The car only came alive after three laps, which is perfect for a race and terrible for qualifying. We will split the difference next time.',
      deflect: () => 'Saturday is gone. I would rather talk about the race, because that is where the points are scored. And the race was a good one.'
    } },
  { id: 'comeback-statement', ctx: 'comeback', tag: 'Championship Desk', when: (f) => fin(f) && (f.gained ?? 0) >= 6,
    q: (f) => 'Gaining ' + placesWord(gn(f)) + ' is the kind of drive that gets noticed by team bosses. Was today partly an audition?',
    a: {
      diplomatic: () => 'Every race is an audition in a way, but I am focused on the people I race with now. If others noticed, that is nice. My job is here.',
      bold: () => 'Every race is an audition and I want the biggest seat in the paddock. If anyone was watching, they know where to find me.',
      humble: () => 'I just tried to do my job. If anyone noticed, it is because the crew gave me a car that could do it. They deserve the attention more than me.'
    } },

  // ───────────── dropped places
  { id: 'dropped-slide', ctx: 'dropped', tag: 'Post-Race Parc Fermé', when: (f) => fin(f) && (f.gained ?? 0) <= -3,
    q: (f) => 'You started ' + P(f.grid) + ' and finished ' + P(f.position) + ', ' + placesWord(gn(f)) + ' lower. Where did it slip away?',
    a: {
      technical: () => 'The tyres dropped off a cliff in the second half. We were quick for ten laps and then I had nothing left in the rear. It is a set-up problem we can fix.',
      'own-it': () => 'At the start, mostly. I was too passive on the run to turn one and got swallowed up. After that I was fighting in traffic all race.',
      'blame-car': () => 'The car fell away from me. I was doing the same lap times and everyone else got faster. That is not a driving problem.',
      deflect: () => 'We will look into it properly. Sometimes a race just goes the wrong way. I would rather understand it before I talk about it.'
    } },
  { id: 'dropped-defence', ctx: 'dropped', tag: 'Paddock Mic', when: (f) => fin(f) && (f.gained ?? 0) <= -3,
    q: () => 'You were passed several times today. Did you defend too much, or not enough?',
    a: {
      'own-it': () => 'Not enough, early on. I was worried about contact and gave too much room. In this field you have to make people work for every place.',
      technical: () => 'When the tyres are gone there is no point defending hard. You lose more time in the fight than you save. I let them go and protected the finish.',
      diplomatic: () => 'About right, I think. I raced everyone cleanly and nobody had to go to the stewards. That counts for something in a long season.'
    } },
  { id: 'dropped-reset', ctx: 'dropped', tag: 'Workshop Briefing', when: (f) => fin(f) && (f.gained ?? 0) <= -3,
    q: () => 'Going backwards in a race is a confidence killer. How do you reset before the next round?',
    a: {
      humble: () => 'I go back to the basics. Simulator time, the debrief, and remembering I have done this well before. Confidence comes from preparation.',
      bold: () => 'My confidence does not come from one result. I know what I can do. I will be at the sharp end again soon. People can write me off if they like, it only helps.',
      technical: () => 'By understanding exactly why it happened. Once I know the data, it stops being a mystery and starts being a job list. That is when the confidence comes back.'
    } },

  // ───────────── night / dusk running
  { id: 'night-vision', ctx: 'weather', tag: 'Night Race Media Pen', when: (f) => !!f.timeOfDay && f.timeOfDay !== 'day' && !!f.position,
    q: (f) => 'A ' + night(f) + ' race at ' + f.track + ' under the lights. How different does the circuit feel in the dark, and did it suit you?',
    a: {
      technical: () => 'Your braking markers disappear, so you rely on the shape of the kerbs and the light boards. The track also cools, which changes the grip from the first lap. I enjoyed the challenge.',
      bold: () => 'It suits me perfectly. The darker it gets, the more it becomes about feel. I could drive here with my eyes half shut.',
      humble: () => 'It took a few laps to trust it. The track looks completely different and your sense of speed changes. I was learning all the way through.'
    } },
  { id: 'night-spectacle', ctx: 'weather', tag: 'Night Race Media Pen', when: (f) => !!f.timeOfDay && f.timeOfDay !== 'day',
    q: () => 'Fans love the night races for the spectacle. As a driver, is it as special as it looks, or is it just harder work?',
    a: {
      humble: () => 'It is special. Coming down the straight with the lights reflecting off the bodywork is something I will never get tired of. It is harder work too, but worth it.',
      technical: () => 'Mostly harder work. Visibility in the braking zones is worse and the temperatures drop through the race. You have to adjust your tyre management as you go.',
      'sponsor-plug': (f) => 'It is brilliant for partners like ' + sp(f) + ', because the car looks fantastic under the lights. I love it for that alone. The racing is a bonus.'
    } },
  { id: 'wet-feel', ctx: 'weather', tag: 'Wet Weather Media Pen', when: (f) => !!f.wet && !!f.position,
    q: (f) => 'A wet race at ' + f.track + ' and you finished ' + P(f.position) + '. How much of today was about bravery and how much about patience?',
    a: {
      technical: () => 'Mostly patience. You look for grip off the normal line and you are gentle with every input. The brave bit is trusting the car when you cannot see the apex.',
      bold: () => 'Bravery. Wet races separate the drivers from the passengers. I love it when it rains. The wetter it gets, the more I feel at home in the car.',
      humble: () => 'Patience, every time. Half the field went off at one corner or another. I just tried to keep it on the black stuff.'
    } },
  { id: 'wet-risk', ctx: 'weather', tag: 'Wet Weather Media Pen', when: (f) => !!f.wet,
    q: () => 'In the wet a single puddle can end your race. Did you have any heart-in-mouth moments out there?',
    a: {
      'own-it': () => 'One big one, and it was my fault. I braked on the painted kerb and the car snapped sideways. I got away with it and slowed down a touch after that.',
      technical: () => 'A couple of aquaplanes on the straight, which you just ride out without touching the wheel. The key is to stay off the brakes until the tyres bite. It is all about smooth hands.',
      bold: () => 'Not one. I knew exactly where the water was after two laps. It was one of my best drives. Rain just makes the gaps bigger for the drivers who can handle it.'
    } },

  // ───────────── milestones
  { id: 'milestone-first-win', ctx: 'milestone', tag: 'Winner\'s Press Conference', when: (f) => !!f.firstWin,
    q: (f) => 'Your first career win, at ' + f.track + '. Take us back to the moment you crossed the line. What did it feel like?',
    a: {
      humble: () => 'I honestly could not breathe for a second. All the late nights and early mornings flashed past in one go. I just wanted to hug every single person in the garage.',
      bold: () => 'Like the start of something. I have dreamed of this since I was a kid and now it is real. It will not be the last.',
      'sponsor-plug': (f) => 'Pure relief, then joy. ' + sp(f) + ' took a chance on me and this is the first time I could really pay them back. That made it special.'
    } },
  { id: 'milestone-first-podium', ctx: 'milestone', tag: 'Podium Pen', when: (f) => !!f.firstPodium && !f.firstWin,
    q: () => 'Your first career podium. Did you allow yourself a moment to take it in up there?',
    a: {
      humble: () => 'I did, and I nearly dropped the trophy. You see it on television for years and then suddenly you are the one standing there. I will remember it for ever.',
      bold: () => 'A short one. It was great, but it was not the top step. That is the next job. I will enjoy this one tonight and want more tomorrow morning.',
      technical: () => 'For about ten seconds. Then I started thinking about the middle sector and where the rest of the time was. That is just how my brain works.'
    } },
  { id: 'milestone-races', ctx: 'milestone', tag: 'Paddock Mic', when: (f) => !!f.races && [5, 10, 25, 50, 75, 100].includes(f.races),
    q: (f) => 'That was race number ' + f.races + ' of your career. How different a driver are you now compared to the one who turned up for race one?',
    a: {
      humble: () => 'Very different. I used to drive every lap like it was qualifying. Now I understand that a race is a long conversation with the car and the tyres.',
      technical: () => 'My braking has changed completely. I trail-brake much deeper now and I understand weight transfer properly. The data from those early races is embarrassing.',
      bold: () => 'I am the same driver, just with fewer excuses. The speed was always there. Now the results are catching up. Give it another few rounds and nobody will remember the early ones.'
    } },
  { id: 'milestone-debut', ctx: 'milestone', tag: 'Paddock Mic', when: (f) => f.races === 1,
    q: (f) => 'Your first career race, finished at ' + f.track + '. What did you learn today that no simulator lap could teach you?',
    a: {
      humble: () => 'How busy it is. In practice you have the track to yourself, but in a race there are cars everywhere and every decision matters. I learned more today than in a month of testing.',
      technical: () => 'How much the tyres change over a race distance. The car on lap two and the car on the last lap are completely different. Managing that is a skill in itself.',
      bold: () => 'That I belong here. I was nervous on the grid, but once the lights went out it felt natural. Now I want more. Next time I want to be fighting much further up.'
    } },

  // ───────────── streaks
  { id: 'streak-wins', ctx: 'streak', tag: 'Winner\'s Press Conference', when: (f) => (f.winStreak ?? 0) >= 2,
    q: (f) => 'That is ' + f.winStreak + ' wins in a row. Does a streak like this put extra pressure on you, or does it feel unstoppable?',
    a: {
      humble: () => 'It feels fragile, honestly. Every streak ends, and usually when you least expect it. I just try to do each weekend properly and not think about the number.',
      bold: () => 'It feels unstoppable because right now it is. The car is fast, I am confident, and everyone else is fighting for second. Long may it continue.',
      'mind-games': (f) => 'No pressure on me. The pressure is on ' + rf(f) + ' and the others to find a way to stop it. I am just enjoying myself.'
    } },
  { id: 'streak-target', ctx: 'streak', tag: 'Paddock Mic', when: (f) => (f.winStreak ?? 0) >= 2,
    q: () => 'Everyone in the paddock is now studying your data. Are you worried they will catch up?',
    a: {
      technical: () => 'They will learn some things from the overlays, but data does not tell you everything. The set-up work and the feel are hard to copy. We are also still developing.',
      bold: () => 'Let them study. By the time they work out what we did, we will be doing something else. Standing still is not in our plan.',
      diplomatic: () => 'Of course they will close the gap at some point. That is how good racing works. We will keep working hard and see what happens.'
    } },
  { id: 'streak-podiums', ctx: 'streak', tag: 'Championship Desk', when: (f) => (f.podiumStreak ?? 0) >= 3 && f.position !== 1,
    q: (f) => f.podiumStreak + ' podiums in a row. What is the secret to that kind of consistency?',
    a: {
      technical: () => 'A car that works on every kind of circuit and a process we trust. We do the same preparation every weekend, no matter the track. Consistency comes from routine.',
      humble: () => 'A brilliant crew and a bit of luck staying out of trouble. You need both to string a run like this together. I am grateful for it.',
      bold: () => 'Being better than most of the field, most of the time. Now we need to turn those into wins. Second and third are nice, but they are not why I race.'
    } },

  // ───────────── championship
  { id: 'champ-lead', ctx: 'championship', tag: 'Championship Desk', when: (f) => f.champPos === 1,
    q: (f) => 'You lead the ' + f.series + ' standings. With a target on your back, will you change your approach in the rounds to come?',
    a: {
      diplomatic: () => 'Not really. The approach that got us here is the one that will finish the job. If we start racing scared, we will lose it.',
      bold: () => 'No chance. I did not get to the front by protecting points and I will not start now. Attack is the best defence.',
      technical: () => 'Slightly. I will pick my moments a bit more carefully in the first lap chaos. But over a race distance we keep pushing.'
    } },
  { id: 'champ-chase', ctx: 'championship', tag: 'Championship Desk', when: (f) => !!f.champPos && f.champPos > 1 && f.champPos <= 4 && !!f.champGap,
    q: (f) => P(f.champPos) + ' in the championship and ' + f.champGap + ' points off the lead. Realistically, can you still win this title?',
    a: {
      bold: (f) => f.champGap + ' points is nothing. One bad weekend for the leader and it is a whole new fight. I fully expect to be champion.',
      diplomatic: () => 'It is still possible, but it is out of our hands to a degree. We have to win and hope others drop points. That is all we can do.',
      technical: (f) => 'Mathematically, yes. If we average a podium and the leader averages fifth, ' + f.champGap + ' points disappear in a few rounds. We know what we need.'
    } },
  { id: 'champ-midtable', ctx: 'championship', tag: 'Championship Desk', when: (f) => !!f.champPos && f.champPos > 4,
    q: (f) => P(f.champPos) + ' in the standings. What would make the rest of this season a success for you?',
    a: {
      humble: () => 'Steady progress. Every round I want to be a bit better than the last. If we finish the year stronger than we started, that is a success.',
      bold: () => 'Winning races. The championship might be gone, but individual wins are not. I want trophies. A win or two would change how this whole season is remembered.',
      diplomatic: () => 'Helping the team understand the car for next season. We are building something, and the foundations matter. The results will follow.'
    } },
  { id: 'champ-finale', ctx: 'championship', tag: 'Championship Desk', when: (f) => !!f.roundsLeft && f.roundsLeft <= 2 && !!f.champPos,
    q: (f) => 'Only ' + f.roundsLeft + ' round' + (f.roundsLeft === 1 ? '' : 's') + ' left this season. How are the nerves?',
    a: {
      humble: () => 'They are there, of course. But nerves mean you care. I will try to enjoy it. Whatever happens, I am proud of what this team has built.',
      bold: () => 'What nerves? This is exactly where I want to be. Bring on the finale. I have been waiting all year for these races and I am ready.',
      technical: () => 'I try to treat it like any other weekend. Same preparation, same routine, same goals. The occasion only matters if you let it.'
    } },

  // ───────────── rivals
  { id: 'rival-respect', ctx: 'rival', tag: 'Paddock Mic', when: (f) => !!f.rival,
    q: (f) => 'You and ' + rv(f) + ' have been close all season. Is there respect between you, or is it getting personal?',
    a: {
      diplomatic: (f) => 'There is respect. ' + rf(f) + ' is fast and fair, and I enjoy racing them. It only gets personal if someone crosses a line.',
      'mind-games': (f) => 'Respect, mostly. Although I do notice ' + rf(f) + ' gets a little nervous when I am in the mirrors. That is always nice to see.',
      'trash-talk': (f) => 'Respect is earned and ' + rf(f) + ' has not earned it yet. They talk a lot, but they keep ending up behind me when it counts.'
    } },
  { id: 'rival-ahead', ctx: 'rival', tag: 'Paddock Mic', when: (f) => !!f.rival && f.rival.ahead,
    q: (f) => rv(f) + ' finished ahead of you today in ' + P(f.rival?.position) + '. What do they have that you do not, right now?',
    a: {
      technical: (f) => rf(f) + ' was quicker in the slow corners, where traction makes the difference. We have the data and we can see it. It is fixable.',
      'own-it': (f) => 'Today, a better weekend. ' + rf(f) + ' got everything right and I did not. That is on me. I will go away, do my homework and come back stronger.',
      'mind-games': (f) => 'One good result. Let us see how ' + rf(f) + ' handles it when I am right behind them again next round. Being chased for a whole race is very different from leading one.'
    } },
  { id: 'rival-behind', ctx: 'rival', tag: 'Paddock Mic', when: (f) => !!f.rival && !f.rival.ahead && fin(f),
    q: (f) => 'You beat ' + rv(f) + ' today, who finished ' + P(f.rival?.position) + '. How much does beating them matter to you?',
    a: {
      humble: (f) => 'It matters because ' + rf(f) + ' is so good. You measure yourself against the best. Today I came out on top, next time it might be them.',
      'trash-talk': (f) => 'A lot. ' + rf(f) + ' has had plenty to say about me lately. The timing screen did my talking. Maybe a bit less talking and a bit more driving next time.',
      'mind-games': (f) => 'It is nice, but I am not really thinking about ' + rf(f) + '. I am thinking about the people ahead. Maybe that is the difference.'
    } },
  { id: 'rival-incident', ctx: 'rival', tag: 'Stewards\' Room Door', when: (f) => !!f.rival && f.damagePct >= 10,
    q: (f) => 'There was contact in the race and ' + rv(f) + ' was nearby. Have you spoken to them since?',
    a: {
      diplomatic: (f) => 'Not yet, but I will. ' + rf(f) + ' and I have always been able to talk things through. Racing incidents happen. We will sort it out like adults, away from the cameras.',
      deflect: () => 'I will leave that to the stewards. I have not seen the replay properly. I am not going to say something I regret.',
      'trash-talk': (f) => 'I do not need to speak to ' + rf(f) + '. Everyone saw what happened. They know what they did. I will not be the one apologising for it.'
    } },

  // ───────────── sponsors
  { id: 'sponsor-objective', ctx: 'sponsor', tag: 'Sponsor Press Call', when: (f) => !!f.sponsor?.objective,
    q: (f) => sp(f) + ' have an objective on the table: ' + f.sponsor!.objective + '. How close are you to delivering it?',
    a: {
      'sponsor-plug': (f) => 'Close. ' + sp(f) + ' have been brilliant, and that objective is on the whiteboard in the garage. We want to deliver it sooner rather than later.',
      diplomatic: () => 'We are working towards it. These objectives are a good push for the whole team. I will not promise a date, but we are on it.',
      bold: () => 'It will be done well before the end of the season. That target was set for a driver who had not met me yet. I am not interested in just meeting the targets, I want to smash them.'
    } },
  { id: 'sponsor-value', ctx: 'sponsor', tag: 'Sponsor Press Call', when: (f) => !!f.sponsor,
    q: (f) => 'What does ' + sp(f) + ' actually get out of backing you, beyond a logo on the car?',
    a: {
      'sponsor-plug': (f) => 'A driver who represents ' + sp(f) + ' properly, on and off track. I do the events, the content, and I talk about them because I believe in them. That is a real partnership.',
      humble: () => 'Hopefully someone who works hard and does not embarrass them. I am grateful to have partners at all. I try to repay that every weekend.',
      technical: () => 'Exposure at the front of the field, which we deliver more often than not. The numbers on screen time are good. And a driver who always shows up.'
    } },
  { id: 'sponsor-new', ctx: 'sponsor', tag: 'Sponsor Press Call', when: (f) => !f.sponsor,
    q: () => 'You are racing without a major personal sponsor at the moment. Is that a worry for the budget?',
    a: {
      diplomatic: () => 'It is something we are working on. There are conversations happening. Results like today help those conversations.',
      bold: () => 'The sponsors will come when the results do. I would rather sign the right partner than any partner. Win races and the phone starts ringing, that is how it works.',
      humble: () => 'It is tight, yes, and every credit counts. That keeps me grounded. I will keep earning my place. Every credit I earn on track goes straight back into the car.'
    } },

  // ───────────── team / contract
  { id: 'contract-future', ctx: 'contract', tag: 'Transfer Window', when: () => true,
    q: () => 'There are whispers about seats changing hands next season. Is your future settled?',
    a: {
      diplomatic: () => 'I am happy where I am and focused on this season. Contracts take care of themselves when you perform. There is nothing to announce.',
      bold: () => 'My future is at the front, wherever that is. If teams are interested, they know the results. I am not short of options.',
      deflect: () => 'I am not going to talk about contracts in the middle of a season. It is not fair on the team. Ask me in the winter.'
    } },
  { id: 'team-boss', ctx: 'team', tag: 'Team Principal Desk', when: (f) => !!f.team,
    q: (f) => 'What has ' + tm(f) + ' told you after today, and do you feel fully backed?',
    a: {
      diplomatic: (f) => tm(f) + ' have been fantastic. The feedback is honest and fair. I feel completely backed. When the people above you believe in you, you drive better.',
      humble: () => 'They told me to keep doing what I am doing and that the speed is there. That means a lot. I want to repay their faith.',
      'blame-crew': () => 'They said the right things, but I need to see more from the factory. Words are cheap. I want upgrades. A works team should be bringing parts, not pep talks.'
    } },
  { id: 'team-independent', ctx: 'team', tag: 'Paddock Mic', when: (f) => !f.team,
    q: () => 'You are still racing as an independent. Would you take a works drive if one was offered tomorrow?',
    a: {
      bold: () => 'I would listen, of course. But I want a team that wants me for the long term, not as a stand-in. The right offer will come.',
      diplomatic: () => 'Being an independent has taught me a lot about running a programme. I would only move for the right project. For now I am happy.',
      humble: () => 'I would be honoured. It is every driver\'s dream to have a works team behind them. I will keep working to earn it.'
    } },
  { id: 'team-morale', ctx: 'team', tag: 'Garage Door', when: () => true,
    q: () => 'What is the mood like in the garage after a weekend like this one?',
    a: {
      humble: () => 'Upbeat, honestly. Everyone knows how hard they worked and they can see the progress. Morale is high. That energy makes the long nights a lot easier for everyone.',
      technical: () => 'Busy. Most of them are already looking at the data and planning the next set-up. That is a good sign. When people want to work on a Sunday night, you know the mood is right.',
      diplomatic: () => 'Calm and focused. We do not get carried away with good results or bad ones. That is what a good team feels like.'
    } },

  // ───────────── Clubman Cup
  { id: 'cup-balance', ctx: 'cup', tag: 'Clubman Cup Desk', when: (f) => !!f.cupActive,
    q: () => 'You are juggling the Clubman Cup with your main championship. Does racing one-make machinery make you better in your own car?',
    a: {
      technical: () => 'Massively. In a one-make car there is nowhere to hide, so you find out exactly what you are doing wrong. That carries straight over.',
      humble: () => 'It keeps me honest. Some of those Cup drivers are incredibly quick. I learn something every round. Racing against them is like a masterclass every other weekend.',
      bold: () => 'It makes me sharper, and it is another trophy to chase. I want both titles. Two championships means twice as many chances to lift a trophy.'
    } },
  { id: 'cup-fatigue', ctx: 'cup', tag: 'Clubman Cup Desk', when: (f) => !!f.cupActive,
    q: () => 'That is a lot of racing on top of a full season. Is there a risk you burn out before the end of the year?',
    a: {
      humble: () => 'I am careful about rest. I have a good routine and the team is watching me. The more racing, the better, for now.',
      diplomatic: () => 'It is a heavy calendar, but we plan for it. If it ever affects the main championship, we will reassess. So far it is helping.',
      bold: () => 'Burn out? I would race every weekend if I could. This is what I live for. The more seat time I get, the sharper I am for the main championship.'
    } },

  // ───────────── strategy (always eligible)
  { id: 'strat-tyres', ctx: 'strategy', tag: 'Engineer\'s Corner', when: () => true,
    q: (f) => 'Tyre management was the talk of the paddock at ' + f.track + '. How did you manage your tyres over the race distance?',
    a: {
      technical: () => 'I looked after the fronts in the first stint by being gentle on turn-in. That gave me grip at the end, when others were sliding. It is all about the long game.',
      'own-it': () => 'Not well enough. I pushed too hard early and paid for it in the closing laps. Lesson learned. Next time I will build the race properly instead of sprinting the first stint.',
      humble: () => 'The engineers gave me a target lap time to stick to. I just followed the plan. They did the hard work. Sticking to a plan is harder than it sounds with cars all around you.'
    } },
  { id: 'strat-fuel', ctx: 'strategy', tag: 'Engineer\'s Corner', when: () => true,
    q: () => 'How much did the fuel load change the car from the start to the finish today?',
    a: {
      technical: () => 'A lot. On full tanks the car is lazy on turn-in and heavy on the brakes. As it lightens up you can attack the kerbs. You have to adapt your lines all the way through.',
      humble: () => 'More than I expected. I am still learning how to manage that change. Every race teaches me something. I am getting better at it, but there is still time to find.',
      deflect: () => 'That is one for the engineers, really. I just drive what I am given. They will have the numbers. My job is to adapt to whatever the car does on the day.'
    } },
  { id: 'strat-setup', ctx: 'strategy', tag: 'Engineer\'s Corner', when: () => true,
    q: (f) => 'What was the key set-up change on the ' + f.car + ' this weekend?',
    a: {
      technical: () => 'We softened the rear anti-roll bar to help traction out of the slow corners. It made the car a bit lazy in the fast stuff, but the trade-off was worth it.',
      deflect: () => 'I would rather keep that between us and the engineers. There is no point handing out free information. It worked well enough.',
      humble: () => 'Honestly, the engineers made a few small changes and the car just felt right. I cannot take credit for that. They know what they are doing.'
    } },
  { id: 'strat-brakes', ctx: 'strategy', tag: 'Engineer\'s Corner', when: () => true,
    q: (f) => f.track + ' is hard on brakes. Did you have to manage the temperatures, and did it cost you any lap time?',
    a: {
      technical: () => 'We had to lift and coast into a couple of corners to keep the temperatures under control. It cost a tenth or two, but it meant consistent braking all race.',
      bold: () => 'Not at all. I was on the brakes as hard as I wanted. The car was perfect. If anything, I could have braked even later into the hairpin.',
      'own-it': () => 'I overcooked them early and the pedal went long for a few laps. I adapted, but I should have been smarter. The pedal felt terrible for a while, and that was entirely my doing.'
    } },
  { id: 'strat-data', ctx: 'strategy', tag: 'Engineer\'s Corner', when: () => true,
    q: () => 'How much time do you spend with the telemetry after a race like this, and what is the first thing you look at?',
    a: {
      technical: () => 'Hours. The first thing I look at is the brake trace into the slowest corner. That tells you more about a lap than anything else.',
      humble: () => 'More than people would think. I compare my laps to the quickest in the team. There is always something to learn.',
      bold: () => 'Not much tonight, if I am honest. I know what I did. The data will just confirm it. The stopwatch already told me most of what I need to know.'
    } },

  // ───────────── paddock (always eligible)
  { id: 'pad-goal', ctx: 'paddock', tag: 'Paddock Mic', when: () => true,
    q: () => 'What is the one goal you have set yourself for the rest of this season?',
    a: {
      bold: () => 'Winning the championship. Anything less would be a disappointment. I do not do targets for second place. Everything we do from here is aimed at that one target.',
      humble: () => 'To get better every single weekend. If I keep improving, the results will follow. That is the only goal I control.',
      technical: () => 'To get more consistent in qualifying. My race pace is there, but I need to start further up. That would change everything.'
    } },
  { id: 'pad-sim', ctx: 'paddock', tag: 'Paddock Mic', when: () => true,
    q: () => 'You put a lot of hours into the simulator. How much of today\'s performance came from that preparation?',
    a: {
      technical: () => 'A huge amount. I knew every braking point before I turned a wheel in practice. That meant I could focus on the car instead of the track.',
      humble: () => 'Most of it. The simulator lets me make mistakes without paying for them. That is invaluable. I would not be anywhere near this pace without those hours.',
      bold: () => 'Some. But you cannot simulate racing instinct. That part is all me. The simulator gives you the map, but the racing is down to you.'
    } },
  { id: 'pad-fans', ctx: 'paddock', tag: 'Fan Zone', when: () => true,
    q: () => 'The fan zone was packed again this weekend. What does the support mean to you?',
    a: {
      humble: () => 'Everything. Seeing kids in our colours is the best part of this job. I always try to make time for them. A signed cap can make someone\'s whole weekend, and that matters to me.',
      'sponsor-plug': (f) => 'It means a lot, and it means a lot to ' + sp(f) + ' too. Our fans are the reason partners want to be involved. We would not be here without them.',
      bold: () => 'It fires me up. I want to give them something to shout about every weekend. Today was for them. When they cheer down the main straight, you find another tenth.'
    } },
  { id: 'pad-hero', ctx: 'paddock', tag: 'Paddock Mic', when: () => true,
    q: () => 'Which driver did you look up to growing up, and do you see any of them in the way you race now?',
    a: {
      humble: () => 'The drivers who were quick but always fair. They raced hard and shook hands afterwards. I try to race like that.',
      bold: () => 'I looked up to the ones who won everything. I want to be that driver for someone else one day. That is the kind of legacy I am chasing now.',
      technical: () => 'I studied the smooth ones, the drivers who made fast look easy. I watched their onboards for hours. My style comes from that.'
    } },
  { id: 'pad-rules', ctx: 'paddock', tag: 'Paddock Mic', when: () => true,
    q: () => 'There has been plenty of debate about the stewarding standards this year. Are the rules being applied fairly?',
    a: {
      diplomatic: () => 'The stewards have a hard job and mostly get it right. Consistency is what matters to the drivers. I think it is improving.',
      deflect: () => 'I am not going to get into that. I race within the rules and let them do their job. It is not my place. If I start arguing with the stewards in public, nobody wins.',
      'contradict-stewards': () => 'No, they are not. Some decisions this season have been baffling. Someone needs to say it. Drivers need to know what is allowed, and right now we do not.'
    } },
  { id: 'pad-routine', ctx: 'paddock', tag: 'Paddock Mic', when: () => true,
    q: () => 'Talk us through your routine in the hour before the race. Any superstitions?',
    a: {
      humble: () => 'Quiet time with my headphones, a walk around the car and a chat with the mechanics. Nothing too strange. I like to keep it simple.',
      technical: () => 'I go through the start procedure and the first lap in my head three times. Then a quick look at the weather and the tyre pressures. Routine settles the nerves.',
      bold: () => 'No superstitions. I make my own luck. Just put me in the car and let me go. The less I think before the lights go out, the better I drive.'
    } },

  // ───────────── qualifying
  { id: 'quali-front', ctx: 'post-quali', tag: 'Qualifying Mixed Zone', when: (f) => !!f.grid && f.grid <= 3,
    q: (f) => 'You qualified ' + P(f.grid) + '. How important was starting at the front to the way your race played out?',
    a: {
      technical: () => 'Very important. Clean air means the tyres stay in the window and you control the pace. Most of the race was decided on Saturday.',
      humble: () => 'It made life a lot easier. The crew gave me a brilliant car for one lap. I just had to not make a mistake. Starting there takes a lot of the stress out of the opening lap.',
      bold: () => 'It was where I belong. I expect to be at the front every Saturday from now on. Pole position is a habit I intend to keep.'
    } },
  { id: 'quali-back', ctx: 'post-quali', tag: 'Qualifying Mixed Zone', when: (f) => !!f.grid && f.grid > 6,
    q: (f) => 'Qualifying ' + P(f.grid) + ' left you a lot to do. Was it the car or the lap?',
    a: {
      'own-it': () => 'The lap. I made a mistake at the hairpin and that was my best run gone. It was on me. One small mistake on a qualifying lap costs you the whole weekend.',
      technical: () => 'The car was not happy on new tyres. We set it up for the race and it showed over one lap. It was a known compromise.',
      'blame-car': () => 'The car just would not switch the tyres on. There was nothing more I could do. We need to look at it. We cannot keep starting races from that far back.'
    } }
]
