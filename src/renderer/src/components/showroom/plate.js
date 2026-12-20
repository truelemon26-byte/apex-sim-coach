// Assetto Corsa plates live in the skin folder as Plate_D.dds + Plate_NM.dds
// (or the car's own names/extensions). Draw at the original texture size so the
// plate UVs still land on the lettering, then write matching DDS files.
import { encodeDDS } from './dds.js'
import plateFontUrl from './assets/LicensePlate.ttf'

let fontReady = null
export function loadPlateFont() {
  if (fontReady) return fontReady
  fontReady = (async () => {
    try {
      if (typeof FontFace === 'function' && plateFontUrl) {
        const face = new FontFace('ApexLicensePlate', `url(${plateFontUrl})`)
        await face.load()
        document.fonts.add(face)
        return 'ApexLicensePlate'
      }
    } catch { /* fallback below */ }
    return 'Arial Black, Arial, sans-serif'
  })()
  return fontReady
}

export function bytesToBase64(bytes) {
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(bin)
}

export function ddsDataUrl(rgba, width, height) {
  return 'data:application/octet-stream;base64,' + bytesToBase64(encodeDDS(rgba, width, height))
}

function fitFont(ctx, text, font, maxWidth, start) {
  let size = start
  ctx.font = `bold ${size}px ${font}`
  while (size > 18 && ctx.measureText(text).width > maxWidth) {
    size -= 2
    ctx.font = `bold ${size}px ${font}`
  }
  return size
}

/** Draw a plate that fills the original Plate_D canvas. */
export async function drawPlateCanvas({ text, style, bg, fg, width, height }) {
  const w = Math.max(64, width | 0), h = Math.max(32, height | 0)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const label = String(text || 'APEX').toUpperCase().slice(0, 12)
  const font = await loadPlateFont()
  ctx.fillStyle = bg || '#111111'
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = Math.max(2, Math.round(h * 0.04))
  ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth * 2, h - ctx.lineWidth * 2)

  let textX = w / 2
  if (style === 'eu') {
    const band = Math.round(w * 0.12)
    ctx.fillStyle = '#003399'
    ctx.fillRect(0, 0, band, h)
    ctx.fillStyle = '#ffcc00'
    ctx.font = `bold ${Math.round(h * 0.22)}px ${font}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('EU', band / 2, h * 0.62)
    textX = band + (w - band) / 2
  } else if (style === 'us') {
    ctx.strokeStyle = '#111'
    ctx.lineWidth = Math.max(4, Math.round(h * 0.06))
    ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth * 2, h - ctx.lineWidth * 2)
  } else if (style === 'jp') {
    ctx.fillStyle = '#1a5f1a'
    ctx.fillRect(0, 0, w, Math.round(h * 0.22))
    ctx.fillStyle = '#fff'
    ctx.font = `bold ${Math.round(h * 0.14)}px ${font}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('JAPAN', w / 2, h * 0.12)
  }

  const maxWidth = style === 'eu' ? w * 0.78 : w * 0.88
  fitFont(ctx, label, font, maxWidth, Math.round(h * 0.62))
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#000'
  ctx.lineWidth = Math.max(3, Math.round(h * 0.045))
  const textY = style === 'jp' ? h * 0.60 : h * 0.54
  ctx.strokeText(label, textX, textY)
  ctx.fillStyle = fg || '#f2f2f2'
  ctx.fillText(label, textX, textY)
  return canvas
}

export function canvasRGBA(canvas) {
  const ctx = canvas.getContext('2d')
  return ctx.getImageData(0, 0, canvas.width, canvas.height)
}

/** Simple plate normal map: flat blue with raised lettering. */
export function plateNormalCanvas(diffuse) {
  const w = diffuse.width, h = diffuse.height
  const src = diffuse.getContext('2d').getImageData(0, 0, w, h).data
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const out = ctx.createImageData(w, h)
  const lum = (x, y) => {
    const i = (Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4
    return (src[i] * 0.3 + src[i + 1] * 0.5 + src[i + 2] * 0.2) / 255
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = lum(x + 1, y) - lum(x - 1, y)
      const dy = lum(x, y + 1) - lum(x, y - 1)
      const i = (y * w + x) * 4
      out.data[i] = Math.max(0, Math.min(255, Math.round(128 - dx * 90)))
      out.data[i + 1] = Math.max(0, Math.min(255, Math.round(128 - dy * 90)))
      out.data[i + 2] = 255
      out.data[i + 3] = 255
    }
  }
  ctx.putImageData(out, 0, 0)
  return canvas
}
