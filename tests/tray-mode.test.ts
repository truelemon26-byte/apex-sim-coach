// v1.5.2 "Tray during races": shared logic + the main-process RaceTray with fakes (no Electron, no AC).
import { describe, expect, it, vi } from 'vitest'
import { EventQueue, MAX_QUEUED, TRAY_TEXT, fitBounds, fmtElapsed, landingFor, reopenEnabled, trayEnabled, trayMenu, type RendererSnapshot } from '../src/shared/trayMode'
import { RaceTray, type ActiveRace, type Persisted, type RaceTrayDeps, type WinLike } from '../src/main/raceTray'
import { DEFAULT_SETTINGS, type Settings } from '../src/shared/types'

const snap = (o: Partial<RendererSnapshot> = {}): RendererSnapshot => ({ route: 'career', trackKey: null, selectedSessionId: null, careerTab: 'weekend', careerSel: 'r3', careerEntered: true, acLaunch: { tagId: 'wk-1', label: 'Race · Magione', roundId: 'r3', kind: 'race', at: '2026-12-11T20:00:00Z' }, gridPlans: { r3: { fixture: true } }, ...o })
const race = (o: Partial<{ kind: string; id: string; fixture: boolean; label: string }> = {}): ActiveRace => ({ method: 'cm', iniPath: 'C:/x/race.ini', startedAt: 1000, docs: 'C:/Docs/Assetto Corsa', spec: { tag: { kind: o.kind ?? 'weekend', id: o.id ?? 'wk-1', label: o.label ?? 'Race · Magione', ...(o.fixture ? { fixture: true } : {}) }, car: { model: 'abarth500' }, track: { folder: 'magione' } } as never })
const tick = () => new Promise((r) => setTimeout(r, 0))

class FakeWin implements WinLike {
  destroyed = false; sent: [string, unknown][] = []
  constructor(public bounds = { x: 100, y: 80, width: 1500, height: 900 }, public max = false, public peek = false, public onClosed: () => void = () => {}) {}
  isDestroyed() { return this.destroyed }
  getBounds() { return this.bounds }
  isMaximized() { return this.max }
  destroy() { if (this.destroyed) return; this.destroyed = true; this.onClosed() }
}

function rig(o: { settings?: Partial<Settings>; snapshot?: RendererSnapshot | null; trayOk?: boolean; env?: Record<string, string> } = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...o.settings } as Settings
  const state = { win: new FakeWin() as FakeWin | null, created: [] as { bounds?: unknown; peek?: boolean; maximised?: boolean }[], front: [] as FakeWin[], menu: [] as unknown[], trayVisible: false, persisted: null as Persisted | null, quit: 0, log: [] as string[], acRunning: false, result: null as unknown, watched: 0 }
  const events: string[] = []
  const d: RaceTrayDeps = {
    settings: () => settings,
    getWindow: () => (state.win && !state.win.destroyed ? state.win : null),
    createWindow: async (c) => { state.created.push({ bounds: c.bounds, peek: c.peek, maximised: c.maximised }); const w = new FakeWin(c.bounds ?? undefined, !!c.maximised, !!c.peek, c.onClosed); if (!c.peek) state.win = w; return w },
    bringToFront: (w) => { state.front.push(w as FakeWin) },
    requestSnapshot: async () => (o.snapshot === undefined ? snap() : o.snapshot),
    sendToWindow: (w, ch, p) => { (w as FakeWin).sent.push([ch, p]) },
    ui: { show: (items) => { if (o.trayOk === false) return false; state.trayVisible = true; state.menu = items; return true }, update: (items) => { state.menu = items }, hide: () => { state.trayVisible = false } },
    persist: { read: async () => state.persisted, write: async (p) => { state.persisted = p } },
    quit: () => { state.quit++ },
    isAcRunning: async () => state.acRunning,
    readResult: async () => state.result,
    resumeWatch: () => { state.watched++ },
    log: (m) => state.log.push(m),
    env: o.env ?? {}
  }
  const rt = new RaceTray(d)
  rt.registerHook({ name: 'a', pause: () => events.push('pause:a'), resume: () => events.push('resume:a') })
  rt.registerHook({ name: 'b', pause: () => events.push('pause:b'), resume: () => events.push('resume:b') })
  return { rt, state, events, settings }
}
const result = (tag = 'wk-1') => ({ tag: { kind: 'weekend', id: tag, label: 'Race · Magione' }, method: 'cm', result: { ok: true, playerLaps: [] }, file: 'race_out.json', crash: null, bench: null })

describe('settings defaults and menu', () => {
  it('both options default to ON and turn off only when explicitly false', () => {
    expect(trayEnabled({})).toBe(true); expect(reopenEnabled({})).toBe(true)
    expect(trayEnabled({ trayDuringRaces: false })).toBe(false); expect(reopenEnabled({ trayReopen: false })).toBe(false)
    expect(trayEnabled(DEFAULT_SETTINGS)).toBe(true)
  })
  it('menu = Show Apex Coach, a disabled "Race in progress" status line, Quit', () => {
    const m = trayMenu('tray', 'Race · Magione')
    expect(m.map((i) => i.id)).toEqual(['show', 'status', 'quit'])
    expect(m[0].label).toBe('Show Apex Coach'); expect(m[2].label).toBe('Quit')
    expect(m[1].label).toMatch(/^Race in progress/); expect(m[1].enabled).toBe(false)
    expect(trayMenu('waiting', 'x')[1].label).toBe(TRAY_TEXT.statusFinished)
    expect(trayMenu('peek', 'x')[1].enabled).toBe(false)
  })
  it('elapsed time formatting', () => { expect(fmtElapsed(65_000)).toBe('1:05'); expect(fmtElapsed(3_725_000)).toBe('1:02:05'); expect(fmtElapsed(-5)).toBe('0:00') })
})

describe('EventQueue', () => {
  it('keeps laps/restarts/results, coalesces refresh hints, drops live streams', () => {
    const q = new EventQueue()
    expect(q.push('telemetry:frame', {})).toBe(false); expect(q.push('telemetry:status', [])).toBe(false); expect(q.push('telemetry:callout', {})).toBe(false)
    expect(q.push('packs:progress', {})).toBe(false); expect(q.push('voice:download', {})).toBe(false)
    q.push('telemetry:lap', { n: 1 }); q.push('sessions:changed', null); q.push('telemetry:restart', { r: 1 }); q.push('telemetry:lap', { n: 2 }); q.push('sessions:changed', null); q.push('progress:changed', { p: 1 })
    q.push('ac:result', { done: true })
    const out = q.drain()
    expect(out.map((e) => e.channel)).toEqual(['telemetry:lap', 'telemetry:restart', 'telemetry:lap', 'sessions:changed', 'progress:changed', 'ac:result'])
    expect(q.length).toBe(0)
  })
  it('is capped: the oldest lap goes first, results are never dropped', () => {
    const q = new EventQueue()
    for (let i = 0; i < MAX_QUEUED + 50; i++) q.push('telemetry:lap', { i })
    expect(q.length).toBe(MAX_QUEUED)
    q.push('ac:result', { r: 1 })
    expect(q.drain().at(-1)?.channel).toBe('ac:result')
  })
})

describe('landing screen', () => {
  it('finished: weekend → Race weekend tab on that round; try-out/benchmark → try-out; rival → rivals', () => {
    expect(landingFor(snap(), 'weekend', 'finished')).toEqual({ route: 'career', careerTab: 'weekend', careerSel: 'r3' })
    expect(landingFor(snap({ acLaunch: { tagId: 't', label: 'x', tryout: true, at: '' } }), 'tryout', 'finished').careerTab).toBe('tryout')
    expect(landingFor(snap({ acLaunch: { tagId: 't', label: 'x', bench: true, at: '' } }), 'bench', 'finished').careerTab).toBe('tryout')
    expect(landingFor(snap({ acLaunch: { tagId: 't', label: 'x', challengeId: 'c1', at: '' } }), 'rival', 'finished').careerTab).toBe('rivals')
  })
  it('AC closed early / crashed: the screen it came from; never an unknown route', () => {
    expect(landingFor(snap({ route: 'live', careerTab: null, acLaunch: null }), 'hotlap', 'closed-early').route).toBe('live')
    expect(landingFor(snap({ route: 'career', careerTab: 'garage', acLaunch: null }), 'weekend', 'closed-early')).toEqual({ route: 'career', careerTab: 'garage', careerSel: 'r3' })
    expect(landingFor(snap({ route: 'nonsense' }), 'weekend', 'closed-early').route).toBe('career')
    expect(landingFor(null, 'hotlap', 'finished').route).toBe('dashboard')
    expect(landingFor(snap({ route: 'career', careerTab: null, acLaunch: null }), 'x', 'closed-early').careerTab).toBe('hub')
  })
})

describe('saved window bounds', () => {
  const screens = [{ x: 0, y: 0, width: 1920, height: 1040 }]
  it('keeps on-screen bounds', () => expect(fitBounds({ x: 100, y: 80, width: 1500, height: 900 }, screens)).toEqual({ x: 100, y: 80, width: 1500, height: 900 }))
  it('centres a window whose monitor was unplugged', () => {
    const r = fitBounds({ x: 3000, y: 200, width: 1500, height: 900 }, screens)!
    expect(r.x).toBe(210); expect(r.y).toBe(70); expect(r.width).toBe(1500)
  })
  it('clamps to the work area, and returns null with no data', () => {
    expect(fitBounds({ x: 0, y: 0, width: 5000, height: 4000 }, screens)).toMatchObject({ width: 1920, height: 1040 })
    expect(fitBounds(null, screens)).toBeNull(); expect(fitBounds({ x: 0, y: 0, width: 0, height: 0 }, screens)).toBeNull(); expect(fitBounds({ x: 0, y: 0, width: 800, height: 600 }, [])).toBeNull()
  })
})

describe('RaceTray hand-off and return', () => {
  it('hand-off: saves bounds + screen, shows the tray, pauses hooks, destroys the window', async () => {
    const { rt, state, events } = rig()
    const w = state.win!
    expect(await rt.begin(race())).toBe(true)
    expect(w.destroyed).toBe(true)
    expect(rt.phase).toBe('tray')
    expect(state.trayVisible).toBe(true)
    expect((state.menu as { id: string; enabled: boolean }[]).map((i) => i.id)).toEqual(['show', 'status', 'quit'])
    expect(events).toEqual(['pause:a', 'pause:b'])
    expect(state.persisted?.bounds).toEqual({ x: 100, y: 80, width: 1500, height: 900 })
    expect(state.persisted?.snapshot?.careerTab).toBe('weekend')
    expect(rt.keepAlive()).toBe(true)
  })
  it('while away: laps/restarts are queued, frames dropped, nothing reaches a window', async () => {
    const { rt, state } = rig()
    await rt.begin(race())
    expect(rt.route('telemetry:frame', {})).toBe(true)
    expect(rt.route('telemetry:lap', { n: 1 })).toBe(true); expect(rt.route('telemetry:lap', { n: 2 })).toBe(true); expect(rt.route('telemetry:restart', { r: 1 })).toBe(true)
    expect(state.created).toHaveLength(0)
    await new Promise((r) => setTimeout(r, 900))
    expect(state.persisted?.queue.map((e) => e.channel)).toEqual(['telemetry:lap', 'telemetry:lap', 'telemetry:restart'])
  })
  it('race finished: resumes hooks, recreates the window at the saved bounds, brings it to the front, then replays the queue (result last)', async () => {
    const { rt, state, events } = rig()
    await rt.begin(race())
    rt.route('telemetry:lap', { n: 1 })
    rt.route('ac:result', result())
    await tick(); await tick()
    expect(events).toEqual(['pause:a', 'pause:b', 'resume:a', 'resume:b'])
    expect(state.created).toEqual([{ bounds: { x: 100, y: 80, width: 1500, height: 900 }, peek: undefined, maximised: false }])
    expect(state.front).toHaveLength(1)
    expect(state.trayVisible).toBe(false)
    expect(rt.phase).toBe('idle')
    const r = rt.takeRestore()!
    expect(r.landing).toEqual({ route: 'career', careerTab: 'weekend', careerSel: 'r3' })
    expect(r.outcome).toBe('finished')
    expect(r.snapshot?.acLaunch?.tagId).toBe('wk-1')
    await rt.rendererReady(state.win!)
    expect(state.win!.sent.map(([c]) => c)).toEqual(['telemetry:lap', 'ac:result'])
    expect(state.persisted).toBeNull()
    expect(rt.takeRestore()).toBeNull()
    expect(rt.route('telemetry:lap', {})).toBe(false) // back to normal delivery
  })
  it('a maximised window comes back maximised', async () => {
    const { rt, state } = rig(); state.win!.max = true
    await rt.begin(race()); rt.route('ac:result', result()); await tick(); await tick()
    expect(state.created[0].maximised).toBe(true)
  })
  it('AC crashed / closed early (no result): reopens on the screen it came from, nothing dead-ended', async () => {
    const { rt, state } = rig({ snapshot: snap({ route: 'career', careerTab: 'garage', acLaunch: null }) })
    await rt.begin(race({ kind: 'hotlap', id: 'hl-1' }))
    rt.route('ac:result', { tag: { kind: 'hotlap', id: 'hl-1', label: 'x' }, method: 'cm', result: null, file: null, crash: 'access violation', bench: null })
    await tick(); await tick()
    expect(state.created).toHaveLength(1)
    const r = rt.takeRestore()!
    expect(r.outcome).toBe('closed-early'); expect(r.landing.route).toBe('career'); expect(r.landing.careerTab).toBe('garage')
    await rt.rendererReady(state.win!)
    expect(state.win!.sent.at(-1)?.[0]).toBe('ac:result') // the renderer's crash prompt still gets the message
  })
  it('a result that does not match the launch (ok: false) is treated as closed early', async () => {
    const { rt } = rig()
    await rt.begin(race()); rt.route('ac:result', { ...result(), result: { ok: false, reason: 'Result is for another car' } }); await tick(); await tick()
    expect(rt.takeRestore()?.outcome).toBe('closed-early')
  })
  it('the result arriving during the hand-off still reopens the window', async () => {
    const { rt, state } = rig()
    const p = rt.begin(race())
    rt.route('ac:result', result())
    await p; await tick()
    expect(state.created).toHaveLength(1); expect(rt.phase).toBe('idle')
  })
})

describe('RaceTray settings and fallbacks', () => {
  it('"Minimise to tray during races" off: the window is left alone', async () => {
    const { rt, state } = rig({ settings: { trayDuringRaces: false } })
    expect(await rt.begin(race())).toBe(false)
    expect(state.win!.destroyed).toBe(false); expect(state.trayVisible).toBe(false); expect(rt.holding()).toBe(false)
    expect(rt.route('telemetry:lap', {})).toBe(false)
  })
  it('fixture launches and screenshot runs never go to the tray', async () => {
    const a = rig(); expect(await a.rt.begin(race({ fixture: true }))).toBe(false)
    const b = rig({ env: { APEX_SCREENSHOT: '1' } }); expect(await b.rt.begin(race())).toBe(false)
    expect(a.state.win!.destroyed).toBe(false); expect(b.state.win!.destroyed).toBe(false)
  })
  it('no system tray available (or the window cannot report its state): the window stays and nothing is lost', async () => {
    const a = rig({ trayOk: false }); a.rt.route('telemetry:lap', {})
    expect(await a.rt.begin(race())).toBe(false)
    expect(a.state.win!.destroyed).toBe(false); expect(a.rt.holding()).toBe(false); expect(a.events).toEqual([])
    const b = rig({ snapshot: null }); expect(await b.rt.begin(race())).toBe(false); expect(b.state.win!.destroyed).toBe(false)
  })
  it('"Reopen when the race finishes" off: results wait in the tray until Show Apex Coach is clicked', async () => {
    const { rt, state, events } = rig({ settings: { trayReopen: false } })
    await rt.begin(race()); rt.route('telemetry:lap', { n: 1 }); rt.route('ac:result', result()); await tick(); await tick()
    expect(state.created).toHaveLength(0); expect(rt.phase).toBe('waiting'); expect(state.trayVisible).toBe(true)
    expect((state.menu as { label: string }[])[1].label).toBe(TRAY_TEXT.statusFinished)
    expect(events.at(-1)).toBe('resume:b') // background work comes back even though the window hasn't
    expect(rt.keepAlive()).toBe(true)
    await rt.onShow()
    expect(state.created).toHaveLength(1); expect(rt.phase).toBe('idle'); expect(state.trayVisible).toBe(false)
    await rt.rendererReady(state.win!)
    expect(state.win!.sent.map(([c]) => c)).toEqual(['telemetry:lap', 'ac:result'])
  })
})

describe('Show mid-race, quit mid-race, recovery', () => {
  it('Show opens a light window; closing it goes back to tray mode; the race still finishes normally', async () => {
    const { rt, state, events } = rig()
    await rt.begin(race())
    await rt.onShow()
    expect(rt.phase).toBe('peek'); expect(state.created.at(-1)?.peek).toBe(true); expect(state.front).toHaveLength(1)
    expect((state.menu as { label: string }[])[1].label).toMatch(/window open/)
    expect(events).toEqual(['pause:a', 'pause:b']) // still paused: the light window needs none of it
    await rt.onShow() // clicking again just focuses it
    expect(state.created.filter((c) => c.peek)).toHaveLength(1); expect(state.front).toHaveLength(2)
    rt.closePeek()
    expect(rt.phase).toBe('tray'); expect(state.trayVisible).toBe(true)
    rt.route('telemetry:lap', { n: 1 })
    rt.route('ac:result', result()); await tick(); await tick()
    expect(rt.phase).toBe('idle'); expect(events.at(-1)).toBe('resume:b')
  })
  it('the race ending while the light window is open closes it and opens the full window', async () => {
    const { rt, state } = rig()
    await rt.begin(race()); await rt.onShow()
    const peek = state.front[0]
    rt.route('telemetry:lap', { n: 1 }); rt.route('ac:result', result()); await tick(); await tick()
    expect(peek.destroyed).toBe(true)
    expect(state.created.map((c) => !!c.peek)).toEqual([true, false]); expect(rt.phase).toBe('idle')
    expect(rt.takeRestore()?.outcome).toBe('finished')
  })
  it('Quit from the tray mid-race keeps the hand-off record (screen, queued laps) and quits', async () => {
    const { rt, state } = rig()
    await rt.begin(race()); rt.route('telemetry:lap', { n: 1 }); rt.route('telemetry:restart', { r: 1 })
    await rt.onQuit()
    expect(state.quit).toBe(1)
    expect(state.persisted?.queue.map((e) => e.channel)).toEqual(['telemetry:lap', 'telemetry:restart'])
    expect(state.persisted?.race.spec.tag.id).toBe('wk-1')
    expect(rt.keepAlive()).toBe(false) // quitting: window-all-closed may now quit
  })
  it('next start, AC finished meanwhile: the result is read, the queued laps are kept, and the window opens on the results', async () => {
    const a = rig(); await a.rt.begin(race()); a.rt.route('telemetry:lap', { n: 1 }); await a.rt.onQuit()
    const b = rig(); b.state.persisted = a.state.persisted
    b.state.result = { tag: race().spec.tag, method: 'cm', result: { ok: true }, file: 'f', crash: null, bench: null }
    expect(await b.rt.recover()).toBe('result')
    const r = b.rt.takeRestore()!
    expect(r.outcome).toBe('finished'); expect(r.landing.careerTab).toBe('weekend'); expect(r.snapshot?.acLaunch?.tagId).toBe('wk-1')
    await b.rt.rendererReady(b.state.win!)
    expect(b.state.win!.sent.map(([c]) => c)).toEqual(['telemetry:lap', 'ac:result'])
    expect(b.state.persisted).toBeNull()
  })
  it('next start, AC closed without a result: reopens on the screen it came from with a "no result" message for the crash prompt', async () => {
    const a = rig(); await a.rt.begin(race()); await a.rt.onQuit()
    const b = rig(); b.state.persisted = a.state.persisted; b.state.result = null
    expect(await b.rt.recover()).toBe('result')
    expect(b.rt.takeRestore()?.outcome).toBe('closed-early')
    await b.rt.rendererReady(b.state.win!)
    expect((b.state.win!.sent.at(-1)![1] as { result: unknown }).result).toBeNull()
  })
  it('next start, AC still running: watches for the result again and delivers it live', async () => {
    const a = rig(); await a.rt.begin(race()); await a.rt.onQuit()
    const b = rig(); b.state.persisted = a.state.persisted; b.state.acRunning = true
    expect(await b.rt.recover()).toBe('watching'); expect(b.state.watched).toBe(1)
    expect(b.rt.takeRestore()?.outcome).toBeNull()
    await b.rt.rendererReady(b.state.win!)
    expect(b.state.persisted).not.toBeNull() // kept until the live result arrives
    expect(b.rt.route('ac:result', result())).toBe(false) // idle: goes straight to the window
    await tick(); expect(b.state.persisted).toBeNull()
  })
  it('no record → nothing to recover', async () => { const { rt } = rig(); expect(await rt.recover()).toBe('none'); expect(rt.takeRestore()).toBeNull() })
  it('cancelling the launch during the hand-off still ends it', async () => {
    const { rt, state } = rig()
    const p = rt.begin(race()); rt.onCancelled(); await p; await tick()
    expect(rt.phase).toBe('idle'); expect(state.created).toHaveLength(1)
  })
})

describe('what tray mode touches', () => {
  it('only registers UI-side / idle-time work as pausable (never telemetry capture)', async () => {
    const { readFileSync } = await import('fs'); const { join } = await import('path')
    const src = readFileSync(join(__dirname, '..', 'src', 'main', 'index.ts'), 'utf8')
    const hooks = src.split('\n').filter((l) => l.includes('raceTray.registerHook'))
    expect(hooks).toHaveLength(4) // status broadcast, content watchers, Kokoro, voiceover narration (release-demo)
    expect(hooks.some((h) => h.includes("'voiceover narration'"))).toBe(true)
    for (const h of hooks) { expect(h).not.toMatch(/manager\.(stop|restart|start)|flushDriving|adapter|shm/i) }
    // the telemetry manager and the driving-time flush are never stopped by the tray
    expect(src).toMatch(/setInterval\(\(\) => \{ flushDriving\(\)/)
  })
  it('the capture + storage path has no renderer/window dependency', async () => {
    const { readFileSync, readdirSync, statSync } = await import('fs'); const { join } = await import('path')
    const files: string[] = []
    const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.ts$/.test(f)) files.push(p) } }
    const root = join(__dirname, '..', 'src')
    walk(join(root, 'main', 'telemetry')); files.push(join(root, 'main', 'storage.ts'), join(root, 'shared', 'recorder.ts'))
    for (const f of files) expect(readFileSync(f, 'utf8'), f).not.toMatch(/webContents|BrowserWindow|ipcMain|ipcRenderer|raceTray|executeJavaScript/)
  })
})
