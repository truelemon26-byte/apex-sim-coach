export { formatLapTime, formatDelta } from '@shared/analysis/laps'
export const kmh = (ms: number) => Math.round(ms * 3.6)
export const simName: Record<string, string> = {
  iracing: 'iRacing', acc: 'ACC', ac: 'Assetto Corsa', rf2: 'rFactor 2', lmu: 'Le Mans Ultimate', ams2: 'Automobilista 2', pcars2: 'Project CARS 2',
  f1: 'F1 23/24/25', forza: 'Forza', gt7: 'Gran Turismo 7', beamng: 'BeamNG', dirt: 'DiRT / EA WRC', demo: 'Built-in models', ibt: 'iRacing (.ibt)', simhub: 'SimHub'
}
export function relDate(iso: string) {
  const d = new Date(iso)
  const days = Math.floor((Date.now() - d.getTime()) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export function fmtDuration(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60)
  return h ? `${h}h ${m}m` : `${m}m`
}
export const speedFmt = (ms: number, units: 'metric' | 'imperial') => (units === 'imperial' ? `${Math.round(ms * 2.23694)} mph` : `${Math.round(ms * 3.6)} km/h`)
