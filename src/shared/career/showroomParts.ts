// Showroom alloy and decal purchases. Prices match the 3D showroom catalogue in viewer.js.
// Ownership is career-wide: a bought set can be fitted on any car in the garage.
import { careerCarById } from './catalog'
import { CareerError, tx, type CareerState } from './engine'
import { allCareerCars } from './mapping'

export interface ShowroomParts {
  alloys: string[]
  decals: string[]
}

export interface ShowroomCarRef {
  id?: string | null
  uid?: string | null
}

/** Paid alloy sets. Stock is free and is not stored. */
export const SHOWROOM_ALLOY_PRICES: Record<string, number> = {
  'bmw-m-826m': 3400,
  'subaru-sti-5spoke': 1400,
  'vw-estoril': 2100,
  'oz-rally-racing': 1280,
  'oz-superturismo-lm': 1480,
  'oz-ultraleggera-hlt': 1920,
  'oz-leggera-hlt': 1760,
  'oz-superturismo-evo': 1640,
  'oz-formula-hlt': 1560,
  'bbs-lm': 4400,
  'volk-te037': 3600,
  'rotiform-six': 1280,
  'yokohama-avs-5': 2200,
  'vossen-lc109t': 5200,
  'tsw-sebring': 1240,
  'bbs-e07': 4800,
  'bbs-super-rs': 4200,
  'bbs-ch-r': 2160,
  'bbs-fi-r': 6400,
  'bbs-ci-r': 2360,
  'fox-five-double-spoke': 590,
  'fox-multi-spoke': 530,
  'fox-black-red': 650,
  'fox-black-silver-close': 590,
  'fox-black-silver-five': 530,
  'fox-black-silver-multi': 530,
  'fox-black-multi': 530,
  'fox-heavy-duty-black': 520,
  'fox-midnight-spoke': 530,
  'fox-motorsport': 560,
  'fox-silver-spoke': 340
}

export function showroomAlloyPrice(id: string): number {
  return SHOWROOM_ALLOY_PRICES[id] ?? 0
}

/** Same price curve the showroom uses for decal ids. */
export function showroomDecalPrice(id: string): number {
  let h = 2166136261
  const s = String(id || '')
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return 480 + ((h >>> 0) % 8) * 160
}

export function showroomPartsOf(st: CareerState): ShowroomParts {
  const raw = (st as CareerState & { showroomParts?: Partial<ShowroomParts> }).showroomParts
  const alloys = Array.isArray(raw?.alloys) ? raw!.alloys.filter((id) => typeof id === 'string' && showroomAlloyPrice(id) > 0) : []
  const decals = Array.isArray(raw?.decals) ? raw!.decals.filter((id) => typeof id === 'string' && id) : []
  return { alloys: [...new Set(alloys)], decals: [...new Set(decals)] }
}

/** True when the showroom car is one the career owns, including its linked Assetto Corsa folder. */
export function showroomCarInGarage(st: CareerState, car: ShowroomCarRef): boolean {
  const id = (car.id || '').trim()
  const uid = (car.uid || '').trim()
  if (!id && !uid) return false
  const keys = new Set([id, uid].filter(Boolean).map((k) => k.toLowerCase()))
  const catalog = allCareerCars(st.modList ?? [])
  for (const owned of st.cars) {
    if (keys.has(owned.carId.toLowerCase()) || keys.has(owned.uid.toLowerCase())) return true
    const link = st.links?.[owned.carId]
    if (link?.carId && keys.has(link.carId.toLowerCase())) return true
    const def = careerCarById(owned.carId) ?? catalog.find((c) => c.id === owned.carId)
    if (def?.acFolderGuess && keys.has(def.acFolderGuess.toLowerCase())) return true
    for (const sim of def?.sims ?? []) {
      if (sim.sim !== 'ac') continue
      const ids = [...(sim.ids ?? []), ...Object.values(sim.variants ?? {})]
      if (ids.some((folder) => keys.has(String(folder).toLowerCase()))) return true
    }
  }
  return false
}

/** Why Buy is closed, or null when the career, garage and current car allow a purchase. */
export function showroomBuyBlock(st: CareerState, car: ShowroomCarRef): string | null {
  if (!st.started || !st.garage) return 'Open a career with a garage to buy'
  if (st.active?.fixture) return 'Finish the current session before buying'
  if (!showroomCarInGarage(st, car)) return 'This car is not in your garage'
  return null
}

export function buyShowroomPart(
  st: CareerState,
  kind: 'alloy' | 'decal',
  id: string,
  car: ShowroomCarRef,
  label: string,
  quotedPrice?: number
): CareerState {
  const block = showroomBuyBlock(st, car)
  if (block) throw new CareerError(block === 'Open a career with a garage to buy' ? 'Open a saved career with a garage to buy this.' : block)
  const price = kind === 'alloy' ? showroomAlloyPrice(id) : showroomDecalPrice(id)
  if (!(price > 0)) throw new CareerError('That item is not for sale.')
  if (quotedPrice != null && quotedPrice !== price) throw new CareerError('That price is out of date. Preview the item again.')
  const owned = showroomPartsOf(st)
  const list = kind === 'alloy' ? owned.alloys : owned.decals
  if (list.includes(id)) throw new CareerError('You already own that.')
  const paid = tx(st, -price, 'garage', label, `showroom-part:${kind}:${id}`)
  const next: ShowroomParts = kind === 'alloy'
    ? { alloys: [...owned.alloys, id], decals: owned.decals }
    : { alloys: owned.alloys, decals: [...owned.decals, id] }
  return { ...paid, showroomParts: next }
}
