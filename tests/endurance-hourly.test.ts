import { describe, it, expect } from 'vitest'
import { EnduranceHourlyCollector, consistencyOf } from '../src/shared/career/enduranceReports'
import { parseAccPhysics, PHYS } from '../src/main/telemetry/decoders/acc'
import { captureEvents } from '../src/main/telemetry/wiring'
import type { Lap, Session, TelemetryFrame } from '../src/shared/types'

const frame = (left: number, o: Partial<TelemetryFrame> = {}): TelemetryFrame => ({ sim: 'ac', time: 0, speed: 50, throttle: 1, brake: 0, clutch: 0, steer: 0, gear: 3, rpm: 5000, lapDist: 0, lap: 1, simSession: 2, simStatus: 2, sessionTimeLeft: left, position: 5, tyreWear: [1, 1, 1, 1], ...o } as TelemetryFrame)
const lap = (n: number, time: number, o: Partial<Lap> = {}): Lap => ({ id: 'l' + n, number: n, time, sectors: [], valid: true, trace: {} as never, kind: 'timed', timing: 'official', fuelUsed: 2.5, tyreTempAvg: [80, 80, 80, 80], maxWheelsOut: 0, ...o })

/** Drive from race time a to b (s) in 1 s steps, total race length 3 h. */
function drive(c: EnduranceHourlyCollector, a: number, b: number, o: Partial<TelemetryFrame> = {}) {
  for (let t = a; t <= b; t++) c.frame(frame(3 * 3600 - t, o))
}

describe('isAIControlled shared memory field', () => {
  it('is an int32 at physics offset 416', () => {
    expect(PHYS.isAIControlled).toBe(416)
    const b = Buffer.alloc(800)
    b.writeInt32LE(1, 416)
    expect(parseAccPhysics(b).isAIControlled).toBe(true)
    b.writeInt32LE(0, 416)
    expect(parseAccPhysics(b).isAIControlled).toBe(false)
  })
})

describe('hourly endurance reports', () => {
  it('splits player and AI laps and builds one report per hour plus a partial final hour', () => {
    const c = new EnduranceHourlyCollector('r1')
    drive(c, 0, 1800)
    c.lap(lap(1, 100)); c.lap(lap(2, 102))
    drive(c, 1801, 5400, { aiControlled: true, position: 4 })
    c.lap(lap(3, 110, { valid: false }))
    drive(c, 5401, 8000, { position: 3 })
    c.lap(lap(4, 101))
    expect(c.reports().map((r) => [r.hour, r.partial])).toEqual([[1, false], [2, false]])
    c.finished = true
    const rs = c.reports()
    expect(rs.map((r) => [r.hour, r.partial])).toEqual([[1, false], [2, false], [3, true]])
    expect(rs[0].player.laps).toBe(2)
    expect(rs[0].ai.laps).toBe(0)
    expect(rs[0].player.bestLap).toBe(100)
    expect(rs[0].team.fuelUsed).toBe(5)
    expect(rs[1].ai.laps).toBe(1)
    expect(rs[1].ai.invalidLaps).toBe(1)
    expect(rs[1].ai.aiInvalidLaps).toBe(1)
    expect(rs[1].player.laps).toBe(0)
    expect(rs[1].team.laps).toBe(1)
    expect(rs[1].team.positionChange).toBe(1)
    expect(rs[2].partial).toBe(true)
    expect(rs[2].coveredS).toBe(800)
    expect(rs[2].player.laps).toBe(1)
    expect(consistencyOf([100, 101, 102])).toBeGreaterThan(0)
  })

  it('ignores the practice session and exposes the hour in progress while live', () => {
    const c = new EnduranceHourlyCollector('r2')
    for (let i = 0; i < 100; i++) c.frame(frame(600 - i, { simSession: 0 }))
    expect(c.raceTime).toBeNull()
    drive(c, 0, 1200)
    expect(c.raceTime).toBe(1200)
    expect(c.current()?.partial).toBe(true)
    expect(c.reports()).toEqual([])
  })

  it('counts pit stops', () => {
    const c = new EnduranceHourlyCollector('r3')
    drive(c, 0, 100)
    drive(c, 101, 150, { inPitLane: true })
    drive(c, 151, 3700)
    const r = c.reports()[0]
    expect(r.team.pitStops).toBe(1)
    expect(r.player.pitStops).toBe(1)
  })
})

describe('AI laps stay out of personal telemetry', () => {
  it('removes AI-driven laps from the saved session and does not send them to the career', async () => {
    const saved: Session[] = []
    const sent: string[] = []
    const ev = captureEvents({ saveSession: async (s) => { saved.push(JSON.parse(JSON.stringify(s))) }, send: (ch) => { sent.push(ch) }, fixtureAllowed: () => true, lapHook: (l) => !!l.aiDriven })
    const s = { id: 's', sim: 'ac', track: 't', trackLength: 1, car: 'c', type: 'race', date: '', laps: [] } as unknown as Session
    const a = lap(1, 100); const b = lap(2, 120, { aiDriven: true, valid: false })
    s.laps.push(a); await ev.lap(a, s)
    s.laps.push(b); await ev.lap(b, s)
    expect(s.laps.map((l) => l.number)).toEqual([1])
    expect(saved[saved.length - 1].laps.map((l) => l.number)).toEqual([1])
    expect(sent.filter((x) => x === 'telemetry:lap').length).toBe(1)
  })
})
