// Attire shop rows (v1.5): every helmet livery and every racewear item, with its state and, when locked, exactly why.
// The Driver & kit shop renders these rows, so nothing in the catalogues can be filtered out of sight.
import { HELMET_LIVERIES, RACEWEAR, WEAR_LICENCE_NAME, fmtCr, type WearItem, type WearSlot } from './catalog'
import { wearLicenceOk, type CareerState } from './engine'
import { helmetStatus } from './helmets'
import { UNLOCKS } from './unlocks'

export type ShopSlot = WearSlot | 'helmet'
export type ShopState = 'equipped' | 'owned' | 'buy' | 'locked'
export interface ShopRow { id: string; slot: ShopSlot; name: string; price: number; state: ShopState; reason?: string; model?: boolean; personalUse?: boolean }

const DRIVER_NAME: Record<string, string> = { 'renault-blue': 'Blue Renault racer', 'white-suit': 'White-suit driver' }

export function wearRow(st: CareerState, w: WearItem, driverUnlocked: (id: string) => boolean = () => false): ShopRow {
  const own = st.wardrobe.includes(w.id) || (w.price === 0 && !w.unlock)
  const base = { id: w.id, slot: w.slot, name: w.name, price: w.price, model: !!w.model, personalUse: !!w.credit?.includes('personal use') }
  if (own) return { ...base, state: st.avatar[w.slot] === w.id ? 'equipped' : 'owned' }
  if (w.unlock) return { ...base, state: 'locked', reason: UNLOCKS.find((u) => u.grants === w.id)?.hint ?? 'Career unlock' }
  if (w.driver && !driverUnlocked(w.driver)) return { ...base, state: 'locked', reason: `Unlock the ${DRIVER_NAME[w.driver] ?? w.driver} driver model first · ${fmtCr(w.price)}` }
  if (!wearLicenceOk(st, w)) return { ...base, state: 'locked', reason: `Hold the ${WEAR_LICENCE_NAME[w.licence!]} · ${fmtCr(w.price)}` }
  return { ...base, state: 'buy' }
}

export function helmetRows(st: CareerState): ShopRow[] {
  return HELMET_LIVERIES.map((h) => {
    const s = helmetStatus(st, h.id)
    return { id: h.id, slot: 'helmet' as const, name: h.name, price: h.price, model: true, personalUse: !!h.credit?.includes('personal use'), state: s === 'available' ? 'buy' : s, reason: s === 'locked' ? h.unlockText : undefined }
  })
}

/** All rows for a shop tab: helmets, suits, gloves or boots. */
export function attireShopRows(st: CareerState, slot: ShopSlot, driverUnlocked?: (id: string) => boolean): ShopRow[] {
  return slot === 'helmet' ? helmetRows(st) : RACEWEAR.filter((w) => w.slot === slot).map((w) => wearRow(st, w, driverUnlocked))
}
