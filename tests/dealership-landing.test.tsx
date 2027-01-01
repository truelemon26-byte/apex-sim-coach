// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { MotionGlobalConfig } from 'framer-motion'
import { carsForBrand, DEALER_BRANDS, emptyCareer, startCareer } from '../src/shared/career'
import { DEFAULT_SETTINGS } from '../src/shared/types'

describe('dealership brand navigation', () => {
  it('opens on brand logos, shows only the chosen brand, and goes back to the logos', async () => {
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
    const { Dealer } = await import('../src/renderer/src/pages/career/Dealer')
    const { useCareer } = await import('../src/renderer/src/lib/career')
    const { useApp } = await import('../src/renderer/src/lib/store')
    useApp.setState({ settings: { ...DEFAULT_SETTINGS }, carLibrary: { cars: [], reports: [], scannedAt: null } as never })
    useCareer.setState({ st, loaded: true })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    const get = (id: string) => host.querySelector<HTMLElement>('[data-testid="' + id + '"]')
    const settle = async () => { await act(async () => { await new Promise((r) => setTimeout(r, 80)) }) }
    const landing = () => {
      const heroes = get('dealer-brand-heroes')!
      expect(heroes).toBeTruthy()
      expect(Array.from(heroes.querySelectorAll('[data-brand]')).map((e) => e.getAttribute('data-brand'))).toEqual(DEALER_BRANDS.map((b) => b.id))
      expect(get('series-cars')).toBeNull()
      expect(get('dealer-filters')).toBeNull()
      expect(host.querySelectorAll('[data-testid="series-car"]').length).toBe(0)
    }
    try {
      await act(async () => { root.render(createElement(Dealer)) })
      await settle()
      landing()
      for (const name of ['Ferrari', 'Lola']) {
        const brand = DEALER_BRANDS.find((b) => b.brand === name)!
        await act(async () => { get('dealer-brand-' + brand.id)!.click() })
        await settle()
        const expected = carsForBrand(useCareer.getState().cars().filter((c) => !c.dealerHidden), name).map((c) => c.id).sort()
        expect(expected.length).toBeGreaterThan(0)
        expect(get('dealer-brand-heroes')).toBeNull()
        expect(Array.from(host.querySelectorAll('[data-testid="series-car"]')).map((e) => e.getAttribute('data-car')).sort()).toEqual(expected)
        expect(host.querySelector('h2')?.textContent).toBe(name)
        await act(async () => { get('dealer-back')!.click() })
        await settle()
        landing()
      }
    } finally {
      await act(async () => { root.unmount() })
      host.remove()
      MotionGlobalConfig.skipAnimations = false
    }
  })
})
