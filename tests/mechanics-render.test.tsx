// @vitest-environment jsdom
// Render test for the Car Mechanics "Explainers" screen: switches through every topic and asserts that
// every section (header, diagram, how it works, more/less/tip, symptom → fix) is mounted AND visible.
// Regression for the 1.4.1 bug where only More/Less/Tip showed after a topic switch (Cards stuck at
// the `hidden` variant, opacity 0).
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
import { SYSTEMS } from '../src/shared/mechanics/systems'

vi.mock('../src/renderer/src/lib/store', () => {
  const state = { mechanicsFocus: null, progress: { achievements: [], mechanicsLearned: [] }, saveProgress: () => {}, go: () => {} }
  const useApp = Object.assign(() => state, { getState: () => state, setState: () => {}, subscribe: () => () => {} })
  return { useApp }
})
vi.mock('../src/renderer/src/lib/voice', () => ({ speak: () => {}, stopSpeaking: () => {}, onSpeaking: () => () => {} }))
vi.mock('../src/renderer/src/lib/useBreakdown', () => ({ useBreakdown: () => null }))
vi.mock('../src/renderer/src/lib/useSession', () => ({ reportFor: () => null, useAllSessions: () => ({ sessions: [], loading: false }) }))

const SECTIONS = ['mech-header', 'mech-diagram', 'mech-how', 'mech-more', 'mech-less', 'mech-tip', 'mech-symptoms']
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** visible = mounted, and neither it nor any ancestor is at opacity 0 or display none */
function visible(el: Element | null): boolean {
  for (let e = el as HTMLElement | null; e; e = e.parentElement) {
    const op = e.style?.opacity
    if (op !== undefined && op !== '' && Number(op) < 0.5) return false
    if (e.style?.display === 'none') return false
  }
  return !!el
}

describe('Car Mechanics explainers render every section for every topic', () => {
  let host: HTMLDivElement
  beforeAll(() => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    MotionGlobalConfig.skipAnimations = true
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} }
    host = document.createElement('div'); document.body.appendChild(host)
  })
  afterAll(() => { MotionGlobalConfig.skipAnimations = false })

  it('switches through all topics with every section visible', async () => {
    const { Learn } = await import('../src/renderer/src/pages/Mechanics')
    const { Page } = await import('../src/renderer/src/components/ui')
    const root = createRoot(host)
    await act(async () => { root.render(<Page><Learn /></Page>) })
    await act(async () => { await wait(50) })
    expect(SYSTEMS.length).toBe(21)
    for (const sys of SYSTEMS) {
      const btn = [...host.querySelectorAll('button[data-narrate]')].find((b) => b.getAttribute('data-narrate') === sys.name) as HTMLButtonElement
      expect(btn, sys.name).toBeTruthy()
      await act(async () => { btn.click() })
      await act(async () => { await wait(450) }) // let AnimatePresence finish the exit/enter
      const panel = host.querySelector('[data-testid="mech-explainer"]')!
      expect(panel.textContent, sys.id).toContain(sys.name)
      for (const id of SECTIONS) {
        const el = panel.querySelector(`[data-testid="${id}"]`)
        expect(visible(el), `${sys.id}: ${id} visible`).toBe(true)
      }
      expect(panel.querySelector('[data-testid="mech-diagram"] svg'), `${sys.id}: diagram svg`).toBeTruthy()
      expect(panel.querySelectorAll('[data-testid="mech-how"] .row').length, `${sys.id}: how steps`).toBeGreaterThanOrEqual(3)
    }
    await act(async () => { root.unmount() })
  }, 60000)
})
