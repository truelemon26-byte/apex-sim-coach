// Career Storyline Chronicle: tracks real career progress, wins, podiums, championship titles,
// promotions, contracts, licences, and key career moments. No soap-opera drama or fictional press feuds.
// Save-compatible with earlier v1.5.36+ saves (old story flags/meters/dilemmas load cleanly without errors).
import { standings, type CareerState, type Season } from './engine'

export type ActId = 1 | 2 | 3 | 4 | 5
export type CastId = 'engineer' | 'principal' | 'journalist' | 'nemesis' | 'sponsor'
export interface CastMember { id: CastId; name: string; role: string; colour: string; bio: string }

export const STORY_CAST: Record<Exclude<CastId, 'nemesis' | 'sponsor'>, CastMember> = {
  engineer: { id: 'engineer', name: 'Race Engineering', role: 'Trackside Desk', colour: '#22d3ee', bio: 'Tracks race progress, pace milestones, and technical progression.' },
  principal: { id: 'principal', name: 'Championship Office', role: 'Sporting & Contracts', colour: '#a78bfa', bio: 'Records promotions, licences, contracts, and title bids.' },
  journalist: { id: 'journalist', name: 'Career Chronicle', role: 'Official Record', colour: '#35f29a', bio: 'Official milestone record of wins, podiums, and championships.' }
}

export interface ActDef { act: ActId; title: string; strap: string; colour: string }
export const ACTS: readonly ActDef[] = [
  { act: 1, title: 'Grassroots Entry', strap: 'First garage, first race start, and your opening podiums and wins.', colour: '#35f29a' },
  { act: 2, title: 'National Contender', strap: 'Upgrading licences, completing seasons, and winning your first title.', colour: '#22d3ee' },
  { act: 3, title: 'International Step-Up', strap: 'European and International promotions, team seats, and multi-win form.', colour: '#60a5fa' },
  { act: 4, title: 'Pro & Factory Programme', strap: 'Pro licences, factory GT/Endurance/Formula contracts, and major title fights.', colour: '#ffb020' },
  { act: 5, title: 'Pinnacle Championship', strap: 'Competing at the pinnacle of motorsport for the World Championship.', colour: '#facc15' }
]
export const actDef = (a: number) => ACTS[Math.max(1, Math.min(5, Math.round(a))) - 1]

export interface StoryMeters { teamTrust: number; sponsorMorale: number; rivalIntensity: number; pressRep: number }
export interface StoryDilemmaRecord { at: string; choice?: string; resolvedAt?: string; racesAt?: number }
export interface StoryState {
  v: 1
  act: ActId
  seen: { id: string; at: string }[]
  pending: string[]
  flags: Record<string, boolean>
  meters: StoryMeters
  dilemmas: Record<string, StoryDilemmaRecord>
  bet?: { rivalId: string; rivalName: string; stake: number; at: string; racesAt?: number; status?: 'open' | 'won' | 'lost' | 'off'; outcome?: 'won' | 'lost' | 'off'; settledAt?: string; roundId?: string; payout?: number }
  migratedFromActs?: boolean
}

export const DEFAULT_METERS: StoryMeters = { teamTrust: 50, sponsorMorale: 50, rivalIntensity: 30, pressRep: 50 }
export const emptyStory = (): StoryState => ({ v: 1, act: 1, seen: [], pending: [], flags: {}, meters: { ...DEFAULT_METERS }, dilemmas: {} })

export function storyOf(st: Pick<CareerState, 'story'>): StoryState {
  const s = st.story
  if (!s || typeof s !== 'object') return emptyStory()
  return {
    v: 1,
    act: ([1, 2, 3, 4, 5].includes(s.act as number) ? s.act : 1) as ActId,
    seen: Array.isArray(s.seen) ? s.seen : [],
    pending: Array.isArray(s.pending) ? s.pending : [],
    flags: s.flags && typeof s.flags === 'object' ? { ...s.flags } : {},
    meters: { ...DEFAULT_METERS, ...(s.meters ?? {}) },
    dilemmas: s.dilemmas && typeof s.dilemmas === 'object' ? { ...s.dilemmas } : {},
    ...(s.bet ? { bet: s.bet } : {}),
    ...(s.migratedFromActs ? { migratedFromActs: s.migratedFromActs } : {})
  }
}

export interface StoryFacts {
  races: number
  wins: number
  podiums: number
  titles: number
  cleanRaces: number
  licences: number
  maxLicenceGrade: number
  cars: number
  hasGarage: boolean
  sponsors: number
  tryoutDone: boolean
  cupInvited: boolean
  hasAcademy: boolean
  hasManager: boolean
  hasReserve: boolean
  nemesis: { id: string; name: string; rivalry: number; meetings: number; won: number; lost: number } | null
  last: { roundId: string; position: number; dnf: boolean; clean: boolean; series: string; track: string } | null
  season: { id: string; tier: number; rounds: number; roundsDone: number; position: number; done: boolean; series: string } | null
  lastDoneSeason: { id: string; tier: number; position: number; series: string } | null
}

function seasonPosition(s: Season): number {
  const idx = standings(s).findIndex((x) => x.id === 'me')
  return idx >= 0 ? idx + 1 : 99
}

export function storyFacts(st: CareerState): StoryFacts {
  const doneSeasons = st.seasons.filter((s) => s.done)
  const titles = doneSeasons.filter((s) => (s.finalPosition ?? seasonPosition(s)) === 1).length
  const cur = st.seasons.find((s) => s.id === st.currentSeason) ?? st.seasons.at(-1) ?? null
  const lastDone = doneSeasons.at(-1) ?? null
  const doneRounds = st.seasons.flatMap((s) => s.rounds.filter((r) => r.status === 'done' && r.result && !r.result.fixture).map((r) => ({ s, r })))
  const lastEntry = doneRounds.at(-1)
  const nem = [...(st.rivalRoster ?? [])].filter((r) => r.meetings > 0).sort((a, b) => b.rivalry - a.rivalry)[0] ?? null
  const maxLicenceGrade = st.licences.includes('international') ? 4 : st.licences.includes('national') ? 3 : st.licences.includes('club') ? 2 : st.licences.length ? 1 : 0
  return {
    races: st.stats.races,
    wins: st.stats.wins,
    podiums: st.stats.podiums,
    titles,
    cleanRaces: st.stats.cleanRaces,
    licences: st.licences.length,
    maxLicenceGrade,
    cars: st.cars.length,
    hasGarage: !!st.garage,
    sponsors: st.sponsors.length,
    tryoutDone: st.tryout?.status === 'done' || !!st.tryout?.result,
    cupInvited: !!st.cup,
    hasAcademy: !!st.funding?.academy,
    hasManager: !!st.funding?.managerId,
    hasReserve: !!st.funding?.reserveRole,
    nemesis: nem ? { id: nem.id, name: nem.name, rivalry: nem.rivalry, meetings: nem.meetings, won: nem.h2h?.won ?? 0, lost: nem.h2h?.lost ?? 0 } : null,
    last: lastEntry ? { roundId: lastEntry.r.id, position: lastEntry.r.result!.position, dnf: !!lastEntry.r.result!.dnf, clean: !!lastEntry.r.result!.clean, series: lastEntry.s.series, track: lastEntry.r.track.name } : null,
    season: cur ? { id: cur.id, tier: cur.tier, rounds: cur.rounds.length, roundsDone: cur.rounds.filter((r) => r.status === 'done').length, position: seasonPosition(cur), done: cur.done, series: cur.series } : null,
    lastDoneSeason: lastDone ? { id: lastDone.id, tier: lastDone.tier, position: lastDone.finalPosition ?? seasonPosition(lastDone), series: lastDone.series } : null
  }
}

export function actFor(f: StoryFacts): ActId {
  if (f.maxLicenceGrade >= 4 || (f.season && ['f1', 'endurance'].includes(f.season.series))) return 5
  if (f.maxLicenceGrade >= 3 || (f.season && ['f2', 'f3', 'gt3', 'lmp2'].includes(f.season.series))) return 4
  if (f.titles >= 1 || f.wins >= 5 || f.hasAcademy) return 3
  if (f.maxLicenceGrade >= 2 || f.races >= 4 || !!f.lastDoneSeason) return 2
  return 1
}

export interface BeatDef {
  id: string
  act: ActId
  title: string
  speaker: CastId
  rival?: boolean
  when: (f: StoryFacts, s: StoryState) => boolean
  line: (f: StoryFacts, s: StoryState) => string
}

/** Streamlined career milestones only: progress, wins, podiums, titles, promotions, licences & contracts. */
export const BEATS: readonly BeatDef[] = [
  { id: 'm-start', act: 1, title: 'Career Underway', speaker: 'engineer', when: (f) => f.hasGarage || f.tryoutDone, line: () => 'Garage secured and career officially underway. Complete your opening laps and build your record.' },
  { id: 'm-first-race', act: 1, title: 'First Race Start', speaker: 'journalist', when: (f) => f.races >= 1, line: (f) => `First competitive race completed${f.last ? ` at ${f.last.track} (P${f.last.position})` : ''}. Every career starts on the grid.` },
  { id: 'm-first-podium', act: 1, title: 'First Podium', speaker: 'journalist', when: (f) => f.podiums >= 1, line: (f) => `First career podium achieved (${f.podiums} total). Your pace is starting to show in the standings.` },
  { id: 'm-first-win', act: 1, title: 'Maiden Victory', speaker: 'journalist', when: (f) => f.wins >= 1, line: (f) => `First chequered flag in P1${f.last ? ` at ${f.last.track}` : ''}. A defining breakthrough milestone.` },
  { id: 'm-club-licence', act: 2, title: 'Competition Licence Upgraded', speaker: 'principal', when: (f) => f.maxLicenceGrade >= 2, line: () => 'Upgraded to Club Competition Licence (FIA Grade C equivalent), opening higher national & junior formula tiers.' },
  { id: 'm-first-season', act: 2, title: 'First Full Season Completed', speaker: 'principal', when: (f) => !!f.lastDoneSeason, line: (f) => `Completed your championship campaign in P${f.lastDoneSeason?.position ?? 1}. Promotions and offers now follow your final standing.` },
  { id: 'm-first-title', act: 3, title: 'Championship Title', speaker: 'journalist', when: (f) => f.titles >= 1, line: (f) => `Crowned champion (${f.titles} title${f.titles > 1 ? 's' : ''} won). A landmark step up the motorsport ladder.` },
  { id: 'm-five-wins', act: 3, title: 'Five Career Wins', speaker: 'journalist', when: (f) => f.wins >= 5, line: (f) => `${f.wins} career victories recorded with ${f.podiums} podiums across ${f.races} starts.` },
  { id: 'm-academy', act: 3, title: 'Academy & Contract Backing', speaker: 'principal', when: (f) => f.hasAcademy || f.hasReserve, line: () => 'Secured formal programme backing — season budget support, simulator duties, and priority pathways are active.' },
  { id: 'm-national-licence', act: 4, title: 'Pro / National Licence Earned', speaker: 'principal', when: (f) => f.maxLicenceGrade >= 3, line: () => 'Earned FIA Grade B equivalent licence — eligible for GT3, LMP2, Formula 3, and Formula 2 contracts.' },
  { id: 'm-ten-wins', act: 4, title: 'Double-Digit Victories', speaker: 'journalist', when: (f) => f.wins >= 10, line: (f) => `Reached ${f.wins} race wins. Established front-runner status across the paddock.` },
  { id: 'm-pinnacle', act: 5, title: 'Pinnacle Entry', speaker: 'principal', when: (f) => f.maxLicenceGrade >= 4, line: () => 'Reached FIA Grade A / Super Licence pinnacle tier — eligible for Formula 1, 24h Le Mans Hypercar, and WRC Rally1.' },
  { id: 'm-world-title', act: 5, title: 'Pinnacle World Champion', speaker: 'journalist', when: (f) => f.maxLicenceGrade >= 4 && f.titles >= 2, line: (f) => `Won the championship at the highest level (${f.titles} career titles, ${f.wins} wins). Hall of Fame legacy secured.` }
]

export const beatById = (id: string) => BEATS.find((b) => b.id === id)

export interface DilemmaChoice { id: string; label: string; blurb: string; detail?: string; effects: Record<string, number | undefined>; setFlag?: string; flags?: string[] }
export interface DilemmaDef { id: string; act: ActId; from: CastId; subject: string; body: (f: StoryFacts) => string; choices: DilemmaChoice[]; when: (f: StoryFacts, s: StoryState) => boolean }

/** Soap-opera dilemmas removed per storyline overhaul; kept empty for save/API compatibility. */
export const DILEMMAS: readonly DilemmaDef[] = []
export const dilemmaById = (id: string) => DILEMMAS.find((d) => d.id === id)
export const STORY_FLAG_LABEL: Record<string, string> = {
  dataDriven: 'Clean-racing telemetry record (3+ clean races)',
  mediaStar: 'Proven race winner (3+ career wins)',
  loyal: 'Full championship season completed',
  factorySeat: 'Pro / National licence & factory tier reached'
}

export function advanceStory(st: CareerState, at = new Date().toISOString()): CareerState {
  if (!st.started) return st
  const before = storyOf(st)
  const f = storyFacts(st)
  const nextAct = Math.max(before.act, actFor(f)) as ActId
  const seenIds = new Set(before.seen.map((x) => x.id))
  const seen = [...before.seen]
  const pending = [...before.pending]
  let fresh = false
  for (const b of BEATS) {
    if (!seenIds.has(b.id) && b.when(f, before)) {
      seen.push({ id: b.id, at })
      pending.push(b.id)
      seenIds.add(b.id)
      fresh = true
    }
  }
  const flags = { ...before.flags }
  if (f.cleanRaces >= 3) flags.dataDriven = true
  if (f.wins >= 3) flags.mediaStar = true
  if (f.lastDoneSeason) flags.loyal = true
  if (f.maxLicenceGrade >= 3) flags.factorySeat = true
  const s: StoryState = { ...before, act: nextAct, seen, pending, flags }
  return JSON.stringify(before) === JSON.stringify(s) && !fresh ? st : { ...st, story: s }
}

export class StoryError extends Error {}

export function resolveDilemma(st: CareerState, _id: string, _choiceId: string, _tx: (st: CareerState, amount: number, label: string, ref: string) => CareerState, _at = new Date().toISOString()): CareerState {
  return st
}

export function dismissStoryBeat(st: CareerState, id: string): CareerState {
  const s = storyOf(st)
  if (!s.pending.includes(id)) return st
  return { ...st, story: { ...s, pending: s.pending.filter((x) => x !== id) } }
}

export interface BeatView { id: string; act: ActId; chapter: number; chapters: number; title: string; speaker: CastMember; line: string; rival: boolean; seenAt?: string }
export interface DilemmaView { id: string; act: ActId; from: CastMember; subject: string; body: string; choices: DilemmaChoice[]; at: string; choice?: string }

export function castFor(id: CastId, _f: StoryFacts, sponsorName?: string): CastMember {
  if (id === 'sponsor') return { id, name: sponsorName ?? 'Sponsor', role: 'Partner', colour: '#ffb020', bio: 'Commercial partner.' }
  if (id === 'nemesis') return { id, name: 'Championship Rival', role: 'Competitor', colour: '#ff2d55', bio: 'Direct rival in the standings.' }
  return STORY_CAST[id]
}

export function beatView(st: CareerState, id: string, sponsorName?: string): BeatView | null {
  const b = beatById(id)
  if (!b) return null
  const s = storyOf(st)
  const f = storyFacts(st)
  const inAct = BEATS.filter((x) => x.act === b.act)
  return { id, act: b.act, chapter: inAct.indexOf(b) + 1, chapters: inAct.length, title: b.title, speaker: castFor(b.speaker, f, sponsorName), line: b.line(f, s), rival: !!b.rival, seenAt: s.seen.find((x) => x.id === id)?.at }
}

export interface ResultBeat { id: string; kind?: string; title: string; speaker: CastMember; line: string; rival: boolean }
export function storyBeats(st: CareerState): ResultBeat[] {
  const s = storyOf(st)
  const out: ResultBeat[] = []
  for (const id of s.pending) {
    const v = beatView(st, id)
    if (v) out.push({ id: v.id, title: v.title, speaker: v.speaker, line: v.line, rival: v.rival })
  }
  return out
}

export interface StorySummary {
  act: ActDef
  acts: readonly ActDef[]
  chapter: number
  chapters: number
  cast: CastMember[]
  seen: BeatView[]
  pending: BeatView[]
  open: DilemmaView[]
  answered: DilemmaView[]
  dilemmas: DilemmaView[]
  openDilemmas: DilemmaView[]
  meters: StoryMeters
  flags: { id: string; label: string }[]
  facts: StoryFacts
  league?: string
  complete?: boolean
  nextHint?: string
}

export function storySummary(st: CareerState, sponsorName?: string): StorySummary {
  const s = storyOf(st)
  const f = storyFacts(st)
  const seen = s.seen.map((x) => beatView(st, x.id, sponsorName)).filter((x): x is BeatView => !!x)
  const pending = s.pending.map((id) => beatView(st, id, sponsorName)).filter((x): x is BeatView => !!x)
  const inAct = BEATS.filter((b) => b.act === s.act)
  const seenInAct = seen.filter((b) => b.act === s.act).length
  return {
    act: actDef(s.act),
    acts: ACTS,
    chapter: Math.max(1, seenInAct),
    chapters: Math.max(1, inAct.length),
    cast: Object.values(STORY_CAST),
    seen,
    pending,
    open: [],
    answered: [],
    dilemmas: [],
    openDilemmas: [],
    meters: s.meters,
    flags: [],
    facts: f,
    league: f.season?.series ?? 'clubman',
    complete: false,
    nextHint: 'Continue racing to unlock your next career milestone.'
  }
}

export const SPONSOR_MORALE_BONUS = { threshold: 75, rate: 0.1 } as const
export const moraleRetainerBonus = (st: Pick<CareerState, 'story'>, retainer: number) => (storyOf(st).meters.sponsorMorale >= SPONSOR_MORALE_BONUS.threshold ? Math.round(retainer * SPONSOR_MORALE_BONUS.rate) : 0)
export const hasStoryFlag = (st: Pick<CareerState, 'story'>, flag: string | undefined) => !flag || storyOf(st).flags[flag] === true
