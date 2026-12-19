// v1.5.39 full-project audit · regression tests (main process + pure). Careers are built from FIXTURE inputs; no real
// driver, lap or telemetry data is invented here.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
vi.setConfig({ testTimeout: 30000 })

let dir = ''
const handlers = vi.hoisted(() => new Map<string, (...a: unknown[]) => unknown>())
vi.mock('electron', () => ({
  app: { getPath: () => dir, isPackaged: true },
  safeStorage: { isEncryptionAvailable: () => false },
  ipcMain: { handle: (ch: string, f: (...a: unknown[]) => unknown) => { handlers.set(ch, f) } },
  dialog: {}, shell: { openPath: async () => '' }
}))

const FIXTURE_TROPHY = (id: string, title: string) => ({ id, at: '2027-01-05T10:00:00Z', title: 'FIXTURE ' + title, detail: 'FIXTURE trophy', tier: 'gold' as const })

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'apex-audit1539-'))
  process.env.APEX_DATA_DIR = dir
  handlers.clear()
})
afterEach(() => { rmSync(dir, { recursive: true, force: true }); delete process.env.APEX_DATA_DIR; vi.resetModules() })

const careerWith = async (trophies: ReturnType<typeof FIXTURE_TROPHY>[]) => {
  const E = await import('../src/shared/career')
  const st = E.startCareer(E.emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false })
  return { ...st, trophies }
}

describe('new career / slot load never carries over the previous career\'s trophies (known Step 3 edge case)', () => {
  it('starting a new career from a save slot starts with zero trophies', async () => {
    const { store } = await import('../src/main/storage')
    const { SlotStore } = await import('../src/main/careerSlots')
    const E = await import('../src/shared/career')
    const slots = new SlotStore(dir)
    await slots.migrate('FIXTURE Driver')
    const old = await careerWith([FIXTURE_TROPHY('t1', 'Win at Brands'), FIXTURE_TROPHY('t2', 'Win at Silverstone')])
    await store.saveCareer(old)
    expect((await store.career()).trophies).toHaveLength(2)
    await slots.save('slot-1', await store.career(), { driverName: 'FIXTURE Driver' })
    await slots.startNew('slot-2', E.emptyCareer())
    const fresh = await store.career()
    expect(fresh.started).toBe(false)
    expect(fresh.trophies).toEqual([])
    expect(JSON.parse(readFileSync(join(dir, 'trophies.json'), 'utf8'))).toEqual([])
    // the old career keeps its trophies in its own slot
    expect((await slots.read('slot-1'))!.career.trophies).toHaveLength(2)
  })

  it('a renderer save of the fresh (trophy-less) career does not bring the old trophies back', async () => {
    const { store } = await import('../src/main/storage')
    const { SlotStore } = await import('../src/main/careerSlots')
    const E = await import('../src/shared/career')
    const slots = new SlotStore(dir)
    await store.saveCareer(await careerWith([FIXTURE_TROPHY('t1', 'Win')]))
    await slots.startNew(null, E.emptyCareer())
    await store.saveCareer(await store.career()) // what useCareer.replace() does right after a new career
    expect((await store.career()).trophies).toEqual([])
  })

  it('loading a different slot shows only that career\'s trophies', async () => {
    const { store } = await import('../src/main/storage')
    const { SlotStore } = await import('../src/main/careerSlots')
    const slots = new SlotStore(dir)
    await slots.migrate('FIXTURE Driver')
    await slots.save('slot-1', await careerWith([FIXTURE_TROPHY('a1', 'Career A win')]), { driverName: 'FIXTURE Driver' })
    await store.saveCareer(await careerWith([FIXTURE_TROPHY('b1', 'Career B win'), FIXTURE_TROPHY('b2', 'Career B podium')]))
    const loaded = await slots.load('slot-1')
    expect(loaded.trophies.map((t) => t.id)).toEqual(['a1'])
    expect((await store.career()).trophies.map((t) => t.id)).toEqual(['a1'])
  })

  it('a race win is still never lost to a later save of the SAME career (the sidecar still merges)', async () => {
    const { store } = await import('../src/main/storage')
    const won = await careerWith([FIXTURE_TROPHY('w1', 'Win')])
    await store.saveCareer(won)
    const { writeFileSync } = await import('fs')
    writeFileSync(join(dir, 'career.json'), JSON.stringify({ ...won, trophies: [] }))
    expect((await store.career()).trophies.map((t) => t.id)).toEqual(['w1'])
  })
})

describe('import / backup restore / retirement detach the active save slot', () => {
  it('SlotStore.detach clears the active slot so the next save cannot overwrite the previous career\'s slot', async () => {
    const { SlotStore } = await import('../src/main/careerSlots')
    const slots = new SlotStore(dir)
    await slots.migrate('FIXTURE Driver')
    await slots.save('slot-1', await careerWith([]), { driverName: 'FIXTURE Driver' })
    await slots.load('slot-1')
    expect((await slots.index()).activeKey).toBe('slot-1')
    await slots.detach()
    expect((await slots.index()).activeKey).toBeNull()
    expect(await slots.read('slot-1')).not.toBeNull()
  })

  it('career:adopt resets the trophy sidecar and calls onAdopt (wired to slotStore.detach in main/index.ts)', async () => {
    const { store } = await import('../src/main/storage')
    const { registerPhase23Ipc } = await import('../src/main/phase23Ipc')
    const E = await import('../src/shared/career')
    let adopted = 0
    registerPhase23Ipc({ win: () => null, cars: async () => [], trophyDir: () => join(dir, 'trophies'), onAdopt: async () => { adopted++ } })
    await store.saveCareer(await careerWith([FIXTURE_TROPHY('r1', 'Retired career win')]))
    const r = await handlers.get('career:adopt')!({}, E.emptyCareer()) as { ok: boolean }
    expect(r.ok).toBe(true)
    expect(adopted).toBe(1)
    expect((await store.career()).trophies).toEqual([])
    // a career that fails validation is not adopted and does not detach anything
    const bad = await handlers.get('career:adopt')!({}, { nope: true }) as { ok: boolean }
    expect(bad.ok).toBe(false)
    expect(adopted).toBe(1)
    const src = readFileSync(join(__dirname, '..', 'src', 'main', 'index.ts'), 'utf8')
    expect(src).toMatch(/onAdopt: \(\) => slotsCall\(\(\) => slotStore\.detach\(\)\)/)
  })
})

describe('packaging: the Windows build check covers every bundled asset', () => {
  const v = readFileSync(join(__dirname, '..', 'scripts', 'verify-win-build.mjs'), 'utf8')
  it('checks attire GLBs, SFX, licence ceremony clips, soundtrack and phonemizer inside app.asar', () => {
    expect(v).toContain("'driver attire GLBs'")
    expect(v).toMatch(/attire3d', \/\\\.glb\$\/, 17/)
    expect(v).toMatch(/voiceover\/sfx'.*22, 'SFX clips'/)
    expect(v).toMatch(/licences\/sfx'.*3, 'licence ceremony clips'/)
    expect(v).toMatch(/soundtrack'.*29, 'soundtrack tracks'/)
    expect(v).toContain('/node_modules/phonemizer/')
    expect(v).toContain('intro.webm')
  })
  it('the counts the check expects match the repo', async () => {
    const { readdirSync } = await import('fs')
    const root = join(__dirname, '..')
    expect(readdirSync(join(root, 'src/renderer/src/assets/attire3d')).filter((f) => f.endsWith('.glb'))).toHaveLength(17)
    expect(readdirSync(join(root, 'resources/voiceover/sfx')).filter((f) => /^sfx\./.test(f))).toHaveLength(22)
    expect(readdirSync(join(root, 'resources/licences/sfx')).filter((f) => /\.(mp3|wav|ogg)$/.test(f))).toHaveLength(3)
    expect(readdirSync(join(root, 'resources/soundtrack')).filter((f) => f.endsWith('.mp3'))).toHaveLength(29)
    expect(existsSync(join(root, 'resources/startup/intro.webm'))).toBe(true)
  })
})

describe('3D viewers and reduced motion (standing rules)', () => {
  const read = (p: string) => readFileSync(join(__dirname, '..', 'src', 'renderer', 'src', p), 'utf8')
  it('every Three.js viewer uses disposeObject3D + disposeRenderer + useCalm()', () => {
    for (const f of ['components/career/TrophyViewer.tsx', 'components/career/TrophyCabinet3D.tsx', 'components/career/LicenceReveal.tsx', 'components/career/LicenceModelPreview.tsx', 'components/career/DriverViewer.tsx', 'components/career/HelmetViewer.tsx', 'components/career/EngineBay.tsx']) {
      const s = read(f)
      expect(s, f).toMatch(/useCalm\(\)/)
      expect(s, f).toMatch(/disposeRenderer/)
      expect(s.includes('disposeObject3D') || /disposeObject\(/.test(s), f).toBe(true)
    }
    expect(read('components/career/trophyLoad.ts')).toMatch(/disposeObject3D\(root/)
  })
  it('trophy model disposal frees geometry, materials and textures through the shared helper', async () => {
    const { disposeObject } = await import('../src/renderer/src/components/career/trophyLoad')
    const calls: string[] = []
    const tex = { isTexture: true, dispose: () => calls.push('texture') }
    const mesh = { isMesh: true, geometry: { dispose: () => calls.push('geometry') }, material: { map: tex, dispose: () => calls.push('material') } }
    const root = { traverse: (fn: (o: unknown) => void) => { fn(root); fn(mesh) } }
    disposeObject(root as never)
    expect(calls.sort()).toEqual(['geometry', 'material', 'texture'])
  })
  it('no component reads framer-motion\'s useReducedMotion directly any more (one useCalm source of truth)', async () => {
    const { readdirSync, statSync } = await import('fs')
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
    const offenders = walk(join(__dirname, '..', 'src', 'renderer', 'src')).filter((p) => /\.(tsx?|jsx?)$/.test(p) && !p.endsWith(join('lib', 'motion.ts')) && readFileSync(p, 'utf8').includes('useReducedMotion'))
    expect(offenders).toEqual([])
  })
  it('CSS: Settings → Reduce motion also stops pseudo-element animations, and the OS setting stops every CSS animation', () => {
    const css = read('styles.css')
    expect(css).toContain('.reduced *, .reduced *::before, .reduced *::after { animation: none !important; transition: none !important; }')
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{ \*, \*::before, \*::after \{ animation: none !important; transition: none !important; \} \}/)
  })
  it('the racing line ghost car and draw-in respect useCalm()', () => {
    const s = read('components/RacingLine.tsx')
    expect(s).toMatch(/const calm = useCalm\(\)/)
    expect(s).toMatch(/if \(calm \|\| !showGhost/)
    expect(s).toMatch(/initial=\{calm \? false : \{ pathLength: 0 \}\}/)
  })
})

describe('keyboard shortcuts match the sidebar', () => {
  it('g then a opens the 12-Month Programme (where the Academy lives) and says so', async () => {
    const { G_CHORDS } = await import('../src/shared/a11y/shortcuts')
    expect(G_CHORDS.a).toEqual({ keys: 'g then a', route: 'programme', label: '12-Month Programme & Academy' })
  })
})

describe('append-only lap store: sessions are never lost when index.json is missing or damaged', () => {
  const FIXTURE_SESSION = (id: string) => ({
    id, sim: 'ac', track: 'FIXTURE track', trackLength: 1200, car: 'FIXTURE car', type: 'practice', date: '2027-01-05T10:00:00.000Z',
    laps: [{ id: id + '_L1', number: 1, time: 81.2, sectors: [], valid: true }, { id: id + '_L2', number: 2, time: 80.4, sectors: [], valid: true }]
  })
  it('legacy session files with no index.json are found, indexed and migrated losslessly', async () => {
    const { mkdirSync, writeFileSync } = await import('fs')
    const { LapStore } = await import('../src/main/lapStore')
    mkdirSync(join(dir, 'sessions'), { recursive: true })
    writeFileSync(join(dir, 'sessions', 'FIXTURE-a.json'), JSON.stringify(FIXTURE_SESSION('FIXTURE-a')))
    const ls = new LapStore(() => dir)
    const idx = await ls.readIndex()
    expect(idx.map((x) => x.id)).toEqual(['FIXTURE-a'])
    expect(existsSync(join(dir, 'sessions-index.json'))).toBe(true)
    const back = await ls.load('FIXTURE-a')
    expect(back!.laps.map((l) => l.time)).toEqual([81.2, 80.4])
  })
  it('a damaged index.json no longer wipes the history: the index is rebuilt from the session files', async () => {
    const { mkdirSync, writeFileSync } = await import('fs')
    const { LapStore } = await import('../src/main/lapStore')
    mkdirSync(join(dir, 'sessions'), { recursive: true })
    writeFileSync(join(dir, 'sessions', 'FIXTURE-b.json'), JSON.stringify(FIXTURE_SESSION('FIXTURE-b')))
    writeFileSync(join(dir, 'index.json'), '[{"id": "FIXTURE-b", "torn')
    const ls = new LapStore(() => dir)
    expect((await ls.readIndex()).map((x) => x.id)).toEqual(['FIXTURE-b'])
    expect(JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8')).map((x: { id: string }) => x.id)).toEqual(['FIXTURE-b'])
  })
  it('an empty fresh install stays empty and writes nothing', async () => {
    const { LapStore } = await import('../src/main/lapStore')
    const ls = new LapStore(() => dir)
    expect(await ls.readIndex()).toEqual([])
    expect(existsSync(join(dir, 'sessions-index.json'))).toBe(false)
  })
})
