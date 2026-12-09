import { create } from 'zustand'
import type { ConnectorStatus, DriverProfile, Progress, Session, SessionSummary, Settings, TelemetryFrame } from '@shared/types'
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '@shared/types'
import type { TrackLibrary } from '@shared/tracklib/library'
import { api } from './api'

export type Route = 'dashboard' | 'profile' | 'live' | 'sessions' | 'analysis' | 'coach' | 'programme' | 'tracks' | 'track' | 'tips' | 'garage' | 'goals' | 'settings'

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
  callout: { text: string; corner: string; lost: number; at: number } | null
  ready: boolean
  profile: DriverProfile
  library: TrackLibrary
  scanning: boolean
  trackKey: string | null
  onboarding: boolean
  garageTab: string | null
  go: (r: Route) => void
  openTrack: (key: string) => void
  saveProfile: (p: DriverProfile) => Promise<void>
  setOnboarding: (v: boolean) => void
  refreshLibrary: (rescan?: boolean) => Promise<void>
  openGarage: (tab: string) => void
  init: () => Promise<void>
  saveSettings: (s: Settings) => Promise<void>
  saveProgress: (p: Progress) => Promise<void>
  refreshSessions: () => Promise<void>
  loadSession: (id: string) => Promise<Session | null>
  selectSession: (id: string | null) => void
  setCompare: (a: number | null, b: number | null) => void
}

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
  garageTab: null,
  go: (route) => set({ route }),
  openTrack: (key) => set({ trackKey: key, route: 'track' }),
  openGarage: (tab) => set({ garageTab: tab, route: 'garage' }),
  saveProfile: async (p) => { set({ profile: p }); await api.profile.set(p) },
  setOnboarding: (v) => set({ onboarding: v }),
  refreshLibrary: async (rescan = false) => {
    if (rescan) set({ scanning: true })
    try { set({ library: (await (rescan ? api.tracks.rescan() : api.tracks.list())) as TrackLibrary }) } finally { set({ scanning: false }) }
  },
  init: async () => {
    const [settings, sessions, progress, statuses, detected, profile, library] = await Promise.all([api.settings.get(), api.sessions.list(), api.progress.get(), api.telemetry.status(), api.telemetry.detected(), api.profile.get(), api.tracks.list()])
    const prof = profile as DriverProfile
    set({ settings, sessions, progress, statuses: statuses ?? [], detected, profile: prof, library: library as TrackLibrary, onboarding: !prof.onboarded, selectedSessionId: (sessions as SessionSummary[])[0]?.id ?? null, ready: true })
    api.tracks.onChanged(() => get().refreshLibrary())
    api.telemetry.onFrame((f) => set({ frame: f as TelemetryFrame }))
    api.telemetry.onStatus((s) => set({ statuses: s as ConnectorStatus[] }))
    api.telemetry.onDetected((d) => set({ detected: d as string | null }))
    api.telemetry.onCallout((c) => set({ callout: { ...(c as { text: string; corner: string; lost: number }), at: Date.now() } }))
    api.sessions.onChanged(() => get().refreshSessions())
  },
  saveSettings: async (s) => { set({ settings: s }); await api.settings.set(s) },
  saveProgress: async (p) => { set({ progress: p }); await api.progress.set(p) },
  refreshSessions: async () => {
    const sessions = (await api.sessions.list()) as SessionSummary[]
    const cache = { ...get().sessionCache }
    // live sessions grow: drop stale cache entries whose lap count changed
    for (const s of sessions) if (cache[s.id] && cache[s.id].laps.length !== s.lapCount) delete cache[s.id]
    set({ sessions, sessionCache: cache })
  },
  loadSession: async (id) => {
    const hit = get().sessionCache[id]
    if (hit) return hit
    const s = (await api.sessions.get(id)) as Session | null
    if (s) set({ sessionCache: { ...get().sessionCache, [id]: s } })
    return s
  },
  selectSession: (id) => set({ selectedSessionId: id, compare: { lapA: null, lapB: null } }),
  setCompare: (lapA, lapB) => set({ compare: { lapA, lapB } })
}))
