// Free Roam CSP Lua companion app (ApexFreeRoam): state, player-defined zones, and session telemetry.
//
// Design rule: NEVER fabricate coordinates on third-party Free Roam maps.
// Instead, ApexFreeRoam.lua runs inside Assetto Corsa and records real world positions (car.position.x / z):
//   1. Map exploration: divides world space into 500 m × 500 m grid sectors ("gx,gz") and logs every unique sector visited.
//   2. Speed traps, average-speed zones and point-to-point timed runs: placed by the player in-game with one click at their
//      current car position (saved per map in Documents/Assetto Corsa/cfg/extension/apex_freeroam_zones.ini).
//   3. Auto-recorded rolling runs: even without placing a gate, the Lua app automatically times the fastest continuous
//      1 km and 3 km segments driven along the player's own route, plus peak speed and collision count.
//
// Apex writes Documents/Assetto Corsa/cfg/extension/apex_freeroam.ini before launching a Free Roam session, and reads
// Documents/Assetto Corsa/out/apex_freeroam_session.json when Assetto Corsa exits.

export const CSP_FREEROAM_APP_ID = 'ApexFreeRoam'
export const CSP_FREEROAM_STATE_FILE = 'apex_freeroam.ini'
export const CSP_FREEROAM_ZONES_FILE = 'apex_freeroam_zones.ini'
export const CSP_FREEROAM_OUT_FILE = 'apex_freeroam_session.json'
export const CSP_FREEROAM_SECTION = 'APEX_FREEROAM'
export const CSP_FREEROAM_MIN_BUILD = 2651
export const SECTOR_SIZE_M = 500

export interface CspFreeRoamState {
  enabled: boolean
  sessionId: string
  mapFolder: string
  mapKey: string
  carModel: string
  carUid: string
  rivalTargetSec?: number | null
  rivalDistanceM?: number | null
  updatedAt: string
}

export interface FreeRoamZoneHit {
  id: string
  name: string
  kind: 'speedtrap' | 'avgspeed' | 'p2p'
  /** km/h for speedtrap / avgspeed; seconds for p2p */
  value: number
  distanceM?: number
}

export interface FreeRoamCspTelemetry {
  sessionId?: string
  mapFolder?: string
  metres?: number
  peakKmh?: number
  collisions?: number
  maxDamage?: number
  /** Unique 500 m × 500 m world grid sector keys visited, e.g. ["0,0", "1,0", "1,1"] */
  sectors?: string[]
  /** Fastest continuous 1 km rolling run time (seconds) recorded along the driver's own route */
  best1kmSec?: number | null
  /** Fastest continuous 3 km rolling run time (seconds) recorded along the driver's own route */
  best3kmSec?: number | null
  /** Player-defined speed traps, average-speed zones and point-to-point hits triggered during the session */
  zoneHits?: FreeRoamZoneHit[]
}

export function serialiseCspFreeRoamState(s: CspFreeRoamState): string {
  const line = (k: string, v: string | number) => `${k}=${v}`
  return [
    '; Written by Apex Career Sim for the ApexFreeRoam CSP Lua app (apps\\lua\\ApexFreeRoam).',
    `[${CSP_FREEROAM_SECTION}]`,
    line('ENABLED', s.enabled ? 1 : 0),
    line('SESSION_ID', s.sessionId),
    line('MAP_FOLDER', s.mapFolder.toLowerCase()),
    line('MAP_KEY', s.mapKey),
    line('CAR_MODEL', s.carModel.toLowerCase()),
    line('CAR_UID', s.carUid),
    line('SECTOR_SIZE_M', SECTOR_SIZE_M),
    line('RIVAL_TARGET_SEC', s.rivalTargetSec && s.rivalTargetSec > 0 ? Math.round(s.rivalTargetSec * 100) / 100 : 0),
    line('RIVAL_DISTANCE_M', s.rivalDistanceM && s.rivalDistanceM > 0 ? Math.round(s.rivalDistanceM) : 0),
    line('UPDATED_AT', s.updatedAt),
    ''
  ].join('\n')
}

/** Parse Documents/Assetto Corsa/out/apex_freeroam_session.json safely. Returns null on invalid or empty input. */
export function parseCspFreeRoamTelemetry(raw: string | null | undefined): FreeRoamCspTelemetry | null {
  if (!raw || !raw.trim()) return null
  try {
    const o = JSON.parse(raw) as Record<string, unknown>
    if (!o || typeof o !== 'object') return null
    const num = (v: unknown): number | undefined => {
      const n = Number(v)
      return Number.isFinite(n) && n >= 0 ? n : undefined
    }
    const posNum = (v: unknown): number | null => {
      const n = Number(v)
      return Number.isFinite(n) && n > 0 ? n : null
    }
    const sectors = Array.isArray(o.sectors)
      ? [...new Set(o.sectors.filter((x): x is string => typeof x === 'string' && /^-?\d+,-?\d+$/.test(x)))]
      : []
    const zoneHits: FreeRoamZoneHit[] = []
    if (Array.isArray(o.zoneHits)) {
      for (const h of o.zoneHits) {
        if (!h || typeof h !== 'object') continue
        const r = h as Record<string, unknown>
        const kind = r.kind === 'speedtrap' || r.kind === 'avgspeed' || r.kind === 'p2p' ? r.kind : null
        const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : null
        const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim() : id
        const value = posNum(r.value)
        if (kind && id && name && value != null) {
          zoneHits.push({ id, name, kind, value, distanceM: posNum(r.distanceM) ?? undefined })
        }
      }
    }
    return {
      sessionId: typeof o.sessionId === 'string' ? o.sessionId : undefined,
      mapFolder: typeof o.mapFolder === 'string' ? o.mapFolder : undefined,
      metres: num(o.metres),
      peakKmh: num(o.peakKmh),
      collisions: num(o.collisions),
      maxDamage: num(o.maxDamage),
      sectors,
      best1kmSec: posNum(o.best1kmSec),
      best3kmSec: posNum(o.best3kmSec),
      zoneHits
    }
  } catch {
    return null
  }
}
