// @vitest-environment jsdom
// Phase 2/3 renderer: B1 corner replay (incl. reduced motion), B4 one-click drill, A5 Hall of Fame retire flow,
// C1 setup wizard, C3 backups card, C5 keyboard shortcuts / help dialog / skip link / landmarks.
// Every session, lap, career and report here is FIXTURE data.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { readFileSync } from 'fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fixtureLap, fixtureSession } from './helpers/fixtureLaps'
vi.setConfig({ testTimeout: 30000 })
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const calls: string[] = []
const saved: unknown[] = []
const FIXTURE_REPORT = { at: '2026-12-01T12:00:00.000Z', acRoot: null, ready: false, requiredMissing: ['ac', 'cm'], items: [
  { id: 'ac', label: 'Assetto Corsa', badge: 'Not found', detected: false, optional: false, detail: 'FIXTURE', guidance: 'FIXTURE guidance' },
  { id: 'cm', label: 'Content Manager', badge: 'Not found', detected: false, optional: false, detail: 'FIXTURE', guidance: 'FIXTURE guidance' },
  { id: 'csp', label: 'Custom Shaders Patch', badge: 'Detected', detected: true, optional: false, detail: 'FIXTURE', guidance: null },
  { id: 'twoReal', label: '2REAL Traffic', badge: 'Optional', detected: false, optional: true, detail: 'FIXTURE', guidance: 'FIXTURE' }
] }
;(window as unknown as { apex: unknown }).apex = {
  settings: { set: async (s: unknown) => { saved.push(s) }, get: async () => ({}) },
  career: { set: async () => true, get: async () => ({}) },
  setup: { check: async () => { calls.push('setup:check'); return { ok: true, value: FIXTURE_REPORT } }, pickAcFolder: async () => null },
  hall: { get: async () => ({ ok: true, value: { v: 1, entries: [] } }), add: async (e: { id: string }) => { calls.push('hall:add'); return { ok: true, value: { v: 1, entries: [e] } } } },
  saves: {
    backups: async () => ({ ok: true, value: [{ file: 'career-20261201-120000-000-auto.json', kind: 'auto', savedAt: '2026-12-01T12:00:00.000Z', bytes: 100, summary: { started: true, seasons: 1, races: 3, wins: 1, credits: 4200, licences: 0, act: 1 } }] }),
    exportCareer: async () => { calls.push('export'); return { ok: true, value: { file: '/tmp/FIXTURE.apexcareer.json', summary: { started: true, seasons: 1, races: 3, wins: 1, credits: 4200, licences: 0, act: 1 }, checksum: 'sha256:x' } } },
    importCareer: async () => ({ ok: false, error: 'FIXTURE checksum mismatch' }),
    restoreBackup: async () => ({ ok: true, value: { career: { started: true, credits: 4200, seasons: [], ledger: [], cars: [] }, safety: 'career-x-pre-restore.json' } }),
    adopt: async () => { calls.push('adopt'); return { ok: true, value: true } },
    openBackups: async () => true
  },
  tray: {}, startup: {}
}

const { useApp } = await import('../src/renderer/src/lib/store')
const { DEFAULT_SETTINGS } = await import('../src/shared/types')
const { CornerReplay } = await import('../src/renderer/src/components/CornerReplay')
const { CoachingLoopCard } = await import('../src/renderer/src/components/CoachingLoopCard')
const { KeyboardShortcuts } = await import('../src/renderer/src/components/KeyboardShortcuts')
const { SetupWizard, useSetupWizard } = await import('../src/renderer/src/components/SetupWizard')
const { CareerBackupsCard } = await import('../src/renderer/src/components/CareerBackupsCard')
const { HallOfFame } = await import('../src/renderer/src/pages/career/HallOfFame')
const { useCareer } = await import('../src/renderer/src/lib/career')
const { shortcutFor, isTypingTarget, ALT_SHORTCUTS, CHORD_TIMEOUT_MS } = await import('../src/shared/a11y/shortcuts')
const { trapKey } = await import('../src/renderer/src/lib/a11yDialog')
const { REPLAY_EMPTY_NO_TRACE } = await import('../src/shared/replay/cornerReplay')

const FIXTURE = fixtureSession([fixtureLap(1), fixtureLap(2, { slow: 1, early: 30 }), fixtureLap(3, { slow: 1, early: 40 })])
let root: Root | null = null
let host: HTMLDivElement
async function mount(el: React.ReactNode) { host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); await act(async () => { root!.render(el) }); await act(async () => { await new Promise((r) => setTimeout(r, 20)) }); return host }
afterEach(async () => { if (root) await act(async () => root!.unmount()); root = null; document.body.innerHTML = ''; calls.length = 0 })
const calm = (on: boolean) => useApp.setState({ settings: { ...DEFAULT_SETTINGS, reducedMotion: on }, ready: true, onboarding: false } as never)

describe('B1 corner replay UI', () => {
  it('animated mode: Play / Pause, 0.5× 1× 2×, scrub bar, corner selector and readouts', async () => {
    calm(false)
    const h = await mount(<CornerReplay session={FIXTURE} />)
    expect(h.querySelector('[data-testid="corner-replay-play"]')?.textContent).toMatch(/Play/)
    for (const v of ['0.5', '1', '2']) expect(h.querySelector(`[data-testid="corner-replay-speed-${v}"]`)).toBeTruthy()
    expect(h.querySelector('[data-testid="corner-replay-scrub"]')).toBeTruthy()
    expect(h.querySelectorAll('[data-testid="corner-replay-corner"] option').length).toBeGreaterThan(2)
    expect(h.querySelector('[data-testid="corner-replay-readouts"]')?.textContent).toMatch(/Speed.*km\/h.*Throttle.*Brake.*Gear.*Steering.*Delta/s)
    await act(async () => { (h.querySelector('[data-testid="corner-replay-play"]') as HTMLButtonElement).click() })
    expect(h.querySelector('[data-testid="corner-replay-play"]')?.textContent).toMatch(/Pause/)
  })
  it('reduced motion: no playback loop or Play button, the marker moves only by scrubbing or jumping', async () => {
    calm(true)
    const raf = vi.spyOn(window, 'requestAnimationFrame')
    const h = await mount(<CornerReplay session={FIXTURE} />)
    expect(h.querySelector('[data-testid="corner-replay-play"]')).toBeNull()
    expect(h.querySelector('[data-testid="corner-replay-speed-1"]')).toBeNull()
    const marker = () => h.querySelector('[data-testid="corner-replay-marker"]')!.getAttribute('cx')
    const before = marker()
    const scrub = h.querySelector('[data-testid="corner-replay-scrub"]') as HTMLInputElement
    await act(async () => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; set.call(scrub, '20'); scrub.dispatchEvent(new Event('input', { bubbles: true })) })
    expect(marker()).not.toBe(before)
    const sel = h.querySelector('[data-testid="corner-replay-corner"]') as HTMLSelectElement
    await act(async () => { sel.value = sel.options[1].value; sel.dispatchEvent(new Event('change', { bubbles: true })) })
    expect(raf).not.toHaveBeenCalled()
    raf.mockRestore()
  })
  it('clear empty state without a position trace', async () => {
    calm(false)
    const h = await mount(<CornerReplay session={fixtureSession([fixtureLap(1, { xy: false }), fixtureLap(2, { xy: false })])} />)
    expect(h.querySelector('[data-testid="corner-replay-empty"]')?.textContent).toBe(REPLAY_EMPTY_NO_TRACE)
  })
})

describe('B4 one-click drill', () => {
  it('opens the Academy at the recommended week', async () => {
    calm(false); useApp.setState({ route: 'coach', academyFocus: null } as never)
    const h = await mount(<CoachingLoopCard session={FIXTURE} />)
    const btn = h.querySelector('[data-testid="coaching-loop-open"]') as HTMLButtonElement
    expect(btn).toBeTruthy()
    await act(async () => { btn.click() })
    expect(useApp.getState().route).toBe('programme')
    expect(useApp.getState().academyFocus?.weekId).toMatch(/^m\d+w\d$/)
  })
})

describe('C5 keyboard shortcuts and dialogs', () => {
  const k = (key: string, o: Partial<{ altKey: boolean; code: string; target: unknown; shiftKey: boolean }> = {}) => ({ key, altKey: false, ctrlKey: false, metaKey: false, ...o })
  it('Alt+1…6, g chords and ? ; never while typing', () => {
    expect(ALT_SHORTCUTS).toHaveLength(6)
    expect(shortcutFor(k('1', { altKey: true, code: 'Digit1' }), null, 0)).toEqual({ kind: 'go', route: 'dashboard' })
    expect(shortcutFor(k('5', { altKey: true, code: 'Digit5' }), null, 0)).toEqual({ kind: 'go', route: 'career' })
    expect(shortcutFor(k('9', { altKey: true, code: 'Digit9' }), null, 0)).toBeNull()
    expect(shortcutFor(k('?'), null, 0)).toEqual({ kind: 'help' })
    expect(shortcutFor(k('g'), null, 0)).toEqual({ kind: 'chord' })
    expect(shortcutFor(k('a'), 1000, 1500)).toEqual({ kind: 'go', route: 'programme' })
    expect(shortcutFor(k('a'), 1000, 1000 + CHORD_TIMEOUT_MS + 1)).toBeNull()
    const input = document.createElement('input')
    expect(isTypingTarget(input)).toBe(true)
    expect(shortcutFor(k('?', { target: input }), null, 0)).toBeNull()
    expect(isTypingTarget(Object.assign(document.createElement('input'), { type: 'checkbox' }))).toBe(false)
  })
  it('? opens the help dialog: focus moves in, Tab is trapped, Escape closes and focus returns', async () => {
    useApp.setState({ ready: true, onboarding: false, route: 'dashboard' } as never)
    const opener = document.createElement('button'); opener.textContent = 'FIXTURE opener'; document.body.appendChild(opener); opener.focus()
    const h = await mount(<KeyboardShortcuts />)
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '?', bubbles: true })) })
    const dlg = document.querySelector('[data-testid="shortcut-help"]') as HTMLElement
    expect(dlg).toBeTruthy()
    expect(dlg.getAttribute('role')).toBe('dialog'); expect(dlg.getAttribute('aria-modal')).toBe('true'); expect(dlg.getAttribute('aria-labelledby')).toBe('kbd-title')
    expect(dlg.contains(document.activeElement)).toBe(true)
    // Shift+Tab on the first control wraps to the last
    const ev = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
    await act(async () => { document.activeElement!.dispatchEvent(ev) })
    expect(dlg.contains(document.activeElement)).toBe(true)
    await act(async () => { dlg.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })) })
    expect(document.querySelector('[data-testid="shortcut-help"]')).toBeNull()
    expect(document.activeElement).toBe(opener)
    void h
  })
  it('Alt+5 jumps to Career; keys inside another open dialog are left alone', async () => {
    useApp.setState({ ready: true, onboarding: false, route: 'dashboard' } as never)
    await mount(<KeyboardShortcuts />)
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '5', code: 'Digit5', altKey: true, bubbles: true })) })
    expect(useApp.getState().route).toBe('career')
    const other = document.createElement('div'); other.setAttribute('aria-modal', 'true'); document.body.appendChild(other)
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', code: 'Digit1', altKey: true, bubbles: true })) })
    expect(useApp.getState().route).toBe('career')
  })
  it('trapKey wraps focus both ways', () => {
    const box = document.createElement('div'); const a = document.createElement('button'); const b = document.createElement('button'); box.append(a, b); document.body.appendChild(box)
    b.focus(); const e1 = { key: 'Tab', shiftKey: false, preventDefault: vi.fn() }
    expect(trapKey(e1, box, b, () => {})).toBe(true); expect(document.activeElement).toBe(a)
    const close = vi.fn(); trapKey({ key: 'Escape', shiftKey: false, preventDefault: vi.fn() }, box, a, close); expect(close).toHaveBeenCalled()
  })
  it('skip link, landmarks, focus-visible outlines in the app shell', () => {
    const app = readFileSync('src/renderer/src/App.tsx', 'utf8'), css = readFileSync('src/renderer/src/styles.css', 'utf8')
    expect(app).toMatch(/<a href="#main-content" className="skip-link"/); expect(app).toMatch(/>Skip to content<\/a>/)
    expect(app).toMatch(/<main className="main" id="main-content" tabIndex=\{-1\}/)
    expect(app).toMatch(/<nav aria-label="Main navigation"/)
    expect(app).toMatch(/aria-current=\{active \? 'page' : undefined\}/)
    expect(css).toMatch(/\.skip-link:focus/); expect(css).toMatch(/:focus-visible/); expect(css).toMatch(/\.sr-only/)
  })
})

describe('C1 setup wizard UI', () => {
  it('shows each check with its badge and guidance; Finish saves completion', async () => {
    useApp.setState({ settings: { ...DEFAULT_SETTINGS }, ready: true } as never); saved.length = 0
    useSetupWizard.setState({ open: true })
    await mount(<SetupWizard />)
    await act(async () => { await new Promise((r) => setTimeout(r, 30)) })
    const dlg = document.querySelector('[data-testid="setup-wizard"]') as HTMLElement
    expect(dlg.getAttribute('role')).toBe('dialog')
    const badges = Object.fromEntries([...dlg.querySelectorAll('[data-item]')].map((li) => [li.getAttribute('data-item'), li.getAttribute('data-badge')]))
    expect(badges).toEqual({ ac: 'Not found', cm: 'Not found', csp: 'Detected', twoReal: 'Optional' })
    expect(dlg.textContent).toMatch(/FIXTURE guidance/)
    expect(dlg.querySelector('[data-testid="setup-pick-ac"]')).toBeTruthy()
    await act(async () => { (dlg.querySelector('[data-testid="setup-finish"]') as HTMLButtonElement).click() })
    expect((saved.at(-1) as { setup: { completedAt?: string } }).setup.completedAt).toBeTruthy()
    expect(useSetupWizard.getState().open).toBe(false)
  })
})

describe('C3 backups card', () => {
  it('lists rolling backups, exports, and shows an import refusal', async () => {
    const h = await mount(<CareerBackupsCard />)
    expect(h.querySelectorAll('[data-testid="career-backups-list"] tbody tr')).toHaveLength(1)
    expect(h.textContent).toMatch(/1 season · 3 races · 1 win · 4,200 AC¢/)
    await act(async () => { (h.querySelector('[data-testid="career-export"]') as HTMLButtonElement).click() })
    expect(h.textContent).toMatch(/Exported to \/tmp\/FIXTURE/)
    await act(async () => { (h.querySelector('[data-testid="career-import"]') as HTMLButtonElement).click() })
    expect(h.querySelector('[role="alert"]')?.textContent).toMatch(/Import refused: FIXTURE checksum mismatch/)
  })
  it('restoring asks first, then adopts the career (trophy sidecar reset) and replaces it', async () => {
    const replace = vi.fn(async () => {})
    useCareer.setState({ replace } as never)
    const h = await mount(<CareerBackupsCard />)
    await act(async () => { (h.querySelector('[aria-label^="Restore the backup"]') as HTMLButtonElement).click() })
    expect(h.querySelector('[data-testid="career-import-confirm"]')).toBeTruthy()
    expect(replace).not.toHaveBeenCalled()
    await act(async () => { (h.querySelector('[data-testid="career-import-apply"]') as HTMLButtonElement).click() })
    expect(calls).toContain('adopt'); expect(replace).toHaveBeenCalledTimes(1)
  })
})

describe('A5 Hall of Fame UI', () => {
  it('empty state, then retire with a confirmation dialog; the archive keeps the entry', async () => {
    const { emptyCareer } = await import('../src/shared/career/engine')
    const replace = vi.fn(async () => {})
    useCareer.setState({ st: { ...emptyCareer(), started: true, startedAt: '2026-06-01T09:00:00.000Z', credits: 1234 }, replace, setToast: vi.fn() } as never)
    useApp.setState({ profile: { ...useApp.getState().profile, name: 'FIXTURE Driver' } } as never)
    const h = await mount(<HallOfFame />)
    expect(h.querySelector('[data-testid="hall-empty"]')).toBeTruthy()
    await act(async () => { (h.querySelector('[data-testid="hall-retire"]') as HTMLButtonElement).click() })
    const dlg = document.querySelector('[data-testid="hall-retire-dialog"]') as HTMLElement
    expect(dlg.getAttribute('role')).toBe('dialog')
    expect(calls).not.toContain('hall:add')
    await act(async () => { (dlg.querySelector('[data-testid="hall-retire-confirm"]') as HTMLButtonElement).click() })
    expect(calls).toEqual(expect.arrayContaining(['hall:add', 'adopt']))
    expect(replace).toHaveBeenCalledTimes(1)
    expect((replace.mock.calls[0] as unknown[])[0]).toMatchObject({ started: false })
    expect(h.querySelectorAll('[data-testid="hall-entry"]')).toHaveLength(1)
    expect(h.textContent).toMatch(/FIXTURE Driver/)
  })
})
