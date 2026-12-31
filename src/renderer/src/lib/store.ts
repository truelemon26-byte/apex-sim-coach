import { create } from 'zustand'
import { applyNarrator } from './narrator'
import { findVoice } from '@shared/voice/registry'
import type { ConnectorStatus, DriverProfile, Progress, Session, SessionSummary, Settings, TelemetryFrame } from '@shared/types'
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '@shared/types'
import type { TrackLibrary } from '@shared/tracklib/library'
import type { CarLibrary } from '@shared/cars'
import { api } from './api'

export type Route = 'dashboard' | 'profile' | 'live' | 'sessions' | 'analysis' | 'coach' | 'programme' | 'tracks' | 'track' | 'tips' | 'goals' | 'settings' | 'legends' | 'mechanics' | 'challenges' | 'career'

/** Routes retired in v1.5.35. 'garage' was the rig/hardware page, now Settings → Wheel & Hardware. */
export type LegacyRoute = 'garage'
export type SettingsTab = 'general' | 'hardware'
export const isLegacyRoute = (r: string): r is LegacyRoute => r === 'garage'
/** Any stored or restored route string → a real route (unknown → dashboard). Never a dead end. */
export function resolveRoute(r: string | null | undefined): { route: Route; settingsTab?: SettingsTab } {
  if (r && isLegacyRoute(r)) return { route: 'settings', settingsTab: 'hardware' }
  return { route: (r && (ROUTE_IDS as readonly string[]).includes(r) ? r : 'dashboard') as Route }
}
export const ROUTE_IDS = ['dashboard', 'profile', 'live', 'sessions', 'analysis', 'coach', 'programme', 'tracks', 'track', 'tips', 'goals', 'settings', 'legends', 'mechanics', 'challenges', 'career'] as const satisfies readonly Route[]

interface State {
  route: Route
  settings: Settings
  sessions: SessionSummary[]
  progress: Progress
  sessionCache: Record<string, Session>
  selectedSessionId: string | null
  compare: { lapA: number | null; lapB: number | null }
  frame: TelemetryFrame | null
  statuses: ConnectorStatus[]
  detected: string | null
  callout: { text: string; corner: string; lost: number; at: number; segments?: { id?: string; text: string; open?: boolean }[] } | null
  ready: boolean
  profile: DriverProfile
  library: TrackLibrary
  scanning: boolean
  trackKey: string | null
  onboarding: boolean
  /** v1.5.35: which Settings section is showing; 'hardware' = Wheel & Hardware (the old "Garage & Setup" page). */
  settingsTab: SettingsTab
  /** Sub-tab inside Settings → Wheel & Hardware (sims, simhub, fov, wheel, setup). */
  hardwareTab: string | null
  carLibrary: CarLibrary
  carScanning: boolean
  mechanicsFocus: string | null
  /** v1.4.9: Legends card to open when the Legends page mounts (from a driver unlock hint). */
  legendFocus: string | null
  openLegend: (cardId: string) => void
  /** Phase 2 (B4): Academy month/week to open when the Programme page mounts (from the coaching loop). */
  academyFocus: { month: number; weekId: string } | null
  openAcademy: (month: number, weekId: string) => void
  refreshCars: (rescan?: boolean) => Promise<void>
  openMechanics: (systemId: string) => void
  /** Accepts the retired 'garage' route too and redirects it to Settings → Wheel & Hardware (no dead ends). */
  go: (r: Route | LegacyRoute) => void
  setSettingsTab: (t: SettingsTab) => void
  openTrack: (key: string) => void
  saveProfile: (p: DriverProfile) => Promise<void>
  setOnboarding: (v: boolean) => void
  refreshLibrary: (rescan?: boolean) => Promise<void>
  /** Opens Settings → Wheel & Hardware on a given sub-tab (sims, simhub, fov, wheel, setup). */
  openHardware: (tab: string) => void
  init: () => Promise<void>
  saveSettings: (s: Settings) => Promise<void>
  setNarrator: (c: { engine: 'kokoro' | 'piper'; rawId: string }) => Promise<void>
  saveProgress: (p: Progress) => Promise<void>
  refreshSessions: () => Promise<void>
  loadSession: (id: string) => Promise<Session | null>
  selectSession: (id: string | null) => void
  setCompare: (a: number | null, b: number | null) => void
}

const inflight = new Map<string, Promise<Session | null>>()
const missing = new Set<string>()

export const useApp = create<State>((set, get) => ({
  route: 'dashboard',
  settings: DEFAULT_SETTINGS,
  sessions: [],
  progress: { completedLessons: [], drillResults: [], goals: [], achievements: [], plan: [] },
  sessionCache: {},
  selectedSessionId: null,
  compare: { lapA: null, lapB: null },
  frame: null,
  statuses: [],
  detected: null,
  callout: null,
  ready: false,
  profile: DEFAULT_PROFILE,
  library: { entries: [], reports: [], scannedAt: null },
  scanning: false,
  trackKey: null,
  onboarding: false,
  settingsTab: 'general',
  hardwareTab: null,
  carLibrary: { cars: [], reports: [], scannedAt: null },
  carScanning: false,
  mechanicsFocus: null,
  legendFocus: null,
  openLegend: (cardId) => set({ legendFocus: cardId, route: 'legends' }),
  academyFocus: null,
  openAcademy: (month, weekId) => set({ academyFocus: { month, weekId }, route: 'programme' }),
  openMechanics: (id) => set({ mechanicsFocus: id, route: 'mechanics' }),
  refreshCars: async (rescan = false) => {
    if (rescan) set({ carScanning: true })
    try { set({ carLibrary: (await (rescan ? api.cars.rescan() : api.cars.list())) as CarLibrary }) } finally { set({ carScanning: false }) }
  },
  go: (route) => set(isLegacyRoute(route) ? { route: 'settings', settingsTab: 'hardware' } : route === 'settings' ? { route, settingsTab: 'general' } : { route }),
  setSettingsTab: (t) => set({ settingsTab: t }),
  openTrack: (key) => set({ trackKey: key, route: 'track' }),
  openHardware: (tab) => set({ hardwareTab: tab, settingsTab: 'hardware', route: 'settings' }),
  saveProfile: async (p) => { set({ profile: p, settings: p.narrator && findVoice(p.narrator) ? applyNarrator(get().settings, p.narrator) : get().settings }); await api.profile.set(p) },
  setOnboarding: (v) => set({ onboarding: v }),
  refreshLibrary: async (rescan = false) => {
    if (rescan) set({ scanning: true })
    try { set({ library: (await (rescan ? api.tracks.rescan() : api.tracks.list())) as TrackLibrary }) } finally { set({ scanning: false }) }
  },
  init: async () => {
    const [settings, sessions, progress, statuses, detected, profile, library] = await Promise.all([api.settings.get(), api.sessions.list(), api.progress.get(), api.telemetry.status(), api.telemetry.detected(), api.profile.get(), api.tracks.list()])
    const prof = profile as DriverProfile
    // narrator voice lives in the profile config; on startup it wins over Settings → Voice
    let st = settings
    if (prof.narrator && findVoice(prof.narrator)) {
      const synced = applyNarrator(settings, prof.narrator)
      if (JSON.stringify(synced.voice) !== JSON.stringify(settings.voice)) { st = synced; api.settings.set(synced) }
    }
    set({ settings: st, sessions, progress, statuses: statuses ?? [], detected, profile: prof, library: library as TrackLibrary, onboarding: !prof.onboarded, selectedSessionId: (sessions as SessionSummary[])[0]?.id ?? null, ready: true })
    api.tracks.onChanged(() => get().refreshLibrary())
    get().refreshCars().catch(() => {})
    api.cars.onChanged(() => get().refreshCars())
    let lastUiFrame = 0
    api.telemetry.onFrame((f) => {
      // Hidden or mid-race windows do not need a React render for every telemetry frame.
      if (typeof document !== 'undefined' && document.hidden) return
      const t = typeof performance !== 'undefined' ? performance.now() : Date.now()
      if (t - lastUiFrame < 100) return
      lastUiFrame = t
      set({ frame: f as TelemetryFrame })
    })
    api.telemetry.onStatus((s) => set({ statuses: s as ConnectorStatus[] }))
    api.telemetry.onDetected((d) => set({ detected: d as string | null }))
    api.telemetry.onCallout((c) => set({ callout: { ...(c as { text: string; corner: string; lost: number; segments?: { id?: string; text: string; open?: boolean }[] }), at: Date.now() } }))
    api.sessions.onChanged(() => get().refreshSessions())
    api.display?.onChanged?.((p) => {
      const d = p as { displayMode?: Settings['displayMode']; windowedBounds?: Settings['windowedBounds'] }
      if (d?.displayMode) set({ settings: { ...get().settings, displayMode: d.displayMode, ...(d.windowedBounds ? { windowedBounds: d.windowedBounds } : {}) } })
    })
    // driving time is accumulated in the main process while a sim is connected
    api.progress.onChanged((p) => set({ progress: p as Progress }))
  },
  saveSettings: async (s) => { set({ settings: s }); await api.settings.set(s) },
  /** Picks the narrator voice: saved in the profile config and mirrored into Settings → Voice. */
  setNarrator: async (c: { engine: 'kokoro' | 'piper'; rawId: string }) => {
    const v = findVoice(c)
    if (!v) return
    const settings = applyNarrator(get().settings, v)
    const profile = { ...get().profile, narrator: { engine: v.engine, rawId: v.rawId } }
    set({ settings, profile })
    await Promise.all([api.settings.set(settings), api.profile.set(profile)])
  },
  saveProgress: async (p) => { set({ progress: p }); await api.progress.set(p) },
  refreshSessions: async () => {
    const sessions = (await api.sessions.list()) as SessionSummary[]
    const cache = { ...get().sessionCache }
    // live sessions grow: drop stale cache entries whose lap count changed
    for (const s of sessions) if (cache[s.id] && cache[s.id].laps.length !== s.lapCount) delete cache[s.id]
    // v1.4.3: deleted sessions leave the cache too (they used to stay in memory until restart)
    const live = new Set(sessions.map((s) => s.id))
    for (const id of Object.keys(cache)) if (!live.has(id)) delete cache[id]
    missing.clear()
    set({ sessions, sessionCache: cache })
  },
  loadSession: async (id) => {
    const hit = get().sessionCache[id]
    if (hit) return hit
    if (missing.has(id)) return null
    // v1.4.3: one request per session at a time (useAllSessions re-ran loads for every cache change)
    let p = inflight.get(id)
    if (!p) {
      p = (api.sessions.get(id) as Promise<Session | null>).catch(() => null).finally(() => inflight.delete(id))
      inflight.set(id, p)
    }
    const s = await p
    if (s) { if (!get().sessionCache[id]) set({ sessionCache: { ...get().sessionCache, [id]: s } }) } else missing.add(id)
    return s
  },
  selectSession: (id) => set({ selectedSessionId: id, compare: { lapA: null, lapB: null } }),
  setCompare: (lapA, lapB) => set({ compare: { lapA, lapB } })
}))
