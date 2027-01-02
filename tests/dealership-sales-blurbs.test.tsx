// @vitest-environment jsdom
import fs from 'node:fs'
import path from 'node:path'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { allCareerCars, type CareerCar } from '../src/shared/career'
import { CAR_SALES_BLURBS, carSalesBlurb } from '../src/shared/career/carSalesBlurbs'

const CHANGELOG_RE = /\bv\d+(\.\d+)+\b|\bby ACTK\b|Add LODs|ksanim|Decrypted|ext_config/i

describe('dealership car sales descriptions', () => {
  const shop = allCareerCars([]).filter((c) => !c.dealerHidden)
  const sourcesPath = path.resolve(__dirname, '..', 'tools', 'car-blurb-sources.json')
  const sources: Record<string, string> = JSON.parse(fs.readFileSync(sourcesPath, 'utf8'))

  it('provides a non-empty, sensible-length, non-changelog sales description and source URL for every visible dealership car', () => {
    expect(shop.length).toBeGreaterThan(400)
    const seen = new Set<string>()
    for (const c of shop) {
      const blurb = carSalesBlurb(c.id)
      // Page-1 crawl cars keep a blank description unless a sourced blurb was recorded.
      if (c.id.startsWith('aw-') && !blurb) continue
      expect(blurb, `missing blurb for ${c.id}`).toBeTruthy()
      const text = blurb!.trim()
      expect(text.length, `blurb too short for ${c.id}`).toBeGreaterThanOrEqual(60)
      expect(text.length, `blurb too long for ${c.id}`).toBeLessThanOrEqual(400)
      expect(CHANGELOG_RE.test(text), `changelog text leaked in ${c.id}: ${text}`).toBe(false)
      expect(seen.has(text), `duplicate blurb for ${c.id}`).toBe(false)
      seen.add(text)
      expect(sources[c.id], `missing source URL for ${c.id}`).toMatch(/^https:\/\//)
    }
    expect(Object.keys(CAR_SALES_BLURBS).length).toBe(shop.filter((c) => !c.id.startsWith('aw-')).length)
  })

  it('renders the sales description instead of ui_car.json changelog text while keeping metadata and specs intact', async () => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    const changelogText = 'v1.1.2 by ACTK (Decrypted) Fix Navigation.ksanim ext_config Add LODs'
    ;(window as unknown as { apex: unknown }).apex = {
      career: {
        carBio: async () => ({
          name: 'Volkswagen Passat 2019 R-Line',
          brand: 'Volkswagen',
          class: 'street',
          country: 'Turkey',
          year: 2018,
          author: 'Yigit Altunsoy (Numiez Gang)',
          tags: ['Street', 'VW', 'B8'],
          specs: { bhp: '240 BHP', torque: '500 Nm', weight: '1500kg' },
          description: changelogText,
          torqueCurve: [],
          powerCurve: [],
        }),
      },
    }

    const { CarBioPanel, clearCarBioCache } = await import('../src/renderer/src/components/career/CarBio')
    clearCarBioCache()

    const passat = shop.find((c) => c.id === 'road-vw-passat-b8')!
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    try {
      await act(async () => {
        root.render(createElement(CarBioPanel, { car: passat, link: { sim: 'ac', carId: 'vw_passat_b8', name: 'Volkswagen Passat R-Line' } }))
      })
      await act(async () => { await new Promise((r) => setTimeout(r, 40)) })

      const bioEl = host.querySelector('[data-testid="car-bio"]')!
      expect(bioEl).toBeTruthy()
      expect(bioEl.textContent).toContain('Volkswagen')
      expect(bioEl.textContent).toContain('Yigit Altunsoy (Numiez Gang)')
      expect(host.querySelector('[data-testid="car-bio-specs"]')?.textContent).toContain('240 BHP')

      const descEl = host.querySelector('[data-testid="car-bio-desc"]')!
      expect(descEl).toBeTruthy()
      expect(descEl.textContent).toBe(carSalesBlurb('road-vw-passat-b8'))
      expect(descEl.textContent).not.toContain('ACTK')
      expect(descEl.textContent).not.toContain('ksanim')

      // Car without a blurb must render nothing for the description rather than falling back to changelog
      clearCarBioCache()
      const unknownCar = { ...passat, id: 'nonexistent-test-car-id' } as CareerCar
      await act(async () => {
        root.render(createElement(CarBioPanel, { car: unknownCar, link: { sim: 'ac', carId: 'vw_passat_b8', name: 'Volkswagen Passat R-Line' } }))
      })
      await act(async () => { await new Promise((r) => setTimeout(r, 40)) })
      expect(host.querySelector('[data-testid="car-bio"]')?.textContent).toContain('Volkswagen')
      expect(host.querySelector('[data-testid="car-bio-desc"]')).toBeNull()
    } finally {
      await act(async () => { root.unmount() })
      host.remove()
    }
  })
})
