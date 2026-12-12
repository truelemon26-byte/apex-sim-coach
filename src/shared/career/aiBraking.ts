// v1.5.4 AI braking fix (request: "AI braking was too severe causing the back wheels to come off the floor").
//
// Root cause. Apex writes each AI car's AI_AGGRESSION into race.ini ([CAR_n] AI_AGGRESSION, 0..100, read by AC's AI
// driver; see rivals.ts / acLaunch.ts for the Content Manager sources). Up to 1.5.3 the value was the rival's own
// rating (front-runners 45 ± 15, midfield 30 ± 15) plus the try-out offset (−25..+15), with no ceiling of its own, so
// front-runners on a strong try-out were written at 60–75. In Assetto Corsa a high AI_AGGRESSION makes the AI brake
// later and harder (it attacks the brake point and uses the full pedal), and on short-wheelbase, light, front-heavy
// front-drive cars (the Clubman hot hatches: 106/205, Abarth, MINI, Polo, Golf Mk1/Mk2…) that sudden full-pedal stop
// pitches the car onto its nose and the rear wheels leave the ground. Street, rally and hillclimb roads make it worse:
// bumpy braking zones, crests, and short straights into tight corners.
//
// The fix is a ceiling on the aggression Apex writes, chosen per car and per track type, applied when the grid is built
// (grid.ts) and again as a last line of defence when race.ini is written (acLaunch.ts), so every launch path (weekend,
// Clubman Cup, rival challenges, try-out benchmark) is covered. AI_LEVEL (pace) is untouched: the AI is not slower,
// it just brakes progressively at its normal braking point.
//
// Outside race.ini: the AI's actual brake points live in each car's own AI data (the car's data/ai.ini and the
// track's ai/ fast_lane + ai_hints). Those are part of the car and track mods; Apex never edits mod files, so a mod
// car that ships an over-aggressive ai.ini (brake hint set too late) can still lock up. The ceiling here removes
// the part Apex controls.
import type { SeriesId, TrackType } from './catalog'
import type { InstalledAcCar } from './grid'

/** Hard ceiling for every AI car, any class and track. */
export const AI_AGGRESSION_CAP = 40
/** Street, rally and hillclimb roads (and rallycross): bumpy braking zones, crests, short run-offs. */
export const ROAD_AGGRESSION_CAP = 28
/** Light, short-wheelbase or front-drive cars (the Clubman hot hatches): nose-dive under full brake lifts the rear. */
export const LIGHT_CAR_AGGRESSION_CAP = 22
/** Both at once (a 106 Rallye on a street road). */
export const LIGHT_CAR_ROAD_AGGRESSION_CAP = 18
/** Floor: never write 0, or the AI never defends or overtakes. */
export const AI_AGGRESSION_FLOOR = 5

export const ROAD_TRACK_TYPES: readonly TrackType[] = ['street', 'rally', 'hillclimb', 'rallycross']
/** Clubman series: front-drive hot hatches and small saloons. */
export const LIGHT_SERIES: readonly SeriesId[] = ['hothatch', 'vwclub']
/** AC folder names of short-wheelbase / front-heavy cars (stock and the common mods). */
export const LIGHT_CAR_PATTERN = /(peugeot_?10[56]|peugeot_?205|\b205|106|abarth|_500|fiat_?500|mini|cooper|polo|lupo|up_gti|golf_?mk?[12]|mk1_gti|mk2_gti|clio|saxo|twingo|corsa|fiesta|swift|civic_?ek|ek9|yaris|mito|beetle|gol\b|scirocco)/i

export interface AiBrakingContext { trackType?: TrackType | null; series?: SeriesId | null; car?: Pick<InstalledAcCar, 'id' | 'drivetrain' | 'weightKg' | 'specs'> | null; model?: string | null }

/** Why this car needs a gentler AI: front drive, light (≤ 1,150 kg), a Clubman series car or a known short-wheelbase model. */
export function brakeSensitiveCar(ctx: AiBrakingContext): { sensitive: boolean; reasons: string[] } {
  const reasons: string[] = []
  const id = (ctx.car?.id ?? ctx.model ?? '').toLowerCase()
  const dt = ctx.car?.drivetrain ?? ctx.car?.specs?.data?.drivetrain
  const kg = ctx.car?.weightKg ?? ctx.car?.specs?.data?.massKg ?? ctx.car?.specs?.ui?.weightKg
  if (dt === 'FWD') reasons.push('front-wheel drive (weight shifts onto the front under braking)')
  if (kg && kg <= 1150) reasons.push(`light car (${Math.round(kg)} kg)`)
  if (ctx.series && LIGHT_SERIES.includes(ctx.series)) reasons.push('Clubman hot hatch / small saloon class')
  if (id && LIGHT_CAR_PATTERN.test(id)) reasons.push('short-wheelbase model')
  return { sensitive: reasons.length > 0, reasons }
}

/** Highest AI_AGGRESSION Apex will write for this car on this track type, with the reasons. */
export function aiAggressionCap(ctx: AiBrakingContext = {}): { cap: number; reasons: string[] } {
  const road = !!ctx.trackType && ROAD_TRACK_TYPES.includes(ctx.trackType)
  const car = brakeSensitiveCar(ctx)
  const cap = road && car.sensitive ? LIGHT_CAR_ROAD_AGGRESSION_CAP : car.sensitive ? LIGHT_CAR_AGGRESSION_CAP : road ? ROAD_AGGRESSION_CAP : AI_AGGRESSION_CAP
  const reasons = [...(road ? [`${ctx.trackType} road (bumpy braking zones and crests)`] : []), ...car.reasons]
  return { cap, reasons }
}

/** The AI_AGGRESSION written to race.ini: the rival's rating, clamped to [floor, cap]. */
export function safeAiAggression(raw: number, ctx: AiBrakingContext = {}): number {
  const v = Number.isFinite(raw) ? Math.round(raw) : 0
  return Math.max(AI_AGGRESSION_FLOOR, Math.min(aiAggressionCap(ctx).cap, v))
}

/** One line for the briefing / grid panel. */
export function aiBrakingNote(ctx: AiBrakingContext = {}): string {
  const c = aiAggressionCap(ctx)
  return `AI braking: aggression capped at ${c.cap}/100${c.reasons.length ? ` (${c.reasons.join('; ')})` : ''} so the AI brakes progressively instead of stamping on the pedal and lifting the rear wheels.`
}
