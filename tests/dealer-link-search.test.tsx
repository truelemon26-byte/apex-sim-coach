// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
import { emptyCareer, startCareer } from '../src/shared/career'
import { DEFAULT_SETTINGS } from '../src/shared/types'

const cars = [
  { key: 'ac/vw_polo_gti_2014', sim: 'ac', id: 'vw_polo_gti_2014', name: 'Volkswagen Polo GTI 2014', brand: 'Volkswagen', class: 'street', source: 'scanned', isMod: true },
  { key: 'ac/polo6n', sim: 'ac', id: 'polo6n', name: 'Volkswagen Polo 6N', brand: 'Volkswagen', class: 'street', source: 'scanned', isMod: true },
  { key: 'ac/bmw_m3_e46', sim: 'ac', id: 'bmw_m3_e46_gt', name: 'BMW M3 E46 GT', brand: 'BMW', class: 'street', source: 'scanned', isMod: true },
]

describe('manual Link car search', () => {
  it('filters installed cars as you type and links the highlighted car with Enter', async () => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    MotionGlobalConfig.skipAnimations = true
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never
    ;(globalThis as unknown as { IntersectionObserver: unknown }).IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } } as never
    const st = startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
    ;(window as unknown as { apex: unknown }).apex = {
      career: { get: async () => st, set: async () => true, skins: async () => [], carMedia: async () => ({ skins: [] }), trackMedia: async () => ({}) },
      cars: { onChanged: () => () => {} }, tracks: { onChanged: () => () => {} }
    }
    const { Dealer, filterLinkCars } = await import('../src/renderer/src/pages/career/Dealer')
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const { useApp } = await import('../src/renderer/src/lib/store')
    expect(filterLinkCars(cars, 'POLO gti').map((c) => c.id)).toEqual(['vw_polo_gti_2014'])
    expect(filterLinkCars(cars, 'bmw').map((c) => c.id)).toEqual(['bmw_m3_e46_gt'])
    expect(filterLinkCars(cars, 'e46_gt').map((c) => c.id)).toEqual(['bmw_m3_e46_gt'])
    useApp.setState({ settings: { ...DEFAULT_SETTINGS }, carLibrary: { cars, reports: [], scannedAt: null } as never })
    useCareer.setState({ st, loaded: true })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    const settle = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 80)) }) }
    try {
      await act(async () => { root.render(createElement(Dealer)) })
      await settle()
      if (!host.querySelector('[data-car="hh-polo-gts"]')) {
        const brands = Array.from(host.querySelectorAll<HTMLElement>('[data-testid^="dealer-brand-"]'))
        for (const b of brands) {
          await act(async () => { b.click() })
          await settle()
          if (host.querySelector('[data-car="hh-polo-gts"]')) break
          const back = host.querySelector<HTMLElement>('[data-testid="dealer-back"]')
          if (back) { await act(async () => { back.click() }); await settle() }
        }
      }
      const poloCard = host.querySelector<HTMLElement>('[data-car="hh-polo-gts"]')!
      expect(poloCard).toBeTruthy()
      const linkBtn = Array.from(poloCard.querySelectorAll('button')).find((b) => /Link car|Relink/.test(b.textContent ?? ''))!
      await act(async () => { linkBtn.click() })
      await settle()
      const input = poloCard.querySelector<HTMLInputElement>('[data-testid="dealer-link-search"]')!
      expect(input).toBeTruthy()
      expect(document.activeElement).toBe(input)
      expect(poloCard.querySelectorAll('[data-testid="dealer-link-option"]').length).toBe(3)
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      await act(async () => { setter.call(input, 'polo'); input.dispatchEvent(new Event('input', { bubbles: true })) })
      await settle()
      const opts = Array.from(poloCard.querySelectorAll('[data-testid="dealer-link-option"]')).map((e) => e.textContent)
      expect(opts.length).toBe(2)
      expect(opts.join(' ')).not.toMatch(/BMW/)
      await act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })) })
      await act(async () => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
      await settle()
      expect(useCareer.getState().st.links['hh-polo-gts']?.carId).toBe('polo6n')
      expect(poloCard.querySelector('[data-testid="dealer-link-search"]')).toBeNull()
    } finally {
      await act(async () => { root.unmount() })
      host.remove()
      MotionGlobalConfig.skipAnimations = false
    }
  })
})
