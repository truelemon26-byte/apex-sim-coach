// What full-detail trophy models are installed in <userData>\trophies right now. One shared copy so the Trophy Room
// and Settings → Career agree the moment an install finishes. Tolerates a preload without the trophies API.
import { useEffect, useSyncExternalStore } from 'react'
import type { TrophyStatus } from '@shared/career/trophyInstall'
import { api } from './api'

interface State { status: TrophyStatus | null; loaded: boolean }
let state: State = { status: null, loaded: false }
const subs = new Set<() => void>()
const set = (s: State) => { state = s; subs.forEach((f) => f()) }
const trophiesApi = () => (api as unknown as { trophies?: { status: () => Promise<unknown> } } | undefined)?.trophies

export async function refreshTrophyStatus(): Promise<TrophyStatus | null> {
  const t = trophiesApi()
  if (!t) { set({ status: null, loaded: true }); return null }
  try { const s = (await t.status()) as TrophyStatus; set({ status: s, loaded: true }); return s } catch { set({ status: null, loaded: true }); return null }
}

export function useTrophyModels() {
  const s = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => state)
  useEffect(() => { if (!state.loaded) void refreshTrophyStatus() }, [])
  return { ...s, refresh: refreshTrophyStatus, has: (file?: string | null) => !!file && !!s.status?.installed[file.replace(/\.glb$/i, '')], info: (file?: string | null) => (file ? s.status?.installed[file.replace(/\.glb$/i, '')] ?? null : null) }
}
