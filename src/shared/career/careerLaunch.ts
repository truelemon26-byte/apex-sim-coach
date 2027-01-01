// v1.4.2 career → Assetto Corsa launch specs (pure; the renderer gathers installed content and calls
// the main-process launcher). Career mode is AC-only.
import { fitToPitboxes } from './gridSize'
import type { CareerLap, CareerState, Round, Season, SessionKind } from './engine'
import { EVENT_TIERS, type SeriesId, type Stage } from './catalog'
import { freeRoamOnlyReason } from './branches'
import { carEligibleFor, isEnduranceTopCar } from './makerClubs'
import type { CarLink } from './mapping'
import type { SimMapping } from './catalog'
import { idForStage } from './mapping'
import type { PoolTrack } from './tracks'
import { balanceForSeries, type BalanceOptions } from './balance'
import { juniorRoundModel, oneMakeSeries } from './juniorSpec'
import { isFourByFour } from './fourByFour'
import { FOUR_BY_FOUR_CAPS } from './balance'
import { buildGrid, type GridEntry, type GridPlan, type InstalledAcCar } from './grid'
import { activeRivalName, isAwayRegion } from './fieldSetup'
import { aiLevelFor, careerAggressionOffset, careerAiLevel, rosterFor, type RivalChallenge, profileByName } from './rivals'
import { stageNoteFor } from './stageNote'
import { careerLapsFrom, rankByBest, type AcSessionKind, type LaunchSpec, type ParsedResult } from './acLaunch'
import { DEFAULT_PRACTICE_MIN, DEFAULT_QUALIFYING_MIN, sessionMinutes } from './sessionClock'
import { launchFromPlan, planTwoReal, type TwoRealPlan, type TwoRealStatus } from './twoReal'
import { safeAiAggression } from './aiBraking'
import { damageOf, damageRestrictor, emptyZones } from './damage'
import { allCareerCars } from './mapping'
import { stageRestrictorFor } from './stageSpec'
import { partsReliefPct } from './engineParts'
import { engineBallastKg, engineRestrictor } from './engineTypes'
import { upgradeLaunchFor, type BuildPhilosophy } from './upgradeSystem'
import { EVENT_SESSION_NAME, eventFormatFor, raceLapsForRound, raceSessionLabel, stageLabel } from './eventFormat'
import { calendarDate, roundConditions } from './calendar'
import { challengeTimeOfDay, conditionsFor } from './conditions'
import { isRallySeries } from './fourByFour'
import { realDriverCarMap } from './realGrids'
import { resolveFormulaTeamCars } from './formulaTeamCars'
import { formulaTeamsFor } from './formulaTeams'

export const DEFAULT_TIME_MIN = 14 * 60
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }

/** AC folder for a career car: a scanner/manual AC link wins, else the stock AC mapping for the stage. */
export function acModelFor(car: { sims: SimMapping[] }, link: CarLink | undefined, stage: Stage = 'street'): string | null {
  if (link?.sim === 'ac') return link.carId
  const m = car.sims.find((s) => s.sim === 'ac' && s.ids.length)
  return m ? idForStage(m, stage) : null
}

/** Pick an installed weather preset. 3_clear only if it's installed; otherwise a deterministic installed one. */
export function pickWeather(weathers: string[], seed: string, varied = false): string | null {
  if (!weathers.length) return null
  if (!varied && weathers.includes('3_clear')) return '3_clear'
  const clearish = weathers.filter((w) => /clear|few_clouds|mid_clear/i.test(w))
  const pool = clearish.length ? clearish : weathers
  return pool[hash(seed) % pool.length]
}

const teamOrder = (season: Season, id?: string) => (id === season.playerTeam ? -1 : id ? Number(id.replace(/\D/g, '')) || 0 : 999)

export interface LaunchContext {
  driverName: string
  installed: InstalledAcCar[]
  weathers: string[]
  /** installed same-class car models (grid.ts classPool) */
  pool: string[]
  fixture?: boolean
  /** Settings → Career grid-balance options (balanceOptionsFrom) */
  balance?: BalanceOptions
  /** Settings → Career: practice length in minutes (default 25). Races ignore this. */
  practiceMin?: number
  /** Settings → Career: qualifying length in minutes (default 25). Races ignore this. */
  qualifyingMin?: number
}

export function weekendSessionKind(kind: SessionKind): AcSessionKind { return kind === 'stage' ? 'stage' : kind }

/** v1.5.5: is `model` a real Kunos stage folder for this stage (its own tuned power)? */
export function isStageVariant(careerCars: { sims: SimMapping[] }[], model: string, stage: Stage): boolean {
  if (stage === 'street') return false
  const m = model.toLowerCase()
  return careerCars.some((c) => c.sims.some((s) => s.sim === 'ac' && Object.entries(s.variants ?? {}).some(([k, v]) => v && v.toLowerCase() === m && k !== 'street')))
}
/** v1.5.5: AI car folder → the same family's folder for this stage (a Kunos stage variant), else unchanged. */
export function stageModelMapper(careerCars: { sims: SimMapping[] }[], stage: Stage): (model: string) => string {
  const map = new Map<string, string>()
  for (const c of careerCars) for (const s of c.sims) {
    if (s.sim !== 'ac' || !s.variants || !Object.keys(s.variants).length) continue
    const target = idForStage(s, stage)
    for (const id of [...s.ids, ...Object.values(s.variants)]) if (id) map.set(id.toLowerCase(), target)
  }
  return (model) => map.get(model.toLowerCase()) ?? model
}
/**
 * v1.5.5 upgrade stage spec for a launch: the RESTRICTOR every car runs (stageSpec.ts) and, when the player drives a real stage
 * folder, the mapper that puts the AI in the same family's stage folder. AI strength is not part of it.
 */
export function stageSpecFor(st: Pick<CareerState, 'modList'>, stage: Stage, model: string, o: { oneMake?: boolean } = {}): { stage: Stage; variantUsed: boolean; stageRestrictorPct: number; stageModel?: (model: string) => string } {
  const cars = allCareerCars(st.modList)
  const variantUsed = isStageVariant(cars, model, stage)
  return { stage, variantUsed, stageRestrictorPct: stageRestrictorFor(stage, { variantUsed, oneMake: o.oneMake }), ...(variantUsed ? { stageModel: stageModelMapper(cars, stage) } : {}) }
}

/** v1.5.2: what 2REAL traffic would do for this session (shown on the briefing and written into the launch). Pure. */
export function twoRealPlanFor(st: CareerState, season: Season, round: Round, kind: SessionKind, o: { enabled: boolean; status: TwoRealStatus; stage?: Stage }): TwoRealPlan {
  const stage = o.stage ?? round.stage ?? 'street'
  const eventId = `${season.id}-${round.id}`
  const cars = fitToPitboxes(season.rivals.length + 1, round.track.pitboxes, !!season.teams)
  return planTwoReal({
    enabled: o.enabled, status: o.status, kind, trackType: round.track.type, tier: season.tier, aiLevel: careerAiLevel(st, season.tier, stage, season.region, season.series),
    aiCars: kind === 'stage' ? 0 : Math.max(0, cars - 1), maxAi: st.gridSize?.maxAi, hardcore: !!st.hardcore, timeMin: roundConditions(season, round, kind).startMin
  })
}

/**
 * v1.5.42 field set-up for a career grid: style-matched cars in European / International seasons, the player's current
 * rival (storyline nemesis) on boosted aggression, and the field's upgrade parity from the player's power parts.
 */
export function fieldSetupFor(st: CareerState, season: Pick<Season, 'region' | 'carUid'> & Partial<Pick<Season, 'rdPackages'>>, stageRestrictorPct: number, fixture?: boolean): { styleCars: boolean; rivalName: string | null; playerReliefPct: number; rdReliefPct: number; playerPhilosophy: BuildPhilosophy; playerPi?: number; piCap?: number } {
  const own = st.cars.find((c) => c.uid === season.carUid)
  // v1.5.43: mid-season R&D relief for the field, and the player's build philosophy / PI band the AI cars are matched to (never AI_LEVEL)
  const up = upgradeLaunchFor(st, season)
  return { styleCars: isAwayRegion(season.region), rivalName: activeRivalName(st.rivalRoster), playerReliefPct: fixture ? 0 : partsReliefPct(own, stageRestrictorPct), rdReliefPct: up.rdReliefPct, playerPhilosophy: up.philosophy, ...(up.pi ? { playerPi: up.pi.pi, piCap: up.pi.cap } : {}) }
}

/** Launch spec for a weekend session or rally stage of a career round. */
export function specForRound(st: CareerState, season: Season, round: Round, kind: SessionKind, o: LaunchContext & { model: string; skin: string | null; stageIndex?: number; twoReal?: { enabled: boolean; status: TwoRealStatus } }): { spec: LaunchSpec; grid: GridPlan; twoReal?: TwoRealPlan } {
  if (round.track.sim !== 'ac' || !round.track.folder) throw new Error('Career rounds run in Assetto Corsa — this round has no AC track.')
  {
    // v1.5.47: a season in progress entered with an early-obtained higher-class car cannot launch rounds until that class is unlocked
    const ownCar = st.cars.find((c) => c.uid === season.carUid)
    const frOnly = freeRoamOnlyReason(st, ownCar ? allCareerCars(st.modList).find((c) => c.id === ownCar.carId) : undefined)
    if (frOnly) throw new Error(frOnly)
  }
  // v1.5.47: enforce Endurance top-prototype eligibility on round launch as well as season start (blocks in-progress LMP2/LMP3 seasons without removing owned cars)
  if (season.series === 'endurance') {
    const own = st.cars.find((c) => c.uid === season.carUid)
    const careerCar = own ? allCareerCars(st.modList).find((c) => c.id === own.carId) : undefined
    const installedCar = o.installed.find((c) => c.id.toLowerCase() === o.model.toLowerCase())
    const badCatalog = careerCar && !carEligibleFor('endurance', careerCar)
    const badInstalled = installedCar && !isEnduranceTopCar({ series: 'endurance', class: installedCar.cls })
    if (badCatalog || badInstalled) {
      const carName = careerCar?.name ?? installedCar?.name ?? o.model
      throw new Error(`Endurance Prototype Cup is restricted to top-tier prototypes and hypercars (LMH, LMDh, LMP1, Group C). The ${carName} cannot be launched in Endurance; start a new Endurance season in an eligible top-tier prototype. Your car remains in your garage.`)
    }
  }
  const ev = EVENT_TIERS[season.tier - 1]
  const stage = round.stage ?? 'street'
  // Class difficulty from clean pace (aiDifficulty.ts). Tier and region are not added on top.
  const suggested = careerAiLevel(st, season.tier, stage, season.region, season.series)
  const eventId = `${season.id}-${round.id}`
  // v1.5.1 grid: the season's field (sized from the try-out benchmark), clamped to the layout's pit boxes.
  // Team leagues keep whole teams (Liam's team-mate first, then teams in order); Clubman = independents.
  const ordered = season.teams ? [...season.rivals].sort((a, b) => teamOrder(season, a.teamId) - teamOrder(season, b.teamId)) : season.rivals
  const paired = ordered.map((r) => ({ p: profileByName(st, season.series, r.name), teamId: r.teamId })).filter((x): x is { p: NonNullable<typeof x.p>; teamId: string | undefined } => !!x.p)
  const rivals = paired.map((x) => x.p)
  const cars = fitToPitboxes(season.rivals.length + 1, round.track.pitboxes, !!season.teams)
  const maxAi = Math.max(0, cars - 1)
  // v1.5.3: rally cars run timed stages (solo, no AI); Clubman cars on street / rally roads run a full-length sprint vs the AI
  const format = eventFormatFor(season.series, round.track)
  const solo = kind === 'stage'
  // v1.5.5: the whole field runs the player's upgrade-stage spec (stageSpec.ts); AI strength does not move with the stage
  const ss = stageSpecFor(st, stage, o.model)
  const junior = oneMakeSeries(season.series)
  const gridModel = junior ? juniorRoundModel(season.series, Math.max(0, (round.index ?? 1) - 1), o.model, o.installed.map((c) => c.id)) : o.model
  const mate = season.playerTeam ? season.rivals.find((r) => r.teamId === season.playerTeam) : undefined
  const teammateStance = mate ? (season.points >= mate.points ? 'lead' as const : 'chase' as const) : undefined
  let f1DriverCars: Record<string, string> | undefined
  let effectivePool = junior ? [gridModel] : o.pool
  if (!solo && season.series === 'f1') {
    const resolvedF1 = resolveFormulaTeamCars(o.installed, 'f1')
    const byTeamId = new Map<string, string>()
    const byDriver = new Map<string, string>()
    const f1Teams = formulaTeamsFor('f1')
    for (const r of resolvedF1) {
      if (!r.model) continue
      const m = r.model.toLowerCase()
      byTeamId.set(r.teamId, m)
      const team = f1Teams.find((t: { id: string }) => t.id === r.teamId)
      if (team?.drivers) for (const d of team.drivers) byDriver.set(d.toLowerCase(), m)
    }
    if (byTeamId.size > 0) {
      f1DriverCars = {}
      const poolSet = new Set(effectivePool.map((x) => x.toLowerCase()))
      for (const m of byTeamId.values()) poolSet.add(m)
      effectivePool = [...poolSet]
      for (const item of paired) {
        const assigned = (item.teamId ? byTeamId.get(item.teamId) : undefined) ?? byDriver.get(item.p.name.toLowerCase())
        if (assigned) f1DriverCars[item.p.name] = assigned
      }
    }
  }
  const grid = solo ? { entries: [], distinctModels: 0, duplicated: false, poolSize: o.pool.length } : buildGrid({ series: season.series, playerModel: gridModel, playerSkin: o.skin, pool: effectivePool, installed: o.installed, rivals, size: Math.min(maxAi, rivals.length), suggested: season.series === 'f3' ? Math.max(70, suggested - 2) : suggested, eventId, aggressionOffset: careerAggressionOffset(st), trackType: round.track.type, balance: balanceForSeries(season.series, o.balance), teamIds: season.teams ? paired.map((x) => x.teamId) : undefined, playerTeam: season.playerTeam, teammateStance, oneMake: junior || undefined, driverCars: f1DriverCars, stageNote: stageNoteFor(st, season, stage, gridModel), stageModel: ss.stageModel, ...fieldSetupFor(st, season, ss.stageRestrictorPct, o.fixture) })
  // v1.5.11: the round's calendar date sets the season; Pure renders the season's weather (CSP weather type), lit for day / dusk / night.
  const cond = roundConditions(season, round, kind, o.weathers)
  const weather = cond.weather.preset ?? pickWeather(o.weathers, eventId, isRallySeries(season.series))
  if (!weather) throw new Error('No weather presets found in your AC content/weather folder.')
  // v1.5.4: unrepaired damage carried from earlier sessions costs power (drag, misalignment, cooling) until it is repaired
  const damagePenalty = o.fixture ? 0 : damageRestrictor(damageOf(st.cars.find((c) => c.uid === season.carUid)))
  // v1.5.43 upgrade system: class-cap BoP (over-cap builds only; one-make 0/0), engine wear power loss and engine map on the player's car only
  const oneMake = !solo && 'balance' in grid && grid.balance?.mode === 'one-make'
  const up = upgradeLaunchFor(st, season, { oneMake, fixture: o.fixture, trackType: round.track.type })
  const bop = up.pi?.bop ?? { overPi: 0, ballastKg: 0, restrictorPct: 0 }
  const wearPenalty = o.fixture || oneMake ? 0 : up.health?.wearRestrictorPct ?? 0
  const mapAdd = Math.max(0, up.mapRestrictorPct), mapRelief = Math.max(0, -up.mapRestrictorPct)
  const ownCar = st.cars.find((c) => c.uid === season.carUid)
  const skipEng = { fixture: o.fixture, oneMake }
  const eng = engineRestrictor(ownCar, ss.stageRestrictorPct, skipEng)
  const engBallast = engineBallastKg(ownCar, skipEng)
  // v1.4.4 Hardcore: a restarted qualifying forfeits the time → start from the back
  const startingPosition = kind === 'race' ? (round.qualiForfeit ? grid.entries.length + 1 : round.qualifying?.position ?? grid.entries.length + 1) : undefined
  const tag = { kind: (solo ? 'stage' : 'weekend') as 'stage' | 'weekend', id: `${round.id}:${kind}${solo ? `:${o.stageIndex ?? 0}` : ''}`, label: `${round.track.name} — ${solo ? stageLabel(o.stageIndex ?? 0) : kind === 'race' ? raceSessionLabel(format) : kind}`, fixture: o.fixture }
  const spec: LaunchSpec = {
    tag, careerSeries: season.series, session: weekendSessionKind(kind), car: { model: gridModel, skin: o.skin }, track: { folder: round.track.folder, layout: round.track.layout ?? null }, driverName: o.driverName,
    grid: grid.entries, aiLevel: suggested, laps: kind === 'race' ? raceLapsForRound(season, round, ev.raceLaps) : undefined,
    sessionName: solo ? EVENT_SESSION_NAME.stage : kind === 'race' ? EVENT_SESSION_NAME[format] : undefined,
    durationMin: kind === 'practice' ? sessionMinutes(o.practiceMin, DEFAULT_PRACTICE_MIN) : kind === 'qualifying' ? sessionMinutes(o.qualifyingMin, DEFAULT_QUALIFYING_MIN) : solo ? 10 : undefined,
    weather, timeMin: cond.startMin, ...(cond.timeMult !== 1 ? { timeMult: cond.timeMult } : {}), ambientC: cond.ambientC, roadC: cond.roadC, conditions: cond,
    penalties: false, jumpStartPenalty: 1, fixedSetup: false, startingPosition, trackType: round.track.type,
    player: { ballastKg: (grid.balance?.player.applied.ballastKg ?? 0) + bop.ballastKg + engBallast, restrictorPct: Math.min(isFourByFour(season.series) ? FOUR_BY_FOUR_CAPS.restrictorPct : 12, (grid.balance?.player.applied.restrictorPct ?? 0) + damagePenalty + wearPenalty + bop.restrictorPct + mapAdd + eng.add) },
    ...(isFourByFour(season.series) ? { balanceCaps: { ballastKg: FOUR_BY_FOUR_CAPS.ballastKg, restrictorPct: FOUR_BY_FOUR_CAPS.restrictorPct } } : {}),
    ...(junior ? { oneMake: true } : {}),
    ...(damagePenalty ? { damagePenaltyPct: damagePenalty } : {}),
    ...(up.pi ? { upgrade: { pi: up.pi.pi, cap: up.pi.cap, overPi: up.pi.bop.overPi, bopBallastKg: bop.ballastKg, bopRestrictorPct: bop.restrictorPct, philosophy: up.philosophy, wearPct: up.health?.wear ?? 0, wearPenaltyPct: wearPenalty, mapRestrictorPct: o.fixture || oneMake ? 0 : up.mapRestrictorPct, rdReliefPct: up.rdReliefPct, notes: up.notes } } : {}),
    stageRestrictorPct: ss.stageRestrictorPct,
    // v1.5.7 engine-bay power parts, plus a little more or less from the fitted engine type (player only)
    ...(() => { const relief = o.fixture ? 0 : Math.min(Math.max(0, Math.round(ss.stageRestrictorPct)), partsReliefPct(ownCar, ss.stageRestrictorPct) + mapRelief + eng.relief); return { ...(relief ? { playerPartsReliefPct: relief } : {}), ...(ownCar?.paddleShiftConverted ? { paddleShift: true } : {}) } })(),
    // v1.5.6: the Garage damage the ApexDamagePersist CSP app loads onto the car (a FIXTURE session starts clean)
    ...(season.carUid ? { carDamage: { carUid: season.carUid, zones: o.fixture ? emptyZones() : damageOf(st.cars.find((c) => c.uid === season.carUid)) } } : {})
  }
  const twoReal = o.twoReal ? twoRealPlanFor(st, season, round, kind, { ...o.twoReal, stage }) : undefined
  const lt = twoReal ? launchFromPlan(twoReal) : undefined
  if (lt) spec.twoReal = lt
  return { spec, grid, twoReal }
}

/** Spec for a programme test / challenge / hotlap from the Challenges page (solo hotlap or time attack). */
export function specForHotlap(o: { id: string; label: string; kind: 'hotlap' | 'challenge' | 'programme'; model: string; skin: string | null; track: PoolTrack; driverName: string; weathers: string[]; durationMin?: number; fixture?: boolean; timeAttack?: boolean }): LaunchSpec {
  if (o.track.sim !== 'ac' || !o.track.folder) throw new Error('Needs an Assetto Corsa track.')
  const weather = pickWeather(o.weathers, o.id)
  if (!weather) throw new Error('No weather presets found in your AC content/weather folder.')
  return { tag: { kind: o.kind, id: o.id, label: o.label, fixture: o.fixture }, session: o.timeAttack ? 'timeattack' : 'hotlap', car: { model: o.model, skin: o.skin }, track: { folder: o.track.folder, layout: o.track.layout ?? null },
    driverName: o.driverName, grid: [], aiLevel: 90, durationMin: o.durationMin ?? 15, weather, timeMin: DEFAULT_TIME_MIN, ambientC: 20, roadC: 26, penalties: true, jumpStartPenalty: 1, fixedSetup: false }
}

/** Rival challenge → AC session. Sprint/best-of-3/small grid = race; hotlap duel / stage time-off = a practice session with the rival on track (AC records both drivers' laps). */
export function specForChallenge(st: CareerState, ch: RivalChallenge, o: LaunchContext & { skin: string | null; heat?: number }): LaunchSpec {
  {
    // v1.5.47: rival challenges in an early-obtained higher-class car are blocked; that car is Free Roam only until its class is unlocked
    const ownCar = st.cars.find((c) => c.uid === ch.carUid)
    const frOnly = freeRoamOnlyReason(st, ownCar ? allCareerCars(st.modList).find((c) => c.id === ownCar.carId) : undefined)
    if (frOnly) throw new Error(frOnly)
  }
  const p = (st.rivalRoster ?? []).find((x) => x.id === ch.rivalId)
  // v1.5.5: the rival(s) race the same upgrade-stage spec as the player's car
  const ss = stageSpecFor(st, st.cars.find((c) => c.uid === ch.carUid)?.stage ?? 'street', ch.carModel)
  const rival: GridEntry = { model: ch.rivalCar.model, skin: ch.rivalCar.skin, driverName: ch.rivalName, aiLevel: ch.aiLevel, aiAggression: safeAiAggression(ch.aggression, { trackType: ch.track.type, series: ch.series, car: o.installed.find((c) => c.id === ch.rivalCar.model) ?? null, model: ch.rivalCar.model }), aiAggressionRaw: ch.aggression, rivalId: ch.rivalId, band: p?.band ?? 'mid', duplicate: false }
  let grid: GridEntry[] = [rival]
  if (ch.format === 'minigrid') {
    const others = rosterFor(st, ch.series).filter((x) => x.id !== ch.rivalId).slice(0, 4)
    const g = buildGrid({ series: ch.series as SeriesId, playerModel: ch.carModel, pool: o.pool, installed: o.installed, rivals: others, size: others.length, suggested: ch.aiLevel, eventId: ch.id, balance: o.balance, trackType: ch.track.type })
    grid = [rival, ...g.entries]
  }
  const race = ch.format === 'sprint' || ch.format === 'bo3' || ch.format === 'minigrid'
  // v1.5.11: challenges are special events on the career calendar: today's season, Pure weather, and about one in four runs at night
  const cond = conditionsFor({ date: calendarDate(st), country: ch.track.country, timeOfDay: challengeTimeOfDay(ch.id), eventName: challengeTimeOfDay(ch.id) === 'day' ? null : 'Night duel vs ' + ch.rivalName, floodlit: challengeTimeOfDay(ch.id) === 'night', session: race ? 'race' : 'other', seed: ch.id, weathers: o.weathers, dayStartMin: ch.conditions.timeMin })
  return {
    tag: { kind: 'rival', id: `${ch.id}${ch.format === 'bo3' ? `:h${o.heat ?? 1}` : ''}`, label: `Challenge vs ${ch.rivalName}`, fixture: o.fixture },
    session: race ? 'race' : 'practice', car: { model: ch.carModel, skin: o.skin }, track: { folder: ch.track.folder!, layout: ch.track.layout ?? null }, driverName: o.driverName,
    grid, aiLevel: ch.aiLevel, laps: ch.format === 'bo3' ? 2 : race ? ch.laps : undefined, durationMin: race ? undefined : 10,
    weather: cond.weather.preset ?? ch.conditions.weather, timeMin: cond.startMin, ...(cond.timeMult !== 1 ? { timeMult: cond.timeMult } : {}), ambientC: cond.ambientC, roadC: cond.roadC, conditions: cond, penalties: true, jumpStartPenalty: 1, fixedSetup: false, startingPosition: race ? 2 : undefined, trackType: ch.track.type, stageRestrictorPct: ss.stageRestrictorPct,
    ...(ch.carUid ? { carDamage: { carUid: ch.carUid, zones: o.fixture ? emptyZones() : damageOf(st.cars.find((c) => c.uid === ch.carUid)) } } : {})
  }
}

/** Who won a challenge session, from AC's own result file. */
export function challengeResult(ch: RivalChallenge, r: ParsedResult): { won: boolean; detail: string } | null {
  if (!r.ok) return null
  const rivalIdx = r.drivers.findIndex((d) => d.name === ch.rivalName)
  if (rivalIdx < 0) return null
  if (ch.format === 'hotlap' || ch.format === 'stage') {
    const me = r.drivers[0]?.bestSec, them = r.drivers[rivalIdx]?.bestSec
    if (me == null) return { won: false, detail: 'No valid lap set.' }
    if (them == null) return { won: true, detail: `${ch.rivalName} set no valid lap.` }
    return { won: me < them, detail: `Best lap ${me.toFixed(3)} vs ${them.toFixed(3)} (Assetto Corsa result)` }
  }
  const mine = r.drivers[0]?.position, theirs = r.drivers[rivalIdx]?.position
  if (mine == null || theirs == null) return null
  return { won: mine < theirs, detail: `Finished P${mine}, ${ch.rivalName} P${theirs} (Assetto Corsa result)` }
}

/** Weekend results from AC: qualifying position by best lap, race position from raceResult. */
export function roundPositionFromAc(kind: SessionKind, r: ParsedResult): number | null {
  if (!r.ok) return null
  if (kind === 'race') {
    // AC sometimes writes raceResult without car 0. finishOrder then appends the player last,
    // which turned a live P1 into P12. An unclassified player is not a result: the finish latch wins.
    const me = r.drivers.find((d) => d.index === 0)
    if (me && me.classified === false) return null
    return r.position
  }
  if (kind === 'qualifying') return rankByBest(r).find((x) => x.index === 0)?.position ?? null
  return null
}

export function lapsFromAc(r: ParsedResult, sessionId: string, fixture = false): CareerLap[] { return careerLapsFrom(r, sessionId, fixture) }
export { aiLevelFor }
