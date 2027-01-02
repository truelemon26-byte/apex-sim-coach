// Drive-19 race stewards. Races have no in-session penalties except the jump-start pit hold.
// Offences are judged after the race from the CSP collision log and race_out.json cuts, then league points move.
//
// Detection
//   Contacts: CSP ac.onCarCollision, logged with both car indexes, speeds, closing speed and whether either car
//             was off the track in the previous 2 seconds. Tiny taps under 15 km/h closing speed are ignored.
//   Cuts:     race_out.json laps[].cuts for every car. A lap with one or more cuts is a track-limits offence.
//   Rejoin:   a contact within 2 s of that car being off track is an unsafe rejoin; the car that was off track is at fault.
//
// Fault
//   Unsafe rejoin wins. Otherwise the car with the higher closing speed is the offender (the car that ran into the other).
//   If closing speeds are within 5 km/h, the car behind (higher closing component along the gap) is the offender.
//   No clear offender: racing incident, no points.
//
// Points (per race, per driver, deducted points capped at 10)
//   light contact, closing speed under 40 km/h: 1
//   medium, under 80 km/h: 3
//   heavy, 80 km/h or more, or the victim then spins or does not finish: 5
//   track limits with no victim: 1 point deducted per lap with a cut, no award
//   Contact points move from offender to victim, so the sum of contact moves is 0.
//   Cut deductions are not awarded to anyone.

export const STEWARD = {
  minClosingKmh: 15,
  lightBelowKmh: 40,
  heavyFromKmh: 80,
  lightPts: 1,
  mediumPts: 3,
  heavyPts: 5,
  cutPts: 1,
  capPerRace: 10,
  rejoinWindowSec: 2,
  sameClosingKmh: 5
} as const

export type OffenceKind = 'contact' | 'cut' | 'rejoin'
export type StewardSeverity = 'light' | 'medium' | 'heavy'

export interface CollisionEvent {
  t: number
  lap: number
  car: number
  other: number
  speedKmh: number
  otherSpeedKmh: number
  closingKmh: number
  /** true when this car was off track in the rejoin window before the hit */
  offTrack?: boolean
  otherOffTrack?: boolean
  /** victim spun or failed to finish after this hit */
  victimIncident?: boolean
}

export interface CutLap { car: number; lap: number; cuts: number }

export interface StewardOffence {
  kind: OffenceKind
  lap: number
  offender: number
  victim: number | null
  severity: StewardSeverity
  points: number
  closingKmh: number | null
  note: string
  /** Session time of the incident, in seconds, when the collision log recorded it. */
  t?: number
}

export interface PointsMove { id: string; delta: number }

const sevOf = (closing: number, incident: boolean): StewardSeverity =>
  incident || closing >= STEWARD.heavyFromKmh ? 'heavy' : closing >= STEWARD.lightBelowKmh ? 'medium' : 'light'

const ptsOf = (s: StewardSeverity) => (s === 'heavy' ? STEWARD.heavyPts : s === 'medium' ? STEWARD.mediumPts : STEWARD.lightPts)

/** Parse the batch log written by ApexStewards. One JSON object per line. Bad lines are skipped. */
export function parseStewardLog(text: string): CollisionEvent[] {
  const out: CollisionEvent[] = []
  for (const line of text.split(/\r?\n/)) {
    const s = line.trim()
    if (!s) continue
    try {
      const o = JSON.parse(s) as Partial<CollisionEvent>
      if (![o.car, o.other, o.lap, o.closingKmh].every((n) => typeof n === 'number' && Number.isFinite(n))) continue
      if ((o.car as number) < 0 || (o.other as number) < 0 || o.car === o.other) continue
      out.push({
        t: Number(o.t) || 0,
        lap: Math.max(1, Math.round(o.lap as number)),
        car: Math.round(o.car as number),
        other: Math.round(o.other as number),
        speedKmh: Number(o.speedKmh) || 0,
        otherSpeedKmh: Number(o.otherSpeedKmh) || 0,
        closingKmh: Number(o.closingKmh) || 0,
        offTrack: o.offTrack === true,
        otherOffTrack: o.otherOffTrack === true,
        victimIncident: o.victimIncident === true
      })
    } catch { /* skip a broken line; later lines still count */ }
  }
  return out
}

/** One ruling per pair per lap: the hardest hit in that lap. */
export function judgeCollisions(events: CollisionEvent[]): StewardOffence[] {
  const best = new Map<string, CollisionEvent>()
  for (const e of events) {
    if (e.closingKmh < STEWARD.minClosingKmh) continue
    const a = Math.min(e.car, e.other), b = Math.max(e.car, e.other)
    const key = `${e.lap}|${a}|${b}`
    const prev = best.get(key)
    if (!prev || e.closingKmh > prev.closingKmh) best.set(key, e)
  }
  const out: StewardOffence[] = []
  for (const e of best.values()) {
    let offender: number | null = null
    let victim: number | null = null
    let kind: OffenceKind = 'contact'
    if (e.offTrack && !e.otherOffTrack) { offender = e.car; victim = e.other; kind = 'rejoin' }
    else if (e.otherOffTrack && !e.offTrack) { offender = e.other; victim = e.car; kind = 'rejoin' }
    else if (Math.abs(e.speedKmh - e.otherSpeedKmh) >= STEWARD.sameClosingKmh) {
      // The faster car at the moment of contact is the one that closed the gap.
      if (e.speedKmh > e.otherSpeedKmh) { offender = e.car; victim = e.other }
      else { offender = e.other; victim = e.car }
    }
    if (offender == null || victim == null) continue
    const severity = sevOf(e.closingKmh, e.victimIncident === true)
    out.push({
      kind, lap: e.lap, offender, victim, severity, points: ptsOf(severity), closingKmh: +e.closingKmh.toFixed(1),
      note: kind === 'rejoin' ? 'Unsafe rejoin' : `${severity} contact`,
      t: e.t
    })
  }
  return out.sort((a, b) => a.lap - b.lap || a.offender - b.offender)
}

export function judgeCuts(laps: CutLap[], contactLaps: Set<string>): StewardOffence[] {
  const out: StewardOffence[] = []
  for (const l of laps) {
    if (!(l.cuts > 0) || l.car < 0) continue
    // A cut that also produced a contact is judged as the contact, not twice.
    if (contactLaps.has(`${l.car}|${l.lap}`)) continue
    out.push({ kind: 'cut', lap: l.lap, offender: l.car, victim: null, severity: 'light', points: STEWARD.cutPts, closingKmh: null, note: `Track limits (${l.cuts} cut${l.cuts === 1 ? '' : 's'})` })
  }
  return out
}

/** Apply the per-race cap to points deducted from each offender. Awards shrink with the deduction so contact moves still sum to 0. */
export function capOffences(offences: StewardOffence[]): StewardOffence[] {
  const used = new Map<number, number>()
  return offences.map((o) => {
    const already = used.get(o.offender) ?? 0
    const room = Math.max(0, STEWARD.capPerRace - already)
    const points = Math.min(o.points, room)
    used.set(o.offender, already + points)
    return { ...o, points }
  }).filter((o) => o.points > 0)
}

export function judgeRace(events: CollisionEvent[], cuts: CutLap[]): StewardOffence[] {
  const contacts = judgeCollisions(events)
  const contactLaps = new Set<string>()
  for (const c of contacts) {
    contactLaps.add(`${c.offender}|${c.lap}`)
    if (c.victim != null) contactLaps.add(`${c.victim}|${c.lap}`)
  }
  return capOffences([...contacts, ...judgeCuts(cuts, contactLaps)])
}

/** idFor maps a race_out car index to a standings id ('me' or a rival id). */
export function pointsMoves(offences: StewardOffence[], idFor: (car: number) => string | null): PointsMove[] {
  const delta = new Map<string, number>()
  const add = (id: string, n: number) => delta.set(id, (delta.get(id) ?? 0) + n)
  for (const o of offences) {
    const off = idFor(o.offender)
    if (!off) continue
    add(off, -o.points)
    if (o.victim != null) {
      const vic = idFor(o.victim)
      if (vic) add(vic, o.points)
    }
  }
  return [...delta.entries()].map(([id, d]) => ({ id, delta: d })).filter((m) => m.delta !== 0)
}

export const contactMovesSum = (moves: PointsMove[], offences: StewardOffence[], idFor: (car: number) => string | null) => {
  const contactIds = new Set<string>()
  for (const o of offences) if (o.victim != null) {
    const a = idFor(o.offender), b = idFor(o.victim)
    if (a) contactIds.add(a)
    if (b) contactIds.add(b)
  }
  // Cuts are excluded: rebuild contact-only moves.
  const only = pointsMoves(offences.filter((o) => o.victim != null), idFor)
  return only.reduce((s, m) => s + m.delta, 0)
}
