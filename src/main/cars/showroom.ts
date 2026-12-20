// Loads Assetto Corsa cars for the showroom: KN5 model + skin textures, and preview photos.
import { promises as fs, existsSync } from 'fs'
import { join, basename, extname } from 'path'
import type { CarEntry } from '../../shared/cars'
import { carMedia } from './media'

const KN5 = /\.kn5$/i
const COLLIDER = /collider/i
const TEX = /\.(dds|png)$/i
const PREVIEW = /^preview\.(jpe?g|png|webp)$/i

async function names(dir: string) {
  try { return await fs.readdir(dir) } catch { return [] as string[] }
}

/** Main KN5 in a car folder: prefer <id>.kn5, else largest non-collider. */
export async function findKn5(root: string, id: string): Promise<string | null> {
  const files = (await names(root)).filter((n) => KN5.test(n) && !COLLIDER.test(n))
  if (!files.length) return null
  const preferred = files.find((n) => n.toLowerCase() === id.toLowerCase() + '.kn5')
  if (preferred) return join(root, preferred)
  let best = files[0], size = 0
  for (const n of files) {
    try { const s = (await fs.stat(join(root, n))).size; if (s > size) { size = s; best = n } } catch { /* skip */ }
  }
  return join(root, best)
}

/** Skin texture files (dds/png) for a skin folder. Includes livery.png. */
async function skinTextures(skinDir: string): Promise<{ name: string; data: Buffer }[]> {
  const out: { name: string; data: Buffer }[] = []
  for (const n of await names(skinDir)) {
    if (!TEX.test(n)) continue
    try { out.push({ name: n, data: await fs.readFile(join(skinDir, n)) }) } catch { /* skip */ }
  }
  return out
}

/** List skin folder names for a car. Prefer exterior liveries (folders containing Skin_00, car_paint, livery, body, paint, diffuse). */
export async function listSkins(root: string): Promise<string[]> {
  const skins = join(root, 'skins')
  if (!existsSync(skins)) return []
  const out: string[] = []
  const exterior: string[] = []
  for (const d of await names(skins)) {
    try {
      const dir = join(skins, d)
      if (!(await fs.stat(dir)).isDirectory()) continue
      const files = await names(dir)
      const hasExterior = files.some(f => /skin[_-]?0|car[_-]?paint|livery|body|paint|diffuse|carpaint/i.test(f))
      if (hasExterior) exterior.push(d)
      else if (!/int(erior)?|cockpit|cabin|inside|dash/i.test(d)) out.push(d)
    } catch { /* skip */ }
  }
  return exterior.length ? exterior : out
}

/** First exterior skin folder name under the car. */
async function firstSkin(root: string): Promise<string | null> {
  const skins = await listSkins(root)
  return skins[0] ?? null
}

export interface ShowroomModel {
  name: string
  model: Buffer
  textures: { name: string; data: Buffer }[]
  skin: string | null
}

/** Load KN5 + skin textures for an installed AC car folder. */
export async function loadShowroomModel(root: string, id: string, skin?: string | null): Promise<ShowroomModel | null> {
  const kn5 = await findKn5(root, id)
  if (!kn5) return null
  const model = await fs.readFile(kn5)
  const skinName = skin || await firstSkin(root)
  const textures = skinName ? await skinTextures(join(root, 'skins', skinName)) : []
  return { name: basename(kn5), model, textures, skin: skinName }
}

/** Preview photo for a car, as bytes + mime. */
export async function loadShowroomPhoto(carId: string, cars: CarEntry[], skin?: string | null): Promise<{ data: Buffer; type: string } | null> {
  const media = await carMedia(carId, cars, skin ?? null)
  const path = media.preview
  if (!path || !existsSync(path)) return null
  const data = await fs.readFile(path)
  const ext = extname(path).toLowerCase()
  const type = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg'
  return { data, type }
}
