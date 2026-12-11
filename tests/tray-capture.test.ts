// v1.5.2 Liam's must-have: telemetry capture keeps working FULLY while the window is destroyed (tray mode).
// The real TelemetryManager + the real capture wiring (src/main/telemetry/wiring.ts, the same function index.ts uses) + the real
// storage module run a simulated session twice with the same clock: once with a window open, once with the race tray holding the
// app and the window destroyed. Every frame pushed, lap and sample must end up stored, identical byte for byte.
import { mkdtempSync, readFileSync, readdirSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterAll, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => tmpdir() }, safeStorage: { isEncryptionAvailable: () => false } }))

import { RaceTray } from '../src/main/raceTray'
import { TelemetryManager } from '../src/main/telemetry/manager'
import { captureEvents } from '../src/main/telemetry/wiring'
import { store } from '../src/main/storage'
import { DEFAULT_SETTINGS, type Session } from '../src/shared/types'

const FIXED = new Date('2026-12-11T20:00:00Z')
const SIM_SECONDS = 330 // ~3 laps of the demo circuit at 60 Hz

interface Run { held: string[]; framesPushed: number; lapEvents: number; sessionsChangedEvents: number; toWindow: string[]; queued: string[]; session: Session | null; files: string[]; indexLaps: number | null; dir: string }

async function run(headless: boolean): Promise<Run> {
  const dir = mkdtempSync(join(tmpdir(), headless ? 'apex-tray-headless-' : 'apex-tray-window-'))
  process.env.APEX_DATA_DIR = dir
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date', 'performance'] })
  vi.setSystemTime(FIXED)

  const toWindow: string[] = []
  const queued: string[] = []
  let winDestroyed = false
  const win = { isDestroyed: () => winDestroyed, getBounds: () => ({ x: 0, y: 0, width: 1500, height: 900 }), isMaximized: () => false, destroy: () => { winDestroyed = true } }
  const tray = new RaceTray({
    settings: () => DEFAULT_SETTINGS, getWindow: () => (winDestroyed ? null : win), createWindow: async () => win, bringToFront: () => {},
    requestSnapshot: async () => ({ route: 'career', trackKey: null, selectedSessionId: null, careerTab: 'weekend', careerSel: null, careerEntered: true, acLaunch: null, gridPlans: {} }),
    sendToWindow: () => {}, ui: { show: () => true, update: () => {}, hide: () => {} }, persist: { read: async () => null, write: async () => {} },
    quit: () => {}, isAcRunning: async () => false, readResult: async () => null, log: () => {}
  })
  // identical to index.ts: renderer-bound events go to the tray when it holds the app, otherwise to the window
  const send = (channel: string, payload: unknown) => {
    if (tray.route(channel, payload)) { queued.push(channel); return }
    if (!winDestroyed) toWindow.push(channel)
    void payload
  }
  let framesPushed = 0
  const manager = new TelemetryManager({ ...DEFAULT_SETTINGS, autoDetect: false, simhub: { ...DEFAULT_SETTINGS.simhub, enabled: false } }, captureEvents({ saveSession: (s) => store.saveSession(s), send, fixtureAllowed: () => true }))
  const rec = (manager as unknown as { recorder: { push: (f: unknown) => void } }).recorder
  const push = rec.push.bind(rec)
  rec.push = (f) => { framesPushed++; push(f) }

  if (headless) {
    await tray.begin({ method: 'cm', iniPath: 'x', startedAt: 1, docs: dir, spec: { tag: { kind: 'weekend', id: 'wk', label: 'Race' }, car: { model: 'c' }, track: { folder: 't' } } as never })
    expect(winDestroyed).toBe(true) // the renderer is gone for the whole session below
  }

  manager.startDemo('brands-indy')
  for (let i = 0; i < SIM_SECONDS; i++) await vi.advanceTimersByTimeAsync(1000)
  manager.stopDemo() // closes + saves the session (what the sim exiting does)
  vi.useRealTimers()
  // let the async file writes settle
  await vi.waitFor(async () => { const idx = await store.index(); expect(idx.length).toBe(1); expect(idx[0].lapCount).toBeGreaterThan(2) }, { timeout: 5000 })
  await new Promise((r) => setTimeout(r, 150))
  const idx = await store.index()
  const sdir = join(dir, 'sessions')
  const files = readdirSync(sdir).filter((f) => f.endsWith('.json'))
  const session = idx[0] ? await store.session(idx[0].id) : null
  const held = ((tray as unknown as { queue: { snapshot: () => { channel: string }[] } }).queue.snapshot()).map((e) => e.channel)
  return { held, framesPushed, lapEvents: [...queued, ...toWindow].filter((c) => c === 'telemetry:lap').length, sessionsChangedEvents: [...queued, ...toWindow].filter((c) => c === 'sessions:changed').length, toWindow, queued, session, files, indexLaps: idx[0]?.lapCount ?? null, dir }
}

describe('telemetry capture with the window destroyed (tray mode)', () => {
  const results: { withWindow?: Run; headless?: Run } = {}
  afterAll(() => { vi.useRealTimers() })

  it('records a full simulated session with a window open (control)', async () => {
    results.withWindow = await run(false)
    const r = results.withWindow
    expect(r.framesPushed).toBeGreaterThan(15000)
    expect(r.session!.laps.length).toBeGreaterThan(2)
    expect(r.toWindow).toContain('telemetry:lap')
  }, 120_000)

  it('records the same session with the window destroyed: every frame pushed, every lap and every trace sample stored, identical to the control', async () => {
    results.headless = await run(true)
    const a = results.withWindow!, b = results.headless!
    // nothing reached a window (there was none)…
    expect(b.toWindow).toEqual([])
    // …the renderer-bound copies were queued instead (laps) or dropped (frames)…
    expect(b.queued.filter((c) => c === 'telemetry:lap').length).toBe(b.session!.laps.length)
    expect(b.queued).toContain('telemetry:frame') // offered to the tray…
    expect(b.held).not.toContain('telemetry:frame') // …which drops live UI streams instead of buffering ~10k frames
    expect(b.held.filter((c) => c === 'telemetry:lap').length).toBe(b.session!.laps.length)
    // …and capture was unaffected: same number of frames fed in, same laps, same samples, same bytes on disk.
    expect(b.framesPushed).toBe(a.framesPushed)
    expect(b.session!.laps.length).toBe(a.session!.laps.length)
    const samples = (s: Session) => s.laps.reduce((n, l) => n + l.trace.t.length, 0)
    expect(samples(b.session!)).toBe(samples(a.session!))
    expect(samples(b.session!)).toBeGreaterThan(1000)
    for (const [i, lap] of b.session!.laps.entries()) {
      const ch = Object.values(lap.trace) as unknown[]
      for (const c of ch) if (Array.isArray(c)) expect(c.length).toBe(lap.trace.t.length) // no channel lost a sample
      expect(lap.time).toBe(a.session!.laps[i].time)
    }
    expect(b.files).toHaveLength(1)
    expect(b.indexLaps).toBe(a.indexLaps)
    expect(readFileSync(join(b.dir, 'sessions', b.files[0]), 'utf8')).toBe(readFileSync(join(a.dir, 'sessions', a.files[0]), 'utf8'))
    // eslint-disable-next-line no-console
    console.log(`[tray capture] frames pushed ${b.framesPushed}; laps stored ${b.session!.laps.length}; trace samples stored ${samples(b.session!)} (window open: ${samples(a.session!)}); lap events held for the window ${b.held.filter((c) => c === 'telemetry:lap').length}`)
  }, 120_000)
})
