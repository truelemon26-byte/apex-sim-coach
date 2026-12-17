/// <reference types="vite/client" />
// v1.4.6 helmet livery renders: original Blender renders of the six career helmets (optimised webp, three views each).
import { helmetById, type HelmetView } from '@shared/career'
import { useCalm } from '../../lib/motion'

const urls = import.meta.glob('../../assets/helmets/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const byFile = new Map(Object.entries(urls).map(([k, v]) => [k.split('/').pop()!, v]))
export const helmetUrl = (key: string, view: HelmetView) => byFile.get(`${key}_${view}.webp`)
export const VIEW_LABEL: Record<HelmetView, string> = { hero: 'Three-quarter', side: 'Side', rear: 'Rear' }

/** One helmet render (4:3). `locked` greys it out. Falls back to a text tile if a render is ever missing (never an invented picture). */
export function HelmetImage({ id, view = 'hero', width = 240, locked = false, rounded = 12 }: { id: string; view?: HelmetView; width?: number | string; locked?: boolean; rounded?: number }) {
  const def = helmetById(id)
  const src = def ? helmetUrl(def.key, view) : undefined
  const style = { width, aspectRatio: '4 / 3', borderRadius: rounded, overflow: 'hidden', background: '#0b0d12', flex: 'none', position: 'relative' as const }
  if (!def || !src) return <div data-testid="helmet-missing" style={{ ...style, display: 'grid', placeItems: 'center' }} className="dim">Helmet render unavailable</div>
  return (
    <div data-testid="helmet-image" data-helmet={id} data-view={view} style={style}>
      <img src={src} alt={`${def.name} helmet livery (${def.tier}), ${VIEW_LABEL[view].toLowerCase()} view${locked ? ', locked' : ''}`} draggable={false}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', filter: locked ? 'grayscale(0.35) brightness(0.86)' : undefined }} />
    </div>
  )
}

/** Small "wearing this" helmet badge for driver photos. Respects reduced motion (no animation either way; transform-free). */
export function HelmetBadge({ id, size }: { id: string; size: number }) {
  const def = helmetById(id)
  const reduce = useCalm() // v1.5.38 audit: OS setting OR Settings → Reduce motion
  if (!def) return null
  return (
    <div data-testid="helmet-badge" data-reduced={reduce ? '1' : '0'} title={`${def.name} (${def.tier} helmet livery)`}
      style={{ position: 'absolute', right: 6, bottom: 6, borderRadius: 12, border: `2px solid ${def.accent}`, boxShadow: '0 6px 18px rgba(0,0,0,0.55)', background: '#0b0d12', lineHeight: 0 }}>
      <HelmetImage id={id} width={size} rounded={9} />
    </div>
  )
}
