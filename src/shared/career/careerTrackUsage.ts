// Tracks tab: the installed Assetto Corsa layouts that career mode can put on a calendar. Derived from the career
// definitions themselves (series pools, cups, vintage, special series, sponsor track days) and the saved career.
import type { TrackEntry } from '../tracklib/library'
import { isParisRaceRoute, isRetiredTrack } from '../tracklib/retired'
import { SERIES, type SeriesId } from './catalog'
import { CUP_SERIES } from './cup'
import { ENDURANCE_CUPS } from './endurance'
import type { CareerState } from './engine'
import { fullLengthOnly } from './eventFormat'
import { gridFor } from './gridSize'
import { suitableLayouts, transitLayouts } from './layoutRotation'
import { recTracksFor, seasonPool } from './recommended'
import { REGIONS, inRegion } from './regions'
import { OFFROAD_4X4_TRACKS, TRANSIT_TRACKS } from './specialSeries'
import { FALLBACK_TRACKS } from './sponsorTrackDay'
import { SERIES_GROUP, restrictionFor, suitableForSeries, trackSuitable } from './suitability'
import { buildPool, type PoolTrack } from './tracks'
import { VINTAGE_CUPS } from './vintage'
import { findInstalledTrack, trackAliasLayout } from './contentMatch'
import { TRYOUT } from './tryout'

export interface FixedCareerTrack {
  name: string
  folder?: string
  layout?: string
  url?: string
  stock?: boolean
  kind?: string
  source: 'vintage' | 'special' | 'endurance' | 'sponsor' | 'calendar'
}

export type TracksCareer = Partial<Pick<CareerState, 'seasons' | 'cup' | 'vintage' | 'transit' | 'offroad4x4' | 'trackTypes' | 'lengthOverrides' | 'blockedTracks' | 'freeRoam' | 'gridSize'>> & {
  sponsorTrackDays?: { events?: { track?: { name: string; folder?: string; layout?: string } }[] }
}

export function savedCareerTracks(career?: TracksCareer): FixedCareerTrack[] {
  if (!career) return []
  const out: FixedCareerTrack[] = []
  const addRounds = (rounds: readonly { track?: { name?: string; folder?: string; layout?: string; sim?: string } }[] | undefined) => {
    for (const r of rounds ?? []) {
      const t = r.track
      if (!t || !t.name || (t.sim && t.sim !== 'ac')) continue
      out.push({ name: t.name, folder: t.folder || undefined, layout: t.layout || undefined, source: 'calendar' })
    }
  }
  for (const s of career.seasons ?? []) addRounds(s.rounds)
  for (const s of career.cup?.seasons ?? []) addRounds(s.rounds)
  for (const group of [career.vintage, career.transit, career.offroad4x4]) for (const s of group?.seasons ?? []) addRounds(s.rounds)
  for (const e of career.sponsorTrackDays?.events ?? []) if (e.track) out.push({ ...e.track, source: 'sponsor' })
  return out
}

/** Events with their own track lists: vintage cups, Transit and 4x4 series, endurance cups and sponsor track days. */
export function fixedCareerTracks(): FixedCareerTrack[] {
  const out: FixedCareerTrack[] = []
  for (const cup of VINTAGE_CUPS as unknown as { tracks: FixedCareerTrack[] }[]) {
    for (const t of cup.tracks) if (t.kind === 'track') out.push({ ...t, source: 'vintage' })
  }
  for (const t of TRANSIT_TRACKS as unknown as FixedCareerTrack[]) {
    const options = t.folder ? transitLayouts(t.folder) : []
    if (options.length > 1) for (const o of options) out.push({ ...t, name: o.name, layout: o.layout, source: 'special' })
    else out.push({ ...t, source: 'special' })
  }
  for (const t of OFFROAD_4X4_TRACKS as unknown as FixedCareerTrack[]) out.push({ ...t, source: 'special' })
  for (const cup of ENDURANCE_CUPS as { trackName: string }[]) out.push({ name: cup.trackName, source: 'endurance' })
  for (const t of FALLBACK_TRACKS as unknown as FixedCareerTrack[]) out.push({ ...t, source: 'sponsor' })
  out.push({ name: TRYOUT.track.name, folder: TRYOUT.track.folder, layout: TRYOUT.track.layout, source: 'sponsor' })
  return out
}

const loc = (t: { folder?: string; layout?: string }) => (t.folder ?? '').toLowerCase() + '/' + (t.layout ?? '').toLowerCase()

/** Every layout that seasons and Clubman Cups can use from this pool, across all series and regions, after layout rotation. */
export function careerSeasonLayouts(entries: TrackEntry[], career?: TracksCareer, available: 'installed' | 'all' = 'installed'): PoolTrack[] {
  const used = new Map<string, PoolTrack>()
  const mark = (t: PoolTrack) => { if (t.sim === 'ac' && t.folder) used.set(loc(t), t) }
  const installed = new Set(entries.filter((e) => e.sim === 'ac').map((e) => e.key))
  const isInstalled = available === 'all' ? () => true : (t: PoolTrack) => installed.has(t.key)
  const blocked = new Set(career?.blockedTracks ?? [])
  const overrides = career?.trackTypes ?? {}
  const lengths = career?.lengthOverrides ?? {}
  const base = available === 'all' ? buildPool([], overrides, lengths) : buildPool(entries, overrides, lengths, career?.freeRoam?.marks)
  const pool = base.filter((t) => t.sim === 'ac' && !blocked.has(t.key) && (available === 'all' || isInstalled(t)))
  const gridsFor = (series: SeriesId): number[] =>
    [...new Set([1, 2, 3, 4].map((tier) => gridFor({ gridSize: career?.gridSize }, series, tier).drivers))]
  const addRotated = (list: PoolTrack[], series: SeriesId, grids: number[]) => {
    const venues = new Map<string, PoolTrack[]>()
    for (const t of list) {
      const f = t.folder.toLowerCase()
      const v = venues.get(f)
      if (v) v.push(t); else venues.set(f, [t])
    }
    for (const v of venues.values()) {
      for (const grid of grids) {
        const options = suitableLayouts(v[0]!, v, series, grid)
        for (const t of options.length >= 2 ? options : v) mark(t)
      }
    }
  }

  for (const s of SERIES) {
    const id = s.id as SeriesId
    const restriction = restrictionFor(id)
    const grids = gridsFor(id)
    const recommended = recTracksFor(id, pool)
    for (const region of REGIONS) {
      const sp = seasonPool(id, pool, ['ac'], overrides, region.id, recommended)
      const classOk0 = sp.tracks.filter((t) => t.sim === 'ac' && !!t.folder && isInstalled(t) && trackSuitable(t, restriction).ok && suitableForSeries(t, id).ok)
      const classOk = SERIES_GROUP[id] === 'clubman' ? fullLengthOnly(classOk0) : classOk0
      const suitable = classOk.filter((t) => inRegion(t, region.id) || (region.id === 'british' && isParisRaceRoute(t)))
      addRotated(suitable, id, grids)
    }
  }

  const cupBase = available === 'all' ? base : buildPool(entries, overrides, lengths)
  for (const series of CUP_SERIES) {
    const candidates = cupBase.filter((t) => t.sim === 'ac' && !!t.folder && isInstalled(t) && suitableForSeries(t, series).ok)
    const grids = [career?.gridSize ? gridFor({ gridSize: career.gridSize }, series, 1).drivers : gridFor({}, series, 1).drivers]
    for (const region of REGIONS) addRotated(fullLengthOnly(candidates.filter((t) => inRegion(t, region.id))), series, grids)
  }
  return [...used.values()]
}

export interface CareerTrackEntries {
  entries: TrackEntry[]
  /** Folders where a career event names the track but no specific layout, so every installed layout is shown. */
  unspecifiedLayouts: string[]
}

export function careerTrackEntries(entries: TrackEntry[], career?: TracksCareer): CareerTrackEntries {
  const ac = entries.filter((e) => e.sim === 'ac' && !!e.folder && (e.source === 'scanned' || e.source === 'mod') && !isRetiredTrack(e))
  const byKey = new Map(ac.map((e) => [e.key, e]))
  const byLoc = new Map(ac.map((e) => [loc(e), e]))
  const used = new Set<TrackEntry>()
  const unspecified = new Set<string>()
  if (!ac.length) return { entries: [], unspecifiedLayouts: [] }

  for (const t of careerSeasonLayouts(entries, career)) {
    const keyed = byKey.get(t.key)
    const exact = keyed && loc(keyed) === loc(t) ? keyed : byLoc.get(loc(t))
    const hit = exact ?? (findInstalledTrack({ name: t.name, folder: t.folder, layout: t.layout }, ac) as TrackEntry | undefined)
    if (hit) used.add(hit)
  }
  const saved = savedCareerTracks(career)
  const events = fixedCareerTracks().map((event) => ({ event, stored: false })).concat(saved.map((event) => ({ event, stored: true })))
  for (const { event: t, stored } of events) {
    const exact = stored && t.folder ? byLoc.get(loc(t)) : undefined
    const hit = exact ?? (findInstalledTrack(t, ac) as TrackEntry | undefined)
    if (!hit) continue
    const layout = t.layout || trackAliasLayout(t.name)
    // Saved season rounds record their layout, including a default layout; so do sponsor fallbacks only by name.
    if (layout || (stored && t.source === 'calendar' && t.folder && exact)) { used.add(hit); continue }
    // A name-only event resolves to one layout through the existing matcher, as the tournament launcher does.
    if (!t.folder && hit.layout) { used.add(hit); continue }
    // A venue-only event launches the default layout when the venue has one.
    const venue = ac.filter((e) => e.folder!.toLowerCase() === hit.folder!.toLowerCase())
    if (venue.length === 1) { used.add(hit); continue }
    // No layout is given and the data does not settle which one is used: show every layout of this track.
    for (const e of venue) used.add(e)
    unspecified.add(hit.folder!)
  }
  return { entries: ac.filter((e) => used.has(e)), unspecifiedLayouts: [...unspecified].sort() }
}
