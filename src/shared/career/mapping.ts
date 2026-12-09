// Career car ↔ real in-sim content. A career car counts in an event only when the telemetry car id
// matches one of its mapped stock ids/names or the mod car Liam linked to it.
import type { SimId } from '../types'
import type { CarEntry } from '../cars'
import { acStockStatus } from './acStock'
import { CAREER_CARS, type CareerCar, type SeriesId, type SimMapping, type Stage } from './catalog'

export interface CarLink { sim: SimId; carId: string; name: string; auto?: boolean; source?: 'scanner' | 'manual' | 'modlist' }
/** Recommended mod list plug-in format (e.g. from Assetto World research). */
export interface ModListEntry { series: SeriesId; tier: 1 | 2 | 3; carName: string; acFolderGuess?: string; url?: string }

export type MapStatus = 'installed' | 'stock-not-scanned' | 'stock-missing' | 'dlc-missing' | 'other-sim' | 'linked-mod' | 'needs-mod'
export interface MapRow { sim: SimId; label: string; status: MapStatus; ids: string[]; note?: string; ownership?: string; installedId?: string }

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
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
  if (!car.sims.length && !link) rows.push({ sim: 'ac', label: 'Assetto Corsa', ids: [], status: 'needs-mod', note: car.modNote })
  return rows
}

/** Can this career car be driven at all with what Liam has (stock in an owned sim, or a linked mod)? */
export function drivable(car: CareerCar, library: CarEntry[], ownedSims: SimId[], link?: CarLink): { ok: boolean; why: string; sims: SimId[] } {
  const rows = mappingRows(car, library, ownedSims, link)
  const good = rows.filter((r) => r.status === 'installed' || r.status === 'linked-mod' || r.status === 'stock-not-scanned')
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
const BODY: Record<SeriesId, CareerCar['body']> = { hothatch: 'hatch', kart: 'kart', vwclub: 'hatch', rally: 'rally' }

/** Career cars = catalogue + mod-list entries that don't duplicate a catalogue car. */
export function allCareerCars(modList: ModListEntry[] = []): CareerCar[] {
  const out = [...CAREER_CARS]
  for (const m of modList) {
    if (!m || !m.carName || !m.series) continue
    const idx = out.findIndex((c) => norm(c.name) === norm(m.carName))
    if (idx >= 0) { out[idx] = { ...out[idx], modUrl: m.url ?? out[idx].modUrl, acFolderGuess: m.acFolderGuess ?? out[idx].acFolderGuess }; continue }
    out.push({ id: `mod-${slug(m.carName)}`, series: m.series, tier: m.tier ?? 1, name: m.carName, era: 'mod', price: DEFAULT_PRICE[m.tier ?? 1] ?? 6600,
      drivetrain: 'FWD', class: m.series === 'kart' ? 'kart' : 'road', body: BODY[m.series], sims: [], modNote: 'Recommended mod — install it in Assetto Corsa, then rescan cars.', modUrl: m.url, acFolderGuess: m.acFolderGuess })
  }
  return out
}

export function validateModList(raw: unknown): { entries: ModListEntry[]; errors: string[] } {
  const errors: string[] = []
  if (!Array.isArray(raw)) return { entries: [], errors: ['Expected a JSON array of {series, tier, carName, acFolderGuess, url}.'] }
  const entries: ModListEntry[] = []
  raw.forEach((r, i) => {
    const o = r as Record<string, unknown>
    if (!o || typeof o.carName !== 'string' || !o.carName.trim()) { errors.push(`#${i + 1}: carName missing`); return }
    if (!['hothatch', 'kart', 'vwclub', 'rally'].includes(String(o.series))) { errors.push(`#${i + 1}: series must be hothatch, kart, vwclub or rally`); return }
    const tier = Number(o.tier ?? 1)
    if (![1, 2, 3].includes(tier)) { errors.push(`#${i + 1}: tier must be 1, 2 or 3`); return }
    if (o.url !== undefined && (typeof o.url !== 'string' || !/^https?:\/\//.test(o.url))) { errors.push(`#${i + 1}: url must be http(s)`); return }
    entries.push({ series: o.series as SeriesId, tier: tier as 1 | 2 | 3, carName: o.carName.trim(), acFolderGuess: typeof o.acFolderGuess === 'string' ? o.acFolderGuess.trim() : undefined, url: o.url as string | undefined })
  })
  return { entries, errors }
}

/** Auto-link scanned AC cars to career cars: exact folder match on acFolderGuess, else close name match. Manual links are kept. */
export function autoLinks(cars: CareerCar[], library: CarEntry[], existing: Record<string, CarLink>): Record<string, CarLink> {
  const out = { ...existing }
  const acCars = library.filter((c) => c.sim === 'ac' && c.source === 'scanned')
  for (const car of cars) {
    if (out[car.id] && !out[car.id].auto) continue
    const stockAc = car.sims.find((m) => m.sim === 'ac')
    if (stockAc && acCars.some((c) => stockAc.ids.includes(c.id))) continue // stock car present — no link needed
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
