// v1.4.4: watch Assetto Corsa's content/cars and content/tracks folders (non-recursive, top level only) so a
// car or track installed while Apex is open is picked up. Debounced: CM/installers write many files at once.
import { existsSync, watch, type FSWatcher } from 'fs'
import { join } from 'path'

export class ContentWatcher {
  private watchers: FSWatcher[] = []
  private timer: NodeJS.Timeout | null = null
  constructor(private onChange: (what: string[]) => void, private debounceMs = 8000) {}
  private pending = new Set<string>()
  watch(acRoots: string[]) {
    this.close()
    for (const root of acRoots) for (const sub of ['cars', 'tracks']) {
      const dir = join(root, 'content', sub)
      if (!existsSync(dir)) continue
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
