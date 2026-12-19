// Phase 3 · C2 mod dependency detection. Every career series and manufacturer club needs its cars (and the tracks on its
// calendar) installed in Assetto Corsa. The main process lists the real content\\cars and content\\tracks folders
// (src/main/modScan.ts); this module classifies each dependency:
//   installed  · the folder is in content\\cars / content\\tracks (for a track layout, the layout folder too)
//   not_found  · the Assetto Corsa folder is known and the folder is not there
//   unknown    · Assetto Corsa's folder is not configured / not found on this PC (nothing is guessed)
import type { CareerCar, SeriesId } from './catalog'
import { SERIES } from './catalog'
import { carEligibleFor } from './makerClubs'
import type { CareerState } from './engine'

export type DepStatus = 'installed' | 'not_found' | 'unknown'
export const DEP_LABEL: Record<DepStatus, string> = { installed: 'Installed', not_found: 'Not found', unknown: 'Unknown' }
export interface AcContentScan { acRoot: string | null; cars: string[]; tracks: { folder: string; layouts: string[] }[]; scannedAt: string; error?: string }
export interface CarDep { kind: 'car'; id: string; name: string; folders: string[]; status: DepStatus; found?: string }
export interface TrackDep { kind: 'track'; key: string; name: string; folder: string; layout?: string; status: DepStatus }
export interface SeriesDeps { series: SeriesId; name: string; cars: CarDep[]; tracks: TrackDep[]; installed: number; missing: number; unknown: number; status: DepStatus }
export interface DepsSummary { acRoot: string | null; scannedAt: string | null; series: SeriesDeps[]; totals: { installed: number; missing: number; unknown: number } }

/** AC folder ids a career car can be installed as (stock ids, the recommended-list folder guess and the player's own link). */
export function carFolders(car: CareerCar, link?: { sim: string; carId: string }): string[] {
  const ids = new Set<string>()
  for (const m of car.sims ?? []) if (m.sim === 'ac') for (const id of m.ids) ids.add(id.toLowerCase())
  if (car.acFolderGuess) ids.add(car.acFolderGuess.toLowerCase())
  if (link?.sim === 'ac' && link.carId) ids.add(link.carId.toLowerCase())
  return [...ids]
}

export function classifyCar(car: CareerCar, scan: AcContentScan | null, link?: { sim: string; carId: string }): CarDep {
  const folders = carFolders(car, link)
  if (!scan?.acRoot) return { kind: 'car', id: car.id, name: car.name, folders, status: 'unknown' }
  const have = new Set(scan.cars.map((c) => c.toLowerCase()))
  const found = folders.find((f) => have.has(f))
  return { kind: 'car', id: car.id, name: car.name, folders, status: found ? 'installed' : 'not_found', ...(found ? { found } : {}) }
}

export function classifyTrack(t: { key: string; name: string; folder: string; layout?: string }, scan: AcContentScan | null): TrackDep {
  const base = { kind: 'track' as const, key: t.key, name: t.name, folder: t.folder, ...(t.layout ? { layout: t.layout } : {}) }
  if (!scan?.acRoot) return { ...base, status: 'unknown' }
  const hit = scan.tracks.find((x) => x.folder.toLowerCase() === t.folder.toLowerCase())
  if (!hit) return { ...base, status: 'not_found' }
  if (t.layout && hit.layouts.length && !hit.layouts.some((l) => l.toLowerCase() === t.layout!.toLowerCase())) return { ...base, status: 'not_found' }
  return { ...base, status: 'installed' }
}


/** Dependencies of every series / club: eligible cars, plus the AC tracks on that series' career calendars. */
export function careerDependencies(st: Pick<CareerState, 'seasons' | 'links'>, cars: CareerCar[], scan: AcContentScan | null, seriesIds?: SeriesId[]): DepsSummary {
  const ids = seriesIds ?? (SERIES.map((s) => s.id) as SeriesId[])
  const series: SeriesDeps[] = ids.map((sid) => {
    const def = SERIES.find((s) => s.id === sid)
    const carDeps = cars.filter((c) => carEligibleFor(sid, c) && c.sims?.some((m) => m.sim === 'ac')).map((c) => classifyCar(c, scan, st.links?.[c.id]))
    const seen = new Set<string>()
    const trackDeps: TrackDep[] = []
    for (const se of st.seasons ?? []) if (se.series === sid) for (const r of se.rounds) {
      const t = r.track
      if (!t || t.sim !== 'ac' || !t.folder || seen.has(t.key)) continue
      seen.add(t.key)
      trackDeps.push(classifyTrack({ key: t.key, name: t.name, folder: t.folder, layout: t.layout }, scan))
    }
    const all = [...carDeps.map((c) => c.status), ...trackDeps.map((t) => t.status)]
    return { series: sid, name: def?.name ?? sid, cars: carDeps, tracks: trackDeps, installed: all.filter((x) => x === 'installed').length, missing: all.filter((x) => x === 'not_found').length, unknown: all.filter((x) => x === 'unknown').length,
      // a series is ready when at least one of its cars and every calendar track is installed
      status: !scan?.acRoot ? 'unknown' : (carDeps.some((c) => c.status === 'installed') || !carDeps.length) && trackDeps.every((t) => t.status === 'installed') ? 'installed' : 'not_found' }
  })
  const totals = series.reduce((a, s) => ({ installed: a.installed + s.installed, missing: a.missing + s.missing, unknown: a.unknown + s.unknown }), { installed: 0, missing: 0, unknown: 0 })
  return { acRoot: scan?.acRoot ?? null, scannedAt: scan?.scannedAt ?? null, series, totals }
}
