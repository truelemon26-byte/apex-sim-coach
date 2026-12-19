// v1.5.33 telemetry and race-finish overhaul. Every sample, frame, lap and file in this test is FIXTURE data built
// here; nothing is a real recording.
import { mkdtempSync, writeFileSync, readdirSync, existsSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => tmpdir(), getVersion: () => '0' }, safeStorage: { isEncryptionAvailable: () => false } }))

import { sanitiseFrame } from '../src/shared/telemetry/sanitise'
import { Backoff, TelemetryHealth, healthLine } from '../src/shared/telemetry/health'
import { ACC_SIZES, GRAPH, PHYS, STAT, accToFrame, parseAccGraphics, parseAccPhysics, parseAccStatic } from '../src/main/telemetry/decoders/acc'
import { AccAdapter, AC_FROZEN_S } from '../src/main/telemetry/adapters'
import { TelemetryManager } from '../src/main/telemetry/manager'
import { captureEvents } from '../src/main/telemetry/wiring'
import { SessionEndMonitor, manualEndIsDnf, endKindFor, type EndFrame } from '../src/shared/career/sessionEnd'
import { LiveRaceTracker, buildLatch, parseLatch, latchCareerLaps, placePlayer } from '../src/shared/career/finishLatch'
import { OdoCheckpointer, parseCheckpoint, settleMetres, type OdoCheckpoint } from '../src/shared/career/freeRoamCheckpoint'
import { RestartDetector, resultChecks } from '../src/shared/career/hardcore'
import { readRaceOutSettled, waitForResult, processStateFrom } from '../src/main/ac/launcher'
import { LapRecorder, MAX_TRACE_SAMPLES } from '../src/shared/recorder'
import { telemetryFindings } from '../src/shared/coach/telemetryInsights'
import { cornerDebrief, CORNER_DEBRIEF_EMPTY } from '../src/shared/coach/cornerDebrief'
import { analyseSession } from '../src/shared/coach/engine'
import { generateSession } from '../src/shared/sim/synth'
import { rollIfNeeded } from '../src/main/log'
import { DEFAULT_SETTINGS, type Lap, type TelemetryFrame } from '../src/shared/types'

const FIXTURE = 'FIXTURE'
const base = (o: Partial<TelemetryFrame> = {}): TelemetryFrame => ({ sim: 'ac', time: 0, speed: 30, throttle: 0.5, brake: 0, clutch: 0, steer: 0, gear: 3, rpm: 5000, lapDist: 100, lap: 1, ...o })

describe('frame sanitising (NaN, Infinity, torn reads)', () => {
  it('repairs core channels and drops garbage optional fields', () => {
    const r = sanitiseFrame(base({ speed: NaN, throttle: 7, brake: -1, steer: Infinity, rpm: NaN, gear: 2.5, lapDist: Infinity, latG: 40, lonG: 500, flag: 99, position: 0, tyreTemp: [80, NaN, 80, 80], tyrePressure: [27, 27, 27, 27], fuel: -5 }))
    const f = r.frame!
    expect(r.repaired).toBeGreaterThan(5)
    expect(f.speed).toBe(0); expect(f.throttle).toBe(1); expect(f.brake).toBe(0); expect(f.steer).toBe(0); expect(f.rpm).toBe(0); expect(f.gear).toBe(3)
    expect(Number.isNaN(f.lapDist)).toBe(true)
    expect(f.latG).toBe(10) // spike clamped
    expect(f.lonG).toBeUndefined() // garbage dropped
    expect(f.flag).toBeUndefined(); expect(f.position).toBeUndefined(); expect(f.fuel).toBeUndefined(); expect(f.tyreTemp).toBeUndefined()
    expect(f.tyrePressure).toEqual([27, 27, 27, 27])
  })
  it('rejects frames with no sim or clock and never throws', () => {
    expect(sanitiseFrame(null).frame).toBeNull()
    expect(sanitiseFrame({ sim: 'ac', time: NaN }).frame).toBeNull()
    expect(sanitiseFrame('x').frame).toBeNull()
  })
})

// FIXTURE AC pages built from the official struct offsets
function acPages() {
  const p = Buffer.alloc(ACC_SIZES.physics), g = Buffer.alloc(ACC_SIZES.graphics), s = Buffer.alloc(ACC_SIZES.static)
  p.writeInt32LE(10, PHYS.packetId); p.writeFloatLE(0.8, PHYS.gas); p.writeInt32LE(4, PHYS.gear); p.writeInt32LE(6500, PHYS.rpms); p.writeFloatLE(180, PHYS.speedKmh)
  for (let i = 0; i < 4; i++) {
    p.writeFloatLE(27.5 + i * 0.1, PHYS.wheelsPressure + i * 4); p.writeFloatLE(410 + i, PHYS.brakeTemp + i * 4); p.writeFloatLE(3000, PHYS.wheelLoad + i * 4)
    p.writeFloatLE(85, PHYS.tyreTempI + i * 4); p.writeFloatLE(80, PHYS.tyreTempM + i * 4); p.writeFloatLE(75, PHYS.tyreTempO + i * 4); p.writeFloatLE(99.5, PHYS.tyreWear + i * 4)
    p.writeFloatLE(0.03, PHYS.suspensionTravel + i * 4); p.writeFloatLE(82, PHYS.tyreCoreTemp + i * 4)
  }
  p.writeFloatLE(0.9, PHYS.turboBoost); p.writeFloatLE(-0.4, PHYS.accG + 4); p.writeFloatLE(2, PHYS.localVelocity); p.writeFloatLE(50, PHYS.localVelocity + 8)
  p.writeFloatLE(0.6, PHYS.brakeBias); p.writeFloatLE(22, PHYS.airTemp); p.writeFloatLE(31, PHYS.roadTemp)
  g.writeInt32LE(5, GRAPH.packetId); g.writeInt32LE(2, GRAPH.status); g.writeInt32LE(2, GRAPH.session); g.writeInt32LE(3, GRAPH.completedLaps); g.writeInt32LE(4, GRAPH.position)
  g.writeInt32LE(10, GRAPH.numberOfLaps); g.write('Medium', GRAPH.tyreCompound, 'utf16le'); g.writeFloatLE(0.98, GRAPH.surfaceGripAC); g.writeFloatLE(0.5, GRAPH.normalizedCarPosition)
  g.writeFloatLE(12.5, GRAPH.carCoordinatesAC) // classic AC layout
  s.write('1.7', STAT.smVersion, 'utf16le'); s.write('ks_mazda_mx5_cup', STAT.carModel, 'utf16le'); s.write('ks_brands_hatch', STAT.track, 'utf16le')
  s.writeInt32LE(8000, STAT.maxRpm); s.writeFloatLE(40, STAT.maxFuel); s.writeFloatLE(3900, STAT.trackSPlineLength); s.writeInt32LE(12, STAT.numCars)
  s.writeInt32LE(1, STAT.isTimedRace); s.writeInt32LE(1, STAT.hasExtraLap); s.write('Liam', STAT.playerName, 'utf16le'); s.write('Gate', STAT.playerSurname, 'utf16le')
  return { p, g, s }
}

describe('AC shared memory: every coaching channel', () => {
  it('decodes tyres, brakes, loads, suspension, turbo, position, compound, grip and timed-race flags', () => {
    const { p, g, s } = acPages()
    const st = parseAccStatic(s)
    const f = accToFrame(parseAccPhysics(p), parseAccGraphics(g, st.isACC), st, 1)
    expect(f.sim).toBe('ac'); expect(f.gear).toBe(3); expect(f.rpm).toBe(6500); expect(f.speed).toBeCloseTo(50)
    expect(f.tyrePressure![0]).toBeCloseTo(27.5); expect(f.brakeTemp![3]).toBeCloseTo(413)
    expect(f.tyreTempInner).toEqual([85, 85, 85, 85]); expect(f.tyreTempOuter).toEqual([75, 75, 75, 75])
    expect(f.wheelLoad![0]).toBe(3000); expect(f.suspensionTravel![0]).toBeCloseTo(0.03); expect(f.turboBoost).toBeCloseTo(0.9)
    expect(f.vertG).toBeCloseTo(-0.4); expect(f.slipAngle).toBeCloseTo(2.3, 0); expect(f.brakeBias).toBeCloseTo(0.6)
    expect(f.position).toBe(4); expect(f.numCars).toBe(12); expect(f.numberOfLaps).toBe(10); expect(f.lap).toBe(4)
    expect(f.tyreCompound).toBe('Medium'); expect(f.surfaceGrip).toBeCloseTo(0.98)
    expect(f.isTimedRace).toBe(true); expect(f.hasExtraLap).toBe(true); expect(f.playerName).toBe('Liam Gate')
    expect(f.airTemp).toBeCloseTo(22); expect(f.trackTemp).toBeCloseTo(31); expect(f.tyreWearRaw![0]).toBeCloseTo(99.5)
    expect(sanitiseFrame(f).repaired).toBe(0)
  })
  it('a short or torn page never throws', () => {
    expect(() => parseAccPhysics(Buffer.alloc(40))).not.toThrow()
    expect(() => parseAccGraphics(Buffer.alloc(100), false)).not.toThrow()
    expect(() => parseAccStatic(Buffer.alloc(10))).not.toThrow()
    const nan = Buffer.alloc(ACC_SIZES.physics, 0xff) // every float NaN
    const ph = parseAccPhysics(nan)
    expect(Number.isFinite(ph.gas)).toBe(true)
  })
})

describe('AC adapter: stale page after AC closes, reconnect', () => {
  it('stops replaying a frozen page, ignores it after re-open, resumes when AC writes again', () => {
    const { p, g, s } = acPages()
    let t = 1000
    const spy = vi.spyOn(performance, 'now').mockImplementation(() => t)
    const a = new AccAdapter() as unknown as Record<string, unknown> & { poll: (e: (f: TelemetryFrame) => void) => void; simGone: () => void }
    const mem = (b: Buffer) => ({ read: () => b, close: () => {}, isOpen: true })
    a.phys = mem(p); a.graph = mem(g); a.stat = mem(s)
    const out: TelemetryFrame[] = []
    a.poll((f) => out.push(f))
    expect(out.length).toBe(1)
    for (let i = 0; i < 200; i++) { t += 200; a.poll((f) => out.push(f)) } // 40 s frozen
    const n = out.length
    expect(n).toBeLessThanOrEqual(AC_FROZEN_S + 3) // one stalled emit a second, then silence
    for (let i = 0; i < 50; i++) { t += 200; a.poll((f) => out.push(f)) }
    expect(out.length).toBe(n)
    p.writeInt32LE(11, PHYS.packetId) // AC is back
    t += 20; a.poll((f) => out.push(f))
    expect(out.length).toBe(n + 1)
    a.simGone() // the process scan says AC exited: its page is history
    t += 20; a.poll((f) => out.push(f))
    expect(out.length).toBe(n + 1)
    spy.mockRestore()
  })
  it('backoff grows and resets', () => {
    const b = new Backoff(100, 1000)
    expect(b.due(0)).toBe(true)
    expect(b.fail(0)).toBe(100); expect(b.due(50)).toBe(false); expect(b.fail(100)).toBe(200); expect(b.fail(300)).toBe(400)
    for (let i = 0; i < 5; i++) b.fail(0)
    expect(b.fail(0)).toBe(1000)
    b.reset(); expect(b.due(0)).toBe(true)
  })
  it('health reports live rate, staleness and reconnects', () => {
    let t = 0
    const h = new TelemetryHealth(() => t)
    for (let i = 0; i < 180; i++) { t += 1000 / 60; h.frame('ac') }
    expect(h.snapshot().state).toBe('live'); expect(h.snapshot().hz).toBeGreaterThan(50)
    h.reconnect(); expect(h.snapshot().state).toBe('recovering')
    h.frame('ac'); t += 5000; expect(h.snapshot().state).toBe('stale')
    expect(healthLine(h.snapshot())).toContain('1 reconnect')
  })
})

describe('capture never breaks: throwing listeners, destroyed window (tray mode)', () => {
  it('a renderer send that throws ("Object has been destroyed") does not stop laps or frames', () => {
    const laps: number[] = []
    let raws = 0
    const send = (ch: string) => { if (ch === 'telemetry:frame' || ch === 'telemetry:lap') throw new Error('Object has been destroyed') }
    const ev = captureEvents({ saveSession: async () => {}, send, fixtureAllowed: () => true, watch: () => { raws++ } })
    const m = new TelemetryManager({ ...DEFAULT_SETTINGS, autoDetect: false, simhub: { ...DEFAULT_SETTINGS.simhub, enabled: false } }, { ...ev, lap: (l, s) => { laps.push(l.number); return ev.lap(l, s) } })
    const onFrame = (m as unknown as { onFrame: (f: TelemetryFrame, src: string) => void }).onFrame
    let time = 0
    for (let lap = 1; lap <= 3; lap++) for (let i = 0; i < 300; i++) { time += 0.1; onFrame(base({ time, lap, lapDist: i * 10, speed: i === 150 ? NaN : 40, officialLaps: true, lastLapTime: lap > 1 ? 30 + lap : undefined }), 'acc') }
    expect(raws).toBe(900)
    expect(laps.length).toBe(2)
    expect(m.healthSnapshot().repairedFrames).toBeGreaterThan(0)
  })
  it('a lap listener that throws is counted, capture carries on', () => {
    const m = new TelemetryManager({ ...DEFAULT_SETTINGS, autoDetect: false, simhub: { ...DEFAULT_SETTINGS.simhub, enabled: false } }, { frame: () => { throw new Error('boom') }, lap: () => { throw new Error('boom') }, callout: () => {}, session: () => {}, detected: () => {} })
    const onFrame = (m as unknown as { onFrame: (f: TelemetryFrame, src: string) => void }).onFrame
    let time = 0
    expect(() => { for (let lap = 1; lap <= 2; lap++) for (let i = 0; i < 300; i++) { time += 0.1; onFrame(base({ time, lap, lapDist: i * 10, officialLaps: true }), 'acc') } }).not.toThrow()
    expect(m.healthSnapshot().consumerErrors).toBeGreaterThan(0)
    expect(m.healthSnapshot().frames).toBe(600)
  })
  it('an AC exit seen by the process scan drops the AC mapping', () => {
    const m = new TelemetryManager({ ...DEFAULT_SETTINGS, autoDetect: false, simhub: { ...DEFAULT_SETTINGS.simhub, enabled: false } }, { frame: () => {}, lap: () => {}, callout: () => {}, session: () => {}, detected: () => {} })
    const acc = m.adapters.find((a) => a instanceof AccAdapter) as AccAdapter
    const gone = vi.spyOn(acc, 'simGone')
    m.onProcessList('"acs.exe","123","Console","1","900,000 K"')
    expect(m.detected).toBe('ac')
    m.onProcessList('"explorer.exe","1","Console","1","90,000 K"')
    expect(gone).toHaveBeenCalledTimes(1)
  })
})

// ── race finish ──
const ef = (o: Partial<EndFrame> & { time: number; lap: number }): EndFrame & { position?: number; lastLapTime?: number; lapTime?: number } => ({ sim: 'ac', speed: 40, inPit: false, track: 'ks_brands_hatch', car: 'x', paused: false, sessionTimeLeft: 0, simStatus: 2, ...o })
function driveRace(laps: number, opts: { quitAfter?: number; position?: number } = {}) {
  const mon = new SessionEndMonitor({ kind: 'race', laps, track: 'ks_brands_hatch' })
  const tr = new LiveRaceTracker()
  let t = 0
  const stopAt = opts.quitAfter ?? laps
  for (let lap = 1; lap <= stopAt + 1; lap++) {
    for (let i = 0; i < 60; i++) {
      t += 1
      const f = { ...ef({ time: t, lap }), position: opts.position ?? 3, lapTime: i + 1, lastLapTime: lap > 1 && i >= 1 ? 60 + lap / 10 : undefined }
      mon.push(f); tr.push(f as never)
      if (lap === stopAt + 1 && i > 8) break
    }
  }
  return { mon, tr }
}

describe('lap race: finish latch, then a manual AC exit is FINISHED, not DNF', () => {
  it('the latch records laps, position, total time and best lap', () => {
    const { mon, tr } = driveRace(5)
    const reason = mon.state.finishedReason
    expect(reason).toMatch(/race distance done/)
    const latch = buildLatch({ tagId: 'r1', kind: 'race', reason: reason!, track: 'ks_brands_hatch', targetLaps: 5 }, tr)
    expect(latch.completedLaps).toBe(5); expect(latch.position).toBe(3); expect(latch.laps.length).toBe(5)
    expect(latch.totalTime).toBeCloseTo(latch.laps.reduce((s, l) => s + l.time, 0)); expect(latch.bestLap).not.toBeNull()
    const back = parseLatch(JSON.parse(JSON.stringify(latch)), 'r1')!
    expect(back.reason).toBe(reason)
    // Liam quits AC himself (no pit stop, race_out.json missing or empty): the latch is the evidence
    expect(manualEndIsDnf('race', { completed: back.reason, laps: 5, target: 5, hardcore: true })).toBe(false)
    expect(latchCareerLaps(back, 's', 'car').length).toBe(5)
    expect(parseLatch(back, 'other-tag')).toBeNull()
  })
  it('a genuine mid-race quit never latches and is still a DNF under Hardcore', () => {
    const { mon, tr } = driveRace(10, { quitAfter: 4 })
    expect(mon.state.finished).toBe(false)
    expect(tr.completedLaps).toBe(4)
    expect(manualEndIsDnf('race', { completed: mon.state.finishedReason, laps: 4, target: 10, hardcore: true })).toBe(true)
  })
  it('an empty-lap race_out with a live latch is not a quit or a restart', () => {
    const chk = resultChecks({ ok: true, playerLaps: [], lapsCount: 5, position: 2 } as never, { kind: 'race', liveLaps: 5 })
    expect(chk.quit).toBe(false); expect(chk.restarted).toBe(false)
  })
  it('placePlayer puts the player at the live finishing position', () => {
    const t = placePlayer([{ me: true, position: 6 }, { position: 1 }, { position: 2 }, { position: 3 }], 2)
    expect(t.findIndex((r) => r.me)).toBe(1); expect(t.map((r) => r.position)).toEqual([1, 2, 3, 4])
  })
})

describe('timed race: clock expiry, the final lap, then a manual exit is FINISHED', () => {
  it('finishes on the line crossing after the clock runs out (plus AC\u2019s extra lap)', () => {
    const mon = new SessionEndMonitor({ kind: 'race', track: 'ks_brands_hatch' })
    let t = 0
    const push = (lap: number, left: number) => mon.push(ef({ time: ++t, lap, sessionTimeLeft: left, numberOfLaps: 0, hasExtraLap: true }))
    push(1, 600); push(2, 400); push(3, 10); push(3, -1) // clock out during lap 3
    expect(mon.state.finished).toBe(false)
    push(4, -30) // crossed: but there is an extra lap
    expect(mon.state.finished).toBe(false)
    push(5, -90)
    expect(mon.state.finishedReason).toMatch(/timed race done/)
    expect(manualEndIsDnf('race', { completed: mon.state.finishedReason, hardcore: true, laps: 4, target: 0 })).toBe(false)
  })
})

describe('practice, qualifying, try-out, Clubman Cup and free roam session end', () => {
  it('practice and qualifying finish when the clock runs out; an early quit does not', () => {
    for (const kind of ['practice', 'qualifying'] as const) {
      const mon = new SessionEndMonitor({ kind, track: 'ks_brands_hatch' })
      mon.push(ef({ time: 1, lap: 1, sessionTimeLeft: 1500 }))
      mon.push(ef({ time: 2, lap: 3, sessionTimeLeft: 600 }))
      expect(mon.state.finished).toBe(false)
      expect(manualEndIsDnf(kind, { completed: mon.state.finishedReason })).toBe(true)
      mon.push(ef({ time: 3, lap: 9, sessionTimeLeft: 0.5 }))
      expect(mon.state.finishedReason).toBe('session time up')
      expect(manualEndIsDnf(kind, { completed: mon.state.finishedReason })).toBe(false)
    }
  })
  it('end checks per launch kind (the try-out race is added in main as a 5-lap race)', () => {
    expect(endKindFor({ session: 'race', tag: { kind: 'cup' } })).toBe('race')
    expect(endKindFor({ session: 'qualifying', tag: { kind: 'weekend' } })).toBe('qualifying')
    expect(endKindFor({ session: 'freeroam', tag: { kind: 'freeroam' } })).toBeNull()
    const { mon } = driveRace(5) // the try-out: 5 laps
    expect(mon.state.finished).toBe(true)
  })
  it('after a finish, the results screen and counters resetting are not a Hardcore restart', () => {
    const d = new RestartDetector()
    d.push({ time: 1, lap: 6, simSession: 2, simStatus: 2, distanceTraveled: 20000, numberOfLaps: 5 } as never)
    expect(d.isFinished).toBe(true)
    expect(d.push({ time: 10, lap: 1, simSession: 2, simStatus: 2, distanceTraveled: 0 } as never)).toBeNull()
    const d2 = new RestartDetector(); d2.markFinished()
    d2.push({ time: 1, lap: 3, simSession: 2, simStatus: 2, distanceTraveled: 9000 } as never)
    expect(d2.push({ time: 10, lap: 1, simSession: 2, simStatus: 2, distanceTraveled: 0 } as never)).toBeNull()
    const d3 = new RestartDetector() // a real restart before any finish still fires
    d3.push({ time: 1, lap: 3, simSession: 2, simStatus: 2, distanceTraveled: 9000 } as never)
    expect(d3.push({ time: 10, lap: 1, simSession: 2, simStatus: 2, distanceTraveled: 0 } as never)).not.toBeNull()
  })
})

describe('race_out.json: delayed, partial or missing', () => {
  const spec = { startedAt: Date.now() - 1000, spec: { car: { model: 'ks_mazda_mx5_cup' }, track: { folder: 'ks_brands_hatch' } } } as never
  const raceOut = JSON.stringify({ track: 'ks_brands_hatch', players: [{ name: 'Liam', car: 'ks_mazda_mx5_cup' }], sessions: [{ type: 3, name: 'Race', lapsCount: 2, laps: [{ car: 0, lap: 0, time: 61000, cuts: 0 }, { car: 0, lap: 1, time: 60500, cuts: 0 }], raceResult: [0] }] })
  it('waits for a late write and a half-written file', async () => {
    const docs = mkdtempSync(join(tmpdir(), 'apex-raceout-'))
    const { mkdirSync } = await import('fs'); mkdirSync(join(docs, 'out'))
    writeFileSync(join(docs, 'out', 'race_out.json'), raceOut.slice(0, 40)) // partial
    setTimeout(() => writeFileSync(join(docs, 'out', 'race_out.json'), raceOut), 120)
    const r = await readRaceOutSettled(spec, docs, { attempts: 10, delayMs: 50 })
    expect(r?.parsed.ok).toBe(true); expect(r?.parsed.playerLaps.length).toBe(2)
  })
  it('no file at all: null (the latch settles it)', async () => {
    const docs = mkdtempSync(join(tmpdir(), 'apex-raceout-'))
    expect(await readRaceOutSettled(spec, docs, { attempts: 2, delayMs: 10 })).toBeNull()
  })
  it('a tasklist hiccup is never "AC has exited"; two absent answers are', async () => {
    expect(processStateFrom('', 'acs.exe')).toBe('unknown')
    expect(processStateFrom('INFO: No tasks are running which match the specified criteria.', 'acs.exe')).toBe('absent')
    expect(processStateFrom('acs.exe   1234 Console', 'acs.exe')).toBe('running')
    const answers = ['running', 'unknown', 'unknown', 'absent', 'running', 'absent', 'absent'] as const
    let i = 0
    const docs = mkdtempSync(join(tmpdir(), 'apex-wait-'))
    await waitForResult({ startedAt: Date.now(), spec: (spec as { spec: unknown }).spec } as never, { acRoot: null, docs } as never, { pollMs: 1, state: async () => answers[Math.min(i++, answers.length - 1)], settle: { attempts: 1, delayMs: 1 } })
    expect(i).toBe(7)
  })
})

describe('coaching data: per-lap channels, bounded memory, coach consumption', () => {
  function recordLaps(n: number, extra: Partial<TelemetryFrame> = {}) {
    const laps: Lap[] = []
    const rec = new LapRecorder({ onLap: (l) => laps.push(l) })
    let t = 0
    for (let lap = 1; lap <= n; lap++) for (let i = 0; i <= 400; i++) {
      t += 0.1
      rec.push(base({ time: t, lap, lapDist: i * 10, trackLength: 4000, officialLaps: true, speed: 40, latG: 1.2, lonG: -0.8, vertG: 0.1, absActive: i % 5 === 0, tcActive: false, tyreTemp: [95, 95, 90, 90], tyreTempInner: [100, 100, 92, 92], tyreTempMiddle: [94, 94, 90, 90], tyreTempOuter: [80, 80, 88, 88], tyrePressure: [27, 27, 26, 26], brakeTemp: [950, 940, 500, 500], position: 2, fuel: 40 - t / 100, ...extra }))
    }
    return laps
  }
  it('every lap carries the coaching summary and the extra trace channels', () => {
    const laps = recordLaps(3)
    expect(laps.length).toBe(2)
    const s = laps[0].stats!
    expect(s.tyrePressureAvg).toEqual([27, 27, 26, 26]); expect(s.brakeTempMax![0]).toBe(950); expect(s.tyreTempInner![0]).toBe(100)
    expect(s.absActivePct).toBeGreaterThan(15); expect(s.maxLatG).toBeCloseTo(1.2); expect(s.positionEnd).toBe(2); expect(s.fuelStart! > s.fuelEnd!).toBe(true)
    expect(laps[0].trace.abs!.length).toBe(laps[0].trace.d.length); expect(laps[0].trace.vertG!.length).toBe(laps[0].trace.d.length)
  })
  it('the coach turns those channels into measured findings (brakes, ABS, camber)', () => {
    const ids = telemetryFindings(recordLaps(4)).map((f) => f.id)
    expect(ids).toContain('car-brakes-hot'); expect(ids).toContain('car-abs-reliance'); expect(ids).toContain('car-camber-inner')
    expect(telemetryFindings([])).toEqual([])
  })
  it('an endless lap (hours of free roam) stays inside the sample cap', () => {
    const rec = new LapRecorder()
    let t = 0
    for (let i = 0; i < MAX_TRACE_SAMPLES * 3; i++) { t += 0.05; rec.push(base({ time: t, lap: 1, lapDist: NaN, speed: 30 })) }
    expect(rec.currentTrace.d.length).toBeLessThanOrEqual(MAX_TRACE_SAMPLES)
    expect(rec.currentTrace.speed.length).toBe(rec.currentTrace.d.length)
  })
  it('analyseSession copes with a lap longer than the argument limit', () => {
    const s = generateSession({ trackId: 'brands-indy', profile: { name: FIXTURE, skill: 0.5, inconsistency: 0.2, seed: 3 }, laps: 3 })
    const big = s.laps[0].trace
    big.rpm = new Array(200000).fill(7000)
    expect(() => analyseSession(s)).not.toThrow()
  })
})

describe('corner-by-corner debrief', () => {
  it('shows a clear empty state with fewer than two valid laps', () => {
    expect(cornerDebrief(null).message).toBe(CORNER_DEBRIEF_EMPTY)
    const s = generateSession({ trackId: 'brands-indy', profile: { name: FIXTURE, skill: 0.5, inconsistency: 0.2, seed: 5 }, laps: 1 })
    s.laps = s.laps.slice(0, 1)
    const d = cornerDebrief(s)
    expect(d.ok).toBe(false); expect(d.rows).toEqual([])
  })
  it('compares the best lap with the others corner by corner, with measured gains and advice', () => {
    const s = generateSession({ trackId: 'brands-indy', profile: { name: FIXTURE, skill: 0.4, inconsistency: 0.5, seed: 11 }, laps: 6 })
    const d = cornerDebrief(s)
    expect(d.ok).toBe(true)
    expect(d.rows.length).toBeGreaterThan(0)
    expect(d.lapsCompared.length).toBeGreaterThan(0)
    for (const r of d.rows) { expect(r.gain).toBeGreaterThanOrEqual(0); expect(Number.isFinite(r.apexSpeedLoss)).toBe(true) }
    expect(d.rows.some((r) => r.advice.length > 0)).toBe(true)
    expect(d.rows.map((r) => r.gain)).toEqual([...d.rows.map((r) => r.gain)].sort((a, b) => b - a))
  })
})

describe('Free Roam mileage checkpoints (tray quit mid-drive)', () => {
  it('checkpoints every 30 s and on quit; a tray quit keeps the miles; no double count', () => {
    let disk: OdoCheckpoint | null = null
    let t = 0
    const c = new OdoCheckpointer({ write: (cp) => { disk = cp } }, 30000, () => t)
    c.start('freeroam-1', { mapKey: 'map', carUid: 'car' })
    for (let s = 0; s < 95; s++) { t += 1000; c.update(s * 20) } // 95 s at 20 m/s
    expect(disk!.metres).toBeGreaterThanOrEqual(1200) // checkpoints at 30/60/90 s
    c.update(1880); c.flush() // Liam quits from the tray: before-quit flushes
    const saved = parseCheckpoint(JSON.parse(JSON.stringify(disk)))!
    expect(saved.metres).toBe(1880)
    // next start: the app's live odometer is 0, the checkpoint wins; max, never the sum
    expect(settleMetres(undefined, saved, 'freeroam-1')).toBe(1880)
    expect(settleMetres(500, saved, 'freeroam-1')).toBe(1880)
    expect(settleMetres(2500, saved, 'freeroam-1')).toBe(2500)
    expect(settleMetres(700, saved, 'another-drive')).toBe(700)
    c.clear() // claimed / settled once: gone
    expect(disk).toBeNull()
  })
  it('rejects a broken checkpoint file', () => {
    expect(parseCheckpoint({ v: 1, tagId: 'x', metres: NaN })).toBeNull()
    expect(parseCheckpoint('nope')).toBeNull()
  })
})

describe('telemetry logs stay small', () => {
  it('rolls a log file at the cap and keeps three', () => {
    const dir = mkdtempSync(join(tmpdir(), 'apex-logs-'))
    const f = join(dir, 'telemetry-2026-12-17.log')
    for (let i = 0; i < 12; i++) { rollIfNeeded(f, 600, 1000, 3); writeFileSync(f, 'x'.repeat(600)) }
    const files = readdirSync(dir)
    expect(files.length).toBeLessThanOrEqual(4)
    expect(existsSync(f + '.3')).toBe(true)
  })
})
