// v1.5.34 non-repeating narrator variants: picks one of the pre-recorded nar.<moment>.<nn> clips that has not played recently
// (history in localStorage, so it survives restarts). Only recorded clips are picked; nothing is generated or fetched.
import { pickNarratorLine } from '@shared/voice/narratorLines'
import { hasClip } from './voiceover'

const KEY = 'apex.narratorRecent'
const KEEP = 120
let mem: string[] = []
function load(): string[] {
  try { const raw = localStorage.getItem(KEY); const v = raw ? JSON.parse(raw) : null; if (Array.isArray(v)) return v.filter((x) => typeof x === 'string') } catch { /* no storage */ }
  return mem
}
function store(v: string[]) { mem = v; try { localStorage.setItem(KEY, JSON.stringify(v)) } catch { /* no storage */ } }

/** The next variant for a moment (null when none of its clips is recorded for the chosen voice). */
export function nextNarratorLine(moment: string, rnd: () => number = Math.random): string | null {
  const recent = load()
  const id = pickNarratorLine(moment, recent, rnd, hasClip)
  if (id) store([...recent, id].slice(-KEEP))
  return id
}
/** Narrator clips for several moments, or the fallback clips when none is recorded. */
export function narratorClips(moments: string[], fallback: string[] = []): string[] {
  const ids = moments.map((m) => nextNarratorLine(m)).filter((x): x is string => !!x)
  return ids.length ? ids : fallback
}
export const resetNarratorHistory = () => store([])
