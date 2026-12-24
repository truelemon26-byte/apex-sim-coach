// Save to Apex: writes Wardrobe Creator items into Apex Career Sim's custom-store folder.
import { promises as fsp, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { CATALOG_FILE, parseCatalog, upsertCatalog, validateListing, cleanComponent, isCustomItemId, type Catalog, type CatalogItem, type ItemSpec } from '../shared/wardrobe'

/** Candidate Apex Career Sim userData folders (Electron uses the package productName "Apex Sim Coach"). */
export function apexUserDataCandidates(appData: string): string[] {
  return ['Apex Sim Coach', 'apex-sim-coach', 'Apex Career Sim', 'apex-career-sim'].map((n) => join(appData, n))
}

export async function detectApexUserData(appData: string): Promise<{ path: string; exists: boolean; candidates: { path: string; exists: boolean }[] }> {
  const candidates = [] as { path: string; exists: boolean }[]
  for (const p of apexUserDataCandidates(appData)) candidates.push({ path: p, exists: existsSync(p) })
  const found = candidates.find((c) => c.exists)
  return { path: (found ?? candidates[0]!).path, exists: !!found, candidates }
}

export const customStoreDir = (apexUserData: string) => join(apexUserData, 'custom-store')

export async function atomicWrite(file: string, data: string | Uint8Array): Promise<void> {
  await fsp.mkdir(dirname(file), { recursive: true })
  const tmp = file + '.tmp-' + process.pid + '-' + Date.now()
  await fsp.writeFile(tmp, data)
  await fsp.rename(tmp, file)
}

export async function readCatalog(dir: string): Promise<Catalog> {
  try { return parseCatalog(await fsp.readFile(join(dir, CATALOG_FILE), 'utf8')) } catch { return parseCatalog('') }
}

export interface SavePayload {
  id?: string
  name: string
  price: number
  description: string
  category: ItemSpec['category']
  credit: string
  personalUse: boolean
  driver: ItemSpec['driver']
  components: ItemSpec['components']
  glb: Uint8Array
  still: Uint8Array
  stillExt: 'webp' | 'png'
  combined?: Uint8Array
}

export async function saveToStore(dir: string, p: SavePayload, makeId: (name: string, existing: string[]) => string): Promise<{ item: CatalogItem; spec: ItemSpec; dir: string; catalog: Catalog }> {
  const errs = validateListing(p)
  if (errs.length) throw new Error(errs.join(' '))
  if (!p.components.length) throw new Error('Attach at least one clothing component before saving to Apex.')
  if (!p.glb?.byteLength) throw new Error('The baked model is empty.')
  const cat = await readCatalog(dir)
  const id = p.id && isCustomItemId(p.id) ? p.id : makeId(p.name, cat.items.map((i) => i.id))
  const now = new Date().toISOString()
  const glbFile = id + '.glb', stillFile = id + '.' + p.stillExt, specFile = id + '.spec.json'
  const components = p.components.map(cleanComponent)
  const prev = cat.items.find((i) => i.id === id)
  const spec: ItemSpec = {
    format: 'apex-wardrobe-spec', version: 1, id, name: p.name.trim(), price: Math.round(p.price), description: p.description.trim(), category: p.category,
    credit: p.credit.trim(), personalUse: p.personalUse, createdAt: prev?.createdAt || now, updatedAt: now, driver: p.driver, components,
    files: { glb: glbFile, still: stillFile, ...(p.combined ? { combined: id + '.driver.glb' } : {}) }, units: { position: 'm', rotation: 'deg', dimensions: 'cm' }
  }
  await atomicWrite(join(dir, glbFile), p.glb)
  await atomicWrite(join(dir, stillFile), p.still)
  if (p.combined) await atomicWrite(join(dir, id + '.driver.glb'), p.combined)
  await atomicWrite(join(dir, specFile), JSON.stringify(spec, null, 2))
  const item: CatalogItem = { id, name: spec.name, price: spec.price, description: spec.description, category: spec.category, slot: spec.category, glbFile, stillFile, specFile, specs: components, credit: spec.credit, personalUse: spec.personalUse, createdAt: spec.createdAt, updatedAt: now }
  const next = upsertCatalog(cat, item, now)
  await atomicWrite(join(dir, CATALOG_FILE), JSON.stringify(next, null, 2))
  return { item: next.items.find((i) => i.id === id)!, spec, dir, catalog: next }
}

export async function removeFromStore(dir: string, id: string): Promise<Catalog> {
  if (!isCustomItemId(id)) throw new Error('Not a Wardrobe Creator item.')
  const cat = await readCatalog(dir)
  const it = cat.items.find((i) => i.id === id)
  if (it) for (const f of [it.glbFile, it.stillFile, it.specFile, id + '.driver.glb']) await fsp.rm(join(dir, f), { force: true })
  const next: Catalog = { ...cat, updatedAt: new Date().toISOString(), items: cat.items.filter((i) => i.id !== id) }
  await atomicWrite(join(dir, CATALOG_FILE), JSON.stringify(next, null, 2))
  return next
}
