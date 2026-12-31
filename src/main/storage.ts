import { app, safeStorage } from 'electron'
import { promises as fs, existsSync, mkdirSync } from 'fs'
import { join } from 'path'
import type { DriverProfile, Progress, Session, SessionSummary, Settings } from '../shared/types'
import { DEFAULT_PROFILE, DEFAULT_SETTINGS } from '../shared/types'
import { normaliseDisplayMode, normaliseWindowedBounds } from '../shared/displayMode'
import { dayKey } from '../shared/profile/levels'
import { migrateDriving } from '../shared/profile/driving'
import { normalisePiperId } from '../shared/voice/registry'
import { demoHistory, isGeneratedDemoSession } from '../shared/sim/synth'
import { SEED_GOALS, SEED_LESSONS, SEED_PLAN, SEED_PROGRAMME_OFFSET_DAYS, cleanSeededProgrammeStart, cleanSeededProgress, fixtureDataAllowed, isDemoRecord, looksSeeded, programmeStartWasSeeded, realOnly } from '../shared/profile/provenance'
import { EMPTY_STATE, type ChallengeState } from '../shared/challenges/engine'
import { migrateCareer, CAREER_VERSION, type CareerState } from '../shared/career/engine'
import { weekForDate } from '../shared/programme/curriculum'
import { LapStore, toSummary, type IndexedSession } from './lapStore'
import { CareerBackups } from './careerBackups'
import { HALL_FILE, addHallEntry, normaliseHall, type HallEntry, type HallState } from '../shared/career/hallOfFame'

const root = () => {
  const dir = process.env.APEX_DATA_DIR || join(app.getPath('userData'), 'apex-data')
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  const s = join(dir, 'sessions')
  if (!existsSync(s)) mkdirSync(s, { recursive: true })
  return dir
}

/**
 * Reads a JSON file. Missing file → fallback. v1.4.3: a file that exists but can't be parsed (power cut,
 * disk full, hand edit) is copied to <name>.corrupt-<time>.json before the fallback is used, so the next
 * save can't silently destroy the only copy of the user's data.
 */
async function readJson<T>(file: string, fallback: T): Promise<T> {
  let text: string
  try { text = await fs.readFile(file, 'utf8') } catch { return fallback }
  try { return JSON.parse(text.replace(/^\uFEFF/, '')) as T } catch (err) {
    const keep = file.replace(/\.json$/i, '') + `.corrupt-${new Date().toISOString().replace(/[:.]/g, '-')}.json`
    try { await fs.copyFile(file, keep) } catch { /* best effort */ }
    console.error(`[apex] ${file} could not be read (${(err as Error).message}); kept a copy at ${keep}`)
    return fallback
  }
}
// Writes to the same file are serialised (last call wins) and each uses its own temp file, so two quick
// saves can't race on a shared ".tmp" (seen as ENOENT on rename in 1.4.2 screenshot runs).
const writeQueue = new Map<string, Promise<void>>()
async function writeJson(file: string, data: unknown) {
  const body = JSON.stringify(data)
  const prev = writeQueue.get(file) ?? Promise.resolve()
  const next = prev.catch(() => {}).then(async () => {
    const tmp = `${file}.${process.pid}.${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}.tmp`
    await fs.writeFile(tmp, body)
    await fs.rename(tmp, file)
  })
  writeQueue.set(file, next)
  try { await next } finally { if (writeQueue.get(file) === next) writeQueue.delete(file) }
}

export const dataDir = () => root()
/** Phase 3 (C4): append-only lap storage + sessions-index.json (src/main/lapStore.ts). */
export const lapStore = new LapStore(root)
/** Phase 3 (C3): rolling career backups in <data>/backups/career. */
let backupsFor: { dir: string; b: CareerBackups } | null = null
export function careerBackups(): CareerBackups {
  const dir = join(root(), 'backups', 'career')
  if (!backupsFor || backupsFor.dir !== dir) backupsFor = { dir, b: new CareerBackups(dir) }
  return backupsFor.b
}

/** Set by the main process: maps a session to its track-library key (creating auto entries). */
let trackResolver: ((s: Session) => Promise<string | undefined>) | null = null
export function setTrackResolver(fn: (s: Session) => Promise<string | undefined>) { trackResolver = fn }

export const store = {
  async settings(): Promise<Settings> {
    const s = await readJson<Partial<Settings>>(join(root(), 'settings.json'), {})
    const voice = { ...DEFAULT_SETTINGS.voice, ...(s.voice ?? {}) }
    voice.piperVoice = normalisePiperId(voice.piperVoice) as Settings['voice']['piperVoice']
    if (!voice.narrator) voice.narrator = voice.engine === 'piper' ? { engine: 'piper', rawId: voice.piperVoice } : { engine: 'kokoro', rawId: voice.kokoroVoice }
    const llm = { ...DEFAULT_SETTINGS.llm, ...(s.llm ?? {}) } as Settings['llm'] & { apiKeyEnc?: string }
    if (llm.apiKeyEnc) { try { llm.apiKey = safeStorage.decryptString(Buffer.from(llm.apiKeyEnc, 'base64')) } catch { llm.apiKey = '' } delete llm.apiKeyEnc }
    return { ...DEFAULT_SETTINGS, ...s, llm, voice, ports: { ...DEFAULT_SETTINGS.ports, ...(s.ports ?? {}) }, simhub: { ...DEFAULT_SETTINGS.simhub, ...(s.simhub ?? {}) }, trackFolders: s.trackFolders ?? [], displayMode: normaliseDisplayMode(s.displayMode), windowedBounds: normaliseWindowedBounds(s.windowedBounds) ?? undefined }
  },
  /** v1.4.3: the optional AI-chat API key is encrypted with the OS keystore (Windows DPAPI) instead of stored as plain text. */
  async saveSettings(s: Settings) {
    let out: Settings & { llm: Settings['llm'] & { apiKeyEnc?: string } } = s
    try {
      if (s.llm?.apiKey && safeStorage?.isEncryptionAvailable?.()) out = { ...s, llm: { ...s.llm, apiKey: '', apiKeyEnc: safeStorage.encryptString(s.llm.apiKey).toString('base64') } }
    } catch { /* keep as given */ }
    await writeJson(join(root(), 'settings.json'), out)
  },
  async progress(): Promise<Progress> {
    return readJson<Progress>(join(root(), 'progress.json'), { completedLessons: [], drillResults: [], goals: [], achievements: [], plan: [] })
  },
  /** Challenges state. First read (1.3.0 install): months already reached by the programme calendar stay open. */
  async challenges(): Promise<ChallengeState> {
    const file = join(root(), 'challenges.json')
    if (!existsSync(file)) {
      const st = await this.settings()
      const month = weekForDate(new Date(st.programmeStart)).month
      const fresh: ChallengeState = { ...EMPTY_STATE, grandfatheredMonth: month }
      await writeJson(file, fresh)
      return fresh
    }
    return { ...EMPTY_STATE, ...(await readJson<Partial<ChallengeState>>(file, {})) }
  },
  async saveChallenges(c: ChallengeState) { await writeJson(join(root(), 'challenges.json'), c) },
  /** Career save (career.json). Older versions are migrated; the pre-migration file is kept as career.v<N>.bak.json. */
  async career(): Promise<CareerState> {
    const file = join(root(), 'career.json')
    const raw = await readJson<Record<string, unknown> | null>(file, null)
    let st = migrateCareer(raw)
    // merge the trophy sidecar so a race win is never lost to a later save
    const side = await readJson<{ id?: string; title?: string }[]>(join(root(), 'trophies.json'), [])
    if (Array.isArray(side) && side.length) {
      const have = new Set(st.trophies.map((x) => x.id))
      const extra = side.filter((x) => x && typeof x.title === 'string' && !have.has(x.id ?? ''))
      if (extra.length) st = { ...st, trophies: [...st.trophies, ...(extra as typeof st.trophies)] }
    }
    if (raw && raw.version !== CAREER_VERSION) {
      // never overwrite an older backup of the same version
      const v = typeof raw.version === 'number' ? raw.version : 0
      let bak = join(root(), `career.v${v}.bak.json`)
      if (existsSync(bak)) bak = join(root(), `career.v${v}.${Date.now()}.bak.json`)
      await writeJson(bak, raw)
      await writeJson(file, st)
    }
    return st
  },
  async saveCareer(c: CareerState) {
    await writeJson(join(root(), 'career.json'), { ...c, version: CAREER_VERSION })
    // trophies.json is a sidecar that outlives any career overwrite or migration.
    // On load it is merged back so a podium earned last race cannot vanish.
    if (Array.isArray(c.trophies) && c.trophies.length) await writeJson(join(root(), 'trophies.json'), c.trophies)
    // Phase 3 (C3): a rolling snapshot after every save (identical saves skipped, newest 10 kept)
    if (c.started) await careerBackups().snapshot({ ...c, version: CAREER_VERSION }, 'auto').catch((e) => console.warn('[apex] career backup failed', e))
  },
  /** Phase 2/3: a different career replaces this one (import, backup restore, retirement). Unlike saveCareer the trophy
   *  sidecar is reset to the new career's own trophies, so the previous career's trophies never bleed into it. */
  async adoptCareer(c: CareerState) {
    await writeJson(join(root(), 'career.json'), { ...c, version: CAREER_VERSION })
    await writeJson(join(root(), 'trophies.json'), Array.isArray(c.trophies) ? c.trophies : [])
  },
  /** Phase 2 (A5): the Hall of Fame (retired careers), kept apart from career.json and the save slots. */
  async hall(): Promise<HallState> { return normaliseHall(await readJson<unknown>(join(root(), HALL_FILE), null)) },
  async addToHall(entry: HallEntry): Promise<HallState> {
    const next = addHallEntry(await this.hall(), entry)
    await writeJson(join(root(), HALL_FILE), next)
    return next
  },
  /** Session summaries from sessions-index.json (built from index.json on first run, never from the lap files). */
  async index(): Promise<SessionSummary[]> {
    return (await lapStore.readIndex()).map(toSummary)
  },
  /** Phase 3 (C4): summaries with each lap's time and validity, for history queries that don't need traces. */
  async sessionIndex(): Promise<IndexedSession[]> { return lapStore.readIndex() },
  async profile(): Promise<DriverProfile> {
    const p = await readJson<Partial<DriverProfile>>(join(root(), 'profile.json'), {})
    return { ...DEFAULT_PROFILE, created: p.created ?? new Date().toISOString(), ...p, rig: { ...DEFAULT_PROFILE.rig, ...(p.rig ?? {}) } }
  },
  async saveProfile(p: DriverProfile) { await writeJson(join(root(), 'profile.json'), p) },
  /**
   * The renderer saves progress with a possibly stale copy of the driving-time log (which the main
   * process updates while you drive), so driving fields always come from disk.
   */
  async saveProgress(p: Progress) {
    const disk = await this.progress()
    const driving = { ...(p.driving ?? {}) }
    for (const [k, v] of Object.entries(disk.driving ?? {})) driving[k] = Math.max(driving[k] ?? 0, v)
    await writeJson(join(root(), 'progress.json'), { ...p, driving, drivingMigrated: disk.drivingMigrated ?? p.drivingMigrated, legacyLogins: disk.legacyLogins ?? p.legacyLogins, logins: undefined })
  },
  /** Adds connected/driving seconds (main-process telemetry) to today's driving log. Returns the new progress. */
  async addDrivingTime(add: { day: string; seconds: number }[]) {
    const { addDriving } = await import('../shared/profile/driving')
    const p = await this.progress()
    let next = p
    for (const a of add) next = addDriving(next, { [a.day]: a.seconds })
    await writeJson(join(root(), 'progress.json'), next)
    return next
  },
  async readJson<T>(name: string, fallback: T): Promise<T> { return readJson<T>(join(root(), name), fallback) },
  async writeJson(name: string, data: unknown) { await writeJson(join(root(), name), data) },
  /** v1.1 -> v1.1.1: attendance moves from app-open days to connected/driving time. */
  async migrateDrivingTime() {
    const p = await this.progress()
    const { progress, changed } = migrateDriving(p, await this.index())
    if (changed) await writeJson(join(root(), 'progress.json'), progress)
  },
  /** v1.0 -> v1.1: add seat time and track-library keys to existing sessions. */
  async migrate() {
    const idx = await this.index()
    if (!idx.some((x) => x.seatTime === undefined || x.trackKey === undefined)) return
    for (const x of idx) {
      const full = await this.session(x.id)
      if (full) await this.saveSession(full)
    }
  },
  /** v1.2.0: re-derive / flag lap timing of sessions recorded before laps were timed by the sim. */
  async migrateTiming(): Promise<{ sessions: number; flagged: number }> {
    const { repairSessionTiming } = await import('../shared/timing')
    let sessions = 0, flagged = 0
    for (const x of await this.index()) {
      if (x.demo) continue
      const full = await this.session(x.id)
      if (!full) continue
      const r = repairSessionTiming(full)
      if (r.changed) { await this.saveSession(r.session); sessions++; flagged += r.flagged }
    }
    return { sessions, flagged }
  },
  async saveSession(s: Session) {
    if (!s.trackKey && trackResolver) { try { s.trackKey = await trackResolver(s) } catch { /* keep unmatched */ } }
    await lapStore.save(s)
  },
  async session(id: string): Promise<Session | null> {
    return lapStore.load(id)
  },
  async deleteSession(id: string) {
    await lapStore.remove(id)
  },
  async allSessions(): Promise<Session[]> {
    const idx = await this.index()
    const out: Session[] = []
    for (const s of idx) { const full = await this.session(s.id); if (full) out.push(full) }
    return out
  },
  /**
   * v1.4.8: a normal install is NEVER seeded. Only an explicit dev / screenshot run (APEX_SEED_DEMO=1) gets the old six weeks of
   * simulated practice, and those sessions are flagged demo so no statistic counts them.
   */
  async ensureSeeded() {
    if (process.env.APEX_SEED_DEMO !== '1') return
    const flag = join(root(), '.seeded')
    if (existsSync(flag)) return
    const settings = await this.settings()
    const start = new Date(Date.now() - SEED_PROGRAMME_OFFSET_DAYS * 86400000)
    await this.saveSettings({ ...settings, programmeStart: start.toISOString() })
    for (const s of demoHistory()) await this.saveSession(s)
    const p = await this.progress()
    const now = new Date().toISOString()
    p.completedLessons = [...SEED_LESSONS]
    p.goals = SEED_GOALS.map((g, i) => ({ ...g, done: i === 2, created: now }))
    p.plan = SEED_PLAN.map((x, i) => ({ ...x, day: [0, 2, 4, 5][i], done: i === 0 }))
    await this.saveProgress(p)
    await fs.writeFile(flag, new Date().toISOString())
  },
  /** Fixture/demo records are visible only in dev / screenshot runs; in a normal install every list hides them. */
  visible<T extends { demo?: boolean; sim?: string }>(list: T[]): T[] { return fixtureDataAllowed(process.env) ? list : realOnly(list) },
  /**
   * v1.4.8 one-time clean-up of what the old first-run seeding wrote into a real profile (see shared/profile/provenance.ts).
   * Removes ONLY provably seeded records: sessions whose id is demo_N_<track>, flagged demo/sim 'demo', and whose laps are
   * identical to what the generator makes; the seeded programme start (flag file time − 44 days); the seeded goals/plan/lessons
   * (exact match) and the achievements cache. Real sessions, driving time, career, credits, purchases and helmets are never touched.
   * Everything it is about to change is first copied to backup-1.4.8-seed-cleanup/. Returns a report (also written to cleanup-report.json).
   */
  async cleanSeededData() {
    const marker = join(root(), '.seed-cleaned-1.4.8')
    if (existsSync(marker)) return null
    const dir = root()
    const report: { at: string; sessionsRemoved: string[]; sessionsKeptDemo: string[]; sessionsKeptReal: number; programmeStartReset: { from: string; to: string } | null; progress: ReturnType<typeof cleanSeededProgress>['removed'] | null; progressNotes: string[]; challengesGrandfatheredReset: boolean } =
      { at: new Date().toISOString(), sessionsRemoved: [], sessionsKeptDemo: [], sessionsKeptReal: 0, programmeStartReset: null, progress: null, progressNotes: [], challengesGrandfatheredReset: false }
    const seededAt = existsSync(join(dir, '.seeded')) ? (await fs.readFile(join(dir, '.seeded'), 'utf8').catch(() => '')).trim() : null
    const idx = await this.index()
    const candidates = idx.filter(looksSeeded)
    const settings = await this.settings()
    const progress = await this.progress()
    const startSeeded = programmeStartWasSeeded(settings.programmeStart, seededAt)
    const progressClean = seededAt ? cleanSeededProgress(progress) : null
    const touches = candidates.length > 0 || startSeeded || (progressClean && (progressClean.removed.goals.length || progressClean.removed.plan.length || progressClean.removed.lessons.length || progressClean.removed.achievements))
    if (touches) {
      const bak = join(dir, 'backup-1.4.8-seed-cleanup')
      await fs.mkdir(bak, { recursive: true })
      for (const f of ['index.json', 'settings.json', 'progress.json', 'challenges.json']) { try { await fs.copyFile(join(dir, f), join(bak, f)) } catch { /* not there */ } }
    }
    for (const c of candidates) {
      const full = await this.session(c.id)
      if (full && full.demo === true && full.sim === 'demo' && isGeneratedDemoSession(full)) { await this.deleteSession(c.id); report.sessionsRemoved.push(c.id) }
      else report.sessionsKeptDemo.push(c.id) // id looks seeded but the laps differ: not provable, keep it (hidden from every list anyway)
    }
    const left = await this.index()
    report.sessionsKeptReal = realOnly(left).length
    report.sessionsKeptDemo.push(...left.filter((x) => isDemoRecord(x) && !report.sessionsKeptDemo.includes(x.id)).map((x) => x.id))
    if (startSeeded) {
      const realDates = [...realOnly(left).map((x) => x.date), ...Object.keys((await this.progress()).driving ?? {})]
      const r = cleanSeededProgrammeStart(settings, seededAt, realDates, new Date().toISOString())
      if (r.changed) { await this.saveSettings(r.settings); report.programmeStartReset = { from: settings.programmeStart, to: r.settings.programmeStart } }
      const chFile = join(dir, 'challenges.json')
      if (existsSync(chFile)) {
        const ch = await readJson<Partial<ChallengeState>>(chFile, {})
        const seededMonth = weekForDate(new Date(settings.programmeStart)).month
        if (ch.grandfatheredMonth === seededMonth && seededMonth > 1) { await writeJson(chFile, { ...ch, grandfatheredMonth: 1 }); report.challengesGrandfatheredReset = true }
      }
    }
    if (progressClean) {
      await this.saveProgress({ ...progressClean.progress, driving: progress.driving })
      report.progress = progressClean.removed; report.progressNotes = progressClean.kept
    }
    await writeJson(join(dir, 'cleanup-report.json'), report)
    await fs.writeFile(marker, report.at)
    return report
  },
  async removeDemoData() {
    for (const s of await this.index()) if (s.demo) await this.deleteSession(s.id)
  },
  async restoreDemoData() {
    for (const s of demoHistory()) await this.saveSession(s)
  }
}
