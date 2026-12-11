// Minimal streaming ZIP reader (stored + deflate, ZIP64 aware) so the trophy installer needs no external extractor.
// Every extracted file is checked against the CRC-32 the archive itself lists, and a SHA-256 is returned for the manifest.
import { createReadStream, createWriteStream, promises as fs } from 'fs'
import { createInflateRaw } from 'zlib'
import { createHash } from 'crypto'
import { Transform } from 'stream'
import { pipeline } from 'stream/promises'
import { crc32 } from './crc'

export interface ZipEntry { name: string; method: number; compSize: number; size: number; crc: number; offset: number }

async function readAt(fh: fs.FileHandle, pos: number, len: number): Promise<Buffer> {
  const b = Buffer.alloc(len); const { bytesRead } = await fh.read(b, 0, len, pos); return bytesRead === len ? b : b.subarray(0, bytesRead)
}

export async function readZipEntries(file: string): Promise<ZipEntry[]> {
  const fh = await fs.open(file, 'r')
  try {
    const size = (await fh.stat()).size
    const tailLen = Math.min(size, 65557)
    const tail = await readAt(fh, size - tailLen, tailLen)
    let e = -1
    for (let i = tail.length - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break }
    if (e < 0) throw new Error('Not a zip file (no end-of-archive record).')
    let count = tail.readUInt16LE(e + 10); let cdSize = tail.readUInt32LE(e + 12); let cdOff = tail.readUInt32LE(e + 16)
    if (count === 0xffff || cdSize === 0xffffffff || cdOff === 0xffffffff) {
      const loc = e - 20
      if (loc < 0 || tail.readUInt32LE(loc) !== 0x07064b50) throw new Error('Unsupported ZIP64 layout.')
      const z64 = Number(tail.readBigUInt64LE(loc + 8))
      const h = await readAt(fh, z64, 56)
      if (h.readUInt32LE(0) !== 0x06064b50) throw new Error('Unsupported ZIP64 layout.')
      count = Number(h.readBigUInt64LE(32)); cdSize = Number(h.readBigUInt64LE(40)); cdOff = Number(h.readBigUInt64LE(48))
    }
    const cd = await readAt(fh, cdOff, cdSize)
    const out: ZipEntry[] = []
    let p = 0
    for (let n = 0; n < count && p + 46 <= cd.length; n++) {
      if (cd.readUInt32LE(p) !== 0x02014b50) throw new Error('Damaged zip directory.')
      const method = cd.readUInt16LE(p + 10); const crc = cd.readUInt32LE(p + 16)
      let compSize = cd.readUInt32LE(p + 20); let usize = cd.readUInt32LE(p + 24)
      const nl = cd.readUInt16LE(p + 28), xl = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32)
      let offset = cd.readUInt32LE(p + 42)
      const name = cd.toString('utf8', p + 46, p + 46 + nl)
      if (usize === 0xffffffff || compSize === 0xffffffff || offset === 0xffffffff) {
        let q = p + 46 + nl; const end = q + xl
        while (q + 4 <= end) {
          const id = cd.readUInt16LE(q), len = cd.readUInt16LE(q + 2)
          if (id === 1) { let r = q + 4; if (usize === 0xffffffff) { usize = Number(cd.readBigUInt64LE(r)); r += 8 } if (compSize === 0xffffffff) { compSize = Number(cd.readBigUInt64LE(r)); r += 8 } if (offset === 0xffffffff) { offset = Number(cd.readBigUInt64LE(r)) } }
          q += 4 + len
        }
      }
      out.push({ name, method, compSize, size: usize, crc, offset })
      p += 46 + nl + xl + cl
    }
    return out
  } finally { await fh.close() }
}

export interface Extracted { name: string; dest: string; size: number; crc: number; sha256: string }

/** Extracts one entry to `dest`, verifying size and CRC-32 against the archive; returns the SHA-256 of what was written. */
export async function extractEntry(file: string, entry: ZipEntry, dest: string, o: { signal?: AbortSignal; onBytes?: (n: number) => void } = {}): Promise<Extracted> {
  if (entry.method !== 0 && entry.method !== 8) throw new Error(`${entry.name}: unsupported compression method ${entry.method}.`)
  const fh = await fs.open(file, 'r')
  let start: number
  try {
    const h = await readAt(fh, entry.offset, 30)
    if (h.readUInt32LE(0) !== 0x04034b50) throw new Error(`${entry.name}: damaged local header.`)
    start = entry.offset + 30 + h.readUInt16LE(26) + h.readUInt16LE(28)
  } finally { await fh.close() }
  await fs.mkdir(dirnameOf(dest), { recursive: true })
  const sha = createHash('sha256'); let crc = 0; let size = 0
  const tap = new Transform({ transform(chunk: Buffer, _enc, cb) { crc = crc32(chunk, crc); sha.update(chunk); size += chunk.length; o.onBytes?.(chunk.length); cb(null, chunk) } })
  const src = createReadStream(file, { start, end: start + Math.max(entry.compSize, 1) - 1 })
  const stages = entry.method === 8 ? [src, createInflateRaw(), tap, createWriteStream(dest)] : [src, tap, createWriteStream(dest)]
  try { await (pipeline as (...s: unknown[]) => Promise<void>)(...stages, { signal: o.signal }) } catch (e) { await fs.rm(dest, { force: true }); throw e }
  if (size !== entry.size) { await fs.rm(dest, { force: true }); throw new Error(`${entry.name}: expected ${entry.size} bytes, got ${size}.`) }
  if (crc >>> 0 !== entry.crc >>> 0) { await fs.rm(dest, { force: true }); throw new Error(`${entry.name}: CRC-32 mismatch (the zip is damaged).`) }
  return { name: entry.name, dest, size, crc: crc >>> 0, sha256: sha.digest('hex') }
}
const dirnameOf = (p: string) => p.replace(/[\\/][^\\/]*$/, '')
