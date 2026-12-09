// AMS2 / Project CARS 2 track discovery. The install root holds engine folders (Audio, GUI, Pakfiles,
// Vehicles, ...); the tracks themselves are .bff paks in <install>/Pakfiles/TRACKS. We never list
// root folders: the library is the built-in layout catalogue, and a layout is marked "on disk"
// when its .bff exists. Layouts on disk that aren't in the catalogue (mods/new DLC) are added.
import { promises as fs, existsSync } from 'fs'
import { join } from 'path'
import type { SimId } from '../../shared/types'
import { builtinFor, trackKey, type TrackEntry } from '../../shared/tracklib/library'
import { circuitById } from '../../shared/tracklib/circuits'
import { AMS2_LAYOUTS, ams2LayoutName, classifyAms2File } from '../../shared/tracklib/ams2'

async function files(p: string): Promise<string[]> {
  try { return (await fs.readdir(p, { withFileTypes: true })).filter((d) => d.isFile()).map((d) => d.name) } catch { return [] }
}

/**
 * Resolves a folder (Steam install or user-added) to its Pakfiles/TRACKS folder, if it has one.
 * Accepts the install root, the Pakfiles folder or the TRACKS folder itself. Case-insensitive.
 */
export async function ams2TracksDir(p: string): Promise<string | null> {
  const sub = async (dir: string, want: string) => {
    try { const hit = (await fs.readdir(dir)).find((n) => n.toLowerCase() === want.toLowerCase()); return hit ? join(dir, hit) : null } catch { return null }
  }
  if (!existsSync(p)) return null
  if (/[\\/]tracks[\\/]?$/i.test(p)) return p
  const direct = await sub(p, 'TRACKS')
  if (direct) return direct
  const pak = await sub(p, 'Pakfiles')
  return pak ? sub(pak, 'TRACKS') : null
}

export interface Ams2DiskLayout { layout: string; pak: string; hasPhysics: boolean }

export async function readAms2TrackPaks(tracksDir: string): Promise<Ams2DiskLayout[]> {
  const names = await files(tracksDir)
  const layouts = new Map<string, { pak?: string; physics: boolean }>()
  for (const f of names) {
    const c = classifyAms2File(f)
    if (!c || c.kind === 'other' || c.kind === 'group') continue
    const cur = layouts.get(c.layout) ?? { physics: false }
    if (c.kind === 'physics') cur.physics = true
    else if (!cur.pak || !c.seasonal) cur.pak = join(tracksDir, f)
    layouts.set(c.layout, cur)
  }
  const out: Ams2DiskLayout[] = []
  for (const [layout, v] of layouts) {
    // genuine track data: a layout pak with its physics pak (official content and track mods ship both)
    if (v.pak && v.physics) out.push({ layout, pak: v.pak, hasPhysics: true })
  }
  return out.sort((a, b) => a.layout.localeCompare(b.layout))
}

function entryFor(sim: SimId, file: string, pak: string | undefined): TrackEntry {
  const l = ams2LayoutName(file)
  const c = l.circuit ? circuitById(l.circuit) : undefined
  return {
    key: trackKey(sim, file), sim, name: l.name, layout: file, layoutName: l.layout, folder: file, source: 'list',
    path: pak, pakFile: pak, country: l.country ?? c?.country, circuit: c?.id, builtinId: builtinFor(`${l.name} ${l.layout ?? ''}`, c?.id) ?? builtinFor(l.name, c?.id),
    lengthM: c?.length, lengthSource: c?.length ? 'published' : undefined,
    aliases: [file, l.name, l.layout ? `${l.name} ${l.layout}` : '', l.layout ? `${l.name} - ${l.layout}` : ''].filter(Boolean)
  }
}

/** Built-in catalogue + disk-detected layouts from genuine Pakfiles/TRACKS folders. */
export async function ams2Library(sim: SimId, tracksDirs: string[]): Promise<{ entries: TrackEntry[]; onDisk: number; extra: number }> {
  const disk = new Map<string, string>()
  for (const d of tracksDirs) for (const x of await readAms2TrackPaks(d)) if (!disk.has(x.layout)) disk.set(x.layout, x.pak)
  const entries = AMS2_LAYOUTS.map((l) => entryFor(sim, l.file, disk.get(l.file)))
  let extra = 0
  for (const [layout, pak] of disk) if (!AMS2_LAYOUTS.some((l) => l.file === layout)) { entries.push({ ...entryFor(sim, layout, pak), source: 'mod', isMod: true }); extra++ }
  return { entries, onDisk: disk.size, extra }
}
