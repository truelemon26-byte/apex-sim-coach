// Phase 3 (C2): one shared scan of the Assetto Corsa content folders (content/cars, content/tracks) for every badge.
// Without AC (or on another OS) the scan comes back empty and every badge says "Unknown"; nothing throws.
import { create } from 'zustand'
import { useMemo } from 'react'
import { api } from './api'
import { useCareer } from './career'
import { careerDependencies, type AcContentScan, type SeriesDeps } from '@shared/career/modDeps'
import type { SeriesId } from '@shared/career'

interface ModScanState { scan: AcContentScan | null; loading: boolean; error: string | null; refresh: () => Promise<void> }

export const useModScan = create<ModScanState>((set, get) => ({
  scan: null, loading: false, error: null,
  refresh: async () => {
    if (get().loading) return
    set({ loading: true })
    try {
      const r = await api.mods?.scan?.()
      if (!r) set({ loading: false, error: 'Content scan is not available in this build.' })
      else if (r.ok) set({ scan: r.value, loading: false, error: r.value.error ?? null })
      else set({ loading: false, error: r.error })
    } catch (e) { set({ loading: false, error: String(e) }) }
  }
}))

/** Scan once per app run, on first use. */
export function ensureModScan() { const s = useModScan.getState(); if (!s.scan && !s.loading) void s.refresh() }

export function useSeriesDeps(series: SeriesId | string | null | undefined): SeriesDeps | null {
  const st = useCareer((x) => x.st)
  const cars = useCareer((x) => x.cars)
  const scan = useModScan((x) => x.scan)
  return useMemo(() => (series ? careerDependencies(st, cars(), scan, [series as SeriesId]).series[0] ?? null : null), [st, cars, scan, series])
}
