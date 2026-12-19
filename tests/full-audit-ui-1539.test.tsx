// @vitest-environment jsdom
// v1.5.39 full-project audit · UI regression: every reduced-motion hook follows Settings → Reduce motion (useCalm), and the
// racing line schedules no ghost-car animation frames while it is on. Line data below is a FIXTURE square, not a real lap.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
class RO { observe() {} unobserve() {} disconnect() {} }
;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = (globalThis as unknown as { ResizeObserver?: unknown }).ResizeObserver ?? RO
;(window as unknown as { apex: unknown }).apex = { career: { set: async () => true, get: async () => ({}) }, telemetry: {}, ac: {}, voice: { speak: async () => null } }

const mount = async (el: React.ReactElement) => {
  const host = document.createElement('div'); document.body.appendChild(host)
  const root = createRoot(host)
  await act(async () => { root.render(el) })
  return { host, root }
}

describe('reduced motion follows the in-app setting everywhere', () => {
  it('useReduce (trophy room) is useCalm: on when Settings → Reduce motion is on, off when it is off', async () => {
    const { useApp } = await import('../src/renderer/src/lib/store')
    const { useReduce } = await import('../src/renderer/src/components/career/trophies')
    const seen: boolean[] = []
    const Probe = () => { seen.push(useReduce()); return null }
    useApp.setState({ settings: { ...(useApp.getState().settings ?? {}), reducedMotion: true } as never })
    const a = await mount(<Probe />)
    expect(seen.at(-1)).toBe(true)
    a.root.unmount()
    useApp.setState({ settings: { ...(useApp.getState().settings ?? {}), reducedMotion: false } as never })
    const b = await mount(<Probe />)
    expect(seen.at(-1)).toBe(false)
    b.root.unmount()
  })

  it('RacingLine starts no ghost-car animation loop under reduced motion', async () => {
    vi.useFakeTimers()
    const { useApp } = await import('../src/renderer/src/lib/store')
    const { RacingLine } = await import('../src/renderer/src/components/RacingLine')
    useApp.setState({ settings: { ...(useApp.getState().settings ?? {}), reducedMotion: true } as never })
    const raf = vi.spyOn(window, 'requestAnimationFrame')
    const FIXTURE_LINE = { x: [0, 100, 100, 0, 0], y: [0, 0, 100, 100, 0], d: [0, 100, 200, 300, 400], speed: [20, 25, 30, 25, 20] }
    const m = await mount(<RacingLine line={FIXTURE_LINE as never} lapTime={60} showGhost />)
    await act(async () => { vi.advanceTimersByTime(3000) })
    expect(raf).not.toHaveBeenCalled()
    m.root.unmount(); raf.mockRestore(); vi.useRealTimers()
  })
})
