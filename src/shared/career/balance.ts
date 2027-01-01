// v1.5.2 fair grids: tight-band car selection, ballast/restrictor evening-out, and the one-make guarantee.
//
// Selection  AI cars come only from cars whose PI is within ±tolerance (default ±4%) of the reference: Liam's own
//            car when it is measured, else the median of the class. The band widens (×1.5, ×2, ×3 = ±6/8/12%) only
//            when fewer than 3 distinct car models fit, and the briefing says so. Flagged cars (estimate/unrated)
//            are excluded from strict grids unless nothing else is installed.
// Balancing  Cars above the target PI are trimmed with AC's per-car BALLAST (kg) and RESTRICTOR (% power) from
//            race.ini, split evenly in log terms and capped: ballast ≤ min(100 kg, 8% of the car's mass),
//            restrictor ≤ 12%. Each lever takes the other's overflow. Cars below the target are never "boosted".
// Player     Default 'anchor-player': Liam's car is the reference and gets ballast 0 / restrictor 0; only the AI are
//            trimmed toward it. 'equalise-all' (Settings → Career) trims everyone, Liam included, to one level, and
//            the briefing shows exactly what Liam got. Never a hidden handicap.
import { indexAfter, type CarRating } from './perf'

export interface BalanceOptions { enabled: boolean; tolerancePct: number; ballast: boolean; restrictor: boolean; equalisePlayer: boolean; restrictorCapPct?: number; ballastCapKg?: number; ballastFrac?: number }
export const BALANCE_DEFAULTS: BalanceOptions = { enabled: true, tolerancePct: 4, ballast: true, restrictor: true, equalisePlayer: false }
/** Formula 1 grids stay within 1% of the reference car. */
export const F1_TOLERANCE_PCT = 1
export const TOLERANCE_CHOICES = [2, 3, 4, 6, 8]
export const BALANCE_CAPS = { ballastKg: 100, ballastFrac: 0.08, ballastStep: 5, restrictorPct: 12, restrictorStep: 1, /** a gap smaller than this (% of PI) is left alone */ minGapPct: 0.5 }
export const WIDEN_STEPS = [1, 1.5, 2, 3]
export const MIN_VARIETY = 3

/** Settings → Career values, clamped. */
export function balanceOptionsFrom(s?: Partial<BalanceOptions> | null): BalanceOptions {
  const t = Number(s?.tolerancePct)
  return { enabled: s?.enabled !== false, tolerancePct: Number.isFinite(t) && t > 0 ? Math.min(12, Math.max(1, t)) : BALANCE_DEFAULTS.tolerancePct, ballast: s?.ballast !== false, restrictor: s?.restrictor !== false, equalisePlayer: s?.equalisePlayer === true }
}
/** 4x4 classes use a wider restrictor and ballast so a mixed class can still land within about 1.5%. */
export const FOUR_BY_FOUR_CAPS = { restrictorPct: 75, ballastKg: 280, ballastFrac: 0.16 }
export const FOUR_BY_FOUR_TOLERANCE_PCT = 1.5

/** F1 never uses a band wider than 1%. 4x4 classes stay within 1.5% and equalise every car, the player included. */
export function balanceForSeries(series: string, s?: Partial<BalanceOptions> | null): BalanceOptions {
  const b = balanceOptionsFrom(s)
  if (series === 'f1') return { ...b, tolerancePct: Math.min(b.tolerancePct, F1_TOLERANCE_PCT) }
  if (series === 'offroad' || series === 'pickup' || series === 'suv') return { ...b, tolerancePct: Math.min(b.tolerancePct, FOUR_BY_FOUR_TOLERANCE_PCT), equalisePlayer: true, restrictorCapPct: FOUR_BY_FOUR_CAPS.restrictorPct, ballastCapKg: FOUR_BY_FOUR_CAPS.ballastKg, ballastFrac: FOUR_BY_FOUR_CAPS.ballastFrac }
  return b
}

export const ballastCap = (massKg: number, opt?: Pick<BalanceOptions, 'ballastCapKg' | 'ballastFrac'>) => Math.floor(Math.min(opt?.ballastCapKg ?? BALANCE_CAPS.ballastKg, (opt?.ballastFrac ?? BALANCE_CAPS.ballastFrac) * massKg) / BALANCE_CAPS.ballastStep) * BALANCE_CAPS.ballastStep
const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN }
const pct = (a: number, b: number) => (a / b - 1) * 100
const fmtPct = (x: number) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(1)}%`

// ───────────────────────────── selection

export interface Selection {
  /** eligible car folders, closest to the reference first */
  models: string[]
  reference: { index: number; source: 'player' | 'class-median' } | null
  toleranceUsed: number
  widened: boolean
  /** true when nothing measured fit and flagged cars (or the player's car) had to be used */
  fallback: boolean
  excluded: { id: string; reason: string }[]
  notes: string[]
}

export function selectGridModels(o: { pool: string[]; playerModel: string; ratings: Map<string, CarRating>; options: BalanceOptions }): Selection {
  const ids = [...new Set([...o.pool, o.playerModel].map((m) => m.toLowerCase()))].sort()
  const rate = (id: string) => o.ratings.get(id)
  const measured = ids.filter((id) => rate(id)?.quality === 'measured' && rate(id)!.index != null)
  const notes: string[] = []
  const playerR = rate(o.playerModel.toLowerCase())
  const ref = playerR?.quality === 'measured' && playerR.index != null ? { index: playerR.index, source: 'player' as const }
    : measured.length ? { index: median(measured.map((id) => rate(id)!.index!)), source: 'class-median' as const } : null
  if (!o.options.enabled || !ref) {
    if (o.options.enabled && !ref) notes.push('No installed car in this class has readable power and weight, so the grid isn’t performance-matched.')
    return { models: o.pool.length ? o.pool.map((m) => m.toLowerCase()) : [o.playerModel.toLowerCase()], reference: ref, toleranceUsed: o.options.tolerancePct, widened: false, fallback: false, excluded: [], notes }
  }
  const dev = (id: string) => pct(rate(id)!.index!, ref.index)
  const want = Math.min(MIN_VARIETY, measured.length)
  let tol = o.options.tolerancePct, el: string[] = []
  for (const k of WIDEN_STEPS) {
    tol = +(o.options.tolerancePct * k).toFixed(1)
    el = measured.filter((id) => Math.abs(dev(id)) <= tol + 1e-9)
    if (el.length >= want) break
  }
  const widened = tol > o.options.tolerancePct + 1e-9
  let fallback = false
  if (!el.length) {
    // nothing measured within the widest band: the single closest measured car, and say so
    el = [[...measured].sort((a, b) => Math.abs(dev(a)) - Math.abs(dev(b)))[0]]
    fallback = true
    notes.push(`No measured car within ±${tol}% of the reference: using ${el[0]} (${fmtPct(dev(el[0]))}).`)
  } else if (widened) notes.push(`Only ${measured.filter((id) => Math.abs(dev(id)) <= o.options.tolerancePct + 1e-9).length} car model${measured.filter((id) => Math.abs(dev(id)) <= o.options.tolerancePct + 1e-9).length === 1 ? '' : 's'} sat within ±${o.options.tolerancePct}%, so the band widened to ±${tol}% to reach ${el.length} models. Ballast and restrictor even out the rest.`)
  el.sort((a, b) => Math.abs(dev(a)) - Math.abs(dev(b)) || a.localeCompare(b))
  const excluded: Selection['excluded'] = []
  for (const id of ids) {
    if (el.includes(id)) continue
    const r = rate(id)
    if (!r || r.index == null) excluded.push({ id, reason: 'not rated: no readable power or weight' })
    else if (r.quality === 'estimate') excluded.push({ id, reason: `estimate only (${r.flags.find((f) => f.severity === 'warn')?.text ?? 'flagged'})` })
    else excluded.push({ id, reason: `${fmtPct(dev(id))} from the reference, outside ±${tol}%` })
  }
  return { models: el, reference: ref, toleranceUsed: tol, widened, fallback, excluded, notes }
}

// ───────────────────────────── ballast / restrictor

export interface Applied { ballastKg: number; restrictorPct: number; /** PI before */ index: number | null; /** PI after ballast and restrictor */ indexAfter: number | null; quality: CarRating['quality'] | 'none' }
const NONE = (r?: CarRating): Applied => ({ ballastKg: 0, restrictorPct: 0, index: r?.index ?? null, indexAfter: r?.index ?? null, quality: r?.quality ?? 'none' })

/** The ballast/restrictor that brings `r` down to `target`, within the caps. Cars at or below target get none. */
export function trimTo(r: CarRating | undefined, target: number, opt: Pick<BalanceOptions, 'ballast' | 'restrictor' | 'restrictorCapPct' | 'ballastCapKg' | 'ballastFrac'>): Applied {
  if (!r || r.index == null || r.quality !== 'measured' || !r.massKg) return NONE(r)
  if (!opt.ballast && !opt.restrictor) return NONE(r)
  if (r.index <= target * (1 + BALANCE_CAPS.minGapPct / 100)) return NONE(r)
  const need = 2 * Math.log(r.index / target) // required −ln(pw ratio)
  const bMax = opt.ballast ? ballastCap(r.massKg, opt) : 0
  const xMax = opt.restrictor ? (opt.restrictorCapPct ?? BALANCE_CAPS.restrictorPct) : 0
  const lbMax = Math.log((r.massKg + bMax) / r.massKg), lrMax = -Math.log(1 - xMax / 100)
  let lb = 0, lr = 0
  if (opt.ballast && opt.restrictor) { lb = Math.min(need / 2, lbMax); lr = Math.min(need - lb, lrMax); lb = Math.min(need - lr, lbMax) }
  else if (opt.ballast) lb = Math.min(need, lbMax)
  else lr = Math.min(need, lrMax)
  const b = Math.min(bMax, Math.round((r.massKg * (Math.exp(lb) - 1)) / BALANCE_CAPS.ballastStep) * BALANCE_CAPS.ballastStep)
  const x = Math.min(xMax, Math.round((1 - Math.exp(-lr)) * 100 / BALANCE_CAPS.restrictorStep) * BALANCE_CAPS.restrictorStep)
  return { ballastKg: Math.max(0, b), restrictorPct: Math.max(0, x), index: r.index, indexAfter: indexAfter(r, Math.max(0, b), Math.max(0, x)), quality: r.quality }
}

/** Worst-case trim factor on PI with both levers at their caps for a typical car (used to pick the equalise target). */
export const trimFloor = (opt: Pick<BalanceOptions, 'ballast' | 'restrictor' | 'restrictorCapPct' | 'ballastFrac'>) => Math.sqrt((opt.ballast ? 1 / (1 + (opt.ballastFrac ?? BALANCE_CAPS.ballastFrac)) : 1) * (opt.restrictor ? 1 - (opt.restrictorCapPct ?? BALANCE_CAPS.restrictorPct) / 100 : 1))

export interface FieldBalance {
  mode: 'off' | 'anchor-player' | 'equalise-all'
  /** PI everyone above is trimmed to; null when nothing could be balanced */
  target: number | null
  player: Applied
  ai: Applied[]
  /** (max − min) ÷ median of the measured cars' PI, in %, before and after */
  spreadBeforePct: number | null
  spreadAfterPct: number | null
  notes: string[]
}

const spread = (xs: (number | null)[]) => { const v = xs.filter((x): x is number => x != null); return v.length < 2 ? null : +(((Math.max(...v) - Math.min(...v)) / median(v)) * 100).toFixed(1) }

export function balanceField(o: { player: CarRating | undefined; ai: (CarRating | undefined)[]; options: BalanceOptions }): FieldBalance {
  const { options: opt } = o
  const off = (notes: string[]): FieldBalance => ({ mode: 'off', target: null, player: NONE(o.player), ai: o.ai.map(NONE), spreadBeforePct: spread([o.player, ...o.ai].filter((r) => r?.quality === 'measured').map((r) => r!.index)), spreadAfterPct: spread([o.player, ...o.ai].filter((r) => r?.quality === 'measured').map((r) => r!.index)), notes })
  if (!opt.enabled) return off(['Grid balancing is switched off in Settings → Career.'])
  if (!opt.ballast && !opt.restrictor) return off(['Ballast and restrictor are both switched off in Settings → Career.'])
  const measured = (r?: CarRating) => r?.quality === 'measured' && r.index != null
  const aiMeasured = o.ai.filter(measured).map((r) => r!.index!)
  const notes: string[] = []
  let mode: FieldBalance['mode'] = 'anchor-player', target: number | null = null
  if (opt.equalisePlayer) {
    mode = 'equalise-all'
    const all = [o.player, ...o.ai].filter(measured).map((r) => r!.index!)
    if (all.length >= 2) target = Math.max(Math.min(...all), Math.max(...all) * trimFloor(opt))
    notes.push('Equalise-all is on: every car, yours included, is trimmed to one level. What you received is shown below.')
  } else if (measured(o.player)) { target = o.player!.index!; notes.push('Your car is the reference: nothing is added to it. Only faster AI cars are trimmed toward you.') }
  else if (aiMeasured.length) { target = median(aiMeasured); notes.push('Your car has no readable data, so the AI field is evened to its own median and your car is left untouched.') }
  if (target == null) return off(['Not enough measured cars to balance.'])
  const player = mode === 'equalise-all' ? trimTo(o.player, target, opt) : NONE(o.player)
  const ai = o.ai.map((r) => trimTo(r, target!, opt))
  const before = [o.player, ...o.ai].filter(measured).map((r) => r!.index)
  const after = [player, ...ai].filter((a) => a.quality === 'measured').map((a) => a.indexAfter)
  if (ai.some((a, i) => measured(o.ai[i]) && a.indexAfter != null && a.indexAfter > target! * (1 + BALANCE_CAPS.minGapPct / 100) + 0.01)) notes.push('Some cars are still above the target at the caps (ballast ≤ 100 kg or 8% of mass, restrictor ≤ 12%): the remaining gap is shown.')
  return { mode, target: +target.toFixed(1), player, ai, spreadBeforePct: spread(before), spreadAfterPct: spread(after), notes }
}

// ───────────────────────────── one-make cups

export interface OneMakeCheck { ok: boolean; problems: string[] }
/** One-make cups (e.g. the Clubman Cup) race identical cars: same model for everybody, ballast 0, restrictor 0. */
export function checkOneMake(spec: { car: { model: string }; grid: { model: string; ballastKg?: number; restrictorPct?: number }[]; player?: { ballastKg?: number; restrictorPct?: number } }): OneMakeCheck {
  const problems: string[] = []
  const m = spec.car.model.toLowerCase()
  for (const g of spec.grid) {
    if (g.model.toLowerCase() !== m) problems.push(`${g.model} is not the cup car (${m}).`)
    if ((g.ballastKg ?? 0) !== 0 || (g.restrictorPct ?? 0) !== 0) problems.push(`${g.model} carries ballast/restrictor (${g.ballastKg ?? 0} kg / ${g.restrictorPct ?? 0}%).`)
  }
  if ((spec.player?.ballastKg ?? 0) !== 0 || (spec.player?.restrictorPct ?? 0) !== 0) problems.push('The player car carries ballast/restrictor.')
  return { ok: !problems.length, problems }
}
