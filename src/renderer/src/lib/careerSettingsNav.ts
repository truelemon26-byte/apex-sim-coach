// 1.5.0-demo: every career option lives in Settings → Career (Liam's rule); career screens only link there with a cog.
import { useApp } from './store'

export const CAREER_SETTINGS_SECTIONS = [
  { id: 'general', label: 'General & saves' },
  { id: 'backups', label: 'Backups & transfer' },
  { id: 'tracks', label: 'Tracks' },
  { id: 'grid', label: 'Grid & benchmark' },
  { id: 'balance', label: 'Grid balance' },
  { id: 'cup', label: 'Clubman Cup' },
  { id: 'weather', label: 'Weather & time (Pure)' },
  { id: 'traffic', label: '2REAL traffic' },
  { id: 'freeroam', label: 'Free roam' },
  { id: 'trophies', label: 'Trophies' },
  { id: 'audio', label: 'Audio' },
  { id: 'performance', label: 'Performance' }
] as const
export type CareerSettingsSection = (typeof CAREER_SETTINGS_SECTIONS)[number]['id']

let pending: CareerSettingsSection | 'career' | null = null
/** Open Settings at the Career section (or one of its cards). */
export function openCareerSettings(section: CareerSettingsSection | 'career' = 'career') {
  pending = section
  useApp.getState().go('settings')
}
/** Settings calls this once it has rendered: scrolls to the requested card. */
export function takePendingCareerSection(): CareerSettingsSection | 'career' | null { const p = pending; pending = null; return p }
export const careerAnchorId = (s: CareerSettingsSection | 'career') => (s === 'career' ? 'settings-career' : `career-${s}`)
export function scrollToCareerSection(s: CareerSettingsSection | 'career', calm: boolean) {
  const el = typeof document !== 'undefined' ? document.getElementById(careerAnchorId(s)) : null
  if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
}
