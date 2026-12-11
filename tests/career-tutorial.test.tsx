// @vitest-environment jsdom
// Career tutorial: step content matches the career rules, auto-start only once, callout placement, and the tour UI
// (Next/Back/Skip, Esc, missing target → centred card, outcome saved in settings).
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TUTORIAL_STEPS, clampStep, placeCallout, shouldAutoStart } from '../src/renderer/src/components/career/tutorialSteps'
import { CareerTutorial, TutorialButton, useTutorial } from '../src/renderer/src/components/career/CareerTutorial'
import { ROOKIE_LOAN, SPONSOR_BAILOUT } from '../src/shared/career'
import { useApp } from '../src/renderer/src/lib/store'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const text = TUTORIAL_STEPS.map((s) => `${s.title} ${s.body.join(' ')}`).join(' ')

describe('career tutorial steps', () => {
  it('has 6–12 steps with unique ids, titles and text', () => {
    expect(TUTORIAL_STEPS.length).toBeGreaterThanOrEqual(6); expect(TUTORIAL_STEPS.length).toBeLessThanOrEqual(12)
    expect(new Set(TUTORIAL_STEPS.map((s) => s.id)).size).toBe(TUTORIAL_STEPS.length)
    for (const s of TUTORIAL_STEPS) { expect(s.title.length).toBeGreaterThan(3); expect(s.body.length).toBeGreaterThan(0); expect(s.targets.length).toBeGreaterThan(0) }
  })
  it('covers every topic in the brief', () => {
    for (const id of ['hub', 'tryout', 'saves', 'money', 'ledger', 'weekend', 'garage', 'licences', 'sponsors', 'driver', 'legends', 'trophies']) expect(TUTORIAL_STEPS.some((s) => s.id === id), id).toBe(true)
  })
  it('states the real rookie loan and bailout rules', () => {
    const money = TUTORIAL_STEPS.find((s) => s.id === 'money')!.body.join(' ')
    expect(ROOKIE_LOAN).toEqual({ amount: 5000, repayRate: 0.15, maxPerSeason: 1 })
    expect(money).toContain('Rookie loan · 5,000 AC¢'); expect(money).toContain('15% of each prize')
    expect(money).toContain('one rookie loan per season'); expect(money).toContain('once your current loan is repaid')
    expect(money).toContain(`below ${SPONSOR_BAILOUT.threshold.toLocaleString('en-GB')} AC¢`); expect(money).toContain(`${SPONSOR_BAILOUT.amount.toLocaleString('en-GB')} AC¢, once per season`)
    expect(money).toContain('Ledger')
  })
  it('states the Legends unlock rule for the Renault driver', () => {
    const l = TUTORIAL_STEPS.find((s) => s.id === 'legends')!
    expect(l.route).toBe('legends'); expect(l.body.join(' ')).toContain('within 107%'); expect(l.body.join(' ')).toContain('Oulton Park Island')
  })
  it('uses British English', () => {
    expect(text).not.toMatch(/\b(color|center|organize|behavior|license center)\b/i)
  })
  it('every career step names a career tab', () => {
    for (const s of TUTORIAL_STEPS) if (s.route === 'career') expect(s.tab, s.id).toBeTruthy()
  })
})

describe('auto-start rule', () => {
  const base = { route: 'career' as const, careerReady: true, settings: {}, alreadyRan: false }
  it('starts on the first visit to a started career', () => { expect(shouldAutoStart(base)).toBe(true) })
  it('does not start again once completed or skipped', () => {
    expect(shouldAutoStart({ ...base, settings: { careerTutorial: 'completed' } })).toBe(false)
    expect(shouldAutoStart({ ...base, settings: { careerTutorial: 'skipped' } })).toBe(false)
  })
  it('does not start outside career, before the career has begun, or twice in one session', () => {
    expect(shouldAutoStart({ ...base, route: 'dashboard' })).toBe(false)
    expect(shouldAutoStart({ ...base, careerReady: false })).toBe(false)
    expect(shouldAutoStart({ ...base, alreadyRan: true })).toBe(false)
  })
})

describe('callout placement', () => {
  it('centres when the target is missing', () => { expect(placeCallout(null, 1280, 720, 380, 260)).toEqual({ left: 450, top: 230, side: 'centre' }) })
  it('goes beside the target when there is room, and stays inside the window', () => {
    expect(placeCallout({ left: 100, top: 100, width: 300, height: 200 }, 1280, 720, 380, 260).side).toBe('right')
    expect(placeCallout({ left: 800, top: 100, width: 400, height: 200 }, 1280, 720, 380, 260).side).toBe('left')
    const below = placeCallout({ left: 300, top: 20, width: 700, height: 80 }, 1280, 720, 380, 260)
    expect(below.side).toBe('below'); expect(below.left).toBeGreaterThanOrEqual(16)
    expect(placeCallout({ left: 0, top: 0, width: 1280, height: 500 }, 1280, 720, 380, 260).side).toBe('bottom')
    expect(placeCallout({ left: 0, top: 300, width: 1280, height: 420 }, 1280, 720, 380, 260)).toEqual({ left: 450, top: 24, side: 'above' })
  })
  it('clamps step indexes', () => { expect(clampStep(-3)).toBe(0); expect(clampStep(99)).toBe(TUTORIAL_STEPS.length - 1) })
})

describe('tour UI', () => {
  let host: HTMLDivElement, root: Root
  const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  const settle = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 450)) }) }
  const click = async (id: string) => { await act(async () => { q(id)!.click() }); await settle() }
  beforeEach(async () => {
    window.matchMedia ??= ((m: string) => ({ matches: false, media: m, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    vi.spyOn(useApp.getState(), 'saveSettings').mockImplementation(async (s) => { useApp.setState({ settings: s }) })
    useApp.setState({ route: 'career', ready: true })
    useTutorial.setState({ active: false, step: 0, ran: true })
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
    await act(async () => { root.render(<><TutorialButton /><CareerTutorial /></>) })
  })
  afterEach(async () => { await act(async () => { root.unmount() }); host.remove(); document.querySelectorAll('[data-tour]').forEach((e) => e.remove()); vi.restoreAllMocks() })

  it('the Tutorial button starts the tour; Next and Back move; a missing target gives a centred card', async () => {
    expect(q('career-tutorial')).toBeNull()
    await click('career-tutorial-button')
    expect(q('career-tutorial')!.dataset.step).toBe('hub')
    expect(q('career-tutorial')!.dataset.target).toBe('missing')
    expect(q('tutorial-card')!.dataset.side).toBe('centre')
    expect((q('tutorial-back') as HTMLButtonElement).disabled).toBe(true)
    await click('tutorial-next'); expect(q('career-tutorial')!.dataset.step).toBe('money')
    expect(q('tutorial-card')!.textContent).toContain('Rookie loan · 5,000 AC¢')
    await click('tutorial-back'); expect(q('career-tutorial')!.dataset.step).toBe('hub')
  })
  it('spotlights a target that exists', async () => {
    const el = document.createElement('div'); el.setAttribute('data-tour', 'hub-hero'); document.body.appendChild(el)
    el.getBoundingClientRect = () => ({ left: 100, top: 100, width: 300, height: 200, right: 400, bottom: 300, x: 100, y: 100, toJSON() {} })
    await click('career-tutorial-button')
    await act(async () => { await new Promise((r) => requestAnimationFrame(() => r(null))) })
    expect(q('career-tutorial')!.dataset.target).toBe('found')
    expect(q('tutorial-spotlight')).not.toBeNull()
  })
  it('Skip closes the tour and saves "skipped" in settings', async () => {
    await click('career-tutorial-button'); await click('tutorial-skip')
    expect(q('career-tutorial')).toBeNull()
    expect(useApp.getState().settings.careerTutorial).toBe('skipped')
    expect(useApp.getState().saveSettings).toHaveBeenCalled()
  })
  it('Esc closes the tour cleanly', async () => {
    await click('career-tutorial-button')
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) }); await settle()
    expect(q('career-tutorial')).toBeNull()
    expect(useApp.getState().settings.careerTutorial).toBe('skipped')
  })
  it('Done on the last step saves "completed"', async () => {
    await click('career-tutorial-button')
    await act(async () => { useTutorial.getState().setStep(TUTORIAL_STEPS.length - 1) })
    expect(q('tutorial-next')!.textContent).toContain('Done')
    await click('tutorial-next')
    expect(q('career-tutorial')).toBeNull()
    expect(useApp.getState().settings.careerTutorial).toBe('completed')
  })
  it('can be replayed from the Tutorial button after it was skipped', async () => {
    await click('career-tutorial-button'); await click('tutorial-skip')
    await click('career-tutorial-button')
    expect(q('career-tutorial')!.dataset.step).toBe('hub')
  })
})
