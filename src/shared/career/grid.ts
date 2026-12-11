// v1.4.2 class-matched AI grids for AC launches. The field is filled only with installed cars of the
// same career series/class as the car Liam drives: the series' career cars (stock Kunos folders and
// their upgrade-stage variants), recommended-list cars that are linked to an installed folder, and a
// loose match on the scanner's car class for classes where that is unambiguous (karts, GT3, GT4,
// formula). Skins are varied. If too few same-class cars are installed, the available ones are
// duplicated in different skins and a hint asks for more — other classes are never mixed in.
import type { CarClass, CarEntry } from '../cars'
import { SERIES, type CarGrade, type CareerCar, type SeriesId } from './catalog'
import type { CarLink } from './mapping'
import { aiLevelFor, BAND_LABEL, type RivalBand, type RivalProfile } from './rivals'

export interface InstalledAcCar { id: string; skins: string[]; cls?: CarClass }

/** Scanner classes that unambiguously belong to a series (used for loose matching of installed content). */
export const LOOSE_CLASS: Partial<Record<SeriesId, CarClass[]>> = { kart: ['kart'], gt3: ['gt3'], gt4: ['gt4'], formula: ['formula', 'formula-junior'], endurance: ['lmp2', 'lmp3', 'hypercar'], touring: ['touring', 'tcr'] }

/**
 * Every installed AC car folder that belongs to `series`. `grade` is the player's car grade: an S-class hot hatch is gridded
 * only against other S-class cars, and every other car never meets S-class cars (a 360 bhp A45 is not a fair fight for a 205 GTI).
 */
export function classPool(series: SeriesId, careerCars: CareerCar[], links: Record<string, CarLink>, installed: InstalledAcCar[], grade?: CarGrade): string[] {
  const have = new Set(installed.map((c) => c.id.toLowerCase()))
  const ids = new Set<string>()
  for (const c of careerCars) {
    if (c.series !== series) continue
    if ((c.grade ?? null) !== (grade ?? null)) continue
    for (const m of c.sims) if (m.sim === 'ac') for (const id of [...m.ids, ...Object.values(m.variants ?? {})]) if (id && have.has(id.toLowerCase())) ids.add(id.toLowerCase())
    const l = links[c.id]
    if (l?.sim === 'ac' && have.has(l.carId.toLowerCase())) ids.add(l.carId.toLowerCase())
  }
  const loose = LOOSE_CLASS[series] ?? []
  for (const c of installed) if (c.cls && loose.includes(c.cls)) ids.add(c.id.toLowerCase())
  return [...ids].sort()
}

/** Installed AC cars from the scanner library (folder id, class, skins provided by the main process). */
export const installedFromLibrary = (cars: CarEntry[], skins: Record<string, string[]>): InstalledAcCar[] =>
  cars.filter((c) => c.sim === 'ac').map((c) => ({ id: c.id.toLowerCase(), cls: c.class, skins: skins[c.id.toLowerCase()] ?? [] }))

export interface GridEntry { model: string; skin: string | null; driverName: string; aiLevel: number; aiAggression: number; rivalId: string; band: RivalBand; duplicate: boolean }
export interface GridPlan { entries: GridEntry[]; distinctModels: number; duplicated: boolean; hint?: string; poolSize: number }

/**
 * Build the AI field. `rivals` are the season's persistent rivals in grid order; `size` = AI cars wanted
 * (bounded by the track's pit boxes by the caller).
 */
export function buildGrid(o: { series: SeriesId; playerModel: string; playerSkin?: string | null; pool: string[]; installed: InstalledAcCar[]; rivals: RivalProfile[]; size: number; suggested: number; eventId: string; aggressionOffset?: number }): GridPlan {
  const label = SERIES.find((s) => s.id === o.series)?.short ?? o.series
  const pool = o.pool.length ? o.pool : [o.playerModel.toLowerCase()]
  const skinsOf = (m: string) => o.installed.find((c) => c.id === m)?.skins ?? []
  const used = new Map<string, Set<string>>()
  if (o.playerSkin) used.set(o.playerModel.toLowerCase(), new Set([o.playerSkin]))
  const n = Math.min(o.size, o.rivals.length)
  const entries: GridEntry[] = []
  for (let i = 0; i < n; i++) {
    const p = o.rivals[i]
    const model = pool[i % pool.length]
    const taken = used.get(model) ?? new Set<string>()
    const skins = skinsOf(model)
    const free = skins.filter((s) => !taken.has(s))
    const skin = free.length ? free[(i * 7) % free.length] : skins.length ? skins[i % skins.length] : null
    if (skin) taken.add(skin)
    used.set(model, taken)
    entries.push({ model, skin, driverName: p.name, aiLevel: aiLevelFor(p, o.suggested, o.eventId), aiAggression: Math.round(Math.max(0, Math.min(100, p.aggression + (o.aggressionOffset ?? 0)))), rivalId: p.id, band: p.band, duplicate: i >= pool.length })
  }
  const duplicated = n > pool.length
  const hint = !o.pool.length
    ? `No other installed ${label} cars found — the grid uses your own car in different skins. Install more ${label} cars from the mod list.`
    : pool.length < Math.min(n, 4) || duplicated ? `Only ${pool.length} installed ${label} car${pool.length > 1 ? 's' : ''} — some are duplicated in different skins. Install more ${label} cars from the mod list.` : undefined
  return { entries, distinctModels: new Set(entries.map((e) => e.model)).size, duplicated, hint, poolSize: o.pool.length }
}

export const bandLabel = (b: RivalBand) => BAND_LABEL[b]
