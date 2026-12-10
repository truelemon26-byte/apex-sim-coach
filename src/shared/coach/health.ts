// v1.4.3 healthy-practice helpers (pure, unit-tested).
export interface BreakTrack { start: number | null; lastSeen: number | null; shown: number }
const GAP_RESET_MS = 10 * 60000

/** Advances the continuous-driving tracker; `remind` is true once per `everyMin` block of connected time. */
export function breakState(s: BreakTrack, connected: boolean, now: number, everyMin: number): { state: BreakTrack; remind: boolean; minutes: number } {
  let { start, lastSeen, shown } = s
  if (connected) {
    if (start === null || (lastSeen !== null && now - lastSeen > GAP_RESET_MS)) { start = now; shown = 0 }
    lastSeen = now
  } else if (lastSeen !== null && now - lastSeen > GAP_RESET_MS) { start = null; lastSeen = null; shown = 0 }
  const minutes = start !== null && connected ? Math.floor((now - start) / 60000) : 0
  const due = everyMin > 0 ? Math.floor(minutes / everyMin) : 0
  const remind = everyMin > 0 && due > shown
  if (remind) shown = due
  return { state: { start, lastSeen, shown }, remind, minutes }
}

/** Session-length guidance used by the coach (well-established practice advice, not a medical rule). */
export const HEALTHY_PRACTICE = [
  'Short, focused sessions beat marathons: 30–60 minutes of deliberate practice, then a break.',
  'Every hour, take 5–10 minutes away from the rig: stand, stretch wrists, forearms, shoulders and back, and drink water.',
  'Rest your eyes regularly by looking at something far away; set your screen at a comfortable distance and brightness.',
  'Stop if you feel pain, numbness, dizziness or motion sickness — and on a direct-drive wheel, stop when your grip gets tired.',
  'Sleep and rest days are part of training: skills consolidate between sessions.'
]
