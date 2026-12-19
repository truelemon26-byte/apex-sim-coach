// @vitest-environment jsdom
// 1.5.0-demo Settings tidy: career screens only link to Settings → Career; the grid size is edited there.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
// heavy renderer modules import cold under a full parallel run: give the mounts room
vi.setConfig({ testTimeout: 30000 })
import { readFileSync } from 'node:fs'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('Settings → Career navigation', () => {
  it('lists the nine groups in order and opens Settings at a card', async () => {
    const nav = await import('../src/renderer/src/lib/careerSettingsNav')
    const { useApp } = await import('../src/renderer/src/lib/store')
    expect(nav.CAREER_SETTINGS_SECTIONS.map((s) => s.label)).toEqual(['General & saves', 'Backups & transfer', 'Tracks', 'Grid & benchmark', 'Grid balance', 'Clubman Cup', 'Weather & time (Pure)', '2REAL traffic', 'Free roam', 'Trophies', 'Audio', 'Performance'])
    useApp.setState({ route: 'career' } as never)
    nav.openCareerSettings('cup')
    expect(useApp.getState().route).toBe('settings')
    expect(nav.takePendingCareerSection()).toBe('cup')
    expect(nav.takePendingCareerSection()).toBeNull()
    expect(nav.careerAnchorId('grid')).toBe('career-grid')
    const el = document.createElement('div'); el.id = 'career-grid'; el.scrollIntoView = vi.fn(); document.body.appendChild(el)
    nav.scrollToCareerSection('grid', true)
    expect(el.scrollIntoView).toHaveBeenCalledWith({ behavior: 'auto', block: 'start' })
  })
})

describe('Try-out screen grid panel', () => {
  const b = { id: 'b1', frames: { p95Ms: 9, p99Ms: 10, avgMs: 8, samples: 1000 }, gpu: null, cpu: null, budgetMs: 11.1, refreshHz: 90, hardware: { vr: true } } as never
  async function mount(compact: boolean) {
    const { GridPanel } = await import('../src/renderer/src/pages/career/Tryout')
    const host = document.createElement('div'); document.body.appendChild(host)
    await act(async () => { createRoot(host).render(<GridPanel b={b} rec={null} compact={compact} />) })
    return host
  }
  it('career screen: accept only, plus a link to Settings; no number inputs', async () => {
    const host = await mount(true)
    expect(host.querySelector('[data-testid="grid-teams"]')).toBeNull()
    expect(host.querySelector('[data-testid="grid-clubman"]')).toBeNull()
    expect(host.querySelector('[data-testid="grid-accept"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="grid-settings-link"]')!.getAttribute('aria-label')).toContain('Settings → Career')
  })
  it('Settings: the full editor', async () => {
    const host = await mount(false)
    expect(host.querySelector('[data-testid="grid-teams"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="grid-settings-link"]')).toBeNull()
  })
  it('the career page header has a cog to Settings → Career and the try-out uses the compact panel', () => {
    expect(readFileSync('src/renderer/src/pages/Career.tsx', 'utf8')).toContain('data-testid="career-settings-cog"')
    expect(readFileSync('src/renderer/src/pages/career/Tryout.tsx', 'utf8')).toContain('<GridPanel b={b} rec={rec} compact />')
  })
})
