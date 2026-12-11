// CRC-32 (zip / PNG). Uses Node's zlib.crc32 when present, else a table.
import zlib from 'zlib'

const TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })()
const native = (zlib as unknown as { crc32?: (d: Uint8Array, v?: number) => number }).crc32

/** Running CRC-32: pass the previous return value (0 to start). */
export function crc32(data: Uint8Array, prev = 0): number {
  if (native) return native(data, prev) >>> 0
  let c = ~prev >>> 0
  for (let i = 0; i < data.length; i++) c = TABLE[(c ^ data[i]!) & 0xff]! ^ (c >>> 8)
  return ~c >>> 0
}
