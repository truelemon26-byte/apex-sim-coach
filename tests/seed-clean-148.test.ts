// v1.4.8: the real store on a temp data folder. (1) A fresh production profile has no seeded data. (2) A profile that the old
// first-run seeding polluted is cleaned of exactly the seeded records and nothing else.
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let dir = ''
vi.mock('electron', () => ({ app: { getPath: () => dir, isPackaged: true }, safeStorage: { isEncryptionAvailable: () => false } }))

const DAY = 86400000
const realSession = (id: string, sim: 'ac' | 'iracing', date: string) => ({
  id, sim, track: 'Howdon', trackId: undefined, trackLength: 1200, car: 'abarth500', type: 'practice', date, demo: undefined,
  laps: [{ id: `${id}_L1`, number: 1, time: 81.2, sectors: [], valid: true }, { id: `${id}_L2`, number: 2, time: 80.4, sectors: [], valid: true }]
})

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'apex-seed148-'))
  process.env.APEX_DATA_DIR = dir
  delete process.env.APEX_SEED_DEMO; delete process.env.APEX_SCREENSHOT
})
afterEach(() => { rmSync(dir, { recursive: true, force: true }); delete process.env.APEX_DATA_DIR; delete process.env.APEX_SEED_DEMO })

describe('a fresh production profile has no seeded data', () => {
  it('first run creates nothing: no sessions, no goals, no plan, no lessons, no seeded programme start', async () => {
    const { store } = await import('../src/main/storage')
    await store.ensureSeeded()
    await store.cleanSeededData()
    expect(await store.index()).toEqual([])
    expect(readdirSync(join(dir, 'sessions'))).toEqual([])
    expect(existsSync(join(dir, '.seeded'))).toBe(false)
    const p = await store.progress()
    expect(p.completedLessons).toEqual([]); expect(p.goals).toEqual([]); expect(p.plan).toEqual([]); expect(p.achievements).toEqual([]); expect(p.driving ?? {}).toEqual({})
    const s = await store.settings()
    expect(Math.abs(new Date(s.programmeStart).getTime() - Date.now())).toBeLessThan(60000) // a fresh profile starts today, not 44 days ago
    expect(store.visible(await store.index())).toEqual([])
  })
  it('only an explicit dev / screenshot switch seeds, and the seeded sessions are flagged demo', async () => {
    process.env.APEX_SEED_DEMO = '1'
    const { store } = await import('../src/main/storage')
    await store.ensureSeeded()
    const idx = await store.index()
    expect(idx).toHaveLength(11)
    expect(idx.every((s) => s.demo && s.sim === 'demo')).toBe(true)
    expect(store.visible(idx)).toHaveLength(11) // visible in dev
    delete process.env.APEX_SEED_DEMO
    expect(store.visible(idx)).toEqual([]) // hidden in a normal install
  })
})

describe('save clean-up for a profile the old version seeded', () => {
  async function polluted() {
    process.env.APEX_SEED_DEMO = '1'
    const { store } = await import('../src/main/storage')
    await store.ensureSeeded() // exactly what 1.4.7 did on first run
    delete process.env.APEX_SEED_DEMO
    const seededAt = readFileSync(join(dir, '.seeded'), 'utf8')
    // real data recorded afterwards
    const when = new Date(Date.now() - 2 * DAY).toISOString()
    await store.saveSession(realSession('ac_real_1', 'ac', when) as never)
    await store.saveSession(realSession('ir_real_1', 'iracing', new Date(Date.now() - 1 * DAY).toISOString()) as never)
    // a Live-screen demo run (not the seed): not provably seeded
    const live = { ...realSession('demo_brands-indy_1765000000000', 'ac', new Date().toISOString()), sim: 'demo', demo: true }
    await store.saveSession(live as never)
    await store.saveProgress({ ...(await store.progress()), achievements: ['x', 'y'], driving: { [when.slice(0, 10)]: 600 } })
    writeFileSync(join(dir, 'career.json'), JSON.stringify({ version: 3, started: true, credits: 4321, marker: 'career-untouched' }))
    return { store, seededAt, when }
  }

  it('removes only the provably seeded records and keeps everything real', async () => {
    const { store, when } = await polluted()
    const careerBefore = readFileSync(join(dir, 'career.json'), 'utf8')
    const report = (await store.cleanSeededData())!
    expect(report.sessionsRemoved).toHaveLength(11)
    expect(report.sessionsRemoved.every((id) => /^demo_\d+_(brands-indy|monza)$/.test(id))).toBe(true)
    const ids = (await store.index()).map((s) => s.id).sort()
    expect(ids).toEqual(['ac_real_1', 'demo_brands-indy_1765000000000', 'ir_real_1']) // real kept; the Live demo run is kept on disk but not counted
    expect(store.visible(await store.index()).map((s) => s.id).sort()).toEqual(['ac_real_1', 'ir_real_1'])
    expect(readdirSync(join(dir, 'sessions')).filter((f) => f.startsWith('demo_') && /^demo_\d+_/.test(f))).toEqual([])
    // programme start no longer 44 days before first run: it is the earliest real activity
    const s = await store.settings()
    expect(s.programmeStart.slice(0, 10)).toBe(when.slice(0, 10))
    expect(report.programmeStartReset).not.toBeNull()
    // seeded goals / plan / lessons / achievements cache gone; real driving time kept
    const p = await store.progress()
    expect(p.goals).toEqual([]); expect(p.plan).toEqual([]); expect(p.completedLessons).toEqual([]); expect(p.achievements).toEqual([])
    expect(Object.values(p.driving ?? {})).toEqual([600])
    // career, credits, purchases and helmets are never touched
    expect(readFileSync(join(dir, 'career.json'), 'utf8')).toBe(careerBefore)
    // backup + report + one-time marker
    expect(existsSync(join(dir, 'backup-1.4.8-seed-cleanup', 'index.json'))).toBe(true)
    expect(existsSync(join(dir, 'backup-1.4.8-seed-cleanup', 'progress.json'))).toBe(true)
    expect(JSON.parse(readFileSync(join(dir, 'cleanup-report.json'), 'utf8')).sessionsRemoved).toHaveLength(11)
    expect(await store.cleanSeededData()).toBeNull() // idempotent
  })

  it('keeps a seeded-looking session whose laps differ from the generator, and goals / lessons the user changed', async () => {
    const { store } = await polluted()
    const sess = (await store.session('demo_1_brands-indy'))!
    sess.laps[0]!.time += 0.5 // not what the generator made, so not provable
    await store.saveSession(sess)
    const p = await store.progress()
    await store.saveProgress({ ...p, goals: p.goals.map((g) => (g.id === 'g1' ? { ...g, title: 'Sub 50 at Howdon' } : g)), completedLessons: [...p.completedLessons, 'm2w3-lesson'] })
    const report = (await store.cleanSeededData())!
    expect(report.sessionsRemoved).toHaveLength(10)
    expect(report.sessionsKeptDemo).toContain('demo_1_brands-indy')
    const after = await store.progress()
    expect(after.goals.map((g) => g.id)).toEqual(['g1'])
    expect(after.completedLessons).toHaveLength(7)
    expect(report.progressNotes.length).toBe(1)
  })

  it('does nothing to a normal profile with no seeding flag (nothing is provable, nothing is removed)', async () => {
    const { store } = await import('../src/main/storage')
    await store.saveSession(realSession('ac_only', 'ac', new Date().toISOString()) as never)
    mkdirSync(join(dir, 'sessions'), { recursive: true })
    const before = readFileSync(join(dir, 'index.json'), 'utf8')
    const r = (await store.cleanSeededData())!
    expect(r.sessionsRemoved).toEqual([]); expect(r.programmeStartReset).toBeNull(); expect(r.progress).toBeNull()
    expect(readFileSync(join(dir, 'index.json'), 'utf8')).toBe(before)
    expect(existsSync(join(dir, 'backup-1.4.8-seed-cleanup'))).toBe(false)
  })
})
