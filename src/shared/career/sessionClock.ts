// Career session lengths written into race.ini.
//
// Assetto Corsa (acs.exe RaceManager::initOffline) ends a session on a lap count only for a race
// (TYPE=3) whose LAPS is greater than 0. If LAPS is 0 the race is timed from DURATION_MINUTES and
// does not finish when a lap count is reached. Practice (TYPE=1) and qualifying (TYPE=2) ignore
// LAPS and run for DURATION_MINUTES. A hotlap (TYPE=4) never ends on laps.
//
// Career races (try-out, weekend, Clubman Cup, rival sprints) are therefore lap races.
// Practice and qualifying are timed. Both lengths are chosen in Settings → Career; missing values
// are 25 minutes. Races stay a set number of laps.

export const DEFAULT_PRACTICE_MIN = 25
export const DEFAULT_QUALIFYING_MIN = 25
export const SESSION_MINUTES = { min: 5, max: 120 } as const

/** A whole number of minutes inside the range Assetto Corsa will actually run. Anything else uses `fallback`. */
export function sessionMinutes(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN
  if (!Number.isFinite(n)) return fallback
  return Math.max(SESSION_MINUTES.min, Math.min(SESSION_MINUTES.max, Math.round(n)))
}

/** Lap count a race session must finish on. Not a race → null. Missing or unusable laps → 5, never 0 (0 would make AC timed). */
export function raceLapsOf(session: string, laps: number | undefined): number | null {
  if (session !== 'race') return null
  const n = Math.round(Number(laps))
  return Number.isFinite(n) && n >= 1 ? n : 5
}
