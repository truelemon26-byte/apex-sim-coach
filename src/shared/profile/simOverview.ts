// v1.4.8 per-sim performance overview for the Dashboard tabs. Pure: takes the stored session summaries and returns plain numbers.
// Simulated (demo) records are never counted, and a sim with no recorded laps comes back as an empty overview (all zeros / null).
import type { SessionSummary, SimId } from '../types'
import { realOnly } from './provenance'

export type SimTabId = 'all' | 'ac' | 'acc' | 'iracing' | 'rf2' | 'lmu' | 'ams2' | 'f1' | 'forza' | 'gt7' | 'beamng' | 'dirt'
export interface SimTabDef {
  id: SimTabId
  label: string
  /** session.sim values that belong to this tab (e.g. imported .ibt files are iRacing). */
  sims: SimId[]
  /** Garage → Sim connections guide to open for a sim without a launcher. */
  guide: string
  /** The app can start this sim itself (Assetto Corsa through Content Manager). */
  launcher?: 'ac'
  transport: string
}
/** Every sim with a telemetry connector in the app (src/main/telemetry/adapters.ts), in the order the Garage lists them. AC first. */
export const SIM_TABS: SimTabDef[] = [
  { id: 'ac', label: 'Assetto Corsa', sims: ['ac'], guide: 'ac', launcher: 'ac', transport: 'shared memory' },
  { id: 'acc', label: 'ACC', sims: ['acc'], guide: 'acc', transport: 'shared memory' },
  { id: 'iracing', label: 'iRacing', sims: ['iracing', 'ibt'], guide: 'iracing', transport: 'shared memory (or imported .ibt files)' },
  { id: 'rf2', label: 'rFactor 2', sims: ['rf2'], guide: 'rf2', transport: 'shared memory plugin' },
  { id: 'lmu', label: 'Le Mans Ultimate', sims: ['lmu'], guide: 'rf2', transport: 'shared memory plugin' },
  { id: 'ams2', label: 'AMS2', sims: ['ams2', 'pcars2'], guide: 'ams2', transport: 'shared memory' },
  { id: 'f1', label: 'F1 23/24/25', sims: ['f1'], guide: 'f1', transport: 'UDP' },
  { id: 'forza', label: 'Forza', sims: ['forza'], guide: 'forza', transport: 'UDP' },
  { id: 'gt7', label: 'Gran Turismo 7', sims: ['gt7'], guide: 'gt7', transport: 'UDP' },
  { id: 'beamng', label: 'BeamNG', sims: ['beamng'], guide: 'beamng', transport: 'OutGauge UDP' },
  { id: 'dirt', label: 'DiRT / EA WRC', sims: ['dirt'], guide: 'dirt', transport: 'UDP' }
]
export const ALL_TAB: { id: 'all'; label: string } = { id: 'all', label: 'All sims' }
export const tabDef = (id: SimTabId) => SIM_TABS.find((t) => t.id === id)
export const tabLabel = (id: SimTabId) => (id === 'all' ? ALL_TAB.label : tabDef(id)?.label ?? id)
export const simTabOf = (sim: SimId): SimTabId | null => SIM_TABS.find((t) => t.sims.includes(sim))?.id ?? null

/** Real, recorded sessions for a tab. */
export function sessionsForTab<T extends { sim: SimId; demo?: boolean }>(list: T[], tab: SimTabId): T[] {
  const real = realOnly(list)
  if (tab === 'all') return real
  const sims = tabDef(tab)?.sims ?? []
  return real.filter((s) => sims.includes(s.sim))
}

export interface BestRow { sim: SimId; track: string; car: string; best: number; laps: number; sessions: number; last: string }
export interface Progression { track: string; pts: { date: string; best: number }[]; improvement: number }
export interface SimOverview {
  tab: SimTabId
  empty: boolean
  sessions: number
  laps: number
  seatSeconds: number
  tracks: number
  cars: number
  firstDate: string | null
  lastDate: string | null
  bestRows: BestRow[]
  progression: Progression | null
  /** The single best lap at the most-driven track (for the headline card). */
  headline: { track: string; best: number } | null
}

export const EMPTY_OVERVIEW = (tab: SimTabId): SimOverview => ({ tab, empty: true, sessions: 0, laps: 0, seatSeconds: 0, tracks: 0, cars: 0, firstDate: null, lastDate: null, bestRows: [], progression: null, headline: null })

export function buildSimOverview(summaries: SessionSummary[], tab: SimTabId): SimOverview {
  const list = sessionsForTab(summaries, tab).filter((s) => s.lapCount > 0)
  if (!list.length) return EMPTY_OVERVIEW(tab)
  const rows = new Map<string, BestRow>()
  const byTrack = new Map<string, { date: string; best: number }[]>()
  for (const s of list) {
    const key = `${s.sim}|${s.trackKey ?? s.track}|${s.car}`
    const r = rows.get(key) ?? { sim: s.sim, track: s.track, car: s.car, best: Infinity, laps: 0, sessions: 0, last: s.date }
    r.laps += s.lapCount; r.sessions += 1
    if (s.bestLap && s.bestLap < r.best) r.best = s.bestLap
    if (s.date > r.last) r.last = s.date
    rows.set(key, r)
    if (s.bestLap) { const arr = byTrack.get(s.track) ?? []; arr.push({ date: s.date, best: s.bestLap }); byTrack.set(s.track, arr) }
  }
  const bestRows = [...rows.values()].filter((r) => Number.isFinite(r.best)).sort((a, b) => b.sessions - a.sessions || b.laps - a.laps || a.track.localeCompare(b.track))
  const main = [...byTrack.entries()].map(([track, pts]) => ({ track, pts: pts.sort((a, b) => a.date.localeCompare(b.date)) })).sort((a, b) => b.pts.length - a.pts.length || a.track.localeCompare(b.track))[0]
  const dates = list.map((s) => s.date).sort()
  return {
    tab, empty: false, sessions: list.length, laps: list.reduce((a, s) => a + s.lapCount, 0), seatSeconds: list.reduce((a, s) => a + (s.seatTime ?? 0), 0),
    tracks: new Set(list.map((s) => s.trackKey ?? s.track)).size, cars: new Set(list.map((s) => s.car)).size, firstDate: dates[0] ?? null, lastDate: dates[dates.length - 1] ?? null,
    bestRows,
    progression: main ? { track: main.track, pts: main.pts, improvement: main.pts.length > 1 ? Math.max(0, main.pts[0].best - Math.min(...main.pts.map((p) => p.best))) : 0 } : null,
    headline: main ? { track: main.track, best: Math.min(...main.pts.map((p) => p.best)) } : null
  }
}

/** Which tabs have any recorded laps (for the dot on the tab). */
export function tabsWithData(summaries: SessionSummary[]): Set<SimTabId> {
  const out = new Set<SimTabId>()
  for (const t of SIM_TABS) if (sessionsForTab(summaries, t.id).some((s) => s.lapCount > 0)) out.add(t.id)
  if (out.size) out.add('all')
  return out
}

export const EMPTY_MESSAGE = { heading: 'More Driver Data Needed' } as const
