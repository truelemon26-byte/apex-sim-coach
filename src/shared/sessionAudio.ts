// In-session Windows audio mix. Per-app session volume cannot go above 1 (100%),
// so Spotify and Crew Chief are raised to the ceiling once, and Assetto Corsa is
// lowered to the saved engine volume for as long as the session runs.

export const DEFAULT_ENGINE_VOLUME = 0.6
export const MIN_ENGINE_VOLUME = 0.1
export const MAX_ENGINE_VOLUME = 1

const AC = new Set(['acs.exe', 'acs_pro.exe'])
const VOICE = new Set(['spotify.exe', 'crewchiefv4.exe'])

export interface AudioSession {
  pid: number
  exe: string
  volume: number
}

export interface MixMemory {
  originals: Record<string, number>
  boosted: Record<string, true>
}

export interface VolumeWrite {
  pid: number
  volume: number
}

export function emptyMixMemory(): MixMemory {
  return { originals: {}, boosted: {} }
}

export function sessionKey(s: Pick<AudioSession, 'pid' | 'exe'>): string {
  return `${s.pid}:${s.exe.trim().toLowerCase()}`
}

export function clampEngineVolume(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return DEFAULT_ENGINE_VOLUME
  return Math.min(MAX_ENGINE_VOLUME, Math.max(MIN_ENGINE_VOLUME, n))
}

export function clampSessionVolume(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.min(1, Math.max(0, value))
}

function exeName(exe: string): string {
  return exe.trim().toLowerCase()
}

export function isAcSession(exe: string): boolean {
  return AC.has(exeName(exe))
}

export function isVoiceSession(exe: string): boolean {
  return VOICE.has(exeName(exe))
}

/**
 * Plan the next session volumes.
 * Assetto Corsa stays at the engine volume for the whole session.
 * Spotify and Crew Chief are raised to 100% only the first time each process is seen,
 * so SpotWheel can still change Spotify afterwards.
 */
export function planSessionMix(sessions: AudioSession[], engineVolume: unknown, memory: MixMemory): { writes: VolumeWrite[]; memory: MixMemory } {
  const level = clampEngineVolume(engineVolume)
  const next: MixMemory = { originals: { ...memory.originals }, boosted: { ...memory.boosted } }
  const writes: VolumeWrite[] = []
  for (const session of sessions) {
    if (!session || !Number.isInteger(session.pid) || session.pid <= 0) continue
    const key = sessionKey(session)
    const current = clampSessionVolume(session.volume)
    if (isAcSession(session.exe)) {
      if (next.originals[key] == null) next.originals[key] = current
      if (Math.abs(current - level) > 0.001) writes.push({ pid: session.pid, volume: level })
      continue
    }
    if (!isVoiceSession(session.exe) || next.boosted[key]) continue
    next.originals[key] = current
    next.boosted[key] = true
    if (current < 0.999) writes.push({ pid: session.pid, volume: 1 })
  }
  return { writes, memory: next }
}

/** Put every remembered session back to the volume it had before the mix. */
export function planSessionRestore(sessions: AudioSession[], memory: MixMemory): VolumeWrite[] {
  const writes: VolumeWrite[] = []
  for (const session of sessions) {
    if (!session || !Number.isInteger(session.pid) || session.pid <= 0) continue
    const original = memory.originals[sessionKey(session)]
    if (original == null) continue
    const target = clampSessionVolume(original)
    if (Math.abs(clampSessionVolume(session.volume) - target) > 0.001) writes.push({ pid: session.pid, volume: target })
  }
  return writes
}

export function parseMixMemory(raw: unknown): MixMemory {
  const empty = emptyMixMemory()
  if (!raw || typeof raw !== 'object') return empty
  const src = raw as { originals?: unknown; boosted?: unknown }
  const originals: Record<string, number> = {}
  if (src.originals && typeof src.originals === 'object') {
    for (const [key, value] of Object.entries(src.originals as Record<string, unknown>)) {
      if (typeof value === 'number' && Number.isFinite(value)) originals[key] = clampSessionVolume(value)
    }
  }
  const boosted: Record<string, true> = {}
  if (src.boosted && typeof src.boosted === 'object') {
    for (const key of Object.keys(src.boosted as Record<string, unknown>)) boosted[key] = true
  }
  return { originals, boosted }
}
