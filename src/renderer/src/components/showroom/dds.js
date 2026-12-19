// Software decoding keeps showroom textures usable on WebGL2 without S3TC.
// Only decode a single mip; Three builds the remaining levels on upload.
function requireDDS(ok, reason) {
  if (!ok) throw new Error('DDS: ' + reason)
}

function rgb565(palette, i, color) {
  const r = color >> 11, g = (color >> 5) & 63, b = color & 31
  palette[i] = (r << 3) | (r >> 2)
  palette[i + 1] = (g << 2) | (g >> 4)
  palette[i + 2] = (b << 3) | (b >> 2)
}

function decodeBlocks(src, start, w, h, codec, out) {
  const colors = new Uint8Array(12), alpha = new Uint8Array(8)
  const stride = codec === 1 ? 8 : 16
  let block = start
  for (let y = 0; y < h; y += 4) {
    for (let x = 0; x < w; x += 4, block += stride) {
      const c = block + stride - 8
      const a = src[c] | src[c + 1] << 8, b = src[c + 2] | src[c + 3] << 8
      rgb565(colors, 0, a)
      rgb565(colors, 3, b)
      const half = codec === 1 && a <= b
      for (let i = 0; i < 3; i++) {
        const p = colors[i], q = colors[3 + i]
        colors[6 + i] = half ? (p + q) / 2 : (2 * p + q) / 3
        colors[9 + i] = half ? 0 : (p + 2 * q) / 3
      }
      if (codec === 5) {
        alpha[0] = src[block]
        alpha[1] = src[block + 1]
        const n = alpha[0] > alpha[1] ? 7 : 5
        alpha[6] = 0
        alpha[7] = 255
        for (let i = 1; i < n; i++) alpha[i + 1] = ((n - i) * alpha[0] + i * alpha[1]) / n
      }
      for (let row = 0; row < 4 && row + y < h; row++) {
        const indices = src[c + 4 + row]
        let dst = 4 * ((y + row) * w + x)
        for (let col = 0; col < 4 && col + x < w; col++) {
          const i = (indices >> (2 * col) & 3) * 3
          const pixel = row * 4 + col
          out[dst++] = colors[i]
          out[dst++] = colors[i + 1]
          out[dst++] = colors[i + 2]
          if (codec === 5) {
            const bit = pixel * 3, pos = block + 2 + (bit >> 3)
            out[dst++] = alpha[((src[pos] | src[pos + 1] << 8) >> (bit & 7)) & 7]
          } else if (codec === 3) {
            out[dst++] = 17 * ((src[block + (pixel >> 1)] >> ((pixel & 1) * 4)) & 15)
          } else out[dst++] = half && i === 9 ? 0 : 255
        }
      }
    }
  }
}

export function decodeDDS(bytes, maxSize = 2048, pixelBudget = 16777216) {
  const hdr = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const u = (offset) => hdr.getUint32(offset, true)
  requireDDS(bytes.length >= 128 && u(0) === 0x20534444 && u(4) === 124 && u(76) === 32, 'invalid header')
  let h = u(12), w = u(16), start = 128
  requireDDS(w > 0 && h > 0 && w <= 16384 && h <= 16384 && !(u(112) & 0x200200), 'not a 2D texture')
  let mips = Math.max(1, u(28))
  requireDDS(mips <= 1 + Math.floor(Math.log2(Math.max(w, h))), 'invalid mip count')
  let codec = 0, bpp = u(88) / 8
  let channels = [u(92), u(96), u(100), u(104)].map(mask => [255, 65280, 16711680, 4278190080].indexOf(mask))
  if (u(80) & 4) {
    const fourCC = String.fromCharCode(...bytes.subarray(84, 88))
    if (fourCC === 'DX10') {
      requireDDS(bytes.length >= 148 && u(132) === 3 && u(140) === 1 && !(u(136) & 4), 'unsupported texture array')
      start += 20
      const format = u(128)
      codec = ({71:1, 72:1, 74:3, 75:3, 77:5, 78:5})[format] || 0
      if (!codec) {
        requireDDS([28, 29, 87, 91].includes(format), 'unsupported DXGI format ' + format)
        bpp = 4
        channels = format < 30 ? [0, 1, 2, 3] : [2, 1, 0, 3]
      }
    } else {
      requireDDS(/^DXT[135]$/.test(fourCC), 'unsupported compression')
      codec = Number(fourCC[3])
    }
  } else {
    if (u(80) & 0x20000) channels[1] = channels[2] = channels[0]
    requireDDS([1, 2, 3, 4].includes(bpp) && channels.slice(0, 3).every(i => i >= 0 && i < bpp) && channels[3] < bpp, 'unsupported channel masks')
  }
  let rowPitch
  for (;;) {
    rowPitch = codec ? Math.ceil(w / 4) * (codec === 1 ? 8 : 16) : w * bpp
    if (!codec && (u(8) & 8) && start <= 148) rowPitch = Math.max(rowPitch, u(20))
    const size = rowPitch * (codec ? Math.ceil(h / 4) : h)
    requireDDS(start + size <= bytes.length, 'truncated pixels')
    if (Math.max(w, h) <= maxSize || --mips === 0) break
    start += size
    w = Math.max(w >> 1, 1)
    h = Math.max(h >> 1, 1)
  }
  requireDDS(w * h <= Math.min(pixelBudget, 16777216), 'texture budget exceeded')
  const pixels = new Uint8Array(4 * w * h)
  if (codec) decodeBlocks(bytes, start, w, h, codec, pixels)
  else {
    const [r, g, b, a] = channels
    let dst = 0
    for (let y = 0; y < h; y++) {
      let src = start + y * rowPitch
      for (let x = 0; x < w; x++, src += bpp) {
        pixels[dst++] = bytes[src + r]
        pixels[dst++] = bytes[src + g]
        pixels[dst++] = bytes[src + b]
        pixels[dst++] = a < 0 ? 255 : bytes[src + a]
      }
    }
  }
  return { pixels, width: w, height: h }
}
