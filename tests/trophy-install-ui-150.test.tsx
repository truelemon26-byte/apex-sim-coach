// @vitest-environment jsdom
// v1.5 "Install trophy models" dialog: lists the downloads found (FIXTURE scan), installs the ticked ones with progress and Cancel,
// reports the result, and verifies by hash. The main-process side is covered in trophy-install-150.test.ts.
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const item = (file: string, name: string, state: string) => ({ file, id: file, name, kind: 'achievement', source: `C:\\FIXTURE\\${file}.zip`, format: 'zip', bytes: 120e6, mtimeMs: 1, state })
const scan = { folders: ['C:\\FIXTURE\\trophy'], found: true, items: [item('trophy_a', 'FIXTURE trophy A', 'new'), item('trophy_b', 'FIXTURE trophy B', 'installed')], duplicatesSkipped: ['X (1).zip'], missing: ['trophy_c'], totalBytes: 240e6, installedCount: 1 }
let progressCb: (p: unknown) => void = () => {}
const calls: string[] = []
const trophies = {
  status: async () => ({ dir: 'C:\\FIXTURE\\userData\\trophies', installed: { trophy_b: { bytes: 7e7, triangles: 1174344, vertices: 600000, sha256: 'x', textures: [{ role: 'baseColor', width: 4096, height: 4096, bytes: 1, sha256: 'y', origin: 'original' }] } }, total: 30 }),
  detect: async () => ({ folders: scan.folders, saved: null, offerDismissed: false }), dismissOffer: async () => true, pickFolder: async () => null,
  scan: async () => scan,
  install: async (s: string[], force: boolean) => { calls.push(`install:${s.join(',')}:${force}`); progressCb({ phase: 'convert', index: 1, total: 1, message: 'FIXTURE trophy A: building the full-detail model…', fraction: 0.5 }); await new Promise((r) => setTimeout(r, 30)); return { ok: true, installed: ['trophy_a'], skipped: [], errors: [], cancelled: false } },
  cancel: async () => true, verify: async () => ({ ok: true, checked: 2, problems: [] }), onProgress: (f: (p: unknown) => void) => { progressCb = f; return () => {} }
}
vi.mock('../src/renderer/src/lib/api', () => ({ api: { trophies } }))

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
describe('Install trophy models dialog (FIXTURE scan)', () => {
  let host: HTMLDivElement
  beforeAll(async () => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    host = document.createElement('div'); document.body.appendChild(host)
    const { TrophyInstaller } = await import('../src/renderer/src/components/career/TrophyInstaller')
    await act(async () => { createRoot(host).render(createElement(TrophyInstaller, { open: true, onClose: () => {} })); await wait(60) })
  })
  afterAll(() => host.remove())
  it('lists what it found, ticks only what is not installed, and mentions skipped duplicates and missing models', () => {
    const rows = [...host.querySelectorAll('[data-testid="trophy-item"]')]
    expect(rows.map((r) => r.getAttribute('data-file'))).toEqual(['trophy_a', 'trophy_b'])
    const boxes = rows.map((r) => (r.querySelector('input') as HTMLInputElement).checked); expect(boxes).toEqual([true, false])
    expect(host.querySelector('[data-testid="trophy-summary"]')!.textContent).toContain('1 duplicate copy')
    expect(host.querySelector('[data-testid="trophy-missing"]')!.textContent).toContain('lower-detail')
    expect(host.textContent).toContain('SHA-256'); expect(host.textContent).toContain('never changed')
    expect(host.querySelector('[data-testid="trophy-installed-list"]')!.textContent).toContain('1.17 M triangles')
  })
  it('installs the ticked download and reports the result', async () => {
    const btn = host.querySelector('[data-testid="trophy-install"]') as HTMLButtonElement; expect(btn.disabled).toBe(false)
    await act(async () => { btn.click(); await wait(5) })
    expect(host.querySelector('[data-testid="trophy-progress"]')).toBeTruthy(); expect(host.querySelector('[data-testid="trophy-cancel"]')).toBeTruthy()
    await act(async () => { await wait(80) })
    expect(calls).toEqual(['install:C:\\FIXTURE\\trophy_a.zip:true'])
    expect(host.querySelector('[data-testid="trophy-result"]')!.textContent).toContain('Installed 1 full-detail model')
  })
  it('verifies by hash', async () => {
    await act(async () => { (host.querySelector('[data-testid="trophy-verify-btn"]') as HTMLButtonElement).click(); await wait(40) })
    expect(host.querySelector('[data-testid="trophy-verify"]')!.textContent).toContain('match their SHA-256')
  })
})
