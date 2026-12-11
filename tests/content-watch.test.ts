// Content watcher: the scanner reports AC roots as <AC>/content/tracks. The old watcher appended content/<sub> to those,
// so it watched <AC>/content/tracks/content/tracks (never exists) — i.e. nothing. These tests use real temp folders.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, describe, expect, it } from 'vitest'
import { ContentWatcher, acWatchDirs } from '../src/main/contentWatch'

let tmp: string
const ac = () => { tmp = mkdtempSync(join(tmpdir(), 'apex-watch-')); const root = join(tmp, 'assettocorsa'); mkdirSync(join(root, 'content', 'tracks'), { recursive: true }); mkdirSync(join(root, 'content', 'cars'), { recursive: true }); return root }
afterEach(() => { if (tmp) rmSync(tmp, { recursive: true, force: true }) })

describe('acWatchDirs', () => {
  it('maps the scanner’s content/tracks root to content/cars and content/tracks (not content/tracks/content/tracks)', () => {
    const root = ac()
    const dirs = acWatchDirs([join(root, 'content', 'tracks')])
    expect(dirs).toEqual([{ dir: join(root, 'content', 'cars'), sub: 'cars' }, { dir: join(root, 'content', 'tracks'), sub: 'tracks' }])
    expect(dirs.some((d) => d.dir.includes(join('tracks', 'content')))).toBe(false)
  })
  it('accepts an AC install, its content folder or content/cars, and de-duplicates', () => {
    const root = ac()
    const dirs = acWatchDirs([root, join(root, 'content'), join(root, 'content', 'cars'), join(root, 'content', 'tracks') + '/'])
    expect(dirs.map((d) => d.sub).sort()).toEqual(['cars', 'tracks'])
  })
  it('watches a stand-alone tracks folder itself and skips missing folders', () => {
    tmp = mkdtempSync(join(tmpdir(), 'apex-watch-'))
    const manual = join(tmp, 'my-mods', 'tracks'); mkdirSync(manual, { recursive: true })
    expect(acWatchDirs([manual, join(tmp, 'nope', 'content', 'tracks'), ''])).toEqual([{ dir: manual, sub: 'tracks' }])
  })
})

describe('ContentWatcher', () => {
  it('really watches the folders the scanner reports and fires on a new track', async () => {
    const root = ac()
    const seen: string[][] = []
    const w = new ContentWatcher((what) => seen.push(what), 50)
    expect(w.watch([join(root, 'content', 'tracks')])).toBe(2)
    mkdirSync(join(root, 'content', 'tracks', 'new_track')); writeFileSync(join(root, 'content', 'tracks', 'new_track', 'x.txt'), 'x')
    for (let i = 0; i < 40 && !seen.length; i++) await new Promise((r) => setTimeout(r, 50))
    w.close()
    expect(seen.flat()).toContain('tracks')
  })
})
