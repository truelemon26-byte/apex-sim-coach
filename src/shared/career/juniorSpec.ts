// F2 and F3 rounds use one car model for the whole grid. Across a season the model
// rotates through the installed junior cars, and skins still vary per driver.
import type { SeriesId } from './catalog'

const F2_HINT = /(f2|formula.?2|dallara.?2|lotus_exos_125_s1|lotus_98t)/i
const F3_HINT = /(f3|formula.?3|tatuus|lotus_exos_125$|formula_junior)/i

export function juniorSeries(series: string): series is 'f2' | 'f3' {
  return series === 'f2' || series === 'f3'
}

/** One model for this round. Round index walks the installed list so a season rotates cars and keeps every livery in play. */
export function juniorRoundModel(series: SeriesId | string, roundIndex: number, playerModel: string, installedIds: string[]): string {
  if (!juniorSeries(series)) return playerModel
  const hint = series === 'f2' ? F2_HINT : F3_HINT
  const pool = [...new Set(installedIds.map((id) => id.toLowerCase()).filter((id) => hint.test(id) || id === playerModel.toLowerCase()))].sort()
  if (!pool.length) return playerModel.toLowerCase()
  const i = Math.max(0, Math.floor(roundIndex)) % pool.length
  return pool[i] ?? playerModel.toLowerCase()
}
