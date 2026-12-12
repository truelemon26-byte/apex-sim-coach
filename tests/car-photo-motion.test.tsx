// @vitest-environment jsdom
// The Dealership car panel's light sweep is off when reduced motion is on.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
import { DEFAULT_SETTINGS } from '../src/shared/types'
import { careerCarById } from '../src/shared/career'

vi.mock('../src/renderer/src/lib/voice', () => ({ currentEngine: () => 'system', onSpeaking: () => () => {}, speak: () => {}, say: () => {} }))

describe('car photo motion', () => {
  it('shows the sweep when motion is allowed, and removes it when reduced motion is on', async () => {
    MotionGlobalConfig.skipAnimations = true
    ;(window as unknown as { apex: unknown }).apex = { career: { carMedia: async () => ({ skins: [], preview: 'C:/ac/preview.jpg' }) }, app: { openExternal: async () => true } }
    const { CarPhoto } = await import('../src/renderer/src/components/career/media')
    const { useApp } = await import('../src/renderer/src/lib/store')
    const car = careerCarById('hh-abarth500')!
    const host = document.createElement('div'); document.body.appendChild(host)
    const root = createRoot(host)
    const mount = async (reduced: boolean) => {
      useApp.setState({ settings: { ...DEFAULT_SETTINGS, reducedMotion: reduced } })
      await act(async () => { root.render(<CarPhoto car={car} width={296} />) })
      await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
    }
    await mount(false)
    expect(host.querySelector('[data-testid="car-photo"]')!.getAttribute('data-reduced')).toBe('0')
    expect(host.querySelector('[data-testid="car-photo-sweep"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="car-photo-label"]')!.textContent).toBe('Your AC skin preview')
    await mount(true)
    expect(host.querySelector('[data-testid="car-photo"]')!.getAttribute('data-reduced')).toBe('1')
    expect(host.querySelector('[data-testid="car-photo-sweep"]')).toBeNull()
    await act(async () => { root.unmount() })
  })
})
