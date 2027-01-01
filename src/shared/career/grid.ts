// v1.4.2 class-matched AI grids for AC launches. The field is filled only with installed cars of the
// same career series/class as the car Liam drives: the series' career cars (stock Kunos folders and
// their upgrade-stage variants), recommended-list cars that are linked to an installed folder, and a
// loose match on the scanner's car class for classes where that is unambiguous (karts, GT3, GT4,
// formula). Skins are varied. If too few same-class cars are installed, the available ones are
// duplicated in different skins and a hint asks for more — other classes are never mixed in.
import type { CarClass, CarEntry } from '../cars'
import { carEligibleFor, isMakerClub } from './makerClubs'
import type { AcCarSpecs } from '../cars/acData'
import { balanceField, selectGridModels, trimTo, BALANCE_DEFAULTS, BALANCE_CAPS, type Applied, type BalanceOptions, type FieldBalance, type Selection } from './balance'
import { INDEX_FORMULA, rateAll, type CarRating } from './perf'
import { SERIES, type CarGrade, type CareerCar, type SeriesId } from './catalog'
import { isFourByFour } from './fourByFour'
import type { CarLink } from './mapping'
import { gridAiLevel, racecraftAggression, BAND_LABEL, type RivalBand, type RivalProfile } from './rivals'
import { safeAiAggression } from './aiBraking'
import { aiPhilosophyFor, aiPiInBand, type BuildPhilosophy } from './upgradeSystem'
import { assignStyleCars, carBiasOf, fieldReliefPct, rivalAggressionRaw, styleOf, type CarBias } from './fieldSetup'
import type { DrivingStyle } from './driverPersona'
import { STYLE_AGGRESSION, STYLE_PACE } from './driverPersona'
import type { TrackType } from './catalog'
import { resolveFormulaTeamCars } from './formulaTeamCars'

/** An installed AC car. The optional fields feed the performance index (src/shared/career/perf.ts). */
export interface InstalledAcCar { id: string; skins: string[]; cls?: CarClass; name?: string; year?: number; tags?: string[]; bhp?: number; weightKg?: number; drivetrain?: 'FWD' | 'RWD' | 'AWD'; specs?: AcCarSpecs }

/** Scanner classes that unambiguously belong to a series (used for loose matching of installed content). */
export const LOOSE_CLASS: Partial<Record<SeriesId, CarClass[]>> = { kart: ['kart'], gt3: ['gt3'], gt4: ['gt4'], lmp3: ['lmp3'], lmp2: ['lmp2'], supercar: ['road-sport', 'gt4', 'gt3'], hypercar: ['hypercar', 'lmp2'], formula: ['formula', 'formula-junior'], f3: ['formula-junior', 'formula'], f2: ['formula'], f1: ['formula'], endurance: ['hypercar'], touring: ['touring', 'tcr'] }

/**
 * Every installed AC car folder that belongs to `series`. `grade` is the player's car grade: an S-class hot hatch is gridded
 * only against other S-class cars, and every other car never meets S-class cars (a 360 bhp A45 is not a fair fight for a 205 GTI).
 */
export function classPool(series: SeriesId, careerCars: CareerCar[], links: Record<string, CarLink>, installed: InstalledAcCar[], grade?: CarGrade): string[] {
  const have = new Set(installed.map((c) => c.id.toLowerCase()))
  const ids = new Set<string>()
  for (const c of careerCars) {
    if (!carEligibleFor(series, c)) continue
    if ((c.grade ?? null) !== (grade ?? null)) continue
    for (const m of c.sims) if (m.sim === 'ac') for (const id of [...m.ids, ...Object.values(m.variants ?? {})]) if (id && have.has(id.toLowerCase())) ids.add(id.toLowerCase())
    // A needs-install car joins the grid only when the loading scan has found its folder.
    if (c.acFolderGuess && have.has(c.acFolderGuess.toLowerCase())) ids.add(c.acFolderGuess.toLowerCase())
    const l = links[c.id]
    if (l?.sim === 'ac' && have.has(l.carId.toLowerCase())) ids.add(l.carId.toLowerCase())
  }
  const loose = isMakerClub(series) ? [] : LOOSE_CLASS[series] ?? []
  // v1.5.46: scanned LMP2 / LMP3 cars never join an Endurance grid, even when linked to an Endurance catalogue car
  const enduranceBlocked = new Set<string>()
  if (series === 'endurance') {
    for (const c of installed) if (c.cls === 'lmp2' || c.cls === 'lmp3') enduranceBlocked.add(c.id.toLowerCase())
  }
  for (const c of installed) if (c.cls && loose.includes(c.cls) && !enduranceBlocked.has(c.id.toLowerCase())) ids.add(c.id.toLowerCase())
  if (series === 'f1') {
    for (const r of resolveFormulaTeamCars(installed, 'f1')) if (r.model) ids.add(r.model.toLowerCase())
  }
  for (const id of enduranceBlocked) ids.delete(id)
  return [...ids].sort()
}

/** Installed AC cars from the scanner library (folder id, class, skins provided by the main process). */
export const installedFromLibrary = (cars: CarEntry[], skins: Record<string, string[]>): InstalledAcCar[] =>
  cars.filter((c) => c.sim === 'ac').map((c) => ({ id: c.id.toLowerCase(), cls: c.class, skins: skins[c.id.toLowerCase()] ?? [], name: c.name, year: c.year, tags: c.tags, bhp: c.bhp, weightKg: c.weightKg, drivetrain: c.drivetrain, specs: c.specs }))

export interface GridEntry {
  model: string; skin: string | null; driverName: string; aiLevel: number; aiAggression: number; rivalId: string; band: RivalBand; duplicate: boolean
  /** v1.5.2 fair grids: team (team leagues, both team-mates share a car), the car's performance index and the AC BALLAST (kg) / RESTRICTOR (%) written to race.ini */
  teamId?: string; index?: number | null;
  /** v1.5.4: the rival's own aggression before the AI-braking ceiling (aiBraking.ts); aiAggression is what race.ini gets */
  aiAggressionRaw?: number; indexAfter?: number | null; indexQuality?: 'measured' | 'estimate' | 'unrated'; ballastKg?: number; restrictorPct?: number
  /** v1.5.42: the driver's style and the kind of car it was matched to (European / International grids) */
  style?: DrivingStyle; carBias?: CarBias
  /** v1.5.42 upgrade parity: RESTRICTOR % taken off this car's stage restrictor because the player fitted power parts (car only, never AI_LEVEL) */
  fieldReliefPct?: number
  /** v1.5.42: the player's current rival, running a boosted AI_AGGRESSION */
  rival?: boolean
  /** v1.5.43: the AI car's build philosophy (complementary to the player's) and its PI inside the player's band. Car only: AI_LEVEL is never changed. */
  philosophy?: BuildPhilosophy; pi?: number
  /** v1.5.43: part of fieldReliefPct that comes from the field's mid-season R&D packages */
  rdReliefPct?: number
}
export interface GridBalance {
  /** 'one-make' = identical cars, ballast 0, restrictor 0 for everybody */
  mode: FieldBalance['mode'] | 'one-make'
  options: BalanceOptions
  toleranceUsed: number
  widened: boolean
  fallback: boolean
  reference: Selection['reference']
  target: number | null
  /** the player's car: rating and what (if anything) was applied */
  player: { model: string; rating?: CarRating; applied: Applied; stageNote?: string }
  spreadBeforePct: number | null
  spreadAfterPct: number | null
  /** AI cars the band left out, with the reason */
  excluded: Selection['excluded']
  notes: string[]
  formula: string
  caps: { ballastKg: number; ballastFrac: number; restrictorPct: number }
}
export interface GridPlan { entries: GridEntry[]; distinctModels: number; duplicated: boolean; hint?: string; poolSize: number; balance?: GridBalance }

export interface BuildGridOptions {
  series: SeriesId; playerModel: string; playerSkin?: string | null; pool: string[]; installed: InstalledAcCar[]; rivals: RivalProfile[]; size: number; suggested: number; eventId: string; aggressionOffset?: number
  /** Settings → Career balancing options (defaults: on, ±4%, ballast + restrictor, player untouched) */
  balance?: BalanceOptions
  /** team leagues: the season rival's teamId for each entry of `rivals` (same order); team-mates get the same car */
  teamIds?: (string | undefined)[]
  /** the player's team (his team-mate drives his car) */
  playerTeam?: string
  /** lead = Liam is ahead of the team-mate, so the team-mate races less aggressively around him. chase = the team-mate races harder. */
  teammateStance?: 'lead' | 'chase'
  /** identical cars for everybody (one-make cups): ballast 0, restrictor 0 */
  oneMake?: boolean
  /** shown on the briefing, e.g. "Stage 1 has no separate AC car, rated as the base car" */
  stageNote?: string
  /** v1.5.4 AI braking: the round's track type (street / rally / hillclimb roads get a lower aggression ceiling) */
  trackType?: TrackType | null
  /** v1.5.5 same spec as the player: maps an AI car folder to its folder for the player's upgrade stage (a Kunos stage variant), when installed */
  stageModel?: (model: string) => string
  /** Real-world series: preferred installed AC folder per driver name (keeps team-mates in the same car). */
  driverCars?: Record<string, string>
  /** v1.5.42: match each driver's car to their driving style (European / International seasons) */
  styleCars?: boolean
  /** v1.5.42: the player's current rival (by name): AI_AGGRESSION boosted above the rest of the field while he is the rival */
  rivalName?: string | null
  /** v1.5.42 upgrade parity: the player's engine-bay RESTRICTOR relief; the field gets close to it per style (fieldSetup.ts). Never changes AI_LEVEL. */
  playerReliefPct?: number
  /** v1.5.43 mid-season R&D: extra RESTRICTOR % off every AI car (car only, never AI_LEVEL) */
  rdReliefPct?: number
  /** v1.5.43: the player's build philosophy and PI / class cap: AI cars get complementary philosophies inside the player's PI band */
  playerPhilosophy?: BuildPhilosophy
  playerPi?: number
  piCap?: number
}

/**
 * Build the AI field. `rivals` are the season's persistent rivals in grid order; `size` = AI cars wanted
 * (bounded by the track's pit boxes by the caller). v1.5.2: cars come from a tight performance-index band around
 * the player's car (or the class median) and are evened out with ballast/restrictor where they still differ.
 */
export function buildGrid(o: BuildGridOptions): GridPlan {
  const label = SERIES.find((s) => s.id === o.series)?.short ?? o.series
  const opt = o.balance ?? BALANCE_DEFAULTS
  const ratings = rateAll(o.installed)
  const playerId = o.playerModel.toLowerCase()
  const sel = o.oneMake ? null : selectGridModels({ pool: o.pool, playerModel: o.playerModel, ratings, options: opt })
  let pool = o.oneMake ? [playerId] : o.pool.length || sel?.models.length ? (sel?.models.length ? sel.models : o.pool) : [playerId]
  let forceOneMake = !!o.oneMake
  if (isFourByFour(o.series) && !forceOneMake) {
    const rated = [...new Set([playerId, ...o.pool.map((m) => m.toLowerCase())])].filter((id) => ratings.get(id)?.quality === 'measured' && ratings.get(id)?.index != null)
    const slow = rated.length ? Math.min(...rated.map((id) => ratings.get(id)!.index!)) : null
    const kept = slow == null ? rated : rated.filter((id) => {
      const after = trimTo(ratings.get(id), slow, opt).indexAfter
      return after != null && after <= slow * 1.015 + 0.05
    })
    if (kept.length >= 3) pool = kept
    else { forceOneMake = true; pool = [playerId] }
  }
  const skinsOf = (m: string) => (o.installed.find((c) => c.id === m)?.skins ?? []).filter((s) => s.toLowerCase() !== 'apex_player')
  const used = new Map<string, Set<string>>()
  if (o.playerSkin) used.set(playerId, new Set([o.playerSkin]))
  const n = Math.min(o.size, o.rivals.length)
  // team leagues: both team-mates share a car; Liam's team-mate drives Liam's car
  const teamModel = new Map<string, string>()
  if (o.playerTeam) teamModel.set(o.playerTeam, playerId)
  let nextTeam = 0
  // v1.5.42: European / International: each independent driver gets the pool car that suits their style (cars spread before any repeats)
  const biasOf = (i: number) => carBiasOf(o.rivals[i])
  const styled = o.styleCars && !forceOneMake && !o.teamIds?.some(Boolean)
    ? assignStyleCars(Array.from({ length: n }, (_, i) => biasOf(i)), pool.map((m) => { const c = o.installed.find((x) => x.id.toLowerCase() === m); return { model: m, bhp: c?.bhp ?? c?.specs?.ui?.bhp, weightKg: c?.weightKg ?? c?.specs?.ui?.weightKg } }))
    : null
  const modelFor = (i: number): string => {
    if (o.oneMake || forceOneMake) return playerId
    const realCar = o.driverCars?.[o.rivals[i].name]?.toLowerCase()
    const realOk = !!realCar && pool.includes(realCar)
    const t = o.teamIds?.[i]
    if (t) {
      if (!teamModel.has(t)) teamModel.set(t, realOk ? realCar : pool[nextTeam++ % pool.length])
      return teamModel.get(t)!
    }
    if (realOk) return realCar
    return styled ? styled[i] : pool[i % pool.length]
  }
  const installedIds = new Set(o.installed.map((c) => c.id.toLowerCase()))
  const atStage = (m: string) => { const v = o.stageModel?.(m)?.toLowerCase(); return v && installedIds.has(v) ? v : m }
  const entries: GridEntry[] = []
  for (let i = 0; i < n; i++) {
    const p = o.rivals[i]
    const model = forceOneMake ? modelFor(i) : atStage(modelFor(i))
    const taken = used.get(model) ?? new Set<string>()
    const skins = skinsOf(model)
    const free = skins.filter((s) => !taken.has(s))
    const skin = free.length ? free[(i * 7) % free.length] : skins.length ? skins[i % skins.length] : null
    if (skin) taken.add(skin)
    used.set(model, taken)
    const style = styleOf(p)
    const rawAgg = Math.round(Math.max(0, Math.min(100, p.aggression + (STYLE_AGGRESSION[style] ?? 0) + racecraftAggression(p) + (o.aggressionOffset ?? 0))))
    // v1.5.4: AI_AGGRESSION ceiling per car and track type, so the AI brakes progressively (no nose-dive lifting the rear wheels)
    const aiAggression = safeAiAggression(rawAgg, { trackType: o.trackType, series: o.series, car: o.installed.find((c) => c.id === model) ?? null, model })
    const bias = biasOf(i)
    // v1.5.43: + the field's mid-season R&D packages (car only; AI_LEVEL below is untouched)
    const rd = forceOneMake ? 0 : Math.max(0, Math.round(o.rdReliefPct ?? 0))
    const relief = fieldReliefPct(o.playerReliefPct ?? 0, bias) + rd
    const philosophy = o.playerPhilosophy ? aiPhilosophyFor(i, bias, o.playerPhilosophy, !!styled) : undefined
    const aiPi = o.playerPi != null && o.piCap != null && !forceOneMake ? aiPiInBand(o.playerPi, o.piCap, `${o.eventId}|${p.name}`) : undefined
    const aiLevel = gridAiLevel(p, o.suggested, o.eventId, STYLE_PACE[style] ?? 0)
    entries.push({ model, skin, driverName: p.name, aiLevel, aiAggression, aiAggressionRaw: rawAgg, style, carBias: bias, ...(relief ? { fieldReliefPct: relief } : {}), ...(rd ? { rdReliefPct: rd } : {}), ...(philosophy ? { philosophy } : {}), ...(aiPi != null ? { pi: aiPi } : {}), rivalId: p.id, band: p.band, duplicate: !forceOneMake && entries.some((e) => e.model === model && (!o.teamIds?.[i] || e.teamId !== o.teamIds[i])), ...(o.teamIds?.[i] ? { teamId: o.teamIds[i] } : {}) })
  }
  // v1.5.42: the player's current rival races harder than everyone else on the grid while he is the rival (same AI_LEVEL)
  const ri = o.rivalName ? entries.findIndex((e) => e.driverName === o.rivalName) : -1
  if (ri >= 0) {
    const e = entries[ri]
    const othersMax = Math.max(0, ...entries.filter((_, j) => j !== ri).map((x) => x.aiAggressionRaw ?? 0))
    const raw = rivalAggressionRaw(e.aiAggressionRaw ?? 0, othersMax)
    const ctx = { trackType: o.trackType, series: o.series, car: o.installed.find((c) => c.id === e.model) ?? null, model: e.model }
    const othersMaxSafe = Math.max(0, ...entries.filter((_, j) => j !== ri).map((x) => x.aiAggression))
    e.aiAggressionRaw = raw
    e.aiAggression = Math.max(safeAiAggression(raw, ctx), Math.min(safeAiAggression(100, ctx), othersMaxSafe + 1))
    e.rival = true
  }
  if (o.teammateStance && o.playerTeam) {
    for (const e of entries) {
      if (e.teamId !== o.playerTeam) continue
      const raw = Math.max(0, Math.min(100, (e.aiAggressionRaw ?? e.aiAggression) + (o.teammateStance === 'lead' ? -12 : 10)))
      const ctx = { trackType: o.trackType, series: o.series, car: o.installed.find((c) => c.id === e.model) ?? null, model: e.model }
      e.aiAggressionRaw = raw
      e.aiAggression = safeAiAggression(raw, ctx)
    }
  }
  if (false) {
    const e = entries[ri]
  }
  // evening out: ballast/restrictor on cars above the target; the player is the reference unless equalise-all is on
  const playerR = ratings.get(playerId)
  const fb = forceOneMake ? null : balanceField({ player: playerR, ai: entries.map((e) => ratings.get(e.model)), options: opt })
  entries.forEach((e, i) => {
    const r = ratings.get(e.model)
    const a = fb?.ai[i]
    e.index = r?.index ?? null
    e.indexQuality = r?.quality ?? 'unrated'
    e.indexAfter = a?.indexAfter ?? r?.index ?? null
    e.ballastKg = a?.ballastKg ?? 0
    e.restrictorPct = a?.restrictorPct ?? 0
  })
  const distinct = new Set(entries.map((e) => e.model)).size
  const duplicated = entries.some((e) => e.duplicate)
  const narrowed = !!sel && sel.models.length < new Set(o.pool.map((m) => m.toLowerCase())).size
  const hint = forceOneMake ? undefined : !o.pool.length
    ? `No other installed ${label} cars found — the grid uses your own car in different skins. Install more ${label} cars from the mod list.`
    : pool.length < Math.min(n, 4) || duplicated ? `Only ${pool.length} installed ${label} car${pool.length > 1 ? 's' : ''}${narrowed ? ' match your car’s performance' : ''} — some are duplicated in different skins. Install more ${label} cars from the mod list.` : undefined
  const mode: GridBalance['mode'] = forceOneMake ? 'one-make' : fb!.mode
  const playerApplied: Applied = fb?.player ?? { ballastKg: 0, restrictorPct: 0, index: playerR?.index ?? null, indexAfter: playerR?.index ?? null, quality: playerR?.quality ?? 'none' }
  const notes = [...(sel?.notes ?? []), ...(fb?.notes ?? []), ...(forceOneMake ? ['One-make grid: identical cars for everybody, ballast 0 and restrictor 0 on every car, yours included.'] : []), ...(o.stageNote ? [o.stageNote] : [])]
  const balance: GridBalance = {
    mode, options: opt, toleranceUsed: sel?.toleranceUsed ?? opt.tolerancePct, widened: sel?.widened ?? false, fallback: sel?.fallback ?? false, reference: sel?.reference ?? null,
    target: fb?.target ?? null, player: { model: playerId, rating: playerR, applied: playerApplied, stageNote: o.stageNote }, spreadBeforePct: fb?.spreadBeforePct ?? 0, spreadAfterPct: fb?.spreadAfterPct ?? 0,
    excluded: sel?.excluded ?? [], notes, formula: INDEX_FORMULA, caps: { ballastKg: BALANCE_CAPS.ballastKg, ballastFrac: BALANCE_CAPS.ballastFrac, restrictorPct: BALANCE_CAPS.restrictorPct }
  }
  return { entries, distinctModels: distinct, duplicated, hint, poolSize: o.pool.length, balance }
}

/**
 * One-make cups (the Clubman Cup and any other series where everybody races the same car): identical car for every
 * entry, BALLAST 0 and RESTRICTOR 0 on all of them, the player's included. Use with `oneMakeLaunch` on the LaunchSpec.
 */
export function buildOneMakeGrid(o: Omit<BuildGridOptions, 'pool' | 'oneMake' | 'balance' | 'teamIds' | 'playerTeam'>): GridPlan {
  return buildGrid({ ...o, pool: [o.playerModel.toLowerCase()], oneMake: true })
}

export const bandLabel = (b: RivalBand) => BAND_LABEL[b]
