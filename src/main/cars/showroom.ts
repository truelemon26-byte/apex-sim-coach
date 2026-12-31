// Loads Assetto Corsa cars for the showroom: KN5 model + skin textures, and preview photos.
import { promises as fs, existsSync } from 'fs'
import { join, basename, extname } from 'path'
import type { CarEntry } from '../../shared/cars'
import { carMedia } from './media'

const KN5 = /\.kn5$/i
const COLLIDER = /collider/i
const LOD = /(?:^|[_\-.])lod[_\-.]?[a-d0-9]|_lod_/i
const TEX = /\.(dds|png|jpe?g)$/i
const PREVIEW = /^preview\.(jpe?g|png|webp)$/i

async function names(dir: string) {
  try { return await fs.readdir(dir) } catch { return [] as string[] }
}

/** Main KN5 in a car folder: prefer <id>.kn5, else largest non-collider, non-LOD. */
export async function findKn5(root: string, id: string): Promise<string | null> {
  const files = (await names(root)).filter((n) => KN5.test(n) && !COLLIDER.test(n))
  if (!files.length) return null
  const preferred = files.find((n) => n.toLowerCase() === id.toLowerCase() + '.kn5')
  if (preferred) return join(root, preferred)
  const pool = files.filter((n) => !LOD.test(n))
  const pick = pool.length ? pool : files
  let best = pick[0], size = 0
  for (const n of pick) {
    try { const s = (await fs.stat(join(root, n))).size; if (s > size) { size = s; best = n } } catch { /* skip */ }
  }
  return join(root, best)
}

/** Texture files in a folder. Skin backups win so the showroom shows original paint. */
async function folderTextures(dir: string, preferBackup = false): Promise<{ name: string; data: Buffer }[]> {
  const out: { name: string; data: Buffer }[] = []
  const backup = join(dir, '.apex-backup')
  const files = new Map<string, string>()
  for (const n of await names(dir)) if (TEX.test(n)) files.set(n.toLowerCase(), n)
  if (preferBackup && existsSync(backup)) {
    for (const n of await names(backup)) if (TEX.test(n)) files.set(n.toLowerCase(), n)
  }
  for (const n of files.values()) {
    const fromBackup = preferBackup && existsSync(join(backup, n)) ? join(backup, n) : join(dir, n)
    try { out.push({ name: n, data: await fs.readFile(fromBackup) }) } catch { /* skip */ }
  }
  return out
}

/** Skin textures plus car-folder maps the skin does not override. */
async function skinTextures(carRoot: string, skinDir: string): Promise<{ name: string; data: Buffer }[]> {
  const skin = await folderTextures(skinDir, true)
  const seen = new Set(skin.map((t) => t.name.toLowerCase()))
  const extra = (await folderTextures(carRoot, false)).filter((t) => !seen.has(t.name.toLowerCase()))
  return [...skin, ...extra]
}

/** List all skin folder names for a car (exterior and interior). */
export async function listSkins(root: string): Promise<string[]> {
  const skins = join(root, 'skins')
  if (!existsSync(skins)) return []
  const out: string[] = []
  for (const d of await names(skins)) {
    if (d.startsWith('.') || d.toLowerCase() === 'apex_player') continue
    try { if ((await fs.stat(join(skins, d))).isDirectory()) out.push(d) } catch { /* skip */ }
  }
  return out
}

/** First skin folder name under the car. */
async function firstSkin(root: string): Promise<string | null> {
  const skins = join(root, 'skins')
  if (!existsSync(skins)) return null
  const dirs = (await names(skins))
  for (const d of dirs) {
    if (d.startsWith('.')) continue
    try { if ((await fs.stat(join(skins, d))).isDirectory()) return d } catch { /* skip */ }
  }
  return null
}

export interface ShowroomModel {
  name: string
  model: Buffer
  textures: { name: string; data: Buffer }[]
  skin: string | null
  path: string
}

/** Load KN5 + skin textures for an installed AC car folder. */
export async function loadShowroomModel(root: string, id: string, skin?: string | null): Promise<ShowroomModel | null> {
  const kn5 = await findKn5(root, id)
  if (!kn5) return null
  const model = await fs.readFile(kn5)
  const skinName = skin || await firstSkin(root)
  const textures = skinName ? await skinTextures(root, join(root, 'skins', skinName)) : await folderTextures(root, false)
  return { name: basename(kn5), model, textures, skin: skinName, path: root }
}

export interface SkinPlateInfo {
  diffuse: string
  normals: string
  width: number
  height: number
}

function ddsSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 20 || buf.toString('ascii', 0, 4) !== 'DDS ') return null
  return { height: buf.readUInt32LE(12), width: buf.readUInt32LE(16) }
}

/** Original plate texture names and size in a skin folder. AC needs those exact files. */
export async function skinPlateInfo(skinDir: string): Promise<SkinPlateInfo> {
  const files = await names(skinDir)
  const diffuse = files.find((n) => /^plate_d\./i.test(n))
    ?? files.find((n) => /plate/i.test(n) && /\.(dds|png)$/i.test(n) && !/nm|normal/i.test(n))
    ?? 'Plate_D.dds'
  const normals = files.find((n) => /^plate_nm\./i.test(n))
    ?? files.find((n) => /plate/i.test(n) && /(nm|normal)/i.test(n))
    ?? 'Plate_NM.dds'
  let width = 1024, height = 256
  try {
    const buf = await fs.readFile(join(skinDir, diffuse))
    const size = ddsSize(buf)
    if (size?.width && size?.height) { width = size.width; height = size.height }
  } catch { /* keep the Kunos default plate size */ }
  return { diffuse, normals, width, height }
}

const BACKUP = '.apex-backup'

async function copyFiles(from: string, to: string) {
  await fs.mkdir(to, { recursive: true })
  for (const n of await names(from)) {
    if (n === BACKUP || n.startsWith('.')) continue
    const src = join(from, n)
    try {
      if ((await fs.stat(src)).isFile()) await fs.copyFile(src, join(to, n))
    } catch { /* skip unreadable files */ }
  }
}

/** Keep the original skin files once, before the first customisation write. */
export async function backupSkin(skinDir: string): Promise<boolean> {
  const dest = join(skinDir, BACKUP)
  if (existsSync(dest)) return true
  try {
    await copyFiles(skinDir, dest)
    return true
  } catch { return false }
}

/** Put the original skin files back and drop custom extras such as a rewritten preview. */
export async function restoreSkin(skinDir: string): Promise<boolean> {
  const src = join(skinDir, BACKUP)
  if (!existsSync(src)) return false
  try {
    const keep = new Set((await names(src)).map((n) => n.toLowerCase()))
    for (const n of await names(skinDir)) {
      if (n === BACKUP || n.startsWith('.')) continue
      if (!keep.has(n.toLowerCase())) await fs.unlink(join(skinDir, n)).catch(() => {})
    }
    await copyFiles(src, skinDir)
    await fs.unlink(join(skinDir, '.apex-custom.json')).catch(() => {})
    return true
  } catch { return false }
}

export async function createSkinFolder(carRoot: string, fromSkin: string, newSkin: string): Promise<string | null> {
  const safe = newSkin.trim()
  if (!safe || /[\\/:*?"<>|]/.test(safe) || safe.startsWith('.')) return null
  const src = join(carRoot, 'skins', fromSkin)
  const dest = join(carRoot, 'skins', safe)
  if (!existsSync(src) || existsSync(dest)) return null
  try {
    await copyFiles(src, dest)
    return dest
  } catch { return null }
}

export async function listSkinFiles(skinDir: string): Promise<string[]> {
  return (await names(skinDir)).filter((n) => /\.(dds|png|jpg|jpeg)$/i.test(n))
}

/** Texture file names sitting in the car folder, used when a skin does not override them. */
export async function listCarTextures(carRoot: string): Promise<string[]> {
  return (await names(carRoot)).filter((n) => TEX.test(n))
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
