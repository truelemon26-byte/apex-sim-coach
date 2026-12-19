// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { ShowroomButton } from '../src/renderer/src/components/showroom/ShowroomButton'

describe('garage 3D showroom', () => {
  it('renders ShowroomButton inside the garage view', async () => {
    const src = readFileSync(join(__dirname, '../src/renderer/src/pages/career/GarageTab.tsx'), 'utf8')
    const garage = src.slice(src.indexOf('data-tour="garage"'))
    expect(src).toContain("import { ShowroomButton } from '../../components/showroom/ShowroomButton'")
    const photo = garage.slice(garage.indexOf('<GaragePhoto'), garage.indexOf('</GaragePhoto>'))
    expect(photo).toContain('data-testid="garage-showroom-stage"')
    expect(photo).toContain("left: '50%'")
    expect(photo).toContain('<ShowroomButton />')
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    const host = document.createElement('div')
    document.body.appendChild(host)
    await act(async () => { createRoot(host).render(createElement(ShowroomButton)) })
    const button = host.querySelector('[data-testid="open-apex-showroom"]')
    expect(button?.textContent).toBe('APEX · 3D Showroom')
    expect(button?.className).toContain('apex-showroom-cta')
    expect(button?.getAttribute('data-motion')).toBe('showroom-cta')
    expect(host.textContent).toContain('apex-showroom-pulse')
    expect(host.textContent).toContain('apex-showroom-sheen')
    host.remove()
  })
})
