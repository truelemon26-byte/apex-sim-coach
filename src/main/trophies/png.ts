// Tiny PNG reader/writer for the one job the trophy converter needs: pack Meshy's separate roughness + metallic maps into
// one glTF metallic-roughness image (G = roughness, B = metallic). Pixel values are copied exactly, nothing is resampled
// unless the two maps differ in size (then the smaller is repeated pixel-for-pixel, never blurred).
import { deflateSync, inflateSync } from 'zlib'
import { crc32 } from './crc'

const SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
export interface PngInfo { width: number; height: number; bitDepth: number; colorType: number; interlace: number }

export function pngInfo(buf: Uint8Array): PngInfo {
  const b = Buffer.from(buf.buffer, buf.byteOffset, Math.min(buf.byteLength, 33))
  if (b.length < 33 || !b.subarray(0, 8).equals(SIG) || b.toString('ascii', 12, 16) !== 'IHDR') throw new Error('Not a PNG file.')
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), bitDepth: b[24]!, colorType: b[25]!, interlace: b[28]! }
}

/** First channel of every pixel as 8-bit (grey, or red of RGB/RGBA; 16-bit keeps the high byte). */
export function decodePngChannel0(buf: Buffer): { width: number; height: number; data: Uint8Array } {
  const info = pngInfo(buf)
  if (info.interlace !== 0) throw new Error('Interlaced PNG isn’t supported.')
  if (info.colorType === 3) throw new Error('Palette PNG isn’t supported for roughness/metallic maps.')
  if (info.bitDepth !== 8 && info.bitDepth !== 16) throw new Error(`${info.bitDepth}-bit PNG isn’t supported.`)
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[info.colorType]
  if (!channels) throw new Error('Unsupported PNG colour type.')
  const bpp = channels * (info.bitDepth / 8)
  const idat: Buffer[] = []
  for (let p = 8; p + 8 <= buf.length;) { const len = buf.readUInt32BE(p); const type = buf.toString('ascii', p + 4, p + 8); if (type === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len)); if (type === 'IEND') break; p += 12 + len }
  const raw = inflateSync(Buffer.concat(idat))
  const stride = info.width * bpp
  const out = new Uint8Array(info.width * info.height)
  const prev = new Uint8Array(stride); const cur = new Uint8Array(stride)
  for (let y = 0; y < info.height; y++) {
    const ft = raw[y * (stride + 1)]!; const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp]! : 0, b = prev[i]!, c = i >= bpp ? prev[i - bpp]! : 0
      let v = row[i]!
      if (ft === 1) v += a; else if (ft === 2) v += b; else if (ft === 3) v += (a + b) >> 1
      else if (ft === 4) { const pp = a + b - c; const pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c }
      else if (ft !== 0) throw new Error('Damaged PNG (bad filter).')
      cur[i] = v & 255
    }
    for (let x = 0; x < info.width; x++) out[y * info.width + x] = cur[x * bpp]!
    prev.set(cur)
  }
  return { width: info.width, height: info.height, data: out }
}

const chunk = (type: string, data: Buffer) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'ascii'); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b }

/** 8-bit RGB PNG (Sub-filtered). */
export function encodePngRgb(width: number, height: number, rgb: Uint8Array): Buffer {
  const stride = width * 3; const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    const o = y * (stride + 1); raw[o] = 1
    for (let i = 0; i < stride; i++) raw[o + 1 + i] = (rgb[y * stride + i]! - (i >= 3 ? rgb[y * stride + i - 3]! : 0)) & 255
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))])
}

/** glTF metallic-roughness image from Meshy's separate maps: R = 255 (no occlusion), G = roughness, B = metallic. */
export function packMetallicRoughness(roughnessPng: Buffer | null, metallicPng: Buffer | null): { png: Buffer; width: number; height: number } {
  const r = roughnessPng ? decodePngChannel0(roughnessPng) : null
  const m = metallicPng ? decodePngChannel0(metallicPng) : null
  const w = Math.max(r?.width ?? 1, m?.width ?? 1), h = Math.max(r?.height ?? 1, m?.height ?? 1)
  const px = (s: { width: number; height: number; data: Uint8Array } | null, x: number, y: number, dflt: number) => (s ? s.data[Math.min(s.height - 1, Math.floor((y * s.height) / h)) * s.width + Math.min(s.width - 1, Math.floor((x * s.width) / w))]! : dflt)
  const rgb = new Uint8Array(w * h * 3)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 3; rgb[o] = 255; rgb[o + 1] = px(r, x, y, 255); rgb[o + 2] = px(m, x, y, 0) }
  return { png: encodePngRgb(w, h, rgb), width: w, height: h }
}
