// v1.5.34 narrator library (Liam: "There needs to be more lines for the narrator also dialogue is not rich enough"). Several
// pre-recorded variants per career moment, recorded ONCE with ElevenLabs (George) by tools/voiceover/generate.mjs and bundled as
// resources/voiceover/<voice>/nar.<moment>.<nn>.mp3. Nothing here or anywhere in the app calls ElevenLabs at runtime. No in-race
// callouts (Crew Chief does those): every moment is a menu / results / garage moment.
// Plain, erasable TypeScript only: tools/voiceover/narrator-lines.mjs imports this file directly with Node's type stripping.

export const NARRATOR_LINES: Record<string, string[]> = {
  'career.intro': [
    'Welcome back to the paddock. The coffee is on, the car is warm, and the season will not win itself.',
    'There you are. The garage lights are on and the mechanics have been waiting. Shall we go racing?',
    'Good to have you back. Somewhere out there a rival is studying your lap times. Let us give them something to worry about.',
    'Back in the hot seat. Every great career is built one weekend at a time, and this is the next one.',
    'The paddock never really sleeps. Pick up where you left off, and let us find some lap time.',
    'Welcome back. The tyres are stacked, the fuel is in, and the grid is waiting for you.',
    'Ah, the sound of a career in progress. Let us see what today brings.',
    'Kettle on, helmet ready. Your racing life continues right here.'
  ],
  'season.start': [
    'A brand new season. Clean slate, fresh calendar, and every rival thinks this is their year. Prove them wrong.',
    'The calendar is printed and the transporters are loaded. Here we go again, from round one.',
    'New season, new story. Nobody has a point yet, and nobody has an excuse.',
    'The championship resets tonight. Whatever happened last year is history. This one is yours to write.',
    'Round one is on the horizon. Butterflies are normal. They mean you care.',
    'A fresh season begins, and the paddock is buzzing. Time to make some noise.',
    'The first test is behind you. Now it counts for real.',
    'Pens poised, stopwatches ready. Season begins.'
  ],
  'weekend.buildup': [
    'Race weekend. The circuit is quiet now, but by Sunday afternoon it will be roaring.',
    'Here we go. Practice to learn it, qualifying to earn your place, and the race to settle it.',
    'The kerbs are painted, the grandstands are filling, and the stewards are sharpening their pencils. It is race week.',
    'Another weekend, another chance. Get your laps in early and build the confidence from there.',
    'The entry list is out and your name is on it. Time to find out what this weekend holds.',
    'Every corner here has a story. Make sure this weekend adds a good one.',
    'Track walk done, set-up sheet ready. All that is left is to drive it.',
    'A new circuit on the calendar, and a fresh chance to make your mark.',
    'The engineers have done their homework. Now it is your turn to do yours, one lap at a time.',
    'Feel that? That is race-weekend tension. Use it.',
    'The paddock is filling up, the hospitality units are open, and the smell of hot brakes is in the air. Race weekend.',
    'You have done the miles. Now go and enjoy the circuit.',
    'Grid walk later, but for now the job is simple. Learn the track and find the limit.',
    'A quick reminder: tidy laps first, fast laps second. The speed will come.',
    'It is a long weekend. Pace yourself, and peak on Sunday.',
    'Somewhere in that timing screen is a lap with your name on it. Go and find it.'
  ],
  'weekend.night': [
    'A night race. The floodlights are humming, the track is cooling, and the braking markers are harder to see. Trust your references.',
    'Racing under the lights tonight. It is magical from the grandstand and a proper test from the cockpit.',
    'As the sun goes down, the grip changes. Stay sharp in the first few laps, the track is still finding its feet.',
    'Dusk is falling over the circuit. The shadows play tricks, so pick your markers and stick to them.',
    'Lights on, visors clear. Night racing rewards the brave and punishes the careless.'
  ],
  'race.win': [
    'Chequered flag, and you have won it! Absolutely superb. Soak it in.',
    'That is a victory! Head down, perfect execution, and a crew going wild on the pit wall.',
    'Winner! The top step is yours. That is the kind of drive people remember.',
    'And there it is. A race win, earned the hard way. Brilliant driving.',
    'First across the line! Every lap, every corner, every decision. It all came together.',
    'You have done it. A win, and nobody can take it away from you.',
    'Victory! That will look rather good in the trophy cabinet.',
    'The flag falls and you are the winner. The paddock will be talking about that one tonight.',
    'Magnificent. Controlled, fast, and not a wheel out of place. That is a winning drive.',
    'Lights to flag, you were the class of the field today. Enjoy every second of this.',
    'Race win! Get yourself up onto that podium and let them hear you.',
    'Fantastic stuff. That is what all the hard work was for. A win!',
    'The crowd is on its feet and the team are climbing the pit wall fence. That is a win!',
    'Sensational. You made the hard bits look easy and the easy bits look perfect. Race winner.',
    'Nobody could live with you today. A well deserved victory.',
    'Take a bow. That was a masterclass from start to finish.'
  ],
  'race.firstwin': [
    'Your first ever win! Remember this moment. Every great career has a day like today.',
    'A maiden victory! The first one is always the sweetest. You will never forget this.',
    'There it is, the first win of your career. The waiting is over. Welcome to the winners club.',
    'Your first race win! All those laps, all that practice. It has paid off in the best possible way.'
  ],
  'race.podium': [
    'A podium finish! Champagne and silverware. Brilliant result.',
    'That is a trophy! You were right there in the fight at the front.',
    'On the podium, and thoroughly deserved. Points in the bag and a big smile in the garage.',
    'Top three! That is a result to be proud of. Now, about that top step.',
    'A podium! Strong pace, smart racing, and a trophy for the cabinet.',
    'You are on the rostrum. That is the reward for a tidy, determined drive.',
    'Silverware! The crew will be thrilled with that one.',
    'Podium! Close enough to the win to taste it. Next time.',
    'A trip to the podium. Not bad at all. Not bad at all.',
    'Up on the rostrum with the best of them. That is where you belong.',
    'A podium, and the spray is flying. That is what Sundays are for.',
    'Silver or bronze, it is still a trophy, and it still counts. Well driven.',
    'Up there with the front runners. The pace is real, and now everybody knows it.',
    'Podium secured. That is a big haul of points and a very happy garage.'
  ],
  'race.points': [
    'Points on the board. A solid, sensible race. Those add up over a season.',
    'A good haul of points. Not the headline, but exactly what championships are built on.',
    'Into the points. Tidy work. Let us look at where the next few places are hiding.',
    'A points finish. Clean, consistent, and the car comes home in one piece.',
    'Points scored. You kept your nose clean and the team will be pleased.',
    'Solid. Points in the bag, and a few lessons for next time.',
    'That is a decent result. Points matter, and you have collected them.',
    'In the points. Not flashy, but proper racing.',
    'A good day at the office. Points earned, car intact, debrief ready.',
    'Points for the championship. Every single one of them will count at the end.',
    'Points in the bag, and the car is coming home without a scratch. Sensible stuff.',
    'A measured drive. The kind of result that quietly wins championships.',
    'Into the points again. Consistency like that gets noticed.',
    'Steady progress. Points scored, lessons learned, and more to come.'
  ],
  'race.result': [
    'Chequered flag. Not the result we wanted, but there is plenty to learn from that one.',
    'The race is done. Let us dig into the data and find where the time went.',
    'That one did not quite come together. Shake it off, the next round is a fresh start.',
    'A tough afternoon. But you finished, and finishing is the first step to winning.',
    'Outside the points today. The pace is in there somewhere. Let us find it.',
    'Race over. Not every weekend is a podium weekend. Learn from it and move on.',
    'A frustrating one. Take a breath, have a look at the debrief, and we go again.',
    'It was not our day. The best drivers bounce back. Let us see you bounce.',
    'The flag is out. A quiet one, but quiet days build experience too.',
    'Race complete. Not the result, but the laps are logged and the data does not lie.',
    'That is the race done. Plenty to chew over in the debrief tonight.',
    'The result does not tell the whole story. Let us look at the lap times together.'
  ],
  'race.comeback': [
    'What a recovery! Places gained all the way through the field. That was a proper fight back.',
    'From way down the order to that. Now that is how you race through a field.',
    'Overtake after overtake. You made every one of those places count.',
    'A charge through the field! Nobody expected that from where you started.',
    'Brilliant comeback. You picked them off one by one, cleanly and decisively.',
    'That was a drive full of grit. Starting back there and finishing here takes real racecraft.',
    'Places gained, rivals passed, and a crew grinning from ear to ear. Lovely recovery drive.',
    'You came through like a train today. The team will love watching that onboard back.'
  ],
  'race.tough': [
    'Ouch. That one slipped away. Do not let it define the weekend, let it teach you something.',
    'A difficult race. Places lost, but the season is long and there is plenty of time to bounce back.',
    'Not the afternoon we wanted. Sometimes racing just bites back. We regroup.',
    'Hard day. The car was a handful and the field did not give an inch. On to the next one.',
    'That stung. But every driver who ever won a title had days exactly like this.',
    'A painful one. Heads up. The debrief will show us where to start.',
    'Going backwards is never fun. Let us understand why before the next round.',
    'Rough race. Take the lessons, leave the frustration, and come back stronger.',
    'A day to forget, but not before we learn from it.',
    'Bruised, not beaten. There is always another race.'
  ],
  'race.dnf': [
    'That is the end of the race, sadly. A DNF hurts, but the car can be fixed and so can the result.',
    'Retirement. A bitter pill. Let the mechanics do their work, and we will be back.',
    'Race over early. It happens to the very best. Next weekend is your chance to answer.',
    'Did not finish. Gutting. But one bad Sunday does not make a bad season.',
    'That is a DNF. Take a moment, then take the lesson. There is always another race.',
    'Out of the race. The mechanics have a long night ahead. Make it worth their while next time.',
    'Heartbreak. A retirement is part of racing, but it never gets easier. Chin up.',
    'An early bath today. Regroup, repair, and come back with a vengeance.'
  ],
  'race.night': [
    'And all of that under the floodlights. Night racing at its very best.',
    'Brilliant work in the dark. Picking braking points by floodlight is no small skill.',
    'A night race to remember. The lights, the sparks, the noise. Lovely stuff.',
    'Under the lights, the track came alive. So did you.',
    'Racing at night is a different art. You handled it beautifully.'
  ],
  'race.wet': [
    'And in the wet, too. That takes feel, patience and nerves of steel.',
    'Rain racing is the great equaliser, and you made it look natural.',
    'A wet race survived. Smooth hands, clever lines. That is proper car control.',
    'Spray everywhere, grip nowhere, and you kept it on the black stuff. Well driven.',
    'In those conditions every corner was a gamble. You played your hand well.'
  ],
  'season.titlefight': [
    'The championship is on a knife edge. Every point from here could decide it.',
    'A proper title fight! The table is tight, and the pressure is rising.',
    'This championship is going down to the wire. Keep your nerve.',
    'Title race alert. The maths is getting interesting, and you are right in it.',
    'Every round matters now. The championship is within reach.',
    'The run-in has begun. Stay calm, stay clean, and the title might just be yours.'
  ],
  'season.champion': [
    'Champion! The title is yours! A whole season of graft, rewarded in style.',
    'You are the champion! Get the champagne out, this one is going in the history books.',
    'Championship won! From round one to the final flag, you earned every point.',
    'Crowned champion! The best driver in the series, and now it is official.',
    'Title secured! What a season. What a driver.'
  ],
  'trophy.award': [
    'A new trophy for the cabinet. Polish it up, it has been well earned.',
    'Another piece of silverware. The shelf is getting crowded, and that is a good problem to have.',
    'Trophy unlocked. That is a reward you cannot buy, only earn.',
    'A fresh addition to the trophy room. Take a moment, you deserve it.',
    'Silverware! Every trophy tells a story, and this one is yours.',
    'Into the cabinet it goes. A proper reminder of what you have achieved.',
    'Another one for the collection. You are making a habit of this.',
    'A trophy earned, not bought. That is the best kind.'
  ],
  'garage.upgrade': [
    'New premises! More bays, better tools, and a lot more room to grow. This is serious now.',
    'Welcome to the bigger garage. The mechanics are already arguing about who gets which bay.',
    'You have moved up in the world. Bigger workshop, cheaper repairs, and space for the collection.',
    'A garage upgrade! The racing operation just took a big step forward.',
    'The keys to bigger premises. This is what progress looks like.',
    'Out with the old lock-up feeling, in with a proper race workshop. Lovely.'
  ],
  'garage.bay': [
    'A new bay marked out. There is room for another car now. The dealership awaits.',
    'Extra space in the garage. Time to go shopping for something special.',
    'One more bay ready and waiting. What are we putting in it?',
    'The garage just got bigger. Another car fits in nicely now.'
  ],
  'car.delivered': [
    'Delivered to your garage. She is a beauty. Treat her well and she will look after you.',
    'A new car in the garage! Fresh tyres, a full tank, and a new set of lap records to chase.',
    'Keys in hand. A new machine, ready to race. Take it easy for the first few laps.',
    'That is a lovely bit of kit. The mechanics are already giving it the once over.',
    'New wheels! The garage looks better already.',
    'The transporter has dropped it off. Your new race car is ready when you are.',
    'Fresh off the truck and smelling of new tyres. Your latest race car has arrived.',
    'A new addition to the garage. Get some laps in and learn its little quirks.'
  ],
  'sponsor.signed': [
    'A new sponsor on board! Their colours, your talent. A partnership with real potential.',
    'Contract signed. A sponsor who believes in you. Make sure they never regret it.',
    'More backing for the team. That means better parts, better preparation, better results.',
    'A sponsorship deal is done. The money is welcome, the faith even more so.',
    'New partners, new opportunities. Their logo looks rather good on the car.',
    'Signed and sealed. A sponsor in your corner makes a long season a lot easier.'
  ],
  'rival.challenge': [
    'A rival has thrown down the gauntlet. Pride is on the line now.',
    'Someone in the paddock fancies their chances against you. Shall we show them?',
    'A challenge from a rival. Accept it, and make it count.',
    'One of your rivals wants a word, on track. Time to settle it.',
    'The rivalry heats up. A challenge is waiting, and the whole paddock is watching.',
    'A direct challenge. No points, just bragging rights. The best kind of race.'
  ],
  'cup.invite': [
    'An invitation to the Clubman Cup! One make, identical cars, and nowhere to hide.',
    'The Clubman Cup wants you. Same cars for everyone, so it comes down to pure driving.',
    'A Cup invitation has landed. This is where reputations are made.',
    'You have been invited to the Clubman Cup. Identical machinery. The best driver wins.'
  ],
  'cup.result': [
    'Clubman Cup round done. In identical cars, that result is all about the driver.',
    'Another Cup round in the books. One make, one result, one lesson.',
    'That is a Cup race finished. Every position in that series is fought for tooth and nail.',
    'The Cup round is over. No car advantage to hide behind, just your driving.',
    'Clubman Cup complete for this round. The standings are taking shape.'
  ],
  'freeroam.start': [
    'Free roam. No clock, no grid, no pressure. Just you, the car and the open road.',
    'Time for a drive. Take it easy, enjoy the scenery, and let the miles roll by.',
    'Open road ahead. Sometimes the best way to learn a car is to simply drive it.',
    'A free roam session. Windows down, mind clear. Enjoy it.'
  ],
  'freeroam.milestone': [
    'A free roam milestone! All those miles are adding up nicely.',
    'Another mileage milestone reached. The odometer is your trophy today.',
    'Free roam milestone! Every mile behind the wheel makes you a better driver.',
    'That is a big number on the odometer. Well done, road warrior.',
    'Mileage milestone unlocked. The open road rewards the patient.'
  ],
  'press.intro': [
    'The press pen is open. Choose your words carefully, the journalists certainly will.',
    'Microphones are ready and the journalists are hungry. Time to face the media.',
    'Press conference time. Every answer becomes tomorrow\'s headline.',
    'The media want a word. Be honest, be sharp, and maybe keep your sponsor happy.',
    'Into the press room. A good answer can earn credits. A bad one can cost you.',
    'The journalists are waiting with their notebooks out. Here we go.',
    'Media duties. Not as fun as driving, but just as important for your career.',
    'Press call. Your reputation is on the line, one question at a time.',
    'The cameras are rolling. Think before you speak, and speak with confidence.',
    'Notebooks out, recorders on. The press pack is ready for you.'
  ],
  'licence.granted': [
    'Licence granted! A whole new tier of racing has just opened up.',
    'The paperwork is done and the licence is yours. Faster cars and stronger fields await.',
    'A new licence in your pocket. The ladder keeps going up, and so do you.',
    'Promoted! That licence means you are ready for bigger things.',
    'Licence earned. The organisers have seen enough to trust you with more.',
    'New licence, new opportunities. Time to see what the next level is like.'
  ],
  'season.end': [
    'The season is over. Time to look back at what we achieved, and what comes next.',
    'And that is the final round done. A season of lessons, battles and memories.',
    'The championship is complete. Let us see where you finished in the final standings.',
    'Season wrapped up. The transporters head home, and the planning for next year begins.',
    'That is a full season in the books. Proud of the work you put in.'
  ]
}

export type NarratorMoment = keyof typeof NARRATOR_LINES
export const narratorId = (moment: string, i: number) => 'nar.' + moment + '.' + String(i + 1).padStart(2, '0')
export const narratorIds = (moment: string): string[] => (NARRATOR_LINES[moment] ?? []).map((_, i) => narratorId(moment, i))
/** Every narrator line: id + text (for the recorder and the tests). */
export function narratorScript(): { id: string; moment: string; text: string }[] {
  return Object.entries(NARRATOR_LINES).flatMap(([moment, lines]) => lines.map((text, i) => ({ id: narratorId(moment, i), moment, text })))
}

/**
 * Non-repeating variant pick: never one of the variants played most recently for this moment (all but one are excluded, so the
 * same line can never play twice in a row and a moment cycles through its variants before repeating). recent = ids, newest last.
 */
export function pickNarratorLine(moment: string, recent: readonly string[], rnd: () => number = Math.random, available?: (id: string) => boolean): string | null {
  const ids = narratorIds(moment).filter((id) => !available || available(id))
  if (!ids.length) return null
  const mine = recent.filter((id) => ids.includes(id))
  const block = new Set(mine.slice(-(ids.length - 1)))
  const fresh = ids.filter((id) => !block.has(id))
  const pool = fresh.length ? fresh : ids
  return pool[Math.min(pool.length - 1, Math.floor(rnd() * pool.length))]
}

/** Which narrator moments describe a settled race (outcome first, then at most one story tail). */
export function resultMoments(o: { position?: number | null; grid?: number | null; field?: number | null; dnf?: boolean; firstWin?: boolean; timeOfDay?: 'day' | 'dusk' | 'night' | null; wet?: boolean; titleFight?: boolean }): string[] {
  const p = o.position ?? 0
  const gained = o.grid && p ? o.grid - p : 0
  const field = o.field ?? 20
  const outcome = o.dnf || !p ? 'race.dnf' : p === 1 ? (o.firstWin ? 'race.firstwin' : 'race.win') : p <= 3 ? 'race.podium' : gained >= 4 ? 'race.comeback' : p <= 10 ? 'race.points' : gained <= -3 || p > Math.ceil(field * 0.7) ? 'race.tough' : 'race.result'
  const tail = o.dnf ? null : o.wet ? 'race.wet' : o.timeOfDay && o.timeOfDay !== 'day' ? 'race.night' : o.titleFight ? 'season.titlefight' : null
  return tail ? [outcome, tail] : [outcome]
}
