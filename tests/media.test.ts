import { describe, expect, it, vi } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
vi.mock('electron', () => ({}))
import { carMedia, isAllowedImage, trackMedia } from '../src/main/cars/media'

describe('career media from the user\'s AC install', () => {
  const root = mkdtempSync(join(tmpdir(), 'apexmedia-'))
  const carDir = join(root, 'content', 'cars', 'test_car_x')
  for (const s of ['a_red', 'b_blue']) { mkdirSync(join(carDir, 'skins', s), { recursive: true }); writeFileSync(join(carDir, 'skins', s, 'preview.jpg'), 'x') }
  mkdirSync(join(carDir, 'skins', 'c_nopreview'), { recursive: true })
  mkdirSync(join(carDir, 'ui'), { recursive: true }); writeFileSync(join(carDir, 'ui', 'badge.png'), 'x')
  const trDir = join(root, 'content', 'tracks', 'test_track_y')
  mkdirSync(join(trDir, 'ui', 'short'), { recursive: true }); writeFileSync(join(trDir, 'ui', 'short', 'preview.png'), 'x'); writeFileSync(join(trDir, 'ui', 'short', 'outline.png'), 'x')
  const cars = [{ key: 'ac:car:test_car_x', sim: 'ac' as const, id: 'test_car_x', name: 'X', class: 'road' as const, source: 'scanned' as const, path: carDir }]
  const tracks = [{ key: 'ac:test_track_y:short', sim: 'ac' as const, name: 'Y', folder: 'test_track_y', layout: 'short', path: trDir, source: 'scanned' as const, aliases: [] }]

  it('lists skin previews, picks the active skin, skips skins with no preview', async () => {
    const m = await carMedia('test_car_x', cars, 'b_blue')
    expect(m.skins.map((s) => s.id)).toEqual(['a_red', 'b_blue'])
    expect(m.preview).toBe(join(carDir, 'skins', 'b_blue', 'preview.jpg'))
    expect((await carMedia('test_car_x', cars)).preview).toBe(join(carDir, 'skins', 'a_red', 'preview.jpg'))
    expect(await carMedia('not_installed', cars)).toEqual({ skins: [] })
  })
  it('track preview + outline per layout', () => {
    const t = trackMedia('test_track_y', 'short', tracks as never)
    expect(t.preview).toBe(join(trDir, 'ui', 'short', 'preview.png'))
    expect(t.outline).toBe(join(trDir, 'ui', 'short', 'outline.png'))
    expect(trackMedia('nope', undefined, tracks as never)).toEqual({})
  })
  it('finds a layout preview when the file name case differs and the layout was not requested', () => {
    const mod = join(root, 'content', 'tracks', 'reims_gueux_1950')
    mkdirSync(join(mod, 'ui', 'full'), { recursive: true })
    writeFileSync(join(mod, 'ui', 'full', 'Preview.PNG'), 'x')
    const entries = [{ key: 'ac:reims', sim: 'ac' as const, name: 'Reims', folder: 'reims_gueux_1950', layout: 'full', path: mod, source: 'scanned' as const, aliases: [] }]
    expect(trackMedia('reims_gueux_1950', undefined, entries as never).preview).toBe(join(mod, 'ui', 'full', 'Preview.PNG'))
  })
  it('finds an Avus preview in a layout folder when the file name case differs', () => {
    const mod = join(root, 'content', 'tracks', 'avus')
    mkdirSync(join(mod, 'ui', 'gp'), { recursive: true })
    writeFileSync(join(mod, 'ui', 'gp', 'Preview.PNG'), 'x')
    const entries = [{ key: 'ac:avus', sim: 'ac' as const, name: 'Avus', folder: 'avus', layout: 'gp', path: mod, source: 'scanned' as const, aliases: [] }]
    expect(trackMedia('avus', undefined, entries as never).preview).toBe(join(mod, 'ui', 'gp', 'Preview.PNG'))
  })
  it('uses ui/preview.jpg when a car has no skin preview', async () => {
    const dir = join(root, 'content', 'cars', 'maserati_250f')
    mkdirSync(join(dir, 'ui'), { recursive: true })
    writeFileSync(join(dir, 'ui', 'preview.jpg'), 'x')
    const scanned = [...cars, { key: 'ac:car:maserati_250f', sim: 'ac' as const, id: 'maserati_250f', name: 'Maserati 250F', class: 'road' as const, source: 'scanned' as const, path: dir }]
    expect((await carMedia('maserati_250f', scanned)).preview).toBe(join(dir, 'ui', 'preview.jpg'))
  })
  it('the image protocol only serves resolved previews, liveries and outlines, never badges', async () => {
    await carMedia('test_car_x', cars)
    expect(isAllowedImage(join(carDir, 'skins', 'a_red', 'preview.jpg'))).toBe(true)
    expect(isAllowedImage(join(carDir, 'ui', 'badge.png'))).toBe(false)
    expect(isAllowedImage('/etc/passwd')).toBe(false)
  })
  it('uses a skin livery, then ui/preview, and finds a folder that sits next to a scanned car', async () => {
    const liveryDir = join(root, 'content', 'cars', 'livery_only')
    mkdirSync(join(liveryDir, 'skins', 'white'), { recursive: true })
    mkdirSync(join(liveryDir, 'ui'), { recursive: true })
    writeFileSync(join(liveryDir, 'skins', 'white', 'livery.png'), 'x')
    writeFileSync(join(liveryDir, 'ui', 'badge.png'), 'badge')
    const scanned = [...cars, { key: 'ac:car:livery_only', sim: 'ac' as const, id: 'livery_only', name: 'Livery', class: 'road' as const, source: 'scanned' as const, path: liveryDir }]
    const m = await carMedia('livery_only', scanned, 'white')
    expect(m.preview).toBe(join(liveryDir, 'skins', 'white', 'livery.png'))
    expect(isAllowedImage(m.preview!)).toBe(true)
    expect(isAllowedImage(join(liveryDir, 'ui', 'badge.png'))).toBe(false)

    const uiOnly = join(root, 'content', 'cars', 'ui_preview_only')
    mkdirSync(join(uiOnly, 'skins', 'bare'), { recursive: true })
    mkdirSync(join(uiOnly, 'ui'), { recursive: true })
    writeFileSync(join(uiOnly, 'ui', 'preview.png'), 'x')
    writeFileSync(join(uiOnly, 'ui', 'badge.png'), 'badge')
    const ui = await carMedia('UI_PREVIEW_ONLY', scanned)
    expect(ui.preview).toBe(join(uiOnly, 'ui', 'preview.png'))
    expect(ui.skins).toEqual([])
  })
})
