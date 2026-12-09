// Minimal Salsa20/20 stream cipher (Bernstein), 256-bit key, 64-bit nonce. Used by GT7.
const SIGMA = [0x61707865, 0x3320646e, 0x79622d32, 0x6b206574]
const rotl = (a: number, b: number) => ((a << b) | (a >>> (32 - b))) >>> 0

export function salsa20Block(key: Uint8Array, nonce: Uint8Array, counter: number): Uint8Array {
  const k = new DataView(key.buffer, key.byteOffset, 32)
  const n = new DataView(nonce.buffer, nonce.byteOffset, 8)
  const s = new Uint32Array(16)
  s[0] = SIGMA[0]
  for (let i = 0; i < 4; i++) s[1 + i] = k.getUint32(i * 4, true)
  s[5] = SIGMA[1]
  s[6] = n.getUint32(0, true)
  s[7] = n.getUint32(4, true)
  s[8] = counter >>> 0
  s[9] = Math.floor(counter / 4294967296) >>> 0
  s[10] = SIGMA[2]
  for (let i = 0; i < 4; i++) s[11 + i] = k.getUint32(16 + i * 4, true)
  s[15] = SIGMA[3]
  const x = Uint32Array.from(s)
  const qr = (a: number, b: number, c: number, d: number) => {
    x[b] ^= rotl((x[a] + x[d]) >>> 0, 7)
    x[c] ^= rotl((x[b] + x[a]) >>> 0, 9)
    x[d] ^= rotl((x[c] + x[b]) >>> 0, 13)
    x[a] ^= rotl((x[d] + x[c]) >>> 0, 18)
  }
  for (let i = 0; i < 10; i++) {
    qr(0, 4, 8, 12); qr(5, 9, 13, 1); qr(10, 14, 2, 6); qr(15, 3, 7, 11)
    qr(0, 1, 2, 3); qr(5, 6, 7, 4); qr(10, 11, 8, 9); qr(15, 12, 13, 14)
  }
  const out = new Uint8Array(64)
  const ov = new DataView(out.buffer)
  for (let i = 0; i < 16; i++) ov.setUint32(i * 4, (x[i] + s[i]) >>> 0, true)
  return out
}

/** XOR data with the Salsa20 keystream (encrypt == decrypt). */
export function salsa20Xor(key: Uint8Array, nonce: Uint8Array, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length)
  for (let off = 0, ctr = 0; off < data.length; off += 64, ctr++) {
    const ks = salsa20Block(key, nonce, ctr)
    const n = Math.min(64, data.length - off)
    for (let i = 0; i < n; i++) out[off + i] = data[off + i] ^ ks[i]
  }
  return out
}
