// Shared dynamic media text helpers: real car make/model resolution, grammar helpers,
// and save-compatible repeat-memory so emails, contract offers, press questions and
// Paddock Feed articles never repeat the same template within the memory window.
import { SERIES, type CareerCar, type SeriesId } from './catalog'
import { allCareerCars } from './mapping'
import type { CareerState, Season } from './engine'

export interface MediaTextMemory {
  /** Recent template IDs per channel (oldest first). Persisted on CareerState for save-compatible no-repeat selection. */
  recent: Record<string, string[]>
}

export const MEDIA_MEMORY_DEFAULT_WINDOW = 8
export const MEDIA_MEMORY_MAX_KEEP = 32

export const emptyMediaMemory = (): MediaTextMemory => ({ recent: {} })

export function mediaMemoryOf(st: Pick<CareerState, 'mediaMemory'> | null | undefined): MediaTextMemory {
  const raw = st?.mediaMemory?.recent
  if (!raw || typeof raw !== 'object') return emptyMediaMemory()
  const recent: Record<string, string[]> = {}
  for (const [k, v] of Object.entries(raw)) {
    if (Array.isArray(v)) recent[k] = v.filter((x): x is string => typeof x === 'string')
  }
  return { recent }
}

export function recordMediaMemory(
  mem: MediaTextMemory | undefined,
  channel: string,
  ids: string | readonly string[],
  maxKeep = MEDIA_MEMORY_MAX_KEEP
): MediaTextMemory {
  const base = mem?.recent ? { ...mem.recent } : {}
  const prev = Array.isArray(base[channel]) ? base[channel] : []
  const add = Array.isArray(ids) ? ids : [ids]
  const next = [...prev.filter((x) => !add.includes(x)), ...add].slice(-Math.max(1, maxKeep))
  return { recent: { ...base, [channel]: next } }
}

export function recordMediaUse<T extends Pick<CareerState, 'mediaMemory'>>(
  st: T,
  channel: string,
  ids: string | readonly string[],
  maxKeep = MEDIA_MEMORY_MAX_KEEP
): T {
  return { ...st, mediaMemory: recordMediaMemory(mediaMemoryOf(st), channel, ids, maxKeep) }
}

export function fnvHash(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/**
 * Pick an item from a template pool without repeating anything in the recent-history window.
 * Deterministic for a given (recentIds, seed). If every item is in recentIds, picks the least recently used.
 */
export function pickWithoutRepeat<T extends { id: string }>(
  pool: readonly T[],
  recentIds: readonly string[],
  seed: string,
  windowSize = MEDIA_MEMORY_DEFAULT_WINDOW
): T {
  if (!pool.length) throw new Error('pickWithoutRepeat: empty pool')
  if (pool.length === 1) return pool[0]
  const effectiveWindow = Math.min(Math.max(0, windowSize), pool.length - 1)
  const blocked = new Set(effectiveWindow > 0 ? recentIds.slice(-effectiveWindow) : [])
  const eligible = pool.filter((item) => !blocked.has(item.id))
  if (eligible.length > 0) {
    return eligible[fnvHash(seed) % eligible.length]
  }
  // Fallback: least recently used item
  let best = pool[0]
  let bestIdx = Number.POSITIVE_INFINITY
  for (const item of pool) {
    const idx = recentIds.lastIndexOf(item.id)
    if (idx < bestIdx) {
      bestIdx = idx
      best = item
    }
  }
  return best
}

/**
 * Per-render pass tracker that combines persisted CareerState.mediaMemory with
 * items already picked earlier in the same render pass (e.g. multiple emails or feed posts).
 */
export interface PassPicker {
  pick<T extends { id: string }>(pool: readonly T[], seed: string, windowSize?: number): T
  history(): readonly string[]
}

export function createPassTracker(
  st: Pick<CareerState, 'mediaMemory'> | null | undefined,
  channel: string
): PassPicker {
  const seen = [...(mediaMemoryOf(st).recent[channel] ?? [])]
  return {
    pick<T extends { id: string }>(pool: readonly T[], seed: string, windowSize = MEDIA_MEMORY_DEFAULT_WINDOW): T {
      const chosen = pickWithoutRepeat(pool, seen, seed, windowSize)
      seen.push(chosen.id)
      return chosen
    },
    history: () => seen
  }
}

export interface ResolvedCarInfo {
  known: boolean
  /** Full display label with make and model (e.g. "Renault Clio Cup"). Never "the car". */
  label: string
  /** Leading definite article form (e.g. "the Renault Clio Cup"). Never "the the car". */
  withArticle: string
  make?: string
  model?: string
  year?: number
}

export function formatCarDef(def: CareerCar | null | undefined): ResolvedCarInfo {
  if (!def || !def.name?.trim()) {
    return { known: false, label: 'race car', withArticle: 'the race car' }
  }
  const rawName = def.name.trim()
  const make = (def.manufacturer ?? def.credit?.brand ?? '').trim() || undefined
  const year = def.credit?.year
  const hasMakePrefix = make ? rawName.toLowerCase().startsWith(make.toLowerCase()) : true
  const label = make && !hasMakePrefix ? `${make} ${rawName}` : rawName
  const model = make && hasMakePrefix ? rawName.slice(make.length).trim() || rawName : rawName
  return {
    known: true,
    label,
    withArticle: `the ${label}`,
    make,
    model,
    year
  }
}

/**
 * Resolve the player's actual car make & model from CareerState (checking full catalogue + modList).
 */
export function resolvePlayerCar(
  st: Pick<CareerState, 'cars' | 'activeCar' | 'modList' | 'seasons' | 'currentSeason'>,
  carUid?: string | null,
  season?: Pick<Season, 'carUid'> | null
): ResolvedCarInfo {
  const uid = carUid ?? season?.carUid ?? st.seasons.find((s) => s.id === st.currentSeason)?.carUid ?? st.activeCar ?? st.cars[0]?.uid
  if (!uid) return formatCarDef(null)
  const owned = st.cars.find((c) => c.uid === uid)
  if (!owned) return formatCarDef(null)
  const catalog = allCareerCars(st.modList)
  const def = catalog.find((c) => c.id === owned.carId)
  return formatCarDef(def)
}

/** Ensure a car label never produces "the the ..." or bare "the car". */
export function formatCarLabel(raw: string | null | undefined): string {
  const s = (raw ?? '').trim().replace(/^the\s+/i, '')
  if (!s || /^car$/i.test(s)) return 'race car'
  return s
}

export function carWithArticle(raw: string | null | undefined): string {
  return `the ${formatCarLabel(raw)}`
}

export function seriesDisplayName(
  st: Pick<CareerState, 'seriesNames'> | null | undefined,
  seriesId: SeriesId | string
): string {
  const custom = st?.seriesNames?.[seriesId as SeriesId]
  if (custom) return custom
  const found = SERIES.find((s) => s.id === seriesId)
  return found?.name ?? found?.short ?? String(seriesId)
}

export function seriesShortName(
  st: Pick<CareerState, 'seriesNames'> | null | undefined,
  seriesId: SeriesId | string
): string {
  const custom = st?.seriesNames?.[seriesId as SeriesId]
  if (custom) return custom
  const found = SERIES.find((s) => s.id === seriesId)
  return found?.short ?? found?.name ?? String(seriesId)
}

export function plural(n: number, singular: string, pluralForm?: string): string {
  return `${n} ${Math.abs(n) === 1 ? singular : (pluralForm ?? singular + 's')}`
}

export function anArticle(word: string): string {
  const w = word.trim()
  if (!w) return 'a'
  return /^[aeiou]/i.test(w) ? 'an' : 'a'
}
