// v1.4.4: watch Assetto Corsa's content/cars and content/tracks folders (non-recursive, top level only) so a
// car or track installed while Apex is open is picked up. Debounced: CM/installers write many files at once.
import { existsSync, watch, type FSWatcher } from 'fs'
import { basename, dirname, join } from 'path'

export class ContentWatcher {
  private watchers: FSWatcher[] = []
  private timer: NodeJS.Timeout | null = null
  constructor(private onChange: (what: string[]) => void, private debounceMs = 8000) {}
  private pending = new Set<string>()
  /** `paths` are what the track scanner reports as AC roots — normally `<AC>/content/tracks` — or AC install folders. */
  watch(paths: string[]) {
    this.close()
    for (const { dir, sub } of acWatchDirs(paths)) {
      try {
        const w = watch(dir, { persistent: false }, () => this.bump(sub))
        w.on('error', () => {})
        this.watchers.push(w)
      } catch { /* watching unsupported (network drive): rescans still happen at start-up, on Career open and by button */ }
    }
    return this.watchers.length
  }
  private paused = false
  /** v1.5: the track-pack installer pauses the watcher while it writes thousands of files, then rescans once itself. */
  pause() { this.paused = true }
  resume() { this.paused = false; this.pending.clear(); if (this.timer) clearTimeout(this.timer); this.timer = null }
  private bump(sub: string) {
    if (this.paused) return
    this.pending.add(sub)
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => { const w = [...this.pending]; this.pending.clear(); this.timer = null; this.onChange(w) }, this.debounceMs)
  }
  close() { for (const w of this.watchers) try { w.close() } catch { /* */ } this.watchers = []; if (this.timer) clearTimeout(this.timer); this.timer = null }
}

/**
 * Folders to watch for a set of AC paths. The scanner hands over `<AC>/content/tracks` (or a manual tracks folder), so the
 * old code's `join(root, 'content', sub)` produced `<AC>/content/tracks/content/tracks`, which never exists — nothing was
 * watched. Accepts an AC install, its `content` folder, `content/tracks` or `content/cars`, or a stand-alone tracks folder,
 * and returns each existing `content/cars` and `content/tracks` once.
 */
export function acWatchDirs(paths: string[], exists: (p: string) => boolean = existsSync): { dir: string; sub: 'cars' | 'tracks' }[] {
  const out = new Map<string, 'cars' | 'tracks'>()
  const add = (dir: string, sub: 'cars' | 'tracks') => { if (exists(dir) && !out.has(dir)) out.set(dir, sub) }
  for (const raw of paths) {
    if (!raw) continue
    const p = raw.replace(/[\\/]+$/, '')
    const name = basename(p).toLowerCase()
    const parent = dirname(p)
    let content: string | null = null
    if ((name === 'tracks' || name === 'cars') && basename(parent).toLowerCase() === 'content') content = parent
    else if (name === 'content') content = p
    else if (exists(join(p, 'content'))) content = join(p, 'content')
    if (content) { add(join(content, 'cars'), 'cars'); add(join(content, 'tracks'), 'tracks') }
    else if (name === 'tracks') add(p, 'tracks') // a manual tracks folder outside an AC install
    else if (name === 'cars') add(p, 'cars')
  }
  return [...out].map(([dir, sub]) => ({ dir, sub }))
}
