// Race-weekend logic on top of the engine: pace references, rival classification, rally stages and the
// engineer's briefing / debrief text. Positions are always "vs pace targets" — Apex doesn't read AI race
// positions from the sims yet.
import { CLASS_PACE, recordPace } from '../challenges/targets'
import type { LegendCard } from '../legends/types'
import type { Session } from '../types'
import { AI_LEVEL_FOR, EVENT_TIERS, STAGE_LABEL, STAGE_RIVAL_PACE, STAGE_SETUP_FOCUS, type CareerCar, type Stage } from './catalog'
import { rivalTimes, summarise, upgradeCost, nextStage, type CareerLap, type CareerState, type Outcome, type Round, type Season, type SessionResult } from './engine'
import { carMatches, idForStage, type CarLink } from './mapping'
import { DEFAULT_PRACTICE_MIN, DEFAULT_QUALIFYING_MIN } from './sessionClock'
import { trackMatches } from './tracks'
import { SPRINT_LAPS, eventFormatFor, raceLapsForRound } from './eventFormat'

export const RECORD_CLUB_ALLOWANCE = 1.1
export interface Reference { lap: number; source: 'baseline' | 'record' | 'practice' | 'qualifying'; note: string }

const fmt = (s: number) => { const m = Math.floor(s / 60); const r = s - m * 60; return m ? `${m}:${r.toFixed(3).padStart(6, '0')}` : r.toFixed(3) }
const median = (xs: number[]) => { const a = [...xs].sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : NaN }

/** Pace reference for a round, in order: Liam's own baseline on this track+car, a record-based estimate, or none yet (set by practice). */
export function referenceFor(round: Round, car: CareerCar, sessions: Session[], card: LegendCard | null, link?: CarLink): Reference | null {
  const bests = sessions
    .filter((s) => !s.demo && trackMatches(round.track, s.sim, s.track, s.trackKey) && carMatches(car, round.stage ?? 'street', s.sim, s.car, link).ok)
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
    .map((s) => { const v = s.laps.filter((l) => l.valid && (l.kind ?? 'timed') === 'timed' && (l.timing ?? 'estimated') === 'official').map((l) => l.time); return v.length ? Math.min(...v) : NaN })
    .filter((x) => Number.isFinite(x))
  if (bests.length) return { lap: median(bests), source: 'baseline', note: `Median of your best laps here in this car over ${bests.length} recorded session${bests.length > 1 ? 's' : ''}.` }
  const rec = card?.record
  const cls = CLASS_PACE[car.class]
  const rp = rec ? recordPace(rec) : null
  if (rec && rp && cls) {
    const lap = rec.seconds * (cls / rp.pace) * RECORD_CLUB_ALLOWANCE
    return { lap, source: 'record', note: `Estimate: lap record ${rec.time} (${rec.class}) × ${(cls / rp.pace).toFixed(3)} class factor × ${RECORD_CLUB_ALLOWANCE} club allowance. Replaced by your own baseline once you've driven here.` }
  }
  return null
}

export function referenceFromSession(r: SessionResult, kind: 'practice' | 'qualifying'): Reference | null {
  const v = r.laps.filter((l) => l.valid && l.timing === 'official').map((l) => l.time)
  if (!v.length) return null
  return kind === 'practice'
    ? { lap: median(v), source: 'practice', note: 'No baseline or record for this track+car, so the field was set from your practice median.' }
    : { lap: Math.min(...v) * 1.005, source: 'qualifying', note: 'No baseline, record or practice, so the field was set from your qualifying lap + 0.5%.' }
}

export interface Classified { id: string; name: string; colour: string; time: number; me?: boolean; position: number; gap: number }

export function classify(season: Season, round: Round, ref: number, mine: SessionResult, kind: 'qualifying' | 'race' | 'rally'): { table: Classified[]; position: number; retired: boolean } {
  const ev = EVENT_TIERS[season.tier - 1]
  const laps = kind === 'race' ? raceLapsForRound(season, round, ev.raceLaps) : kind === 'rally' ? ev.stages : 1
  const rv = rivalTimes(season, round, ref, laps)
  const counted = mine.laps.filter((l) => l.timing !== 'unreliable')
  const retired = kind !== 'qualifying' && counted.length < laps
  const myTime = kind === 'qualifying' ? (mine.best ?? Infinity) : retired ? Infinity : counted.slice(0, laps).reduce((a, l) => a + l.time + (l.valid ? 0 : kind === 'rally' ? 10 : 5), 0)
  const rows: { id: string; name: string; colour: string; time: number; me?: boolean }[] = [...rv.map((r) => ({ id: r.id, name: r.name, colour: r.colour, time: kind === 'qualifying' ? r.quali : r.race })), { id: 'me', name: 'You', colour: '#ffffff', time: myTime, me: true }]
    .sort((a, b) => a.time - b.time)
  const lead = rows[0].time
  const table = rows.map((r, i) => ({ ...r, position: i + 1, gap: r.time - lead }))
  return { table, position: table.findIndex((r) => r.me) + 1, retired }
}

export function outcomeFromRace(season: Season, round: Round, ref: number, race: SessionResult, kind: 'race' | 'rally', stageTarget?: number): { outcome: Outcome; order: { id: string; position: number }[]; table: Classified[] } {
  const c = classify(season, round, ref, race, kind)
  const valid = race.laps.filter((l) => l.valid && l.timing === 'official')
  const stagesTotal = kind === 'rally' ? EVENT_TIERS[season.tier - 1].stages : undefined
  const met = kind === 'rally' && stageTarget ? valid.filter((l) => l.time <= stageTarget).length : undefined
  return {
    outcome: { position: c.retired ? 12 : c.position, cleanLaps: valid.length, spreadOk: kind === 'race' && (race.spread ?? 99) <= 1.0 && race.invalid === 0, incidents: race.invalid, cleanRun: race.cleanRun, spread: race.spread, stageTargetsMet: met, stagesTotal, fixture: race.fixture, sessionId: race.laps[race.laps.length - 1]?.sessionId },
    order: c.table.filter((r) => !r.me).map((r) => ({ id: r.id, position: r.position })),
    table: c.table
  }
}

/** Rally stage target: the reference scaled by the car's upgrade stage. */
export const stageTarget = (ref: number, stage: Stage) => ref * STAGE_RIVAL_PACE[stage]

export function lapAccepted(round: Round, car: CareerCar, link: CarLink | undefined, l: { sim: CareerLap['sim']; car: string; track: string; trackKey?: string; demo?: boolean; timing: CareerLap['timing']; kind?: string }): { ok: boolean; reason?: string; variantUsed?: boolean } {
  if (l.demo) return { ok: false, reason: 'Demo laps never count.' }
  if (l.kind && l.kind !== 'timed') return { ok: false, reason: 'Out/in lap.' }
  if (!trackMatches(round.track, l.sim, l.track, l.trackKey)) return { ok: false, reason: `Wrong track — this round is at ${round.track.name}.` }
  const m = carMatches(car, round.stage ?? 'street', l.sim, l.car, link)
  if (!m.ok) return { ok: false, reason: `Wrong car (${l.car}) — this event needs your ${car.name}${link ? ` (linked: ${link.name})` : ''}.` }
  if (l.timing === 'unreliable') return { ok: false, reason: 'Timing unreliable — lap not counted.' }
  return { ok: true, variantUsed: m.variantUsed }
}

// ───────────────────────────── engineer

export const ENGINEER = { name: 'Sam Hollis', role: 'Race engineer' }

export function briefing(o: { season: Season; round: Round; car: CareerCar; stage: Stage; level: 'casual' | 'semipro' | 'pro'; ref: Reference | null; skin?: string | null; link?: CarLink; setup?: { title: string; direction: string }[]; hasEngineer: boolean; hasCodriver: boolean; practiceMin?: number; qualifyingMin?: number }): { lines: string[]; speech: string; inSim: string[] } {
  const ev = EVENT_TIERS[o.season.tier - 1]
  const rally = o.season.series === 'rally' || o.season.series === 'offroad'
  const sim = o.round.track.sim
  const m = o.car.sims.find((x) => x.sim === sim)
  const carId = o.link?.sim === sim ? o.link.carId : m ? idForStage(m, o.stage) : null
  const ai = AI_LEVEL_FOR(o.stage, o.level)
  const inSim: string[] = []
  inSim.push(`Track: ${o.round.track.name}${o.round.track.layout ? ` (layout ${o.round.track.layout})` : ''} in ${sim === 'ac' ? 'Assetto Corsa' : sim.toUpperCase()}.`)
  if (carId) inSim.push(`Car: ${carId}${m?.variants?.[o.stage] ? ` — the ${STAGE_LABEL[o.stage]} variant of your car` : ''}.`)
  else inSim.push(`Car: link an installed mod for the ${o.car.name} first (Garage → car → Link in-game car).`)
  if (o.skin) inSim.push(`Skin: select "${o.skin}" in the car's skin list (or Content Manager).`)
  if (sim === 'ac') inSim.push(`AI strength ${ai}%: Content Manager → Quick Drive/Race → Opponents → AI level ${ai}%, or set AI_LEVEL=${ai} under [RACE] in Documents\\Assetto Corsa\\cfg\\race.ini. Optional — results are scored against pace targets either way.`)
  else if (sim === 'ams2') inSim.push(`AI: set Opponent Skill to about ${ai} in the race settings. Optional — results are scored against pace targets.`)
  const lines: string[] = []
  lines.push(`${rally ? 'Rally' : 'Round'} ${o.round.index}: ${o.round.track.name}, ${ev.name} tier.${o.round.fallback ? ' No track of the series’ usual type is installed, so this one stands in.' : ''}`)
  const sprint = eventFormatFor(o.season.series, o.round.track) === 'sprint'
  if (rally) lines.push(`${ev.stages} timed stages, solo against the clock with no AI on the road. Each stage is one timed run; an invalid run costs 10 seconds.`)
  else if (sprint) lines.push(`Sprint on a ${o.round.track.type === 'street' ? 'street' : o.round.track.type === 'hillclimb' ? 'hillclimb' : 'rally'} road: practice ${o.practiceMin ?? DEFAULT_PRACTICE_MIN} minutes (optional), qualifying ${o.qualifyingMin ?? DEFAULT_QUALIFYING_MIN} minutes, then ${SPRINT_LAPS} lap of the full layout against the AI from a standing start. Invalid laps cost 5 seconds each and count as incidents.`)
  else lines.push(`Practice ${o.practiceMin ?? DEFAULT_PRACTICE_MIN} minutes (optional), qualifying ${o.qualifyingMin ?? DEFAULT_QUALIFYING_MIN} minutes, race ${raceLapsForRound(o.season, o.round, ev.raceLaps)} laps. Invalid laps cost 5 seconds each and count as incidents.`)
  lines.push('The ideal racing line is on in practice and qualifying, and always off in the race.')
  if (o.ref) lines.push(`Pace reference ${fmt(o.ref.lap)} (${o.ref.source}). ${o.ref.note}`)
  else lines.push('No pace reference yet — practice first, and your practice median sets the field.')
  if (o.ref) {
    const f = STAGE_RIVAL_PACE[o.stage]
    lines.push(`At ${STAGE_LABEL[o.stage]} spec the fastest rival targets about ${fmt(o.ref.lap * 0.975 * f)}, the slowest ${fmt(o.ref.lap * 1.05 * f)}.`)
  }
  const focus = STAGE_SETUP_FOCUS[o.stage]
  lines.push(`Setup (${STAGE_LABEL[o.stage]}): ${rally ? focus.rally : focus.circuit}`)
  if (o.hasEngineer && o.setup?.length) for (const s of o.setup.slice(0, 3)) lines.push(`• ${s.title}: ${s.direction}`)
  if (!o.hasEngineer) lines.push('Hire a race engineer for detailed setup changes from your telemetry.')
  const speech = rally && o.hasCodriver
    ? `Right, ${o.round.track.name}. ${ev.stages} stages. Tyres warm on the first one, commit from the second. I'll call the stage starts. Go when you're ready.`
    : `Round ${o.round.index}, ${o.round.track.name}. ${o.ref ? `The reference is ${fmt(o.ref.lap)}.` : 'We need a practice run to set the reference.'} ${focus.circuit.split('.')[0]}. Have a good one.`
  return { lines, speech, inSim }
}

export interface BriefingBoard {
  roundLabel: string
  trackName: string
  tier: string
  fallback: boolean
  format: 'circuit' | 'sprint' | 'rally'
  practiceMin: number
  qualifyingMin: number
  raceLaps: number
  stages: number
  invalidSec: number
  stageLabel: string
  ref: Reference | null
  fastest: number | null
  slowest: number | null
  setupFocus: string
  setupSystems: string[]
  setupTips: { title: string; direction: string }[]
  engineerMissing: boolean
  carId: string | null
  skin: string | null
  sim: string
}

/** Structured weekend facts for the visual briefing. Speech and the older line list stay on `briefing`. */
export function briefingBoard(o: Parameters<typeof briefing>[0]): BriefingBoard {
  const ev = EVENT_TIERS[o.season.tier - 1]
  const rally = o.season.series === 'rally' || o.season.series === 'offroad'
  const sim = o.round.track.sim
  const m = o.car.sims.find((x) => x.sim === sim)
  const carId = o.link?.sim === sim ? o.link.carId : m ? idForStage(m, o.stage) : null
  const sprint = !rally && eventFormatFor(o.season.series, o.round.track) === 'sprint'
  const focus = STAGE_SETUP_FOCUS[o.stage]
  const f = STAGE_RIVAL_PACE[o.stage]
  return {
    roundLabel: `${rally ? 'Rally' : 'Round'} ${o.round.index}`,
    trackName: o.round.track.name,
    tier: ev.name,
    fallback: !!o.round.fallback,
    format: rally ? 'rally' : sprint ? 'sprint' : 'circuit',
    practiceMin: o.practiceMin ?? DEFAULT_PRACTICE_MIN,
    qualifyingMin: o.qualifyingMin ?? DEFAULT_QUALIFYING_MIN,
    raceLaps: sprint ? SPRINT_LAPS : raceLapsForRound(o.season, o.round, ev.raceLaps),
    stages: ev.stages,
    invalidSec: rally ? 10 : 5,
    stageLabel: STAGE_LABEL[o.stage],
    ref: o.ref,
    fastest: o.ref ? o.ref.lap * 0.975 * f : null,
    slowest: o.ref ? o.ref.lap * 1.05 * f : null,
    setupFocus: rally ? focus.rally : focus.circuit,
    setupSystems: focus.systems,
    setupTips: o.hasEngineer ? (o.setup ?? []).slice(0, 3) : [],
    engineerMissing: !o.hasEngineer,
    carId,
    skin: o.skin ?? null,
    sim
  }
}

export function debrief(o: { season: Season; round: Round; car: CareerCar; state: CareerState; findings?: string[]; ref: number | null }): { lines: string[]; speech: string; recommendUpgrade: boolean } {
  const r = o.round
  const res = r.result
  const race = r.race ?? (r.stages ? summarise('stage', r.stages.flatMap((s) => s.laps)) : undefined)
  const lines: string[] = []
  if (res) lines.push(`P${res.position} vs pace targets, ${res.points} points, ${res.prize.toLocaleString('en-GB')} AC¢ prize.${res.fixture ? ' (fixture data — not paid)' : ''}`)
  if (race?.best && o.ref) lines.push(`Best ${fmt(race.best)} — ${race.best <= o.ref ? `${(o.ref - race.best).toFixed(2)} s under` : `${(race.best - o.ref).toFixed(2)} s over`} the reference ${fmt(o.ref)}.`)
  if (race?.spread != null) lines.push(`Lap spread ${race.spread.toFixed(2)} s${race.spread <= 1 ? ' — tidy and consistent.' : race.spread <= 2 ? ' — decent, aim for under a second.' : ' — too big; the slow laps cost more than the fast ones gain.'}`)
  if (race) lines.push(race.invalid ? `${race.invalid} invalid lap${race.invalid > 1 ? 's' : ''}: time penalties and a repair bill.` : 'No incidents — clean race.')
  for (const f of (o.findings ?? []).slice(0, 2)) lines.push(`Telemetry: ${f}`)
  const owned = o.state.cars.find((c) => c.uid === o.season.carUid)
  const recent = o.season.rounds.filter((x) => x.result && !x.result.fixture).slice(-3).map((x) => x.result!.position)
  const avg = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 99
  const ns = owned ? nextStage(owned.stage) : null
  let recommendUpgrade = false
  if (ns && recent.length >= 2 && avg <= 4) {
    recommendUpgrade = true
    lines.push(`You're running at the front. Next step: the ${STAGE_LABEL[ns]} upgrade (${upgradeCost(o.car, ns).toLocaleString('en-GB')} AC¢) — it opens the next event tier and the field gets quicker with you.`)
  } else if (recent.length >= 2 && avg >= 8) lines.push('Stay at this spec for now. Bank consistency first: a sub-second spread is worth more than an upgrade.')
  const speech = res ? `P${res.position} against the targets. ${lines.slice(1, 3).join(' ')}` : lines.join(' ')
  return { lines, speech, recommendUpgrade }
}
