// Source of the narration + sound-effect script. Run `node tools/voiceover/build-lines.mjs` to rewrite lines.json.
// Every line maps to a real screen or event in the app (see docs/VOICEOVER.md for where each one is hooked).
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const T = {}
const add = (group, entries) => { for (const [id, text] of Object.entries(entries)) T[id] = { group, text } }

// ── app screens (side menu routes; replaces the generated menu narration when a clip exists)
add('screens', {
  'nav.dashboard': 'Your dashboard. Everything at a glance.',
  'nav.profile': 'Your driver profile. Scores, streaks and badges.',
  'nav.live': 'Live telemetry. Fire up a sim and I’ll pick it up.',
  'nav.sessions': 'Your session log. Every outing, lap by lap.',
  'nav.analysis': 'Lap analysis. Overlays, deltas and corners. Let’s find the time.',
  'nav.coach': 'The coach’s debrief. Pull up a chair.',
  'nav.programme': 'Your twelve-month programme. One week at a time.',
  'nav.tracks': 'Your track library. Pick a circuit and I’ll break it down.',
  'nav.track': 'Track breakdown. Corner by corner, here’s how to go fast.',
  'nav.tips': 'The tips library. Quick wins and fundamentals.',
  'nav.garage': 'The garage. Setup, wheel and SimHub.',
  'nav.goals': 'Goals and achievements. Here’s what we’re chasing.',
  'nav.legends': 'Legends Challenge. Your laps against the record holders.',
  'nav.career': 'Career mode. From lock-up to the big time.',
  'nav.challenges': 'The challenge ladder. Clean laps, real targets, earned rewards.',
  'nav.mechanics': 'Car mechanics. What every setting does, and where to start.',
  'nav.settings': 'Settings. Everything stays on this PC.'
})
// ── fixed phrase-bank moments outside the career (only lines without names or numbers)
add('app', {
  'say.profile.welcome': 'Welcome to Apex Sim Coach. Let’s build your driver profile. It only takes a minute.',
  'say.profile.done': 'Lovely, you’re all set. Let’s go racing.',
  'say.greet.morning': 'Good morning. Fancy a few laps?',
  'say.greet.afternoon': 'Good afternoon. Ready when you are.',
  'say.greet.evening': 'Good evening. Perfect time for a session.',
  'say.greet.late': 'Bit late for it! Short session, then bed.',
  'say.nudge.met': 'Weekly target done. Anything extra is a bonus.',
  'say.quiz.right': 'Spot on.',
  'say.quiz.wrong': 'Not quite. Have another look.',
  'say.debrief.open': 'Right, here’s what I saw.',
  'say.debrief.close': 'Nail those, and the lap time will look after itself.'
})
// ── career entry, start and tabs
add('career-screens', {
  'career.entry': 'Welcome back. Continue your career, load a save, or start something new.',
  'career.start': 'From lock-up to the big time. Every great career starts with a garage. Choose yours.',
  'career.tab.hub': 'The Hub. Your next round, your money, your rivals, and the latest from the paddock.',
  'career.tab.dealer': 'The dealership. Every car here is matched to a class, and you’ll race it against its own kind.',
  'career.tab.garage': 'Your garage. Upgrades, setup advice, liveries and skins, one car per bay.',
  'career.tab.driver': 'Driver and kit. The racewear shop has every suit, glove and boot. Kit up and look the part.',
  'career.tab.helmets': 'The helmet shop. Pick a lid, and it goes straight onto your driver.',
  'career.tab.licences': 'The licence centre. Each licence opens a new tier of racing.',
  'career.tab.season': 'Calendar and logistics. Plan the season, sort the transport, hire your staff.',
  'career.tab.weekend': 'Race weekend. Briefing, practice, qualifying and the race, all launched in Assetto Corsa.',
  'career.tab.rivals': 'Your rivals. They remember every battle.',
  'career.tab.trophies': 'Trophies and unlocks. Nothing here is for sale. It all has to be earned.',
  'career.tab.team': 'Sponsors and teams. Sign up to two sponsors, and impress the teams for a works drive.',
  'career.tab.ledger': 'The ledger. Every credit in and out, with a running balance.',
  'career.tab.saves': 'Save slots. Save, load, rename or delete. Deleted saves can be restored.',
  'career.tab.tryout': 'Try-out and benchmark. Your try-out result, and how your PC held up in VR.',
  'career.tab.about': 'About and credits. Everyone who made this possible.',
  'career.tab.cup': 'The Clubman Cup. One make, identical machinery, and nowhere to hide.',
  'career.tab.freeroam': 'Free roam. No clock, no grid. Just you, the car and the open road.',
  'career.tab.trophyroom': 'The Trophy Room. Every piece of silverware you’ve earned, on display.'
})
// ── guided tutorial (one per step in components/career/tutorialSteps.ts)
add('tutorial', {
  'tutorial.hub': 'Welcome to your racing career. The Hub is your base, and the tabs above open every part of the career. Use Next and Back, or Skip at any time.',
  'tutorial.money': 'Money matters. Short of cash? Take the rookie loan from the Money card. It’s repaid from your prize money. Drop too low, and a sponsor bailout appears, once per season.',
  'tutorial.ledger': 'The ledger lists every credit in and out, and checks that the books balance.',
  'tutorial.weekend': 'Start a season in Calendar and logistics, then enter each round and launch every session in Assetto Corsa. Entry fees, travel, tyres and fuel all cost money.',
  'tutorial.garage': 'Your garage holds your cars, one per bay. Pick a car for upgrades, setup advice and liveries. New cars come from the dealership.',
  'tutorial.licences': 'Licences decide which tiers and series you can enter. Each one shows exactly what’s still needed.',
  'tutorial.sponsors': 'Your first sponsor comes from the try-out. Sponsors pay a retainer every round, plus bonuses for hitting their objectives. Teams come calling after four real race results.',
  'tutorial.tryout': 'Every new career starts with a sponsor try-out. Five laps at Magione in a loaned Giulietta. The result sets the AI difficulty, and your first sponsor.',
  'tutorial.driver': 'Driver and kit shows your 3D driver. Buy suits, gloves and boots, and pick a helmet. It all goes straight onto him.',
  'tutorial.legends': 'Legends challenges set targets against real-world lap records. Get within a hundred and seven per cent to complete one.',
  'tutorial.saves': 'Five save slots, each a whole career. Autosave runs after every result, purchase or sale.',
  'tutorial.trophies': 'Trophies and unlocks are earned, never sold. That’s the tour. Replay it any time from the Tutorial button.'
})
// ── try-out and benchmark
add('tryout', {
  'tryout.intro': 'Five laps. Show them what you’ve got. A loaned Giulietta at Magione, launched through Content Manager. Clean and consistent beats one hero lap.',
  'tryout.result.elite': 'Outstanding. That’s an elite try-out. The AI will be set to match you.',
  'tryout.result.strong': 'Strong drive. That’s club racer pace, and the sponsors have noticed.',
  'tryout.result.developing': 'A solid start. There’s pace to find, but the potential is clear.',
  'tryout.result.rookie': 'Everyone starts somewhere. The AI is set to give you a fair fight while you learn.',
  'tryout.reassess': 'Re-assessment complete. The AI difficulty has been updated.',
  'tryout.failed': 'That attempt didn’t count. All five laps need to be completed. Have another go.',
  'sponsor.gridlock': 'Gridlock Insurance have signed you, with a top-tier signing bonus.',
  'sponsor.brakeline': 'Brakeline Pads are on board. A signing bonus is in the bank.',
  'sponsor.kerbside': 'Kerbside Coffee have signed you. Every career needs its first backer.',
  'sponsor.dustdevil': 'Dust Devil Tyres have signed you for the rally stages.',
  'sponsor.signed': 'New sponsor signed. Their logo goes on the car.',
  'bench.done': 'Benchmark recorded. Here’s how your system held up, and the settings it can sustain.',
  'bench.none': 'Assetto Corsa closed, but no benchmark was recorded.',
  'bench.applied': 'Graphics settings applied. Your old settings are backed up, and you can revert at any time.',
  'bench.reverted': 'Reverted to your previous graphics settings.'
})
// ── purchases, garage, attire, money
add('purchases', {
  'event.garage': 'The keys are yours. Now let’s go and find a car.',
  'event.car': 'Delivered to your garage. Nice choice.',
  'event.purchase': 'Bought. It’s yours.',
  'event.attire': 'New kit. Looking the part.',
  'event.livery': 'Fresh livery applied.',
  'event.upgrade': 'Upgrade fitted. The car’s quicker for it.',
  'event.licence': 'Licence granted. A new tier of racing is open.',
  'event.loan': 'Rookie loan paid in. It comes back out of your prize money.',
  'event.bailout': 'Sponsor bailout received. Spend it wisely.',
  'event.sale': 'Sold. The credits are in your account.',
  'event.team': 'Contract signed. Welcome to the team.'
})
// ── season, weekend, sessions, results
add('racing', {
  'season.start': 'A new season begins. The calendar is set, and the grid is waiting.',
  'weekend.entered': 'You’re entered. Costs are paid. Check the briefing.',
  'weekend.prerace': 'Race weekend. Practice to find your pace, qualify for the grid, then go racing.',
  'session.practice': 'Practice done. Let’s see what the data says.',
  'session.forfeit': 'Qualifying time forfeited after the restart. You start from the back.',
  'frag.qualified': 'You qualified',
  'frag.finished': 'You finished',
  'race.win': 'Chequered flag. That’s a win!',
  'race.podium': 'That’s a podium.',
  'race.points': 'Points on the board. Let’s look at the debrief.',
  'race.result': 'Let’s look at the debrief, and find the time.',
  'race.crash': 'Assetto Corsa closed before the session finished.',
  'standings': 'Here are the championship standings.',
  'season.end': 'The season is complete. Here’s where you finished in the championship.',
  'season.champion': 'Champion! The title is yours.',
  'season.podium': 'A championship podium. Silverware for the cabinet.',
  'event.challenge': 'A rival has thrown down a challenge.',
  'event.unlock': 'Unlocked! A new reward in the trophy cabinet.',
  'trophy.award': 'A new trophy for the cabinet. Well earned.',
  'cup.invite': 'You’ve been invited to the Clubman Cup. One make, identical cars, pure driving.',
  'freeroam.milestone': 'Free roam milestone reached. Another trophy for the cabinet.'
})
// positions P1–P20 as reusable fragments
for (let i = 1; i <= 20; i++) T[`pos.${i}`] = { group: 'positions', text: `P${i}.` }
// ── saves
add('saves', {
  'save.done': 'Career saved.',
  'save.loaded': 'Save loaded. Welcome back.',
  'save.deleted': 'Save deleted. It can be restored from the deleted saves.',
  'save.restored': 'Save restored.',
  'save.new': 'A new career. Let’s get you started.'
})

// ── sound effects (POST /v1/sound-generation). Prompts are our own, styled after motorsport broadcasts.
const SFX = {
  'sfx.win': [4.5, 'Motorsport race victory: triumphant short brass fanfare with a roaring stadium crowd cheering and a chequered flag moment, broadcast style'],
  'sfx.podium': [3.5, 'Podium celebration: short bright orchestral fanfare hit with applause and a champagne cork pop, sports broadcast'],
  'sfx.trophy': [2.5, 'Trophy unlocked: shimmering metallic chime with a rising sparkle and a warm gold reward sting, video game achievement'],
  'sfx.championship': [5, 'Championship won: epic sports broadcast victory fanfare with big drums, brass and a huge cheering crowd, celebratory finale'],
  'sfx.sponsor': [2.5, 'Sponsor deal signed: confident pen signature scratch followed by a short upbeat corporate success chime'],
  'sfx.purchase': [1.5, 'Purchase: classic cash register cha-ching with coins, crisp and short'],
  'sfx.levelup': [2, 'Level up: quick ascending synth arpeggio with a bright whoosh, modern sports game tier up sting'],
  'sfx.posgain': [1, 'Subtle soft rising two-note UI blip, gentle and positive, minimal'],
  'sfx.poslose': [1, 'Subtle soft falling two-note UI blip, gentle and muted, minimal'],
  'sfx.tryout': [3, 'Results reveal: short dramatic sports broadcast sting with a timing beep and a rising whoosh into a confident hit'],
  'sfx.invite': [2.5, 'Invitation received: elegant short notification fanfare with a soft envelope whoosh, motorsport club prestige'],
  'sfx.confirm': [0.6, 'Very subtle soft clean UI confirm click, short and quiet'],
  'sfx.back': [0.6, 'Very subtle soft muted UI back tap, short and quiet'],
  'sfx.lightsout': [3, 'Race start, lights out: a pack of racing engines roaring away off the line with a short dramatic sports broadcast sting, no beeps']
}

const out = {
  version: 1,
  defaults: {
    voice: 'WrjxnKxK0m1uiaH0uteU',
    model: 'eleven_multilingual_v2',
    output_format: 'mp3_44100_128',
    settings: { stability: 0.6, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true, speed: 1.0 },
    sfx: { model: 'eleven_text_to_sound_v2', output_format: 'mp3_44100_128', prompt_influence: 0.5 }
  },
  lines: Object.entries(T).map(([id, x]) => ({ id, kind: 'tts', group: x.group, text: x.text })),
  sfx: Object.entries(SFX).map(([id, [duration, text]]) => ({ id, kind: 'sfx', text, duration }))
}
const file = fileURLToPath(new URL('./lines.json', import.meta.url))
writeFileSync(file, JSON.stringify(out, null, 2) + '\n')
console.log(`lines.json: ${out.lines.length} lines, ${out.lines.reduce((n, l) => n + l.text.length, 0)} characters; ${out.sfx.length} effects`)
