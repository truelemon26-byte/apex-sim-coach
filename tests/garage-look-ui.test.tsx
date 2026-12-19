// @vitest-environment jsdom
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { describe, expect, it } from 'vitest'
import { emptyCareer, startCareer } from '../src/shared/career'
import { GarageDressing } from '../src/renderer/src/components/career/GarageDressing'

describe('garage dressing', () => {
  it('shows the selected theme and each placed décor item', async () => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    const host = document.createElement('div')
    document.body.appendChild(host)
    const st = startCareer(emptyCareer(), '2027-01-04T10:00:00Z')
    st.cosmetics = { title: null, badge: null, theme: 'th-midnight', decor: ['dc-neon', 'dc-chequer-floor'] }
    await act(async () => { createRoot(host).render(createElement(GarageDressing, { st })) })
    expect(host.querySelector('[data-testid="garage-dressing"]')!.getAttribute('data-theme')).toBe('th-midnight')
    expect(host.querySelector('[data-testid="garage-theme-wash"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="garage-decor-dc-neon"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="garage-decor-dc-chequer-floor"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="garage-decor-dc-tool-wall"]')).toBeNull()
    host.remove()
  })
})
