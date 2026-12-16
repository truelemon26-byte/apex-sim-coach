// v1.5.7 Paddock Feed artwork, drawn on <canvas> at device resolution (no <svg>, no <img>, nothing downloaded): helmet avatars for
// drivers, crests for teams, broadcast marks for media, odds tickers for bookmakers, emblems for sponsors, trackside crests for fans,
// asphalt / kerb / telemetry banners, and in-feed graphic cards (results boards, odds boards, quote cards, sponsor campaigns, spy shots).
import { useEffect, useRef } from 'react'
import type { Account, PostCard } from '@shared/career'

type C2 = CanvasRenderingContext2D
const rnd = (seed: string) => { let h = 2166136261; for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296 }
function rr(g: C2, x: number, y: number, w: number, h: number, r: number) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
function grad(g: C2, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) { const l = g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) l.addColorStop(o, c); return l }

function useCanvas(w: number, h: number, draw: (g: C2, w: number, h: number) => void, deps: unknown[]) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current; if (!c) return
    let g: C2 | null = null
    try { g = c.getContext('2d') } catch { g = null }
    if (!g) return
    const dpr = Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1)
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr)
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h)
    g.imageSmoothingQuality = 'high'
    try { draw(g, w, h) } catch { /* drawing is decoration */ }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return ref
}

function drawAvatar(g: C2, a: Account, s: number) {
  const r = rnd(a.id), c = a.colour, d = a.colour2
  g.save(); g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); g.clip()
  g.fillStyle = grad(g, 0, 0, s, s, [[0, '#1b1d22'], [1, '#07080a']]); g.fillRect(0, 0, s, s)
  if (a.kind === 'driver') {
    // helmet: shell, livery stripes, visor with reflection
    g.fillStyle = grad(g, s * 0.2, s * 0.15, s * 0.85, s * 0.9, [[0, c], [0.6, d], [1, '#050505']])
    g.beginPath(); g.ellipse(s * 0.52, s * 0.55, s * 0.38, s * 0.36, 0, 0, Math.PI * 2); g.fill()
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.ellipse(s * 0.5, s * 0.36, s * 0.3, s * 0.07, -0.15, 0, Math.PI * 2); g.fill()
    g.fillStyle = r() > 0.5 ? '#111' : '#f5f5f5'; g.fillRect(s * 0.47, s * 0.18, s * 0.06, s * 0.6)
    g.fillStyle = grad(g, s * 0.3, s * 0.48, s * 0.9, s * 0.66, [[0, '#0a0f1a'], [0.5, '#263b5e'], [1, '#05070c']])
    rr(g, s * 0.36, s * 0.47, s * 0.52, s * 0.17, s * 0.08); g.fill()
    g.fillStyle = 'rgba(255,255,255,0.35)'; rr(g, s * 0.42, s * 0.49, s * 0.22, s * 0.04, s * 0.02); g.fill()
    g.fillStyle = '#fff'; g.font = `800 ${s * 0.14}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(a.initials, s * 0.5, s * 0.84)
  } else if (a.kind === 'team') {
    g.fillStyle = grad(g, 0, 0, 0, s, [[0, d], [1, '#050505']]); g.fillRect(0, 0, s, s)
    g.beginPath(); g.moveTo(s * 0.5, s * 0.12); g.lineTo(s * 0.84, s * 0.24); g.lineTo(s * 0.78, s * 0.66); g.lineTo(s * 0.5, s * 0.9); g.lineTo(s * 0.22, s * 0.66); g.lineTo(s * 0.16, s * 0.24); g.closePath()
    g.fillStyle = grad(g, 0, s * 0.1, 0, s * 0.9, [[0, c], [1, d]]); g.fill(); g.lineWidth = s * 0.035; g.strokeStyle = 'rgba(255,255,255,0.9)'; g.stroke()
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = s * 0.03; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(s * 0.3, s * (0.58 + i * 0.08)); g.lineTo(s * 0.5, s * (0.5 + i * 0.08)); g.lineTo(s * 0.7, s * (0.58 + i * 0.08)); g.stroke() }
    g.fillStyle = '#fff'; g.font = `900 ${s * 0.2}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(a.initials, s * 0.5, s * 0.44)
  } else if (a.kind === 'media') {
    g.fillStyle = grad(g, 0, 0, s, s, [[0, c], [1, d]]); g.fillRect(0, 0, s, s)
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 5; i++) g.fillRect(s * 0.18 + i * s * 0.13, s * (0.7 - 0.08 * i), s * 0.08, s * (0.12 + 0.08 * i))
    g.fillStyle = '#fff'; g.font = `900 ${s * 0.26}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(a.initials, s * 0.5, s * 0.5)
    g.fillStyle = '#ff2d2d'; g.beginPath(); g.arc(s * 0.78, s * 0.24, s * 0.06, 0, Math.PI * 2); g.fill()
  } else if (a.kind === 'odds') {
    g.fillStyle = '#0b0d0a'; g.fillRect(0, 0, s, s)
    g.font = `700 ${s * 0.13}px ui-monospace, monospace`; g.textAlign = 'left'
    for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? c : '#d9f99d'; g.fillText(`${1 + Math.floor(r() * 12)}/${1 + Math.floor(r() * 4)}`, s * 0.16, s * (0.28 + i * 0.17)) }
    g.fillStyle = c; g.beginPath(); g.moveTo(s * 0.7, s * 0.32); g.lineTo(s * 0.84, s * 0.46); g.lineTo(s * 0.56, s * 0.46); g.fill()
  } else if (a.kind === 'sponsor') {
    g.fillStyle = grad(g, 0, 0, s, s, [[0, '#fafafa'], [1, '#cfcfcf']]); g.fillRect(0, 0, s, s)
    g.beginPath(); g.arc(s / 2, s / 2, s * 0.36, 0, Math.PI * 2); g.fillStyle = grad(g, 0, s * 0.1, 0, s * 0.9, [[0, c], [1, d]]); g.fill()
    g.lineWidth = s * 0.025; g.strokeStyle = '#fff'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.29, 0, Math.PI * 2); g.stroke()
    g.fillStyle = '#fff'; g.font = `900 ${s * 0.22}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(a.initials, s * 0.5, s * 0.58)
  } else {
    const n = 6, cell = s / n
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? '#f4f4f5' : '#18181b'; g.fillRect(i * cell, j * cell, cell, cell) }
    g.beginPath(); g.arc(s / 2, s / 2, s * 0.3, 0, Math.PI * 2); g.fillStyle = c; g.fill(); g.lineWidth = s * 0.03; g.strokeStyle = '#fff'; g.stroke()
    g.fillStyle = '#fff'; g.font = `900 ${s * 0.2}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(a.initials, s * 0.5, s * 0.57)
  }
  g.restore()
}

function drawBanner(g: C2, a: Account, w: number, h: number) {
  const r = rnd('b' + a.id)
  g.fillStyle = grad(g, 0, 0, w, h, [[0, '#22252b'], [1, '#0c0d10']]); g.fillRect(0, 0, w, h)
  for (let i = 0; i < 1400; i++) { const v = 40 + r() * 50; g.fillStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.3})`; g.fillRect(r() * w, r() * h, 1.2, 1.2) } // asphalt grain
  g.save(); g.translate(0, h * 0.78); g.rotate(-0.06)
  for (let x = -40; x < w + 40; x += 34) { g.fillStyle = Math.round(x / 34) % 2 ? a.colour : '#f5f5f5'; g.fillRect(x, 0, 34, h * 0.12) } // kerb in the account colour
  g.restore()
  g.strokeStyle = a.colour; g.lineWidth = 2.5; g.shadowColor = a.colour; g.shadowBlur = 10; g.beginPath() // telemetry trace
  for (let x = 0; x <= w; x += 6) { const y = h * 0.42 + Math.sin(x / 38 + r()) * h * 0.08 + Math.sin(x / 11) * h * 0.03; x ? g.lineTo(x, y) : g.moveTo(x, y) }
  g.stroke(); g.shadowBlur = 0
  g.fillStyle = grad(g, 0, 0, w, 0, [[0, a.colour + 'cc'], [0.45, a.colour + '22'], [1, 'transparent']]); g.fillRect(0, 0, w * 0.6, h)
  g.fillStyle = 'rgba(255,255,255,0.92)'; g.font = `900 ${h * 0.2}px system-ui, sans-serif`; g.textAlign = 'right'; g.fillText(a.name.toUpperCase(), w - 18, h * 0.3)
  g.fillStyle = 'rgba(255,255,255,0.6)'; g.font = `600 ${h * 0.09}px system-ui, sans-serif`; g.fillText(a.badge.toUpperCase() + ' · ' + a.location, w - 18, h * 0.44)
}

function drawCard(g: C2, c: PostCard, w: number, h: number) {
  g.fillStyle = grad(g, 0, 0, w, h, [[0, '#15171c'], [1, '#090a0d']]); rr(g, 0, 0, w, h, 14); g.fill()
  g.fillStyle = grad(g, 0, 0, w, 0, [[0, c.accent], [1, c.accent + '00']]); g.fillRect(0, 0, w, 6)
  if (c.kind === 'ad') { g.fillStyle = grad(g, 0, 0, w, h, [[0, c.accent + '55'], [1, 'transparent']]); rr(g, 0, 0, w, h, 14); g.fill() }
  if (c.kind === 'breaking' || c.kind === 'quote') { g.fillStyle = c.accent; g.fillRect(16, 22, 74, 20); g.fillStyle = '#fff'; g.font = '800 11px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(c.kind === 'quote' ? 'INTERVIEW' : 'BREAKING', 22, 36) }
  if (c.kind === 'podium') { const bars = [[0.5, 0.62, '#facc15'], [0.3, 0.48, '#d4d4d8'], [0.7, 0.4, '#d97706']] as const; for (const [x, hh, col] of bars) { g.fillStyle = col; g.fillRect(w * x - 26, h * (1 - hh * 0.55) - 8, 52, h * hh * 0.55) } }
  if (c.kind === 'telemetry' || c.kind === 'odds') { g.strokeStyle = c.accent + '88'; g.lineWidth = 1.5; g.beginPath(); for (let x = 0; x < w; x += 5) { const y = h * 0.8 - Math.abs(Math.sin(x / 23)) * h * 0.18; x ? g.lineTo(x, y) : g.moveTo(x, y) } g.stroke() }
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '800 16px system-ui, sans-serif'; g.fillText(c.title, 16, c.kind === 'breaking' || c.kind === 'quote' ? 66 : 34)
  g.font = c.kind === 'odds' || c.kind === 'result' || c.kind === 'podium' || c.kind === 'telemetry' ? '600 12.5px ui-monospace, monospace' : 'italic 600 13.5px system-ui, sans-serif'
  c.lines.slice(0, 5).forEach((l, i) => { g.fillStyle = i === 0 ? '#fafafa' : 'rgba(255,255,255,0.72)'; g.fillText(l.length > 64 ? l.slice(0, 63) + '…' : l, 16, (c.kind === 'breaking' || c.kind === 'quote' ? 90 : 58) + i * 19) })
  if (c.kind === 'ad') { g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = '800 10px system-ui, sans-serif'; g.textAlign = 'right'; g.fillText('PROMOTED', w - 14, h - 12) }
}

export function Avatar({ a, size = 44 }: { a: Account; size?: number }) {
  const ref = useCanvas(size, size, (g, s) => drawAvatar(g, a, s), [a.id, size])
  return <canvas ref={ref} data-testid={`avatar-${a.id}`} aria-label={`${a.name} avatar`} style={{ width: size, height: size, borderRadius: '50%', display: 'block', flexShrink: 0, background: a.colour2, boxShadow: `0 0 0 2px ${a.colour}55` }} />
}
export function Banner({ a, height = 150 }: { a: Account; height?: number }) {
  const w = 640
  const ref = useCanvas(w, height, (g, ww, hh) => drawBanner(g, a, ww, hh), [a.id, height])
  return <canvas ref={ref} aria-label={`${a.name} banner`} style={{ width: '100%', aspectRatio: `${w} / ${height}`, display: 'block', background: `linear-gradient(120deg, ${a.colour}, ${a.colour2})` }} />
}
export function CardArt({ c }: { c: PostCard }) {
  const w = 520, h = c.kind === 'breaking' || c.kind === 'quote' ? 150 : 40 + Math.max(2, c.lines.length) * 19 + 30
  const ref = useCanvas(w, h, (g, ww, hh) => drawCard(g, c, ww, hh), [c.title, c.lines.join('|'), c.kind])
  return <canvas ref={ref} data-testid={`card-${c.kind}`} aria-label={`${c.title}: ${c.lines.join(', ')}`} style={{ width: '100%', maxWidth: w, aspectRatio: `${w} / ${h}`, display: 'block', borderRadius: 14, border: '1px solid var(--line)', background: '#0d0e12' }} />
}
