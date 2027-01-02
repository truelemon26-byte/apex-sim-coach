// v1.5.3 Free Roam launch: one owned car, one open map, no opponents, no clock. Pure (the main process does the file work).
import type { CareerState } from './engine'
import type { LaunchSpec } from './acLaunch'
import { acModelFor, pickWeather, stageSpecFor, DEFAULT_TIME_MIN } from './careerLaunch'
import { careerCarById } from './catalog'
import { allCareerCars } from './mapping'
import { freeRoamMaps, TRAFFIC_LEVELS, type FreeRoamMap, type FreeRoamMark, type FreeRoamOptions } from './freeRoam'
import { launchFromPlan, TWO_REAL, type TwoRealApplied, type TwoRealInputsBase, type TwoRealPlan, type TwoRealSettings } from './twoReal'
import type { TrackEntry } from '../tracklib/library'

export const FREE_ROAM_SETTINGS_NOTE = 'Free Roam has no AI cars, no timing and no result to settle. Apex only counts the miles AC reports.'

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const off = (headline: string, ...reasons: string[]): TwoRealPlan => ({ active: false, headline, reasons, settings: null, applied: [], mode: 'traffic' })

/** 2REAL for a Free Roam drive: needs the app, its mode, CSP, and a traffic route on this layout; density is the driver's choice, capped by the benchmark. */
export function planTwoRealFreeRoam(i: TwoRealInputsBase & { level: FreeRoamOptions['traffic']; maxAi?: number }): TwoRealPlan {
  const s = i.status
  if (!i.enabled) return off('2REAL traffic is switched off in Settings → Career → Free Roam.')
  if (i.level === 'off') return off('Traffic is set to “No traffic” for this drive.')
  if (!s.installed || !s.modeInstalled) return off('2REAL isn’t installed in Assetto Corsa, so this drive runs without traffic.', s.installed ? 'Its traffic mode (extension\\lua\\new-modes\\traffic) is missing.' : 'apps\\lua\\TrafficTool is missing.')
  if (!s.csp.present) return off('Custom Shaders Patch wasn’t found; 2REAL needs it.')
  if (s.csp.build != null && s.csp.build < TWO_REAL.minCspBuild) return off(`Custom Shaders Patch build ${s.csp.build} is too old for 2REAL (needs ${TWO_REAL.minCspBuild}).`)
  if (s.trackTraffic === false) return off('This map has no traffic route (data\\traffic.json), so 2REAL has nothing to spawn here.', 'Free Roam still works without traffic.')
  if (s.trackTraffic == null) return off('Couldn’t check this map for a traffic route, so 2REAL stays off.')
  const lvl = TRAFFIC_LEVELS.find((l) => l.id === i.level)!
  const known = typeof i.maxAi === 'number'
  const cap = known ? Math.max(4, Math.min(100, i.maxAi! * 2)) : 20
  const density = clamp(lvl.density, 4, cap)
  const render = !known ? 300 : i.maxAi! < 10 ? 200 : i.maxAi! < 20 ? 300 : 500
  const roomy = !known || i.maxAi! >= 12
  const night = i.timeMin < 6.5 * 60 || i.timeMin >= 18 * 60
  const settings: TwoRealSettings = { TRAFFIC_DENSITY: density, TRAFFIC_SOUND_VOLUME: 2.5, RENDER_DST: render, ENABLE_POLICE: 0, ENABLE_LIGHTS: roomy || night ? 1 : 0, ENABLE_CRASH_PHYSICS: roomy ? 1 : 0, ENABLE_REPLAY: 0, CARNAGE_MODE: 0 }
  const applied: TwoRealApplied[] = [
    { key: 'TRAFFIC_DENSITY', label: 'Traffic cars', value: String(density), why: `“${lvl.label}” is ${lvl.density}${density < lvl.density ? `, held to ${density}: ${known ? `your benchmark leaves room for ${i.maxAi} cars (2 traffic cars per slot)` : 'no benchmark yet'}` : ''}.` },
    { key: 'RENDER_DST', label: 'Render distance', value: `${render} m`, why: known ? `PC headroom ${i.maxAi} cars.` : 'Standard distance until a benchmark exists.' },
    { key: 'ENABLE_CRASH_PHYSICS', label: 'Crash physics', value: roomy ? 'On' : 'Off', why: roomy ? 'Enough spare capacity.' : 'Switched off to save CPU on a tight PC.' },
    { key: 'ENABLE_LIGHTS', label: 'Traffic lights on', value: settings.ENABLE_LIGHTS ? 'On' : 'Off', why: night ? 'Dusk or night.' : roomy ? 'Spare capacity.' : 'Saved for CPU.' },
    { key: 'ENABLE_POLICE', label: 'Police chases', value: 'Off', why: 'Left off in this version of Free Roam.' },
    { key: 'CARNAGE_MODE', label: 'Carnage mode', value: 'Off', why: 'Left off in this version of Free Roam.' }
  ]
  return { active: true, headline: `${density} traffic cars on the road`, reasons: ['Open map with a traffic route.'], settings, applied, mode: 'traffic' }
}

export interface FreeRoamPlan {
  ok: boolean
  /** why it can't launch, with where to go to fix it */
  blocker?: { text: string; go: 'dealer' | 'garage' | 'tracks' | 'tryout' }
  spec?: LaunchSpec
  twoReal?: TwoRealPlan
  map?: FreeRoamMap
  carName?: string
  model?: string
}

/** Build the launch for the chosen owned car and map. Returns a plain-language blocker (never throws) so the screen can say what to do next. */
export function planFreeRoam(st: CareerState, entries: TrackEntry[], o: FreeRoamOptions & { driverName: string; weathers: string[]; id: string; twoReal: { enabled: boolean; status: TwoRealInputsBase['status'] }; fixture?: boolean }, marks: Record<string, FreeRoamMark> = st.freeRoam?.marks ?? {}): FreeRoamPlan {
  if (st.pendingCrash) return { ok: false, blocker: { text: 'Settle the crash prompt first: appeal it or accept the DNF.', go: 'garage' } }
  const own = st.cars.find((c) => c.uid === o.carUid)
  if (!own) return { ok: false, blocker: { text: st.cars.length ? 'Pick one of your cars.' : 'You don’t own a car yet. Buy one in the Dealership, then come back.', go: 'dealer' } }
  if (st.freeRoam?.career?.rentals?.[own.uid]) return { ok: false, blocker: { text: 'This car is currently rented out. Recall it in the Garage before driving it.', go: 'garage' } }
  const car = allCareerCars(st.modList).find((c) => c.id === own.carId) ?? careerCarById(own.carId)
  if (!car) return { ok: false, blocker: { text: 'That car isn’t in the catalogue any more. Pick another.', go: 'garage' } }
  // your upgrades: the car's own upgrade stage picks the AC folder (S1/S2/S3 or race variant), and your active skin is used
  const model = acModelFor(car, st.links[car.id], own.stage)
  if (!model) return { ok: false, blocker: { text: `${car.name} has no Assetto Corsa version linked. Link the installed mod in the Garage.`, go: 'garage' } }
  const map = freeRoamMaps(entries, marks).find((m) => m.key === o.mapKey)
  if (!map) return { ok: false, blocker: { text: 'No free-roam map is installed yet. Install a map in Settings → Tracks (Install track packs); open maps appear here by themselves.', go: 'tracks' } }
  const weather = (o.weather && o.weathers.includes(o.weather) ? o.weather : null) ?? pickWeather(o.weathers, `fr-${map.key}`)
  if (!weather) return { ok: false, blocker: { text: 'No weather presets found in your AC content/weather folder. Verify AC’s files in Steam, then rescan.', go: 'tracks' } }
  const plan = planTwoRealFreeRoam({ enabled: o.twoReal.enabled, status: o.twoReal.status, level: o.traffic, maxAi: st.gridSize?.maxAi, timeMin: o.timeMin })
  const night = o.timeMin < 6.5 * 60 || o.timeMin >= 18 * 60
  const spec: LaunchSpec = {
    tag: { kind: 'freeroam', id: o.id, label: `Free Roam — ${map.name}`, fixture: o.fixture }, session: 'freeroam',
    car: { model, skin: own.activeSkin }, track: { folder: map.folder, layout: map.layout ?? null }, driverName: o.driverName,
    grid: [], aiLevel: 90, weather, timeMin: clamp(Math.round(o.timeMin ?? DEFAULT_TIME_MIN), 0, 1439), timeMult: o.timeMult,
    ambientC: night ? 14 : 22, roadC: night ? 16 : 30, penalties: false, jumpStartPenalty: 0, fixedSetup: false, stageRestrictorPct: stageSpecFor(st, own.stage, model).stageRestrictorPct, ...(launchFromPlan(plan) ? { twoReal: launchFromPlan(plan) } : {})
  }
  return { ok: true, spec, twoReal: plan, map, carName: car.name, model }
}

/** Build a Dealership Test Drive launch for an unowned car on an installed Free Roam map. */
export function planTestDriveFreeRoam(
  st: CareerState,
  entries: TrackEntry[],
  car: import('./catalog').CareerCar,
  o: Omit<FreeRoamOptions, 'carUid'> & { driverName: string; weathers: string[]; id: string; twoReal: { enabled: boolean; status: TwoRealInputsBase['status'] }; fixture?: boolean },
  marks: Record<string, FreeRoamMark> = st.freeRoam?.marks ?? {}
): FreeRoamPlan {
  if (st.pendingCrash) return { ok: false, blocker: { text: 'Settle the crash prompt first: appeal it or accept the DNF.', go: 'garage' } }
  const model = acModelFor(car, st.links[car.id], 'street')
  if (!model) return { ok: false, blocker: { text: `${car.name} is not installed or linked in Assetto Corsa yet.`, go: 'dealer' } }
  const maps = freeRoamMaps(entries, marks)
  const map = maps.find((m) => m.key === o.mapKey) ?? maps[0]
  if (!map) return { ok: false, blocker: { text: 'Install a Free Roam map first to run Dealership test drives.', go: 'tracks' } }
  const weather = (o.weather && o.weathers.includes(o.weather) ? o.weather : null) ?? pickWeather(o.weathers, `td-${map.key}`)
  if (!weather) return { ok: false, blocker: { text: 'No weather presets found in your AC content/weather folder.', go: 'tracks' } }
  const plan = planTwoRealFreeRoam({ enabled: o.twoReal.enabled, status: o.twoReal.status, level: o.traffic, maxAi: st.gridSize?.maxAi, timeMin: o.timeMin })
  const night = o.timeMin < 6.5 * 60 || o.timeMin >= 18 * 60
  const spec: LaunchSpec = {
    tag: { kind: 'freeroam', id: o.id, label: `Test Drive — ${car.name} on ${map.name}`, fixture: o.fixture },
    session: 'freeroam',
    car: { model, skin: null },
    track: { folder: map.folder, layout: map.layout ?? null },
    driverName: o.driverName,
    grid: [],
    aiLevel: 90,
    weather,
    timeMin: clamp(Math.round(o.timeMin ?? DEFAULT_TIME_MIN), 0, 1439),
    timeMult: o.timeMult,
    ambientC: night ? 14 : 22,
    roadC: night ? 16 : 30,
    penalties: false,
    jumpStartPenalty: 0,
    fixedSetup: false,
    stageRestrictorPct: 0,
    ...(launchFromPlan(plan) ? { twoReal: launchFromPlan(plan) } : {})
  }
  return { ok: true, spec, twoReal: plan, map, carName: car.name, model }
}
