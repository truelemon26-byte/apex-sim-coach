// Lists an installed Assetto Corsa car's skins (content/cars/<car>/skins/<skin>/ui_skin.json).
import { promises as fs, existsSync } from 'fs'
import { join } from 'path'
import type { CarEntry } from '../../shared/cars'
import { dirs, lenientJson } from '../tracks/scanner'
import { beginContentScan } from '../contentGate'

const skinCache = new Map<string, { id: string; name: string; number?: string }[]>()
export function cachedSkins(carId: string) { return skinCache.get(carId.toLowerCase()) ?? null }

export async function listAcSkins(carId: string, cars: CarEntry[]): Promise<{ id: string; name: string; number?: string }[]> {
  const key = String(carId).toLowerCase()
  if (!beginContentScan('skins')) return skinCache.get(key) ?? []
  const car = cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === key && c.path)
  if (!car?.path) return []
  const root = join(car.path, 'skins')
  if (!existsSync(root)) return []
  const out: { id: string; name: string; number?: string }[] = []
  for (const id of await dirs(root)) {
    if (id.toLowerCase() === 'apex_player') continue
    let meta: Record<string, unknown> = {}
    try { meta = lenientJson(await fs.readFile(join(root, id, 'ui_skin.json'), 'utf8')) ?? {} } catch { meta = {} }
    const name = typeof meta.skinname === 'string' && meta.skinname.trim() ? meta.skinname.trim() : id.replace(/_/g, ' ')
    out.push({ id, name, number: meta.number != null ? String(meta.number) : undefined })
  }
  const list = out.slice(0, 200)
  skinCache.set(key, list)
  return list
}
