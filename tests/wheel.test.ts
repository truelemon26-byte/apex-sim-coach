import { describe, expect, it } from 'vitest'
import type { Lap, LapTrace } from '../src/shared/types'
import { acceptRefinement, acControlsValues, DEFAULT_WHEEL, ddTargetNm, recommendFfb, refineFromLaps, updateIni, WHEEL_BASES, type WheelProfile } from '../src/shared/wheel'
import { LapRecorder } from '../src/shared/recorder'

const W = (p: Partial<WheelProfile>): WheelProfile => ({ ...DEFAULT_WHEEL, ...p })
const semi = { level: 'semipro' as const, yearsDriving: 3 }
const val = (rec: ReturnType<typeof recommendFfb>, k: string) => rec.settings.find((s) => s.key === k)!.value

describe('wheel catalogue', () => {
  it('has gear, belt and DD bases with unique ids and sane torque', () => {
    const ids = new Set(WHEEL_BASES.map((b) => b.id))
    expect(ids.size).toBe(WHEEL_BASES.length)
    for (const d of ['gear', 'belt', 'dd']) expect(WHEEL_BASES.some((b) => b.drive === d)).toBe(true)
    for (const b of WHEEL_BASES) { expect(b.torqueNm).toBeGreaterThan(0); expect(b.torqueNm).toBeLessThanOrEqual(35) }
    // gear/belt torque isn't published by the makers — must be flagged approximate
    for (const b of WHEEL_BASES.filter((x) => x.drive !== 'dd' && x.brand === 'Logitech')) expect(b.torqueSource).toBe('approx')
  })
})

describe('recommendFfb', () => {
  it('older gear wheels get more min force and less gain', () => {
    const fresh = recommendFfb(W({ baseId: 'g29', ageYears: 1 }), semi, 'ac')
    const old = recommendFfb(W({ baseId: 'g29', ageYears: 7 }), semi, 'ac')
    expect(val(old, 'minForce')).toBeGreaterThan(val(fresh, 'minForce'))
    expect(val(old, 'gain')).toBeLessThan(val(fresh, 'gain'))
    expect(old.notes.join(' ')).toMatch(/friction/)
  })
  it('caps DD torque for beginners, young and older drivers', () => {
    expect(ddTargetNm({ level: 'pro', yearsDriving: 0.5 })).toBe(6)
    expect(ddTargetNm({ level: 'pro', yearsDriving: 5, driverAge: 14 })).toBe(6)
    expect(ddTargetNm({ level: 'pro', yearsDriving: 5, driverAge: 70 })).toBe(6)
    expect(ddTargetNm({ level: 'pro', yearsDriving: 5 })).toBe(13)
    const beginner = recommendFfb(W({ baseId: WHEEL_BASES.find((b) => b.torqueNm >= 20 && b.drive === 'dd')!.id }), { level: 'casual', yearsDriving: 0 }, 'acc')
    expect(beginner.vendor.strengthPct).toBeLessThanOrEqual(30)
    expect(beginner.notes.join(' ')).toMatch(/safety/i)
  })
  it('speaks each sim’s own terms', () => {
    const w = W({ baseId: 'g29' })
    expect(recommendFfb(w, semi, 'ac').settings.map((s) => s.key)).toEqual(expect.arrayContaining(['gain', 'filter', 'minForce']))
    expect(recommendFfb(w, semi, 'acc').settings.map((s) => s.key)).toEqual(expect.arrayContaining(['gain', 'minForce', 'damping']))
    const ir = recommendFfb(w, semi, 'iracing')
    expect(ir.settings[0].key).toBe('maxForce'); expect(ir.settings[0].unit).toBe('Nm'); expect(ir.settings[0].where).toMatch(/auto/i)
    expect(recommendFfb(w, semi, 'ams2').settings.length).toBeGreaterThan(1)
    expect(recommendFfb(w, semi, 'lmu').settings.length).toBeGreaterThan(1)
    expect(ir.rotation.base).toBe(900)
  })
  it('user adjustments override the recommendation', () => {
    expect(val(recommendFfb(W({ baseId: 'g29', adjust: { ac: { gain: 64 } } }), semi, 'ac'), 'gain')).toBe(64)
  })
})

describe('AC controls.ini', () => {
  const ini = '[HEADER]\r\nINPUT_METHOD=WHEEL\r\n\r\n[STEER]\r\nJOY=0\r\nLOCK=900\r\nFF_GAIN=1\r\nFILTER_FF=0\r\n; comment\r\n\r\n[X360]\r\nSTEER_THUMB=LEFT\r\n'
  it('changes only target keys, preserves CRLF/comments, adds missing sections', () => {
    const { text, changes } = updateIni(ini, [
      { section: 'STEER', key: 'FF_GAIN', value: '0.75' },
      { section: 'STEER', key: 'LOCK', value: '900' },
      { section: 'STEER', key: 'STEER_GAMMA', value: '1' },
      { section: 'FF_TWEAKS', key: 'MIN_FF', value: '0.05' }
    ])
    expect(text).toContain('FF_GAIN=0.75\r\n')
    expect(text).toContain('; comment')
    expect(text).toContain('[X360]\r\nSTEER_THUMB=LEFT')
    expect(text).toMatch(/\[STEER\][\s\S]*STEER_GAMMA=1[\s\S]*\[X360\]/)
    expect(text).toContain('[FF_TWEAKS]\r\nMIN_FF=0.05')
    expect(text.split('\n').every((l, i, a) => i === a.length - 1 || l.endsWith('\r'))).toBe(true)
    expect(changes).toEqual([
      { section: 'STEER', key: 'FF_GAIN', from: '1', to: '0.75' },
      { section: 'STEER', key: 'STEER_GAMMA', from: null, to: '1' },
      { section: 'FF_TWEAKS', key: 'MIN_FF', from: null, to: '0.05' }
    ])
  })
  it('acControlsValues converts % to AC 0–1 scale', () => {
    const rec = recommendFfb(W({ baseId: 'g29', adjust: { ac: { gain: 80, filter: 5, minForce: 6 } } }), semi, 'ac')
    expect(acControlsValues(rec)).toEqual([
      { section: 'STEER', key: 'LOCK', value: '900' },
      { section: 'STEER', key: 'FF_GAIN', value: '0.8' },
      { section: 'STEER', key: 'FILTER_FF', value: '0.05' },
      { section: 'FF_TWEAKS', key: 'MIN_FF', value: '0.06' }
    ])
  })
})

function lap(n: number, ffbAt: (d: number) => number | undefined, steerAt: (i: number) => number = (i) => Math.sin(i / 40) * 0.3): Lap {
  const N = 600
  const tr: LapTrace = { d: [], t: [], speed: [], throttle: [], brake: [], steer: [], gear: [], rpm: [], x: [], y: [], ffb: [] }
  for (let i = 0; i < N; i++) {
    tr.d.push(i * 5); tr.t.push(i * 0.1); tr.speed.push(40); tr.throttle.push(1); tr.brake.push(0); tr.steer.push(steerAt(i)); tr.gear.push(4); tr.rpm.push(7000); tr.x.push(i); tr.y.push(0)
    const f = ffbAt(i * 5); tr.ffb!.push(f === undefined ? NaN : f)
  }
  return { id: 'l' + n, number: n, time: 60, sectors: [], valid: true, trace: tr, kind: 'timed' } as Lap
}
const meta = { sessionId: 's', sim: 'ac', car: 'c', track: 't' }
const corners = [{ name: 'T3', start: 500, end: 800 }, { name: 'T7', start: 2000, end: 2300 }, { name: 'T1', start: 100, end: 300 }]

describe('refineFromLaps', () => {
  it('finds clipping in specific corners and suggests a gain drop', () => {
    const clipping = (d: number) => ((d >= 500 && d <= 800) || (d >= 2000 && d <= 2300) ? 1 : 0.5)
    const r = refineFromLaps([lap(1, clipping), lap(2, clipping)], corners, meta, new Date('2026-12-09T10:00:00Z'))!
    expect(r.clipPct).toBeGreaterThan(15)
    expect(r.clipPct).toBeLessThan(25)
    expect(r.perCorner.map((c) => c.corner)).toEqual(expect.arrayContaining(['T3', 'T7']))
    expect(r.perCorner.find((c) => c.corner === 'T1')).toBeUndefined()
    expect(r.change.gainPct).toBe(-10)
    expect(r.perLap).toHaveLength(2)
    expect(r.date).toBe('2026-12-09T10:00:00.000Z')
    expect(r.lines[0]).toMatch(/drop gain 10%/)
  })
  it('weak FFB suggests raising gain; no channel gives a note; out laps ignored', () => {
    expect(refineFromLaps([lap(1, () => 0.4)], corners, meta)!.change.gainPct).toBe(10)
    const none = refineFromLaps([lap(1, () => undefined)], corners, meta)!
    expect(none.peakFfb).toBeNull(); expect(none.change.gainPct).toBeUndefined(); expect(none.lines[0]).toMatch(/no FFB output/)
    expect(refineFromLaps([{ ...lap(0, () => 1), kind: 'out' } as Lap], corners, meta)).toBeNull()
  })
  it('detects steering lock hits and sawing', () => {
    const r = refineFromLaps([lap(1, () => 0.5, (i) => (i % 100 < 10 ? 1 : 0.2) + (i % 2 ? 0.08 : -0.08) * (i % 100 < 10 ? 0 : 1))], corners, meta)!
    expect(r.lockPct).toBeGreaterThan(2)
    expect(r.change.rotationDeg).toBeDefined()
    expect(r.reversalsPerMin).toBeGreaterThan(40)
    expect(r.change.dampingPct).toBe(5)
  })
})

describe('acceptRefinement', () => {
  const ref = (gainPct: number) => ({ id: 'x', date: '', sessionId: 's', sim: 'ac', car: 'c', track: 't', laps: 1, clipPct: 18, perLap: [], perCorner: [], peakFfb: 1, lockPct: 0, reversalsPerMin: 0, change: { gainPct }, lines: [] })
  it('lowers AC gain and marks accepted', () => {
    const w = W({ baseId: 'g29', adjust: { ac: { gain: 80 } }, refinements: [ref(-10)] })
    const out = acceptRefinement(w, ref(-10), recommendFfb(w, semi, 'ac'))
    expect(out.adjust.ac!.gain).toBe(72)
    expect(out.refinements[0].accepted).toBe(true)
  })
  it('iRacing max force is inverse: less force = higher Nm', () => {
    const w = W({ baseId: 'g29', adjust: { iracing: { maxForce: 10 } }, refinements: [ref(-10)] })
    expect(acceptRefinement(w, ref(-10), recommendFfb(w, semi, 'iracing')).adjust.iracing!.maxForce).toBe(11)
  })
})

describe('recorder FFB channel', () => {
  it('stores ffb aligned with distance, NaN-padded when it starts late', () => {
    const laps: Lap[] = []
    const rec = new LapRecorder({ onLap: (l) => { laps.push(l) } })
    for (let i = 0; i <= 420; i++) {
      const pct = (i % 200) / 200
      rec.push({ sim: 'ac', connected: true, time: i * 0.25, speed: 40, throttle: 1, brake: 0, clutch: 0, steer: 0, gear: 3, rpm: 6000, lapPct: pct, lapDist: pct * 2000, trackLength: 2000, lap: Math.floor(i / 200), officialLaps: true, lastLapTime: i >= 200 ? 50 : undefined, ffb: i > 205 ? 0.5 : undefined, track: 't', car: 'c', ts: i * 250 } as never)
    }
    rec.flush()
    const all = laps
    const withFfb = all.find((l) => l.trace.ffb)
    expect(withFfb).toBeDefined()
    expect(withFfb!.trace.ffb!.length).toBe(withFfb!.trace.d.length)
    expect(Number.isNaN(withFfb!.trace.ffb![0])).toBe(true)
    expect(withFfb!.trace.ffb!.at(-1)).toBe(0.5)
  })
})
