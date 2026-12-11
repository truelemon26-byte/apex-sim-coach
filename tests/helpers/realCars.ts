// Materialises tests/fixtures/ac-cars/laptop-ac-cars.json (a real extract of Liam's installed AC cars) as an AC
// content/cars folder and scans it with the app's own scanner, so tests exercise the real parsing path.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { scanAcCars } from '../../src/main/cars/scanner'
import { installedFromLibrary } from '../../src/shared/career/grid'
import type { CarEntry } from '../../src/shared/cars'

interface Fx { _SOURCE: string; cars: { id: string; ui: string; packed: boolean; data: Record<string, string> | null }[] }
export const realFixture = (): Fx => JSON.parse(readFileSync(join(__dirname, '..', 'fixtures', 'ac-cars', 'laptop-ac-cars.json'), 'utf8'))

export async function realCars(): Promise<{ entries: CarEntry[]; installed: ReturnType<typeof installedFromLibrary> }> {
  const root = mkdtempSync(join(tmpdir(), 'apexfair-'))
  for (const c of realFixture().cars) {
    mkdirSync(join(root, c.id, 'ui'), { recursive: true })
    writeFileSync(join(root, c.id, 'ui', 'ui_car.json'), c.ui)
    writeFileSync(join(root, c.id, 'car.kn5'), 'x')
    if (c.packed) writeFileSync(join(root, c.id, 'data.acd'), 'x')
    if (c.data) { mkdirSync(join(root, c.id, 'data'), { recursive: true }); for (const [f, t] of Object.entries(c.data)) writeFileSync(join(root, c.id, 'data', f), t) }
  }
  const entries = await scanAcCars(root)
  return { entries, installed: installedFromLibrary(entries, {}) }
}
