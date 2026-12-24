// Apex Wardrobe Creator — shared types and pure logic (specification manifest, store catalogue, slot detection,
// size presets, bone naming). Used by the desktop app's main process, its UI and Apex Career Sim's custom-store reader.

export type Slot = 'helmet' | 'visor' | 'suit' | 'gloves' | 'boots' | 'cap' | 'paddock' | 'accessory'
export type StoreCategory = 'helmet' | 'suit' | 'gloves' | 'boots' | 'paddock' | 'kit'
export type RigMode = 'bone-attach' | 'skinned'
export type SizePreset = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'custom'
export interface Vec3 { x: number; y: number; z: number }

export const SLOTS: { id: Slot; label: string; bone: string; category: StoreCategory }[] = [
  { id: 'helmet', label: 'Helmet', bone: 'mixamorig:Head', category: 'helmet' },
  { id: 'visor', label: 'Visor', bone: 'mixamorig:Head', category: 'helmet' },
  { id: 'suit', label: 'Race suit', bone: 'mixamorig:Spine1', category: 'suit' },
  { id: 'gloves', label: 'Gloves', bone: 'mixamorig:LeftHand', category: 'gloves' },
  { id: 'boots', label: 'Boots', bone: 'mixamorig:LeftFoot', category: 'boots' },
  { id: 'cap', label: 'Cap / glasses', bone: 'mixamorig:Head', category: 'paddock' },
  { id: 'paddock', label: 'Jacket / paddock wear', bone: 'mixamorig:Spine2', category: 'paddock' },
  { id: 'accessory', label: 'Custom accessory', bone: 'mixamorig:Spine2', category: 'kit' }
]

export const STORE_CATEGORIES: { id: StoreCategory; label: string; apexSlot: 'helmet' | 'suit' | 'gloves' | 'boots' | 'paddock' | 'kit' }[] = [
  { id: 'helmet', label: 'Helmet', apexSlot: 'helmet' },
  { id: 'suit', label: 'Suit', apexSlot: 'suit' },
  { id: 'gloves', label: 'Gloves', apexSlot: 'gloves' },
  { id: 'boots', label: 'Boots', apexSlot: 'boots' },
  { id: 'paddock', label: 'Paddock wear', apexSlot: 'paddock' },
  { id: 'kit', label: 'Full driver kit', apexSlot: 'kit' }
]

/** Size presets as a multiplier of the auto-fitted size (M = as fitted). */
export const SIZE_PRESETS: Record<Exclude<SizePreset, 'custom'>, number> = { XS: 0.92, S: 0.96, M: 1, L: 1.04, XL: 1.08 }

export const v3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z })
export const r3 = (n: number) => Math.round(n * 1000) / 1000
export const rVec = (v: Vec3): Vec3 => ({ x: r3(v.x), y: r3(v.y), z: r3(v.z) })

/** One attached clothing component with its exact fitting specification. */
export interface ComponentSpec {
  id: string
  name: string
  slot: Slot
  bone: string
  rigMode: RigMode
  /** Local offset from the attachment bone (bone-attach) or from the driver root (skinned), in metres. */
  position: Vec3
  /** Local Euler rotation in degrees, XYZ order. */
  rotation: Vec3
  scale: Vec3
  sizePreset: SizePreset
  /** World-space bounding-box size of the fitted component, in centimetres (width X, height Y, depth Z). */
  dimensionsCm: Vec3
  vertexCount: number
  triangleCount: number
  materialCount: number
  sourceFile: string
  mirrored?: boolean
  baked?: boolean
}

export interface ItemSpec {
  format: 'apex-wardrobe-spec'
  version: 1
  id: string
  name: string
  price: number
  description: string
  category: StoreCategory
  credit: string
  personalUse: boolean
  createdAt: string
  updatedAt: string
  driver: { model: string; bones: number; heightCm: number }
  components: ComponentSpec[]
  files: { glb: string; still: string; combined?: string }
  units: { position: 'm'; rotation: 'deg'; dimensions: 'cm' }
}

export interface CatalogItem {
  id: string
  name: string
  price: number
  description: string
  category: StoreCategory
  slot: StoreCategory
  glbFile: string
  stillFile: string
  specFile: string
  specs: ComponentSpec[]
  credit: string
  personalUse: boolean
  createdAt: string
  updatedAt: string
}

export interface Catalog { format: 'apex-custom-store'; version: 1; updatedAt: string; items: CatalogItem[] }

export const CUSTOM_ID_PREFIX = 'wc-'
export const CATALOG_FILE = 'custom-store-catalog.json'

export function slugify(name: string): string {
  const s = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48)
  return s || 'item'
}

export function makeItemId(name: string, existing: Iterable<string> = []): string {
  const taken = new Set(existing)
  const base = CUSTOM_ID_PREFIX + slugify(name)
  if (!taken.has(base)) return base
  for (let i = 2; ; i++) if (!taken.has(base + '-' + i)) return base + '-' + i
}

export const isCustomItemId = (id: string) => /^wc-[a-z0-9][a-z0-9-]{0,60}$/.test(id)

/** File name slot detection: helmet/suit/glove/boot/cap/jacket… (British and US spellings). */
export function detectSlot(fileName: string): Slot {
  const n = fileName.toLowerCase().replace(/[_\-.]+/g, ' ')
  const has = (...w: string[]) => w.some((x) => n.includes(x))
  if (has('visor')) return 'visor'
  if (has('helmet', 'helm')) return 'helmet'
  if (has('glove', 'gauntlet')) return 'gloves'
  if (has('boot', 'shoe', 'footwear')) return 'boots'
  if (has('cap', 'glasses', 'sunglass', 'hat', 'beanie')) return 'cap'
  if (has('jacket', 'hoodie', 'paddock', 'coat', 'shirt', 'polo', 'trousers', 'jeans')) return 'paddock'
  if (has('suit', 'overall', 'racewear', 'kart suit')) return 'suit'
  return 'accessory'
}

export const slotBone = (slot: Slot) => SLOTS.find((s) => s.id === slot)?.bone ?? 'mixamorig:Spine2'

/** Store category suggested from the attached components. */
export function suggestCategory(slots: Slot[]): StoreCategory {
  const cats = new Set(slots.map((s) => SLOTS.find((x) => x.id === s)?.category ?? 'kit'))
  if (cats.size === 1) return [...cats][0]!
  return 'kit'
}

/** Default listing price (Apex Credits) per category. */
export const DEFAULT_PRICE: Record<StoreCategory, number> = { helmet: 2500, suit: 3000, gloves: 1200, boots: 1400, paddock: 1800, kit: 6000 }

/** Meshy / Mixamo bone-name aliases → Mixamo names used by Apex Career Sim's driver rig. */
const ALIAS: Record<string, string> = {
  spine02: 'spine', spine01: 'spine1', spine: 'spine2', neck: 'neck', head: 'head', headend: 'headtopend', hips: 'hips'
}
export function boneKey(name: string): string {
  const mixamo = /^mixamorig/i.test(name)
  const k = name.toLowerCase().replace(/^mixamorig[:_]?/, '').replace(/[^a-z0-9]/g, '')
  // Meshy's auto-rig names the spine chain Spine02 (bottom) → Spine01 → Spine (top); Mixamo names are kept as they are
  return mixamo ? k : (ALIAS[k] ?? k)
}

export function validateListing(input: { name: string; price: number; description: string; category: string }): string[] {
  const errs: string[] = []
  const name = (input.name ?? '').trim()
  if (!name) errs.push('Give the item a name.')
  if (name.length > 80) errs.push('The name can be at most 80 characters.')
  if (!Number.isFinite(input.price) || input.price < 0) errs.push('The price must be 0 (free) or more.')
  if (input.price > 1_000_000) errs.push('The price can be at most 1,000,000 Apex Credits.')
  if ((input.description ?? '').length > 400) errs.push('The description can be at most 400 characters.')
  if (!STORE_CATEGORIES.some((c) => c.id === input.category)) errs.push('Choose a store category.')
  return errs
}

export function cleanComponent(c: ComponentSpec): ComponentSpec {
  return { ...c, position: rVec(c.position), rotation: rVec(c.rotation), scale: rVec(c.scale), dimensionsCm: { x: Math.round(c.dimensionsCm.x * 10) / 10, y: Math.round(c.dimensionsCm.y * 10) / 10, z: Math.round(c.dimensionsCm.z * 10) / 10 } }
}

/** Add or replace an item in the catalogue (same id = update, keeps its original createdAt). */
export function upsertCatalog(cat: Catalog | null, item: CatalogItem, now = new Date().toISOString()): Catalog {
  const items = cat?.items ? [...cat.items] : []
  const i = items.findIndex((x) => x.id === item.id)
  if (i >= 0) items[i] = { ...item, createdAt: items[i]!.createdAt }
  else items.push(item)
  return { format: 'apex-custom-store', version: 1, updatedAt: now, items }
}

/** Tolerant catalogue reader: ignores malformed entries instead of failing the whole store. */
export function parseCatalog(text: string): Catalog {
  const empty: Catalog = { format: 'apex-custom-store', version: 1, updatedAt: '', items: [] }
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return empty }
  const list = Array.isArray(raw) ? raw : (raw as Catalog)?.items
  if (!Array.isArray(list)) return empty
  const items: CatalogItem[] = []
  for (const it of list as Partial<CatalogItem>[]) {
    if (!it || typeof it.id !== 'string' || !isCustomItemId(it.id) || typeof it.name !== 'string') continue
    const category = (STORE_CATEGORIES.some((c) => c.id === it.category) ? it.category : 'kit') as StoreCategory
    items.push({
      id: it.id, name: it.name.slice(0, 80), price: Math.max(0, Math.round(Number(it.price) || 0)), description: String(it.description ?? '').slice(0, 400),
      category, slot: category, glbFile: String(it.glbFile ?? it.id + '.glb'), stillFile: String(it.stillFile ?? it.id + '.webp'), specFile: String(it.specFile ?? it.id + '.spec.json'),
      specs: Array.isArray(it.specs) ? it.specs as ComponentSpec[] : [], credit: String(it.credit ?? ''), personalUse: !!it.personalUse,
      createdAt: String(it.createdAt ?? ''), updatedAt: String(it.updatedAt ?? it.createdAt ?? '')
    })
  }
  return { format: 'apex-custom-store', version: 1, updatedAt: String((raw as Catalog)?.updatedAt ?? ''), items }
}
