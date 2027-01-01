// @vitest-environment jsdom
// v1.5 track-pack installer dialog: lists every track with length and status, ticks the right ones by default
// (identical skipped, pre-release held back), installs only the ticked ones and shows the report.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import type { PackScanResult, PackTrackInfo } from '../src/shared/tracklib/packs'
;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const track = (o: Partial<PackTrackInfo> & { id: string; archive: string }): PackTrackInfo => ({
  prefix: o.id, wrapped: false, stockFolder: false, layouts: [], status: 'new', addsToExisting: false, counts: { new: 3, same: 0, changed: 0, protected: 0 }, bytes: 1_000_000, held: null, selectedByDefault: true, ...o
})
const scan: PackScanResult = {
  folder: 'C:\\Users\\driver\\Desktop\\Assetto\\Tracks', tracksDir: 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\assettocorsa\\content\\tracks', extractors: [{ id: '7za', path: '7za.exe' }, { id: 'unrar', path: 'UnRAR.exe' }],
  archives: [
    { file: 'A.7z', name: '2244c2ca201e2573acbbc4261a794424.7z', size: 2_700_000_000, format: '7z', tool: '7za', tracks: [track({ id: 'moor', archive: 'A.7z', layouts: [{ layout: null, name: 'Yorkshire Moors', lengthM: 5880, lengthRaw: '5.880 m', pitboxes: 25, ai: true }] })] },
    { file: 'B.zip', name: 'asw-highlands-drift-large-grid.zip', size: 80_000_000, format: 'zip', tool: '7za', tracks: [track({ id: 'ks_highlands', archive: 'B.zip', stockFolder: true, addsToExisting: true, layouts: [{ layout: 'layout_long_large_grid', name: 'Highlands Long Large Grid', lengthM: 12191, author: 'Kunos+', ai: true }] })] },
    { file: 'C.zip', name: 's2s_a19_north_tyneside_a98e20e1.zip', size: 300_000_000, format: 'zip', tool: '7za', tracks: [track({ id: 's2s_a19_north_tyneside_a98e20e1', archive: 'C.zip', status: 'identical', selectedByDefault: false, layouts: [{ layout: null, name: 'A19, North Tyneside', lengthM: 29656, author: 'Street2Sim', ai: true }] })] },
    { file: 'D.zip', name: 'Dusk Drive 17.6 - Rivington Road - Compact Pre-release.zip', size: 900_000_000, format: 'zip', tool: '7za', tracks: [track({ id: 'rivington_full_alignment_17', archive: 'D.zip', held: 'Pre-release build — the author marks it as not finished.', selectedByDefault: false, layouts: [{ layout: null, name: 'Rivington', lengthM: 7916, ai: false }] })] },
    { file: 'E.rar', name: 'asw-london-circuit.rar', size: 150_000_000, format: 'rar', tool: 'unrar', tracks: [track({ id: 'london_curcit', archive: 'E.rar', layouts: [{ layout: '100', name: 'London Circuit', lengthM: 3269, author: 'GR31G REWORK', version: '1.22', ai: false }] })] }
  ]
}

describe('track pack installer dialog', () => {
  it('shows each track, ticks new ones, holds back Rivington, skips identical, installs only what is ticked', async () => {
    const install = vi.fn(async () => ({ ok: true, cancelled: false, errors: [], installed: [{ id: 'moor', archive: 'x', copied: 40, replaced: 0, keptStock: 0, skipped: 0 }], backupsDir: undefined }))
    ;(window as unknown as { apex: unknown }).apex = {
      packs: { defaultFolder: async () => scan.folder, pickFolder: async () => null, scan: async () => scan, install, cancel: async () => true, onProgress: () => () => {} },
      tracks: { list: async () => ({ entries: [], reports: [], scannedAt: null }), rescan: async () => ({ entries: [], reports: [], scannedAt: null }), onChanged: () => () => {} }
    }
    const { TrackPackInstaller } = await import('../src/renderer/src/components/tracks/TrackPackInstaller')
    const host = document.createElement('div'); document.body.appendChild(host)
    const root = createRoot(host)
    await act(async () => { root.render(<TrackPackInstaller open onClose={() => {}} />) })
    await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
    const rows = [...host.querySelectorAll('[data-testid="packs-track"]')]
    expect(rows.map((r) => r.getAttribute('data-id'))).toEqual(['moor', 'ks_highlands', 's2s_a19_north_tyneside_a98e20e1', 'rivington_full_alignment_17', 'london_curcit'])
    const box = (id: string) => host.querySelector(`[data-id="${id}"] input[type=checkbox]`) as HTMLInputElement
    expect(box('moor').checked).toBe(true)
    expect(box('ks_highlands').checked).toBe(true)
    expect(box('s2s_a19_north_tyneside_a98e20e1').disabled).toBe(true)
    expect(box('rivington_full_alignment_17').checked).toBe(false)
    expect(host.textContent).toContain('Held back: Pre-release build')
    expect(host.textContent).toContain('Yorkshire Moors · 5,880 m (written “5.880 m”)')
    expect(host.textContent).toContain('Adds to installed stock folder')
    expect(host.textContent).toContain('Already installed · identical')
    expect(host.querySelector('[data-id="london_curcit"]')!.textContent).toContain('no AI line')
    expect(host.querySelector('[data-testid="packs-summary"]')!.textContent).toBe('3 tracks ticked · 2.9 MB')
    await act(async () => { box('london_curcit').click() })
    await act(async () => { (host.querySelector('[data-testid="packs-install"]') as HTMLButtonElement).click() })
    await act(async () => { await new Promise((r) => setTimeout(r, 20)) })
    expect(install).toHaveBeenCalledWith([{ file: 'A.7z', ids: ['moor'] }, { file: 'B.zip', ids: ['ks_highlands'] }])
    expect(host.querySelector('[data-testid="packs-result"]')!.textContent).toContain('Track packs installed')
    root.unmount()
  })
})
