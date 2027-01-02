// F2 and F3 rounds use one car model for the whole grid. Across a season the model
// rotates through the installed junior cars, and skins still vary per driver.
import type { SeriesId } from './catalog'

const F2_HINT = /(f2|formula.?2|dallara.?2|lotus_exos_125_s1|lotus_98t)/i
const F3_HINT = /(f3|formula.?3|tatuus|lotus_exos_125$|formula_junior)/i

export function juniorSeries(series: string): series is 'f2' | 'f3' {
  return series === 'f2' || series === 'f3'
}

/** F2, F3 and Transit: one model for the whole grid. Transit rotates only through installed Transit folders. */
export function oneMakeSeries(series: string): boolean {
  return juniorSeries(series) || series === 'transit'
}

const TRANSIT_FOLDERS = new Set(['ford_transit', 'fox_ford_transit_', 'street_ford_transit_69'])

/** One model for this round. Round index walks the installed list so a season rotates cars and keeps every livery in play. */
export function juniorRoundModel(series: SeriesId | string, roundIndex: number, playerModel: string, installedIds: string[]): string {
  if (!oneMakeSeries(series)) return playerModel
  const ids = installedIds.map((id) => id.toLowerCase())
  const pool = series === 'transit'
    ? [...new Set(ids.filter((id) => TRANSIT_FOLDERS.has(id) || id === playerModel.toLowerCase()))].sort()
    : [...new Set(ids.filter((id) => (series === 'f2' ? F2_HINT : F3_HINT).test(id) || id === playerModel.toLowerCase()))].sort()
  if (!pool.length) return playerModel.toLowerCase()
  const i = Math.max(0, Math.floor(roundIndex)) % pool.length
  return pool[i] ?? playerModel.toLowerCase()
}
