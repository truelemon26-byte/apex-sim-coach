// Career car ↔ real in-sim content. A career car counts in an event only when the telemetry car id
// matches one of its mapped stock ids/names or the mod car Liam linked to it.
import type { SimId } from '../types'
import type { CarEntry } from '../cars'
import { acStockStatus } from './acStock'
import { recCars, matchRecCar } from './recommended'
import { BODY, SERIES, norm, type CareerCar, type SeriesId, type SimMapping, type Stage } from './catalog'
import { applyCatalogueFacts } from './catalogueOverlay'
import { MOD_DOWNLOADS } from './modDownloadFolders'

export interface CarLink { sim: SimId; carId: string; name: string; auto?: boolean; source?: 'scanner' | 'manual' | 'modlist'; how?: 'folder-guess' | 'thumbnail-hint' | 'name' }
/** Recommended mod list plug-in format (e.g. from Assetto World research). */
export interface ModListEntry { series: SeriesId; tier: 1 | 2 | 3; carName: string; acFolderGuess?: string; url?: string }

export type MapStatus = 'installed' | 'stock-not-scanned' | 'stock-missing' | 'dlc-missing' | 'other-sim' | 'linked-mod' | 'needs-mod'
export interface MapRow { sim: SimId; label: string; status: MapStatus; ids: string[]; note?: string; ownership?: string; installedId?: string }

export { norm, BODY }
const SIM_NAME: Partial<Record<SimId, string>> = { ac: 'Assetto Corsa', ams2: 'AMS2', acc: 'ACC', rf2: 'rFactor 2', lmu: 'LMU', iracing: 'iRacing' }

/** Per-sim availability rows for one career car. `ownedSims` = sims Liam listed in his profile. */
export function mappingRows(car: CareerCar, library: CarEntry[], ownedSims: SimId[], link?: CarLink): MapRow[] {
  const rows: MapRow[] = []
  const acScanned = library.some((c) => c.sim === 'ac' && c.source === 'scanned')
  for (const m of car.sims) {
    const all = [...m.ids, ...Object.values(m.variants ?? {})] as string[]
    const label = SIM_NAME[m.sim] ?? m.sim
    if (m.sim === 'ac') {
      const hit = library.find((c) => c.sim === 'ac' && all.some((id) => id.toLowerCase() === c.id.toLowerCase()))
      const stock = acStockStatus(m.ids[0])
      const own = stock === 'dlc' ? 'Kunos paid DLC' : stock === 'base' ? 'Kunos base game' : 'listed'
      rows.push({ sim: 'ac', label, ids: all, ownership: own, note: m.note, installedId: hit?.id,
        status: hit ? 'installed' : !ownedSims.includes('ac') ? 'other-sim' : !acScanned ? 'stock-not-scanned' : stock === 'dlc' ? 'dlc-missing' : 'stock-missing' })
    } else {
      rows.push({ sim: m.sim, label, ids: all, note: m.note, ownership: m.ownership === 'dlc' ? `Paid DLC${m.dlcName ? ` (${m.dlcName})` : ''}` : 'Base game',
        status: ownedSims.includes(m.sim) ? 'stock-not-scanned' : 'other-sim' })
    }
  }
  if (link) rows.unshift({ sim: link.sim, label: SIM_NAME[link.sim] ?? link.sim, ids: [link.carId], status: 'linked-mod', note: `Linked: ${link.name}${link.auto ? ' (auto-linked by the scanner)' : ''}`, installedId: link.carId })
  if (!car.sims.length && !link) {
    const r = car.rec
    rows.push({ sim: 'ac', label: 'Assetto Corsa', ids: [], note: car.modNote,
      ownership: r?.stock ? (r.free ? 'Kunos base game (per list)' : 'Kunos paid DLC (per list)') : r ? `Free mod${r.csp ? ' · needs CSP' : ''}` : 'Mod',
      status: r?.stock ? (!ownedSims.includes('ac') ? 'other-sim' : !acScanned ? 'stock-not-scanned' : r.free ? 'stock-missing' : 'dlc-missing') : 'needs-mod' })
  }
  return rows
}

/** Can this career car be driven at all with what Liam has (stock in an owned sim, or a linked mod)? */
export function drivable(car: CareerCar, library: CarEntry[], ownedSims: SimId[], link?: CarLink): { ok: boolean; why: string; sims: SimId[] } {
  const rows = mappingRows(car, library, ownedSims, link)
  // a row with no known in-sim id can't be verified from telemetry, so it only counts once linked
  const good = rows.filter((r) => r.status === 'installed' || r.status === 'linked-mod' || (r.status === 'stock-not-scanned' && r.ids.length > 0))
  if (good.length) return { ok: true, why: good.map((r) => `${r.label}${r.status === 'stock-not-scanned' ? ' (stock — not confirmed by a scan)' : ''}`).join(', '), sims: [...new Set(good.map((r) => r.sim))] }
  return { ok: false, why: car.modNote ?? 'Needs a mod or another sim.', sims: [] }
}

/** Does a telemetry car id belong to this career car? Returns which in-sim id matched and whether the stage's own variant was used. */
export function carMatches(car: CareerCar, stage: Stage, sim: SimId, liveCar: string, link?: CarLink): { ok: boolean; variantUsed: boolean; expected?: string } {
  const live = norm(liveCar)
  if (link && link.sim === sim && (norm(link.carId) === live || norm(link.name) === live)) return { ok: true, variantUsed: true }
  for (const m of car.sims.filter((x) => x.sim === sim)) {
    const variant = m.variants?.[stage]
    const ids = [...m.ids, ...Object.values(m.variants ?? {})] as string[]
    if (ids.some((id) => norm(id) === live) || (m.match ?? []).some((words) => words.every((w) => live.includes(norm(w))))) {
      return { ok: true, variantUsed: !variant || norm(variant) === live, expected: variant }
    }
  }
  return { ok: false, variantUsed: false }
}

/** The in-sim car id to drive for a stage (variant if one exists). */
export function idForStage(m: SimMapping, stage: Stage): string {
  const order: Stage[] = ['race', 'stage2', 'stage1', 'street']
  for (const s of order.slice(order.indexOf(stage))) if (m.variants?.[s]) return m.variants[s]!
  return m.ids[0]
}

const slug = (s: string) => norm(s).replace(/ /g, '-')
const DEFAULT_PRICE = { 1: 6600, 2: 14000, 3: 26000 } as const

/** Career cars = catalogue + mod-list entries that don't duplicate a catalogue car. */
export function allCareerCars(modList: ModListEntry[] = []): CareerCar[] {
  const out = recCars()
  for (const m of modList) {
    if (!m || !m.carName || !m.series) continue
    const idx = out.findIndex((c) => norm(c.name) === norm(m.carName) || (MOD_DOWNLOADS[c.id]?.linkName !== undefined && norm(MOD_DOWNLOADS[c.id].linkName!) === norm(m.carName)))
    if (idx >= 0) { out[idx] = { ...out[idx], modUrl: m.url ?? out[idx].modUrl, acFolderGuess: m.acFolderGuess ?? out[idx].acFolderGuess }; continue }
    out.push({ id: `mod-${slug(m.carName)}`, series: m.series, tier: m.tier ?? 1, name: m.carName, era: 'mod', price: DEFAULT_PRICE[m.tier ?? 1] ?? 6600,
      drivetrain: 'FWD', class: m.series === 'kart' ? 'kart' : 'road', body: BODY[m.series], sims: [], modNote: 'Recommended mod — install it in Assetto Corsa, then rescan cars.',       modUrl: m.url, acFolderGuess: m.acFolderGuess })
  }
  const mapped = out.map((car) => applyCatalogueFacts(car))
  for (const [alias, source] of [['rec-touring-bmw-m3-e30-group-a', 'vin-bmw-m3-gra'], ['rec-touring-mercedes-benz-190e-evo-ii', 'vin-merc-190e']] as const) {
    const car = mapped.find((c) => c.id === source)
    if (car && !mapped.some((c) => c.id === alias)) mapped.push({ ...car, id: alias, tier: 1, dealerHidden: true })
  }
  return mapped
}

export function validateModList(raw: unknown): { entries: ModListEntry[]; errors: string[] } {
  const errors: string[] = []
  if (!Array.isArray(raw)) return { entries: [], errors: ['Expected a JSON array of {series, tier, carName, acFolderGuess, url}.'] }
  const entries: ModListEntry[] = []
  raw.forEach((r, i) => {
    const o = r as Record<string, unknown>
    if (!o || typeof o.carName !== 'string' || !o.carName.trim()) { errors.push(`#${i + 1}: carName missing`); return }
    if (!SERIES.some((s) => s.id === o.series)) { errors.push(`#${i + 1}: series must be one of ${SERIES.map((s) => s.id).join(', ')}`); return }
    const tier = Number(o.tier ?? 1)
    if (![1, 2, 3].includes(tier)) { errors.push(`#${i + 1}: tier must be 1, 2 or 3`); return }
    if (o.url !== undefined && (typeof o.url !== 'string' || !/^https?:\/\//.test(o.url))) { errors.push(`#${i + 1}: url must be http(s)`); return }
    entries.push({ series: o.series as SeriesId, tier: tier as 1 | 2 | 3, carName: o.carName.trim(), acFolderGuess: typeof o.acFolderGuess === 'string' ? o.acFolderGuess.trim() : undefined, url: o.url as string | undefined })
  })
  return { entries, errors }
}

/** Folder ids a career car's linked download installs as, plus any folder the catalogue already lists for it. */
function expectedFolders(car: CareerCar): string[] {
  const ids: string[] = []
  const dl = MOD_DOWNLOADS[car.id]
  if (dl) ids.push(dl.folder)
  if (car.acFolderGuess) ids.push(car.acFolderGuess)
  if (car.rec?.thumbHint) ids.push(car.rec.thumbHint)
  for (const m of car.sims) if (m.sim === 'ac' && m.ownership === 'mod') ids.push(...m.ids)
  return [...new Set(ids.map((id) => id.toLowerCase()))]
}

const loose = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')

/** Fallback when the folder differs: the installed ui_car.json name is the linked mod's name, with a matching brand and year when both are known. */
function downloadNameHit(car: CareerCar, c: CarEntry): boolean {
  const dl = MOD_DOWNLOADS[car.id]
  if (!dl) return false
  const want = loose(dl.name)
  const legacy = dl.linkName ? loose(dl.linkName) === loose(c.name) : false
  if (!want || (loose(c.name) !== want && !legacy && loose(c.id) !== loose(dl.folder))) return false
  if (c.brand && dl.brand && dl.brand !== 'Other' && loose(c.brand) !== loose(dl.brand) && !loose(c.brand).includes(loose(dl.brand)) && !loose(dl.brand).includes(loose(c.brand))) return false
  if (c.year && dl.year && Math.abs(c.year - Number(dl.year)) > 1) return false
  return true
}

/** Auto-link scanned AC cars to career cars: the folder the linked download installs as, else that mod's ui_car name, else exact folder match on acFolderGuess, else close name match. Manual links are kept. */
export function autoLinks(cars: CareerCar[], library: CarEntry[], existing: Record<string, CarLink>): Record<string, CarLink> {
  const out = { ...existing }
  const acCars = library.filter((c) => c.sim === 'ac' && c.source === 'scanned')
  for (const car of cars) {
    if (out[car.id] && !out[car.id].auto) continue
    const stockAc = car.sims.find((m) => m.sim === 'ac')
    if (stockAc && stockAc.ownership !== 'mod' && acCars.some((c) => stockAc.ids.includes(c.id))) continue // stock car present — no link needed
    const folders = expectedFolders(car)
    const byFolder = folders.length ? acCars.find((c) => folders.includes(c.id.toLowerCase())) : undefined
    if (byFolder) { out[car.id] = { sim: 'ac', carId: byFolder.id, name: byFolder.name, auto: true, source: 'modlist', how: 'folder-guess' }; continue }
    const byDownloadName = acCars.find((c) => downloadNameHit(car, c))
    if (byDownloadName) { out[car.id] = { sim: 'ac', carId: byDownloadName.id, name: byDownloadName.name, auto: true, source: 'scanner', how: 'name' }; continue }
    if (stockAc && acCars.some((c) => stockAc.ids.includes(c.id))) continue // stock car present — no link needed
    if (car.rec && !stockAc) {
      const m = matchRecCar(car, library)
      if (m) out[car.id] = { sim: 'ac', carId: m.car.id, name: m.car.name, auto: true, source: m.how === 'name' ? 'scanner' : 'modlist', how: m.how }
      else if (out[car.id]?.auto) delete out[car.id]
      continue
    }
    let hit = car.acFolderGuess ? acCars.find((c) => c.id.toLowerCase() === car.acFolderGuess!.toLowerCase()) : undefined
    if (!hit && !stockAc) {
      const want = norm(car.name).split(' ').filter((w) => w.length > 1 && !['vw', 'the', 'classic', 'club', 'racer', 'kart'].includes(w))
      hit = acCars.find((c) => c.isMod && want.length >= 2 && want.every((w) => norm(`${c.name} ${c.id} ${c.brand ?? ''}`).includes(w)))
    }
    if (hit) out[car.id] = { sim: 'ac', carId: hit.id, name: hit.name, auto: true, source: car.acFolderGuess ? 'modlist' : 'scanner' }
    else if (out[car.id]?.auto) delete out[car.id]
  }
  return out
}
