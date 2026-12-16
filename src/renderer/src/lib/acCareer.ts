// v1.4.2 renderer side of "Launch in Assetto Corsa": gathers what's installed (AC cars + skins,
// weather presets, Content Manager), builds the launch spec with shared/career, and sends it to the
// main process. Results come back on api.ac.onResult and are settled by the career store.
import { allCareerCars, classPool, installedFromLibrary, LIVERIES, pinSkin, resolvePlayerSkin, type CarGrade, type CareerState, type InstalledAcCar, type SeriesId } from '@shared/career'
import { NO_TWO_REAL, type TwoRealStatus } from '@shared/career'
import { api } from './api'
import { useApp } from './store'

export interface AcEnvInfo { acRoot: string | null; docs: string; cmExe: string | null; steamRunning: boolean; weathers: string[]; method: 'cm' | 'direct' | 'unavailable'; notes: string[] }
let envCache: { at: number; env: AcEnvInfo } | null = null
export async function acEnv(force = false): Promise<AcEnvInfo> {
  if (!api?.ac?.env) return { acRoot: null, docs: '', cmExe: null, steamRunning: false, weathers: [], method: 'unavailable', notes: ['Launching needs the desktop app on Windows.'] }
  if (!force && envCache && Date.now() - envCache.at < 30000) return envCache.env
  const env = await api.ac.env()
  envCache = { at: Date.now(), env }
  return env
}

const skinCache = new Map<string, string[]>()
async function skinsOf(id: string): Promise<string[]> {
  if (skinCache.has(id)) return skinCache.get(id)!
  const s = api?.career?.skins ? (await api.career.skins(id).catch(() => [])).map((x) => x.id) : []
  skinCache.set(id, s)
  return s
}

/** v1.5.5: the skin folders of one AC car (cached). */
export const skinsFor = (id: string) => skinsOf(id.toLowerCase())

/**
 * v1.5.5 persistent car colour: the AC skin the player's car runs for this launch, pinned on the owned car the first time
 * (playerSkin.ts). Returns the (possibly updated) state to save and the skin to write to race.ini SKIN=.
 */
export function pinSkinFor(st: CareerState, uid: string | null | undefined, skins: readonly string[]): { st: CareerState; skin: string | null; changed: boolean } {
  const own = uid ? st.cars.find((c) => c.uid === uid) : undefined
  if (!own) return { st, skin: null, changed: false }
  const colourHex = LIVERIES.find((l) => l.id === own.livery)?.base ?? null
  const ch = resolvePlayerSkin({ current: own.activeSkin, available: skins, colourHex })
  const next = ch.skin && (ch.changed || !own.skins.includes(ch.skin)) ? pinSkin(st, own.uid, ch.skin) : st
  return { st: next, skin: ch.skin, changed: next !== st }
}

/** Installed AC cars from the car scan (class from the scanner). Skins are fetched lazily for pool cars. */
export function installedAcCars(): InstalledAcCar[] {
  return installedFromLibrary(useApp.getState().carLibrary.cars, Object.fromEntries(skinCache))
}

/** Same-class installed pool for a series, with skins loaded for each pool car. */
export async function poolWithSkins(st: CareerState, series: SeriesId, extra: string[] = [], grade?: CarGrade): Promise<{ pool: string[]; installed: InstalledAcCar[] }> {
  const base = installedAcCars()
  const pool = classPool(series, allCareerCars(st.modList), st.links, base, grade)
  for (const id of new Set([...pool, ...extra])) await skinsOf(id)
  return { pool, installed: installedAcCars() }
}

export function resetAcCaches() { envCache = null; skinCache.clear() }

/** v1.5.2 2REAL install status (and whether this track layout has a traffic route). Not installed / no desktop app → NO_TWO_REAL. */
export async function twoRealStatus(track?: { folder?: string; layout?: string | null }): Promise<TwoRealStatus> {
  if (!api?.ac?.twoRealStatus) return NO_TWO_REAL
  return api.ac.twoRealStatus(track).catch(() => NO_TWO_REAL)
}
export const twoRealEnabled = () => useApp.getState().settings?.twoRealEnabled !== false
