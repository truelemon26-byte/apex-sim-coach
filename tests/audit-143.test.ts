// v1.4.3 audit fixes: IPC/URL guards, wheel & FFB safety caps, break reminders, race.ini crash recovery,
// corrupt-JSON quarantine.
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { isSafeExternalUrl, isSafeId, isPlainObject, isAudioFile } from '../src/shared/safety'
import { acceptRefinement, acControlsValues, clampRotation, ddSafetyNotes, ddTargetNm, DD_CEILING_NM, DEFAULT_WHEEL, recommendFfb, resolveBase, sanitiseRotation, sanitiseTorque, WHEEL_BASES, type WheelProfile } from '../src/shared/wheel'
import { breakState, HEALTHY_PRACTICE } from '../src/shared/coach/health'

vi.mock('electron', () => ({ app: { getPath: () => tmpdir() } }))

describe('IPC and link guards', () => {
  it('session ids cannot escape the sessions folder', () => {
    for (const ok of ['ac_m1x2y3', 'demo_3_brands-indy', 'ibt_lq2_0', 'ac_k.1']) expect(isSafeId(ok), ok).toBe(true)
    for (const bad of ['../settings', '..\\profile', 'a/b', 'a\\b', '', 'x'.repeat(200), null, 42, '..']) expect(isSafeId(bad), String(bad)).toBe(false)
  })
  it('only http(s) web links open externally', () => {
    expect(isSafeExternalUrl('https://www.youtube.com/watch?v=x')).toBe(true)
    expect(isSafeExternalUrl('https://en.wikipedia.org/wiki/Monza')).toBe(true)
    for (const bad of ['file:///C:/Windows/System32/calc.exe', 'ms-settings:privacy', 'javascript:alert(1)', 'acmanager://race/config', 'http://localhost:8080', 'smb://host/share', 'not a url', 42]) expect(isSafeExternalUrl(bad), String(bad)).toBe(false)
  })
  it('payload and file-type checks', () => {
    expect(isPlainObject({})).toBe(true); expect(isPlainObject([])).toBe(false); expect(isPlainObject(null)).toBe(false); expect(isPlainObject('x')).toBe(false)
    expect(isAudioFile('C:/x/clip.wav')).toBe(true); expect(isAudioFile('C:/Users/x/Documents/passwords.txt')).toBe(false)
  })
})

describe('wheel & FFB physical safety', () => {
  const W = (p: Partial<WheelProfile>): WheelProfile => ({ ...DEFAULT_WHEEL, ...p })
  it('never targets more than the DD ceiling, whatever the level', () => {
    for (const level of ['casual', 'semipro', 'pro'] as const) for (const y of [0, 1, 5, 20]) expect(ddTargetNm({ level, yearsDriving: y })).toBeLessThanOrEqual(DD_CEILING_NM)
    expect(ddTargetNm({ level: 'pro', yearsDriving: 1.5 })).toBe(9) // second-year driver isn't jumped to pro torque
  })
  it('recommended real torque on every DD base stays at or below the ceiling and the target', () => {
    for (const b of WHEEL_BASES.filter((x) => x.drive === 'dd')) for (const level of ['casual', 'semipro', 'pro'] as const) {
      const d = { level, yearsDriving: 5 }
      const r = recommendFfb(W({ baseId: b.id }), d, 'ac')
      const nm = (b.torqueNm * r.vendor.strengthPct) / 100
      expect(nm, `${b.name} ${level}`).toBeLessThanOrEqual(Math.max(ddTargetNm(d), b.torqueNm * 0.05) + 1e-9)
      expect(nm).toBeLessThanOrEqual(DD_CEILING_NM)
    }
  })
  it('a huge or garbage custom torque cannot produce NaN or a dangerous strength', () => {
    for (const t of [0, -5, NaN, Infinity, 500, '12' as unknown as number]) {
      const w = W({ baseId: 'custom', custom: { name: 'x', drive: 'dd', torqueNm: t, maxRotation: null } })
      const r = recommendFfb(w, { level: 'pro', yearsDriving: 10 }, 'ac')
      expect(Number.isFinite(r.vendor.strengthPct), String(t)).toBe(true)
      expect((resolveBase(w).torqueNm * r.vendor.strengthPct) / 100, String(t)).toBeLessThanOrEqual(DD_CEILING_NM)
    }
    expect(sanitiseTorque(500)).toBe(50); expect(sanitiseTorque(NaN)).toBe(2)
  })
  it('rotation values stay sane', () => {
    expect(sanitiseRotation(99999)).toBe(2520); expect(sanitiseRotation(10)).toBe(180); expect(sanitiseRotation('')).toBeNull()
    expect(clampRotation(5000, 900)).toBe(900); expect(clampRotation(NaN, null)).toBe(900); expect(clampRotation(100, null)).toBe(180)
    for (const b of WHEEL_BASES) { const v = Number(acControlsValues(recommendFfb(W({ baseId: b.id }), { level: 'semipro', yearsDriving: 1 }, 'ac')).find((x) => x.key === 'LOCK')!.value); expect(v).toBeGreaterThanOrEqual(180); expect(v).toBeLessThanOrEqual(2520) }
  })
  it('DD recommendations always carry the safety notes; gear/belt do not', () => {
    const dd = recommendFfb(W({ baseId: 'dd2' }), { level: 'pro', yearsDriving: 5 }, 'ac')
    expect(dd.notes.join(' ')).toMatch(/thumbs/i)
    expect(dd.notes.join(' ')).toMatch(/emergency stop/i)
    expect(ddSafetyNotes(WHEEL_BASES.find((b) => b.id === 'dd2')!).some((n) => /strength limit/i.test(n))).toBe(true)
    expect(ddSafetyNotes(WHEEL_BASES.find((b) => b.id === 'g29')!)).toEqual([])
  })
  it('accepted refinements cannot push gain past the setting range', () => {
    let w = W({ baseId: 'g29' })
    const rec = () => recommendFfb(w, { level: 'semipro', yearsDriving: 1 }, 'ac')
    for (let i = 0; i < 30; i++) {
      const ref = { id: `r${i}`, date: '', sessionId: 's', sim: 'ac', car: '', track: '', laps: 3, clipPct: 0, perLap: [], perCorner: [], peakFfb: 0.3, lockPct: 0, reversalsPerMin: 0, change: { gainPct: 10, dampingPct: 5 }, lines: [] }
      w = acceptRefinement({ ...w, refinements: [ref] }, ref, rec())
    }
    expect(w.adjust.ac!.gain).toBeLessThanOrEqual(200)
    expect(w.adjust.ac!.damping).toBeLessThanOrEqual(100)
  })
})

describe('healthy practice: break reminders', () => {
  it('reminds once per interval of continuous connected driving and resets after a real break', () => {
    let s = { start: null as number | null, lastSeen: null as number | null, shown: 0 }
    const t0 = 1_000_000_000_000, min = 60000
    let reminders = 0
    for (let m = 0; m <= 130; m++) { const r = breakState(s, true, t0 + m * min, 60); s = r.state; if (r.remind) reminders++ }
    expect(reminders).toBe(2) // at 60 and 120 minutes
    const gap = breakState(s, false, t0 + 145 * min, 60); s = gap.state // 15 min away from the rig
    expect(s.start).toBeNull()
    const back = breakState(s, true, t0 + 146 * min, 60)
    expect(back.minutes).toBe(0)
    expect(breakState({ start: t0, lastSeen: t0, shown: 0 }, true, t0 + 600 * min, 0).remind).toBe(false) // off
    expect(HEALTHY_PRACTICE.length).toBeGreaterThanOrEqual(4)
  })
})

describe('race.ini crash recovery', () => {
  it('restores the user’s original race.ini at start-up when a backup was left behind, unless AC is running', async () => {
    const { recoverRaceIni, BACKUP_NAME } = await import('../src/main/ac/launcher')
    const docs = mkdtempSync(join(tmpdir(), 'apex-raceini-'))
    mkdirSync(join(docs, 'cfg'))
    writeFileSync(join(docs, 'cfg', 'race.ini'), '[RACE]\nMODEL=apex_written\n')
    writeFileSync(join(docs, 'cfg', BACKUP_NAME), '[RACE]\nMODEL=users_original\n')
    expect(await recoverRaceIni(docs, async () => true)).toBe('ac-running')
    expect(readFileSync(join(docs, 'cfg', 'race.ini'), 'utf8')).toContain('apex_written')
    expect(await recoverRaceIni(docs, async () => false)).toBe('restored')
    expect(readFileSync(join(docs, 'cfg', 'race.ini'), 'utf8')).toContain('users_original')
    expect(existsSync(join(docs, 'cfg', BACKUP_NAME))).toBe(false)
    expect(await recoverRaceIni(docs, async () => false)).toBeNull()
  })
})

describe('storage: a corrupt save is kept, not silently replaced', () => {
  it('copies an unreadable JSON file aside before falling back', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'apex-store-'))
    process.env.APEX_DATA_DIR = dir
    writeFileSync(join(dir, 'career.json'), '{"credits": 1234, "cars": [')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { store } = await import('../src/main/storage')
    const st = await store.career()
    expect(st.credits).not.toBe(1234)
    const kept = readdirSync(dir).filter((f) => f.startsWith('career.corrupt-'))
    expect(kept.length).toBe(1)
    expect(readFileSync(join(dir, kept[0]), 'utf8')).toContain('"credits": 1234')
    delete process.env.APEX_DATA_DIR
  })
})
