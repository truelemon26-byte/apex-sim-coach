// The Challenges ladder (5 tiers, 34 stages) and the 12 programme gate tests. Stock content only:
// every track is a Legends card that ships with the listed sims; cars are matched by class so any
// equivalent car in that sim counts. AC and ACC are preferred (Liam drives AC).
import type { Challenge, Tier } from './schema'
import type { CarClass } from '../cars'
import type { SimId } from '../types'

const C = {
  brandsIndy: 'brands-indy-circuit-2003-present', brandsGp: 'brands-grand-prix-circuit-2003-present',
  silNational: 'silverstone-national-circuit-1997-present', silInt: 'silverstone-international-circuit-2010-present', silGp: 'silverstone-arena-grand-prix-circuit-2011-present',
  vallClub: 'vallelunga-club-circuit-1971-present', magione: 'magione-full-circuit-1994-present', rbrNational: 'redbullring-sudschleife-national-circuit-1996-present',
  rbrGp: 'redbullring-red-bull-ring-grand-prix-circuit-august-2016-2024', monza: 'monza-modern-grand-prix-circuit-2000-present', laguna: 'laguna-grand-prix-circuit-1996-present',
  imola: 'imola-grand-prix-circuit-2008-present', zandvoort: 'zandvoort-grand-prix-circuit-1999-2019', spa: 'spa-grand-prix-circuit-2007-present',
  nurGp: 'nurburgring-gp-strecke-2001-present', barcelona: 'barcelona-grand-prix-circuit-2007-2020-motorcycle-circuit-2016-2017', suzuka: 'suzuka-grand-prix-circuit-2003-present',
  mugello: 'mugello-grand-prix-circuit-1974-present', hungaroring: 'hungaroring-grand-prix-circuit-2003-present', bathurst: 'bathurst-full-circuit-1987-present',
  kyalami: 'kyalami-grand-prix-circuit-2015-present', zolder: 'zolder-grand-prix-circuit-2002-present', n24: 'nurburgring-24-hours-circuit-combined-gp-circuit-without-mercedes-arena-2002-pre',
  donington: 'donington-grand-prix-circuit-1986-present', oulton: 'oulton-international-circuit-2003-present', highlandsShort: 'highlands-short', watkins: 'watkins-grand-prix-circuit-with-inner-loop-chicane-1992-present',
  cota: 'cota-grand-prix-circuit-2012-present', misano: 'misano-grand-prix-circuit-2008-present'
}
const ROAD = { classes: ['road'] as CarClass[], label: 'Road car (e.g. MX-5, GT86)' }
const SPORT = { classes: ['road-sport'] as CarClass[], label: 'Track-day sports car' }
const GT4 = { classes: ['gt4'] as CarClass[], label: 'GT4' }
const GT3 = { classes: ['gt3'] as CarClass[], label: 'GT3' }
const FORMULA = { classes: ['formula'] as CarClass[], label: 'Formula car (modern, high downforce)' }
const XP: Record<Tier, number> = { rookie: 100, bronze: 150, silver: 250, gold: 400, pro: 600 }
const AC: SimId[] = ['ac']
const ACC: SimId[] = ['acc']
const BOTH: SimId[] = ['ac', 'acc']

type S = Omit<Challenge, 'kind' | 'prerequisites' | 'reward' | 'tier'> & { reward?: Partial<Challenge['reward']> }
const laps = (count: number, consecutive = true, mustBeValid = true) => ({ count, consecutive, mustBeValid })
const lapT = (lapMode: 'every' | 'best' | 'average' = 'every') => ({ method: 'record' as const, appliesTo: 'lap' as const, lapMode })
const totalT = { method: 'record' as const, appliesTo: 'total' as const }
const baseT = (lapMode: 'every' | 'best' | 'average' = 'best') => ({ method: 'baseline' as const, appliesTo: 'lap' as const, lapMode })
const noT = { method: 'none' as const, appliesTo: 'none' as const }

function tier(t: Tier, prev: string | null, list: S[], final: { badge: string; title: string }): Challenge[] {
  return list.map((s, i) => ({
    ...s, kind: 'stage' as const, tier: t,
    prerequisites: i === 0 ? (prev ? [prev] : []) : [list[i - 1].id],
    reward: { xp: XP[t] * (i === list.length - 1 ? 2 : 1), ...(i === list.length - 1 ? { badge: final.badge, title: final.title } : {}), ...s.reward }
  }))
}

const rookie = tier('rookie', null, [
  { id: 'r1-first-clean', title: 'First clean five', brief: 'Five valid laps in a row at Brands Hatch Indy. No time target — just stay inside the white lines.', sims: AC, track: { card: C.brandsIndy, type: 'flowing' }, car: ROAD, laps: laps(5), target: noT, weather: 'dry' },
  { id: 'r2-national-pace', title: 'National pace', brief: 'Three consecutive valid laps, each under the target, on Silverstone National.', sims: AC, track: { card: C.silNational, type: 'flowing' }, car: ROAD, laps: laps(3), target: lapT('every'), weather: 'dry' },
  { id: 'r3-club-rhythm', title: 'Club rhythm', brief: 'Five consecutive laps at Vallelunga Club, all within 1.5 s of each other.', sims: AC, track: { card: C.vallClub, type: 'flowing' }, car: ROAD, laps: laps(5), target: noT, consistencyS: 1.5, weather: 'dry' },
  { id: 'r4-magione-lap', title: 'Magione hot lap', brief: 'One valid lap of Magione under the target in a track-day car.', sims: AC, track: { card: C.magione, type: 'technical' }, car: SPORT, laps: laps(1, false), target: lapT('best'), weather: 'dry' },
  { id: 'r5-national-five', title: 'Red Bull Ring National five', brief: 'Five consecutive valid laps inside the total time limit.', sims: AC, track: { card: C.rbrNational, type: 'flowing' }, car: SPORT, laps: laps(5), target: totalT, weather: 'dry' },
  { id: 'r6-monza-ten', title: 'Monza ten', brief: 'Ten consecutive valid laps of Monza inside the time limit. An invalid lap resets the count.', sims: BOTH, track: { card: C.monza, type: 'flowing' }, car: SPORT, laps: laps(10), target: totalT, weather: 'dry' }
], { badge: 'Rookie graduate', title: 'Rookie' })

const bronze = tier('bronze', 'r6-monza-ten', [
  { id: 'b1-monza-gt4', title: 'Monza in a GT4', brief: 'One valid lap of Monza in a GT4 under the target.', sims: BOTH, track: { card: C.monza, type: 'flowing' }, car: GT4, laps: laps(1, false), target: lapT('best'), weather: 'dry' },
  { id: 'b2-monza-gt4-ten', title: 'Monza GT4 ten', brief: 'Ten consecutive valid laps of Monza in a GT4 inside the time limit.', sims: BOTH, track: { card: C.monza, type: 'flowing' }, car: GT4, laps: laps(10), target: totalT, weather: 'dry' },
  { id: 'b3-laguna-band', title: 'Laguna in the band', brief: 'Five consecutive valid laps at Laguna Seca, all within 1.0 s.', sims: BOTH, track: { card: C.laguna, type: 'technical' }, car: GT4, laps: laps(5), target: noT, consistencyS: 1.0, weather: 'dry' },
  { id: 'b4-brands-gp', title: 'Brands Hatch GP', brief: 'Best valid lap under the target on the full GP loop.', sims: BOTH, track: { card: C.brandsGp, type: 'technical' }, car: GT4, laps: laps(3, false), target: lapT('best'), weather: 'dry' },
  { id: 'b5-imola-five', title: 'Imola five', brief: 'Five consecutive valid laps, every one under the target.', sims: BOTH, track: { card: C.imola, type: 'technical' }, car: GT4, laps: laps(5), target: lapT('every'), weather: 'dry' },
  { id: 'b6-rbr-ten', title: 'Red Bull Ring ten', brief: 'Ten consecutive valid laps of the GP circuit inside the time limit.', sims: BOTH, track: { card: C.rbrGp, type: 'flowing' }, car: GT4, laps: laps(10), target: totalT, weather: 'dry' },
  { id: 'b7-zandvoort-band', title: 'Zandvoort dunes', brief: 'Eight consecutive valid laps within 1.0 s — narrow and unforgiving.', sims: BOTH, track: { card: C.zandvoort, type: 'technical' }, car: GT4, laps: laps(8), target: noT, consistencyS: 1.0, weather: 'dry' }
], { badge: 'Bronze licence', title: 'Club racer' })

const silver = tier('silver', 'b7-zandvoort-band', [
  { id: 's1-silverstone-gt3', title: 'Silverstone GT3', brief: 'One valid lap of the Silverstone GP circuit in a GT3 under the target.', sims: BOTH, track: { card: C.silGp, type: 'flowing' }, car: GT3, laps: laps(1, false), target: lapT('best'), weather: 'dry' },
  { id: 's2-spa-band', title: 'Spa in the band', brief: 'Five consecutive valid laps of Spa within 0.8 s.', sims: BOTH, track: { card: C.spa, type: 'technical' }, car: GT3, laps: laps(5), target: noT, consistencyS: 0.8, weather: 'dry' },
  { id: 's3-nurgp-ten', title: 'Nürburgring GP ten', brief: 'Ten consecutive valid laps inside the time limit.', sims: BOTH, track: { card: C.nurGp, type: 'technical' }, car: GT3, laps: laps(10), target: totalT, weather: 'dry' },
  { id: 's4-barcelona-changing', title: 'Barcelona, changing skies', brief: 'Six consecutive valid laps while the weather changes. Set dynamic weather in ACC; Apex checks the rain and grip channels.', sims: ACC, track: { card: C.barcelona, type: 'technical' }, car: GT3, laps: laps(6), target: noT, weather: 'changing' },
  { id: 's5-suzuka-lap', title: 'Suzuka', brief: 'One valid lap of Suzuka under the target.', sims: ACC, track: { card: C.suzuka, type: 'technical' }, car: GT3, laps: laps(1, false), target: lapT('best'), weather: 'dry' },
  { id: 's6-mugello-stint', title: 'Mugello 30-minute stint', brief: 'Drive 30 minutes without pitting, at most 1 invalid lap.', sims: AC, track: { card: C.mugello, type: 'flowing' }, car: GT3, laps: laps(1, false), target: noT, weather: 'dry', endurance: { minDurationMin: 30, maxInvalid: 1 }, rules: { noPitStop: true } },
  { id: 's7-hungaroring-fuel', title: 'Hungaroring fuel saver', brief: 'Drive 2 normal laps, then ten consecutive valid laps, every one under the target and each using at least 5% less fuel than your normal laps (lift and coast).', sims: ACC, track: { card: C.hungaroring, type: 'technical' }, car: GT3, laps: laps(10), target: lapT('every'), weather: 'dry', rules: { fuelSavePct: 5 } }
], { badge: 'Silver licence', title: 'GT driver' })

const gold = tier('gold', 's7-hungaroring-fuel', [
  { id: 'g1-bathurst-lap', title: 'The Mountain', brief: 'One valid lap of Mount Panorama under the target. The record is a GT3 lap, so the class factor is 1.', sims: ACC, track: { card: C.bathurst, type: 'street' }, car: GT3, laps: laps(1, false), target: lapT('best'), weather: 'dry' },
  { id: 'g2-bathurst-wet', title: 'Bathurst in the rain', brief: 'Five consecutive valid laps in the wet. Apex checks ACC’s rain intensity and grip status on every lap.', sims: ACC, track: { card: C.bathurst, type: 'street' }, car: GT3, laps: laps(5), target: noT, weather: 'wet' },
  { id: 'g3-silint-lap', title: 'Silverstone International', brief: 'Best valid lap under the target (record set by a GT3).', sims: AC, track: { card: C.silInt, type: 'technical' }, car: GT3, laps: laps(3, false), target: lapT('best'), weather: 'dry' },
  { id: 'g4-spa-wet-ten', title: 'Spa wet ten', brief: 'Ten consecutive valid laps of Spa in the wet.', sims: ACC, track: { card: C.spa, type: 'technical' }, car: GT3, laps: laps(10), target: noT, weather: 'wet' },
  { id: 'g5-kyalami-changing', title: 'Kyalami 30 minutes, changing', brief: '30 minutes with dynamic weather, at most 2 invalid laps.', sims: ACC, track: { card: C.kyalami, type: 'technical' }, car: GT3, laps: laps(1, false), target: noT, weather: 'changing', endurance: { minDurationMin: 30, maxInvalid: 2 } },
  { id: 'g6-oulton-band', title: 'Oulton Park', brief: 'Eight consecutive valid laps within 0.7 s on a narrow, bumpy parkland track.', sims: ACC, track: { card: C.oulton, type: 'street' }, car: GT3, laps: laps(8), target: noT, consistencyS: 0.7, weather: 'dry' },
  { id: 'g7-zolder-hour', title: 'Zolder one hour', brief: 'One hour with one mandatory pit stop, at most 3 invalid laps.', sims: ACC, track: { card: C.zolder, type: 'technical' }, car: GT3, laps: laps(1, false), target: noT, weather: 'any', endurance: { minDurationMin: 60, maxInvalid: 3 }, rules: { mandatoryPitStop: true } }
], { badge: 'Gold licence', title: 'Endurance racer' })

const pro = tier('pro', 'g7-zolder-hour', [
  { id: 'p1-monza-formula', title: 'Monza in a formula car', brief: 'One valid lap of Monza in a modern formula car under the target.', sims: AC, track: { card: C.monza, type: 'flowing' }, car: FORMULA, laps: laps(1, false), target: lapT('best'), weather: 'dry' },
  { id: 'p2-silverstone-formula-ten', title: 'Silverstone formula ten', brief: 'Ten consecutive valid laps inside the time limit.', sims: AC, track: { card: C.silGp, type: 'flowing' }, car: FORMULA, laps: laps(10), target: totalT, weather: 'dry' },
  { id: 'p3-spa-formula-band', title: 'Spa formula, 0.5 s band', brief: 'Five consecutive valid laps, every one under the target, within 0.5 s.', sims: AC, track: { card: C.spa, type: 'technical' }, car: FORMULA, laps: laps(5), target: lapT('every'), consistencyS: 0.5, weather: 'dry' },
  { id: 'p4-imola-formula', title: 'Imola formula', brief: 'Best valid lap under the target.', sims: AC, track: { card: C.imola, type: 'technical' }, car: FORMULA, laps: laps(3, false), target: lapT('best'), weather: 'dry' },
  { id: 'p5-n24-lap', title: 'Nordschleife 24h lap', brief: 'One valid lap of the 25 km 24-hour layout in a GT3 (record set by a GT3).', sims: BOTH, track: { card: C.n24, type: 'nordschleife' }, car: GT3, laps: laps(1, false), target: lapT('best'), weather: 'dry' },
  { id: 'p6-n24-three', title: 'Three on the Ring', brief: 'Three consecutive valid laps of the 24-hour layout, every one under the target.', sims: BOTH, track: { card: C.n24, type: 'nordschleife' }, car: GT3, laps: laps(3), target: lapT('every'), weather: 'dry' },
  { id: 'p7-n24-hour', title: 'Nürburgring hour, changing', brief: 'One hour on the 24-hour layout with dynamic weather and one pit stop, at most 2 invalid laps.', sims: ACC, track: { card: C.n24, type: 'nordschleife' }, car: GT3, laps: laps(1, false), target: noT, weather: 'changing', endurance: { minDurationMin: 60, maxInvalid: 2 }, rules: { mandatoryPitStop: true } }
], { badge: 'Pro licence', title: 'Pro' })

export const STAGES: Challenge[] = [...rookie, ...bronze, ...silver, ...gold, ...pro]

// ── Programme gate tests: passing month N's test unlocks month N+1.
type G = [month: number, title: string, brief: string, sims: SimId[], card: string, type: Challenge['track']['type'], car: Challenge['car'], l: Challenge['laps'], target: Challenge['target'], tierAs: Tier, extra?: Partial<Challenge>]
const GATES: G[] = [
  [1, 'Month 1 test: 10 clean laps', 'Ten consecutive valid laps at Brands Hatch Indy in a road car — the Month 1 milestone.', AC, C.brandsIndy, 'flowing', ROAD, laps(10), noT, 'rookie'],
  [2, 'Month 2 test: on the line', 'Five consecutive valid laps at Silverstone National within 1% of each other (≈0.6 s).', AC, C.silNational, 'flowing', ROAD, laps(5), noT, 'rookie', { consistencyS: 0.6 }],
  [3, 'Month 3 test: 1 lap of Monza', 'One valid lap of Monza in a GT4 under the target.', BOTH, C.monza, 'flowing', GT4, laps(1, false), lapT('best'), 'rookie'],
  [4, 'Month 4 test: Laguna rotation', 'One valid lap of Laguna Seca in a GT4 under the target.', BOTH, C.laguna, 'technical', GT4, laps(1, false), lapT('best'), 'bronze'],
  [5, 'Month 5 test: traction', 'Three consecutive valid laps of the Red Bull Ring, each under the target.', BOTH, C.rbrGp, 'flowing', GT4, laps(3), lapT('every'), 'bronze'],
  [6, 'Month 6 test: car control', 'One valid lap of the Nürburgring GP circuit in a GT3 under the target.', BOTH, C.nurGp, 'technical', GT3, laps(1, false), lapT('best'), 'silver'],
  [7, 'Month 7 test: race distance', 'Five consecutive valid laps of Spa, each under the target.', BOTH, C.spa, 'technical', GT3, laps(5), lapT('every'), 'silver'],
  [8, 'Month 8 test: data lap', 'One valid lap of Imola in a GT3 under the target.', BOTH, C.imola, 'technical', GT3, laps(1, false), lapT('best'), 'silver'],
  [9, 'Month 9 test: the stint', 'Twenty consecutive valid laps of Silverstone GP within 0.8% (≈1.0 s).', BOTH, C.silGp, 'flowing', GT3, laps(20), noT, 'silver', { consistencyS: 1.0 }],
  [10, 'Month 10 test: endurance', '30 minutes at Bathurst with changing weather, at most 2 invalid laps.', ACC, C.bathurst, 'street', GT3, laps(1, false), noT, 'gold', { weather: 'changing', endurance: { minDurationMin: 30, maxInvalid: 2 } }],
  [11, 'Month 11 test: pressure lap', 'One valid lap of Monza in a formula car under the target.', AC, C.monza, 'flowing', FORMULA, laps(1, false), lapT('best'), 'gold'],
  [12, 'Month 12 test: the Ring', 'One valid lap of the Nürburgring 24-hour layout in a GT3 under the target.', BOTH, C.n24, 'nordschleife', GT3, laps(1, false), lapT('best'), 'pro']
]
export const GATE_TESTS: Challenge[] = GATES.map(([month, title, brief, sims, card, type, car, l, target, tierAs, extra], i) => ({
  id: `gate-m${month}`, kind: 'gate', month, title, brief, sims, track: { card, type }, car, laps: l, target, tier: tierAs, weather: 'dry',
  prerequisites: i ? [`gate-m${month - 1}`] : [], reward: { xp: 300, badge: `Month ${month} passed`, unlocks: month < 12 ? [`Programme month ${month + 1}`] : ['Programme complete'] }, ...extra
}))

export const ALL_CHALLENGES: Challenge[] = [...STAGES, ...GATE_TESTS]
export const challengeById = (id: string) => ALL_CHALLENGES.find((c) => c.id === id)
