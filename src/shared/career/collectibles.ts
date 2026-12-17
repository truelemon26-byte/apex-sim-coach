// v1.5.40 Collectibles Room: Liam's ten Meshy figures are rare career achievements. Each one unlocks from a genuinely
// rare milestone read only from real career records (settled, non-FIXTURE rounds, finished seasons, the storyline's
// nemesis bet). Nothing is fabricated and nothing is stored apart from the unlock itself, which lives in the career's
// own state (st.unlocked), so it never carries over to another save slot or a new career.
// Models: full-detail meshopt GLBs bundled in resources/collectibles (every Meshy triangle kept, 2048² maps),
// served by the main process as apexcollectible://models/<file>.glb. Stills: assets/trophies/<file>.webp.
import type { CareerState, Round, Season } from './engine'
import type { CareerFacts, Progress } from './unlocks'

export type CollectibleRarity = 'rare' | 'epic' | 'legendary'
export const RARITY_LABEL: Record<CollectibleRarity, string> = { rare: 'Rare', epic: 'Epic', legendary: 'Legendary' }
export const RARITY_COLOUR: Record<CollectibleRarity, string> = { rare: '#38bdf8', epic: '#c084fc', legendary: '#fbbf24' }
export const RARITY_ORDER: CollectibleRarity[] = ['legendary', 'epic', 'rare']

/** Facts the rare collectibles read (real rounds only: status done, a result, not FIXTURE). */
export interface RareFacts {
  wetWins: number; nightWins: number; streetWins: number
  /** longest run of consecutive real round wins (chronological) */
  bestWinStreak: number
  /** longest run of consecutive finished seasons won (P1 in the final standings) */
  bestTitleStreak: number
  /** pole (AC qualifying P1) + win + no incidents in the same round */
  grandSlams: number
  formulaTitles: number; ferrariClubTitles: number
  /** championships won in a season that also had a DNF */
  comebackTitles: number
  nemesisBetWon: boolean
}

export const WET_WEATHER = new Set(['drizzle', 'light_rain', 'rain', 'heavy_rain', 'storm', 'thunderstorm'])
type RealRound = Round & { result: NonNullable<Round['result']> }
const real = (s: Season) => s.rounds.filter((r): r is RealRound => r.status === 'done' && !!r.result && !r.result.fixture)

export function rareFacts(st: CareerState): RareFacts {
  const rounds = st.seasons.flatMap((s) => real(s).map((r) => ({ s, r })))
  rounds.sort((a, b) => (a.r.date < b.r.date ? -1 : a.r.date > b.r.date ? 1 : 0))
  const won = (r: RealRound) => r.result.position === 1 && !r.result.dnf
  let streak = 0, bestWinStreak = 0
  for (const { r } of rounds) { if (won(r)) { streak++; bestWinStreak = Math.max(bestWinStreak, streak) } else streak = 0 }
  const finished = st.seasons.filter((s) => s.done && real(s).length > 0).sort((a, b) => (a.startDate < b.startDate ? -1 : a.startDate > b.startDate ? 1 : a.number - b.number))
  const title = (s: Season) => s.finalPosition === 1
  let ts = 0, bestTitleStreak = 0
  for (const s of finished) { if (title(s)) { ts++; bestTitleStreak = Math.max(bestTitleStreak, ts) } else ts = 0 }
  return {
    wetWins: rounds.filter(({ r }) => won(r) && !!r.raceConditions && WET_WEATHER.has(r.raceConditions.weather)).length,
    nightWins: rounds.filter(({ r }) => won(r) && r.raceConditions?.timeOfDay === 'night').length,
    streetWins: rounds.filter(({ r }) => won(r) && r.track.type === 'street').length,
    bestWinStreak, bestTitleStreak,
    grandSlams: rounds.filter(({ r }) => won(r) && r.result.clean === true && !!r.qualifying && !r.qualifying.fixture && r.qualifying.position === 1).length,
    formulaTitles: finished.filter((s) => title(s) && s.series === 'formula').length,
    ferrariClubTitles: finished.filter((s) => title(s) && s.series === 'club-ferrari').length,
    comebackTitles: finished.filter((s) => title(s) && real(s).some((r) => !!r.result.dnf)).length,
    nemesisBetWon: !!st.story?.flags?.nemesisBetWon
  }
}

export const EMPTY_RARE_FACTS: RareFacts = { wetWins: 0, nightWins: 0, streetWins: 0, bestWinStreak: 0, bestTitleStreak: 0, grandSlams: 0, formulaTitles: 0, ferrariClubTitles: 0, comebackTitles: 0, nemesisBetWon: false }
const rf = (f: CareerFacts): RareFacts => f.rare ?? EMPTY_RARE_FACTS
const n = (have: number, need: number): Progress => ({ have: Math.min(have, need), need })

export interface CollectibleDef {
  id: string; name: string
  /** full-detail GLB in resources/collectibles */
  file: string
  /** studio still in assets/trophies */
  still: string
  /** Liam's Meshy download name (Trophy Pack installer matching) */
  meshy: string
  /** other names the same download may carry on disk (e.g. a renamed loose FBX) */
  aliases?: string[]
  look: string
  credit: string
  rarity: CollectibleRarity
  /** the rare unlock rule, British English */
  rule: string
  progress: (f: CareerFacts) => Progress
  /** live readout of the real career numbers behind the rule */
  readout: (f: CareerFacts) => string
  colour: string
}

const FIGURE = (who: string, marks: string) => `Figure made by Liam Gate in Meshy (Funko Pop style${who ? `, likeness of ${who}` : ''}). Funko${marks ? `, ${marks}` : ''} and sponsor marks${who ? ' and the driver’s likeness' : ''} belong to their owners; not affiliated with or endorsed by them. Personal use only.`
export const COLLECTIBLES_PERSONAL_USE = 'Personal use only. Every collectible is a Funko Pop–style figure made by Liam Gate in Meshy. Driver likenesses and the Funko, Formula 1, Ferrari, Mercedes-AMG Petronas, Red Bull Racing, Lotus, McLaren-era and sponsor marks belong to their owners; not affiliated with or endorsed by them.'

export const COLLECTIBLES: CollectibleDef[] = [
  { id: 'co-senna', name: 'Ayrton Senna figure', file: 'collectible_funko-senna.glb', still: 'collectible_funko-senna.webp', meshy: 'Meshy_AI_Ayrton_Senna_Funko_Pop_20261114', look: 'Senna in red-and-white overalls with his yellow helmet tucked under one arm', credit: FIGURE('Ayrton Senna', 'McLaren-era team'),
    rarity: 'legendary', colour: RARITY_COLOUR.legendary, rule: 'Rain Master: win 5 rounds in wet conditions (drizzle or rain, as launched with Pure weather).', progress: (f) => n(rf(f).wetWins, 5), readout: (f) => `Wet-weather wins: ${Math.min(rf(f).wetWins, 5)} / 5` },
  { id: 'co-verstappen', name: 'Max Verstappen figure', file: 'collectible_funko-verstappen.glb', still: 'collectible_funko-verstappen.webp', meshy: 'Meshy_AI_Max_Verstappen_Funko_Pop_20261116', look: 'Verstappen in navy Red Bull Racing overalls, helmet in hand', credit: FIGURE('Max Verstappen', 'Red Bull Racing team'),
    rarity: 'legendary', colour: RARITY_COLOUR.legendary, rule: 'Era of Dominance: win 3 championships in a row (consecutive finished seasons, P1 in the final standings).', progress: (f) => n(rf(f).bestTitleStreak, 3), readout: (f) => `Best title streak: ${Math.min(rf(f).bestTitleStreak, 3)} / 3` },
  { id: 'co-red-driver', name: 'Lotus-yellow racing driver figure', file: 'collectible_funko-red-driver.glb', still: 'collectible_funko-red-driver.webp', meshy: 'Meshy_AI_Red_Racing_Driver_Funko_Pop_with_Yellow_20260619', look: 'A curly-haired 1980s racer in yellow Lotus-style overalls with a yellow helmet', credit: FIGURE('', 'Lotus-style team'),
    rarity: 'rare', colour: RARITY_COLOUR.rare, rule: 'Grand Slam: take pole (P1 in Assetto Corsa qualifying), win the race and finish without an incident, all in the same round.', progress: (f) => n(rf(f).grandSlams, 1), readout: (f) => `Grand Slams: ${Math.min(rf(f).grandSlams, 1)} / 1` },
  { id: 'co-lauda', name: 'Niki Lauda figure', file: 'collectible_funko-lauda.glb', still: 'collectible_funko-lauda.webp', meshy: 'Meshy_AI_Niki_Lauda_Funko_Pop_20261216', look: 'Lauda in 1970s Ferrari-red overalls and his trademark cap, red helmet in hand, on a display base', credit: FIGURE('Niki Lauda', 'Ferrari, Goodyear'),
    rarity: 'epic', colour: RARITY_COLOUR.epic, rule: 'The Comeback: win a championship in a season where you also retired (DNF) from a round.', progress: (f) => n(rf(f).comebackTitles, 1), readout: (f) => `Comeback titles: ${Math.min(rf(f).comebackTitles, 1)} / 1` },
  { id: 'co-mercedes-driver', name: 'Mercedes-AMG Petronas F1 driver figure', file: 'collectible_mercedes-amg-driver.glb', still: 'collectible_mercedes-amg-driver.webp', meshy: 'Meshy_AI_Mercedes_Amg_Petronas_F1_Driver_20261202', look: 'A Silver Arrows driver in black-and-teal Petronas overalls and team cap, helmet under one arm', credit: FIGURE('', 'Mercedes-AMG Petronas F1 Team, Petronas'),
    rarity: 'epic', colour: RARITY_COLOUR.epic, rule: 'Silver Arrows Streak: win 5 rounds in a row (real results, back to back; any other finish resets the run).', progress: (f) => n(rf(f).bestWinStreak, 5), readout: (f) => `Best winning run: ${Math.min(rf(f).bestWinStreak, 5)} / 5` },
  { id: 'co-neon-racer', name: 'Neon Mini Racer figure', file: 'collectible_neon-mini-racer.glb', still: 'collectible_neon-mini-racer.webp', meshy: 'Meshy_AI_Neon_Mini_Racer_20261115', look: 'A helmeted mini racer in electric pink-and-blue "Eat Sleep Play Repeat" overalls', credit: FIGURE('', ''),
    rarity: 'rare', colour: RARITY_COLOUR.rare, rule: 'Neon Nights: win 3 rounds raced at night.', progress: (f) => n(rf(f).nightWins, 3), readout: (f) => `Night wins: ${Math.min(rf(f).nightWins, 3)} / 3` },
  { id: 'co-seventies-rival', name: '’76 Title Rival figure', file: 'collectible_seventies-rival.glb', still: 'collectible_seventies-rival.webp', meshy: 'Meshy_AI_Racer_Funko_Figure_20261202', look: 'A blond 1970s racer in red McLaren-era overalls, striped black helmet under one arm, on a display base', credit: FIGURE('', 'McLaren-era team, Texaco, Goodyear'),
    rarity: 'rare', colour: RARITY_COLOUR.rare, rule: 'Nemesis Triumph: win the private bet with your nemesis (Storyline) and beat the same rival in 3 rival challenges.', progress: (f) => ({ have: (rf(f).nemesisBetWon ? 1 : 0) + ((f.bestVsOneRival ?? 0) >= 3 ? 1 : 0), need: 2 }), readout: (f) => `Nemesis bet won: ${rf(f).nemesisBetWon ? 'yes' : 'not yet'} · best against one rival: ${Math.min(f.bestVsOneRival ?? 0, 3)} / 3` },
  { id: 'co-mercedes-black', name: 'Mercedes black-livery figure', file: 'collectible_mercedes-black-livery.glb', still: 'collectible_mercedes-black-livery.webp', meshy: 'Meshy_AI_Funko_Pop_vinyl_collectible_figure_of_20260604', look: 'A bearded driver in the all-black Mercedes-AMG Petronas race suit and team cap, on a display base', credit: FIGURE('', 'Mercedes-AMG Petronas F1 Team, Petronas'),
    rarity: 'legendary', colour: RARITY_COLOUR.legendary, rule: 'Seven-Time Champion: win 7 championships in one career.', progress: (f) => n(f.titles, 7), readout: (f) => `Championships: ${Math.min(f.titles, 7)} / 7` },
  { id: 'co-red-bull', name: 'Red Bull Racing F1 figure', file: 'collectible_f1-red-bull.glb', still: 'collectible_f1-red-bull.webp', meshy: 'Meshy_AI_f1_funko_pop_model_20261217', aliases: ['f1_funko_pop_model_20261217'], look: 'A Red Bull Racing driver in navy Oracle Red Bull overalls, helmet in hand, on an F1 display base', credit: FIGURE('', 'Formula 1, Oracle Red Bull Racing, Honda'),
    rarity: 'epic', colour: RARITY_COLOUR.epic, rule: 'Formula Champion: win a Formula series championship.', progress: (f) => n(rf(f).formulaTitles, 1), readout: (f) => `Formula titles: ${Math.min(rf(f).formulaTitles, 1)} / 1` },
  { id: 'co-ferrari', name: 'Scuderia Ferrari F1 figure', file: 'collectible_f1-ferrari.glb', still: 'collectible_f1-ferrari.webp', meshy: 'Meshy_AI_ferrari_f1_funko_model_20261217', aliases: ['ferrari_f1_funko_model_20261217'], look: 'A Scuderia Ferrari driver in red race overalls, helmet in hand, on an F1 display base', credit: FIGURE('', 'Formula 1, Scuderia Ferrari'),
    rarity: 'epic', colour: RARITY_COLOUR.epic, rule: 'Prancing Horse: win the Ferrari Club Challenge championship.', progress: (f) => n(rf(f).ferrariClubTitles, 1), readout: (f) => `Ferrari Club Challenge titles: ${Math.min(rf(f).ferrariClubTitles, 1)} / 1` }
]
export const collectibleById = (id: string) => COLLECTIBLES.find((c) => c.id === id)
export const isCollectibleId = (id: string) => COLLECTIBLES.some((c) => c.id === id)
/** The ten bundled file names (main process serves only these). */
export const COLLECTIBLE_FILES = COLLECTIBLES.map((c) => c.file)
/** URL of the bundled full-detail model (main process: <resources>/collectibles). */
export const collectibleModelUrl = (file: string) => `apexcollectible://models/${file.replace(/\.glb$/i, '')}.glb`

export interface CollectibleStatus { def: CollectibleDef; earned: boolean; at?: string; progress: Progress; readout: string }
/** Earned state and live progress, strictly from this career's own unlock records and facts. */
export function collectibleStatus(st: CareerState, facts: CareerFacts): CollectibleStatus[] {
  return COLLECTIBLES.map((def) => {
    const rec = st.unlocked.find((u) => u.id === def.id)
    return { def, earned: !!rec, at: rec?.at, progress: def.progress(facts), readout: def.readout(facts) }
  })
}
