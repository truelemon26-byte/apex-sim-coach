// Season length (v1.5). Rounds per season now depend on the event tier and the discipline, with the learning level
// (= race weekends a week: Casual 1, Semi-Pro 2, Pro 3) nudging within each band. Before v1.5 every series used
// 6 / 8 / 10 rounds by learning level only, so a Casual driver's Masters season was as short as a Clubman one and a
// Pro driver's first Clubman season ran 10 rounds.
//
// Why these numbers (the 12-month zero-to-pro programme):
//  · Clubman (tier 1) 6–8 and Intermediate (tier 2) 7–8 rounds: short enough to finish a season, learn, and move
//    on; real club championships run about 6–8 rounds.
//  · Expert (tier 3, national) 8–10 rounds, Masters (tier 4, international / top tier) 10–12: the step up should feel
//    like a proper championship (BTCC-style national seasons, F2/GT world-tour seasons).
//  · Rally rounds are stage events (each one is 3–6 stages by tier, see EVENT_TIERS), so a rally season has fewer
//    events: 5–8. Endurance races are long, so their seasons run two rounds fewer than the circuit band (6–10).
//  · One season at each tier is 31 race weekends for Casual (≈31 weeks at 1 a week), 35 for Semi-Pro (≈18 weeks at
//    2 a week) and 38 for Pro (≈13 weeks at 3 a week). That leaves the rest of the 12 months for repeat seasons in
//    the British → European → International regions, licences and the programme work, so a driver who keeps the
//    weekly pace can reach a Masters title inside a year without seasons dragging or flashing past.
// Existing seasons keep the rounds they were created with: only newSeason() reads this.
import type { LearningLevel } from '../types'
import type { SeriesId } from './catalog'
import { isRallySeries } from './fourByFour'

type Band = Record<1 | 2 | 3 | 4, Record<LearningLevel, number>>
export const CIRCUIT_ROUNDS: Band = {
  1: { casual: 12, semipro: 14, pro: 16 },
  2: { casual: 14, semipro: 16, pro: 16 },
  3: { casual: 16, semipro: 18, pro: 20 },
  4: { casual: 20, semipro: 22, pro: 24 }
}
export const RALLY_ROUNDS: Band = {
  1: { casual: 10, semipro: 10, pro: 12 },
  2: { casual: 10, semipro: 12, pro: 14 },
  3: { casual: 12, semipro: 14, pro: 16 },
  4: { casual: 14, semipro: 16, pro: 16 }
}
export const ENDURANCE_OFFSET = -2
export const MIN_ROUNDS = 5

/** Rounds in a new season of this series at this event tier and learning level. */
export function roundsFor(series: SeriesId | string, tier: number, level: LearningLevel): number {
  const t = (Math.min(4, Math.max(1, Math.round(tier))) as 1 | 2 | 3 | 4)
  const lv: LearningLevel = level === 'casual' || level === 'pro' ? level : 'semipro'
  if (isRallySeries(series)) return RALLY_ROUNDS[t][lv]
  const isEndurance = series === 'endurance' || series === 'lmp2' || series === 'lmp3'
  const n = CIRCUIT_ROUNDS[t][lv] + (isEndurance ? ENDURANCE_OFFSET : 0)
  return Math.max(MIN_ROUNDS + (isEndurance ? 1 : 0), n)
}

/** Plain-English line for the season planner. */
export function seasonLengthNote(series: SeriesId | string, tier: number, level: LearningLevel, perWeek: number): string {
  const n = roundsFor(series, tier, level)
  const weeks = Math.ceil(n / Math.max(1, perWeek))
  return `${n} ${isRallySeries(series) ? 'rally events (each a set of stages)' : 'rounds'} · about ${weeks} week${weeks === 1 ? '' : 's'} at ${perWeek} race weekend${perWeek === 1 ? '' : 's'} a week`
}
