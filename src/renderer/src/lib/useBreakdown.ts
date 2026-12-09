// Shared hook: build (or reuse) the per-track breakdown for a library entry.
import { useEffect, useMemo, useState } from 'react'
import { buildBreakdown, type TrackBreakdown } from '@shared/tracklib/breakdown'
import { parseAiLine, type AiLine } from '@shared/tracklib/aiLine'
import { useApp } from './store'
import { useAllSessions } from './useSession'
import { api } from './api'

export function useBreakdown(trackKey: string | null | undefined): TrackBreakdown | null {
  const { library, profile } = useApp()
  const entry = trackKey ? library.entries.find((e) => e.key === trackKey) : undefined
  const all = useAllSessions()
  const mine = useMemo(() => all.filter((s) => s.trackKey === trackKey), [all, trackKey])
  const [ai, setAi] = useState<AiLine | null | undefined>(undefined)
  useEffect(() => {
    if (!trackKey) return
    let live = true
    setAi(undefined)
    api.tracks.aiLine(trackKey).then((buf: Uint8Array | null) => { if (!live) return; try { setAi(buf ? parseAiLine(buf) : null) } catch { setAi(null) } }).catch(() => live && setAi(null))
    return () => { live = false }
  }, [trackKey])
  return useMemo(() => (entry && ai !== undefined ? buildBreakdown({ entry, sessions: mine, aiLine: ai, level: profile.level }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [entry, mine.map((s) => s.id + s.laps.length).join(), ai, profile.level])
}
