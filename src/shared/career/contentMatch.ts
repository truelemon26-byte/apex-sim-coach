// Match catalogue cars and tracks to a scanned Assetto Corsa install.
// Folder ids, layout subfolders, Kunos ks_ prefixes, mod-pack prefixes and _v2 suffixes all count.
// ui_car.json / ui_track.json names are the fallback when the folder id is unknown.

export interface ScannedCar { id: string; name: string; sim?: string }
export interface ScannedTrack { folder?: string; name: string; layout?: string; sim?: string }

const ALIASES: Record<string, string[]> = {
  'vin-lotus-25': ['ks_lotus_25'],
  'vin-lotus-49': ['lotus_49'],
  'vin-cobra-427': ['shelby_cobra_427sc'],
  'vin-porsche-904-6': ['ac_legends_gtc_porsche_904'],
  'rally-595': [],
  'vw-beetle': [],
}

const TRACK_ALIASES: Record<string, { folder: string; layout?: string }> = {
  'monza junior (1966)': { folder: 'ks_monza66', layout: 'junior' },
  'monza 1966 road': { folder: 'ks_monza66', layout: 'road' },
  'monza 1966 (wsc 10km)': { folder: 'ks_monza66', layout: 'wsc' },
  'nurburgring gp': { folder: 'ks_nurburgring', layout: 'layout_gp_a' },
  'nurburgring sprint': { folder: 'ks_nurburgring', layout: 'layout_sprint_a' },
  'targa florio (full circuit)': { folder: 'simtraxx_targa_florio', layout: 'full_circuit' },
  'spa-francorchamps 1966': { folder: 'spa_1966' },
  'rouen-les-essarts 1962': { folder: 'rouen_1962', layout: 'long' },
}

export function normContent(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim()
}

function stripFolder(id: string): string {
  return id.toLowerCase().replace(/^ks_/, '').replace(/_v\d+$/i, '').replace(/_s\d+$/i, '')
}

function folderHit(want: string, id: string): boolean {
  const a = want.toLowerCase()
  const b = id.toLowerCase()
  if (a === b) return true
  const sa = stripFolder(a)
  const sb = stripFolder(b)
  if (sa === sb) return true
  // mod-pack prefix: ac_legends_gtc_porsche_904 ends with the known id, or the reverse
  return b.endsWith('_' + a) || a.endsWith('_' + b) || sb.endsWith('_' + sa) || sa.endsWith('_' + sb)
}

function nameHit(want: string, got: string): boolean {
  const a = normContent(want)
  const b = normContent(got)
  if (!a || !b) return false
  if (a === b || b.includes(a) || a.includes(b)) return true
  const stop = new Set(['the', 'and', 'car', 'type', 'grand', 'prix'])
  const ta = a.split(' ').filter((t) => t.length > 1 && !stop.has(t))
  const tb = new Set(b.split(' ').filter((t) => t.length > 1 && !stop.has(t)))
  if (!ta.length) return false
  const hits = ta.filter((t) => tb.has(t) || [...tb].some((u) => u.replace(/\//g, '') === t.replace(/\//g, '')))
  return hits.length >= Math.min(ta.length, 2) && hits.length / ta.length >= 0.6
}

export function carFolderIds(car: { id?: string; sims?: { sim: string; ids: string[] }[]; acFolderGuess?: string }): string[] {
  const ids = [...(ALIASES[car.id ?? ''] ?? [])]
  for (const sim of car.sims ?? []) if (sim.sim === 'ac') ids.push(...sim.ids)
  if (car.acFolderGuess) ids.push(car.acFolderGuess)
  return [...new Set(ids.map((id) => id.toLowerCase()))]
}

export function findInstalledCar(want: { id?: string; name: string; sims?: { sim: string; ids: string[] }[]; acFolderGuess?: string }, cars: ScannedCar[]): ScannedCar | undefined {
  const ac = cars.filter((c) => !c.sim || c.sim === 'ac')
  const ids = carFolderIds(want)
  const byFolder = ac.find((c) => ids.some((id) => folderHit(id, c.id)))
  if (byFolder) return byFolder
  // A classic 595 must not match the modern Kunos Abarth 595 SS.
  if (want.id === 'rally-595') return ac.find((c) => nameHit(want.name, c.name) && !/595ss|595 ss/i.test(c.id + ' ' + c.name))
  if (want.id === 'vw-beetle') return ac.find((c) => /beetle/i.test(c.id + ' ' + c.name))
  return ac.find((c) => nameHit(want.name, c.name))
}

export function findInstalledTrack(want: { name: string; folder?: string; layout?: string }, tracks: ScannedTrack[]): ScannedTrack | undefined {
  const ac = tracks.filter((t) => !t.sim || t.sim === 'ac')
  const alias = Object.entries(TRACK_ALIASES).find(([name]) => normContent(name) === normContent(want.name))?.[1]
  const folder = (want.folder || alias?.folder || '').toLowerCase()
  const layout = (want.layout || alias?.layout || '').toLowerCase()
  if (folder) {
    const hits = ac.filter((t) => t.folder && folderHit(folder, t.folder))
    if (layout) {
      const exact = hits.find((t) => (t.layout ?? '').toLowerCase() === layout)
      if (exact) return exact
    } else if (hits[0]) return hits[0]
  }
  return ac.find((t) => nameHit(want.name, t.name) && (!layout || !t.layout || t.layout.toLowerCase() === layout))
}
