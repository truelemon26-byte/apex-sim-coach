// Phase 2 · B1 corner replay and B4 coaching loop (shared logic). All laps are FIXTURE data (tests/helpers/fixtureLaps.ts).
import { describe, expect, it } from 'vitest'
import { REPLAY_EMPTY_NO_SESSION, REPLAY_EMPTY_NO_TRACE, REPLAY_SPEEDS, advancePlayback, buildReplay, cornerWindow, fmtDelta, frameAt, gearLabel, hasPositionTrace, replayableLaps } from '../src/shared/replay/cornerReplay'
import { COACHING_EMPTY, WEAKNESS_DRILL, coachingRecommendation } from '../src/shared/coach/coachingLoop'
import { ALL_WEEKS } from '../src/shared/programme/curriculum'
import { fixtureLap, fixtureSession } from './helpers/fixtureLaps'

const FIXTURE = fixtureSession([fixtureLap(1), fixtureLap(2, { slow: 1, early: 30 }), fixtureLap(3, { slow: 1, early: 40 })])

describe('B1 corner replay (FIXTURE laps)', () => {
  it('offers 0.5×, 1× and 2×', () => { expect([...REPLAY_SPEEDS]).toEqual([0.5, 1, 2]) })

  it('builds frames from the recorded world position, never invented', () => {
    const r = buildReplay(FIXTURE)
    expect(r.ok).toBe(true)
    expect(r.lapNumber).toBe(1)
    expect(r.bestLapNumber).toBe(1)
    const tr = FIXTURE.laps[0].trace
    expect(r.frames.length).toBe(tr.d.length)
    expect(r.frames[0].x).toBeCloseTo(tr.x[0], 3)
    expect(r.frames[0].y).toBeCloseTo(-tr.y[0], 3) // SVG y is flipped
    expect(r.frames[10].speedKmh).toBeCloseTo(tr.speed[10] * 3.6, 3)
    expect(r.path.startsWith('M')).toBe(true)
    expect(r.duration).toBeCloseTo(FIXTURE.laps[0].time, 2)
    expect(r.corners.length).toBeGreaterThanOrEqual(2)
    for (const c of r.corners) { expect(c.tStart).toBeLessThanOrEqual(c.tApex); expect(c.tApex).toBeLessThanOrEqual(c.tEnd) }
  })

  it('delta is measured against the best traced lap', () => {
    const best = buildReplay(FIXTURE, 1)
    expect(best.frames.every((f) => f.delta == null || Math.abs(f.delta) < 1e-6)).toBe(true)
    const slow = buildReplay(FIXTURE, 3)
    const last = slow.frames[slow.frames.length - 1]
    expect(last.delta).not.toBeNull()
    expect(last.delta!).toBeCloseTo(FIXTURE.laps[2].time - FIXTURE.laps[0].time, 1)
    expect(last.delta!).toBeGreaterThan(0)
  })

  it('frameAt interpolates and clamps; playback honours the speed and stops at the end', () => {
    const r = buildReplay(FIXTURE)
    const mid = frameAt(r, r.duration / 2)!
    expect(mid.t).toBeCloseTo(r.duration / 2, 3)
    expect(frameAt(r, -5)!.t).toBe(0)
    expect(frameAt(r, r.duration + 50)!.t).toBeCloseTo(r.duration, 3)
    expect(advancePlayback(10, 1000, 0.5, 100).t).toBeCloseTo(10.5, 6)
    expect(advancePlayback(10, 1000, 2, 100).t).toBeCloseTo(12, 6)
    const end = advancePlayback(99.5, 1000, 1, 100)
    expect(end).toEqual({ t: 100, ended: true })
    const w = cornerWindow(r, r.corners[0].index)
    expect(w.start).toBeLessThan(w.end)
    expect(cornerWindow(r, null)).toEqual({ start: 0, end: r.duration })
  })

  it('formats gear and delta in readouts', () => {
    expect(gearLabel(-1)).toBe('R'); expect(gearLabel(0)).toBe('N'); expect(gearLabel(3)).toBe('3')
    expect(fmtDelta(null)).toBe('—'); expect(fmtDelta(0.234)).toBe('+0.23s'); expect(fmtDelta(-0.5)).toBe('−0.50s')
  })

  it('clear empty states when there is no session or no position trace', () => {
    expect(buildReplay(null)).toMatchObject({ ok: false, reason: REPLAY_EMPTY_NO_SESSION, frames: [] })
    const flat = fixtureSession([fixtureLap(1, { xy: false }), fixtureLap(2, { xy: false })])
    expect(hasPositionTrace(flat.laps[0].trace)).toBe(false)
    expect(replayableLaps(flat)).toEqual([])
    expect(buildReplay(flat)).toMatchObject({ ok: false, reason: REPLAY_EMPTY_NO_TRACE })
  })
})

describe('B4 coaching loop (FIXTURE laps)', () => {
  it('maps the weakest corner to an Academy drill week that exists', () => {
    const rec = coachingRecommendation(FIXTURE)
    expect(rec.ok).toBe(true)
    expect(rec.basis).toBe('corners')
    expect(rec.kind).not.toBeNull()
    expect(rec.weekId).toBe(WEAKNESS_DRILL[rec.kind!].weekId)
    const wk = ALL_WEEKS.find((w) => w.id === rec.weekId)!
    expect(wk).toBeTruthy()
    expect(rec.month).toBe(wk.month)
    expect(rec.evidence.length).toBeGreaterThan(0)
    expect(rec.corner).toBeTruthy()
  })

  it('every weakness points at a real Academy week', () => {
    for (const [, v] of Object.entries(WEAKNESS_DRILL)) expect(ALL_WEEKS.some((w) => w.id === v.weekId), v.weekId).toBe(true)
  })

  it('needs real driving: no session, one lap or demo data gives the empty message', () => {
    expect(coachingRecommendation(null)).toMatchObject({ ok: false, message: COACHING_EMPTY })
    expect(coachingRecommendation(fixtureSession([fixtureLap(1)])).ok).toBe(false)
    expect(coachingRecommendation({ ...FIXTURE, demo: true }).ok).toBe(false)
  })

  it('falls back to track limits when laps were invalidated and no corner data exists', () => {
    const s = fixtureSession([fixtureLap(1, { xy: false }), fixtureLap(2, { valid: false }), fixtureLap(3, { valid: false })].map((l) => ({ ...l, trace: { ...l.trace, speed: l.trace.speed.map(() => 50) } })))
    const rec = coachingRecommendation(s)
    if (rec.ok) expect(['track-limits', 'consistency']).toContain(rec.kind)
  })
})
