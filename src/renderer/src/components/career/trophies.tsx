/// <reference types="vite/client" />
// v1.5 Trophy Room assets: bundled Meshy trophy GLBs (assets/trophies3d) and their studio stills (assets/trophies).
import { useApp } from '../../lib/store'
import { useReducedMotion } from 'framer-motion'

const glbs = import.meta.glob('../../assets/trophies3d/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const stills = import.meta.glob('../../assets/trophies/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export const trophyGlbUrl = (file?: string | null) => (file ? glbs[`../../assets/trophies3d/${file}`] : undefined)
export const trophyStillUrl = (file?: string | null) => (file ? stills[`../../assets/trophies/${file}`] : undefined)
export const ALL_TROPHY_STILL_URLS = () => Object.values(stills)

/** OS "reduce motion" or the app's own Reduce motion setting. */
export function useReduce(): boolean {
  const app = useApp((s) => (s as { settings?: { reducedMotion?: boolean } }).settings?.reducedMotion ?? false)
  return !!useReducedMotion() || app
}

/** Studio still of a trophy; `locked` shows it as a dark silhouette (the shape, not the detail). */
export function TrophyStill({ still, alt, size = 96, locked = false, title }: { still: string; alt: string; size?: number; locked?: boolean; title?: string }) {
  const url = trophyStillUrl(still)
  return (
    <div data-testid="trophy-still" data-still={still} data-locked={locked ? '1' : '0'} title={title} style={{ width: size, height: size * 1.25, display: 'grid', placeItems: 'center', flex: 'none' }}>
      {url && <img src={url} alt={locked ? `${alt} (not yet earned — silhouette)` : alt} draggable={false}
        style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block', filter: locked ? 'brightness(0) drop-shadow(0 0 1px rgba(160,180,210,0.55)) drop-shadow(0 0 8px rgba(120,150,200,0.18))' : 'drop-shadow(0 6px 14px rgba(0,0,0,0.55))', opacity: locked ? 0.85 : 1 }} />}
    </div>
  )
}
