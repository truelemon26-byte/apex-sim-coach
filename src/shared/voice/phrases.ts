// Conversational phrase bank. Every line has several natural variants; pick() avoids repeating
// the last variant used for a key so the coach never sounds like a looping recording.
// Keys are stable so voice packs can record any variant as `<key>.<n>` (n = 1-based) or `<key>`.

export type Vars = Record<string, string | number>

export const PHRASES: Record<string, string[]> = {
  // ── navigation ──────────────────────────────────────────────
  'nav.dashboard': ['Here’s your dashboard.', 'Right, the dashboard — everything at a glance.', 'Dashboard. Let’s see how you’re getting on.', 'Back at base.'],
  'nav.profile': ['Your driver profile.', 'Here’s you, in numbers.', 'Profile — scores, streaks and badges.', 'This is your racing CV.'],
  'nav.live': ['Live telemetry. Fire up a sim and I’ll pick it up.', 'Live view — I’m listening for your sim.', 'Telemetry’s live. Off you go.'],
  'nav.sessions': ['All your sessions.', 'Here’s every outing you’ve done.', 'Your session log.'],
  'nav.analysis': ['Lap analysis — let’s dig in.', 'Analysis. Overlays, deltas, corners.', 'Right, let’s see where the time went.'],
  'nav.coach': ['Coach here. Let’s talk about your driving.', 'Debrief time.', 'Okay, pull up a chair — here’s the debrief.'],
  'nav.programme': ['Your twelve-month programme.', 'The programme — one week at a time.', 'Here’s this week’s lesson.'],
  'nav.tracks': ['Your track library.', 'Tracks — pick one and I’ll break it down.', 'Here’s every circuit I’ve found on your machine.'],
  'nav.track': ['{track}. Let’s break it down.', 'Right then, {track}.', 'Here’s how to go fast at {track}.'],
  'nav.tips': ['The tips library.', 'Tips — quick wins and fundamentals.', 'A few tricks of the trade.'],
  'nav.garage': ['The garage. Setup, wheel and SimHub.', 'Garage — let’s get your rig dialled in.', 'Into the garage.'],
  'nav.goals': ['Goals and achievements.', 'Here’s what we’re chasing.', 'Your goals board.'],
  'nav.legends': ['Legends Challenge. Your laps against the record holders.', 'Legends — see how close you are to the greats.', 'Here are the lap records. Let’s chase one.'],
  'nav.career': ['Career mode. Let’s see what’s in the garage.', 'Your career. Credits, cars and the next round.', 'Career mode — from lock-up to the big time.'],
  'nav.challenges': ['Challenges. Pick your next stage.', 'The challenge ladder — every stage gets a little harder.', 'Challenges. Clean laps, real targets, earned rewards.'],
  'nav.mechanics': ['Car mechanics and setup.', 'Mechanics — what every setting does, and where to start.', 'Into the workshop. Pick a system, or a track and a car.'],
  'nav.settings': ['Settings.', 'Settings — tweak away.', 'Here’s the settings page.'],
  // ── greetings ───────────────────────────────────────────────
  'greet.morning': ['Morning, {name}.', 'Good morning, {name}. Fancy a few laps?', 'Morning! Coffee first, then laps.'],
  'greet.afternoon': ['Afternoon, {name}.', 'Hiya {name}, good to see you.', 'Afternoon. Ready when you are.'],
  'greet.evening': ['Evening, {name}.', 'Evening! Perfect time for a session.', 'Hey {name}. Let’s get some laps in.'],
  'greet.late': ['Bit late, {name}! Short session, then bed.', 'Burning the midnight oil, eh?'],
  // ── attendance nudges ───────────────────────────────────────
  'nudge.met': ['That’s your {target} days done this week. Lovely stuff.', 'Weekly target smashed — anything extra is a bonus.', 'You’ve hit your target for the week. Nice one.'],
  'nudge.on-track': ['You’re on track this week — {remaining} more to go.', 'Good rhythm. {remaining} more day{s} and the week’s done.', 'Nicely paced. Just {remaining} more driving days this week.'],
  'nudge.behind': ['You’re a little behind — {remaining} days needed with {daysLeft} left. Fancy a quick one now?', 'We’re slipping a bit this week. Even twenty minutes today counts.', 'Need {remaining} more days this week, so let’s not leave it all for Sunday.'],
  'nudge.at-risk': ['Honestly, we can’t hit {target} days this week now — but every session still helps your streak.', 'This week’s target’s out of reach, but let’s finish strong.'],
  'nudge.missed-last': ['Last week got away from us. No drama — fresh week, fresh start.', 'We missed the target last week, so your academy score took a hit. Let’s win it back.'],
  'nudge.streak': ['That’s {n} days of driving on the bounce!', '{n}-day driving streak. Keep it going.', 'Look at that — {n} days in a row.'],
  // ── debriefs ────────────────────────────────────────────────
  'debrief.open': ['Right, here’s what I saw.', 'Okay, quick debrief.', 'Good session. Let me walk you through it.', 'So, here’s the story of that run.'],
  'debrief.first': ['First up, {text}', 'The big one: {text}', 'Biggest gain first — {text}'],
  'debrief.next': ['Next, {text}', 'After that, {text}', 'Then there’s {text}'],
  'debrief.last': ['And finally, {text}', 'Last thing — {text}', 'One more: {text}'],
  'debrief.close': ['Nail those and the lap time will look after itself.', 'Work on that and you’ll feel the difference straight away.', 'That’s plenty to chew on. Go get it.'],
  // ── live callouts ───────────────────────────────────────────
  'call.pb': ['New best! Lovely.', 'That’s a PB — keep that rhythm.', 'Purple lap! Brilliant.', 'Personal best. Don’t change a thing.'],
  'call.clean': ['Plus {delta}. Clean lap, keep building.', 'Plus {delta} — tidy. Keep stacking them.', '{delta} off. Nice and consistent.'],
  'call.corner': ['{corner}: {lost} lost — {why}.', '{corner}, {why}. That’s {lost}.', 'Lost {lost} at {corner}. {Why}.'],
  // ── drills / lessons ───────────────────────────────────────
  'drill.pass': ['Drill passed — {drill}. Brilliant work.', 'That’s {drill} ticked off. Get in!', 'Passed! {drill} done and dusted.'],
  'drill.fail': ['Not quite yet. Keep at {drill}.', 'Close, but not there yet. Another go at {drill}?', 'Almost — {drill} needs one more push.'],
  'quiz.right': ['Spot on.', 'Correct!', 'That’s it, exactly.', 'Yep, you’ve got it.'],
  'quiz.wrong': ['Not quite.', 'Ah, not that one.', 'Close — have another look.'],
  // ── profile ─────────────────────────────────────────────────
  'profile.welcome': ['Welcome to Apex, {name}. Let’s get you set up — it’ll take a minute.', 'Hello {name}! Let’s build your driver profile.'],
  'profile.done': ['Lovely, you’re all set. Let’s go racing.', 'Profile done. Right — time to drive.'],
  'level.set': ['{level} it is. That’s {days} days a week.', 'Okay, {level}: {days} sessions a week. I’ll keep you honest.'],
  // ── tracks ──────────────────────────────────────────────────
  'track.intro': ['{track}. {length}, {corners} corners.', 'Here’s {track} — {corners} corners over {length}.']
}

const last = new Map<string, number>()

function fill(t: string, vars: Vars) {
  return t.replace(/\{(\w+)\}/g, (_, k: string) => {
    const lower = k[0].toLowerCase() + k.slice(1)
    const v = vars[k] ?? vars[lower]
    if (v === undefined) return ''
    const s = String(v)
    return k[0] === k[0].toUpperCase() && k[0] !== k[0].toLowerCase() ? s.charAt(0).toUpperCase() + s.slice(1) : s
  }).replace(/\s{2,}/g, ' ').trim()
}

/** Picks a variant for a key (never the same one twice in a row) and fills in variables. */
export function pick(key: string, vars: Vars = {}, rnd: () => number = Math.random): { text: string; key: string } {
  const list = PHRASES[key]
  if (!list?.length) return { text: '', key }
  let i = Math.floor(rnd() * list.length)
  if (list.length > 1 && i === last.get(key)) i = (i + 1 + Math.floor(rnd() * (list.length - 1))) % list.length
  last.set(key, i)
  const n = Number(vars.remaining ?? vars.n ?? 2)
  return { text: fill(list[i], { s: n === 1 ? '' : 's', ...vars }), key: `${key}.${i + 1}` }
}

export const line = (key: string, vars: Vars = {}) => pick(key, vars).text

export function greetingKey(now = new Date()): string {
  const h = now.getHours()
  return h < 5 ? 'greet.late' : h < 12 ? 'greet.morning' : h < 18 ? 'greet.afternoon' : h < 23 ? 'greet.evening' : 'greet.late'
}

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen']
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']
function words(n: number): string {
  if (n < 20) return NUM[n]
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? '-' + NUM[n % 10] : '')
  return String(n)
}

/**
 * Turns written coaching text into something that sounds natural when spoken:
 * contractions, lap times read like a commentator, units spoken, list markers removed,
 * and short pauses where a person would breathe.
 */
export function humanise(text: string): string {
  let t = text
  t = t.replace(/\*\*|__|`/g, '').replace(/^\s*[-•*]\s+/gm, '').replace(/^\s*\d+[.)]\s+/gm, '')
  // lap times 1:23.456 -> "one twenty-three point four"
  t = t.replace(/\b(\d):(\d{2})\.(\d)\d*\b/g, (_, m, s, d) => `${words(+m)} ${+s < 10 ? 'oh ' + NUM[+s] : words(+s)} point ${NUM[+d]}`)
  t = t.replace(/(\d+(?:\.\d+)?)\s?km\/h\b/g, '$1 k p h').replace(/(\d+(?:\.\d+)?)\s?mph\b/g, '$1 miles an hour')
  t = t.replace(/(\d+)\s?m\b(?![a-z])/g, '$1 metres').replace(/([+-]?\d+\.\d+)\s?s\b/g, '$1 seconds').replace(/\bσ\b/g, 'spread')
  t = t.replace(/\bvs\.?\b/gi, 'versus').replace(/\be\.g\.\s*/gi, 'for example, ').replace(/\bi\.e\.\s*/gi, 'that is, ')
  const C: [RegExp, string][] = [
    [/\byou are\b/gi, 'you’re'], [/\bdo not\b/gi, 'don’t'], [/\bdoes not\b/gi, 'doesn’t'], [/\bit is\b/gi, 'it’s'], [/\bthat is\b(?!,)/gi, 'that’s'],
    [/\bI am\b/g, 'I’m'], [/\blet us\b/gi, 'let’s'], [/\bcannot\b/gi, 'can’t'], [/\bwill not\b/gi, 'won’t'], [/\byou will\b/gi, 'you’ll'],
    [/\bthere is\b/gi, 'there’s'], [/\bwe are\b/gi, 'we’re'], [/\bis not\b/gi, 'isn’t'], [/\bare not\b/gi, 'aren’t'], [/\byou have\b(?= \w+ed\b)/gi, 'you’ve'],
    [/\bI will\b/g, 'I’ll'], [/\bwe will\b/gi, 'we’ll'], [/\bwhat is\b/gi, 'what’s']
  ]
  for (const [re, rep] of C) t = t.replace(re, (m) => (m[0] === m[0].toUpperCase() ? rep[0].toUpperCase() + rep.slice(1) : rep))
  t = t.replace(/\s*—\s*/g, ', ').replace(/\s*;\s*/g, '. ').replace(/\s*:\s+(?=[A-Za-z])/g, ', ')
  t = t.replace(/\(([^)]*)\)/g, ', $1,').replace(/,\s*,/g, ',').replace(/,\s*\./g, '.')
  return t.replace(/\s{2,}/g, ' ').replace(/\n+/g, ' ').trim()
}

/** Splits text into sentence chunks for low-latency streaming synthesis. */
export function sentenceChunks(text: string, maxLen = 220): string[] {
  const parts = text.match(/[^.!?]+[.!?]+["’)]*|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? []
  const out: string[] = []
  for (const p of parts) {
    if (out.length && out[out.length - 1].length + p.length < 60) out[out.length - 1] += ' ' + p // merge tiny sentences
    else if (p.length > maxLen) out.push(...(p.match(new RegExp(`.{1,${maxLen}}(\\s|$)`, 'g')) ?? [p]).map((x) => x.trim()))
    else out.push(p)
  }
  return out
}

/** Builds a spoken debrief from findings without sounding like a numbered list. */
export function spokenDebrief(headline: string, items: { corner?: string | null; advice: string }[]): string[] {
  const out = [humanise(`${pick('debrief.open').text} ${headline}.`)]
  items.forEach((f, i) => {
    const body = humanise(`${f.corner ? f.corner + ', ' : ''}${f.advice.charAt(0).toLowerCase()}${f.advice.slice(1)}`)
    const key = i === 0 ? 'debrief.first' : i === items.length - 1 ? 'debrief.last' : 'debrief.next'
    out.push(pick(key, { text: body }).text)
  })
  if (items.length) out.push(pick('debrief.close').text)
  return out
}
