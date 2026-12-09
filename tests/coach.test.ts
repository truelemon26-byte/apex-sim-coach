import { describe, expect, it } from 'vitest'
import { buildTrack } from '../src/shared/tracks'
import { CornerHabit, demoHistory, idealLap, sectorSplits, simulateLap } from '../src/shared/sim/synth'
import { GT3 } from '../src/shared/sim/car'
import { mulberry32 } from '../src/shared/sim/rng'
import { analyseSession, liveCallout } from '../src/shared/coach/engine'
import type { Lap, Session } from '../src/shared/types'
import { detectCorners } from '../src/shared/analysis/corners'

const T = buildTrack('brands-indy')
const good = (): CornerHabit[] => T.corners.map(() => ({ brakeEff: 0.97, coastM: 0, trail: 0.85, apexFactor: 0.985, throttleDelayM: 0, throttleAggr: 1, lockupRisk: 0, spinRisk: 0, sawing: 0 }))

function session(mutate: (h: CornerHabit[], lap: number) => void, n = 8, seed = 3): Session {
  const rnd = mulberry32(seed)
  const laps: Lap[] = []
  for (let i = 0; i < n; i++) {
    const h = good()
    mutate(h, i)
    const r = simulateLap(T, GT3, h, rnd)
    laps.push({ id: `L${i}`, number: i + 1, time: r.time, sectors: sectorSplits(r.trace, T.length, r.time), valid: true, trace: r.trace })
  }
  return { id: 'test', sim: 'demo', track: 'Brands Hatch Indy', trackId: 'brands-indy', trackLength: T.length, car: 'GT3', type: 'practice', date: new Date().toISOString(), laps }
}

const DRUIDS = 1, SURTEES = 3, PADDOCK = 0

describe('coaching engine', () => {
  it('flags early braking at the right corner with a distance', () => {
    const s = session((h, i) => { if (i !== 4) h[DRUIDS].brakeEff = 0.62 })
    const r = analyseSession(s)
    const f = r.findings.find((x) => x.corner === 'Druids' && x.category === 'braking')
    expect(f).toBeTruthy()
    expect(f!.title).toMatch(/braking \d+ m early/)
    expect(f!.advice).toContain('lap 5')
    expect(r.findings.filter((x) => x.category === 'braking' && x.corner !== 'Druids').length).toBe(0)
  })
  it('detects coasting before turn-in', () => {
    const s = session((h) => { h[SURTEES].coastM = 45 })
    const r = analyseSession(s)
    const f = r.findings.find((x) => x.corner === 'Surtees' && x.category === 'coasting')
    expect(f).toBeTruthy()
    expect(f!.advice).toMatch(/off both pedals/)
  })
  it('detects missing trail braking', () => {
    const s = session((h) => { h[PADDOCK].trail = 0 })
    const r = analyseSession(s)
    expect(r.findings.some((x) => x.corner === 'Paddock Hill Bend' && x.category === 'trail-braking')).toBe(true)
  })
  it('detects lock-ups and wheelspin and lists the laps', () => {
    const s = session((h, i) => { if (i % 2 === 0) { h[DRUIDS].lockupRisk = 1; h[DRUIDS].spinRisk = 1 } })
    const r = analyseSession(s)
    const lock = r.findings.find((x) => x.corner === 'Druids' && x.category === 'lockup')
    expect(lock).toBeTruthy()
    expect(lock!.laps!.length).toBeGreaterThanOrEqual(3)
    expect(r.findings.some((x) => x.corner === 'Druids' && x.category === 'wheelspin')).toBe(true)
  })
  it('detects over-slowing mid-corner and late throttle', () => {
    const s = session((h, i) => { if (i !== 2) { h[SURTEES].apexFactor = 0.9; h[SURTEES].throttleDelayM = 45 } })
    const r = analyseSession(s)
    const cats = r.findings.filter((x) => x.corner === 'Surtees').map((x) => x.category)
    expect(cats).toContain('min-speed')
    expect(cats).toContain('throttle')
  })
  it('flags inconsistent brake points', () => {
    const s = session((h, i) => { h[PADDOCK].brakeEff = i % 2 ? 0.6 : 0.97 })
    const r = analyseSession(s)
    expect(r.findings.some((x) => x.corner === 'Paddock Hill Bend' && x.category === 'consistency')).toBe(true)
  })
  it('gives a clean driver few corner findings and high skill scores', () => {
    const s = session(() => {})
    const r = analyseSession(s, { benchmark: idealLap('brands-indy').trace })
    expect(r.findings.filter((f) => f.severity >= 2).length).toBeLessThanOrEqual(2)
    expect(r.skills.carControl).toBeGreaterThan(80)
  })
  it('ranks findings by estimated time gain and produces drill metrics', () => {
    const r = analyseSession(demoHistory()[2])
    for (let i = 1; i < r.findings.length; i++) expect(r.findings[i - 1].gain).toBeGreaterThanOrEqual(r.findings[i].gain)
    expect(r.metrics.validLaps).toBeGreaterThan(0)
    expect(r.metrics).toHaveProperty('trailRatio')
    expect(r.metrics).toHaveProperty('lapStdPct')
    expect(r.headline.length).toBeGreaterThan(10)
  })
  it('produces a live callout naming the corner and the reason', () => {
    const s = session((h, i) => { if (i === 1) h[DRUIDS].brakeEff = 0.6 })
    const zones = detectCorners(s.laps[0].trace, s.track, s.trackId)
    const c = liveCallout(s.laps[1], s.laps[0], zones)!
    expect(c.corner).toBe('Druids')
    expect(c.text).toMatch(/braked \d+ metres early/)
  })
})
