// v1.5.5 upgrade stages = car performance, not AI strength (request: "When upgrading to stage 2 and 3 dont increase Ai
// remove the Ai increae option instead increase car performance BHP and match Ai cars to the same specs.")
//
// How the power gain is made real in Assetto Corsa. AC's race.ini gives every car (player [CAR_0] and each AI [CAR_n])
// a RESTRICTOR (0-100, % of power taken away; AcTools Game.Properties.cs SetBots) and a BALLAST (kg). Nothing in
// race.ini can add power above the car's own engine.ini, and Apex never edits car physics files. So the upgrade tree
// is a power ladder built on RESTRICTOR: a Street-spec car runs with the intake restricted, each stage opens it up,
// and Stage 3 (Race) is the car's full, unrestricted engine.
//
//   Street 12%  →  Stage 1 8%  →  Stage 2 4%  →  Stage 3 (Race) 0%      (103 bhp 106 Rallye: 91 → 95 → 99 → 103 bhp)
//
// The same stage restrictor goes on every car in the field, so the AI always races the same spec as the player
// ("match Ai cars to the same specs"); the v1.5.2 fair-grid trim (ballast / ≤12% restrictor on faster AI models) is
// applied on top, multiplicatively. AI_LEVEL no longer moves with the stage at all.
//
// Where a car has its own Kunos stage folder (e.g. a "_s1" / race variant with tuned ui_car.json bhp), that folder
// already carries the stage's power: the ladder is then off (0%) for everybody and AI cars of the same family are
// moved to the same stage folder (careerLaunch.ts stageModelMapper).
//
// The bhp shown is the car's ui_car.json bhp × (1 − restrictor), the same power model the fair-grid index uses
// (balance.ts / perf.ts treat RESTRICTOR as % power).
import { STAGES, type Stage } from './catalog'

/** RESTRICTOR (%) every car in the field runs at each upgrade stage. */
export const STAGE_RESTRICTOR: Record<Stage, number> = { street: 12, stage1: 8, stage2: 4, race: 0 }

/** The restrictor for the field at this stage. A real stage-variant car folder (or a one-make cup) runs unrestricted. */
export function stageRestrictorFor(stage: Stage | null | undefined, o: { variantUsed?: boolean; oneMake?: boolean } = {}): number {
  if (o.oneMake || o.variantUsed) return 0
  return STAGE_RESTRICTOR[stage ?? 'street'] ?? 0
}

/** Several restrictors on one car (stage ladder, fair-grid trim, damage): power left = Π(1 − r). Result in %, 0..100. */
export function combineRestrictor(...pcts: (number | null | undefined)[]): number {
  let left = 1
  for (const p of pcts) { const v = Math.max(0, Math.min(100, Number(p) || 0)); left *= 1 - v / 100 }
  return Math.max(0, Math.min(100, Math.round((1 - left) * 100)))
}

export interface StagePower { stage: Stage; restrictorPct: number; bhp: number | null; gainVsStreetPct: number; gainVsPrevPct: number }

/** Power at a stage for a car with `stockBhp` (ui_car.json). null bhp when the car's power isn't known. */
export function stagePower(stockBhp: number | null | undefined, stage: Stage, o: { variantUsed?: boolean } = {}): StagePower {
  const r = stageRestrictorFor(stage, o)
  const base = stageRestrictorFor('street', o)
  const i = STAGES.indexOf(stage)
  const prev = i > 0 ? stageRestrictorFor(STAGES[i - 1], o) : r
  const pct = (a: number, b: number) => +((((1 - a / 100) / (1 - b / 100)) - 1) * 100).toFixed(1)
  const bhp = stockBhp && stockBhp > 0 ? Math.round(stockBhp * (1 - r / 100)) : null
  return { stage, restrictorPct: r, bhp, gainVsStreetPct: pct(r, base), gainVsPrevPct: pct(r, prev) }
}

/** The briefing / grid line for a stage. */
export function stageSpecNote(stage: Stage, o: { variantUsed?: boolean; stockBhp?: number | null; label?: string } = {}): string {
  const p = stagePower(o.stockBhp ?? null, stage, o)
  if (o.variantUsed) return `${o.label ?? stage} spec: the car's own Assetto Corsa stage folder carries the power; AI cars of the same family run the same folder. AI strength is not changed by upgrades.`
  return `${o.label ?? stage} spec: every car in the field, yours and the AI's, runs RESTRICTOR ${p.restrictorPct}%${p.bhp ? ` (≈${p.bhp} bhp on your car)` : ''}. Upgrades add power; AI strength is not changed by upgrades.`
}
