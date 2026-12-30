// Persists the track library, rescans on demand and resolves live sessions to library entries.
import { promises as fs, existsSync } from 'fs'
import type { Session, SimId } from '../../shared/types'
import type { TrackEntry, TrackLibrary } from '../../shared/tracklib/library'
import { resolveTrack } from '../../shared/tracklib/library'
import { demoEntries, exportMarkerMemo, importMarkerMemo, scanTracks } from './scanner'
import { store } from '../storage'
import { purgeBadEntries } from '../../shared/tracklib/validate'
import { isRetiredTrack } from '../../shared/tracklib/retired'
import { beginContentScan } from '../contentGate'

const FILE = 'tracklib.json'
const MARKERS_FILE = 'routemarkers.json'

export class TrackLibraryService {
  lib: TrackLibrary = { entries: demoEntries(), reports: [], scannedAt: null }
  private loaded = false
  private scanning: Promise<TrackLibrary> | null = null

  async load(): Promise<TrackLibrary> {
    if (this.loaded) return this.lib
    const saved = await store.readJson<TrackLibrary | null>(FILE, null)
    importMarkerMemo(await store.readJson<unknown>(MARKERS_FILE, null))
    if (saved?.entries?.length) this.lib = saved
    // v1.1.1: drop engine/install folders cached by the old AMS2 folder scan (AUDIO, GUI, …)
    const { entries, removed } = purgeBadEntries(this.lib.entries)
    if (removed.length) { this.lib = { ...this.lib, entries }; await this.save() }
    this.loaded = true
    return this.lib
  }

  private async save() { await store.writeJson(FILE, this.lib) }

  async rescan(extra: { sim: SimId; path: string }[]): Promise<TrackLibrary> {
    if (!beginContentScan('tracks')) return this.load()
    if (this.scanning) return this.scanning
    this.scanning = (async () => {
      await this.load()
      const autos = purgeBadEntries(this.lib.entries).entries.filter((e) => e.source === 'auto')
      const res = await scanTracks(extra)
      const keys = new Set(res.entries.map((e) => e.key))
      // keep auto-created entries unless a scan now provides the same track
      const keepAutos = autos.filter((a) => !keys.has(a.key) && !res.entries.some((e) => e.sim === a.sim && e.folder && a.folder && e.folder.toLowerCase() === a.folder.toLowerCase()))
      this.lib = { entries: [...res.entries, ...keepAutos], reports: res.reports, scannedAt: new Date().toISOString() }
      await this.save()
      await store.writeJson(MARKERS_FILE, exportMarkerMemo()).catch(() => {})
      return this.lib
    })().finally(() => { this.scanning = null })
    return this.scanning
  }

  /** Matches a recorded session to the library, creating an "auto" entry for unknown tracks. */
  async resolve(s: Session): Promise<string | undefined> {
    await this.load()
    if (!s.track || s.track === 'Unknown track') return undefined
    if (isRetiredTrack({ folder: s.track, name: s.track, key: s.trackId })) return undefined
    const { entry, created } = resolveTrack(this.lib.entries, { sim: s.sim, track: s.track, trackId: s.trackId, length: s.trackLength || undefined })
    if (created) { this.lib.entries.push(entry); await this.save() }
    else if (!entry.lengthM && s.trackLength) { entry.lengthM = Math.round(s.trackLength); entry.lengthSource = 'measured'; await this.save() }
    return entry.key
  }

  async entry(key: string): Promise<TrackEntry | undefined> { await this.load(); return this.lib.entries.find((e) => e.key === key) }

  async aiLine(key: string): Promise<Uint8Array | null> {
    const e = await this.entry(key)
    if (!e?.aiLine || !existsSync(e.aiLine)) return null
    const st = await fs.stat(e.aiLine)
    if (st.size > 20 * 1024 * 1024) return null
    return new Uint8Array(await fs.readFile(e.aiLine))
  }

  async outline(key: string): Promise<string | null> {
    const e = await this.entry(key)
    if (!e?.outline || !existsSync(e.outline)) return null
    const buf = await fs.readFile(e.outline)
    return `data:image/png;base64,${buf.toString('base64')}`
  }

  async rename(key: string, patch: Partial<Pick<TrackEntry, 'name' | 'country' | 'lengthM'>>) {
    const e = await this.entry(key)
    if (!e) return null
    Object.assign(e, patch)
    await this.save()
    return e
  }
}
