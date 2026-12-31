// Career imagery from the user's own Assetto Corsa install: car skin previews
// (content/cars/<car>/skins/<skin>/preview.jpg, or livery.png when the skin has no preview), a car
// ui/preview image when no skin has one, and track previews/outlines
// (content/tracks/<track>/ui[/<layout>]/preview.png, outline.png). Manufacturer badges (badge.png,
// logo.png) are deliberately never read. Images are served by the apeximg:// protocol, which only
// returns files from this allow-list.
import { existsSync, promises as fs, readdirSync } from 'fs'
import { join, resolve } from 'path'
import type { CarEntry } from '../../shared/cars'
import { parseUiCar, type CarBio } from '../../shared/cars/uiBio'
import type { TrackEntry } from '../../shared/tracklib/library'

const allowed = new Set<string>()
const allow = (p: string | undefined) => { if (p) allowed.add(resolve(p)); return p }
const userImages = new Set<string>()
/** v1.4.2: the driver photo Liam picks is copied into the app's data folder and allowed by exact path. */
export const allowUserImage = (p: string) => { userImages.add(resolve(p)); return p }
export const isAllowedImage = (p: string) => (allowed.has(resolve(p)) && /(preview\.(jpe?g|png)|livery\.png|outline\.png)$/i.test(p)) || ((userImages.has(resolve(p)) || /[/\\]ApexCareerScreenshots[/\\]/i.test(p)) && /driver-photo-\d+\.(jpe?g|png|webp)$/i.test(p))

const PREVIEW_FILE = /^preview\.(jpe?g|png)$/i
const LIVERY_FILE = /^livery\.png$/i

async function dirs(root: string) { try { return (await fs.readdir(root, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name) } catch { return [] } }
async function names(dir: string) { try { return await fs.readdir(dir) } catch { return [] as string[] } }
/** First file in `dir` whose name matches, compared case-insensitively (mods ship Preview.JPG and preview.jpg). */
async function matchFile(dir: string, re: RegExp): Promise<string | undefined> {
  const hit = (await names(dir)).find((n) => re.test(n))
  return hit ? join(dir, hit) : undefined
}

/** Skin image Content Manager would show: preview.jpg/png, else the skin's livery.png. */
async function skinImage(dir: string): Promise<string | undefined> {
  return (await matchFile(dir, PREVIEW_FILE)) ?? (await matchFile(dir, LIVERY_FILE))
}

/**
 * Folder for an AC car id. The scanner's path wins. If that id was not scanned but sits next to a car
 * that was (content/cars/<id>), use that folder — the launch already uses the folder name.
 */
async function carDir(carId: string, cars: CarEntry[]): Promise<string | null> {
  const id = String(carId).toLowerCase()
  const hit = cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === id && c.path && existsSync(c.path))
  if (hit?.path) return hit.path
  for (const c of cars) {
    if (c.sim !== 'ac' || !c.path) continue
    const parent = resolve(c.path, '..')
    const match = (await names(parent)).find((n) => n.toLowerCase() === id)
    if (match && existsSync(join(parent, match))) return join(parent, match)
  }
  return null
}

export interface CarMedia { preview?: string; previewStamp?: number; skins: { id: string; preview: string }[] }
export async function carMedia(carId: string, cars: CarEntry[], skin?: string | null): Promise<CarMedia> {
  const root = await carDir(carId, cars)
  if (!root) return { skins: [] }
  const skinsName = (await names(root)).find((n) => n.toLowerCase() === 'skins')
  const skinsRoot = join(root, skinsName ?? 'skins')
  const skins: { id: string; preview: string }[] = []
  for (const id of (await dirs(skinsRoot)).slice(0, 200)) {
    const p = await skinImage(join(skinsRoot, id))
    if (p) skins.push({ id, preview: allow(p)! })
  }
  const wanted = skin ? skins.find((s) => s.id.toLowerCase() === skin.toLowerCase()) : undefined
  const fromSkin = wanted?.preview ?? skins[0]?.preview
  // No skin picture: the car's own ui/preview (never badge.png or logo.png).
  const uiName = (await names(root)).find((n) => n.toLowerCase() === 'ui')
  const fromUi = fromSkin ? undefined : await matchFile(join(root, uiName ?? 'ui'), PREVIEW_FILE)
  const fromRoot = fromSkin || fromUi ? undefined : await matchFile(root, PREVIEW_FILE)
  const preview = fromSkin ?? (fromUi ? allow(fromUi) : undefined) ?? (fromRoot ? allow(fromRoot) : undefined)
  let previewStamp: number | undefined
  if (preview) { try { previewStamp = (await fs.stat(preview)).mtimeMs } catch { /* stamp is optional */ } }
  return { preview, previewStamp, skins }
}

/** ui/ui_car.json for the Content Manager-style bio. Missing file → an empty bio. */
export async function carBio(carId: string, cars: CarEntry[]): Promise<CarBio> {
  const empty: CarBio = { tags: [], specs: {}, torqueCurve: [], powerCurve: [] }
  const root = await carDir(carId, cars)
  if (!root) return empty
  const file = await matchFile(join(root, 'ui'), /^ui_car\.json$/i)
  if (!file) return empty
  try { return parseUiCar(JSON.parse(await fs.readFile(file, 'utf8'))) } catch { return empty }
}

export interface TrackMedia { preview?: string; outline?: string }
function dirEntries(dir: string): string[] {
  try { return readdirSync(dir) } catch { return [] }
}
/** Case-insensitive file lookup. Mods ship Preview.PNG as well as preview.png. */
function fileIn(dir: string, file: string): string | undefined {
  const hit = dirEntries(dir).find((n) => n.toLowerCase() === file.toLowerCase())
  return hit ? join(dir, hit) : undefined
}
function trackRoot(path: string, folder: string): string {
  // Scanner path is the track folder. If a layout path was stored, walk up to content/tracks/<folder>.
  const parts = path.split(/[/\\]/)
  const idx = parts.map((p) => p.toLowerCase()).lastIndexOf(folder.toLowerCase())
  return idx >= 0 ? parts.slice(0, idx + 1).join('/') || path : path
}
export function trackMedia(folder: string, layout: string | undefined, tracks: TrackEntry[]): TrackMedia {
  const t = tracks.find((x) => x.sim === 'ac' && x.folder?.toLowerCase() === folder.toLowerCase() && (!layout || x.layout === layout) && x.path)
    ?? tracks.find((x) => x.sim === 'ac' && x.folder?.toLowerCase() === folder.toLowerCase() && x.path)
  if (!t?.path) return {}
  const root = trackRoot(t.path, t.folder ?? folder)
  const uiName = dirEntries(root).find((n) => n.toLowerCase() === 'ui')
  const ui = join(root, uiName ?? 'ui')
  const L = layout ?? t.layout
  const layoutDir = L ? dirEntries(ui).find((n) => n.toLowerCase() === L.toLowerCase()) : undefined
  const find = (f: string) => (layoutDir ? fileIn(join(ui, layoutDir), f) : undefined) ?? fileIn(ui, f) ?? dirEntries(ui).map((n) => fileIn(join(ui, n), f)).find(Boolean)
  return { preview: allow(find('preview.png')), outline: allow(find('outline.png')) }
}
