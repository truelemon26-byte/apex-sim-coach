// Phase 3 (C5): keyboard shortcuts. Alt+1…6 jump to the main screens, "g" then a letter does the same for more screens,
// and "?" opens the shortcut help. Keys typed into a text field, select or editable area are never captured.
export type ShortcutRoute = 'dashboard' | 'live' | 'sessions' | 'coach' | 'career' | 'settings' | 'programme' | 'tracks' | 'profile' | 'analysis'
export interface Shortcut { keys: string; route: ShortcutRoute; label: string }

export const ALT_SHORTCUTS: readonly Shortcut[] = [
  { keys: 'Alt+1', route: 'dashboard', label: 'Dashboard' },
  { keys: 'Alt+2', route: 'live', label: 'Live telemetry' },
  { keys: 'Alt+3', route: 'sessions', label: 'Sessions' },
  { keys: 'Alt+4', route: 'coach', label: 'Coach & debrief' },
  { keys: 'Alt+5', route: 'career', label: 'Career' },
  { keys: 'Alt+6', route: 'settings', label: 'Settings' }
]
export const G_CHORDS: Readonly<Record<string, Shortcut>> = {
  d: { keys: 'g then d', route: 'dashboard', label: 'Dashboard' },
  l: { keys: 'g then l', route: 'live', label: 'Live telemetry' },
  s: { keys: 'g then s', route: 'sessions', label: 'Sessions' },
  c: { keys: 'g then c', route: 'coach', label: 'Coach & debrief' },
  r: { keys: 'g then r', route: 'career', label: 'Career' },
  a: { keys: 'g then a', route: 'programme', label: '12-Month Programme & Academy' },
  t: { keys: 'g then t', route: 'tracks', label: 'Tracks' },
  p: { keys: 'g then p', route: 'profile', label: 'Driver profile' },
  y: { keys: 'g then y', route: 'analysis', label: 'Lap analysis' },
  o: { keys: 'g then o', route: 'settings', label: 'Settings' }
}
export const CHORD_TIMEOUT_MS = 1200

export interface KeyLike { key: string; code?: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey?: boolean; target?: unknown; repeat?: boolean }
export type ShortcutAction = { kind: 'go'; route: ShortcutRoute } | { kind: 'help' } | { kind: 'chord' } | null

/** True when the event comes from somewhere the user types text. */
export function isTypingTarget(t: unknown): boolean {
  const el = t as { tagName?: string; isContentEditable?: boolean; type?: string } | null
  if (!el || typeof el !== 'object') return false
  if (el.isContentEditable) return true
  const tag = (el.tagName ?? '').toUpperCase()
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true
  if (tag === 'INPUT') return !['checkbox', 'radio', 'button', 'submit', 'range', 'reset'].includes((el.type ?? 'text').toLowerCase())
  return false
}

/** Pure: what a key press means. `chordAt` is when "g" was pressed (or null). */
export function shortcutFor(e: KeyLike, chordAt: number | null, now: number): ShortcutAction {
  if (e.repeat || e.ctrlKey || e.metaKey) return null
  if (e.altKey) {
    const digit = /^Digit([1-9])$/.exec(e.code ?? '')?.[1] ?? (/^[1-9]$/.test(e.key) ? e.key : null)
    const hit = digit ? ALT_SHORTCUTS[Number(digit) - 1] : undefined
    return hit ? { kind: 'go', route: hit.route } : null
  }
  if (isTypingTarget(e.target)) return null
  if (e.key === '?') return { kind: 'help' }
  const k = e.key.toLowerCase()
  if (chordAt != null && now - chordAt <= CHORD_TIMEOUT_MS) { const c = G_CHORDS[k]; return c ? { kind: 'go', route: c.route } : null }
  if (k === 'g' && !e.shiftKey) return { kind: 'chord' }
  return null
}
