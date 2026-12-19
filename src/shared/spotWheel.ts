// SpotWheel (native C++ x64) reads the T300RS with DirectInput and changes Spotify only.
// Strings in SpotWheel.exe: "Couldn't reach the Windows volume mixer", "Spotify volume %d%%",
// "Spotify is already at 100%". Next/previous are media keys. Session volume cannot go above 100%.
// Apex ships a companion that keeps the same ini and wheel buttons, sets the Spotify session to 100%
// at the start of a race session, ducks acs.exe, and asks for a gain above that ceiling.

export const SPOTWHEEL_DEFAULTS = { vol_up: 128, vol_down: 130, next: 129, prev: 131, step: 5 } as const

export interface SpotWheelIni {
  vol_up: number
  vol_down: number
  next: number
  prev: number
  step: number
}

export function parseSpotWheelIni(text: string): SpotWheelIni {
  const out: SpotWheelIni = { ...SPOTWHEEL_DEFAULTS }
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*(vol_up|vol_down|next|prev|step)\s*=\s*(-?\d+)\s*$/)
    if (!m) continue
    const n = Number(m[2])
    if (m[1] === 'step') out.step = Math.max(1, Math.min(20, n))
    else if (m[1] === 'vol_up') out.vol_up = n
    else if (m[1] === 'vol_down') out.vol_down = n
    else if (m[1] === 'next') out.next = n
    else if (m[1] === 'prev') out.prev = n
  }
  return out
}

export const clampSpotifyBoost = (n: unknown) => Math.max(1, Math.min(2, typeof n === 'number' && Number.isFinite(n) ? n : 1))
export const clampEngineVolume = (n: unknown) => Math.max(0.15, Math.min(1, typeof n === 'number' && Number.isFinite(n) ? n : 0.45))
export const clampCrewChiefBoost = (n: unknown) => Math.max(1, Math.min(2.5, typeof n === 'number' && Number.isFinite(n) ? n : 1.4))

/** Windows session volume tops out at 1. A boost above 1 is a requested gain, applied only where a gain stage exists. */
export function spotifySessionTarget(boost: number): { session: number; gain: number } {
  const b = clampSpotifyBoost(boost)
  return { session: 1, gain: b }
}
