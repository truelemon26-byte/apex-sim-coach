// v1.5.1 system benchmark during the sponsor try-out, and the AC graphics recommendation built from it.
// Every number shown comes from a real reading (PresentMon frame times, Windows performance counters,
// nvidia-smi, WMI/CIM hardware, AC/SteamVR config files). A metric that can't be read stays null and is
// listed in `unavailable` so the UI says so. The preset cost model is an Apex estimate and is labelled so.
import { parseIni } from '../career/acLaunch'
import { MIN_GRID_AI, MIN_GRID_TEXT, minGridReserveMs } from '../career/gridSize'

export interface BenchHardware {
  cpu: string | null; cores: number | null; gpu: string | null; gpuVramMB: number | null; ramGB: number | null
  resolution: string | null; monitorHz: number | null
  vr: boolean; vrMode: string | null; headset: string | null; vrHz: number | null
  sources: string[]
}
export interface BenchSample { t: number; cpuPct?: number; gpuPct?: number; vramMB?: number }
export interface FrameStats { source: string; count: number; avgFps: number; low1Fps: number; avgMs: number; p95Ms: number; p99Ms: number; overBudgetPct: number | null }
export interface Range { avg: number; max: number; source: string }
export interface BenchResult {
  id: string
  at: string
  durationSec: number
  frames: FrameStats | null
  cpu: Range | null
  gpu: Range | null
  vramMB: Range | null
  hardware: BenchHardware
  refreshHz: number | null
  budgetMs: number | null
  /** AC cfg values when the benchmark ran (video.ini + CSP graphics_adjustments.ini) */
  current: GraphicsValues
  unavailable: string[]
  fixture?: boolean
}

// ───────────────────────────── parsers (real tool output)

const median = (xs: number[]) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : NaN }
const pct = (xs: number[], p: number) => { const a = [...xs].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.max(0, Math.ceil((p / 100) * a.length) - 1))] : NaN }
function csvRow(line: string): string[] {
  const out: string[] = []; let cur = ''; let q = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c }
    else if (c === '"') q = true
    else if (c === ',') { out.push(cur); cur = '' }
    else cur += c
  }
  out.push(cur)
  return out.map((s) => s.trim())
}

/** PresentMon CSV (v1 `MsBetweenPresents`, v2 `FrameTime` / `MsBetweenDisplayChange`) → frame times (ms) for one process. */
export function parsePresentMonCsv(text: string, processName = 'acs.exe'): number[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return []
  const head = csvRow(lines[0]).map((h) => h.toLowerCase())
  const iProc = head.indexOf('application') >= 0 ? head.indexOf('application') : head.indexOf('processname')
  const iMs = ['msbetweenpresents', 'frametime', 'msbetweenappstart'].map((k) => head.indexOf(k)).find((i) => i >= 0) ?? -1
  if (iMs < 0) return []
  const out: number[] = []
  for (const l of lines.slice(1)) {
    const c = csvRow(l)
    if (iProc >= 0 && c[iProc] && c[iProc].toLowerCase() !== processName.toLowerCase()) continue
    const v = Number(c[iMs])
    if (Number.isFinite(v) && v > 0 && v < 1000) out.push(v)
  }
  return out
}

/** typeperf -f CSV output with CPU, GPU engine (3D) and GPU adapter dedicated memory counters. */
export function parseTypeperfCsv(text: string): BenchSample[] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim())
  if (lines.length < 2) return []
  const head = csvRow(lines[0])
  const cpuCols = head.map((h, i) => (/\\processor( information)?\(_total\)\\% processor (utility|time)/i.test(h) ? i : -1)).filter((i) => i >= 0)
  const gpuCols = head.map((h, i) => (/\\gpu engine\(.*engtype_3d\)\\utilization percentage/i.test(h) ? i : -1)).filter((i) => i >= 0)
  const memCols = head.map((h, i) => (/\\gpu adapter memory\(.*\)\\dedicated usage/i.test(h) ? i : -1)).filter((i) => i >= 0)
  const out: BenchSample[] = []
  lines.slice(1).forEach((l, n) => {
    const c = csvRow(l)
    const num = (i: number) => { const v = Number(c[i]); return Number.isFinite(v) ? v : NaN }
    const s: BenchSample = { t: n }
    const cpu = cpuCols.map(num).filter(Number.isFinite)
    if (cpu.length) s.cpuPct = Math.min(100, cpu[0])
    const gpu = gpuCols.map(num).filter(Number.isFinite)
    if (gpu.length) s.gpuPct = Math.min(100, gpu.reduce((a, b) => a + b, 0))
    const mem = memCols.map(num).filter(Number.isFinite)
    if (mem.length) s.vramMB = mem.reduce((a, b) => a + b, 0) / (1024 * 1024)
    if (s.cpuPct !== undefined || s.gpuPct !== undefined || s.vramMB !== undefined) out.push(s)
  })
  return out
}

/** `nvidia-smi --query-gpu=utilization.gpu,memory.used,memory.total,name --format=csv,noheader,nounits` lines. */
export function parseNvidiaSmi(text: string): { gpuPct: number; vramMB: number; totalMB: number; name: string }[] {
  return text.split(/\r?\n/).map((l) => csvRow(l)).filter((c) => c.length >= 3 && Number.isFinite(Number(c[0])))
    .map((c) => ({ gpuPct: Number(c[0]), vramMB: Number(c[1]), totalMB: Number(c[2]), name: c[3] ?? '' }))
}

export function frameStats(ms: number[], budgetMs: number | null, source: string): FrameStats | null {
  if (ms.length < 30) return null
  const avgMs = ms.reduce((a, b) => a + b, 0) / ms.length
  const p99 = pct(ms, 99)
  const slowest = [...ms].sort((a, b) => b - a).slice(0, Math.max(1, Math.floor(ms.length / 100)))
  const low1 = 1000 / (slowest.reduce((a, b) => a + b, 0) / slowest.length)
  return { source, count: ms.length, avgFps: +(1000 / avgMs).toFixed(1), low1Fps: +low1.toFixed(1), avgMs: +avgMs.toFixed(2), p95Ms: +pct(ms, 95).toFixed(2), p99Ms: +p99.toFixed(2), overBudgetPct: budgetMs ? +((ms.filter((x) => x > budgetMs * 1.02).length / ms.length) * 100).toFixed(1) : null }
}
export function rangeOf(xs: (number | undefined)[], source: string): Range | null {
  const v = xs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x))
  return v.length ? { avg: +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1), max: +Math.max(...v).toFixed(1), source } : null
}
export { median }

// ───────────────────────────── AC graphics settings

/** `section.KEY` → value, from Documents\Assetto Corsa\cfg\video.ini and cfg\extension\graphics_adjustments.ini (prefixed `csp:`). */
export type GraphicsValues = Record<string, string>
export const CAS_KEY = 'csp:ANTIALIASING.FFXCAS_PASS'
export interface GraphicsKeyDef { id: string; label: string; file: 'video' | 'csp'; section: string; key: string; costs?: Record<string, number> }
export const GRAPHICS_KEYS: GraphicsKeyDef[] = [
  { id: 'VIDEO.AASAMPLES', label: 'Anti-aliasing (MSAA)', file: 'video', section: 'VIDEO', key: 'AASAMPLES', costs: { 1: 1, 2: 1.08, 4: 1.18, 8: 1.35 } },
  { id: 'VIDEO.ANISOTROPIC', label: 'Anisotropic filtering', file: 'video', section: 'VIDEO', key: 'ANISOTROPIC', costs: { 0: 1, 2: 1, 4: 1, 8: 1.005, 16: 1.01 } },
  { id: 'VIDEO.SHADOW_MAP_SIZE', label: 'Shadow resolution', file: 'video', section: 'VIDEO', key: 'SHADOW_MAP_SIZE', costs: { 512: 0.97, 1024: 1, 2048: 1.05, 4096: 1.13 } },
  { id: 'ASSETTOCORSA.WORLD_DETAIL', label: 'World detail', file: 'video', section: 'ASSETTOCORSA', key: 'WORLD_DETAIL', costs: { 0: 0.94, 1: 0.96, 2: 0.98, 3: 1, 4: 1.02, 5: 1.04 } },
  { id: 'CUBEMAP.SIZE', label: 'Reflections resolution', file: 'video', section: 'CUBEMAP', key: 'SIZE', costs: { 256: 0.98, 512: 1, 1024: 1.04, 2048: 1.1 } },
  { id: 'CUBEMAP.FACES_PER_FRAME', label: 'Reflections faces per frame', file: 'video', section: 'CUBEMAP', key: 'FACES_PER_FRAME', costs: { 1: 1, 2: 1.04, 3: 1.08, 4: 1.12, 6: 1.2 } },
  { id: 'CUBEMAP.FARPLANE', label: 'Reflections distance', file: 'video', section: 'CUBEMAP', key: 'FARPLANE', costs: { 100: 0.99, 300: 1, 600: 1.02, 1000: 1.03 } },
  { id: 'MIRROR.SIZE', label: 'Mirror resolution', file: 'video', section: 'MIRROR', key: 'SIZE', costs: { 256: 1, 512: 1.02, 1024: 1.05 } },
  { id: 'MIRROR.HQ', label: 'High-quality mirrors', file: 'video', section: 'MIRROR', key: 'HQ', costs: { 0: 1, 1: 1.04 } },
  { id: 'EFFECTS.SMOKE', label: 'Smoke generation', file: 'video', section: 'EFFECTS', key: 'SMOKE', costs: { 0: 1, 1: 1.01, 2: 1.02, 3: 1.03, 4: 1.04 } },
  { id: 'EFFECTS.MOTION_BLUR', label: 'Motion blur', file: 'video', section: 'EFFECTS', key: 'MOTION_BLUR', costs: { 0: 1 } },
  { id: 'POST_PROCESS.ENABLED', label: 'Post-processing', file: 'video', section: 'POST_PROCESS', key: 'ENABLED', costs: { 0: 1, 1: 1.05 } },
  { id: 'POST_PROCESS.QUALITY', label: 'Post-processing quality', file: 'video', section: 'POST_PROCESS', key: 'QUALITY', costs: { 0: 1, 1: 1.01, 2: 1.02, 3: 1.03, 4: 1.04, 5: 1.05 } },
  { id: CAS_KEY, label: 'CSP AMD CAS sharpening (always off)', file: 'csp', section: 'ANTIALIASING', key: 'FFXCAS_PASS', costs: { 0: 1, 1: 1.01 } }
]
export type PresetId = 'ultra' | 'high' | 'medium' | 'low'
export const PRESETS: { id: PresetId; label: string; values: Record<string, string> }[] = [
  { id: 'ultra', label: 'Ultra', values: { 'VIDEO.AASAMPLES': '8', 'VIDEO.ANISOTROPIC': '16', 'VIDEO.SHADOW_MAP_SIZE': '4096', 'ASSETTOCORSA.WORLD_DETAIL': '5', 'CUBEMAP.SIZE': '2048', 'CUBEMAP.FACES_PER_FRAME': '6', 'CUBEMAP.FARPLANE': '1000', 'MIRROR.SIZE': '1024', 'MIRROR.HQ': '1', 'EFFECTS.SMOKE': '4', 'EFFECTS.MOTION_BLUR': '0', 'POST_PROCESS.ENABLED': '1', 'POST_PROCESS.QUALITY': '5', [CAS_KEY]: '0' } },
  { id: 'high', label: 'High', values: { 'VIDEO.AASAMPLES': '4', 'VIDEO.ANISOTROPIC': '16', 'VIDEO.SHADOW_MAP_SIZE': '2048', 'ASSETTOCORSA.WORLD_DETAIL': '5', 'CUBEMAP.SIZE': '1024', 'CUBEMAP.FACES_PER_FRAME': '3', 'CUBEMAP.FARPLANE': '600', 'MIRROR.SIZE': '512', 'MIRROR.HQ': '1', 'EFFECTS.SMOKE': '3', 'EFFECTS.MOTION_BLUR': '0', 'POST_PROCESS.ENABLED': '1', 'POST_PROCESS.QUALITY': '4', [CAS_KEY]: '0' } },
  { id: 'medium', label: 'Medium', values: { 'VIDEO.AASAMPLES': '4', 'VIDEO.ANISOTROPIC': '16', 'VIDEO.SHADOW_MAP_SIZE': '2048', 'ASSETTOCORSA.WORLD_DETAIL': '4', 'CUBEMAP.SIZE': '512', 'CUBEMAP.FACES_PER_FRAME': '2', 'CUBEMAP.FARPLANE': '300', 'MIRROR.SIZE': '512', 'MIRROR.HQ': '0', 'EFFECTS.SMOKE': '2', 'EFFECTS.MOTION_BLUR': '0', 'POST_PROCESS.ENABLED': '1', 'POST_PROCESS.QUALITY': '2', [CAS_KEY]: '0' } },
  { id: 'low', label: 'Low', values: { 'VIDEO.AASAMPLES': '2', 'VIDEO.ANISOTROPIC': '8', 'VIDEO.SHADOW_MAP_SIZE': '1024', 'ASSETTOCORSA.WORLD_DETAIL': '3', 'CUBEMAP.SIZE': '256', 'CUBEMAP.FACES_PER_FRAME': '1', 'CUBEMAP.FARPLANE': '100', 'MIRROR.SIZE': '256', 'MIRROR.HQ': '0', 'EFFECTS.SMOKE': '1', 'EFFECTS.MOTION_BLUR': '0', 'POST_PROCESS.ENABLED': '0', 'POST_PROCESS.QUALITY': '0', [CAS_KEY]: '0' } }
]
/** CSP writes these sentinels (shadows/reflections handled by CSP): Apex leaves such keys alone. */
const CSP_MANAGED = (id: string, v: string | undefined) => (id === 'VIDEO.SHADOW_MAP_SIZE' && Number(v) < 0) || (id === 'CUBEMAP.SIZE' && v === '0')

/** Graphics values from the cfg files' text. */
export function readGraphicsValues(videoIni: string | null, cspIni: string | null): GraphicsValues {
  const out: GraphicsValues = {}
  const v = videoIni ? parseIni(videoIni) : {}
  const c = cspIni ? parseIni(cspIni) : {}
  for (const k of GRAPHICS_KEYS) { const val = (k.file === 'video' ? v : c)[k.section]?.[k.key]; if (val !== undefined && val !== '') out[k.id] = val.split(';')[0].trim() }
  for (const [sec, key] of [['VIDEO', 'WIDTH'], ['VIDEO', 'HEIGHT'], ['VIDEO', 'REFRESH'], ['CAMERA', 'MODE'], ['VIDEO', 'FULLSCREEN'], ['VIDEO', 'VSYNC']]) { const val = v[sec]?.[key]; if (val !== undefined) out[`${sec}.${key}`] = val.trim() }
  return out
}
export const isVrMode = (mode: string | undefined | null) => !!mode && /openvr|oculus|openxr|vr/i.test(mode)

/** Relative GPU frame cost of a set of values (Apex estimate, 1 = baseline). Unknown values count as 1. */
export function graphicsCost(values: GraphicsValues): number {
  let c = 1
  for (const k of GRAPHICS_KEYS) {
    const v = values[k.id]
    if (v === undefined || CSP_MANAGED(k.id, v) || !k.costs) continue
    const f = k.costs[v] ?? nearest(k.costs, Number(v))
    c *= f
  }
  return c
}
function nearest(costs: Record<string, number>, v: number) {
  if (!Number.isFinite(v)) return 1
  const ks = Object.keys(costs).map(Number).sort((a, b) => Math.abs(a - v) - Math.abs(b - v))
  return ks.length ? costs[String(ks[0])] : 1
}

export interface DiffRow { id: string; label: string; file: 'video' | 'csp'; section: string; key: string; from: string | null; to: string }
/** Preset values over the current ones; CSP-managed keys stay as they are; CAS is always forced off. */
export function presetValues(preset: PresetId, current: GraphicsValues): GraphicsValues {
  const p = PRESETS.find((x) => x.id === preset)!
  const out: GraphicsValues = {}
  for (const [id, v] of Object.entries(p.values)) out[id] = CSP_MANAGED(id, current[id]) ? current[id] : v
  out[CAS_KEY] = '0'
  return out
}
export function diffGraphics(current: GraphicsValues, next: GraphicsValues): DiffRow[] {
  return GRAPHICS_KEYS.filter((k) => next[k.id] !== undefined && (current[k.id] ?? null) !== next[k.id] && !(k.id === CAS_KEY && current[k.id] === undefined && next[k.id] === '0'))
    .map((k) => ({ id: k.id, label: k.label, file: k.file, section: k.section, key: k.key, from: current[k.id] ?? null, to: next[k.id] }))
}

export interface Recommendation { preset: PresetId | null; label: string; predictedMs: number | null; budgetMs: number | null; diff: DiffRow[]; reasons: string[]; casOff: boolean; /** exactly what Apply writes (CAS always 0) */ values: GraphicsValues; /** ms held back for the low-end minimum grid (5 AI) */ reserveMs: number | null; /** false when even the lightest option can’t sustain the minimum grid */ sustainsMinGrid: boolean }
/** Headroom kept under the refresh budget (reprojection / ASW kicks in at the budget). */
export const BUDGET_HEADROOM = 0.92

/**
 * The highest preset whose predicted 95th-percentile frame time stays inside the budget.
 * Prediction: measured p95 × (GPU share × preset cost ÷ current cost + CPU share), GPU share = measured
 * average GPU load (1 when unknown). No frame times → no recommendation (nothing is guessed).
 */
export function recommendGraphics(b: Pick<BenchResult, 'frames' | 'gpu' | 'budgetMs' | 'current' | 'refreshHz'> & { vr?: boolean }): Recommendation {
  const reasons: string[] = []
  const casOff = b.current[CAS_KEY] !== '1'
  if (!b.frames) return { reserveMs: null, sustainsMinGrid: false, preset: null, label: 'No recommendation', predictedMs: null, budgetMs: b.budgetMs, diff: casForced(b.current), values: casFix(b.current), casOff, reasons: ['Frame times couldn’t be read during the try-out, so there is no recommendation: Apex won’t guess. Install PresentMon (Settings → Benchmark) and re-run the benchmark.'] }
  if (!b.budgetMs) return { reserveMs: null, sustainsMinGrid: false, preset: null, label: 'No recommendation', predictedMs: null, budgetMs: null, diff: casForced(b.current), values: casFix(b.current), casOff, reasons: ['The refresh rate isn’t known (headset or monitor), so there is no frame-time budget. Set it in Settings → Benchmark and re-run.'] }
  const share = b.gpu ? Math.max(0.3, Math.min(1, b.gpu.avg / 100)) : 1
  if (!b.gpu) reasons.push('GPU load wasn’t readable, so the estimate assumes the frame time is all GPU (cautious).')
  const curCost = graphicsCost(b.current)
  const target = b.budgetMs * BUDGET_HEADROOM
  // v1.5.1: hold back the estimated cost of the low-end minimum grid (5 AI cars; stricter team minimum of 6 cars)
  const vr = b.vr ?? isVrMode(b.current['CAMERA.MODE'])
  const reserve = minGridReserveMs(vr, b.gpu?.avg)
  const limit = target - reserve
  const sustains = (ms: number) => ms <= limit + 1e-9
  reasons.push(`Grid reserve: ${reserve.toFixed(2)} ms for ${MIN_GRID_AI} AI cars (${MIN_GRID_TEXT}); a preset must fit ${(limit).toFixed(2)} ms solo. Per-car cost is an Apex estimate (the try-out runs solo).`)
  reasons.push(`Budget: ${b.budgetMs.toFixed(2)} ms per frame (${b.refreshHz} Hz); Apex aims for ${target.toFixed(2)} ms (${Math.round(BUDGET_HEADROOM * 100)}%) at the 95th percentile.`)
  reasons.push(`Measured: p95 ${b.frames.p95Ms.toFixed(2)} ms, average ${b.frames.avgFps} fps (${b.frames.source}); GPU share ${Math.round(share * 100)}%.`)
  for (const p of PRESETS) {
    const vals = presetValues(p.id, b.current)
    const cost = graphicsCost({ ...b.current, ...vals })
    const predicted = b.frames.p95Ms * (share * (cost / curCost) + (1 - share))
    // never step DOWN from what already fits: if this preset is lighter than the current settings and the
    // current settings are inside the budget, keep them (only CAS gets switched off)
    if (cost < curCost - 1e-9 && sustains(b.frames.p95Ms)) {
      reasons.push(`${p.label} would be lighter than what you run now, and your current settings already fit with the minimum grid (p95 ${b.frames.p95Ms.toFixed(2)} ms + ${reserve.toFixed(2)} ms ≤ ${target.toFixed(2)} ms), so Apex keeps them.`)
      return { reserveMs: reserve, sustainsMinGrid: true, preset: null, label: 'Keep your current settings', predictedMs: +b.frames.p95Ms.toFixed(2), budgetMs: b.budgetMs, diff: casForced(b.current), values: casFix(b.current), casOff, reasons }
    }
    const gridMs = predicted + reserve
    if (sustains(predicted)) {
      reasons.push(`${p.label}: predicted p95 ${predicted.toFixed(2)} ms + ${reserve.toFixed(2)} ms for the minimum grid = ${gridMs.toFixed(2)} ms — inside the budget. Preset costs are an Apex estimate; re-run the benchmark after applying to confirm.`)
      return { reserveMs: reserve, sustainsMinGrid: true, preset: p.id, label: p.label, predictedMs: +predicted.toFixed(2), budgetMs: b.budgetMs, diff: diffGraphics(b.current, vals), values: vals, casOff, reasons }
    }
    reasons.push(predicted <= target ? `${p.label}: predicted p95 ${predicted.toFixed(2)} ms is inside the budget solo, but ${gridMs.toFixed(2)} ms with the minimum grid — it can’t sustain the minimum grid.` : `${p.label}: predicted p95 ${predicted.toFixed(2)} ms — over the budget.`)
  }
  const low = presetValues('low', b.current)
  const lowPredicted = b.frames.p95Ms * (share * (graphicsCost({ ...b.current, ...low }) / curCost) + (1 - share))
  if (share < 0.75) reasons.push('GPU load stayed under 75%: the frame time looks CPU-limited, so lower graphics presets help little. Fewer AI cars or lower mirror/reflection updates help more.')
  reasons.push(`Even the Low preset can’t keep the ${MIN_GRID_TEXT} inside the budget (predicted p95 ${lowPredicted.toFixed(2)} ms + ${reserve.toFixed(2)} ms for ${MIN_GRID_AI} AI cars > ${target.toFixed(2)} ms). Apex recommends the lightest preset, Low, but a full minimum grid may cause reprojection; lower the headset/monitor refresh rate or reduce CSP effects if it stutters.`)
  return { reserveMs: reserve, sustainsMinGrid: false, preset: 'low', label: 'Low (can’t sustain the minimum grid)', predictedMs: +lowPredicted.toFixed(2), budgetMs: b.budgetMs, diff: diffGraphics(b.current, low), values: low, casOff, reasons }
}
function casFix(cur: GraphicsValues): GraphicsValues { return cur[CAS_KEY] === '1' ? { [CAS_KEY]: '0' } : {} }
function casForced(cur: GraphicsValues): DiffRow[] { return cur[CAS_KEY] === '1' ? diffGraphics(cur, { [CAS_KEY]: '0' }) : [] }

/** Set `key=value` inside `[section]` of ini text, keeping comments and order; adds the section/key when missing. */
export function setIniValue(text: string, section: string, key: string, value: string): string {
  const nl = text.includes('\r\n') ? '\r\n' : '\n'
  const lines = text.length ? text.split(/\r?\n/) : []
  let inSec = false, secEnd = -1, found = false
  for (let i = 0; i < lines.length; i++) {
    const m = /^\s*\[([^\]]+)\]/.exec(lines[i])
    if (m) { if (inSec) { secEnd = i; break } inSec = m[1].trim().toUpperCase() === section.toUpperCase(); continue }
    if (inSec) {
      const km = /^(\s*)([^=;\s]+)(\s*=\s*)([^;]*?)(\s*;.*)?$/.exec(lines[i])
      if (km && km[2].toUpperCase() === key.toUpperCase()) { lines[i] = `${km[1]}${km[2]}${km[3]}${value}${km[5] ?? ''}`; found = true; break }
    }
  }
  if (found) return lines.join(nl)
  if (inSec) {
    let at = secEnd >= 0 ? secEnd : lines.length
    while (at > 0 && lines[at - 1].trim() === '') at--
    lines.splice(at, 0, `${key}=${value}`)
    return lines.join(nl)
  }
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop()
  if (lines.length) lines.push('')
  lines.push(`[${section}]`, `${key}=${value}`, '')
  return lines.join(nl)
}
