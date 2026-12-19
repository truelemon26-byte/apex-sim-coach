// v1.5.2 2REAL Traffic integration (pure; the main process does the file work in src/main/ac/twoReal.ts).
//
// WHAT 2REAL IS (from its own files, 2REAL_App_2.2.17-early-access.zip): a Custom Shaders Patch Lua app — an
// improved fork of Ilja's csp-traffic-planner — that adds CIVILIAN TRAFFIC (plus pedestrians, police chases, crash
// physics, a scorer and a mission/"race maker" tool) to Assetto Corsa. It has NO setting for racing-AI strength,
// aggression or grid: the career's AI_LEVEL / AI_AGGRESSION / grid size stay with Apex's own race.ini. What it can
// add to a career is traffic as an extra hazard on street and rally courses that carry a traffic route.
//
// HOW IT IS DRIVEN (its installer\mode files): 2REAL installs a CSP "new mode" called `traffic`
// (extension\lua\new-modes\traffic). Its mode.lua reads these keys from the mode's settings file
//   Documents\Assetto Corsa\cfg\extension\state\lua\new_modes\traffic__settings.ini   [SETTINGS]
// and hands them to the app, which then ignores its own per-track saved settings for that session:
//   TRAFFIC_DENSITY 0–500 cars · TRAFFIC_SOUND_VOLUME 1–50 · RENDER_DST 100–1000 m · ENABLE_POLICE · ENABLE_LIGHTS ·
//   ENABLE_CRASH_PHYSICS · ENABLE_REPLAY · CARNAGE_MODE (1/0). The mode is selected with `__CM_CUSTOM_MODE=traffic`
//   in race.ini [RACE] (documented for CSP new modes). Apex only writes those documented settings; it never
//   modifies, copies or redistributes 2REAL's own code (its licence allows installation and private use only).
import type { SessionKind } from './engine'
import type { TrackType } from './catalog'

export const TWO_REAL = {
  name: '2REAL Traffic', author: '2REAL (4R), x4fab', testedVersion: '2.2.17 early access', site: 'https://2real.ac/', mode: 'traffic',
  /** The app zip Apex installs. The carpack is a separate zip and is installed only after this app. */
  appZip: '2REAL_App_2.2.17-early-access.zip',
  carpackZip: '2REAL_Carpack_2.2.zip',
  /** its own check: ErrorUtils.lua refuses to run on CSP builds below 3425 (CSP 0.2.9) */
  minCspBuild: 3425
} as const

export const TWO_REAL_CREDITS = [
  '2REAL Traffic (app + traffic mode) © 2026 2REAL (4R). Early-access build 2.2.17. https://2real.ac/ · Patreon: 2real_mods.',
  'Based on Ilja’s CSP Traffic Planner (x4fab, Custom Shaders Patch); Ilja retains the rights to that foundation.',
  'Licence (from the README): installation and private, non-commercial use only. No modification, extraction, redistribution or reuse of 2REAL’s code or assets. Apex does not bundle 2REAL inside the app: it installs the app from the zip you supply (the old TrafficTool folder and cache\\lua are removed first; the carpack is installed only after the app) and otherwise only writes the traffic mode’s documented settings file for one race at a time.',
  'Per-track traffic data (traffic.json) comes from the track’s own traffic mod; Apex does not provide it.'
]

export interface TwoRealStatus {
  /** apps\lua\TrafficTool\TrafficTool.lua present */
  installed: boolean
  version: string | null
  /** extension\lua\new-modes\traffic is 2REAL's mode (its mode.lua sets newmode.2REAL.traffic.active) */
  modeInstalled: boolean
  csp: { present: boolean; build: number | null }
  /** true/false = that track layout has data\traffic.json; null = not checked */
  trackTraffic: boolean | null
}
export const NO_TWO_REAL: TwoRealStatus = { installed: false, version: null, modeInstalled: false, csp: { present: false, build: null }, trackTraffic: null }

export interface TwoRealSettings {
  TRAFFIC_DENSITY: number
  TRAFFIC_SOUND_VOLUME: number
  RENDER_DST: number
  ENABLE_POLICE: 0 | 1
  ENABLE_LIGHTS: 0 | 1
  ENABLE_CRASH_PHYSICS: 0 | 1
  ENABLE_REPLAY: 0 | 1
  CARNAGE_MODE: 0 | 1
}
export interface TwoRealApplied { key: keyof TwoRealSettings; label: string; value: string; why: string }
export interface TwoRealPlan {
  active: boolean
  headline: string
  /** why it is off, or the numbers behind the settings */
  reasons: string[]
  settings: TwoRealSettings | null
  applied: TwoRealApplied[]
  mode: 'traffic'
}
export interface TwoRealLaunch { active: true; mode: 'traffic'; settings: TwoRealSettings }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const bit = (v: unknown): 0 | 1 => (v === 1 || v === true || v === '1' ? 1 : 0)
/** Only street-like roads carry civilian traffic; circuits never do (a closed race track has no public). */
export const TRAFFIC_TRACK_TYPES: TrackType[] = ['street', 'rally', 'hillclimb']

/** Clamp anything (an IPC payload, a saved file) to 2REAL's documented ranges. null when it isn't an object. */
export function sanitiseTwoRealSettings(x: unknown): TwoRealSettings | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Record<string, unknown>
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
  return {
    TRAFFIC_DENSITY: clamp(Math.round(num(o.TRAFFIC_DENSITY, 0)), 0, 500),
    TRAFFIC_SOUND_VOLUME: clamp(+num(o.TRAFFIC_SOUND_VOLUME, 2.5).toFixed(1), 1, 50),
    RENDER_DST: clamp(Math.round(num(o.RENDER_DST, 300)), 100, 1000),
    ENABLE_POLICE: bit(o.ENABLE_POLICE), ENABLE_LIGHTS: bit(o.ENABLE_LIGHTS), ENABLE_CRASH_PHYSICS: bit(o.ENABLE_CRASH_PHYSICS),
    ENABLE_REPLAY: bit(o.ENABLE_REPLAY), CARNAGE_MODE: bit(o.CARNAGE_MODE)
  }
}

/** The mode's settings file body (CSP reads [SETTINGS] key=value pairs). */
export function modeSettingsIni(s: TwoRealSettings): string {
  return `; written by Apex Sim Coach for one career race — your original is restored afterwards\n[SETTINGS]\n${(Object.keys(s) as (keyof TwoRealSettings)[]).map((k) => `${k}=${s[k]}`).join('\n')}\n`
}

/** The part of the inputs every caller supplies. */
export interface TwoRealInputsBase { enabled: boolean; status: TwoRealStatus; timeMin: number }
export interface TwoRealInputs {
  /** Settings toggle (missing = on) */
  enabled: boolean
  status: TwoRealStatus
  kind: SessionKind
  trackType: TrackType
  tier: number
  /** the event's AI_LEVEL (try-out profile + tier + per-race adaptation) */
  aiLevel: number
  /** AI cars in this race (grid after the pit-box clamp), not counting the player */
  aiCars: number
  /** most AI cars the benchmark says this PC holds (st.gridSize.maxAi); undefined = no benchmark yet */
  maxAi?: number
  hardcore?: boolean
  /** minutes since midnight */
  timeMin: number
}

const TIER_BASE = [10, 16, 24, 32]
const off = (headline: string, ...reasons: string[]): TwoRealPlan => ({ active: false, headline, reasons, settings: null, applied: [], mode: 'traffic' })

/** What 2REAL should do for one career session — or why it stays out of it. */
export function planTwoReal(i: TwoRealInputs): TwoRealPlan {
  const s = i.status
  if (!i.enabled) return off('2REAL traffic is switched off in Settings.')
  if (!s.installed || !s.modeInstalled) return off('2REAL isn’t installed in Assetto Corsa.', s.installed ? 'Its traffic mode (extension\\lua\\new-modes\\traffic) is missing.' : 'apps\\lua\\TrafficTool is missing.')
  if (!s.csp.present) return off('Custom Shaders Patch wasn’t found; 2REAL needs it.')
  if (s.csp.build != null && s.csp.build < TWO_REAL.minCspBuild) return off(`Custom Shaders Patch build ${s.csp.build} is too old for 2REAL (needs ${TWO_REAL.minCspBuild}, CSP 0.2.9 or newer).`)
  if (i.kind === 'practice' || i.kind === 'qualifying') return off('Practice and qualifying stay traffic-free so your lap times are clean.')
  if (!TRAFFIC_TRACK_TYPES.includes(i.trackType)) return off('Circuit round: no civilian traffic on a closed race track.')
  if (s.trackTraffic === false) return off('This layout has no traffic route (data\\traffic.json), so 2REAL has nothing to spawn here.', 'Install a “2REAL traffic mod” for the track to use it.')
  if (s.trackTraffic == null) return off('Couldn’t check this layout for a traffic route, so 2REAL stays off.')
  const known = typeof i.maxAi === 'number'
  const spare = known ? i.maxAi! - i.aiCars : 12
  if (spare <= 1) return off('No spare capacity for traffic on this PC.', `Your benchmark leaves room for ${i.maxAi} AI cars and this race already runs ${i.aiCars}.`)
  // difficulty → density. Event tier sets the base, the event's AI level (try-out result + adaptation) nudges it,
  // Hardcore adds a little, and a solo rally stage (nobody else on the road) gets half as much again.
  const stage = i.kind === 'stage'
  const tier = clamp(Math.round(i.tier), 1, 4)
  const raw = (TIER_BASE[tier - 1] + (i.aiLevel - 85) * 0.6 + (i.hardcore ? 4 : 0)) * (stage ? 1.5 : 1)
  const cap = known ? spare * 2 : 20
  const density = clamp(Math.round(raw), 4, Math.max(4, Math.min(60, cap)))
  const render = !known ? 300 : i.maxAi! < 10 ? 200 : i.maxAi! < 20 ? 300 : 400
  const roomy = !known || spare >= 6
  const night = i.timeMin < 6.5 * 60 || i.timeMin >= 18 * 60
  const settings: TwoRealSettings = { TRAFFIC_DENSITY: density, TRAFFIC_SOUND_VOLUME: 2.5, RENDER_DST: render, ENABLE_POLICE: 0, ENABLE_LIGHTS: roomy || night ? 1 : 0, ENABLE_CRASH_PHYSICS: roomy ? 1 : 0, ENABLE_REPLAY: 0, CARNAGE_MODE: 0 }
  const capWhy = known ? `capped at 2 traffic cars per spare AI slot (${spare} spare of ${i.maxAi})` : 'no benchmark yet, so capped at 20'
  const applied: TwoRealApplied[] = [
    { key: 'TRAFFIC_DENSITY', label: 'Traffic cars', value: String(density), why: `Tier ${tier} base ${TIER_BASE[tier - 1]}, AI level ${i.aiLevel}${i.hardcore ? ', Hardcore +4' : ''}${stage ? ', solo stage ×1.5' : ''}; ${capWhy}.` },
    { key: 'RENDER_DST', label: 'Render distance', value: `${render} m`, why: known ? `PC headroom ${i.maxAi} AI cars: ${render <= 200 ? 'short' : render <= 300 ? 'standard' : 'long'} view.` : 'Standard distance until a benchmark exists.' },
    { key: 'ENABLE_CRASH_PHYSICS', label: 'Crash physics', value: roomy ? 'On' : 'Off', why: roomy ? 'Enough spare capacity for traffic damage.' : 'Switched off to save CPU on a tight PC.' },
    { key: 'ENABLE_LIGHTS', label: 'Traffic lights on', value: settings.ENABLE_LIGHTS ? 'On' : 'Off', why: night ? 'Dusk or night session.' : roomy ? 'Spare capacity.' : 'Saved for CPU.' },
    { key: 'ENABLE_POLICE', label: 'Police chases', value: 'Off', why: 'A pursuit would take over a race; never used in career.' },
    { key: 'CARNAGE_MODE', label: 'Carnage mode', value: 'Off', why: 'Chaos mode is for free roam, not racing.' },
    { key: 'TRAFFIC_SOUND_VOLUME', label: 'Traffic sound', value: '2.5', why: '2REAL’s own default.' }
  ]
  return { active: true, headline: `${density} traffic cars on the road`, reasons: [`${stage ? 'Rally stage' : 'Race'} on a ${i.trackType} course with a traffic route.`], settings, applied, mode: 'traffic' }
}

export const launchFromPlan = (p: TwoRealPlan): TwoRealLaunch | undefined => (p.active && p.settings ? { active: true, mode: 'traffic', settings: p.settings } : undefined)
