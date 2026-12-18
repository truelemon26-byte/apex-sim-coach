// v1.5.3 event formats on rally and street roads (Liam: "on rally and street circuits races function as timed events
// for rally cars and sprint events for Clubman series cars" + "sprints should be full track length").
//
//  • Rally cars (the rally series) run every round as timed stages: solo against the clock, no AI on track.
//  • Clubman series cars (Hot Hatch, VW Club, Touring) on a street, rally or hillclimb road run a sprint: a race
//    against the AI from a standing start over exactly one lap of the full layout (SPRINT_LAPS = 1). Point-to-point
//    roads are one run from start to finish; looped street layouts are one full lap.
//  • Everything else (Clubman on circuits, karts, high power) keeps the normal practice / qualifying / race weekend.
//
// Full track length: a sprint never runs a cut-down layout. When a venue ships a full layout and a part of it
// ("Short", "Section", "Half", "Mini"…), only the full layout goes on the calendar (fullLengthOnly), and the lap count
// is 1 lap of that layout, never a part of a lap.
import type { SeriesId, TrackType } from './catalog'
import { SERIES_GROUP } from './suitability'

export type EventFormat = 'stage' | 'sprint' | 'race'
/** One lap of the full layout: a point-to-point road from start to finish, or one full lap of a looped street layout. */
export const SPRINT_LAPS = 1
/** Track types that count as "rally and street circuits" for the event format. */
export const ROAD_EVENT_TYPES: readonly TrackType[] = ['street', 'rally', 'hillclimb']
export const EVENT_FORMAT_LABEL: Record<EventFormat, string> = { stage: 'Timed stage', sprint: 'Sprint', race: 'Race' }
/** The [SESSION_0] NAME written to race.ini, so Content Manager and AC show the format. */
export const EVENT_SESSION_NAME: Record<EventFormat, string> = { stage: 'Timed Stage', sprint: 'Sprint', race: 'Race' }

type TrackLike = { type: TrackType }
type SeasonLike = { series: SeriesId; tier: number }

export const isRoadEventTrack = (t: TrackLike): boolean => ROAD_EVENT_TYPES.includes(t.type)

/** Format of a round: rally cars always run timed stages; Clubman cars run a sprint on rally and street roads. */
export function eventFormatFor(series: SeriesId, track: TrackLike): EventFormat {
  const group = SERIES_GROUP[series]
  if (group === 'rally') return 'stage'
  if (group === 'clubman' && isRoadEventTrack(track)) return 'sprint'
  return 'race'
}

/** Minimum race distance for Endurance events (v1.5.46: true endurance end-game races). */
export const ENDURANCE_MIN_LAPS = 75

/** Novice base for a circuit race: 10 for Clubman and karts, 25 for GT4, 50 for F1 and GT, 80 for Endurance (min 75 laps). */
export function noviceBaseLaps(series: SeriesId): number {
  if (series === 'endurance') return 80
  if (series === 'formula' || series === 'gt3') return 50
  if (series === 'gt4') return 25
  return 10
}
/** Five more laps at each licence step above novice. */
export function licenceLapBonus(tier: number): number {
  return (Math.min(4, Math.max(1, Math.round(tier))) - 1) * 5
}
/** Short circuits keep the full count; longer ones give up to 5 fewer. Unknown length keeps the full count. */
export function lengthLapAdjust(lengthM?: number): number {
  if (!lengthM || lengthM <= 0) return 0
  if (lengthM <= 2500) return 0
  if (lengthM >= 6500) return -5
  return -Math.min(5, Math.round((lengthM - 2500) / 800))
}
/** Circuit race laps: novice base + 5 per licence step, then up to 5 fewer on a long circuit.
 * F1 and GT at the international licence are 65 on a short circuit. */
export function circuitRaceLaps(series: SeriesId, tier: number, lengthM?: number): number {
  const minLaps = series === 'endurance' ? ENDURANCE_MIN_LAPS : 5
  return Math.max(minLaps, noviceBaseLaps(series) + licenceLapBonus(tier) + lengthLapAdjust(lengthM))
}

/** Laps of the race session of a round: 1 full lap for a sprint, the series ladder for a circuit (Endurance always >= 75 laps). */
export function raceLapsForRound(season: SeasonLike, round: { track: TrackLike & { lengthM?: number } }, _tierRaceLaps?: number): number {
  if (season.series === 'endurance') return Math.max(ENDURANCE_MIN_LAPS, circuitRaceLaps(season.series, season.tier, round.track.lengthM))
  return eventFormatFor(season.series, round.track) === 'sprint' ? SPRINT_LAPS : circuitRaceLaps(season.series, season.tier, round.track.lengthM)
}

/** What the race-type session of a round is called in the app ("Sprint" or "Race"); stages are "Timed stage N". */
export function raceSessionLabel(format: EventFormat): string { return format === 'sprint' ? 'Sprint' : 'Race' }
export function stageLabel(index: number): string { return `Timed stage ${index + 1}` }

// ───────────────────────── full track length

/** Layout names that mean a cut-down part of a venue rather than its full route. */
export const PARTIAL_LAYOUT = /\b(short|shortcut|section|sector|part|partial|half|mini|cut|split|segment)\b/
const words = (t: { name?: string; layout?: string; key?: string }) => ` ${[t.layout, t.name].filter(Boolean).join(' ').toLowerCase().replace(/[_\-./]+/g, ' ')} `
export const isPartialLayout = (t: { name?: string; layout?: string }) => PARTIAL_LAYOUT.test(words(t))

type FullTrack = TrackLike & { sim: string; folder: string; layout?: string; name?: string; key: string; lengthM?: number }

/**
 * Full-length layouts only, for sprint venues. A road layout is dropped when its name says it is a part of the venue
 * ("Short", "Section", "Half"…) and the same venue (sim + folder) has a full layout in the list. If a venue only has
 * part layouts, the longest one is kept (it is the most of the road there is). Circuits and other tracks pass untouched.
 */
export function fullLengthOnly<T extends FullTrack>(tracks: T[]): T[] {
  const venue = (t: T) => `${t.sim}|${t.folder.toLowerCase()}`
  const roads = new Map<string, T[]>()
  for (const t of tracks) if (isRoadEventTrack(t)) roads.set(venue(t), [...(roads.get(venue(t)) ?? []), t])
  return tracks.filter((t) => {
    if (!isRoadEventTrack(t) || !isPartialLayout(t)) return true
    const siblings = roads.get(venue(t)) ?? []
    if (siblings.some((s) => !isPartialLayout(s))) return false
    const longest = [...siblings].sort((a, b) => (b.lengthM ?? 0) - (a.lengthM ?? 0) || a.key.localeCompare(b.key))[0]
    return longest?.key === t.key
  })
}
