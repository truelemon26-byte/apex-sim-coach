// Persists the car library (carlib.json) and rescans on demand.
import type { SimId } from '../../shared/types'
import type { CarLibrary } from '../../shared/cars'
import { builtinCars } from '../../shared/cars'
import { scanCars } from './scanner'
import { store } from '../storage'
import { beginContentScan } from '../contentGate'

const FILE = 'carlib.json'

export class CarLibraryService {
  lib: CarLibrary = { cars: [...builtinCars('acc'), ...builtinCars('ams2'), ...builtinCars('iracing'), ...builtinCars('lmu')], reports: [], scannedAt: null }
  private loaded = false
  private scanning: Promise<CarLibrary> | null = null

  async load(): Promise<CarLibrary> {
    if (this.loaded) return this.lib
    const saved = await store.readJson<CarLibrary | null>(FILE, null)
    if (saved?.cars?.length) this.lib = saved
    this.loaded = true
    return this.lib
  }

  async rescan(extra: { sim: SimId; path: string }[]): Promise<CarLibrary> {
    if (!beginContentScan('cars')) return this.load()
    if (this.scanning) return this.scanning
    this.scanning = (async () => {
      this.lib = await scanCars(extra)
      this.loaded = true
      await store.writeJson(FILE, this.lib)
      return this.lib
    })().finally(() => { this.scanning = null })
    return this.scanning
  }
}
