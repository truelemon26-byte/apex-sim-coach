// v1.5.4 AI braking fix, re-tuned in v1.5.5.
//
// 1.5.4 (request: "AI braking was too severe causing the back wheels to come off the floor") hard-capped the
// AI_AGGRESSION Apex writes into race.ini at 18-40 and floored it at 5. Smokey drove 1.5.4 in the Peugeot 106 Rallye
// (dj_peugeot_106_rallye_s2_1996) at wales_uk on 12 Dec 2026 and reported (1.5.5 request): "the Ai … only seemed to be
// breaking extra sharp causing the rear wheels to lift. the Ai could do with being less cautious less aggresive when
// breaking and faster in the corners." His qualifying race.ini had AI_AGGRESSION 5-22 on every car.
//
// What was found (1.5.5):
//  • The sharp braking is the car, not race.ini. The 106's own data.acd (decrypted read-only for the diagnosis) has
//    ai.ini BRAKE_HINT=1.00 (the AI plans every stop on 100% of the car's brake torque), brakes.ini MAX_TORQUE=1455 Nm
//    with no ABS (electronics.ini ABS PRESENT=0), suspensions.ini CG_LOCATION=0.670 (67% of 943 kg on the front axle)
//    and WHEELBASE=2.387 m. A full-pedal stop in a short, nose-heavy car with no ABS pitches it onto the front wheels
//    and the ~310 kg left on the rear axle comes off the road. The fix for that lives in the car's ai.ini
//    (BRAKE_HINT, TYRES HINT); see RELEASE-NOTES-1.5.5.md for the patch applied to Smokey's install (backed up).
//  • The "cautious" part is Apex's: AC's AI_AGGRESSION is the AI's racecraft (how hard it attacks a corner with cars
//    around it, how close it follows, how much it lifts to avoid contact). At 5-22 the AI backs out of every corner it
//    shares and brakes again whenever it closes on a car, which reads as hesitant and adds sudden extra stops.
//
// 1.5.5 therefore maps each rival's rating into a confident band instead of clamping it to a low ceiling: the floor is
// 25 (no AI that backs off for everything), the ceiling per car / track type stays below the "divebomb" range, and the
// rivals keep their order (a 90-aggression rival is still more aggressive than a 20 one). AI_LEVEL (pace) is never
// reduced for braking reasons.
import type { SeriesId, TrackType } from './catalog'
import type { InstalledAcCar } from './grid'

/** Hard ceiling for every AI car, any class and track. */
export const AI_AGGRESSION_CAP = 55
/** Street, rally and hillclimb roads (and rallycross): bumpy braking zones, crests, short run-offs. */
export const ROAD_AGGRESSION_CAP = 50
/** Light, short-wheelbase or front-drive cars (the Clubman hot hatches). */
export const LIGHT_CAR_AGGRESSION_CAP = 48
/** Both at once (a 106 Rallye on a street road). */
export const LIGHT_CAR_ROAD_AGGRESSION_CAP = 44
/** v1.5.5 floor: below this the AI lifts and brakes for every car near it (the "too cautious" AI of 1.5.4). */
export const AI_AGGRESSION_FLOOR = 25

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
export function aiAggressionCap(ctx: AiBrakingContext = {}): { cap: number; floor: number; reasons: string[] } {
  const road = !!ctx.trackType && ROAD_TRACK_TYPES.includes(ctx.trackType)
  const car = brakeSensitiveCar(ctx)
  const cap = road && car.sensitive ? LIGHT_CAR_ROAD_AGGRESSION_CAP : car.sensitive ? LIGHT_CAR_AGGRESSION_CAP : road ? ROAD_AGGRESSION_CAP : AI_AGGRESSION_CAP
  const reasons = [...(road ? [`${ctx.trackType} road (bumpy braking zones and crests)`] : []), ...car.reasons]
  return { cap, floor: AI_AGGRESSION_FLOOR, reasons }
}

/**
 * The AI_AGGRESSION written to race.ini. v1.5.5: the rival's rating (0..100) is mapped linearly into
 * [AI_AGGRESSION_FLOOR, cap] so every AI races with confidence and the field keeps its spread.
 */
export function safeAiAggression(raw: number, ctx: AiBrakingContext = {}): number {
  const v = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 0
  const { cap, floor } = aiAggressionCap(ctx)
  return Math.round(floor + (v / 100) * (cap - floor))
}

/** One line for the briefing / grid panel. */
export function aiBrakingNote(ctx: AiBrakingContext = {}): string {
  const c = aiAggressionCap(ctx)
  return `AI racecraft: aggression ${c.floor}-${c.cap}/100${c.reasons.length ? ` (${c.reasons.join('; ')})` : ''}: confident in the corners, never backing off for every car, never dive-bombing. Braking force comes from the car's own ai.ini.`
}
