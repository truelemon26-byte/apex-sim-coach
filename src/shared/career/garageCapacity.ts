// v1.5.34 one source of truth for garage bays (Liam: "if i buy an extra garage slot its actually relayed back to the garage —
// currently have 1/2 slots filled and i cant purchase anything for the 2nd slot") and for moving up a garage tier (Liam: "i can't
// buy new garages, I'm locked to the starter garage with no way to upgrade").
// Every capacity check (Dealership buy button, buyCar, buySlot, buyGarage, prize-car delivery, Hub / Garage counters, bay grid)
// reads garageCapacity(); the save is normalised on load (normaliseGarage) so a missing, stale or out-of-range slot count can never
// disagree between screens again.
import { FACILITIES, GARAGES, type FacilityId, type GarageDef, type GarageTier } from './catalog'
import type { CareerState } from './engine'

export type GarageSave = { tier: GarageTier; slots: number; facilities: FacilityId[] }

/** Repair discount each garage tier gives (bigger workshop, own tools and lift). */
export const GARAGE_REPAIR_DISCOUNT: Record<GarageTier, number> = { lockup: 0, unit: 0.05, workshop: 0.1, compound: 0.15 }
/** Trade-in on the current garage when moving up a tier. */
export const GARAGE_TRADE_IN = 0.5

export const garageDef = (tier: unknown): GarageDef => GARAGES.find((g) => g.id === tier) ?? GARAGES[0]
export const garageIndex = (tier: unknown) => Math.max(0, GARAGES.findIndex((g) => g.id === tier))

/** A garage from any save (old, hand-edited, half-migrated) made consistent: known tier, numeric bays within base..max, known facilities. */
export function normaliseGarage(g: unknown): GarageSave | null {
  if (!g || typeof g !== 'object') return null
  const raw = g as Partial<GarageSave> & { extraSlots?: unknown }
  const def = garageDef(raw.tier)
  let slots = Number(raw.slots)
  if (!Number.isFinite(slots)) slots = def.slots + (Number.isFinite(Number(raw.extraSlots)) ? Number(raw.extraSlots) : 0)
  slots = Math.max(def.slots, Math.min(def.maxSlots, Math.floor(slots)))
  const facilities = Array.isArray(raw.facilities) ? [...new Set(raw.facilities.filter((f): f is FacilityId => FACILITIES.some((x) => x.id === f)))] : []
  return { tier: def.id, slots, facilities }
}

export interface GarageCapacity {
  tier: GarageTier; name: string
  /** bays that come with the tier */
  base: number
  /** extra bays bought on top of the tier's base */
  purchased: number
  /** total bays (base + purchased) — the only number any purchase check uses */
  capacity: number
  /** most bays this tier can ever hold */
  max: number
  /** cars parked */
  used: number
  /** empty bays a car can be bought into */
  free: number
  /** another bay can be marked out in this tier */
  canAddBay: boolean
  bayPrice: number
}

/** Bays for the career right now; null before the first garage. */
export function garageCapacity(st: Pick<CareerState, 'garage' | 'cars'>): GarageCapacity | null {
  const g = normaliseGarage(st.garage)
  if (!g) return null
  const def = garageDef(g.tier)
  const used = st.cars?.length ?? 0
  return { tier: g.tier, name: def.name, base: def.slots, purchased: g.slots - def.slots, capacity: g.slots, max: def.maxSlots, used, free: Math.max(0, g.slots - used), canAddBay: g.slots < def.maxSlots, bayPrice: def.slotPrice }
}

/** Can a car be bought into the garage right now? Same answer for the Dealership button and buyCar(). */
export function carBayCheck(st: Pick<CareerState, 'garage' | 'cars' | 'credits'>, price?: number): { ok: boolean; reason: string | null; cap: GarageCapacity | null } {
  const cap = garageCapacity(st)
  if (!cap) return { ok: false, reason: 'You need a garage before you can buy a car.', cap }
  if (cap.free <= 0) return { ok: false, reason: 'No free bay: your ' + cap.name + ' holds ' + cap.capacity + ' car' + (cap.capacity === 1 ? '' : 's') + ' and all ' + (cap.capacity === 1 ? 'of it is' : cap.capacity + ' are') + ' in use.' + (cap.canAddBay ? ' Buy an extra bay in the Garage.' : ' Move up a garage tier for more space.'), cap }
  if (price != null && st.credits < price) return { ok: false, reason: 'You need ' + Math.round(price - st.credits).toLocaleString('en-GB') + ' cr more.', cap }
  return { ok: true, reason: null, cap }
}

export interface GarageOffer {
  def: GarageDef
  status: 'current' | 'below' | 'available' | 'short'
  /** what moving here costs after the trade-in (0 for current / below) */
  cost: number
  tradeIn: number
  shortfall: number
  /** total bays after the move (bought extra bays come along, up to the new tier's max) */
  baysAfter: number
  repairDiscount: number
  facilitiesAllowed: FacilityId[]
}

/** Every garage tier with what moving to it would cost and give. */
export function garageOffers(st: Pick<CareerState, 'garage' | 'cars' | 'credits'>): GarageOffer[] {
  const cap = garageCapacity(st)
  const cur = cap ? garageIndex(cap.tier) : -1
  const curDef = cap ? garageDef(cap.tier) : null
  return GARAGES.map((def, i) => {
    const tradeIn = curDef ? Math.round(curDef.price * GARAGE_TRADE_IN) : 0
    const cost = i > cur ? def.price - tradeIn : 0
    const status: GarageOffer['status'] = i === cur ? 'current' : i < cur ? 'below' : st.credits >= cost ? 'available' : 'short'
    const baysAfter = i > cur ? Math.min(def.maxSlots, def.slots + (cap?.purchased ?? 0)) : i === cur ? cap!.capacity : def.slots
    return { def, status, cost, tradeIn: i > cur ? tradeIn : 0, shortfall: status === 'short' ? cost - st.credits : 0, baysAfter, repairDiscount: GARAGE_REPAIR_DISCOUNT[def.id], facilitiesAllowed: FACILITIES.filter((f) => garageIndex(f.minGarage) <= i).map((f) => f.id) }
  })
}
