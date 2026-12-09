import { useEffect, useMemo, useState } from 'react'
import type { Session } from '@shared/types'
import { useApp } from './store'
import { analyseSession, SessionReport } from '@shared/coach/engine'
import { idealLap } from '@shared/sim/synth'
import { TRACKS } from '@shared/tracks'

export function useSession(id: string | null): Session | null {
  const load = useApp((s) => s.loadSession)
  const cached = useApp((s) => (id ? s.sessionCache[id] : undefined))
  const [, force] = useState(0)
  useEffect(() => { if (id && !cached) load(id).then(() => force((x) => x + 1)) }, [id, cached, load])
  return cached ?? null
}

const reportCache = new Map<string, SessionReport>()
const benchCache = new Map<string, ReturnType<typeof idealLap>>()

export function benchmarkFor(s: Session) {
  if (!s.trackId || !TRACKS.some((t) => t.id === s.trackId)) return undefined
  if (!benchCache.has(s.trackId)) benchCache.set(s.trackId, idealLap(s.trackId))
  return benchCache.get(s.trackId)!.trace
}

export function reportFor(s: Session): SessionReport {
  const key = `${s.id}:${s.laps.length}`
  let r = reportCache.get(key)
  if (!r) { r = analyseSession(s, { benchmark: benchmarkFor(s) }); reportCache.set(key, r) }
  return r
}

export function useReport(s: Session | null): SessionReport | null {
  return useMemo(() => (s ? reportFor(s) : null), [s])
}

/** Loads every session (for dashboard trends). */
export function useAllSessions(): Session[] {
  const sessions = useApp((s) => s.sessions)
  const load = useApp((s) => s.loadSession)
  const cache = useApp((s) => s.sessionCache)
  useEffect(() => { sessions.forEach((s) => { if (!cache[s.id]) load(s.id) }) }, [sessions, cache, load])
  return sessions.map((s) => cache[s.id]).filter(Boolean) as Session[]
}
