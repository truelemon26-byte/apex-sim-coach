// Phase 3 · C1 setup wizard checks: looks at the real folders on this PC (never writes anything).
import { existsSync } from 'fs'
import { join } from 'path'
import type { CarEntry } from '../shared/cars'
import { classifySetup, cleanAcRootInput, type SetupRaw, type SetupReport } from '../shared/setup/wizard'

export interface SetupDeps {
  cars: CarEntry[]
  documentsDir: string
  acRootOverride?: string
  platform?: string
  findContentManager: () => Promise<string | null>
  acRootFrom: (cars: CarEntry[]) => string | null
  steamLibraries: () => Promise<string[]>
  pureInstalled: (acRoot: string, docs: string) => Promise<boolean>
  twoReal: (acRoot: string, docs: string) => Promise<{ installed: boolean; version: string | null; csp: { present: boolean; build: number | null } }>
  trophies: () => Promise<{ installed: number; total: number }>
  exists?: (p: string) => boolean
}

/** A folder counts as Assetto Corsa when it has acs.exe (or acs_pro.exe) or a content\\cars folder. */
export function looksLikeAcRoot(p: string, exists: (p: string) => boolean = existsSync): boolean {
  return exists(join(p, 'acs.exe')) || exists(join(p, 'acs_pro.exe')) || exists(join(p, 'content', 'cars'))
}
/** CSP lives in <AC>\\extension with its loader dwrite.dll next to acs.exe. */
export function cspPresent(acRoot: string, exists: (p: string) => boolean = existsSync): boolean {
  return exists(join(acRoot, 'extension')) && (exists(join(acRoot, 'dwrite.dll')) || exists(join(acRoot, 'extension', 'config')))
}

export async function findAcRoot(d: SetupDeps): Promise<{ root: string | null; source: SetupRaw['acRootSource'] }> {
  const exists = d.exists ?? existsSync
  const typed = d.acRootOverride ? cleanAcRootInput(d.acRootOverride) : null
  if (typed && looksLikeAcRoot(typed, exists)) return { root: typed, source: 'settings' }
  const scanned = d.acRootFrom(d.cars)
  if (scanned) return { root: scanned, source: 'car-scan' }
  for (const lib of await d.steamLibraries().catch(() => [] as string[])) {
    const p = join(lib, 'steamapps', 'common', 'assettocorsa')
    if (looksLikeAcRoot(p, exists)) return { root: p, source: 'steam' }
  }
  return { root: null, source: null }
}

export async function runSetupCheck(d: SetupDeps): Promise<SetupReport> {
  const exists = d.exists ?? existsSync
  const docs = join(d.documentsDir, 'Assetto Corsa')
  const { root, source } = await findAcRoot(d)
  const [cmExe, two, trophies, pure] = await Promise.all([
    d.findContentManager().catch(() => null),
    root ? d.twoReal(root, docs).catch(() => null) : Promise.resolve(null),
    d.trophies().catch(() => ({ installed: 0, total: 0 })),
    root ? d.pureInstalled(root, docs).catch(() => false) : Promise.resolve(false)
  ])
  const csp = root ? { present: (two?.csp.present ?? false) || cspPresent(root, exists), build: two?.csp.build ?? null } : { present: false, build: null }
  return classifySetup({ acRoot: root, acRootSource: source, cmExe, csp, pure: { installed: pure }, twoReal: { installed: !!two?.installed, version: two?.version ?? null }, trophies, platform: d.platform ?? process.platform })
}
