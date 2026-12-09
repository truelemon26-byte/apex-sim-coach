// Lists an installed Assetto Corsa car's skins (content/cars/<car>/skins/<skin>/ui_skin.json).
import { promises as fs, existsSync } from 'fs'
import { join } from 'path'
import type { CarEntry } from '../../shared/cars'
import { dirs, lenientJson } from '../tracks/scanner'

export async function listAcSkins(carId: string, cars: CarEntry[]): Promise<{ id: string; name: string; number?: string }[]> {
  const car = cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === String(carId).toLowerCase() && c.path)
  if (!car?.path) return []
  const root = join(car.path, 'skins')
  if (!existsSync(root)) return []
  const out: { id: string; name: string; number?: string }[] = []
  for (const id of await dirs(root)) {
    let meta: Record<string, unknown> = {}
    try { meta = lenientJson(await fs.readFile(join(root, id, 'ui_skin.json'), 'utf8')) ?? {} } catch { meta = {} }
    const name = typeof meta.skinname === 'string' && meta.skinname.trim() ? meta.skinname.trim() : id.replace(/_/g, ' ')
    out.push({ id, name, number: meta.number != null ? String(meta.number) : undefined })
  }
  return out.slice(0, 200)
}
