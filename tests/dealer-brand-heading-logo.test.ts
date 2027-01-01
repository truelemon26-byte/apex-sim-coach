import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
vi.mock('../src/renderer/src/lib/store', () => ({ useCalm: () => true }))
import { DealerBrandHeading, brandLogoFor } from '../src/renderer/src/components/career/BrandHero'
import { DEALER_BRANDS } from '../src/shared/career'

describe('Dealership brand page heading logo', () => {
  it('renders the manufacturer logo to the right of the brand name when a logo exists', () => {
    const html = renderToStaticMarkup(createElement(DealerBrandHeading, { label: 'Ferrari', brandId: 'club-ferrari' }))
    expect(html).toContain('data-testid="dealer-heading"')
    expect(html).toContain('data-testid="dealer-heading-logo"')
    expect(html).toContain('<img')
    const labelIdx = html.indexOf('Ferrari')
    const logoIdx = html.indexOf('data-testid="dealer-heading-logo"')
    expect(labelIdx).toBeGreaterThan(-1)
    expect(logoIdx).toBeGreaterThan(labelIdx)
  })

  it('renders nothing (no broken image) when the brand has no logo or on the all-brands heading', () => {
    const noLogoHtml = renderToStaticMarkup(createElement(DealerBrandHeading, { label: 'Unknown brand', brandId: 'brand-unknown' }))
    expect(noLogoHtml).toContain('Unknown brand')
    expect(noLogoHtml).not.toContain('data-testid="dealer-heading-logo"')
    expect(noLogoHtml).not.toContain('<img')

    const allHtml = renderToStaticMarkup(createElement(DealerBrandHeading, { label: 'Cars for sale', brandId: undefined }))
    expect(allHtml).toContain('Cars for sale')
    expect(allHtml).not.toContain('data-testid="dealer-heading-logo"')
    expect(allHtml).not.toContain('<img')
  })

  it('identifies which DEALER_BRANDS have logos and which do not', () => {
    const missing = DEALER_BRANDS.filter((b) => !brandLogoFor(b.id))
    const present = DEALER_BRANDS.filter((b) => !!brandLogoFor(b.id))
    expect(present.length).toBeGreaterThan(40)
    expect(missing.some((b) => b.id === 'brand-go-karts')).toBe(false)
    expect(present.some((b) => b.id === 'brand-go-karts')).toBe(true)
    console.log('MISSING_DEALER_BRAND_LOGOS:', missing.map((b) => `${b.brand} (${b.id})`).join(', '))
    console.log('PRESENT_DEALER_BRAND_LOGOS_COUNT:', present.length, 'MISSING_COUNT:', missing.length)
  })
})
