// v1.5.36 (P1) Career Storyline Engine: a data-driven, multi-season, five-act career arc driven by REAL results.
//
//   Act 1 · Clubman Rookie            try-out, first garage, Sam Hollis intro, first race, Clubman Cup invite beat
//   Act 2 · Paddock Underdog          sponsor pressure, a sceptical team principal, press after tough / strong weekends
//   Act 3 · Rival Feud & Media        the nemesis rival escalates, the journalist follows up, head-to-head stakes
//   Act 4 · Factory Seat & Dilemmas   loyalty to the small team vs a factory GT / Endurance / Formula seat
//   Act 5 · Pinnacle & Title Fight    Masters championship showdown and the season-end climax
//
// Recurring cast: race engineer Sam Hollis, team principal Diane Mercer, journalist Rhys Calloway (Paddock Wire) and the
// player's nemesis (the highest-rivalry driver in the real rival roster, never invented). Beats are delivered as Story
// Chapter cards; dilemmas arrive as inbox emails with 2–3 choices that set story flags and have real consequences:
// reputation, credits (ledger), sponsor morale (≥ 75 = +10% retainers), team trust (seat negotiations), rival intensity
// (the nemesis' rivalry in the roster) and storyline sponsor deals (catalog.ts requiresFlag).
//
// Everything here is pure. The state lives in CareerState.story (optional: v1.5.35 saves load without it and catch up
// quietly on first load: earlier beats are marked as seen, only the latest one is shown, and only the current act's
// dilemmas open). FIXTURE results never move the story.
import { EVENT_TIERS, LICENCES } from './catalog'
import type { CareerState } from './engine'

export type ActId = 1 | 2 | 3 | 4 | 5
export type CastId = 'engineer' | 'principal' | 'journalist' | 'nemesis' | 'sponsor'
export interface CastMember { id: CastId; name: string; role: string; colour: string; bio: string }
export const STORY_CAST: Record<Exclude<CastId, 'nemesis' | 'sponsor'>, CastMember> = {
  engineer: { id: 'engineer', name: 'Sam Hollis', role: 'Race engineer', colour: '#22d3ee', bio: 'Ex-touring-car engineer from Oulton Park. Blunt, data-first and loyal to drivers who listen.' },
  principal: { id: 'principal', name: 'Diane Mercer', role: 'Team principal', colour: '#a78bfa', bio: 'Runs the paddock side of your programme. Sceptical of rookies until the results say otherwise.' },
  journalist: { id: 'journalist', name: 'Rhys Calloway', role: 'Motorsport journalist, Paddock Wire', colour: '#f43f5e', bio: 'Paddock Wire\'s lead writer. Fair, sharp, and never forgets a quote.' }
}
export interface ActDef { act: ActId; title: string; strap: string; colour: string }
export const ACTS: readonly ActDef[] = [
  { act: 1, title: 'Clubman Rookie', strap: 'A try-out, a lock-up garage and a race engineer who has seen it all.', colour: '#35f29a' },
  { act: 2, title: 'Paddock Underdog', strap: 'Sponsors want results, the team principal wants proof and the press are watching.', colour: '#22d3ee' },
  { act: 3, title: 'Rival Feud & Media Pressure', strap: 'One driver becomes your nemesis, and every weekend is a headline.', colour: '#ff2d55' },
  { act: 4, title: 'Factory Seat & Dilemmas', strap: 'Loyalty or the factory: the decision that shapes the rest of your career.', colour: '#ffb020' },
  { act: 5, title: 'Pinnacle & Title Fight', strap: 'The Masters. One championship, one showdown, one ending.', colour: '#facc15' }
]
export const actDef = (a: number) => ACTS[Math.max(1, Math.min(5, Math.round(a))) - 1]

export interface StoryMeters { teamTrust: number; sponsorMorale: number; rivalIntensity: number; pressRep: number }
export interface StoryDilemmaRecord { at: string; choice?: string; resolvedAt?: string; racesAt?: number }
export interface StoryState {
  v: 1
  act: ActId
  seen: { id: string; at: string }[]
  /** beat ids waiting to be shown as Story Chapter cards (oldest first) */
  pending: string[]
  flags: Record<string, true>
  meters: StoryMeters
  dilemmas: Record<string, StoryDilemmaRecord>
  /** Phase 2 (B3): the nemesis private bet, recorded on acceptance and settled at the next race you both start (nemesisBet.ts) */
  bet?: import('./nemesisBet').NemesisBet
  /** An older act save was kept open and result chapters were added beside it. */
  migratedFromActs?: boolean
}
export const DEFAULT_METERS: StoryMeters = { teamTrust: 50, sponsorMorale: 50, rivalIntensity: 30, pressRep: 50 }
export const emptyStory = (): StoryState => ({ v: 1, act: 1, seen: [], pending: [], flags: {}, meters: { ...DEFAULT_METERS }, dilemmas: {} })
const clamp100 = (x: number) => Math.max(0, Math.min(100, Math.round(x)))

/** Read a save's story (missing / partial / damaged → repaired defaults). Backwards compatible with v1.5.35 saves. */
export function storyOf(st: Pick<CareerState, 'story'>): StoryState {
  const s = st.story as Partial<StoryState> | undefined
  if (!s || typeof s !== 'object') return emptyStory()
  const m = { ...DEFAULT_METERS, ...(s.meters ?? {}) }
  return {
    v: 1,
    act: ([1, 2, 3, 4, 5].includes(s.act as number) ? s.act : 1) as ActId,
    seen: Array.isArray(s.seen) ? s.seen.filter((x) => x && typeof x.id === 'string') : [],
    pending: Array.isArray(s.pending) ? s.pending.filter((x) => typeof x === 'string') : [],
    flags: s.flags && typeof s.flags === 'object' ? Object.fromEntries(Object.entries(s.flags).filter(([, v]) => v === true)) as Record<string, true> : {},
    meters: { teamTrust: clamp100(m.teamTrust), sponsorMorale: clamp100(m.sponsorMorale), rivalIntensity: clamp100(m.rivalIntensity), pressRep: clamp100(m.pressRep) },
    dilemmas: s.dilemmas && typeof s.dilemmas === 'object' ? { ...s.dilemmas } : {},
    ...(s.bet && typeof s.bet === 'object' && typeof s.bet.rivalName === 'string' ? { bet: { ...s.bet } } : {}),
    ...(s.migratedFromActs || typeof (s as { act?: number }).act === 'number' ? { migratedFromActs: true } : {})
  }
}

// ───────────────────────────── facts (real results only)

export interface StoryFacts {
  started: boolean; tryoutDone: boolean; hasGarage: boolean; cars: number
  races: number; wins: number; podiums: number; cleanRaces: number; seasonsDone: number
  licenceGrade: number; maxTier: number; sponsors: number; team: string | null; cupInvited: boolean; interviews: number
  last: { position: number; dnf: boolean; clean: boolean } | null
  nemesis: { id: string; name: string; rivalry: number; meetings: number; won: number; lost: number } | null
  season: { id: string; tier: number; rounds: number; roundsDone: number; position: number; done: boolean } | null
  lastDoneSeason: { id: string; tier: number; position: number } | null
}
function seasonPosition(se: CareerState['seasons'][number]): number {
  return 1 + se.rivals.filter((rv) => rv.points > se.points).length
}
export function storyFacts(st: CareerState): StoryFacts {
  const real = st.seasons.flatMap((se) => se.rounds.filter((r) => r.status === 'done' && r.result && !r.result.fixture).map((r) => ({ se, r })))
  const lastR = real.at(-1)?.r.result
  const nem = [...(st.rivalRoster ?? [])].filter((p) => p && (p.meetings ?? 0) >= 1).sort((a, b) => b.rivalry - a.rivalry || b.meetings - a.meetings)[0]
  const cur = st.seasons.find((s) => !s.done) ?? null
  const lastDone = [...st.seasons].reverse().find((s) => s.done) ?? null
  const grade = Math.max(0, ...LICENCES.filter((l) => st.licences.includes(l.id)).map((l) => l.grade))
  const curReal = cur ? cur.rounds.filter((r) => r.status === 'done' && r.result && !r.result.fixture).length : 0
  return {
    started: !!st.started, tryoutDone: !!st.tryout?.result || st.tryout?.status === 'done', hasGarage: !!st.garage, cars: st.cars.length,
    races: real.length, wins: real.filter((x) => x.r.result!.position === 1 && !x.r.result!.dnf).length, podiums: real.filter((x) => x.r.result!.position <= 3 && !x.r.result!.dnf).length,
    cleanRaces: real.filter((x) => x.r.result!.clean).length, seasonsDone: st.seasons.filter((s) => s.done).length,
    licenceGrade: grade, maxTier: Math.max(0, ...st.seasons.map((s) => s.tier)), sponsors: st.sponsors.length, team: st.team?.id ?? null,
    cupInvited: (st.cup?.decisions?.length ?? 0) > 0 || (st.cup?.seasons?.length ?? 0) > 0, interviews: Object.keys(st.interviews?.done ?? {}).length,
    last: lastR ? { position: lastR.position, dnf: !!lastR.dnf, clean: !!lastR.clean } : null,
    nemesis: nem ? { id: nem.id, name: nem.name, rivalry: nem.rivalry, meetings: nem.meetings, won: nem.h2h?.won ?? 0, lost: nem.h2h?.lost ?? 0 } : null,
    season: cur ? { id: cur.id, tier: cur.tier, rounds: cur.rounds.length, roundsDone: curReal, position: seasonPosition(cur), done: cur.done } : null,
    lastDoneSeason: lastDone ? { id: lastDone.id, tier: lastDone.tier, position: lastDone.finalPosition ?? seasonPosition(lastDone) } : null
  }
}

/** Which act the career has reached (the story never goes backwards). */
export function actFor(f: StoryFacts): ActId {
  if (f.licenceGrade >= 4 || f.maxTier >= 4) return 5
  if (f.licenceGrade >= 3 || f.maxTier >= 3) return 4
  if (f.races >= 6 && (f.licenceGrade >= 2 || f.seasonsDone >= 1)) return 3
  if (f.races >= 3) return 2
  return 1
}

// ───────────────────────────── beats

export interface BeatDef {
  id: string; act: ActId; title: string; speaker: CastId
  when: (f: StoryFacts, s: StoryState) => boolean
  line: (f: StoryFacts, s: StoryState) => string
  /** rival-flavoured beats play the rival alert and the face-off card */
  rival?: boolean
}
const nem = (f: StoryFacts) => f.nemesis?.name ?? 'your rival'
export const BEATS: readonly BeatDef[] = [
  { id: 'a1-tryout', act: 1, title: 'The Try-Out', speaker: 'engineer', when: (f) => f.tryoutDone || f.cars > 0,
    line: () => 'Five laps, a borrowed Giulietta and a stopwatch. Whatever happens next, it started here.' },
  { id: 'a1-garage', act: 1, title: 'Keys to the Lock-Up', speaker: 'engineer', when: (f) => f.hasGarage,
    line: () => 'A cold lock-up, one strip light and a kettle. Every champion started somewhere like this.' },
  { id: 'a1-sam', act: 1, title: 'Meet Sam Hollis', speaker: 'engineer', when: (f) => f.cars > 0,
    line: () => 'I\'m Sam, your engineer. I don\'t do excuses and I don\'t do guesswork: we look at the data, we fix one thing, we go again.' },
  { id: 'a1-first-race', act: 1, title: 'Lights Out', speaker: 'engineer', when: (f) => f.races >= 1,
    line: (f) => (f.last && f.last.position <= 3 ? 'A podium first time out. Don\'t let it go to your head. Do it again.' : 'First race in the books. Now we know where we are, we can start getting faster.') },
  { id: 'a1-cup-invite', act: 1, title: 'The Clubman Cup Calls', speaker: 'principal', when: (f) => f.races >= 3 || f.cupInvited,
    line: () => 'Three races in and the Clubman Cup organisers have your name. One-make racing: same car, nowhere to hide.' },
  { id: 'a2-sponsor-pressure', act: 2, title: 'Sponsor Pressure', speaker: 'sponsor', when: (f) => f.sponsors >= 1 && f.races >= 4,
    line: () => 'Your sponsor\'s marketing team called. They love the logo on the car. They would love it more on the podium.' },
  { id: 'a2-principal', act: 2, title: 'The Sceptical Principal', speaker: 'principal', when: (f) => f.races >= 4,
    line: (f) => `I\'ve seen a hundred quick rookies. ${f.cleanRaces >= 3 ? 'You keep it clean, I\'ll give you that.' : 'Most of them crash their way out.'} Show me a season, not a lap.` },
  { id: 'a2-press-tough', act: 2, title: 'Under the Microscope', speaker: 'journalist', when: (f) => !!f.last && (f.last.dnf || f.last.position >= 8),
    line: () => 'Paddock Wire: "A difficult weekend for the rookie. Is the hype running ahead of the results?"' },
  { id: 'a2-press-strong', act: 2, title: 'Paddock Darling', speaker: 'journalist', when: (f) => !!f.last && !f.last.dnf && f.last.position <= 3,
    line: () => 'Paddock Wire: "The underdog story of the season. Nobody gave this driver a chance, and now nobody can ignore them."' },
  { id: 'a3-nemesis', act: 3, title: 'A Nemesis Emerges', speaker: 'nemesis', rival: true, when: (f) => !!f.nemesis,
    line: (f) => `${nem(f)} has been in your mirrors all season. Now it is personal.` },
  { id: 'a3-feud', act: 3, title: 'The Feud Escalates', speaker: 'nemesis', rival: true, when: (f, s) => !!f.nemesis && (f.nemesis.meetings >= 3 || f.nemesis.rivalry >= 60 || s.meters.rivalIntensity >= 70),
    line: (f) => `${nem(f)} told the press you "drive like you\'ve got nothing to lose". The paddock is picking sides.` },
  { id: 'a3-followup', act: 3, title: 'The Follow-Up', speaker: 'journalist', when: (f) => f.interviews >= 1 || f.races >= 10,
    line: () => 'Rhys Calloway again: "Last time you told me you were here to win. Still feel that way?"' },
  { id: 'a3-h2h', act: 3, title: 'Head-to-Head Stakes', speaker: 'engineer', rival: true, when: (f) => !!f.nemesis && f.nemesis.won + f.nemesis.lost >= 3,
    line: (f) => `Head-to-head with ${nem(f)}: you ${f.nemesis!.won} – ${f.nemesis!.lost} them. ${f.nemesis!.won >= f.nemesis!.lost ? 'Keep the pressure on.' : 'We need to turn this around.'}` },
  { id: 'a4-factory-call', act: 4, title: 'The Factory Calls', speaker: 'principal', when: () => true,
    line: () => 'A factory programme has been in touch. They want a meeting. So does your current team, about your future.' },
  { id: 'a4-crossroads', act: 4, title: 'Crossroads', speaker: 'principal', when: (_f, s) => !!s.dilemmas['d6-factory']?.choice,
    line: (_f, s) => (s.flags.loyal ? 'You stayed. The small team will remember that, and so will the paddock.' : 'You signed for the factory. New colours, new pressure, no more excuses.') },
  { id: 'a4-new-colours', act: 4, title: 'First Laps in New Colours', speaker: 'engineer', when: (f, s) => !!s.dilemmas['d6-factory']?.choice && f.races > (s.dilemmas['d6-factory']?.racesAt ?? Infinity),
    line: (_f, s) => (s.flags.loyal ? 'Same garage, same people, bigger expectations. Let\'s prove you made the right call.' : 'Bigger budget, bigger data. Same rule as always: fix one thing, go again.') },
  { id: 'a5-masters', act: 5, title: 'The Masters', speaker: 'principal', when: () => true,
    line: () => 'This is it. The Masters field is the best you will ever race. Every point is earned.' },
  { id: 'a5-title-fight', act: 5, title: 'Title Fight', speaker: 'journalist', rival: true, when: (f) => !!f.season && f.season.tier >= 4 && f.season.position <= 3 && f.season.roundsDone >= Math.ceil(f.season.rounds / 2),
    line: (f) => `Paddock Wire: "Halfway through the Masters and P${f.season!.position} in the title fight. Can the former underdog finish the job?"` },
  { id: 'a5-showdown', act: 5, title: 'The Showdown', speaker: 'engineer', rival: true, when: (f) => !!f.season && f.season.tier >= 4 && f.season.rounds > 1 && f.season.roundsDone >= f.season.rounds - 1,
    line: () => 'One round left. Whatever happens, we do the basics right: clean start, hit the marks, bring it home.' },
  { id: 'a5-climax', act: 5, title: 'Pinnacle', speaker: 'engineer', when: (f) => !!f.lastDoneSeason && f.lastDoneSeason.tier >= 4,
    line: (f) => (f.lastDoneSeason!.position === 1 ? 'Champion. From a lock-up and a borrowed trailer to the top of the Masters. I told you: fix one thing, go again.' : `P${f.lastDoneSeason!.position} in the Masters. Not the ending we wanted, but look how far you have come. Next year.`) }
]
export const beatById = (id: string) => BEATS.find((b) => b.id === id)

// ───────────────────────────── dilemmas (inbox emails with 2–3 choices)

export interface StoryEffects { reputation?: number; credits?: number; teamTrust?: number; sponsorMorale?: number; rivalIntensity?: number; pressRep?: number }
export interface DilemmaChoice { id: string; label: string; detail: string; effects: StoryEffects; flags?: string[] }
export interface DilemmaDef { id: string; act: ActId; from: CastId; subject: string; when: (f: StoryFacts, s: StoryState) => boolean; body: (f: StoryFacts) => string; choices: DilemmaChoice[] }
export const DILEMMAS: readonly DilemmaDef[] = [
  { id: 'd1-approach', act: 1, from: 'engineer', subject: 'How do you want to work?', when: (f) => f.races >= 1,
    body: () => 'Every driver I have worked with picks a way of working early. Some live in the data, some drive on feel. Which are you?',
    choices: [
      { id: 'data', label: 'Data first: debrief every session with me', detail: 'Team trust +10 · unlocks the Telemetrix Data storyline sponsor', effects: { teamTrust: 10 }, flags: ['dataDriven'] },
      { id: 'feel', label: 'Feel first: trust my instincts', detail: 'Reputation +1 · team trust −3', effects: { reputation: 1, teamTrust: -3 }, flags: ['instinct'] }
    ] },
  { id: 'd2-promo', act: 2, from: 'sponsor', subject: 'Promo day request', when: (f) => f.sponsors >= 1,
    body: () => 'Our marketing team would like you at a promo day in the city the week before your next race. Photos, a showroom, a few hands to shake.',
    choices: [
      { id: 'promo', label: 'Do the promo day', detail: 'Sponsor morale +15 · +300 AC¢ appearance fee', effects: { sponsorMorale: 15, credits: 300 }, flags: ['sponsorFriendly'] },
      { id: 'focus', label: 'Decline politely: I need to prepare', detail: 'Sponsor morale −10 · team trust +5', effects: { sponsorMorale: -10, teamTrust: 5 }, flags: ['focused'] }
    ] },
  { id: 'd3-ultimatum', act: 2, from: 'principal', subject: 'What can you promise me?', when: (f) => f.races >= 4,
    body: () => 'Before I put more money into your programme, I want to know what I am buying. What will you give me this season?',
    choices: [
      { id: 'clean', label: 'Clean, consistent races', detail: 'Team trust +8', effects: { teamTrust: 8 }, flags: ['cleanPromise'] },
      { id: 'podiums', label: 'Podiums', detail: 'Reputation +2 · team trust −2 (she will hold you to it)', effects: { reputation: 2, teamTrust: -2 }, flags: ['podiumPromise'] },
      { id: 'quiet', label: 'Nothing: the results will talk', detail: 'Press reputation +5', effects: { pressRep: 5 }, flags: ['quietType'] }
    ] },
  { id: 'd4-press', act: 3, from: 'journalist', subject: 'Your rival called you reckless', when: (f) => f.races >= 6,
    body: (f) => `Rhys Calloway, Paddock Wire. ${nem(f)} told us you are "reckless and lucky". Would you like to respond on the record?`,
    choices: [
      { id: 'hit', label: 'Hit back on the record', detail: 'Rival intensity +15 · reputation +1 · unlocks Paddock Wire Media as a sponsor', effects: { rivalIntensity: 15, reputation: 1, pressRep: 5 }, flags: ['mediaStar', 'feudPublic'] },
      { id: 'high', label: 'Take the high road', detail: 'Rival intensity −10 · sponsor morale +5', effects: { rivalIntensity: -10, sponsorMorale: 5 }, flags: ['highRoad'] },
      { id: 'none', label: 'No comment', detail: 'Team trust +2', effects: { teamTrust: 2 } }
    ] },
  { id: 'd5-wager', act: 3, from: 'nemesis', subject: 'A private bet', when: (f) => !!f.nemesis,
    body: (f) => `A message from ${nem(f)}: "Next time we race, loser buys the whole paddock dinner. Unless you are scared."`,
    choices: [
      { id: 'accept', label: 'You are on', detail: 'Rival intensity +20 · reputation +1 · settled at your next race together: the loser pays the paddock dinner (400–2,500 AC¢ by tier)', effects: { rivalIntensity: 20, reputation: 1 }, flags: ['nemesisBet'] },
      { id: 'decline', label: 'Ignore it', detail: 'Rival intensity −5 · team trust +3', effects: { rivalIntensity: -5, teamTrust: 3 } }
    ] },
  { id: 'd6-factory', act: 4, from: 'principal', subject: 'Loyalty or the factory?', when: () => true,
    body: () => 'Mid-season, two offers on the table: the small team that gave you your chance wants a long-term deal; a factory programme wants you in a GT car, or in their Formula / Endurance seat. You cannot take both.',
    choices: [
      { id: 'loyal', label: 'Stay loyal to the small team', detail: 'Team trust +25 · +1,500 AC¢ loyalty bonus · unlocks Albion Heritage Motors', effects: { teamTrust: 25, credits: 1500 }, flags: ['loyal'] },
      { id: 'gt', label: 'Sign the factory GT seat', detail: 'Reputation +3 · +4,000 AC¢ signing fee · team trust −15 · unlocks Vantage Factory Partners', effects: { reputation: 3, credits: 4000, teamTrust: -15 }, flags: ['factorySeat', 'factoryGT'] },
      { id: 'formula', label: 'Chase the Formula / Endurance seat', detail: 'Reputation +3 · +3,000 AC¢ signing fee · team trust −15 · unlocks Vantage Factory Partners', effects: { reputation: 3, credits: 3000, teamTrust: -15 }, flags: ['factorySeat', 'factoryFormula'] }
    ] },
  { id: 'd7-mindset', act: 5, from: 'engineer', subject: 'Title-run mindset', when: () => true,
    body: () => 'Masters season. Before round one I want us agreed on the approach. Do we attack every weekend or bank points and let the others make mistakes?',
    choices: [
      { id: 'attack', label: 'Attack every round', detail: 'Rival intensity +10 · reputation +1', effects: { rivalIntensity: 10, reputation: 1 }, flags: ['attackMode'] },
      { id: 'bank', label: 'Bank points, avoid risks', detail: 'Team trust +5 · sponsor morale +5', effects: { teamTrust: 5, sponsorMorale: 5 }, flags: ['bankMode'] }
    ] }
]
export const dilemmaById = (id: string) => DILEMMAS.find((d) => d.id === id)
export const STORY_FLAG_LABEL: Record<string, string> = {
  dataDriven: 'Data-first driver', instinct: 'Drives on instinct', sponsorFriendly: 'Sponsor-friendly', focused: 'Race-focused', cleanPromise: 'Promised clean races',
  podiumPromise: 'Promised podiums', quietType: 'Lets results talk', mediaStar: 'Media star', feudPublic: 'Public feud', highRoad: 'Took the high road',
  nemesisBet: 'Bet with the nemesis', nemesisBetWon: 'Won the private bet', nemesisBetLost: 'Lost the private bet', nemesisBetOff: 'Private bet called off', loyal: 'Loyal to the small team', factorySeat: 'Factory driver', factoryGT: 'Factory GT seat', factoryFormula: 'Factory Formula / Endurance seat',
  attackMode: 'Attacking title run', bankMode: 'Points-banking title run'
}

// ───────────────────────────── advancing

/** Advance the story from the career's real state: act, new beats (queued as cards) and new dilemmas. Same object back when nothing changed. */
export function advanceStory(st: CareerState, at = new Date().toISOString()): CareerState {
  if (!st.started) return st
  const fresh = !st.story
  const before = storyOf(st)
  const f = storyFacts(st)
  const s: StoryState = { ...before, seen: [...before.seen], pending: [...before.pending], flags: { ...before.flags }, dilemmas: { ...before.dilemmas } }
  s.act = Math.max(s.act, actFor(f)) as ActId
  const seen = new Set(s.seen.map((x) => x.id))
  const newBeats: string[] = []
  for (const b of BEATS) {
    if (seen.has(b.id) || b.act > s.act) continue
    if (!b.when(f, s)) continue
    s.seen.push({ id: b.id, at }); seen.add(b.id); newBeats.push(b.id)
  }
  // catch-up (first load of an older save): earlier beats are recorded, only the latest is shown
  if (fresh) s.pending = newBeats.slice(-1)
  else s.pending = [...s.pending, ...newBeats].slice(-6)
  for (const d of DILEMMAS) {
    if (s.dilemmas[d.id] || d.act > s.act) continue
    if (fresh && d.act < s.act) continue // older acts' dilemmas lapse quietly on catch-up
    if (!d.when(f, s)) continue
    s.dilemmas[d.id] = { at }
  }
  const next = { ...st, story: s }
  return JSON.stringify(before) === JSON.stringify(s) && !fresh ? st : next
}

export class StoryError extends Error {}
/** Answer a dilemma: flags, meters, reputation, credits (ledger, ref story:<id>) and the nemesis' rivalry. */
export function resolveDilemma(st: CareerState, id: string, choiceId: string, tx: (st: CareerState, amount: number, label: string, ref: string) => CareerState, at = new Date().toISOString()): CareerState {
  const d = dilemmaById(id) ?? (() => { throw new StoryError('Unknown story email.') })()
  const s0 = storyOf(st)
  const rec = s0.dilemmas[id]
  if (!rec) throw new StoryError('That story email has not arrived yet.')
  if (rec.choice) throw new StoryError('You have already answered that one.')
  const c = d.choices.find((x) => x.id === choiceId) ?? (() => { throw new StoryError('Pick one of the options.') })()
  const e = c.effects
  const f = storyFacts(st)
  const s: StoryState = { ...s0, flags: { ...s0.flags }, dilemmas: { ...s0.dilemmas, [id]: { ...rec, choice: c.id, resolvedAt: at, racesAt: f.races } },
    meters: { teamTrust: clamp100(s0.meters.teamTrust + (e.teamTrust ?? 0)), sponsorMorale: clamp100(s0.meters.sponsorMorale + (e.sponsorMorale ?? 0)), rivalIntensity: clamp100(s0.meters.rivalIntensity + (e.rivalIntensity ?? 0)), pressRep: clamp100(s0.meters.pressRep + (e.pressRep ?? 0)) } }
  for (const fl of c.flags ?? []) s.flags[fl] = true
  let out: CareerState = { ...st, story: s, reputation: (st.reputation ?? 0) + (e.reputation ?? 0) }
  if (e.rivalIntensity && f.nemesis) out = { ...out, rivalRoster: out.rivalRoster.map((p) => (p.id === f.nemesis!.id ? { ...p, rivalry: clamp100(p.rivalry + e.rivalIntensity!) } : p)) }
  if (e.credits) out = tx(out, e.credits < 0 ? -Math.min(-e.credits, out.credits) : e.credits, `Story: ${d.subject} (${c.label})`, `story:${id}`)
  return out
}
/** Remove a shown beat card from the queue. */
export function dismissStoryBeat(st: CareerState, id: string): CareerState {
  const s = storyOf(st)
  if (!s.pending.includes(id)) return st
  return { ...st, story: { ...s, pending: s.pending.filter((x) => x !== id) } }
}

// ───────────────────────────── views for the UI

export interface BeatView { id: string; act: ActId; chapter: number; chapters: number; title: string; speaker: CastMember; line: string; rival: boolean; seenAt?: string }
export interface DilemmaView { id: string; act: ActId; from: CastMember; subject: string; body: string; choices: DilemmaChoice[]; at: string; choice?: string }
export function castFor(id: CastId, f: StoryFacts, sponsorName?: string): CastMember {
  if (id === 'nemesis') return { id, name: f.nemesis?.name ?? 'Your rival', role: 'Nemesis rival', colour: '#ff2d55', bio: f.nemesis ? `Rivalry ${f.nemesis.rivalry}/100 · head-to-head ${f.nemesis.won}–${f.nemesis.lost}` : 'Not decided yet: the rival roster picks one from real races.' }
  if (id === 'sponsor') return { id, name: sponsorName ?? 'Your sponsor', role: 'Sponsorship manager', colour: '#ffb020', bio: 'Pays the bills, watches the results.' }
  return STORY_CAST[id]
}
export function beatView(st: CareerState, id: string, sponsorName?: string): BeatView | null {
  const b = beatById(id); if (!b) return null
  const f = storyFacts(st), s = storyOf(st)
  const inAct = BEATS.filter((x) => x.act === b.act)
  return { id, act: b.act, chapter: inAct.indexOf(b) + 1, chapters: inAct.length, title: b.title, speaker: castFor(b.speaker, f, sponsorName), line: b.line(f, s), rival: !!b.rival, seenAt: s.seen.find((x) => x.id === id)?.at }
}
export interface ResultBeat {
  id: string
  kind: 'win' | 'podium' | 'battle' | 'promotion' | 'slump' | 'league'
  title: string
  line: string
  at: string
  rival?: string
}
const leagueName = (tier: number) => EVENT_TIERS.find((t) => t.tier === tier)?.name ?? `Tier ${tier}`

/** Result chapters (wins, podiums, rival battles, slumps, league moves). They sit beside the act chapters and never mark the story finished. */
export function storyBeats(st: CareerState): ResultBeat[] {
  const out: ResultBeat[] = []
  let prevTier = 0
  for (const season of st.seasons) {
    if (season.tier !== prevTier) {
      out.push({
        id: `league:${season.id}`,
        kind: prevTier && season.tier > prevTier ? 'promotion' : 'league',
        title: prevTier && season.tier > prevTier ? `Promoted to ${leagueName(season.tier)}` : `${leagueName(season.tier)} season`,
        line: prevTier && season.tier > prevTier
          ? `The ${leagueName(prevTier)} chapter is behind you. ${leagueName(season.tier)} is a different field, and the story carries on from here.`
          : `Season ${season.number} opens in ${leagueName(season.tier)}. What happens next depends on the results.`,
        at: season.startDate
      })
      prevTier = season.tier
    }
    const done = season.rounds.filter((r) => r.status === 'done' && r.result && !r.result.fixture)
    done.forEach((r, i) => {
      const res = r.result!
      const at = r.race?.at ?? r.date
      if (!res.dnf && res.position === 1) out.push({ id: `win:${season.id}:${r.id}`, kind: 'win', title: `Win at ${r.track.name}`, line: `P1 at ${r.track.name} in ${leagueName(season.tier)}. The paddock will remember this one.`, at })
      else if (!res.dnf && res.position <= 3) out.push({ id: `podium:${season.id}:${r.id}`, kind: 'podium', title: `Podium at ${r.track.name}`, line: `P${res.position} at ${r.track.name}. Close enough to the win to matter, and the next round is still open.`, at })
      const me = res.dnf ? 99 : res.position
      const battle = (r.rivalResults ?? []).map((x) => ({ x, name: season.rivals.find((rv) => rv.id === x.id)?.name ?? x.id })).sort((a, b) => Math.abs(a.x.position - me) - Math.abs(b.x.position - me))[0]
      if (battle && Math.abs(battle.x.position - me) <= 1) {
        const ahead = battle.x.position < me
        out.push({ id: `battle:${season.id}:${r.id}:${battle.x.id}`, kind: 'battle', title: `Battle with ${battle.name}`, line: ahead ? `${battle.name} finished just ahead at ${r.track.name}. That fight is not settled.` : `${battle.name} was held off at ${r.track.name}. Expect them again.`, at, rival: battle.name })
      }
      const recent = done.slice(Math.max(0, i - 2), i + 1)
      if (recent.length === 3 && recent.every((x) => x.result!.dnf || x.result!.position >= 6)) {
        out.push({ id: `slump:${season.id}:${r.id}`, kind: 'slump', title: 'A hard run of results', line: `Three difficult rounds in ${leagueName(season.tier)}, the latest at ${r.track.name}. The next result can still turn it.`, at })
      }
    })
  }
  return out
}

export interface StorySummary {
  league: string
  complete: false
  act: ActDef; chapter: number; chapters: number; acts: { act: ActDef; seen: number; total: number; reached: boolean }[]
  cast: CastMember[]; meters: StoryMeters; flags: { id: string; label: string }[]
  recent: BeatView[]; open: DilemmaView[]; answered: DilemmaView[]; pending: BeatView[]; nextHint: string
}
export function storySummary(st: CareerState, sponsorName?: string): StorySummary {
  const s = storyOf(st), f = storyFacts(st)
  const seen = new Set(s.seen.map((x) => x.id))
  const acts = ACTS.map((a) => ({ act: a, seen: BEATS.filter((b) => b.act === a.act && seen.has(b.id)).length, total: BEATS.filter((b) => b.act === a.act).length, reached: a.act <= s.act }))
  const cur = acts[s.act - 1]
  const dv = (id: string): DilemmaView | null => { const d = dilemmaById(id); const r = s.dilemmas[id]; return d && r ? { id, act: d.act, from: castFor(d.from, f, sponsorName), subject: d.subject, body: d.body(f), choices: d.choices, at: r.at, choice: r.choice } : null }
  const all = Object.keys(s.dilemmas).map(dv).filter((x): x is DilemmaView => !!x)
  const nextBeat = BEATS.find((b) => b.act === s.act && !seen.has(b.id))
  const league = EVENT_TIERS.find((t) => t.tier === (f.season?.tier ?? (f.maxTier || 1)))?.name ?? 'Clubman'
  const nextHint = `The story follows your results in ${league} and beyond. It does not finish at a fixed chapter.${nextBeat ? ` Next chapter: ${nextBeat.title}.` : ''}`
  return {
    league, complete: false as const,
    act: cur.act, chapter: cur.seen, chapters: cur.total, acts,
    cast: [STORY_CAST.engineer, STORY_CAST.principal, STORY_CAST.journalist, castFor('nemesis', f)], meters: s.meters,
    flags: Object.keys(s.flags).map((id) => ({ id, label: STORY_FLAG_LABEL[id] ?? id })),
    recent: [...s.seen].reverse().slice(0, 6).map((x) => beatView(st, x.id, sponsorName)).filter((x): x is BeatView => !!x),
    open: all.filter((d) => !d.choice), answered: all.filter((d) => !!d.choice),
    pending: s.pending.map((id) => beatView(st, id, sponsorName)).filter((x): x is BeatView => !!x), nextHint
  }
}
/** Sponsor morale bonus on retainers (real consequence of story choices): ≥ 75 morale = +10%. */
export const SPONSOR_MORALE_BONUS = { threshold: 75, rate: 0.1 } as const
export const moraleRetainerBonus = (st: Pick<CareerState, 'story'>, retainer: number) => (storyOf(st).meters.sponsorMorale >= SPONSOR_MORALE_BONUS.threshold ? Math.round(retainer * SPONSOR_MORALE_BONUS.rate) : 0)
/** Story flag check used by storyline sponsor deals. */
export const hasStoryFlag = (st: Pick<CareerState, 'story'>, flag: string | undefined) => !flag || storyOf(st).flags[flag] === true
