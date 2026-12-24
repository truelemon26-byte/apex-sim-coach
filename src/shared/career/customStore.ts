// Apex Wardrobe Creator → Driver & kit store.
// Items saved by Apex Wardrobe Creator land in <userData>/custom-store (custom-store-catalog.json + <id>.glb + <id>.webp +
// <id>.spec.json). This module turns catalogue entries into shop items the Driver & kit shop can buy and equip.
import { parseCatalog, isCustomItemId, type CatalogItem, type ComponentSpec, type StoreCategory } from './customStoreFormat'
import type { WearItem, WearSlot } from './catalog'
import type { CareerState } from './engine'

export { parseCatalog, isCustomItemId }
export type { CatalogItem, ComponentSpec, StoreCategory }

/** Prefix used in ATTIRE_FILES for custom-store models: 'custom-store/<id>.glb'. */
export const CUSTOM_FILE_PREFIX = 'custom-store/'
export const isCustomStoreFile = (file: string) => file.startsWith(CUSTOM_FILE_PREFIX)

export interface CustomWearItem extends WearItem {
  custom: true
  category: StoreCategory
  stillUrl: string
  specs: ComponentSpec[]
}

let registry: CustomWearItem[] = []
const listeners = new Set<() => void>()

/** Which Driver & kit slot a custom item occupies when equipped. */
export function customEquipSlot(category: StoreCategory): WearSlot | 'helmet' | 'paddock' {
  if (category === 'suit' || category === 'kit') return 'suit'
  if (category === 'gloves') return 'gloves'
  if (category === 'boots') return 'boots'
  if (category === 'helmet') return 'helmet'
  return 'paddock'
}

export function catalogToWearItems(items: CatalogItem[], urlFor: (file: string) => string = (f) => 'apexcustom://store/' + f): CustomWearItem[] {
  return items.map((it) => ({
    id: it.id,
    slot: (it.category === 'gloves' ? 'gloves' : it.category === 'boots' ? 'boots' : 'suit') as WearSlot,
    name: it.name,
    price: it.price,
    primary: '#e23b2f', secondary: '#ff7a2f', design: 'plain' as const,
    model: CUSTOM_FILE_PREFIX + it.glbFile,
    blurb: it.description || undefined,
    credit: it.credit || (it.personalUse ? 'Personal use only.' : undefined),
    custom: true as const,
    category: it.category,
    stillUrl: urlFor(it.stillFile),
    specs: it.specs ?? []
  }))
}

export function setCustomWearItems(items: CustomWearItem[]) { registry = items; for (const l of listeners) l() }
export function customWearItems(): CustomWearItem[] { return registry }
export function customWearById(id: string): CustomWearItem | undefined { return registry.find((w) => w.id === id) }
export function onCustomWearChange(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } }

export const wornCustom = (st: CareerState): string[] => Array.isArray((st as CareerState & { customWorn?: string[] }).customWorn) ? (st as CareerState & { customWorn?: string[] }).customWorn! : []

/** Buy a Wardrobe Creator item with Apex Credits (ledger entry), then wear it. */
export function buyCustomWear(st: CareerState, id: string, tx: (st: CareerState, amount: number, kind: 'racewear', label: string) => CareerState): CareerState {
  const w = customWearById(id)
  if (!w) throw new Error('Unknown Wardrobe Creator item.')
  if (st.wardrobe.includes(id)) throw new Error('Already in your kit bag.')
  const s = tx(st, -w.price, 'racewear', w.name)
  return equipCustomWear({ ...s, wardrobe: [...s.wardrobe, id] }, id)
}

/** Wear (or take off) a Wardrobe Creator item. Suit / full-kit items replace the overalls; helmet and paddock items are worn on top. */
export function equipCustomWear(st: CareerState, id: string): CareerState {
  const w = customWearById(id)
  if (!w) throw new Error('Unknown Wardrobe Creator item.')
  if (!st.wardrobe.includes(id)) throw new Error('Buy it first.')
  const slot = customEquipSlot(w.category)
  const worn = wornCustom(st)
  const isWorn = slot === 'suit' || slot === 'gloves' || slot === 'boots' ? st.avatar[slot] === id : worn.includes(id)
  let next: CareerState & { customWorn?: string[] } = { ...st }
  if (slot === 'suit' || slot === 'gloves' || slot === 'boots') {
    // taking off a custom piece returns to the free starter piece of that slot
    const starter = { suit: 's-white-suit', gloves: 'g-white-suit', boots: 'b-white-suit' }[slot]
    next = { ...next, avatar: { ...next.avatar, [slot]: isWorn ? starter : id } }
  } else {
    next.customWorn = isWorn ? worn.filter((x) => x !== id) : [...worn.filter((x) => customEquipSlot(customWearById(x)?.category ?? 'kit') !== slot), id]
  }
  return next
}

export function isCustomWorn(st: CareerState, id: string): boolean {
  const w = customWearById(id)
  if (!w) return false
  const slot = customEquipSlot(w.category)
  return slot === 'suit' || slot === 'gloves' || slot === 'boots' ? st.avatar[slot] === id : wornCustom(st).includes(id)
}

/** Custom model files the 3D driver should wear for this career (equipped suit/gloves/boots + worn helmet/paddock items). */
export function customAttireFor(st: CareerState, attire: Partial<Record<WearSlot, string>>): { attire: Partial<Record<WearSlot, string>>; extras: string[] } {
  const out = { ...attire }
  for (const s of ['suit', 'gloves', 'boots'] as WearSlot[]) { const w = customWearById(st.avatar[s]); if (w?.model) out[s] = w.model }
  const extras = wornCustom(st).map((id) => customWearById(id)?.model).filter((m): m is string => !!m)
  return { attire: out, extras }
}

/** One-line summary of the saved fitting specifications (bone, rig mode, scale, size, dimensions). */
export function specSummary(specs: ComponentSpec[]): string[] {
  return specs.map((s) => `${s.name}: ${s.bone.replace(/^mixamorig:?/, '')} · ${s.rigMode === 'skinned' ? 'skinned' : 'bone attach'} · scale ${s.scale.x}, ${s.scale.y}, ${s.scale.z} · size ${s.sizePreset} · ${s.dimensionsCm.x} × ${s.dimensionsCm.y} × ${s.dimensionsCm.z} cm`)
}
