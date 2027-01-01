import { SERIES_GROUP, suitableForSeries } from './suitability'
import { STOCK_TRACKS, type PoolTrack } from './tracks'
import type { SeriesId } from './catalog'

/** Layouts a series would not race: motorcycle, drift, drag, reverse, oval, free roam and traffic layouts.
 *  Short and junior layouts stay out of high-power series. Kart layouts stay in karting only.
 *  Hill-climb layouts stay in rally and clubman, which already allow hill climbs. */
export function layoutFitsSeries(t: Pick<PoolTrack, 'layout' | 'name' | 'type'>, series: SeriesId): boolean {
  const text = ((t.layout ?? '') + ' ' + t.name).toLowerCase().replace(/[_\-]+/g, ' ')
  if (/\bmoto\b|\bmotogp\b|\bmgp\b/.test(text)) return false
  if (/\bdrift/.test(text)) return false
  if (/\bdrag\b/.test(text)) return false
  if (/\breverse\b|\brev\b/.test(text)) return false
  if (/\boval\b/.test(text)) return false
  if (/free ?roam/.test(text)) return false
  if (/\btraffic\b/.test(text)) return false
  if (/\bdownhill\b/.test(text)) return false
  const group = SERIES_GROUP[series]
  if (/\bkart/.test(text) || t.type === 'kart') return group === 'kart'
  if (/hill ?climb/.test(text) || t.type === 'hillclimb') return group === 'rally' || group === 'clubman'
  if (group === 'highpower' && (/\bshort\b/.test(text) || /\bjunior\b/.test(text))) return false
  return true
}

const layoutId = (t: { layout?: string }) => (t.layout ?? '').toLowerCase()

/** Suitable layouts of one venue, one entry per layout id, stable order. */
export function suitableLayouts(venue: PoolTrack, pool: PoolTrack[], series: SeriesId, grid: number): PoolTrack[] {
  const folder = venue.folder.toLowerCase()
  const seen = new Set<string>()
  const out: PoolTrack[] = []
  const candidates = pool.filter((t) => t.folder.toLowerCase() === folder)
  for (const t of [...candidates].sort((a, b) => layoutId(a).localeCompare(layoutId(b)) || a.key.localeCompare(b.key))) {
    const id = layoutId(t)
    if (seen.has(id)) continue
    if (!layoutFitsSeries(t, series)) continue
    if (!suitableForSeries(t, series).ok) continue
    if (t.pitboxes && grid > 0 && t.pitboxes < grid) continue
    seen.add(id)
    out.push(t)
  }
  return out
}

/** Reassign layouts on a newly generated calendar. Already-saved rounds are not passed here. */
export function rotateLayouts<T extends { track: PoolTrack }>(rounds: T[], pool: PoolTrack[], series: SeriesId, seasonNumber: number, grid: number): T[] {
  const used = new Map<string, number>()
  return rounds.map((round) => {
    const folder = round.track.folder.toLowerCase()
    const options = suitableLayouts(round.track, pool, series, grid)
    if (options.length < 2) return round
    const occurrence = used.get(folder) ?? 0
    used.set(folder, occurrence + 1)
    const pick = options[(Math.max(1, seasonNumber) - 1 + occurrence) % options.length]
    if (layoutId(pick) === layoutId(round.track)) return round
    return { ...round, track: pick }
  })
}

export function transitLayouts(folder: string, grid = 9): PoolTrack[] {
  const pool = STOCK_TRACKS.filter((t) => t.folder.toLowerCase() === folder.toLowerCase())
  if (!pool.length) return []
  return suitableLayouts(pool[0], pool, 'transit', grid)
}
