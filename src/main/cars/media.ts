// Career imagery from the user's own Assetto Corsa install: car skin previews
// (content/cars/<car>/skins/<skin>/preview.jpg) and track previews/outlines
// (content/tracks/<track>/ui[/<layout>]/preview.png, outline.png). Manufacturer badges (badge.png,
// logo.png) are deliberately never read. Images are served by the apeximg:// protocol, which only
// returns files from this allow-list.
import { existsSync, promises as fs } from 'fs'
import { join, resolve } from 'path'
import type { CarEntry } from '../../shared/cars'
import type { TrackEntry } from '../../shared/tracklib/library'

const allowed = new Set<string>()
const allow = (p: string | undefined) => { if (p) allowed.add(resolve(p)); return p }
const userImages = new Set<string>()
/** v1.4.2: the driver photo Liam picks is copied into the app's data folder and allowed by exact path. */
export const allowUserImage = (p: string) => { userImages.add(resolve(p)); return p }
export const isAllowedImage = (p: string) => (allowed.has(resolve(p)) && /(preview\.(jpe?g|png)|outline\.png)$/i.test(p)) || (userImages.has(resolve(p)) && /driver-photo-\d+\.(jpe?g|png|webp)$/i.test(p))

async function dirs(root: string) { try { return (await fs.readdir(root, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name) } catch { return [] } }

export interface CarMedia { preview?: string; skins: { id: string; preview: string }[] }
export async function carMedia(carId: string, cars: CarEntry[], skin?: string | null): Promise<CarMedia> {
  const car = cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === String(carId).toLowerCase() && c.path)
  if (!car?.path) return { skins: [] }
  const root = join(car.path, 'skins')
  const skins: { id: string; preview: string }[] = []
  for (const id of (await dirs(root)).slice(0, 200)) {
    const p = ['preview.jpg', 'preview.jpeg', 'preview.png'].map((f) => join(root, id, f)).find((f) => existsSync(f))
    if (p) skins.push({ id, preview: allow(p)! })
  }
  const pick = (skin && skins.find((s) => s.id === skin)) || skins[0]
  return { preview: pick?.preview, skins }
}

export interface TrackMedia { preview?: string; outline?: string }
export function trackMedia(folder: string, layout: string | undefined, tracks: TrackEntry[]): TrackMedia {
  const t = tracks.find((x) => x.sim === 'ac' && x.folder?.toLowerCase() === folder.toLowerCase() && (!layout || x.layout === layout) && x.path)
    ?? tracks.find((x) => x.sim === 'ac' && x.folder?.toLowerCase() === folder.toLowerCase() && x.path)
  if (!t?.path) return {}
  const ui = join(t.path, 'ui')
  const L = layout ?? t.layout
  const find = (f: string) => [L ? join(ui, L, f) : '', join(ui, f)].find((p) => p && existsSync(p))
  return { preview: allow(find('preview.png')), outline: allow(find('outline.png')) }
}
