import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { CAS_KEY, PRESETS, diffGraphics, frameStats, graphicsCost, parseNvidiaSmi, parsePresentMonCsv, parseTypeperfCsv, presetValues, readGraphicsValues, recommendGraphics, setIniValue, type GraphicsValues } from '../src/shared/bench'
import { applyGraphics, listGraphicsBackups, readGraphics, revertGraphics } from '../src/main/bench'

const VIDEO = `[VIDEO]
FULLSCREEN=1
WIDTH=2560
HEIGHT=1440
REFRESH=144
AASAMPLES=2
ANISOTROPIC=8
SHADOW_MAP_SIZE=2048
VSYNC=0

[CAMERA]
MODE=OPENVR

[ASSETTOCORSA]
HIDE_ARMS=1
WORLD_DETAIL=3

[CUBEMAP]
SIZE=512
FACES_PER_FRAME=1
FARPLANE=300

[MIRROR]
SIZE=256
HQ=0

[EFFECTS]
MOTION_BLUR=0
SMOKE=1

[POST_PROCESS]
ENABLED=1
QUALITY=2
`
const CSP = `[BASIC]
ENABLED=1 ; Active

[ANTIALIASING]
MODE=FXAA3 ;; DISABLED
FFXCAS_PASS=1 ; Use FidelityFX CAS by AMD for extra sharpness; 1 or 0
FFXCAS_SHARPNESS=0.5
`
const frames = (ms: number, n = 600, jitter = 0.2) => Array.from({ length: n }, (_, i) => ms + ((i * 7) % 10) / 10 * jitter)
const bench = (p95: number, gpu: number | null, cur: GraphicsValues, hz: number | null = 90) => ({ frames: frameStats(frames(p95), hz ? 1000 / hz : null, 'PresentMon')!, gpu: gpu === null ? null : { avg: gpu, max: gpu, source: 'test' }, budgetMs: hz ? 1000 / hz : null, refreshHz: hz, current: cur })

describe('benchmark parsers (real tool output formats)', () => {
  it('PresentMon v1 and v2 CSV → acs.exe frame times', () => {
    const v1 = 'Application,ProcessID,SwapChainAddress,Runtime,SyncInterval,PresentFlags,Dropped,TimeInSeconds,MsBetweenPresents\nacs.exe,123,0x1,DXGI,0,0,0,0.1,11.10\nacs.exe,123,0x1,DXGI,0,0,0,0.2,11.20\nsteam.exe,9,0x2,DXGI,0,0,0,0.2,16.6\n'
    expect(parsePresentMonCsv(v1)).toEqual([11.1, 11.2])
    const v2 = 'Application,ProcessID,SwapChainAddress,PresentRuntime,SyncInterval,PresentFlags,AllowsTearing,PresentMode,CPUStartTime,FrameTime,CPUBusy\nacs.exe,5,0x1,DXGI,0,0,0,Hardware: Independent Flip,1.0,10.9,3.1\n'
    expect(parsePresentMonCsv(v2)).toEqual([10.9])
    expect(parsePresentMonCsv('')).toEqual([])
  })
  it('typeperf CSV → CPU %, summed 3D engine %, summed dedicated VRAM (MB)', () => {
    const tp = '"(PDH-CSV 4.0)","\\\\PC\\Processor Information(_Total)\\% Processor Utility","\\\\PC\\GPU Engine(pid_1_luid_0x0_eng_0_engtype_3D)\\Utilization Percentage","\\\\PC\\GPU Engine(pid_2_luid_0x0_eng_0_engtype_3D)\\Utilization Percentage","\\\\PC\\GPU Adapter Memory(luid_0x0_phys_0)\\Dedicated Usage"\n"12/11/2026 18:00:00.000","35.5","60","25","4294967296"\n"12/11/2026 18:00:02.000","40","70","40","5368709120"\n'
    const s = parseTypeperfCsv(tp)
    expect(s).toHaveLength(2)
    expect(s[0]).toMatchObject({ cpuPct: 35.5, gpuPct: 85, vramMB: 4096 })
    expect(s[1].gpuPct).toBe(100) // capped
  })
  it('nvidia-smi query output', () => {
    expect(parseNvidiaSmi('97, 10240, 24576, NVIDIA GeForce RTX 4090\n')).toEqual([{ gpuPct: 97, vramMB: 10240, totalMB: 24576, name: 'NVIDIA GeForce RTX 4090' }])
  })
  it('frame stats: fps, 1% low, percentiles, over-budget share; too few frames → null', () => {
    const f = frameStats([...Array(98).fill(10), 20, 30], 11.1, 'x')!
    expect(f.count).toBe(100); expect(f.avgMs).toBeCloseTo(10.3, 5); expect(f.p95Ms).toBe(10); expect(f.p99Ms).toBe(20)
    expect(f.low1Fps).toBeCloseTo(33.3, 1); expect(f.overBudgetPct).toBe(2)
    expect(frameStats([10, 10], 11, 'x')).toBeNull()
  })
})

describe('graphics recommendation', () => {
  const cur = readGraphicsValues(VIDEO, CSP)
  it('reads video.ini and CSP graphics_adjustments.ini', () => {
    expect(cur).toMatchObject({ 'VIDEO.AASAMPLES': '2', 'CAMERA.MODE': 'OPENVR', 'POST_PROCESS.QUALITY': '2', [CAS_KEY]: '1' })
  })
  it('picks the highest preset whose predicted p95 stays inside the refresh budget', () => {
    // lots of headroom at 90 Hz (GPU-bound) → the highest preset that still leaves room for the minimum grid (High:
    // Ultra is over the budget from these light current settings)
    const fast = recommendGraphics(bench(4.5, 95, cur))
    expect(fast.preset).toBe('high'); expect(fast.predictedMs! + fast.reserveMs!).toBeLessThanOrEqual((1000 / 90) * 0.92)
    // same frame time but CPU-bound (GPU 60%): AI cars cost 1.5× → the reserve is bigger, so not Ultra
    expect(recommendGraphics(bench(4.5, 60, cur)).preset).not.toBe('ultra')
    // tight → something lower, and it is the first (highest) preset that fits
    const r = recommendGraphics(bench(9.6, 95, cur))
    const order = PRESETS.map((p) => p.id)
    expect(r.preset).not.toBe('ultra')
    expect(r.predictedMs!).toBeLessThanOrEqual((1000 / 90) * 0.92)
    for (const p of order.slice(0, order.indexOf(r.preset!))) expect(r.reasons.join(' ')).toContain(`${PRESETS.find((x) => x.id === p)!.label}: predicted`)
  })
  it('holds back room for the low-end minimum grid (5 AI cars; stricter team minimum of 6 cars)', () => {
    const r = recommendGraphics(bench(7.2, 78.4, cur))
    expect(r.reserveMs).toBeCloseTo(0.22 * 1.35 * 5, 3) // VR
    expect(r.preset).not.toBeNull()
    expect(r.predictedMs! + r.reserveMs!).toBeLessThanOrEqual((1000 / 90) * 0.92 + 1e-9)
    expect(r.reasons.join(' ')).toMatch(/Grid reserve/)
    // flat monitor: smaller reserve (no per-eye factor)
    expect(recommendGraphics({ ...bench(7.2, 78.4, cur), vr: false }).reserveMs).toBeCloseTo(0.22 * 5, 3)
    // a preset that fits solo but not with the minimum grid is refused
    const tight = recommendGraphics(bench(9.0, 95, cur))
    expect(tight.reasons.join(' ')).toMatch(/can’t sustain the minimum grid|inside the budget/)
  })
  it('even the lightest preset can’t sustain the minimum grid → Low, said plainly', () => {
    const r = recommendGraphics(bench(11.5, 95, cur))
    expect(r.preset).toBe('low'); expect(r.sustainsMinGrid).toBe(false)
    expect(r.label).toMatch(/can’t sustain the minimum grid/)
    expect(r.reasons.join(' ')).toMatch(/Even the Low preset can’t keep the low-end minimum/)
  })
  it('never steps down from settings that already fit with the minimum grid: keeps them (only CAS goes off); Apply writes exactly rec.values', () => {
    const r = recommendGraphics(bench(8.2, 78, cur)) // measured p95 + reserve fits; Medium is heavier, Low is lighter than now
    expect(r.preset).toBeNull(); expect(r.label).toBe('Keep your current settings')
    expect(r.values).toEqual({ [CAS_KEY]: '0' }); expect(r.diff.map((d) => d.id)).toEqual([CAS_KEY])
    const up = recommendGraphics(bench(6, 80, cur))
    expect(up.preset).not.toBeNull(); expect(up.values).toEqual(presetValues(up.preset!, cur))
    // over budget even now → Low with its values
    const over = recommendGraphics(bench(14, 99, cur)); expect(over.preset).toBe('low'); expect(over.values[CAS_KEY]).toBe('0')
  })
  it('CPU-limited runs (low GPU load) scale less with graphics settings', () => {
    const gpuBound = recommendGraphics(bench(10.5, 98, cur))
    const cpuBound = recommendGraphics(bench(10.5, 50, cur))
    const rank = (x: string | null) => PRESETS.findIndex((p) => p.id === x)
    expect(rank(cpuBound.preset)).toBeLessThanOrEqual(rank(gpuBound.preset))
  })
  it('never guesses: no frame times or no refresh rate → no preset', () => {
    expect(recommendGraphics({ frames: null, gpu: null, budgetMs: 11.1, refreshHz: 90, current: cur }).preset).toBeNull()
    expect(recommendGraphics(bench(6, 60, cur, null)).preset).toBeNull()
  })
  it('CAS is always forced off, in every preset and in the diff', () => {
    for (const p of PRESETS) expect(presetValues(p.id, cur)[CAS_KEY]).toBe('0')
    const r = recommendGraphics(bench(6, 60, cur))
    expect(r.diff.find((d) => d.id === CAS_KEY)).toMatchObject({ from: '1', to: '0', file: 'csp' })
    expect(recommendGraphics({ frames: null, gpu: null, budgetMs: 11.1, refreshHz: 90, current: cur }).diff.map((d) => d.id)).toEqual([CAS_KEY])
  })
  it('leaves CSP-managed values (shadows −1, cubemap 0) alone and costs rise with quality', () => {
    const csp = { ...cur, 'VIDEO.SHADOW_MAP_SIZE': '-1', 'CUBEMAP.SIZE': '0' }
    const v = presetValues('ultra', csp)
    expect(v['VIDEO.SHADOW_MAP_SIZE']).toBe('-1'); expect(v['CUBEMAP.SIZE']).toBe('0')
    expect(diffGraphics(csp, v).some((d) => d.id === 'VIDEO.SHADOW_MAP_SIZE')).toBe(false)
    const c = PRESETS.map((p) => graphicsCost(presetValues(p.id, cur)))
    expect([...c].sort((a, b) => b - a)).toEqual(c)
  })
  it('setIniValue edits in place, keeps comments, adds missing keys/sections', () => {
    const t = setIniValue(CSP, 'ANTIALIASING', 'FFXCAS_PASS', '0')
    expect(t).toContain('FFXCAS_PASS=0 ; Use FidelityFX CAS by AMD for extra sharpness; 1 or 0')
    expect(t).toContain('MODE=FXAA3 ;; DISABLED')
    expect(setIniValue('[A]\nX=1\n\n[B]\nY=2\n', 'A', 'Z', '3')).toBe('[A]\nX=1\nZ=3\n\n[B]\nY=2\n')
    expect(setIniValue('[A]\nX=1', 'NEW', 'K', 'v')).toBe('[A]\nX=1\n\n[NEW]\nK=v\n')
  })
})

describe('apply / backup / revert (files)', () => {
  const setup = () => {
    const docs = mkdtempSync(join(tmpdir(), 'apex-acdocs-'))
    mkdirSync(join(docs, 'cfg', 'extension'), { recursive: true })
    writeFileSync(join(docs, 'cfg', 'video.ini'), VIDEO)
    writeFileSync(join(docs, 'cfg', 'extension', 'graphics_adjustments.ini'), CSP)
    return { docs, backups: join(docs, '..', `${docs.split(/[\\/]/).pop()}-bk`) }
  }
  it('backs up both files before writing; only listed keys change; CAS goes off', async () => {
    const { docs, backups } = setup()
    const vals = presetValues('high', await readGraphics(docs))
    const b = await applyGraphics(docs, backups, vals, 'High preset')
    expect(readFileSync(join(backups, b.id, 'video.ini'), 'utf8')).toBe(VIDEO)
    expect(readFileSync(join(backups, b.id, 'graphics_adjustments.ini'), 'utf8')).toBe(CSP)
    const now = await readGraphics(docs)
    expect(now).toMatchObject({ 'VIDEO.AASAMPLES': '4', 'ASSETTOCORSA.WORLD_DETAIL': '5', [CAS_KEY]: '0', 'CAMERA.MODE': 'OPENVR', 'VIDEO.WIDTH': '2560' })
    expect(readFileSync(join(docs, 'cfg', 'video.ini'), 'utf8')).toContain('HIDE_ARMS=1')
    expect(b.applied.find((x) => x.id === CAS_KEY)).toEqual({ id: CAS_KEY, from: '1', to: '0' })
    expect((await listGraphicsBackups(backups))[0].id).toBe(b.id)
  })
  it('revert puts the previous files back (CAS still kept off)', async () => {
    const { docs, backups } = setup()
    await applyGraphics(docs, backups, presetValues('ultra', await readGraphics(docs)), 'Ultra')
    await revertGraphics(docs, backups)
    expect(readFileSync(join(docs, 'cfg', 'video.ini'), 'utf8')).toBe(VIDEO)
    const csp = readFileSync(join(docs, 'cfg', 'extension', 'graphics_adjustments.ini'), 'utf8')
    expect(csp).toContain('FFXCAS_PASS=0'); expect(csp).toContain('FFXCAS_SHARPNESS=0.5')
    const list = await listGraphicsBackups(backups)
    expect((list[0] as { reverted?: string }).reverted).toBeTruthy()
  })
  it('a CSP file Apex had to create is moved aside on revert, not deleted; no video.ini → refuses', async () => {
    const docs = mkdtempSync(join(tmpdir(), 'apex-acdocs-'))
    mkdirSync(join(docs, 'cfg'), { recursive: true })
    writeFileSync(join(docs, 'cfg', 'video.ini'), VIDEO)
    const backups = join(docs, 'bk')
    const b = await applyGraphics(docs, backups, { 'VIDEO.AASAMPLES': '4' }, 'test')
    expect(b.files.find((f) => f.name === 'graphics_adjustments.ini')!.existed).toBe(false)
    expect(existsSync(join(docs, 'cfg', 'extension', 'graphics_adjustments.ini'))).toBe(false) // CAS default is off: nothing to create
    await revertGraphics(docs, backups)
    expect(readFileSync(join(docs, 'cfg', 'video.ini'), 'utf8')).toBe(VIDEO)
    const empty = mkdtempSync(join(tmpdir(), 'apex-acdocs-'))
    await expect(applyGraphics(empty, join(empty, 'bk'), {}, 'x')).rejects.toThrow(/video\.ini/)
    await expect(revertGraphics(empty, join(empty, 'bk'))).rejects.toThrow(/No graphics backup/)
  })
})
