// Hourly endurance telemetry reports (BotMate endurance races).
//
// Race clock: AC graphics sessionTimeLeft (seconds left in a timed session) counts down during the race, so the race
// time elapsed is (sessionTimeLeft at the first live race frame) - (sessionTimeLeft now). Only frames with
// simSession === 2 (AC race) count, so the practice session of an endurance weekend is not included.
//
// Driver split: AC physics isAIControlled (int32 at offset 416, verified against CSP's sim_info.py) is true while
// BotMate drives the car. Each frame's time slice goes to the player or the AI teammate; a lap goes to whoever
// drove most of it (a tie goes to the AI, so a lap the AI touched is never counted as the player's).

import type { Lap, TelemetryFrame } from '../types'

export const HOUR_S = 3600

export type Driver = 'player' | 'ai'

export interface HourLap {
  number: number
  time: number
  valid: boolean
  kind: 'timed' | 'out' | 'in'
  timing?: string
  driver: Driver
  /** Share of the lap's frames where isAIControlled was set (0..1). */
  aiShare: number
  fuelUsed?: number
  tyreTempAvg?: [number, number, number, number]
  tyreWearEnd?: [number, number, number, number]
  maxWheelsOut?: number
  /** Race time (s) when the lap was completed. */
  at: number
}

export interface DriverEntry {
  driver: Driver | 'team'
  /** Seconds this driver (or the car) was on track in the hour. */
  timeS: number
  laps: number
  lapTimes: { number: number; time: number; valid: boolean; driver: Driver }[]
  bestLap: number | null
  avgLap: number | null
  /** Apex consistency score (0..100, same formula as session consistency), null with fewer than 3 timed laps. */
  consistency: number | null
  validLaps: number
  invalidLaps: number
  /** Laps the sim flagged invalid that the AI drove (CSP marks autopilot laps invalid). */
  aiInvalidLaps: number
  fuelUsed: number | null
  /** Tyre wear remaining at the end of the hour, 0..1 (1 = new), FL FR RL RR. */
  tyreWearEnd: [number, number, number, number] | null
  /** Average tyre core temperature over the hour's laps, °C. */
  tyreTempAvg: [number, number, number, number] | null
  /** Laps that went outside track limits (maxWheelsOut > 0). */
  offTracks: number
  /** Times car damage increased. */
  incidents: number
  pitStops: number
  positionStart: number | null
  positionEnd: number | null
  /** Positive = places gained. */
  positionChange: number | null
}

export interface HourReport {
  hour: number
  fromS: number
  toS: number
  /** Seconds of race time covered by this report. */
  coveredS: number
  partial: boolean
  player: DriverEntry
  ai: DriverEntry
  team: DriverEntry
}

export interface EnduranceReportFile {
  version: 1
  roundId: string
  startedAt: string
  updatedAt: string
  finished: boolean
  raceTimeS: number
  reports: HourReport[]
  /** The hour in progress (not yet a full hour), for the live view. */
  current: HourReport | null
}

interface Slice { from: number; to: number; driver: Driver; pit: boolean; pos: number | null; wear?: [number, number, number, number]; damage: number }

const r2 = (v: number) => Math.round(v * 100) / 100
const r3 = (v: number) => Math.round(v * 1000) / 1000

function mean(a: number[]) { return a.reduce((x, y) => x + y, 0) / a.length }
function std(a: number[]) { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length) }
/** Same formula as analysis/laps.ts consistency(). */
export function consistencyOf(times: number[]): number | null {
  if (times.length < 3) return null
  const cv = std(times) / mean(times)
  return Math.round(Math.max(0, Math.min(100, 100 - (cv * 100 - 0.2) * 45)))
}

const timed = (l: HourLap) => l.valid && l.time > 0 && l.kind === 'timed' && l.timing !== 'unreliable'

export class EnduranceHourlyCollector {
  readonly roundId: string
  readonly startedAt: string
  private baseLeft: number | null = null
  private lastLeft: number | null = null
  private prev: { t: number; left: number; driver: Driver; pit: boolean } | null = null
  private slices: Slice[] = []
  private laps: HourLap[] = []
  private lapAi = { ai: 0, n: 0 }
  private lastDamage: number | null = null
  private damageEvents: { at: number; driver: Driver }[] = []
  finished = false

  constructor(roundId: string, startedAt = new Date().toISOString()) { this.roundId = roundId; this.startedAt = startedAt }

  /** Race time elapsed (s), or null before the race session has produced a frame. */
  get raceTime(): number | null { return this.baseLeft == null || this.lastLeft == null ? null : Math.max(0, this.baseLeft - this.lastLeft) }

  frame(f: TelemetryFrame) {
    if (f.sim !== 'ac' || f.simSession !== 2) { this.prev = null; return }
    if (typeof f.sessionTimeLeft !== 'number' || !Number.isFinite(f.sessionTimeLeft)) return
    if (f.simStatus != null && f.simStatus !== 2 && f.simStatus !== 3) { this.prev = null; return }
    const left = f.sessionTimeLeft
    // a restart puts the clock back up: start the race clock again from there
    if (this.baseLeft == null || (this.lastLeft != null && left > this.lastLeft + 5)) { this.baseLeft = left; this.prev = null }
    this.lastLeft = left
    const now = Math.max(0, this.baseLeft - left)
    const driver: Driver = f.aiControlled ? 'ai' : 'player'
    this.lapAi.n++
    if (driver === 'ai') this.lapAi.ai++
    const pit = !!(f.inPitLane ?? f.inPit)
    if (Array.isArray(f.carDamage) && f.carDamage.length) {
      const d = f.carDamage.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0)
      if (this.lastDamage != null && d > this.lastDamage + 0.5) this.damageEvents.push({ at: now, driver })
      this.lastDamage = d
    }
    if (this.prev && !f.paused && f.simStatus !== 3) {
      const dt = now - (this.baseLeft - this.prev.left)
      if (dt > 0 && dt < 5) this.slices.push({ from: now - dt, to: now, driver: this.prev.driver, pit: this.prev.pit, pos: typeof f.position === 'number' && f.position >= 1 ? f.position : null, wear: f.tyreWear, damage: 0 })
    }
    this.prev = { t: f.time, left, driver, pit }
  }

  /** A completed lap from the recorder. Returns true when the lap was driven (mostly) by the AI. */
  lap(l: Lap): boolean {
    const share = this.lapAi.n ? this.lapAi.ai / this.lapAi.n : 0
    this.lapAi = { ai: 0, n: 0 }
    const driver: Driver = share >= 0.5 ? 'ai' : 'player'
    if (this.raceTime != null) {
      this.laps.push({ number: l.number, time: l.time, valid: l.valid, kind: l.kind ?? 'timed', timing: l.timing, driver, aiShare: r3(share), fuelUsed: l.fuelUsed, tyreTempAvg: l.tyreTempAvg, tyreWearEnd: l.tyreWearEnd, maxWheelsOut: l.maxWheelsOut, at: this.raceTime })
    }
    return driver === 'ai'
  }

  private entry(who: Driver | 'team', from: number, to: number): DriverEntry {
    const mine = (d: Driver) => who === 'team' || d === who
    const slices = this.slices.filter((s) => s.to > from && s.from <= to && mine(s.driver))
    const timeS = slices.reduce((a, s) => a + Math.min(s.to, to) - Math.max(s.from, from), 0)
    const laps = this.laps.filter((l) => l.at > from && l.at <= to && mine(l.driver))
    const t = laps.filter(timed).map((l) => l.time)
    const fuel = laps.filter((l) => typeof l.fuelUsed === 'number' && l.fuelUsed! >= 0)
    const temps = laps.filter((l) => l.tyreTempAvg)
    const wears = slices.filter((s) => s.wear)
    const positions = slices.filter((s) => s.pos != null)
    let pitStops = 0
    let wasPit = false
    let seen = false
    for (const s of this.slices) {
      if (s.to <= from) { wasPit = s.pit; seen = true; continue }
      if (s.from > to) break
      if (s.pit && !wasPit && seen && mine(s.driver)) pitStops++
      if (!seen) seen = true
      wasPit = s.pit
    }
    const p0 = positions.length ? positions[0].pos : null
    const p1 = positions.length ? positions[positions.length - 1].pos : null
    return {
      driver: who,
      timeS: Math.round(timeS),
      laps: laps.length,
      lapTimes: laps.map((l) => ({ number: l.number, time: l.time, valid: l.valid, driver: l.driver })),
      bestLap: t.length ? Math.min(...t) : null,
      avgLap: t.length ? r3(mean(t)) : null,
      consistency: consistencyOf(t),
      validLaps: laps.filter((l) => l.valid).length,
      invalidLaps: laps.filter((l) => !l.valid).length,
      aiInvalidLaps: laps.filter((l) => !l.valid && l.driver === 'ai').length,
      fuelUsed: fuel.length ? r2(fuel.reduce((a, l) => a + l.fuelUsed!, 0)) : null,
      tyreWearEnd: wears.length ? (wears[wears.length - 1].wear!.map((w) => r3(w)) as [number, number, number, number]) : null,
      tyreTempAvg: temps.length ? ([0, 1, 2, 3].map((i) => Math.round(mean(temps.map((l) => l.tyreTempAvg![i])))) as [number, number, number, number]) : null,
      offTracks: laps.filter((l) => (l.maxWheelsOut ?? 0) > 0).length,
      incidents: this.damageEvents.filter((e) => e.at > from && e.at <= to && mine(e.driver)).length,
      pitStops,
      positionStart: p0,
      positionEnd: p1,
      positionChange: p0 != null && p1 != null ? p0 - p1 : null
    }
  }

  private report(hour: number, from: number, to: number, partial: boolean): HourReport {
    return { hour, fromS: from, toS: to, coveredS: Math.round(to - from), partial, player: this.entry('player', from, to), ai: this.entry('ai', from, to), team: this.entry('team', from, to) }
  }

  /** Completed full hours, plus the final partial hour once the race is finished. */
  reports(): HourReport[] {
    const rt = this.raceTime
    if (rt == null) return []
    const out: HourReport[] = []
    const full = Math.floor(rt / HOUR_S)
    for (let h = 0; h < full; h++) out.push(this.report(h + 1, h * HOUR_S, (h + 1) * HOUR_S, false))
    if (this.finished && rt - full * HOUR_S > 1) out.push(this.report(full + 1, full * HOUR_S, rt, true))
    return out
  }

  /** The hour in progress, for the live view (null once finished or before the race starts). */
  current(): HourReport | null {
    const rt = this.raceTime
    if (rt == null || this.finished) return null
    const h = Math.floor(rt / HOUR_S)
    return this.report(h + 1, h * HOUR_S, rt, true)
  }

  file(): EnduranceReportFile {
    return { version: 1, roundId: this.roundId, startedAt: this.startedAt, updatedAt: new Date().toISOString(), finished: this.finished, raceTimeS: Math.round(this.raceTime ?? 0), reports: this.reports(), current: this.current() }
  }
}
