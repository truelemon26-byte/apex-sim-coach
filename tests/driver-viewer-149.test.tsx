// @vitest-environment jsdom
// v1.4.9: the 3D driver viewer falls back to the still render with a note when WebGL is missing (jsdom), never a blank box.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { DriverViewer, ATTIRE_FILES, driverAsset } from '../src/renderer/src/components/career/DriverViewer'
import { DRIVER_MODELS, RACEWEAR } from '../src/shared/career'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('DriverViewer fallback', () => {
  it('shows each model\'s still and the WebGL note, no canvas, no drag hint', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false })) as unknown as typeof window.matchMedia
    const host = document.createElement('div'); document.body.appendChild(host)
    const root = createRoot(host)
    for (const d of DRIVER_MODELS) {
      await act(async () => { root.render(<DriverViewer look={{ modelId: d.id, helmet: 'hl-rookie', kit: {}, attire: {} }} moment="greet" />) })
      const v = host.querySelector('[data-testid="driver-viewer"]')!
      expect(v.getAttribute('data-mode')).toBe('still'); expect(v.getAttribute('data-model')).toBe(d.id)
      expect(host.querySelector('[data-testid="driver-still"]')!.getAttribute('data-model')).toBe(d.id)
      expect(host.querySelector('[data-testid="driver-webgl-note"]')!.textContent).toMatch(/3D view unavailable/)
      expect(host.querySelector('canvas')).toBeNull(); expect(host.querySelector('[data-testid="driver-drag-hint"]')).toBeNull()
    }
    await act(async () => { root.unmount() })
  })
  it('bundles every model asset, the six driver-split attire pieces and the five race-attire baseline pieces', () => {
    for (const d of DRIVER_MODELS) for (const f of [d.file, d.still]) expect(driverAsset(f), f).toBeTruthy()
    // v1.5.8: every racewear item's own fitted 3D piece is bundled, and nothing else
    expect(Object.keys(ATTIRE_FILES).sort()).toEqual(RACEWEAR.map((w) => w.model!).sort())
  })
})
