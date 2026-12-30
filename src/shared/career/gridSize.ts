// v1.5.1 grid size from the try-out benchmark. How many cars a league puts on track is set from the PC's
// measured frame-time headroom (AI cars cost mostly CPU in AC: physics, AI and an extra draw per car, per eye
// in VR). Structure: every team runs exactly 2 cars (team leagues = teams × 2 drivers, Liam included in one
// team) EXCEPT the Clubman league (tier-1 club series: Hot Hatch, VW Club, Touring), where everyone is an
// independent (1 car per entry). Each race is then clamped to the layout's pit boxes (ui_track.json
// "pitboxes", or the AC_PIT_n count in the layout's kn5 models).
import type { CareerState } from './engine'
import type { SeriesId } from './catalog'

export const CLUBMAN_SERIES: SeriesId[] = ['hothatch', 'vwclub', 'touring', 'transit']
export const isClubmanLeague = (series: SeriesId | string, tier: number) => tier === 1 && (CLUBMAN_SERIES as string[]).includes(series)

/** Minimum grid on low-end PCs: 5 cars including Liam (4 AI) in Clubman / independent grids; team leagues round up to 6 (3 teams of 2). */
export const MIN_DRIVERS = 5, MIN_TEAM_DRIVERS = 6, MAX_DRIVERS = 30
/** The grid every career had before v1.5.1: 11 rivals + Liam = 12 cars (6 teams). Used until a grid is accepted. */
export const DEFAULT_GRID = { teams: 6, drivers: 12, clubman: 12 }
/** Apex estimate of the frame time one extra AI car costs (ms). AC's try-out runs solo, so this is not measured. */
export const PER_AI_CAR_MS = 0.22
/** VR draws every car once per eye. */
export const VR_CAR_FACTOR = 1.35
/** When the GPU wasn't the limit (average load under 75%), the CPU is: AI cars cost more of the frame. */
export const CPU_LIMITED_FACTOR = 1.5
export const GRID_HEADROOM = 0.92
/** AI cars in the low-end minimum grid the graphics recommendation reserves room for (stricter of the two: team leagues, 6 cars = 5 AI). */
export const MIN_GRID_AI = MIN_TEAM_DRIVERS - 1
export const MIN_GRID_TEXT = 'low-end minimum: 5 cars including you in Clubman, 6 cars (3 teams of 2) in team leagues'

/** Estimated frame time of one AI car (ms): base × VR factor × CPU-limited factor. */
export function perAiCarMs(vr: boolean, gpuAvg: number | null | undefined): number {
  return +(PER_AI_CAR_MS * (vr ? VR_CAR_FACTOR : 1) * (gpuAvg != null && gpuAvg < 75 ? CPU_LIMITED_FACTOR : 1)).toFixed(3)
}
/** Frame time the graphics recommendation holds back for the minimum grid (5 AI cars). */
export function minGridReserveMs(vr: boolean, gpuAvg: number | null | undefined): number {
  return +(perAiCarMs(vr, gpuAvg) * MIN_GRID_AI).toFixed(3)
}

export interface GridSetting { teams: number; drivers: number; clubman: number; source: 'benchmark' | 'manual'; at: string; benchId?: string; maxAi?: number }
export interface GridRecommendation { maxAi: number | null; teams: number; drivers: number; clubman: number; headroomMs: number | null; perCarMs: number | null; reasons: string[] }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
/** Even driver count for team leagues (2 per team), within bounds. */
export const teamDrivers = (n: number) => clamp(Math.floor(n / 2) * 2, MIN_TEAM_DRIVERS, MAX_DRIVERS)

/**
 * Recommended max AI cars from the benchmark. Headroom = 92% of the refresh budget − the 95th-percentile
 * frame time (after the recommended graphics preset when there is one, else as measured). Each AI car is
 * assumed to cost PER_AI_CAR_MS (× VR_CAR_FACTOR in VR, × CPU_LIMITED_FACTOR when GPU load stayed < 75%).
 * No frame times or no refresh rate → no recommendation (nothing is guessed).
 */
export function recommendGridSize(b: { frames: { p95Ms: number } | null; gpu: { avg: number } | null; cpu?: { avg: number; max: number } | null; budgetMs: number | null; refreshHz: number | null; vr: boolean; predictedMs?: number | null; graphicsLabel?: string | null }): GridRecommendation {
  const none = (why: string): GridRecommendation => ({ maxAi: null, ...DEFAULT_GRID, headroomMs: null, perCarMs: null, reasons: [why, `The grid stays at ${DEFAULT_GRID.drivers} cars until a benchmark can be read (you can still set it by hand).`] })
  if (!b.frames) return none('Frame times couldn’t be read during the try-out, so there is no grid recommendation: Apex won’t guess.')
  if (!b.budgetMs) return none('The refresh rate isn’t known, so there is no frame-time budget to fit AI cars into.')
  const reasons: string[] = []
  const base = b.predictedMs ?? b.frames.p95Ms
  const target = b.budgetMs * GRID_HEADROOM
  const headroom = +(target - base).toFixed(2)
  const cpuLimited = !!b.gpu && b.gpu.avg < 75
  const perCar = +(PER_AI_CAR_MS * (b.vr ? VR_CAR_FACTOR : 1) * (cpuLimited ? CPU_LIMITED_FACTOR : 1)).toFixed(3)
  const raw = Math.floor(Math.max(0, headroom) / perCar)
  const maxAi = clamp(raw, MIN_DRIVERS - 1, MAX_DRIVERS - 1)
  reasons.push(`Headroom: ${target.toFixed(2)} ms target (92% of ${b.budgetMs.toFixed(2)} ms at ${b.refreshHz} Hz) − ${base.toFixed(2)} ms p95${b.predictedMs != null ? ` with the recommended graphics${b.graphicsLabel ? ` (${b.graphicsLabel})` : ''}` : ' as measured'} = ${headroom.toFixed(2)} ms.`)
  reasons.push(`Each AI car is estimated at ${perCar} ms (${PER_AI_CAR_MS} ms base${b.vr ? `, × ${VR_CAR_FACTOR} in VR (drawn per eye)` : ''}${cpuLimited ? `, × ${CPU_LIMITED_FACTOR} because GPU load stayed under 75% so the CPU is the limit` : ''}). The try-out runs solo, so this per-car cost is an Apex estimate, not measured.`)
  reasons.push(raw < MIN_TEAM_DRIVERS - 1 ? `That leaves room for ${raw} AI cars; Apex keeps the ${MIN_GRID_TEXT} (expect reprojection with a full grid).` : raw > MAX_DRIVERS - 1 ? `That leaves room for ${raw} AI cars; capped at ${MAX_DRIVERS - 1} (${MAX_DRIVERS} cars).` : `That leaves room for ${maxAi} AI cars (${maxAi + 1} cars with you).`)
  if (b.cpu && b.cpu.max >= 90) reasons.push(`CPU peaked at ${Math.round(b.cpu.max)}% during the try-out: a bigger grid may stutter even with frame-time headroom.`)
  const drivers = teamDrivers(maxAi + 1)
  reasons.push(`Minimum on low-end PCs: 5 cars including you in Clubman, 6 cars (3 teams of 2) in team leagues; the graphics recommendation holds back room for 5 AI cars. Team leagues: 2 drivers per team, so ${drivers / 2} teams · ${drivers} drivers. Clubman (Hot Hatch, VW Club, Touring at Clubman tier): ${maxAi + 1} independents. Each race is also limited to the track’s pit boxes.`)
  return { maxAi, teams: drivers / 2, drivers, clubman: maxAi + 1, headroomMs: headroom, perCarMs: perCar, reasons }
}

/** Validates and stores the accepted grid (teams × 2 drivers; Clubman independents). */
export function setGridSize(st: CareerState, g: { teams: number; clubman: number; source: 'benchmark' | 'manual'; benchId?: string; maxAi?: number }, at = new Date().toISOString()): CareerState {
  const drivers = teamDrivers(Math.round(g.teams) * 2)
  const clubman = clamp(Math.round(g.clubman), MIN_DRIVERS, MAX_DRIVERS)
  const gridSize: GridSetting = { teams: drivers / 2, drivers, clubman, source: g.source, at, ...(g.benchId ? { benchId: g.benchId } : {}), ...(g.maxAi != null ? { maxAi: g.maxAi } : {}) }
  return { ...st, gridSize }
}

/** The grid a league uses: drivers including Liam, and whether it's a team league. */
export function gridFor(st: Pick<CareerState, 'gridSize'>, series: SeriesId | string, tier: number): { drivers: number; teams: number | null; independents: boolean } {
  const g = st.gridSize ?? DEFAULT_GRID
  if (isClubmanLeague(series, tier)) return { drivers: g.clubman, teams: null, independents: true }
  return { drivers: g.drivers, teams: g.drivers / 2, independents: false }
}

/** Cars allowed on track at a layout: at most one per pit box; team leagues drop whole teams (stay even). */
export function fitToPitboxes(drivers: number, pitboxes: number | undefined, teams: boolean): number {
  if (!pitboxes || pitboxes < 1) return drivers
  const n = Math.min(drivers, pitboxes)
  return teams ? Math.max(2, Math.floor(n / 2) * 2) : Math.max(1, n)
}

/** Fictional team names for team leagues. */
export const TEAM_NAMES = ['Redline Racing', 'Northgate Motorsport', 'Blackwater Engineering', 'Apex Junior Team', 'Kestrel Racing', 'Silverstone Lane Motorsport', 'Vortex Competition', 'Harbour Works Racing', 'Granite Peak Motorsport', 'Crossfire Racing', 'Orbital Racing Team', 'Ironbridge Motorsport', 'Saltire Racing', 'Halcyon GP', 'Thornfield Racing']
export interface Team { id: string; name: string; colour: string }
