// v1.5.1 career save slots (main process). Layout under the app data folder:
//   career.json                     the working career (what the app plays; unchanged from before)
//   careers/index.json              { activeKey, playTimeSec } — which slot the working career belongs to
//   careers/slot-1..5.json          manual slots  { meta, career }
//   careers/autosave-1..3.json      rotating autosaves, 1 = newest
//   careers/deleted/<time>-<key>.json  deleted slots (recoverable, never hard-deleted)
//   careers/backups/career-before-slots-<time>.json  the original career.json, copied before migration
// Every write is atomic: a temp file in the same folder, then rename over the target.
import { promises as fs, existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import { AUTOSAVE_KEEP, SLOT_COUNT, autosaveKey, cleanSlotName, isSlotKey, slotKey, slotMeta, type SlotFile, type SlotIndex, type SlotMeta } from '../shared/career/slots'
import { migrateCareer, type CareerState } from '../shared/career/engine'

type FsLike = Pick<typeof fs, 'writeFile' | 'rename' | 'unlink'>
/** Write text to `file` atomically: temp file next to it, then rename. On failure the old file is untouched and the temp removed. */
export async function atomicWrite(file: string, text: string, f: FsLike = fs) {
  const tmp = `${file}.${process.pid}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.tmp`
  try {
    await f.writeFile(tmp, text)
    await f.rename(tmp, file)
  } catch (err) {
    try { await f.unlink(tmp) } catch { /* already gone */ }
    throw err
  }
}
const stamp = (d = new Date()) => d.toISOString().replace(/[:.]/g, '-')
async function readJson<T>(file: string): Promise<T | null> {
  try { return JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, '')) as T } catch { return null }
}

export interface SlotList { slots: (SlotMeta | null)[]; autosaves: SlotMeta[]; deleted: { file: string; meta: SlotMeta; deletedAt: string }[]; activeKey: string | null; working: SlotMeta | null }

export class SlotStore {
  private since = Date.now()
  constructor(private root: string, private now: () => Date = () => new Date()) {}
  get dir() { return join(this.root, 'careers') }
  private file(key: string) { return join(this.dir, `${key}.json`) }
  private get workingFile() { return join(this.root, 'career.json') }
  /** The trophy sidecar storage.ts merges into career.json on every load (main/storage.ts). */
  private get trophySidecar() { return join(this.root, 'trophies.json') }
  /**
   * v1.5.39 full audit: a different career became the working one (slot load or new career). The sidecar is reset to
   * that career's own trophies, exactly like an import, backup restore or retirement (store.adoptCareer); otherwise the
   * previous career's trophies were merged back in on the next load and carried over into a brand-new career.
   */
  private async resetTrophySidecar(st: CareerState) { await atomicWrite(this.trophySidecar, JSON.stringify(Array.isArray(st.trophies) ? st.trophies : [])) }
  private ensure() { for (const d of [this.dir, join(this.dir, 'deleted'), join(this.dir, 'backups')]) if (!existsSync(d)) mkdirSync(d, { recursive: true }) }
  async index(): Promise<SlotIndex> { return (await readJson<SlotIndex>(join(this.dir, 'index.json'))) ?? { activeKey: null, playTimeSec: 0 } }
  private async setIndex(i: SlotIndex) { this.ensure(); await atomicWrite(join(this.dir, 'index.json'), JSON.stringify(i)) }
  private elapsed() { return (this.now().getTime() - this.since) / 1000 }

  /**
   * First run with slots: copy the existing single career.json to careers/backups first, then into slot 1
   * (only if a career was started). Safe to call every start-up: it does nothing once index.json exists.
   */
  async migrate(driverName: string): Promise<{ migrated: boolean; backup?: string }> {
    this.ensure()
    if (existsSync(join(this.dir, 'index.json'))) return { migrated: false }
    const raw = await readJson<Record<string, unknown>>(this.workingFile)
    if (!raw) { await this.setIndex({ activeKey: null, playTimeSec: 0 }); return { migrated: false } }
    const backup = join(this.dir, 'backups', `career-before-slots-${stamp(this.now())}.json`)
    await fs.copyFile(this.workingFile, backup)
    const st = migrateCareer(raw)
    if (!st.started) { await this.setIndex({ activeKey: null, playTimeSec: 0, migratedAt: this.now().toISOString() }); return { migrated: false, backup } }
    const at = this.now().toISOString()
    await this.write('slot-1', { meta: slotMeta(st, { key: 'slot-1', name: 'Career 1', driverName, savedAt: at, playTimeSec: 0 }), career: st })
    await this.setIndex({ activeKey: 'slot-1', playTimeSec: 0, migratedAt: at })
    this.since = this.now().getTime()
    return { migrated: true, backup }
  }

  private async write(key: string, f: SlotFile) { this.ensure(); await atomicWrite(this.file(key), JSON.stringify(f)) }
  async read(key: string): Promise<SlotFile | null> {
    if (!isSlotKey(key)) return null
    const f = await readJson<SlotFile>(this.file(key))
    return f && f.meta && f.career ? f : null
  }

  async list(working?: CareerState | null, driverName = 'Driver'): Promise<SlotList> {
    this.ensure()
    const idx = await this.index()
    const slots: (SlotMeta | null)[] = []
    for (let n = 1; n <= SLOT_COUNT; n++) slots.push((await this.read(slotKey(n)))?.meta ?? null)
    const autosaves: SlotMeta[] = []
    for (let n = 1; n <= AUTOSAVE_KEEP; n++) { const m = (await this.read(autosaveKey(n)))?.meta; if (m) autosaves.push(m) }
    const deleted: SlotList['deleted'] = []
    for (const name of (await fs.readdir(join(this.dir, 'deleted')).catch(() => [] as string[])).filter((x) => x.endsWith('.json')).sort().reverse()) {
      const f = await readJson<SlotFile>(join(this.dir, 'deleted', name))
      if (f?.meta) deleted.push({ file: name, meta: f.meta, deletedAt: name.slice(0, 24) })
    }
    const activeName = idx.activeKey ? slots.find((s) => s?.key === idx.activeKey)?.name ?? autosaves.find((s) => s.key === idx.activeKey)?.name : undefined
    const w = working?.started ? slotMeta(working, { key: idx.activeKey ?? 'slot-0', name: activeName ?? 'Unsaved career', driverName, savedAt: this.now().toISOString(), playTimeSec: idx.playTimeSec + this.elapsed() }) : null
    return { slots, autosaves, deleted, activeKey: idx.activeKey, working: w }
  }

  /** Save the working career into a manual slot (Save = its own slot, Save As = another). */
  async save(key: string, career: CareerState, o: { name?: string; driverName: string }): Promise<SlotMeta> {
    if (!isSlotKey(key) || key.startsWith('autosave')) throw new Error('Not a save slot.')
    const idx = await this.index()
    const prev = await this.read(key)
    const play = idx.playTimeSec + this.elapsed()
    const meta = slotMeta(career, { key, name: cleanSlotName(o.name ?? prev?.meta.name, `Career ${key.slice(5)}`), driverName: o.driverName, savedAt: this.now().toISOString(), playTimeSec: play })
    await this.write(key, { meta, career })
    this.since = this.now().getTime()
    await this.setIndex({ ...idx, activeKey: key, playTimeSec: play })
    return meta
  }

  /** Rotating autosave: newest in autosave-1; the last AUTOSAVE_KEEP are kept. Doesn't change the active slot. */
  async autosave(career: CareerState, o: { driverName: string; reason: string }): Promise<SlotMeta | null> {
    if (!career.started) return null
    this.ensure()
    const idx = await this.index()
    const last = autosaveKey(AUTOSAVE_KEEP)
    if (existsSync(this.file(last))) await fs.unlink(this.file(last))
    for (let n = AUTOSAVE_KEEP - 1; n >= 1; n--) {
      const from = this.file(autosaveKey(n))
      if (!existsSync(from)) continue
      const f = await this.read(autosaveKey(n))
      if (f) { await this.write(autosaveKey(n + 1), { ...f, meta: { ...f.meta, key: autosaveKey(n + 1), index: n + 1 } }); await fs.unlink(from) }
    }
    const play = idx.playTimeSec + this.elapsed()
    const activeName = idx.activeKey ? (await this.read(idx.activeKey))?.meta.name : undefined
    const meta = slotMeta(career, { key: autosaveKey(1), name: `Autosave${activeName ? ` · ${activeName}` : ''}`, driverName: o.driverName, savedAt: this.now().toISOString(), playTimeSec: play, reason: o.reason })
    await this.write(autosaveKey(1), { meta, career })
    this.since = this.now().getTime()
    await this.setIndex({ ...idx, playTimeSec: play })
    return meta
  }

  /** Load a slot or autosave: it becomes the working career (career.json, written atomically). */
  async load(key: string): Promise<CareerState> {
    const f = await this.read(key)
    if (!f) throw new Error('That save slot is empty.')
    const st = migrateCareer(f.career)
    await atomicWrite(this.workingFile, JSON.stringify(st))
    await this.resetTrophySidecar(st)
    const idx = await this.index()
    this.since = this.now().getTime()
    // loading an autosave keeps it attached to the manual slot it came from, if any
    await this.setIndex({ ...idx, activeKey: key.startsWith('autosave') ? idx.activeKey : key, playTimeSec: f.meta.playTimeSec })
    return st
  }

  /** New career: an empty working career, attached to `key` (an empty slot) once it is first saved. */
  async startNew(key: string | null, fresh: CareerState): Promise<void> {
    await atomicWrite(this.workingFile, JSON.stringify(fresh))
    await this.resetTrophySidecar(fresh)
    this.since = this.now().getTime()
    await this.setIndex({ ...(await this.index()), activeKey: key && isSlotKey(key) && !key.startsWith('autosave') ? key : null, playTimeSec: 0 })
  }

  /**
   * v1.5.39 full audit: the working career was replaced from outside the slots (import, backup restore, retirement).
   * It is no longer the career in the active manual slot, so it is detached: the next save must never overwrite the
   * slot that still holds the previous (or retired) career. Autosaves keep rotating as normal.
   */
  async detach(): Promise<void> {
    this.since = this.now().getTime()
    await this.setIndex({ ...(await this.index()), activeKey: null, playTimeSec: 0 })
  }

  async rename(key: string, name: string): Promise<SlotMeta> {
    const f = await this.read(key)
    if (!f) throw new Error('That save slot is empty.')
    const meta = { ...f.meta, name: cleanSlotName(name, f.meta.name) }
    await this.write(key, { ...f, meta })
    return meta
  }

  /** Delete = move to careers/deleted (recoverable). */
  async remove(key: string): Promise<string> {
    const f = await this.read(key)
    if (!f) throw new Error('That save slot is empty.')
    this.ensure()
    const dest = `${stamp(this.now())}-${key}.json`
    await fs.rename(this.file(key), join(this.dir, 'deleted', dest))
    const idx = await this.index()
    if (idx.activeKey === key) await this.setIndex({ ...idx, activeKey: null })
    return dest
  }

  /** Put a deleted save back into an empty manual slot. */
  async restore(deletedFile: string, key: string): Promise<SlotMeta> {
    if (!/^[\w-]+\.json$/.test(deletedFile)) throw new Error('Not a deleted save.')
    if (!isSlotKey(key) || key.startsWith('autosave')) throw new Error('Pick a save slot.')
    if (await this.read(key)) throw new Error('That slot is in use — pick an empty one.')
    const src = join(this.dir, 'deleted', deletedFile)
    const f = await readJson<SlotFile>(src)
    if (!f?.meta || !f.career) throw new Error('That deleted save can’t be read.')
    const meta = { ...f.meta, key, kind: 'manual' as const, index: Number(key.slice(5)) }
    await this.write(key, { ...f, meta })
    await fs.unlink(src)
    return meta
  }
}
