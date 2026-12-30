// Writes showroom colour choices into the AC skin Assetto Corsa actually loads,
// then re-applies them on launch so the spawned car keeps those colours.
import { nativeImage } from 'electron'
import { promises as fs, existsSync } from 'fs'
import { basename, join } from 'path'
import { decodeDDS, encodeDDS } from '../../renderer/src/components/showroom/dds.js'
import { classifyPart, keepCategoryMap, paintMapName } from '../../renderer/src/components/showroom/parts.js'
import { backupSkin, findKn5, listCarTextures, listSkinFiles } from './showroom'

const CUSTOM = '.apex-custom.json'
const BACKUP = '.apex-backup'
const IDLE: Record<string, string> = {
  exterior: '#ffffff',
  interior: '#ffffff',
  alloys: '#ffffff',
  calipers: '#ffffff',
  trim: '#ffffff',
  glass: '#88aacc'
}

export interface CustomSkinSpec {
  skin?: string
  tints?: Record<string, string>
  maps?: Record<string, string[]>
  plate?: { text?: string; style?: string; bg?: string; fg?: string }
  alloy?: string
}

interface Kn5Part { mesh: string; material: string; shader: string; diffuse: string }

class Reader {
  data: DataView
  pos = 0
  buf: Buffer
  constructor(buf: Buffer) {
    this.buf = buf
    this.data = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  }
  take(n: number) {
    if (n < 0 || this.pos + n > this.buf.length) throw new Error('truncated KN5')
    const at = this.pos
    this.pos += n
    return at
  }
  u32() { const n = this.data.getUint32(this.take(4), true); return n }
  byte() { return this.data.getUint8(this.take(1)) }
  str() {
    const n = this.u32()
    if (n > 4096) throw new Error('KN5 string too long')
    const s = this.buf.subarray(this.pos, this.pos + n).toString('utf8')
    this.pos += n
    return s
  }
}

function skipGeometry(r: Reader, skinned: boolean) {
  if (skinned) {
    for (let n = r.u32(); n; n--) {
      r.str()
      r.take(64)
    }
  }
  const verts = r.u32()
  r.take(verts * (skinned ? 76 : 44))
  const idx = r.u32()
  r.take(idx * 2)
}

/** Mesh, material and txDiffuse names from an unencrypted KN5. */
export function scanKn5Parts(buf: Buffer): { parts: Kn5Part[]; embedded: Map<string, Buffer> } {
  const r = new Reader(buf)
  if (buf.subarray(0, 6).toString('ascii') !== 'sc6969') throw new Error('not a KN5')
  r.pos = 6
  const version = r.u32()
  if (version === 6) r.u32()
  const embedded = new Map<string, Buffer>()
  for (let n = r.u32(); n; n--) {
    r.u32()
    const name = r.str().split(/[\\/]/).pop()!.toLowerCase()
    const size = r.u32()
    const at = r.take(size)
    if (size) embedded.set(name, buf.subarray(at, at + size))
  }
  const materials: { name: string; shader: string; diffuse: string }[] = []
  for (let n = r.u32(); n; n--) {
    const name = r.str()
    const shader = r.str()
    r.take(2)
    r.u32()
    for (let p = r.u32(); p; p--) { r.str(); r.take(40) }
    const maps: Record<string, string> = {}
    for (let m = r.u32(); m; m--) {
      const key = r.str()
      r.u32()
      maps[key] = r.str().split(/[\\/]/).pop() || ''
    }
    materials.push({ name, shader, diffuse: maps.txDiffuse || '' })
  }
  const parts: Kn5Part[] = []
  const walk = (depth: number) => {
    if (depth > 96) throw new Error('KN5 too deep')
    const kind = r.u32()
    const name = r.str()
    const children = r.u32()
    r.byte()
    if (kind === 1) r.take(64)
    else {
      r.take(3)
      skipGeometry(r, kind === 3)
      const id = r.u32()
      r.u32()
      if (kind === 2) { r.take(24); r.byte() }
      else r.take(8)
      const mat = materials[id]
      if (mat) parts.push({ mesh: name, material: mat.name, shader: mat.shader, diffuse: mat.diffuse })
    }
    for (let i = 0; i < children; i++) walk(depth + 1)
  }
  walk(0)
  return { parts, embedded }
}

function partMesh(part: Kn5Part) {
  return {
    name: part.mesh,
    material: { name: part.material, shader: part.shader, map: { name: part.diffuse } },
    userData: { diffuse: part.diffuse, shader: part.shader }
  }
}

export function mapsForTints(parts: Kn5Part[], tints: Record<string, string> | undefined): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  if (!tints) return out
  const owners = new Map<string, Set<string>>()
  for (const part of parts) {
    if (!part.diffuse) continue
    const cat = classifyPart(partMesh(part))
    const key = part.diffuse.toLowerCase()
    if (!owners.has(key)) owners.set(key, new Set())
    owners.get(key)!.add(cat)
  }
  for (const cat of Object.keys(IDLE)) {
    const hex = (tints[cat] || IDLE[cat]).toLowerCase()
    if (hex === IDLE[cat]) continue
    const names = new Set<string>()
    for (const part of parts) {
      if (!part.diffuse) continue
      if (classifyPart(partMesh(part)) !== cat) continue
      if (!keepCategoryMap(cat, owners.get(part.diffuse.toLowerCase()), part.diffuse)) continue
      names.add(part.diffuse)
    }
    if (cat === 'exterior' && !names.size) {
      for (const part of parts) {
        if (!part.diffuse || !paintMapName(part.diffuse)) continue
        names.add(part.diffuse)
      }
    }
    if (names.size) out[cat] = [...names]
  }
  return out
}

function hexRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function tintRGBA(pixels: Uint8Array, hex: string) {
  const rgb = hexRgb(hex)
  if (!rgb) return pixels
  const out = new Uint8Array(pixels)
  for (let i = 0; i < out.length; i += 4) {
    const lum = 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]
    const shade = Math.max(0.42, Math.min(1, lum / 180))
    out[i] = Math.round(rgb[0] * shade)
    out[i + 1] = Math.round(rgb[1] * shade)
    out[i + 2] = Math.round(rgb[2] * shade)
  }
  return out
}

function decodeTexture(name: string, buf: Buffer): { pixels: Uint8Array; width: number; height: number } | null {
  const bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
  if (/\.dds$/i.test(name) || (bytes[0] === 0x44 && bytes[1] === 0x44 && bytes[2] === 0x53)) {
    try { return decodeDDS(bytes, 4096) } catch { /* fall through to PNG */ }
  }
  try {
    const img = nativeImage.createFromBuffer(buf)
    const { width, height } = img.getSize()
    if (!width || !height) return null
    const bgra = img.toBitmap()
    const pixels = new Uint8Array(width * height * 4)
    for (let i = 0; i < width * height; i++) {
      pixels[i * 4] = bgra[i * 4 + 2]
      pixels[i * 4 + 1] = bgra[i * 4 + 1]
      pixels[i * 4 + 2] = bgra[i * 4]
      pixels[i * 4 + 3] = bgra[i * 4 + 3]
    }
    return { pixels, width, height }
  } catch { return null }
}

function encodeTexture(name: string, pixels: Uint8Array, width: number, height: number): Buffer {
  if (/\.(png|jpe?g)$/i.test(name)) {
    const bgra = Buffer.alloc(width * height * 4)
    for (let i = 0; i < width * height; i++) {
      bgra[i * 4] = pixels[i * 4 + 2]
      bgra[i * 4 + 1] = pixels[i * 4 + 1]
      bgra[i * 4 + 2] = pixels[i * 4]
      bgra[i * 4 + 3] = pixels[i * 4 + 3]
    }
    const img = nativeImage.createFromBitmap(bgra, { width, height })
    return /\.png$/i.test(name) ? img.toPNG() : img.toJPEG(92)
  }
  return Buffer.from(encodeDDS(pixels, width, height))
}

async function readOriginal(carRoot: string, skinDir: string, file: string, embedded: Map<string, Buffer>): Promise<Buffer | null> {
  const backup = join(skinDir, BACKUP, file)
  if (existsSync(backup)) return fs.readFile(backup)
  const live = join(skinDir, file)
  if (existsSync(live)) return fs.readFile(live)
  const rootFile = join(carRoot, file)
  if (existsSync(rootFile)) return fs.readFile(rootFile)
  const hit = [...embedded.entries()].find(([n]) => n === file.toLowerCase())
  return hit ? hit[1] : null
}

async function findSkinFile(carRoot: string, skinDir: string, mapName: string): Promise<string> {
  const files = [...await listSkinFiles(skinDir), ...await listCarTextures(carRoot)]
  return files.find((n) => n.toLowerCase() === mapName.toLowerCase()) || mapName
}

async function fallbackPaintMaps(carRoot: string, skinDir: string, embedded: Map<string, Buffer>): Promise<string[]> {
  const names = new Set<string>([
    ...await listSkinFiles(skinDir),
    ...await listCarTextures(carRoot),
    ...embedded.keys()
  ])
  return [...names].filter((n) => paintMapName(n) && !/^livery\.png$/i.test(n) && !/preview|shadow/i.test(n))
}

export async function readCustomSkin(skinDir: string): Promise<CustomSkinSpec | null> {
  try { return JSON.parse(await fs.readFile(join(skinDir, CUSTOM), 'utf8')) as CustomSkinSpec } catch { return null }
}

export async function writeCustomSkin(skinDir: string, spec: CustomSkinSpec): Promise<boolean> {
  try {
    await fs.mkdir(skinDir, { recursive: true })
    await fs.writeFile(join(skinDir, CUSTOM), JSON.stringify(spec))
    return true
  } catch { return false }
}

export async function clearCustomSkin(skinDir: string): Promise<void> {
  await fs.unlink(join(skinDir, CUSTOM)).catch(() => {})
}

/** Tint the KN5/skin textures for each chosen colour and leave a sidecar for launch. */
export async function applyCustomSkin(carRoot: string, skin: string, spec?: CustomSkinSpec | null): Promise<{ ok: boolean; wrote: string[]; skin: string }> {
  const skinName = skin || 'default'
  const skinDir = join(carRoot, 'skins', skinName)
  let saved = spec ?? await readCustomSkin(skinDir)
  if (!saved?.tints && !saved?.alloy) return { ok: false, wrote: [], skin: skinName }
  if (!saved.tints) saved = { ...saved, tints: { ...IDLE } }
  const kn5 = await findKn5(carRoot, basename(carRoot))
  if (!kn5) return { ok: false, wrote: [], skin: skinName }
  await backupSkin(skinDir)
  const scanned = scanKn5Parts(await fs.readFile(kn5))
  const maps = mapsForTints(scanned.parts, saved.tints)
  if (saved.tints.exterior && saved.tints.exterior.toLowerCase() !== IDLE.exterior && !maps.exterior?.length) {
    maps.exterior = await fallbackPaintMaps(carRoot, skinDir, scanned.embedded)
  }
  const wrote: string[] = []
  for (const [cat, files] of Object.entries(maps)) {
    const hex = saved.tints[cat]
    if (!hex || hex.toLowerCase() === IDLE[cat]) continue
    for (const mapName of files) {
      const file = await findSkinFile(carRoot, skinDir, mapName)
      const src = await readOriginal(carRoot, skinDir, file, scanned.embedded)
      if (!src) continue
      const decoded = decodeTexture(file, src)
      if (!decoded) continue
      const out = encodeTexture(file, tintRGBA(decoded.pixels, hex), decoded.width, decoded.height)
      await fs.mkdir(skinDir, { recursive: true })
      await fs.writeFile(join(skinDir, file), out)
      wrote.push(file)
    }
  }
  const { fitAlloy } = await import('./alloyFit')
  wrote.push(...await fitAlloy(carRoot, skinName, saved.alloy))
  await writeCustomSkin(skinDir, { ...saved, skin: skinName, maps })
  return { ok: wrote.length > 0, wrote, skin: skinName }
}

/** Apply a saved custom colour sidecar for the car/skin about to launch. */
export async function applyCustomSkinForLaunch(carRoot: string | null | undefined, skin: string | null | undefined): Promise<string | null> {
  if (!carRoot || !skin) return skin ?? null
  const skinDir = join(carRoot, 'skins', skin)
  const spec = await readCustomSkin(skinDir)
  if (!spec?.tints && !spec?.alloy) return skin
  const result = await applyCustomSkin(carRoot, skin, spec)
  const wantsColour = Object.entries(spec.tints).some(([cat, hex]) => hex && hex.toLowerCase() !== (IDLE[cat] || '#ffffff'))
  if (wantsColour && !result.ok) throw new Error('Custom skin bake wrote no textures for ' + skin)
  return skin
}
