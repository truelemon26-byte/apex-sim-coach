// @vitest-environment jsdom
// v1.4.7: with no WebGL (jsdom has none) the viewer must fall back to the still render, with a note and without throwing.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { HelmetViewer, webglAvailable } from '../src/renderer/src/components/career/HelmetViewer'

;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('HelmetViewer fallback', () => {
  it('reports no WebGL in jsdom and shows the still render + note for locked and unlocked helmets', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(webglAvailable()).toBe(false)
    const host = document.createElement('div'); document.body.appendChild(host)
    const root = createRoot(host)
    for (const locked of [false, true]) {
      await act(async () => { root.render(<HelmetViewer id="hl-champion" view="rear" locked={locked} />) })
      const v = host.querySelector('[data-testid="helmet-viewer"]')!
      expect(v.getAttribute('data-mode')).toBe('still')
      expect(v.getAttribute('data-helmet')).toBe('hl-champion')
      const img = v.querySelector('[data-testid="helmet-image"]')!
      expect(img.getAttribute('data-view')).toBe('rear')
      expect(host.querySelector('[data-testid="helmet-webgl-note"]')?.textContent).toMatch(/3D view unavailable/)
      expect(host.querySelector('canvas')).toBeNull()
      expect(host.querySelector('[data-testid="helmet-drag-hint"]')).toBeNull()
    }
    await act(async () => { root.unmount() })
  })
})
