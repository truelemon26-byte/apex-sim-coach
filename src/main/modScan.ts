// Phase 3 · C2 real Assetto Corsa content scan for the mod dependency check: folder names only (fast, read-only).
// A missing or unreadable Assetto Corsa folder never throws: the scan comes back with acRoot null (every dependency
// then shows Unknown) or with an error note.
import { promises as fs } from 'fs'
import { join } from 'path'
import type { AcContentScan } from '../shared/career/modDeps'
import { beginContentScan } from './contentGate'

let cachedScan: AcContentScan | null = null
export function cachedAcContent(): AcContentScan | null { return cachedScan }

async function subdirs(p: string): Promise<string[]> {
  try { return (await fs.readdir(p, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name) } catch { return [] }
}

/** Layouts of a multi-layout AC track: ui/<layout> folders, or <layout>/data folders. Single-layout tracks have none. */
export async function trackLayouts(trackDir: string): Promise<string[]> {
  const ui = (await subdirs(join(trackDir, 'ui'))).filter((x) => x.toLowerCase() !== 'ui')
  if (ui.length) return ui
  const out: string[] = []
  for (const d of await subdirs(trackDir)) if (!['ai', 'data', 'ui', 'extension', 'skins', 'texture'].includes(d.toLowerCase()) && (await subdirs(join(trackDir, d))).some((x) => x.toLowerCase() === 'data')) out.push(d)
  return out
}

export async function scanAcContent(acRoot: string | null, now = () => new Date().toISOString()): Promise<AcContentScan> {
  if (!beginContentScan('mods')) return cachedScan ?? { acRoot: null, cars: [], tracks: [], scannedAt: now() }
  if (!acRoot) { cachedScan = { acRoot: null, cars: [], tracks: [], scannedAt: now() }; return cachedScan }
  try {
    await fs.access(join(acRoot, 'content'))
  } catch { cachedScan = { acRoot: null, cars: [], tracks: [], scannedAt: now(), error: `No content folder in ${acRoot}` }; return cachedScan }
  const cars = await subdirs(join(acRoot, 'content', 'cars'))
  const tracks: AcContentScan['tracks'] = []
  for (const folder of await subdirs(join(acRoot, 'content', 'tracks'))) tracks.push({ folder, layouts: await trackLayouts(join(acRoot, 'content', 'tracks', folder)) })
  cachedScan = { acRoot, cars: cars.sort(), tracks: tracks.sort((a, b) => a.folder.localeCompare(b.folder)), scannedAt: now() }
  return cachedScan
}
