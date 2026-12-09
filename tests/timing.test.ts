// v1.2.0 lap-timing regression tests, built from Liam's first real AC session
// (s2s_howdon_road_north mod, Porsche Cayman GT4): AC showed a 15:06.690 lap (2 laps incl. out lap),
// Apex v1.1.x recorded a bogus 2:55.457 lap because the mod's AI spline jumped and wrapped mid-lap.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import { join } from 'path'
import type { Lap, Session, TelemetryFrame } from '../src/shared/types'
import { LapRecorder } from '../src/shared/recorder'
import { accToFrame, type AccGraphics, type AccPhysics, type AccStatic } from '../src/main/telemetry/decoders/acc'
import { summarise, validLaps, bestSectors } from '../src/shared/analysis/laps'
import { repairSessionTiming, checkLegacyLap } from '../src/shared/timing'
import { generateSession } from '../src/shared/sim/synth'

const fixture = (): Session => JSON.parse(readFileSync(join(__dirname, 'fixtures', 'ac_howdon_session.json'), 'utf8'))
const L = 59939.2109375
const ST: AccStatic = { smVersion: '1.7', acVersion: '1.16', car: 'ks_porsche_cayman_gt4_std', track: 's2s_howdon_road_north_3d406fd3', sectorCount: 3, maxRpm: 7800, maxFuel: 64, trackLength: L, isACC: false }
const phys = (speedMs: number): AccPhysics => ({ packetId: 0, gas: 1, brake: 0, fuel: 40, gear: 4, rpm: 6000, steerAngle: 0, speedKmh: speedMs * 3.6, accG: [0, 0, 0], wheelSlip: [0, 0, 0, 0], tyreWear: [100, 100, 100, 100], tyreCoreTemp: [80, 80, 80, 80], tc: 0, heading: 0, abs: 0, clutch: 0 })
const graph = (g: Partial<AccGraphics>): AccGraphics => ({ packetId: 0, status: 2, completedLaps: 0, iCurrentTime: 0, iLastTime: 0, iBestTime: 0, isInPit: false, sector: 0, lastSectorTime: 0, normPos: 0, x: 0, y: 0, z: 0, ...g })

interface Opts { lastTimeDelay?: number; splits?: boolean; official?: number }
/** AC stream: the recorded out-lap trace (spline jumps + the bogus wrap), then a 906.690 s timed lap. */
function stream(o: Opts = {}): TelemetryFrame[] {
  const s = fixture()
  const tr = s.laps[0].trace
  const out: TelemetryFrame[] = []
  // A) the samples Apex captured (AC: completedLaps 0, out lap from the pits/start)
  for (let i = 0; i < tr.d.length; i++) out.push(accToFrame(phys(tr.speed[i]), graph({ normPos: tr.d[i] / L, x: tr.x[i], z: tr.y[i] }), ST, tr.t[i]))
  let t = tr.t[tr.t.length - 1]
  // the spline wraps to ~0 mid-lap WITHOUT AC's lap counter moving — v1.1.x ended a "lap" here
  for (let k = 1; k <= 300; k++) { t += 0.2; out.push(accToFrame(phys(60), graph({ normPos: 0.01 + k * 0.0002 }), ST, t)) }
  // B) crossing the line: completedLaps 0 -> 1, iLastTime = out-lap time
  const outLap = t + 10
  for (let k = 0; k < 50; k++) { t += 0.2; out.push(accToFrame(phys(60), graph({ normPos: 0.995 + k * 0.0001 }), ST, t)) }
  t += 0.2
  out.push(accToFrame(phys(60), graph({ completedLaps: 1, iLastTime: Math.round(outLap * 1000), normPos: 0.0005 }), ST, t))
  // C) the timed lap: 906.690 s with a spline jump at 30% and a wrap at 60%
  const T = 906.69, start = t, v = L / T
  const s1 = 300.1, s2 = 310.2
  let sector = 0, lastSector = 0, pendingSplit: number | null = null, delay = 0
  for (let tt = 0.25; tt < T; tt += 0.25) {
    const frac = tt / T
    let pos = frac
    if (frac > 0.3 && frac < 0.6) pos = Math.min(0.99, frac + 0.4) // jump forward
    if (frac >= 0.6) pos = frac - 0.58 // wrap without the counter moving
    if (sector === 0 && tt >= s1) { sector = 1; pendingSplit = s1; delay = 1 }
    if (sector === 1 && tt >= s1 + s2) { sector = 2; pendingSplit = s2; delay = 1 }
    if (pendingSplit !== null && delay-- <= 0) { if (o.splits !== false) lastSector = Math.round(pendingSplit * 1000); pendingSplit = null }
    out.push(accToFrame(phys(v), graph({ completedLaps: 1, iLastTime: Math.round(outLap * 1000), normPos: pos, sector, lastSectorTime: lastSector }), ST, start + tt))
  }
  const off = o.official ?? T
  // D) line: completedLaps 1 -> 2; AC publishes iLastTime on the same frame or a few frames later
  const delayN = o.lastTimeDelay ?? 0
  for (let k = 0; k <= delayN + 5; k++) {
    const published = k >= delayN
    out.push(accToFrame(phys(v), graph({ completedLaps: 2, iLastTime: Math.round((published ? off : outLap) * 1000), iBestTime: Math.round(off * 1000), normPos: 0.001 + k * 0.0001, sector: 0, lastSectorTime: lastSector }), ST, start + T + k * 0.1))
  }
  return out
}

function record(frames: TelemetryFrame[], flush = true) {
  const laps: Lap[] = []
  let session: Session | null = null
  const rec = new LapRecorder({ onLap: (l, s) => { laps.push(l); session = s } })
  frames.forEach((f) => rec.push(f))
  if (flush) rec.flush()
  return { laps, session: session as Session | null }
}

describe('AC lap timing (Howdon Road regression)', () => {
  it('the stored v1.1.x session shows the bug: a 2:55.457 "lap" cut by a spline wrap', () => {
    const s = fixture()
    expect(s.laps).toHaveLength(1)
    expect(s.laps[0].time).toBe(175.457)
    expect(s.laps[0].sectors).toEqual([98.164, 26.755, 50.538])
    const d = s.laps[0].trace.d
    expect(d[d.length - 1] - d[d.length - 2]).toBeGreaterThan(20000) // spline jump at the end of the samples
  })

  it('never ends a lap on a position wrap when AC’s lap counter has not moved', () => {
    const frames = stream()
    const upToWrap = frames.slice(0, frames.findIndex((f) => f.lap === 2))
    const { laps } = record(upToWrap, false)
    expect(laps.filter((l) => l.kind === 'timed')).toHaveLength(0)
    expect(laps.some((l) => Math.abs(l.time - 175.457) < 1)).toBe(false)
  })

  it('uses completedLaps + iLastTime: out lap, then the official 15:06.690', () => {
    const { laps, session } = record(stream())
    expect(laps.map((l) => l.kind)).toEqual(['out', 'timed'])
    expect(laps[0].valid).toBe(false)
    const lap = laps[1]
    expect(lap.time).toBe(906.69)
    expect(lap.timing).toBe('official')
    expect(lap.valid).toBe(true)
    expect(lap.sectorSource).toBe('sim')
    expect(lap.sectors).toEqual([300.1, 310.2, 296.39])
    expect(session!.splineUnreliable).toBe(true)
    expect(session!.simBestLap).toBe(906.69)
    const sum = summarise(session!)
    expect(sum.bestLap).toBe(906.69)
    expect(sum.lapCount).toBe(2) // AC: "2 laps"
    expect(sum.theoreticalBest).toBeCloseTo(906.69, 3)
  })

  it('waits for iLastTime when AC publishes it a few frames after the counter', () => {
    const { laps } = record(stream({ lastTimeDelay: 3 }))
    expect(laps.find((l) => l.kind === 'timed')!.time).toBe(906.69)
    expect(laps.find((l) => l.kind === 'timed')!.timing).toBe('official')
  })

  it('without split data, sectors are not invented when the spline is broken', () => {
    const lap = record(stream({ splits: false })).laps.find((l) => l.kind === 'timed')!
    expect(lap.sectors).toEqual([])
    expect(lap.sectorSource).toBeUndefined()
    expect(lap.time).toBe(906.69)
  })

  it('trusts the sim and flags the trace when our clock disagrees by more than 1%', () => {
    const lap = record(stream({ official: 950 })).laps.find((l) => l.kind === 'timed')!
    expect(lap.time).toBe(950)
    expect(lap.timing).toBe('official')
    expect(lap.traceMismatch).toBe(true)
    expect(lap.timingNote).toMatch(/sim's lap time/)
  })
})

describe('timing repair migration', () => {
  it('flags the 2:55.457 lap as timing unreliable instead of showing it', () => {
    const r = repairSessionTiming(fixture())
    expect(r.changed).toBe(true)
    expect(r.flagged).toBe(1)
    const lap = r.session.laps[0]
    expect(lap.timing).toBe('unreliable')
    expect(lap.sectors).toEqual([])
    expect(lap.timingNote).toMatch(/Timing unreliable/)
    expect(r.session.splineUnreliable).toBe(true)
    expect(validLaps(r.session)).toHaveLength(0)
    expect(bestSectors(r.session)).toEqual([])
    expect(summarise(r.session).bestLap).toBeNull()
    expect(repairSessionTiming(r.session).changed).toBe(false) // one-off
  })

  it('keeps self-consistent legacy laps (marked estimated)', () => {
    const s = generateSession({ trackId: 'brands-indy', profile: { name: 't', skill: 0.5, inconsistency: 0.2, seed: 3 }, laps: 3 })
    const legacy: Session = { ...s, demo: false, sim: 'ac', timingVersion: undefined, laps: s.laps.map((l) => ({ ...l, timing: undefined, sectorSource: undefined })) }
    const c = checkLegacyLap(legacy.laps[0], legacy.trackLength, true)
    expect(c.ok).toBe(true)
    const r = repairSessionTiming(legacy)
    expect(r.flagged).toBe(0)
    expect(r.session.laps.every((l) => l.timing === 'estimated')).toBe(true)
    expect(summarise(r.session).bestLap).toBe(summarise(legacy).bestLap)
  })

  it('demo sessions are untouched', () => {
    const s = generateSession({ trackId: 'brands-indy', profile: { name: 't', skill: 0.5, inconsistency: 0.2, seed: 4 }, laps: 2 })
    expect(repairSessionTiming({ ...s, demo: true }).changed).toBe(false)
  })
})
