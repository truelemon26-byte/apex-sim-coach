// Phase 2 · B2 ambient paddock sound bed. An optional looping bed of paddock atmosphere (distant engines, air tools, PA)
// under the menus and career screens. Liam drops his own recording into resources/voiceover/sfx/ as
// sfx.paddock_ambient.<ext> (mp3, wav, ogg, …) like every other effect slot; with no file present the slot is silent.
// Pure rules only; the player lives in src/renderer/src/lib/paddockAmbient.ts.

export const PADDOCK_AMBIENT_SLOT = 'sfx.paddock_ambient' as const
export const PADDOCK_AMBIENT_FILE_HINT = 'resources/voiceover/sfx/sfx.paddock_ambient.mp3 (or .wav, .ogg, .flac, .m4a, .aac, .webm, .opus)'

export interface PaddockAmbientSettings {
  /** on/off (default on; silent anyway until a file is installed) */
  enabled: boolean
  /** 0..1, deliberately subtle by default */
  volume: number
}
export const DEFAULT_PADDOCK_AMBIENT: PaddockAmbientSettings = { enabled: true, volume: 0.25 }

export function paddockAmbientSettings(s: { paddockAmbient?: Partial<PaddockAmbientSettings> } | null | undefined): PaddockAmbientSettings {
  const v = { ...DEFAULT_PADDOCK_AMBIENT, ...(s?.paddockAmbient ?? {}) }
  const vol = Number.isFinite(v.volume) ? Math.max(0, Math.min(1, v.volume)) : DEFAULT_PADDOCK_AMBIENT.volume
  return { enabled: v.enabled !== false, volume: vol }
}

export interface AmbientInputs {
  settings: PaddockAmbientSettings
  /** a bundled file exists for the slot */
  hasFile: boolean
  /** Assetto Corsa is launching / running (or live telemetry is flowing) */
  simRunning: boolean
  /** the cold-start intro video has handed over to the dashboard */
  revealed: boolean
  /** the window is hidden in the tray, or the race tray asked every sound to stop */
  stopped: boolean
}
/** Volume the bed should play at right now: 0 means paused. */
export function ambientTarget(o: AmbientInputs): number {
  if (!o.hasFile || !o.settings.enabled || o.settings.volume <= 0) return 0
  if (o.simRunning || !o.revealed || o.stopped) return 0
  return o.settings.volume
}
