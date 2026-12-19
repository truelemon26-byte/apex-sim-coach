// Phase 2/3 storage: A5 Hall of Fame persistence, C3 rolling backups + export/import bundles, C4 append-only lap store
// with sessions-index.json and the lazy, lossless migration of v1 session files. Real store on a temp folder; every
// session, lap and career here is FIXTURE data.
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyCareer } from '../src/shared/career/engine'
import { BACKUP_KEEP, BUNDLE_FORMAT, backupFileName, backupsToPrune, buildBundle, careerShapeProblems, isBackupName, parseBackupName, validateImport } from '../src/shared/career/saveBundle'
import { addHallEntry, buildHallEntry, normaliseHall, retireBlocker, retireCareer, emptyHall, careerSpan } from '../src/shared/career/hallOfFame'
import { CareerBackups, sha256 } from '../src/main/careerBackups'
import { LapStore, INDEX_FILE } from '../src/main/lapStore'
import { fixtureLap, fixtureSession } from './helpers/fixtureLaps'
import { AT, betCareer, fixtureRound, fixtureSeason } from './helpers/fixtureCareer'
vi.setConfig({ testTimeout: 20000 })

let dir = ''
vi.mock('electron', () => ({ app: { getPath: () => dir, isPackaged: true }, safeStorage: { isEncryptionAvailable: () => false } }))
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'apex-p23-')); process.env.APEX_DATA_DIR = dir })
afterEach(() => { rmSync(dir, { recursive: true, force: true }); delete process.env.APEX_DATA_DIR })

const career = () => {
  const st = betCareer([fixtureSeason([fixtureRound('FIXTURE-r1', 0, { pos: 1, rivalPos: 3, pole: true }), fixtureRound('FIXTURE-r2', 1, { pos: 3, rivalPos: 2 }), fixtureRound('FIXTURE-r3', 2, { pos: 1, rivalPos: 4, fixture: true })], { done: true, finalPosition: 1 })])
  return { ...st, ledger: [{ id: 'FIXTURE-l1', at: AT, amount: 1600, kind: 'prize', label: 'FIXTURE prize' }, { id: 'FIXTURE-l2', at: AT, amount: -400, kind: 'entry', label: 'FIXTURE entry' }, { id: 'FIXTURE-l3', at: AT, amount: 300, kind: 'sponsor', label: 'FIXTURE sponsor' }] } as unknown as ReturnType<typeof emptyCareer>
}

describe('A5 Hall of Fame', () => {
  it('summarises only real results: wins, podiums, poles, titles, earnings', () => {
    const e = buildHallEntry(career(), { driverName: 'FIXTURE Driver', academy: { graduated: true, examsPassed: 12 }, at: AT })
    expect(e).toMatchObject({ driverName: 'FIXTURE Driver', races: 2, wins: 1, podiums: 2, poles: 1, championships: 1, totalEarnings: 1900, academy: { graduated: true, examsPassed: 12 } })
    expect(e.seasons[0]).toMatchObject({ champion: true, position: 1 })
    expect(careerSpan(e)).toBe('183 days')
  })
  it('retiring keeps every earlier entry and returns a brand-new career', () => {
    const first = retireCareer(emptyHall(), career(), { driverName: 'FIXTURE One', at: AT })
    expect(first.career.started).toBe(false)
    const second = retireCareer(first.hall, career(), { driverName: 'FIXTURE Two', at: '2026-12-02T12:00:00.000Z' })
    expect(second.hall.entries.map((x) => x.driverName)).toEqual(['FIXTURE Two', 'FIXTURE One'])
    expect(retireBlocker(emptyCareer())).toMatch(/no career/)
    expect(() => retireCareer(emptyHall(), emptyCareer(), { driverName: 'x' })).toThrow()
  })
  it('a damaged file never crashes it', () => {
    expect(normaliseHall('nope')).toEqual(emptyHall())
    expect(normaliseHall({ entries: [{ id: 1 }, null] }).entries).toEqual([])
  })
  it('persists in hall-of-fame.json, apart from career.json: a fresh career never removes entries', async () => {
    const { store } = await import('../src/main/storage')
    const e = buildHallEntry(career(), { driverName: 'FIXTURE Driver', at: AT })
    await store.addToHall(e)
    await store.adoptCareer(emptyCareer())
    await store.saveCareer(emptyCareer())
    const h = await store.hall()
    expect(h.entries.map((x) => x.id)).toEqual([e.id])
    expect(existsSync(join(dir, 'hall-of-fame.json'))).toBe(true)
    expect(addHallEntry(h, e).entries).toHaveLength(1) // de-duplicated
  })
  it('adopting a new career resets the trophy sidecar so old trophies never bleed in', async () => {
    const { store } = await import('../src/main/storage')
    await store.saveCareer({ ...career(), trophies: [{ id: 'FIXTURE-t', title: 'FIXTURE Trophy', tier: 'gold' }] } as never)
    expect(JSON.parse(readFileSync(join(dir, 'trophies.json'), 'utf8'))).toHaveLength(1)
    await store.adoptCareer(emptyCareer())
    expect((await store.career()).trophies).toEqual([])
  })
})

describe('C3 export bundle and import validation', () => {
  it('bundle carries metadata and a sha256 checksum that verifies on import', () => {
    const b = buildBundle(career(), { appVersion: '9.9.9-FIXTURE', driverName: 'FIXTURE Driver', exportedAt: AT }, sha256)
    expect(b).toMatchObject({ format: BUNDLE_FORMAT, version: 1, appVersion: '9.9.9-FIXTURE', driverName: 'FIXTURE Driver', exportedAt: AT })
    expect(b.checksum).toMatch(/^sha256:[0-9a-f]{64}$/)
    expect(b.summary).toMatchObject({ started: true, seasons: 1 })
    const ok = validateImport(JSON.stringify(b), sha256)
    expect(ok.ok && ok.meta.verified).toBe(true)
  })
  it('rejects tampering, bad JSON, wrong shapes and newer versions', () => {
    const b = buildBundle(career(), { appVersion: 'x', driverName: '' }, sha256)
    const tampered = { ...b, career: { ...b.career, credits: 9_999_999 } }
    expect(validateImport(JSON.stringify(tampered), sha256)).toMatchObject({ ok: false })
    expect(validateImport('{not json', sha256)).toMatchObject({ ok: false })
    expect(validateImport(JSON.stringify({ hello: 1 }), sha256)).toMatchObject({ ok: false })
    expect(careerShapeProblems({ ...emptyCareer(), version: 99999 }).join(' ')).toMatch(/newer/)
    expect(validateImport(JSON.stringify({ ...b, version: 99 }), sha256)).toMatchObject({ ok: false })
  })
  it('accepts a plain career.json, marked unverified', () => {
    const r = validateImport(JSON.stringify({ ...emptyCareer(), started: true }), sha256)
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.meta.verified).toBe(false)
  })
  it('backup names are timestamped, parseable, safe and pruned to the newest 10 (safety copies kept apart)', () => {
    const n = backupFileName('auto', new Date('2026-12-01T12:34:56.789Z'))
    expect(isBackupName(n)).toBe(true)
    expect(parseBackupName(n)?.kind).toBe('auto')
    expect(isBackupName('../career.json')).toBe(false)
    const files = Array.from({ length: 14 }, (_, i) => backupFileName('auto', new Date(Date.UTC(2026, 11, 1, 10, i))))
    const prune = backupsToPrune([...files, backupFileName('pre-import', new Date())])
    expect(prune).toHaveLength(14 - BACKUP_KEEP)
    expect(prune.every((f) => f.endsWith('-auto.json'))).toBe(true)
  })
})

describe('C3 rolling backups on disk', () => {
  it('snapshots atomically, skips identical saves and keeps the newest 10', async () => {
    let t = Date.UTC(2026, 11, 1, 9)
    const b = new CareerBackups(join(dir, 'backups', 'career'), () => new Date((t += 61_000)))
    const c = career()
    expect(await b.snapshot(c)).toBeTruthy()
    expect(await b.snapshot(c)).toBeNull() // identical
    for (let i = 0; i < 14; i++) await b.snapshot({ ...c, credits: 1000 + i })
    const list = await b.list()
    expect(list.filter((x) => x.kind === 'auto')).toHaveLength(10)
    expect(list[0].summary?.credits).toBe(1013)
    expect(readdirSync(join(dir, 'backups', 'career')).some((f) => f.endsWith('.tmp'))).toBe(false)
    const restored = await b.read(list[3].file)
    expect(restored.credits).toBe(1010)
    await expect(b.read('../career.json')).rejects.toThrow()
  })
  it('the store takes a backup whenever a started career is saved', async () => {
    const { store, careerBackups } = await import('../src/main/storage')
    await store.saveCareer(career())
    const list = await careerBackups().list()
    expect(list.length).toBe(1)
    expect(list[0].kind).toBe('auto')
  })
  it('pre-import safety copies are kept even when auto backups are pruned', async () => {
    const b = new CareerBackups(join(dir, 'b2'))
    await b.snapshot(career(), 'pre-import')
    for (let i = 0; i < 12; i++) await b.snapshot({ ...career(), credits: i })
    expect((await b.list()).some((x) => x.kind === 'pre-import')).toBe(true)
  })
})

describe('C4 append-only lap store', () => {
  const sessDir = () => join(dir, 'sessions')
  it('writes meta + an append-only laps file and a sessions-index.json with per-lap summaries', async () => {
    const ls = new LapStore(() => dir)
    mkdirSync(sessDir(), { recursive: true })
    const s = fixtureSession([fixtureLap(1), fixtureLap(2)])
    await ls.save(s)
    const files = readdirSync(sessDir()).sort()
    expect(files).toEqual(['FIXTURE-session-1.laps.ndjson', 'FIXTURE-session-1.meta.json'])
    const idx = JSON.parse(readFileSync(join(dir, INDEX_FILE), 'utf8'))
    expect(idx.v).toBe(2)
    expect(idx.sessions[0].laps).toHaveLength(2)
    expect(existsSync(join(dir, 'index.json'))).toBe(true) // older readers keep working
    // a third lap appends one line; earlier lines are never rewritten
    const before = readFileSync(join(sessDir(), 'FIXTURE-session-1.laps.ndjson'), 'utf8')
    await ls.save({ ...s, laps: [...s.laps, fixtureLap(3)] })
    const after = readFileSync(join(sessDir(), 'FIXTURE-session-1.laps.ndjson'), 'utf8')
    expect(after.startsWith(before)).toBe(true)
    expect(after.trim().split('\n')).toHaveLength(3)
    const back = await ls.load(s.id)
    expect(back?.laps.map((l) => l.number)).toEqual([1, 2, 3])
    expect(JSON.stringify(back?.laps[2].trace)).toBe(JSON.stringify(fixtureLap(3).trace)) // lossless (JSON round trip)
  })
  it('a torn last line (crash mid-write) is ignored, earlier laps survive', async () => {
    const ls = new LapStore(() => dir)
    mkdirSync(sessDir(), { recursive: true })
    await ls.save(fixtureSession([fixtureLap(1), fixtureLap(2)]))
    writeFileSync(join(sessDir(), 'FIXTURE-session-1.laps.ndjson'), readFileSync(join(sessDir(), 'FIXTURE-session-1.laps.ndjson'), 'utf8') + '{"op":"lap","lap":{"id":"tor', { flag: 'w' })
    const fresh = new LapStore(() => dir)
    expect((await fresh.load('FIXTURE-session-1'))?.laps).toHaveLength(2)
  })
  it('migrates a v1 session file lazily and losslessly, keeping the original', async () => {
    mkdirSync(sessDir(), { recursive: true })
    const s = fixtureSession([fixtureLap(1), fixtureLap(2, { slow: 1 })], { id: 'FIXTURE-legacy' })
    writeFileSync(join(sessDir(), 'FIXTURE-legacy.json'), JSON.stringify(s))
    writeFileSync(join(dir, 'index.json'), JSON.stringify([{ id: 'FIXTURE-legacy', sim: 'ac', track: 'FIXTURE Circuit', car: 'FIXTURE car', type: 'practice', date: s.date, laps: 2, bestLap: s.laps[0].time }]))
    const ls = new LapStore(() => dir)
    const idx = await ls.readIndex()
    expect(idx.map((x) => x.id)).toEqual(['FIXTURE-legacy'])
    expect(existsSync(join(sessDir(), 'FIXTURE-legacy.json'))).toBe(true) // nothing touched until first read
    const back = await ls.load('FIXTURE-legacy')
    expect(JSON.parse(JSON.stringify(back))).toEqual(JSON.parse(JSON.stringify(s)))
    expect(existsSync(join(sessDir(), 'legacy-v1', 'FIXTURE-legacy.json'))).toBe(true)
    expect(existsSync(join(sessDir(), 'FIXTURE-legacy.json'))).toBe(false)
    expect(JSON.parse(JSON.stringify(await new LapStore(() => dir).load('FIXTURE-legacy')))).toEqual(JSON.parse(JSON.stringify(s)))
  })
  it('the store API stays backward compatible (save → list → get → delete)', async () => {
    const { store } = await import('../src/main/storage')
    const s = fixtureSession([fixtureLap(1), fixtureLap(2)], { id: 'FIXTURE-api' })
    await store.saveSession(s)
    expect((await store.index()).map((x) => x.id)).toEqual(['FIXTURE-api'])
    expect((await store.sessionIndex())[0].laps).toHaveLength(2)
    expect((await store.session('FIXTURE-api'))?.laps).toHaveLength(2)
    expect(await store.allSessions()).toHaveLength(1)
    await store.deleteSession('FIXTURE-api')
    expect(await store.index()).toEqual([])
    expect(readdirSync(join(dir, 'sessions')).filter((f) => f.includes('FIXTURE-api'))).toEqual([])
  })
})
