// Trophies and unlockables (v1.4.1). Every rule reads real career events only: settled (non-fixture)
// rounds, season finishes, licences bought, garage/cars owned and prize money from the ledger. Fixture
// rounds are never settled for points or stats (see settleRound), fixture credits carry ref 'fixture'
// and are excluded here, so screenshot data can't unlock anything.
import { LICENCES, LIVERIES, RACEWEAR, type LicenceId } from './catalog'
import { challengeFacts } from './rivals'
import { CareerError, type CareerState, type Round, type Season } from './engine'
import { COLLECTIBLES, rareFacts, type CollectibleRarity, type RareFacts } from './collectibles'

export type UnlockKind = 'trophy' | 'livery' | 'racewear' | 'decor' | 'badge' | 'title' | 'theme' | 'collectible'
export type TrophyTier = 'bronze' | 'silver' | 'gold' | 'championship' | 'special'
export const UNLOCK_KIND_LABEL: Record<UnlockKind, string> = { trophy: 'Trophy', livery: 'Livery', racewear: 'Racewear', decor: 'Garage décor', badge: 'Car badge', title: 'Driver title', theme: 'Garage theme', collectible: 'Rare collectible' }

export interface CareerFacts {
  started: boolean; races: number; wins: number; podiums: number; cleanRaces: number; bestCleanStreak: number; rallyStages: number; rallyWins: number
  seasonsFinished: number; titles: number; rallyTitles: number; topTierTitles: number; perfectSeasons: number; cleanSeasons: number; seriesRaced: number
  licences: LicenceId[]; garageTier: 'none' | 'lockup' | 'unit' | 'workshop' | 'compound'; carsOwned: number; maxStage: number; prizeMoney: number; highForceRaces: number
  /** v1.4.2 rival challenges (real results only) */
  challengesWon?: number; rivalsBeaten?: number; bestVsOneRival?: number; cosmeticStakesWon?: number
  /** v1.5.40 rare collectibles (collectibles.ts): wet/night wins, streaks, Grand Slams, tier titles, nemesis bet */
  rare?: RareFacts
}

const realRounds = (s: Season) => s.rounds.filter((r): r is Round & { result: NonNullable<Round['result']> } => r.status === 'done' && !!r.result && !r.result.fixture)

/** Facts derived only from real career events. */
export function careerFacts(st: CareerState): CareerFacts {
  const rounds = st.seasons.flatMap((s) => realRounds(s).map((r) => ({ s, r })))
  rounds.sort((a, b) => (a.r.date < b.r.date ? -1 : a.r.date > b.r.date ? 1 : 0))
  let streak = 0, best = 0
  for (const { r } of rounds) { if (r.result.clean === false) streak = 0; else if (r.result.clean) { streak++; best = Math.max(best, streak) } }
  const finished = st.seasons.filter((s) => s.done && realRounds(s).length > 0)
  const title = (s: Season) => s.finalPosition === 1
  const stageNo = (x: string) => ['street', 'stage1', 'stage2', 'race'].indexOf(x)
  return {
    started: st.started,
    races: st.stats.races, wins: st.stats.wins, podiums: st.stats.podiums, cleanRaces: st.stats.cleanRaces, bestCleanStreak: best, rallyStages: st.stats.rallyStages,
    rallyWins: rounds.filter(({ s, r }) => s.series === 'rally' && r.result.position === 1).length,
    seasonsFinished: finished.length,
    titles: finished.filter(title).length,
    rallyTitles: finished.filter((s) => title(s) && s.series === 'rally').length,
    topTierTitles: finished.filter((s) => title(s) && s.tier === 4).length,
    perfectSeasons: finished.filter((s) => s.rounds.length > 0 && s.rounds.every((r) => r.status === 'done' && r.result && !r.result.fixture && r.result.position === 1)).length,
    cleanSeasons: finished.filter((s) => s.rounds.length > 0 && s.rounds.every((r) => r.status === 'done' && r.result && !r.result.fixture && r.result.clean === true)).length,
    seriesRaced: new Set(rounds.map(({ s }) => s.series)).size,
    licences: st.licences,
    garageTier: st.garage?.tier ?? 'none',
    carsOwned: st.cars.length,
    maxStage: Math.max(0, ...st.cars.map((c) => stageNo(c.stage))),
    prizeMoney: st.ledger.filter((e) => e.kind === 'prize' && e.amount > 0 && e.ref !== 'fixture').reduce((a, e) => a + e.amount, 0),
    highForceRaces: rounds.filter(({ r }) => /high\s*force/i.test(r.track.name)).length,
    ...(() => { const c = challengeFacts(st); return { challengesWon: c.challengesWon, rivalsBeaten: c.rivalsBeaten, bestVsOneRival: c.bestVsOneRival, cosmeticStakesWon: c.cosmeticStakesWon } })(),
    rare: rareFacts(st)
  }
}

export interface Progress { have: number; need: number }
export interface UnlockDef {
  id: string; kind: UnlockKind; name: string; detail: string; hint: string
  tier?: TrophyTier
  /** v1.5.40 rare collectibles: Rare / Epic / Legendary */
  rarity?: CollectibleRarity
  /** catalogue item this grants: a LIVERIES id, a RACEWEAR id, else a cosmetic id */
  grants?: string
  /** palette for drawing (badges, décor, themes) */
  colour: string
  progress: (f: CareerFacts) => Progress
}
const n = (have: number, need: number): Progress => ({ have: Math.min(have, need), need })
const has = (ok: boolean): Progress => ({ have: ok ? 1 : 0, need: 1 })
const lic = (f: CareerFacts, id: LicenceId) => has(f.licences.includes(id))
const GT = { none: 0, lockup: 1, unit: 2, workshop: 3, compound: 4 }

export const UNLOCKS: UnlockDef[] = [
  // ── trophies
  { id: 'tr-first-race', kind: 'trophy', tier: 'bronze', name: 'Lights Out', detail: 'Finish your first career race.', hint: 'Settle a race or rally round.', colour: '#cd7f32', progress: (f) => n(f.races, 1) },
  { id: 'tr-first-podium', kind: 'trophy', tier: 'bronze', name: 'Champagne Moment', detail: 'Finish on the podium (vs pace targets).', hint: 'Finish a round in the top 3.', colour: '#cd7f32', progress: (f) => n(f.podiums, 1) },
  { id: 'tr-clean-3', kind: 'trophy', tier: 'bronze', name: 'Clean Hands', detail: '3 races with no incidents.', hint: 'Finish races without incidents.', colour: '#cd7f32', progress: (f) => n(f.cleanRaces, 3) },
  { id: 'tr-licence', kind: 'trophy', tier: 'bronze', name: 'Card Carrier', detail: 'Earn a Club licence (circuit or rally).', hint: 'Meet the requirements and buy the Club or Rally Club licence.', colour: '#cd7f32', progress: (f) => has(f.licences.includes('club') || f.licences.includes('rally-club')) },
  { id: 'tr-first-win', kind: 'trophy', tier: 'silver', name: 'Top Step', detail: 'Win a round (vs pace targets).', hint: 'Finish P1 in a round.', colour: '#c0c6d4', progress: (f) => n(f.wins, 1) },
  { id: 'tr-podium-5', kind: 'trophy', tier: 'silver', name: 'Podium Regular', detail: '5 podium finishes.', hint: 'Keep finishing top 3.', colour: '#c0c6d4', progress: (f) => n(f.podiums, 5) },
  { id: 'tr-clean-streak-5', kind: 'trophy', tier: 'silver', name: 'Five Clean in a Row', detail: '5 consecutive incident-free races.', hint: 'An incident resets the streak.', colour: '#c0c6d4', progress: (f) => n(f.bestCleanStreak, 5) },
  { id: 'tr-two-series', kind: 'trophy', tier: 'silver', name: 'Versatile', detail: 'Finish races in 2 different series.', hint: 'Race in a second series.', colour: '#c0c6d4', progress: (f) => n(f.seriesRaced, 2) },
  { id: 'tr-wins-5', kind: 'trophy', tier: 'gold', name: 'Serial Winner', detail: '5 round wins.', hint: 'Win more rounds.', colour: '#ffd23f', progress: (f) => n(f.wins, 5) },
  { id: 'tr-races-25', kind: 'trophy', tier: 'gold', name: 'Quarter Century', detail: '25 career races.', hint: 'Keep racing.', colour: '#ffd23f', progress: (f) => n(f.races, 25) },
  { id: 'tr-prize-50k', kind: 'trophy', tier: 'gold', name: 'Prize Fund', detail: 'Earn 50,000 AC¢ in prize money.', hint: 'Prize money from results and championships.', colour: '#ffd23f', progress: (f) => n(Math.round(f.prizeMoney), 50000) },
  { id: 'tr-title', kind: 'trophy', tier: 'championship', name: 'Champion', detail: 'Win a championship.', hint: 'Finish a season P1 in the standings.', colour: '#ffb020', progress: (f) => n(f.titles, 1) },
  { id: 'tr-titles-3', kind: 'trophy', tier: 'championship', name: 'Dynasty', detail: 'Win 3 championships.', hint: 'Win more titles.', colour: '#ffb020', progress: (f) => n(f.titles, 3) },
  { id: 'tr-rally-title', kind: 'trophy', tier: 'championship', name: 'Rally Champion', detail: 'Win a rally championship.', hint: 'Win a Gravel & Tarmac Rally Trophy season.', colour: '#ffb020', progress: (f) => n(f.rallyTitles, 1) },
  { id: 'tr-top-tier-title', kind: 'trophy', tier: 'championship', name: 'Top of the Ladder', detail: 'Win a tier 4 championship.', hint: 'Win a season at the highest event tier.', colour: '#ffb020', progress: (f) => n(f.topTierTitles, 1) },
  { id: 'tr-perfect-season', kind: 'trophy', tier: 'special', name: 'Perfect Season', detail: 'Win every round of a season.', hint: 'P1 in every round of one season.', colour: '#a78bfa', progress: (f) => n(f.perfectSeasons, 1) },
  { id: 'tr-clean-season', kind: 'trophy', tier: 'special', name: 'Spotless Season', detail: 'A full season without a single incident.', hint: 'Every round of a season incident-free.', colour: '#a78bfa', progress: (f) => n(f.cleanSeasons, 1) },
  { id: 'tr-high-force', kind: 'trophy', tier: 'special', name: 'Dale Runner', detail: 'Race at High Force.', hint: 'Settle a round at High Force (Hotel or Langdon Beck).', colour: '#a78bfa', progress: (f) => n(f.highForceRaces, 1) },
  { id: 'tr-international', kind: 'trophy', tier: 'special', name: 'Passport Stamped', detail: 'Earn the International licence.', hint: 'The top circuit licence.', colour: '#a78bfa', progress: (f) => lic(f, 'international') },
  // ── liveries
  { id: 'ul-lv-first-win', kind: 'livery', grants: 'lv-first-win', name: 'First Win Gold livery', detail: 'Gold stripes to mark your first win.', hint: 'Win a round.', colour: '#c9a227', progress: (f) => n(f.wins, 1) },
  { id: 'ul-lv-clean', kind: 'livery', grants: 'lv-clean-sheet', name: 'Clean Sheet livery', detail: 'For drivers who bring it home in one piece.', hint: '5 incident-free races.', colour: '#35f29a', progress: (f) => n(f.cleanRaces, 5) },
  { id: 'ul-lv-champion', kind: 'livery', grants: 'lv-champion', name: 'Champion Chequer livery', detail: 'Black and gold, champions only.', hint: 'Win a championship.', colour: '#c9a227', progress: (f) => n(f.titles, 1) },
  { id: 'ul-lv-stage', kind: 'livery', grants: 'lv-stage-master', name: 'Stage Master livery', detail: 'Rally colours.', hint: 'Complete 20 rally stages.', colour: '#ffb020', progress: (f) => n(f.rallyStages, 20) },
  // ── racewear
  { id: 'ul-s-podium', kind: 'racewear', grants: 's-white-team', name: 'Team overalls — white', detail: 'White 3D team overalls for your driver.', hint: '3 podium finishes.', colour: '#c0c6d4', progress: (f) => n(f.podiums, 3) },
  { id: 'ul-g-clean', kind: 'racewear', grants: 'g-trueforce', name: 'TRUEFORCE strapped gloves', detail: '3D strapped race gloves for your driver.', hint: '10 incident-free races.', colour: '#35f29a', progress: (f) => n(f.cleanRaces, 10) },
  { id: 'ul-b-veteran', kind: 'racewear', grants: 'b-purple-sparco', name: 'Sparco race boots — purple', detail: '3D purple Sparco boots for your driver.', hint: '15 career races.', colour: '#5b1e4f', progress: (f) => n(f.races, 15) },
  // ── garage décor
  { id: 'dc-trophy-shelf', kind: 'decor', name: 'Trophy shelf', detail: 'A lit shelf on the garage wall for your silverware.', hint: 'Finish on the podium.', colour: '#ffd23f', progress: (f) => n(f.podiums, 1) },
  { id: 'dc-neon', kind: 'decor', name: 'Neon "APEX" sign', detail: 'Pink neon over the bays.', hint: '3 round wins.', colour: '#ff2d55', progress: (f) => n(f.wins, 3) },
  { id: 'dc-tool-wall', kind: 'decor', name: 'Tool wall', detail: 'A pegboard of tools.', hint: 'Upgrade a car to Stage 2.', colour: '#9aa3b5', progress: (f) => n(f.maxStage, 2) },
  { id: 'dc-chequer-floor', kind: 'decor', name: 'Chequered floor', detail: 'Black-and-white tiles under the cars.', hint: 'Win a championship.', colour: '#f2f2f2', progress: (f) => n(f.titles, 1) },
  // ── car badges (original Apex roundels, no manufacturer marks)
  { id: 'bd-rookie', kind: 'badge', name: 'Rookie roundel', detail: 'Yellow rookie roundel.', hint: 'Finish your first race.', colour: '#ffd23f', progress: (f) => n(f.races, 1) },
  { id: 'bd-clean', kind: 'badge', name: 'Clean racer roundel', detail: 'Green roundel.', hint: '5 incident-free races.', colour: '#35f29a', progress: (f) => n(f.cleanRaces, 5) },
  { id: 'bd-national', kind: 'badge', name: 'National roundel', detail: 'Blue roundel.', hint: 'Earn the National licence.', colour: '#3b82f6', progress: (f) => lic(f, 'national') },
  { id: 'bd-champion', kind: 'badge', name: 'Champion roundel', detail: 'Gold laurel roundel.', hint: 'Win a championship.', colour: '#c9a227', progress: (f) => n(f.titles, 1) },
  // ── titles
  // v1.4.2 rival challenges — earned only from real (non-FIXTURE) AC results
  { id: 'tr-rival-first', kind: 'trophy', tier: 'bronze', name: 'Called Out', detail: 'Win your first rival challenge.', hint: 'Accept a rival challenge and win it in Assetto Corsa.', colour: '#cd7f32', progress: (f) => n(f.challengesWon ?? 0, 1) },
  { id: 'tr-rival-5', kind: 'trophy', tier: 'silver', name: 'Answering Back', detail: 'Win 5 rival challenges.', hint: 'Keep winning challenges.', colour: '#c0c6d4', progress: (f) => n(f.challengesWon ?? 0, 5) },
  { id: 'tr-rival-nemesis', kind: 'trophy', tier: 'gold', name: 'Nemesis Settled', detail: 'Beat the same rival in 3 challenges.', hint: 'Rivalries grow — beat one rival three times.', colour: '#ffd23f', progress: (f) => n(f.bestVsOneRival ?? 0, 3) },
  { id: 'tr-rival-field', kind: 'trophy', tier: 'special', name: 'Nobody Left to Ask', detail: 'Beat 5 different rivals in challenges.', hint: 'Win challenges against different rivals.', colour: '#b48cff', progress: (f) => n(f.rivalsBeaten ?? 0, 5) },
  { id: 'ti-giant-killer', kind: 'title', name: '"Giant Killer"', detail: 'Shown under your name.', hint: 'Win a rival challenge staked for this title.', colour: '#ff7a59', progress: (f) => n(f.cosmeticStakesWon ?? 0, 1) },
  { id: 'ti-rookie', kind: 'title', name: '"The Rookie"', detail: 'Shown under your name.', hint: 'Start your career.', colour: '#9aa3b5', progress: (f) => has(f.started) },
  { id: 'ti-podium', kind: 'title', name: '"Podium Regular"', detail: 'Shown under your name.', hint: '5 podium finishes.', colour: '#c0c6d4', progress: (f) => n(f.podiums, 5) },
  { id: 'ti-clean', kind: 'title', name: '"Clean Operator"', detail: 'Shown under your name.', hint: '10 incident-free races.', colour: '#35f29a', progress: (f) => n(f.cleanRaces, 10) },
  { id: 'ti-rally-ace', kind: 'title', name: '"Rally Ace"', detail: 'Shown under your name.', hint: '3 rally round wins.', colour: '#ffb020', progress: (f) => n(f.rallyWins, 3) },
  { id: 'ti-champion', kind: 'title', name: '"Champion"', detail: 'Shown under your name.', hint: 'Win a championship.', colour: '#c9a227', progress: (f) => n(f.titles, 1) },
  // ── garage themes
  { id: 'th-midnight', kind: 'theme', name: 'Midnight garage', detail: 'Deep blue walls and cyan strip lights.', hint: 'Move up to the Industrial unit.', colour: '#22d3ee', progress: (f) => n(GT[f.garageTier], 2) },
  { id: 'th-paddock', kind: 'theme', name: 'Paddock red', detail: 'Team-red walls and warm lights.', hint: '3 round wins.', colour: '#ff2d55', progress: (f) => n(f.wins, 3) },
  { id: 'th-gold', kind: 'theme', name: 'Champion gold', detail: 'Black and gold walls.', hint: 'Win a championship.', colour: '#c9a227', progress: (f) => n(f.titles, 1) },
  // ── v1.5.40 rare collectibles (Collectibles Room): Liam's Meshy figures, each behind a rare real-career milestone
  ...COLLECTIBLES.map((c): UnlockDef => ({ id: c.id, kind: 'collectible', rarity: c.rarity, name: c.name, detail: c.rule, hint: c.rule, colour: c.colour, progress: c.progress }))
]
export const unlockById = (id: string) => UNLOCKS.find((u) => u.id === id)
export const isUnlocked = (st: CareerState, id: string) => st.unlocked.some((u) => u.id === id)
export const unlockDone = (p: Progress) => p.have >= p.need

/** Ids that are met by the facts but not yet recorded. */
export function pendingUnlocks(st: CareerState, facts = careerFacts(st)): UnlockDef[] {
  return UNLOCKS.filter((u) => !isUnlocked(st, u.id) && unlockDone(u.progress(facts)))
}

/** Records newly earned unlocks, grants catalogue items (liveries, racewear) and writes news. */
export function applyUnlocks(st: CareerState, at = new Date().toISOString()): { state: CareerState; fresh: UnlockDef[] } {
  if (!st.started) return { state: st, fresh: [] }
  const fresh = pendingUnlocks(st)
  if (!fresh.length) return { state: st, fresh }
  let s: CareerState = { ...st, unlocked: [...st.unlocked, ...fresh.map((u) => ({ id: u.id, at }))] }
  for (const u of fresh) {
    if (u.kind === 'livery' && u.grants && LIVERIES.some((l) => l.id === u.grants) && !s.liveries.includes(u.grants)) s = { ...s, liveries: [...s.liveries, u.grants] }
    if (u.kind === 'racewear' && u.grants && RACEWEAR.some((w) => w.id === u.grants) && !s.wardrobe.includes(u.grants)) s = { ...s, wardrobe: [...s.wardrobe, u.grants] }
  }
  const id = `n${(s.seq + 1).toString(36)}`
  s = { ...s, seq: s.seq + 1, news: [{ id, at, kind: 'info' as const, text: `Unlocked: ${fresh.map((u) => u.name).join(', ')}.` }, ...s.news].slice(0, 200) }
  return { state: s, fresh }
}

/** Equip a title, badge or theme (null to clear), or toggle a décor item. Only earned items can be used. */
export function setCosmetic(st: CareerState, slot: 'title' | 'badge' | 'theme' | 'decor', id: string | null): CareerState {
  if (id) {
    const u = unlockById(id)
    if (!u || u.kind !== slot) throw new CareerError('Unknown item.')
    if (!isUnlocked(st, id)) throw new CareerError(`Locked: ${u.hint}`)
  }
  if (slot === 'decor') {
    if (!id) return { ...st, cosmetics: { ...st.cosmetics, decor: [] } }
    const on = st.cosmetics.decor.includes(id)
    return { ...st, cosmetics: { ...st.cosmetics, decor: on ? st.cosmetics.decor.filter((d) => d !== id) : [...st.cosmetics.decor, id] } }
  }
  return { ...st, cosmetics: { ...st.cosmetics, [slot]: id } }
}

export const TROPHY_TIERS: TrophyTier[] = ['bronze', 'silver', 'gold', 'championship', 'special']
export const TROPHY_TIER_LABEL: Record<TrophyTier, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', championship: 'Championship', special: 'Special' }
export const TROPHY_COLOUR: Record<TrophyTier, string> = { bronze: '#cd7f32', silver: '#c0c6d4', gold: '#ffd23f', championship: '#ffb020', special: '#a78bfa' }
export const LICENCE_IDS = LICENCES.map((l) => l.id)
