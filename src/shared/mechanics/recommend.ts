// Setup recommendations per track + car. Output is worded as starting-point directions with a
// reason. Exact values appear ONLY where a sim maker publishes a target (CITATIONS) — everything
// else is a direction ("a step softer", "more rear wing") so there is no fake precision.
import type { CarClass, CarEntry, Drivetrain } from '../cars'
import type { LegendCard, LegendOutline } from '../legends/types'
import type { Finding } from '../coach/engine'
import type { Session, SimId } from '../types'
import type { CornerBreakdown, TrackBreakdown } from '../tracklib/breakdown'

export interface Citation { title: string; url: string; quote: string }
export const CITATIONS = {
  accPressures: {
    title: 'ACC v1.9 physics notes (Kunos Simulazioni)',
    url: 'https://assettocorsa.gg/wp-content/uploads/ACCv19-physics_notes.pdf',
    quote: 'Pressure range: 26psi-27psi · 70°C-100°C core · avoid more than 15°C difference between outside and inside temperature'
  }
} satisfies Record<string, Citation>

// ---------------------------------------------------------------- track profile

export interface TrackProfile {
  source: 'telemetry' | 'ai-line' | 'model' | 'outline' | 'none'
  sourceNote: string
  lengthM?: number
  corners: { hairpin: number; slow: number; medium: number; fast: number }
  longestStraightM?: number
  straightShare?: number      // 0..1 of lap distance on straights / full throttle
  traits: { bumpy?: boolean; kerbs?: boolean; elevation?: boolean; street?: boolean }
  traitNotes: string[]
}

/** Qualitative, widely documented character of well-known venues (Apex track notes). */
const VENUE_TRAITS: Record<string, { bumpy?: boolean; kerbs?: boolean; elevation?: boolean; note: string }> = {
  spa: { elevation: true, note: 'Big elevation change (Eau Rouge/Raidillon) and long full-throttle sections.' },
  bathurst: { elevation: true, kerbs: true, note: 'Steep climb and drop across the mountain with walls close by.' },
  laguna: { elevation: true, note: 'Large elevation change, including the Corkscrew drop.' },
  brands: { elevation: true, note: 'Undulating — Paddock Hill Bend drops away sharply on entry.' },
  nurburgring: { bumpy: true, elevation: true, note: 'The Nordschleife is bumpy with big elevation change; the GP circuit is smoother.' },
  sebring: { bumpy: true, note: 'Famously bumpy old concrete runway sections.' },
  monza: { kerbs: true, note: 'Low-downforce circuit; the chicanes are attacked over the kerbs.' },
  redbullring: { kerbs: true, elevation: true, note: 'Steep uphill to T3 and aggressive kerbs.' },
  zandvoort: { elevation: true, kerbs: true, note: 'Banked corners, dunes and tight, narrow sections.' },
  imola: { kerbs: true, elevation: true, note: 'Chicanes taken over high kerbs; hilly.' },
  cota: { elevation: true, bumpy: true, note: 'Steep climb to T1; surface is known to be bumpy.' },
  interlagos: { elevation: true, bumpy: true, note: 'Bowl-shaped with elevation change and a bumpy surface.' },
  mugello: { elevation: true, note: 'Flowing, fast and hilly.' },
  longbeach: { bumpy: true, note: 'Street circuit — bumps and walls.' },
  monaco: { bumpy: true, note: 'Street circuit — bumps, walls and very slow corners.' },
  baku: { bumpy: true, note: 'Street circuit with a very long flat-out section.' },
  singapore: { bumpy: true, note: 'Street circuit — bumpy, many slow corners.' },
  cadwell: { elevation: true, bumpy: true, note: 'Narrow, bumpy and hilly (the Mountain).' },
  oulton: { elevation: true, note: 'Undulating parkland circuit.' },
  watkins: { elevation: true, note: 'Rolling, fast circuit.' },
  roadatlanta: { elevation: true, note: 'Big elevation changes, including the esses and the drop to turn 10.' },
  mosport: { elevation: true, note: 'Fast and undulating.' },
  phillipisland: { elevation: true, note: 'Fast, flowing, with elevation changes by the sea.' },
  suzuka: { elevation: true, note: 'Figure-of-eight with elevation change and the fast Esses.' }
}

function parsePath(d: string): [number, number][] {
  const out: [number, number][] = []
  const re = /[ML]\s*(-?[\d.]+)[ ,](-?[\d.]+)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(d))) out.push([+m[1], +m[2]])
  return out
}

/** Corner/straight mix from an outline polyline (OSM geometry): radius classes over a closed loop. */
export function profileFromOutline(o: LegendOutline): Omit<TrackProfile, 'traits' | 'traitNotes'> {
  const pts = parsePath(o.path)
  let units = 0
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; units += Math.hypot(b[0] - a[0], b[1] - a[1]) }
  const scale = o.lengthM / Math.max(1, units)
  // resample every 5 m
  const step = 5, X: number[] = [], Y: number[] = []
  let acc = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    const seg = Math.hypot(b[0] - a[0], b[1] - a[1]) * scale
    while (acc <= seg) { const f = seg ? acc / seg : 0; X.push((a[0] + (b[0] - a[0]) * f) * scale); Y.push((a[1] + (b[1] - a[1]) * f) * scale); acc += step }
    acc -= seg
  }
  const N = X.length
  // heading per 5 m step, curvature = heading change per metre, smoothed over ±25 m
  const H: number[] = []
  for (let k = 0; k < N; k++) { const j = (k + 1) % N; H.push(Math.atan2(Y[j] - Y[k], X[j] - X[k])) }
  const raw: number[] = []
  for (let k = 0; k < N; k++) { let d = H[(k + 1) % N] - H[k]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; raw.push(d / step) }
  const sw = 5
  const K: number[] = raw.map((_, k) => { let a = 0; for (let o = -sw; o <= sw; o++) a += raw[(k + o + N) % N]; return a / (2 * sw + 1) })
  const STRAIGHT_K = 1 / 300
  const isC = K.map((k) => Math.abs(k) > STRAIGHT_K)
  let start = isC.findIndex((c) => !c)
  if (start < 0) start = 0
  // collect corner runs (indexes relative to start)
  type Run = { a: number; b: number }
  const runs: Run[] = []
  for (let n = 0; n < N; n++) {
    const c = isC[(start + n) % N]
    if (c) { const last = runs[runs.length - 1]; if (last && last.b === n - 1) last.b = n; else runs.push({ a: n, b: n }) }
  }
  // merge runs with a gap under 40 m that turn the same way
  const sgn = (r: Run) => Math.sign(Array.from({ length: r.b - r.a + 1 }, (_, i) => K[(start + r.a + i) % N]).reduce((x, y) => x + y, 0))
  const merged: Run[] = []
  for (const r of runs) { const last = merged[merged.length - 1]; if (last && (r.a - last.b) * step < 40 && sgn(last) === sgn(r)) last.b = r.b; else merged.push({ ...r }) }
  const corners = { hairpin: 0, slow: 0, medium: 0, fast: 0 }
  const kept: Run[] = []
  for (const r of merged) {
    let ang = 0, maxK = 0
    for (let n = r.a; n <= r.b; n++) { const k = K[(start + n) % N]; ang += k * step; maxK = Math.max(maxK, Math.abs(k)) }
    if (Math.abs(ang) < (25 * Math.PI) / 180) continue
    kept.push(r)
    const minR = 1 / maxK
    if (minR < 30) corners.hairpin++; else if (minR < 70) corners.slow++; else if (minR < 150) corners.medium++; else corners.fast++
  }
  let longest = 0, cornerLen = 0
  for (let i = 0; i < kept.length; i++) {
    const r = kept[i], nx = kept[(i + 1) % kept.length]
    cornerLen += (r.b - r.a + 1) * step
    const gap = i + 1 < kept.length ? (nx.a - r.b - 1) * step : (N - r.b - 1 + nx.a) * step
    longest = Math.max(longest, gap)
  }
  if (!kept.length) longest = N * step
  const straightTotal = N * step - cornerLen
  return { source: 'outline', sourceNote: 'Corner mix measured from the circuit outline (© OpenStreetMap contributors).', lengthM: o.lengthM, corners, longestStraightM: Math.round(longest), straightShare: straightTotal / (N * step) }
}

export function profileFromBreakdown(b: TrackBreakdown): Omit<TrackProfile, 'traits' | 'traitNotes'> | null {
  if (!b.corners.length) return null
  const corners = { hairpin: 0, slow: 0, medium: 0, fast: 0 }
  for (const c of b.corners as CornerBreakdown[]) {
    if (c.type === 'hairpin') corners.hairpin++
    else if (c.type === 'slow') corners.slow++
    else if (c.type === 'medium') corners.medium++
    else corners.fast++
  }
  const source = b.provenance === 'measured' ? 'telemetry' : b.provenance === 'ai-line' ? 'ai-line' : 'model'
  return {
    source, sourceNote: b.provenanceNote || 'From the track breakdown', lengthM: b.length, corners,
    longestStraightM: Math.round(Math.max(0, ...b.corners.map((c) => c.nextStraight))),
    straightShare: b.stats ? b.stats.fullThrottlePct / 100 : undefined
  }
}

export function buildProfile(opts: { breakdown?: TrackBreakdown | null; card?: LegendCard | null; outline?: LegendOutline | null }): TrackProfile {
  const fromB = opts.breakdown ? profileFromBreakdown(opts.breakdown) : null
  const base = fromB ?? (opts.outline ? profileFromOutline(opts.outline) : null)
  const traits: TrackProfile['traits'] = {}
  const traitNotes: string[] = []
  const v = opts.card ? VENUE_TRAITS[opts.card.venue] : undefined
  if (v) { traits.bumpy = v.bumpy; traits.kerbs = v.kerbs; traits.elevation = v.elevation; traitNotes.push(v.note) }
  if (opts.card?.kind === 'street') { traits.street = true; traits.bumpy = true; if (!v) traitNotes.push('Street circuit — expect bumps and walls.') }
  return base ? { ...base, traits, traitNotes }
    : { source: 'none', sourceNote: 'No line data for this track yet — drive a few laps (or add an AI line) for track-specific advice.', corners: { hairpin: 0, slow: 0, medium: 0, fast: 0 }, traits, traitNotes }
}

export type Downforce = 'low' | 'medium' | 'high' | 'unknown'
export function downforceDemand(p: TrackProfile): Downforce {
  if (p.source === 'none' || p.longestStraightM === undefined) return 'unknown'
  const total = p.corners.hairpin + p.corners.slow + p.corners.medium + p.corners.fast
  if (!total) return 'unknown'
  const perKm = total / ((p.lengthM ?? 4000) / 1000)
  if (p.longestStraightM > 1100 && perKm < 2.5 && total < 40) return 'low'
  if (p.longestStraightM < 800 && perKm >= 2.6) return 'high'
  return 'medium'
}

// ---------------------------------------------------------------- car

const AERO: Set<CarClass> = new Set(['hypercar', 'lmp2', 'lmp3', 'gte', 'gt3', 'gt2', 'formula', 'indycar', 'formula-junior', 'gt4', 'cup', 'tcr', 'touring'])
const HAS_ABS_TC: Set<CarClass> = new Set(['gt3', 'gt4', 'gt2', 'gte', 'cup', 'tcr', 'road', 'road-sport', 'hypercar', 'lmp3'])
export const hasAdjustableAero = (c: CarClass) => AERO.has(c)
export const hasDriverAids = (c: CarClass) => HAS_ABS_TC.has(c)

// ---------------------------------------------------------------- personal evidence

export interface PersonalEvidence {
  sessions: number
  laps: number
  lockups: number          // corners with a lock-up finding
  wheelspin: number
  gear: number
  carControl: number
  lockCorners: string[]
  spinCorners: string[]
  fuelPerLap?: number
  tyreTemps?: [number, number, number, number]
}

export function personalEvidence(sessions: Session[], findingsBySession: Finding[][]): PersonalEvidence | null {
  if (!sessions.length) return null
  const all = findingsBySession.flat()
  const fuel: number[] = [], temps: [number, number, number, number][] = []
  let laps = 0
  for (const s of sessions) for (const l of s.laps) {
    if (!l.valid) continue
    laps++
    if (l.fuelUsed && l.fuelUsed > 0) fuel.push(l.fuelUsed)
    if (l.tyreTempAvg && l.tyreTempAvg.every((t) => t > 0)) temps.push(l.tyreTempAvg)
  }
  const corners = (cat: string) => [...new Set(all.filter((f) => f.category === cat && f.corner).map((f) => f.corner!))]
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
  return {
    sessions: sessions.length, laps,
    lockups: all.filter((f) => f.category === 'lockup').length,
    wheelspin: all.filter((f) => f.category === 'wheelspin').length,
    gear: all.filter((f) => f.category === 'gear').length,
    carControl: all.filter((f) => f.category === 'car-control').length,
    lockCorners: corners('lockup'), spinCorners: corners('wheelspin'),
    fuelPerLap: fuel.length >= 2 ? avg(fuel) : undefined,
    tyreTemps: temps.length ? ([0, 1, 2, 3].map((i) => avg(temps.map((t) => t[i]))) as [number, number, number, number]) : undefined
  }
}

// ---------------------------------------------------------------- recommendations

export interface Recommendation {
  system: string           // MechSystem id
  title: string
  direction: string
  reason: string
  exact?: { value: string; citation: Citation }
  personal?: boolean
  priority: 1 | 2 | 3      // 1 = do first
}

export interface SetupAdvice {
  headline: string
  profileSummary: string[]
  downforce: Downforce
  items: Recommendation[]
  speech: string
  caveat: string
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`

export function recommendSetup(input: {
  sim: SimId
  car: Pick<CarEntry, 'name' | 'class' | 'drivetrain'>
  trackName: string
  profile: TrackProfile
  personal?: PersonalEvidence | null
  beginner?: boolean
}): SetupAdvice {
  const { sim, car, profile: p, personal } = input
  const cls = car.class
  const dt: Drivetrain | undefined = car.drivetrain
  const df = downforceDemand(p)
  const total = p.corners.hairpin + p.corners.slow + p.corners.medium + p.corners.fast
  const slowShare = total ? (p.corners.hairpin + p.corners.slow) / total : 0
  const items: Recommendation[] = []
  const add = (r: Recommendation) => items.push(r)
  const aero = hasAdjustableAero(cls)
  const aids = hasDriverAids(cls)

  // 1) tyre pressures — the foundation
  if (sim === 'acc') {
    add({ system: 'tyre-pressures', priority: 1, title: 'Tyre pressures', direction: 'Set cold pressures so the slicks run 26.0–27.0 psi hot after 3–4 laps.', reason: 'Kunos publishes this window for ACC dry tyres; outside it the tyre gives less grip and balance changes won\'t behave.', exact: { value: '26.0–27.0 psi (hot, dry slicks)', citation: CITATIONS.accPressures } })
    add({ system: 'tyre-temps', priority: 2, title: 'Tyre temperatures', direction: 'Keep core temperatures in the published 70–100 °C range and the outside-to-inside spread under 15 °C (adjust camber if it\'s more).', reason: 'Published by Kunos in the ACC v1.9 physics notes.', exact: { value: '70–100 °C core; < 15 °C outside/inside spread', citation: CITATIONS.accPressures } })
  } else if (sim !== 'gt7') {
    add({ system: 'tyre-pressures', priority: 1, title: 'Tyre pressures', direction: 'Get hot pressures into the window the sim indicates for this tyre (check after 3–4 timed laps) before changing anything else.', reason: 'Apex has no published pressure target for this car in this sim, so use the in-game window — balance changes only make sense once pressures are right.' })
  }

  // 2) aero level from the track's corner/straight mix
  if (aero && df !== 'unknown') {
    const straight = p.longestStraightM ? `${(p.longestStraightM / 1000).toFixed(1)} km longest straight` : 'long straights'
    if (df === 'low') add({ system: 'wing', priority: 1, title: 'Aero level', direction: 'Run low downforce: take rear wing off from your baseline and trim the splitter to keep the balance.', reason: `The ${straight} and few fast corners reward top speed over cornering grip.` })
    else if (df === 'high') add({ system: 'wing', priority: 1, title: 'Aero level', direction: 'Run high downforce: add rear wing and match it with front splitter/wing.', reason: `Short straights (${straight}) and ${plural(total, 'corner')} mean time is made in the corners.` })
    else add({ system: 'wing', priority: 2, title: 'Aero level', direction: 'Start with a medium wing from the default setup and adjust for balance, not level.', reason: 'The lap is a mix of straights and corners — no extreme pays off.' })
  } else if (aero) {
    add({ system: 'wing', priority: 3, title: 'Aero level', direction: 'Start from the default wing until Apex knows the track layout (drive a few laps).', reason: 'No corner/straight data yet for this track.' })
  }

  // 3) brake bias + pressure
  const heavyStops = p.corners.hairpin + (p.longestStraightM && p.longestStraightM > 900 ? 1 : 0)
  if (cls !== 'kart') {
    if (heavyStops >= 2) add({ system: 'brake-bias', priority: 2, title: 'Brake bias', direction: 'Start at the default bias; if the car is nervous into the big stops, move forward 0.5–1%.', reason: `${plural(p.corners.hairpin, 'hairpin')} after fast sections mean heavy stops where rear stability matters most.` })
    else if (slowShare < 0.3 && total) add({ system: 'brake-bias', priority: 3, title: 'Brake bias', direction: 'Start at the default bias; a touch rearward (0.5%) can help rotation into the medium/fast corners.', reason: 'Few heavy stops, so you can trade a little stability for turn-in.' })
    else add({ system: 'brake-bias', priority: 3, title: 'Brake bias', direction: 'Start at the default bias and change it in 0.5–1% steps based on which axle locks first.', reason: 'Bias is car-specific — the lock-up pattern tells you which way to go.' })
  }

  // 4) traction / diff for slow corners
  if (slowShare >= 0.6 && total) {
    if (aids) add({ system: 'traction-control', priority: 2, title: 'Traction control', direction: input.beginner ? 'Start a step higher than default TC and come down as exits get cleaner.' : 'Default TC; one step up if exits from the slow corners snap.', reason: `${plural(p.corners.hairpin + p.corners.slow, 'slow corner')} — traction out of them decides the lap.` })
    add({ system: 'differential', priority: 2, title: 'Differential', direction: dt === 'FWD' ? 'More power-side locking (or preload) to stop the inside front spinning.' : 'A little more power locking for exit traction; reduce coast locking if the car won\'t rotate into the hairpins.', reason: 'Slow corners load one driven wheel much more than the other on exit.' })
    add({ system: 'arb', priority: 3, title: 'Anti-roll bars', direction: dt === 'FWD' ? 'Stiffer rear bar to help the car rotate.' : 'Softer rear bar for slow-corner traction (stiffen the front a click if that brings understeer).', reason: 'Roll stiffness at the driven axle reduces traction out of slow corners.' })
  } else if (total) {
    add({ system: 'arb', priority: 3, title: 'Anti-roll bars', direction: 'Stiffer bars than default suit the fast changes of direction; keep the balance neutral.', reason: 'Medium/fast corners reward a car that responds quickly and stays flat.' })
    if (dt !== 'FWD') add({ system: 'differential', priority: 3, title: 'Differential', direction: 'A little more preload/coast for high-speed stability.', reason: 'More medium/fast corners than slow ones.' })
  }

  // 5) ride height, springs, dampers for bumps/kerbs
  if (p.traits.bumpy || p.traits.kerbs) {
    add({ system: 'ride-height', priority: 2, title: 'Ride height', direction: 'A couple of clicks higher than your smooth-track setup.', reason: p.traits.bumpy ? 'Bumpy surface — bottoming costs grip and can damage the car.' : 'You\'ll be riding kerbs — avoid grounding the floor.' })
    add({ system: 'dampers', priority: 3, title: 'Dampers', direction: 'Soften fast bump (and fast rebound) a step.', reason: 'Fast damping handles kerb and bump strikes without unsettling the car.' })
  } else if (aero && df !== 'low' && df !== 'unknown') {
    add({ system: 'ride-height', priority: 3, title: 'Ride height & rake', direction: 'Run as low as the car allows without bottoming; add rake if fast corners understeer.', reason: 'Smooth track — a lower car makes more downforce.' })
  }
  if (p.traits.elevation) add({ system: 'springs', priority: 3, title: 'Springs', direction: 'Avoid going too soft — keep enough stiffness for the compressions.', reason: 'Elevation changes load the suspension hard at the bottom of dips.' })

  // 6) gearing
  if (p.longestStraightM && p.longestStraightM > 600) {
    add({ system: 'gearing', priority: sim === 'acc' ? 3 : 2, title: 'Gearing', direction: sim === 'acc' ? 'Ratios are fixed in ACC — use top speed at the end of the longest straight to judge your wing level instead.' : 'Lengthen or shorten final drive so you only touch the limiter just before braking at the end of the longest straight.', reason: `Longest straight ≈ ${(p.longestStraightM / 1000).toFixed(1)} km (measured from ${p.source === 'outline' ? 'the outline' : 'the line data'}).` })
  }

  // 7) camber (non-ACC — ACC already has the published spread)
  if (sim !== 'acc' && sim !== 'gt7' && total) add({ system: 'camber', priority: 3, title: 'Camber', direction: p.corners.fast + p.corners.medium > p.corners.slow + p.corners.hairpin ? 'Keep a healthy negative front camber for the long corners; check the inside/outside temperature spread.' : 'Slightly less negative camber than a high-speed track — more braking and traction grip.', reason: 'Camber trades cornering grip for straight-line braking/traction.' })

  // ---- personalised from telemetry on this track + car
  if (personal && personal.laps > 0) {
    if (personal.lockups > 0) add({ system: aids ? 'abs' : 'brake-bias', personal: true, priority: 1, title: 'Your lock-ups', direction: aids ? 'Raise ABS a step, and move bias 1–2% rearward if it\'s the fronts.' : 'Move bias 1–2% rearward (if fronts lock) or reduce brake pressure a little.', reason: `Your telemetry shows lock-ups at ${personal.lockCorners.slice(0, 3).join(', ') || 'several corners'} across ${plural(personal.sessions, 'session')}.` })
    if (personal.wheelspin > 0) add({ system: aids ? 'traction-control' : 'differential', personal: true, priority: 1, title: 'Your wheelspin', direction: aids ? 'One step more TC, or a smoother engine map on exits.' : 'More power-side diff locking, and a softer rear ARB.', reason: `Wheelspin recorded out of ${personal.spinCorners.slice(0, 3).join(', ') || 'slow corners'}.` })
    if (personal.carControl > 1) add({ system: 'toe', personal: true, priority: 2, title: 'Stability', direction: 'Add a little rear toe-in (or stiffen the front ARB a click) for a calmer rear.', reason: 'Your steering traces show repeated corrections — the rear is moving around.' })
    if (personal.tyreTemps) {
      const [fl, fr, rl, rr] = personal.tyreTemps
      const f = (fl + fr) / 2, r = (rl + rr) / 2
      if (Math.abs(f - r) > 8) add({ system: 'tyre-pressures', personal: true, priority: 2, title: 'Your tyre temperatures', direction: f > r ? 'Fronts run hotter than rears: front pressure/camber may be working the fronts too hard, or the car is understeering.' : 'Rears run hotter than fronts: look at wheelspin/oversteer and rear pressures.', reason: `Average front ${f.toFixed(0)} °C vs rear ${r.toFixed(0)} °C across your laps.` })
    }
    if (personal.fuelPerLap) add({ system: 'fuel-load', personal: true, priority: 3, title: 'Fuel', direction: `Fuel for a race = laps × ${personal.fuelPerLap.toFixed(2)} L + one lap spare.`, reason: `Measured fuel use from ${plural(personal.laps, 'valid lap')} here.` })
  } else {
    add({ system: 'fuel-load', priority: 3, title: 'Fuel', direction: 'Practise on low fuel for pace and on a full tank for race feel; measure fuel per lap in a practice stint.', reason: 'Apex will personalise this once you have laps here with this car.' })
  }

  items.sort((a, b) => a.priority - b.priority || Number(!!b.personal) - Number(!!a.personal))
  const profileSummary: string[] = []
  if (total) profileSummary.push(`${plural(total, 'corner')}: ${p.corners.hairpin} hairpin, ${p.corners.slow} tight, ${p.corners.medium} medium, ${p.corners.fast} open (by radius)`)
  if (p.longestStraightM) profileSummary.push(`Longest straight ≈ ${(p.longestStraightM / 1000).toFixed(2)} km`)
  if (df !== 'unknown') profileSummary.push(`Downforce demand: ${df}`)
  profileSummary.push(...p.traitNotes)
  const top = items.filter((i) => i.priority === 1).slice(0, 3)
  const speech = `Setup starting points for the ${car.name} at ${input.trackName}. ` + top.map((i) => `${i.title}: ${i.direction}`).join(' ') + (personal?.laps ? ' These include fixes from your own telemetry here.' : '')
  return {
    headline: `${car.name} · ${input.trackName}`,
    profileSummary, downforce: df, items, speech,
    caveat: 'Starting points, not a finished setup: change one thing at a time and run 3–5 laps between changes. Exact numbers are only given where the sim maker publishes them.'
  }
}
