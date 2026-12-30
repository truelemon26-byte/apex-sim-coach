// Pace-based AI difficulty for Assetto Corsa, following the Zero to Apex (AMS2) rules and tightened
// for AC's coarse AI_LEVEL scale.
//
// Beta 1.0.8 centred the field on the try-out, then added three more bonuses on top of every top-quarter
// finish: +(tier − 1) (up to +3), European +2 / International +4, and a front-runner allowance of +3 that
// style pace pushed to +4. In AC's 70–100 band one AI point is about 0.7% of a lap (≈ 1 s on a 2:20 lap).
// Ten stacked points is the "top 5 one week, ten seconds off them the next" gap.
//
// What replaced that stack:
//   • One level per series/class. A new class starts from a related class already raced, else the average
//     of classes already raced, else the try-out. It does not jump because the championship or the region changed.
//   • The target is the edge of the top 3 in the player's class (P2–P3), from clean laps. Qualifying is
//     used when AC actually recorded it.
//   • One AC point ≈ 0.7% of lap time. Zero to Apex's point is finer (0.18%), and its post-calibration cap
//     of 8 points is 1.44% of a lap — two AC points. Steps are symmetric and smoothed over the last 3 races.
//   • A gap over 3% on a dirty sample (crash, wet, one flyer) is ignored. A clean gap is clamped to 3% and
//     then to the step cap, so it cannot become a 10-second rewrite of the field.
//   • The fastest AI on the grid is at most FRONT_LEAD_MAX points above that centre.
import type { SeriesId } from './catalog'
import { seriesById } from './catalog'
import type { CareerLap, CareerState, ClassAi, Round } from './engine'
import { makerClubById } from './makerClubs'

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))

/** AC race.ini AI_LEVEL bounds. Content Manager's own slider is 70–100; 100 is the AI spline at full pace. */
export const AC_AI_MIN = 70
export const AC_AI_MAX = 100
/**
 * Lap-time fraction per AC AI point in the 70–100 band.
 * About 0.7%: a 120 s lap moves ~0.84 s per point, a 143 s lap (Spa) ~1.0 s. Ten points ≈ ten seconds.
 */
export const AC_LAP_FRACTION_PER_POINT = 0.007
/** Zero to Apex's own scale: 1 difficulty point ≈ 0.18% of lap time. */
export const ZTA_FRACTION_PER_POINT = 0.0018
/** 8 ZtA points × 0.18% = 1.44% ≈ 2 AC points. The most a calibrated race may move the class. */
export const AI_ADAPT_STEP = 2
/** First clean races in a class may move twice that, still about 3 s on a long lap, not 10. */
export const AI_CALIBRATION_STEP = 4
export const AI_CALIBRATION_RACES = 2
/** Raw proposals are averaged over this many races before a step is applied. */
export const AI_SMOOTH_RACES = 3
/** A larger lap-time gap is a crash, a damaged car, or a mismatch — not a new difficulty. */
export const AI_SPIKE_GAP = 0.03
/** Clean sessions where the player is well clear may close more of the gap, still short of matching them in one race. */
export const AI_CATCHUP_GAP = 0.08
export const AI_CATCHUP_STEP = 6
export const AI_TRIM_MIN = -10
export const AI_TRIM_MAX = 10
/**
 * Until a class has pace samples, a 1.0.8 save cannot keep a level that walked more than this far
 * from the try-out. 3 points is about 2.5 s on a 2:00 lap. The old code walked it to 92 with no pace check.
 */
export const AI_ANCHOR_RANGE = 3
/** Fastest AI above the class centre. 2 points ≈ 1.4–2.0 s. The 1.0.8 front sat 4 above an already inflated centre. */
export const FRONT_LEAD_MAX = 2
/** Back of the class, so a backmarker stays a backmarker without being 10 seconds off on their own. */
export const BACK_LAG_MAX = 4
export const MID_SPREAD_MAX = 1

export const aiPointSeconds = (points: number, lapSec = 120) =>
  Math.round(points * AC_LAP_FRACTION_PER_POINT * lapSec * 100) / 100

export const clampAiLevel = (n: number) => clamp(Math.round(n), AC_AI_MIN, AC_AI_MAX)

/** Saved try-out profile, pulled back inside the anchor when 1.0.8 had walked it up on finishing position alone. */
export function anchoredLevel(p: { level: number; base?: number }): number {
  const base = Number.isFinite(p.base) ? p.base! : p.level
  const lo = Math.max(AC_AI_MIN, base - AI_ANCHOR_RANGE)
  const hi = Math.min(AC_AI_MAX, base + AI_ANCHOR_RANGE)
  return clampAiLevel(clamp(p.level, lo, hi))
}

/** Related classes, closest first. A manufacturer club starts from its parent series. */
const RELATED: Partial<Record<string, readonly string[]>> = {
  hothatch: ['vwclub', 'touring'],
  vwclub: ['hothatch', 'touring'],
  touring: ['hothatch', 'vwclub', 'gt4'],
  gt4: ['touring', 'gt3'],
  gt3: ['gt4', 'supercar', 'endurance'],
  supercar: ['gt3', 'hypercar'],
  hypercar: ['supercar', 'gt3', 'endurance'],
  endurance: ['gt3', 'hypercar'],
  kart: ['f3'],
  f3: ['kart', 'f2', 'formula'],
  f2: ['f3', 'f1', 'formula'],
  f1: ['f2', 'formula'],
  formula: ['f3', 'f2', 'f1'],
  rally: ['hothatch', 'offroad'],
  transit: ['hothatch', 'vwclub'],
  offroad: ['rally', 'hothatch'],
  pickup: ['offroad', 'rally'],
  suv: ['pickup', 'rally']
}

export function relatedSeries(series: string): string[] {
  const parent = makerClubById(series)?.parent
  return [...new Set([...(parent ? [parent] : []), ...(RELATED[series] ?? [])])]
}

const seriesLabel = (id: string) => seriesById(id as SeriesId)?.short ?? id

export function playedLevel(cls: Pick<ClassAi, 'level' | 'trim'>): number {
  return clampAiLevel(cls.level + (Number(cls.trim) || 0))
}

export interface ClassSeed { level: number; source: ClassAi['source']; relatedFrom?: string; note: string }

/** Where a class that has never been raced gets its starting AI level. No tier or region bonus. */
export function seedClassLevel(st: Pick<CareerState, 'aiProfile'>, series: string): ClassSeed {
  const classes = st.aiProfile?.classes ?? {}
  for (const id of relatedSeries(series)) {
    const c = classes[id]
    if (!c) continue
    return {
      level: clampAiLevel(c.level), source: 'related', relatedFrom: id,
      note: `${seriesLabel(series)} starts at AI ${clampAiLevel(c.level)}, carried over from ${seriesLabel(id)} (AI ${clampAiLevel(c.level)}). A new class does not jump.`
    }
  }
  const raced = Object.values(classes).filter((c): c is ClassAi => !!c && c.races > 0)
  if (raced.length) {
    const avg = clampAiLevel(raced.reduce((a, c) => a + c.level, 0) / raced.length)
    return { level: avg, source: 'average', note: `${seriesLabel(series)} starts at AI ${avg}, the average of the classes you have already raced.` }
  }
  if (st.aiProfile) {
    const level = anchoredLevel(st.aiProfile)
    const walked = Math.round(st.aiProfile.level) - level
    const walkedNote = walked > 0 ? ` The saved level was ${Math.round(st.aiProfile.level)}, above your try-out band, so the field is pulled back.` : ''
    return { level, source: 'tryout', note: `${seriesLabel(series)} starts at AI ${level} from your try-out (${Math.round(st.aiProfile.base)}).${walkedNote} The leader is at most ${FRONT_LEAD_MAX} points ahead, about ${aiPointSeconds(FRONT_LEAD_MAX, 120)} s on a 2:00 lap.` }
  }
  return { level: 84, source: 'tier', note: `${seriesLabel(series)} starts at AI 84 until a try-out or a race sets your pace.` }
}

export function blankClass(seed: ClassSeed): ClassAi {
  return { level: seed.level, trim: 0, locked: false, races: 0, proposals: [], note: seed.note, source: seed.source, ...(seed.relatedFrom ? { relatedFrom: seed.relatedFrom } : {}) }
}

export function ensureClass(st: Pick<CareerState, 'aiProfile'>, series: string): ClassAi {
  return st.aiProfile?.classes?.[series] ?? blankClass(seedClassLevel(st, series))
}

export interface DifficultyReport {
  series: string
  label: string
  level: number
  trim: number
  locked: boolean
  /** Field centre written to race.ini as the global AI_LEVEL (level + trim, 70–100). */
  played: number
  /** Fastest car on the grid. */
  leader: number
  /** Seconds the leader is worth ahead of the centre on a reference lap. */
  leaderGapSec: number
  note: string
  source: ClassAi['source']
  races: number
}

export interface DifficultyPoint {
  label: string
  level: number
  delta: number
  reason: string
  roundId: string
}

/** Class AI level after each recorded change, for the briefing chart. Untagged older races stay on the chart until a class has its own tagged history and another class has been raced. */
export function classDifficultySeries(st: Pick<CareerState, 'aiProfile'>, series: string): DifficultyPoint[] {
  const hist = st.aiProfile?.history ?? []
  const classes = st.aiProfile?.classes ?? {}
  const tagged = hist.filter((h) => h.series === series)
  const onlyThisClass = Object.keys(classes).length <= 1
  const rows = tagged.length && !onlyThisClass ? tagged : hist.filter((h) => !h.series || h.series === series)
  const played = difficultyReport(st, series).played
  const base = st.aiProfile?.base
  const out: DifficultyPoint[] = []
  if (base != null && Number.isFinite(base) && (!rows.length || rows[0].level !== Math.round(base))) {
    out.push({ label: 'Try-out', level: Math.round(base), delta: 0, reason: 'Try-out set the starting level.', roundId: '' })
  }
  for (const h of rows) out.push({ label: h.roundId || 'Race', level: h.level, delta: h.delta, reason: h.reason, roundId: h.roundId })
  if (!out.length) out.push({ label: 'Now', level: played, delta: 0, reason: difficultyReport(st, series).note, roundId: '' })
  else if (out[out.length - 1].level !== played) out.push({ label: 'Now', level: played, delta: played - out[out.length - 1].level, reason: difficultyReport(st, series).note, roundId: '' })
  return out
}

export function difficultyReport(st: Pick<CareerState, 'aiProfile'>, series: string, lapSec = 120): DifficultyReport {
  const cls = ensureClass(st, series)
  const played = playedLevel(cls)
  const leader = Math.min(AC_AI_MAX, played + FRONT_LEAD_MAX)
  return {
    series, label: seriesLabel(series), level: cls.level, trim: cls.trim, locked: cls.locked, played, leader,
    leaderGapSec: aiPointSeconds(leader - played, lapSec), note: cls.note, source: cls.source, races: cls.races
  }
}

export function setClassTrim(st: CareerState, series: string, trim: number): CareerState {
  const p = st.aiProfile
  if (!p) return st
  const cls = ensureClass(st, series)
  const next = clamp(Math.round(trim), AI_TRIM_MIN, AI_TRIM_MAX)
  const note = `${seriesLabel(series)} trim ${next > 0 ? '+' : ''}${next}. Field centre AI ${playedLevel({ ...cls, trim: next })} (70–100).`
  return { ...st, aiProfile: { ...p, classes: { ...p.classes, [series]: { ...cls, trim: next, note } } } }
}

export function setClassLock(st: CareerState, series: string, locked: boolean): CareerState {
  const p = st.aiProfile
  if (!p) return st
  const cls = ensureClass(st, series)
  const note = locked
    ? `${seriesLabel(series)} difficulty is locked at AI ${playedLevel(cls)}. Results will not move it.`
    : `${seriesLabel(series)} difficulty is unlocked at AI ${playedLevel(cls)}. Clean pace can move it by at most ${AI_ADAPT_STEP} per race.`
  return { ...st, aiProfile: { ...p, classes: { ...p.classes, [series]: { ...cls, locked, note } } } }
}

// ───────────────────────────── pace sample

export interface PaceLap { time: number; valid?: boolean; timing?: string; cuts?: number }
export interface PaceDecision {
  proposal: number
  anomalous: boolean
  gapPct: number | null
  /** 'pace' uses laps; 'position' is the small fallback when AC wrote no AI laps; 'none' changes nothing. */
  basis: 'pace' | 'position' | 'none'
  detail: string
  catchUp?: boolean
}

const isClean = (l: PaceLap) => l.valid !== false && l.timing !== 'unreliable' && !(l.cuts && l.cuts > 0) && l.time > 20 && Number.isFinite(l.time)

/** Best and median of the clean laps, ZtA's pace point. Flyers well under the median are dropped. */
export function cleanPace(laps: PaceLap[]): { pace: number; n: number } | null {
  const sorted = laps.filter(isClean).map((l) => l.time).sort((a, b) => a - b)
  if (!sorted.length) return null
  const median = sorted[Math.floor(sorted.length / 2)]
  const kept = sorted.filter((t) => t >= median * 0.5)
  if (!kept.length) return null
  const best = kept[0]
  const mid = kept[Math.floor(kept.length / 2)]
  return { pace: (best + mid) / 2, n: kept.length }
}

/** Edge of the top 3: the slowest of the three fastest AI laps, i.e. the pace that should be P2–P3. */
export function top3Edge(bests: number[]): number | null {
  const t = bests.filter((n) => n > 20 && Number.isFinite(n)).sort((a, b) => a - b).slice(0, 3)
  return t.length ? t[t.length - 1] : null
}

const wetName = (w: string | undefined) => /rain|wet|storm|drizzle|thunder|snow/i.test(w ?? '')

function crashedNames(round: Round): Set<string> {
  const names = new Set<string>()
  for (const h of round.fieldDamage ?? []) if (h.crashed && h.name) names.add(h.name)
  return names
}

function aiBests(round: Round, kind: 'qualifying' | 'race'): number[] {
  const s = round.standings?.find((x) => x.kind === kind && x.source === 'ac-result')
  if (!s) return []
  const wrecked = crashedNames(round)
  return s.rows.filter((r) => !r.me && !r.estimated && r.best != null && r.best > 20 && !wrecked.has(r.name)).map((r) => r.best!)
}

/**
 * Compare the player's clean pace with the top-3 AI edge.
 * Qualifying is preferred (AC's race laps are traffic; quali is the one-lap anchor) when both exist.
 */
export function paceDecision(round: Round, field: number): PaceDecision {
  if (wetName(round.raceConditions?.weather)) {
    return { proposal: 0, anomalous: true, gapPct: null, basis: 'none', detail: 'Wet or stormy session: pace is not compared, so difficulty does not move.' }
  }
  const dnf = !!round.result?.dnf
  const qualiAi = aiBests(round, 'qualifying')
  const raceAi = aiBests(round, 'race')
  const useQuali = qualiAi.length > 0 && !round.qualifying?.dnf && !round.qualiForfeit
  const ai = top3Edge(useQuali ? qualiAi : raceAi)
  const playerLaps: CareerLap[] = (useQuali ? round.qualifying?.laps : round.race?.laps) ?? round.race?.laps ?? round.qualifying?.laps ?? []
  const mine = cleanPace(playerLaps)
  const dirty = dnf && (mine?.n ?? 0) < 3
  if (dirty) {
    return { proposal: 0, anomalous: true, gapPct: null, basis: 'none', detail: 'Not enough clean laps after a retirement. Difficulty is unchanged.' }
  }
  if (ai != null && mine) {
    const gap = mine.pace / ai - 1
    // One or two clean laps and a multi-percent gap is a crash, a cut, or a mismatched car — not a new level.
    if (mine.n < 3 && Math.abs(gap) > AI_SPIKE_GAP) {
      return { proposal: 0, anomalous: true, gapPct: gap, basis: 'pace', detail: `Lap-time gap ${(gap * 100).toFixed(1)}% from only ${mine.n} clean lap${mine.n === 1 ? '' : 's'}. Treated as a bad lap, not a difficulty change.` }
    }
    if (mine.n >= 2) {
      // A clean quali/race where the player is more than 5% clear is a real pace gap, not a spike.
      // Catch up by at most 8% so the next field is closer without jumping straight onto the player.
      const catchUp = mine.n >= 3 && gap < -0.05
      const limit = catchUp ? AI_CATCHUP_GAP : AI_SPIKE_GAP
      const capped = clamp(gap, -limit, AI_SPIKE_GAP)
      const proposal = -capped / AC_LAP_FRACTION_PER_POINT
      const where = useQuali ? 'qualifying' : 'the race'
      const clipped = Math.abs(gap) > limit ? ` The raw gap was ${(gap * 100).toFixed(1)}%, clamped to ${limit * 100}% so it cannot jump the field.` : Math.abs(gap) > AI_SPIKE_GAP ? ` The raw gap was ${(gap * 100).toFixed(1)}%, clamped to ${limit * 100}% so the field closes without matching you in one race.` : ''
      return {
        proposal, anomalous: false, gapPct: gap, basis: 'pace', catchUp,
        detail: `Clean pace ${mine.pace.toFixed(2)} s vs the top-3 edge ${ai.toFixed(2)} s in ${where} (${(gap * 100).toFixed(1)}%).${clipped}`
      }
    }
  }
  const pos = round.result?.position
  if (pos != null && field > 1) {
    const proposal = pos === 1 ? 1 : pos > field / 2 ? -1 : 0
    const detail = proposal === 0
      ? `P${pos} of ${field}, and AC wrote no comparable AI laps. A finish in the top half does not make the leaders faster.`
      : `P${pos} of ${field}, and AC wrote no comparable AI laps. ${proposal > 0 ? 'A win' : 'A bottom-half finish'} moves difficulty by ${proposal} before smoothing.`
    return { proposal, anomalous: false, gapPct: null, basis: 'position', detail }
  }
  return { proposal: 0, anomalous: false, gapPct: null, basis: 'none', detail: 'No clean laps to compare. Difficulty is unchanged.' }
}

export interface AppliedStep { step: number; level: number; cap: number; smoothed: number; proposals: number[] }

/** Average the new proposal with the previous ones, then cap the step. Symmetric up and down. */
export function smoothStep(cls: Pick<ClassAi, 'level' | 'races' | 'proposals'>, proposal: number, apply: boolean, catchUp = false): AppliedStep {
  const proposals = apply ? [...cls.proposals, proposal].slice(-AI_SMOOTH_RACES) : cls.proposals
  const window = proposals.length ? proposals : [0]
  const smoothed = window.reduce((a, b) => a + b, 0) / window.length
  const cap = catchUp ? AI_CATCHUP_STEP : cls.races < AI_CALIBRATION_RACES ? AI_CALIBRATION_STEP : AI_ADAPT_STEP
  // Below 0.75 the average is a leftover from an older race, not a new signal. Stops a win from still adding a point on the next midfield finish.
  const step = apply && Math.abs(smoothed) >= 0.75 ? clamp(Math.sign(smoothed) * Math.round(Math.abs(smoothed)), -cap, cap) : 0
  return { step, level: clampAiLevel(cls.level + step), cap, smoothed, proposals }
}

const fmtSigned = (n: number) => `${n > 0 ? '+' : ''}${n}`

/**
 * Update the class that just raced. Idempotent callers skip a round they have already applied.
 * Returns the same state when there is no profile.
 */
export function applyClassAdaptation(st: CareerState, series: string, round: Round, field: number, at: string): CareerState {
  const p = st.aiProfile
  if (!p) return st
  const cls = ensureClass(st, series)
  const decision = paceDecision(round, field)
  const label = seriesLabel(series)
  if (cls.locked) {
    const note = `${label} is locked at AI ${playedLevel(cls)}. ${decision.detail}`
    const history = [...p.history, { at, roundId: round.id, delta: 0, level: playedLevel(cls), reason: note, anomalous: decision.anomalous, series, gapPct: decision.gapPct }].slice(-30)
    return { ...st, aiProfile: { ...p, classes: { ...p.classes, [series]: { ...cls, note } }, history } }
  }
  // A top-half finish with no lap times is "no new information", not a zero to average in. Averaging those zeros hid a real pace gap.
  const apply = !decision.anomalous && decision.basis !== 'none' && !(decision.basis === 'position' && decision.proposal === 0)
  const smoothed = smoothStep(cls, decision.proposal, apply, !!decision.catchUp)
  const delta = smoothed.level - cls.level
  const played = playedLevel({ ...cls, level: smoothed.level })
  let note: string
  if (decision.anomalous) note = `${label} stays at AI ${playedLevel(cls)}. ${decision.detail}`
  else if (!apply) note = `${label} stays at AI ${playedLevel(cls)}. ${decision.detail}`
  else if (delta === 0) note = `${label} stays at AI ${played}. ${decision.detail} Smoothed over ${smoothed.proposals.length} race${smoothed.proposals.length === 1 ? '' : 's'} (${smoothed.smoothed.toFixed(1)}), inside ±${smoothed.cap}.`
  else note = `${label} AI ${cls.level} → ${smoothed.level} (${fmtSigned(delta)}). ${decision.detail} Smoothed over ${smoothed.proposals.length} race${smoothed.proposals.length === 1 ? '' : 's'} to ${smoothed.smoothed.toFixed(1)}, capped at ±${smoothed.cap}. Field centre ${played}.`
  const next: ClassAi = {
    ...cls,
    level: smoothed.level,
    races: cls.races + (apply ? 1 : 0),
    proposals: smoothed.proposals,
    note
  }
  const history = [...p.history, { at, roundId: round.id, delta, level: played, reason: note, anomalous: decision.anomalous, series, gapPct: decision.gapPct }].slice(-30)
  return { ...st, aiProfile: { ...p, level: next.level, updatedAt: at, classes: { ...p.classes, [series]: next }, history } }
}

// ───────────────────────────── grid spread (skill order kept, leader capped)

export function spreadForBand(band: 'front' | 'mid' | 'back' | undefined, raw: number): number {
  if (band === 'front') return Math.min(raw, FRONT_LEAD_MAX)
  if (band === 'back') return Math.max(-BACK_LAG_MAX, Math.min(raw, -1))
  return clamp(raw, -MID_SPREAD_MAX, MID_SPREAD_MAX)
}

/** AI_LEVEL for one car. `spread` is skill + style, already in points. Never outside 70–100 or the leader cap. */
export function clampToField(suggested: number, spread: number): number {
  const centre = clampAiLevel(suggested)
  const hi = Math.min(AC_AI_MAX, centre + FRONT_LEAD_MAX)
  const lo = Math.max(AC_AI_MIN, centre - BACK_LAG_MAX)
  return Math.round(clamp(centre + spread, lo, hi))
}
