// v1.5.1 benchmark sampler (Windows) + AC graphics config apply/backup/revert.
// Sources, in order of trust:
//   frame times  PresentMon (Intel, open source; ETW present events for acs.exe) → CSV. In VR the app's
//                presents follow the compositor's pacing (SteamVR/OpenXR), so these are the frames AC hands
//                to the headset. Without PresentMon there are no frame times, and the UI says so.
//   CPU / GPU    Windows performance counters via typeperf: \Processor Information(_Total)\% Processor Utility,
//                \GPU Engine(*engtype_3D)\Utilization Percentage (summed), \GPU Adapter Memory(*)\Dedicated Usage.
//   NVIDIA       nvidia-smi (utilization.gpu, memory.used) when present: preferred for GPU load and VRAM.
//   hardware     CIM (Win32_Processor, Win32_VideoController, Win32_ComputerSystem) via PowerShell; AC's
//                cfg\video.ini (resolution, refresh, [CAMERA] MODE for VR); SteamVR's config\steamvr.vrsettings
//                (preferredRefreshRate) and logs\vrserver.txt (headset model).
import { execFile, spawn, type ChildProcess } from 'child_process'
import { existsSync, promises as fs } from 'fs'
import { join } from 'path'
import { CAS_KEY, GRAPHICS_KEYS, frameStats, isVrMode, parseNvidiaSmi, parsePresentMonCsv, parseTypeperfCsv, rangeOf, readGraphicsValues, setIniValue, type BenchHardware, type BenchResult, type BenchSample, type GraphicsValues } from '../shared/bench'
import { atomicWrite } from './careerSlots'

const run = (cmd: string, args: string[], timeout = 10000) => new Promise<{ ok: boolean; out: string }>((res) => execFile(cmd, args, { windowsHide: true, timeout, maxBuffer: 4 * 1024 * 1024 }, (e, out) => res({ ok: !e, out: String(out ?? '') })))
const win = () => process.platform === 'win32'

export const cfgPaths = (acDocs: string) => ({ video: join(acDocs, 'cfg', 'video.ini'), csp: join(acDocs, 'cfg', 'extension', 'graphics_adjustments.ini') })
async function readText(f: string) { try { return await fs.readFile(f, 'utf8') } catch { return null } }
export async function readGraphics(acDocs: string): Promise<GraphicsValues> {
  const p = cfgPaths(acDocs)
  return readGraphicsValues(await readText(p.video), await readText(p.csp))
}

export async function detectHardware(o: { acDocs: string; steamRoots: string[] }): Promise<BenchHardware> {
  const hw: BenchHardware = { cpu: null, cores: null, gpu: null, gpuVramMB: null, ramGB: null, resolution: null, monitorHz: null, vr: false, vrMode: null, headset: null, vrHz: null, sources: [] }
  if (win()) {
    const ps = "$c=Get-CimInstance Win32_Processor|Select-Object -First 1 Name,NumberOfCores;$g=Get-CimInstance Win32_VideoController|Select-Object Name,AdapterRAM,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate;$m=(Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory;@{cpu=$c;gpu=@($g);ram=$m}|ConvertTo-Json -Depth 4 -Compress"
    const r = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], 15000)
    try {
      const j = JSON.parse(r.out) as { cpu?: { Name?: string; NumberOfCores?: number }; gpu?: { Name?: string; AdapterRAM?: number; CurrentHorizontalResolution?: number; CurrentVerticalResolution?: number; CurrentRefreshRate?: number }[]; ram?: number }
      hw.cpu = j.cpu?.Name?.trim() ?? null; hw.cores = j.cpu?.NumberOfCores ?? null
      const g = (j.gpu ?? []).filter((x) => x?.Name).sort((a, b) => (b.CurrentHorizontalResolution ?? 0) - (a.CurrentHorizontalResolution ?? 0))[0]
      if (g) { hw.gpu = g.Name!.trim(); if (g.CurrentHorizontalResolution) hw.resolution = `${g.CurrentHorizontalResolution}×${g.CurrentVerticalResolution}`; hw.monitorHz = g.CurrentRefreshRate ?? null; if (g.AdapterRAM && g.AdapterRAM > 0) hw.gpuVramMB = Math.round(g.AdapterRAM / 1048576) }
      if (j.ram) hw.ramGB = Math.round(j.ram / 1073741824)
      hw.sources.push('CIM: Win32_Processor, Win32_VideoController, Win32_ComputerSystem')
    } catch { /* not readable */ }
    const smi = await run('nvidia-smi', ['--query-gpu=memory.total,name', '--format=csv,noheader,nounits'], 6000)
    if (smi.ok) { const c = smi.out.split(/\r?\n/)[0]?.split(','); if (c && Number(c[0]) > 0) { hw.gpuVramMB = Number(c[0]); hw.sources.push('nvidia-smi (VRAM total; Win32 AdapterRAM caps at 4 GB)') } }
  }
  const g = await readGraphics(o.acDocs)
  if (g['CAMERA.MODE']) { hw.vrMode = g['CAMERA.MODE']; hw.vr = isVrMode(g['CAMERA.MODE']); hw.sources.push('AC cfg\\video.ini [CAMERA] MODE') }
  if (!hw.resolution && g['VIDEO.WIDTH']) hw.resolution = `${g['VIDEO.WIDTH']}×${g['VIDEO.HEIGHT']}`
  if (!hw.monitorHz && Number(g['VIDEO.REFRESH']) > 0) hw.monitorHz = Number(g['VIDEO.REFRESH'])
  for (const root of o.steamRoots) {
    const vs = await readText(join(root, 'config', 'steamvr.vrsettings'))
    if (vs) {
      try { const j = JSON.parse(vs) as Record<string, Record<string, unknown>>; for (const sec of Object.values(j)) { const hz = Number((sec as Record<string, unknown>)?.preferredRefreshRate); if (hz > 0) { hw.vrHz = hz; hw.sources.push('SteamVR config\\steamvr.vrsettings preferredRefreshRate'); break } } } catch { /* ignore */ }
    }
    const log = await readText(join(root, 'logs', 'vrserver.txt'))
    if (log) { const all = [...log.matchAll(/(?:Prop_ModelNumber_String|ModelNumber|Model Number)\W+([A-Za-z0-9][^\r\n'"]{2,40})/g)]; const last = all[all.length - 1]; if (last) { hw.headset = last[1].trim(); hw.sources.push('SteamVR logs\\vrserver.txt (model number)') } }
    if (hw.vrHz || hw.headset) break
  }
  return hw
}

async function findPresentMon(configured?: string, dataDir?: string): Promise<string | null> {
  const cands = [configured, dataDir && join(dataDir, 'tools', 'PresentMon.exe'), 'C:\\Program Files\\Intel\\PresentMon\\PresentMonCli\\PresentMon.exe', 'C:\\Program Files\\Intel\\PresentMon\\PresentMon.exe'].filter(Boolean) as string[]
  for (const c of cands) if (existsSync(c)) return c
  if (win()) { const w = await run('where', ['PresentMon.exe'], 4000); const p = w.out.split(/\r?\n/)[0]?.trim(); if (w.ok && p && existsSync(p)) return p }
  return null
}

export interface BenchHandle { id: string; stop: (o: { refreshHz: number | null; hardware: BenchHardware; current: GraphicsValues }) => Promise<BenchResult> }
/** Start sampling. Nothing is invented: every source that can't start is listed in `unavailable`. */
export async function startBench(o: { id: string; dir: string; presentMonPath?: string; dataDir: string }): Promise<BenchHandle> {
  await fs.mkdir(o.dir, { recursive: true })
  const started = Date.now()
  const unavailable: string[] = []
  const kids: ChildProcess[] = []
  let pmFile: string | null = null, tpFile: string | null = null
  const smi: { gpuPct: number; vramMB: number }[] = []
  let smiTimer: NodeJS.Timeout | null = null
  if (!win()) unavailable.push('Frame times, CPU, GPU and VRAM: the benchmark reads Windows counters, and this isn’t Windows.')
  else {
    const pm = await findPresentMon(o.presentMonPath, o.dataDir)
    if (!pm) unavailable.push('Frame times / FPS: PresentMon not found (set its path in Settings → Benchmark).')
    else {
      const help = await run(pm, ['--help'], 5000)
      pmFile = join(o.dir, `presentmon-${o.id}.csv`)
      const v2 = /--process_name/.test(help.out)
      const args = v2 ? ['--process_name', 'acs.exe', '--output_file', pmFile, '--terminate_on_proc_exit', '--stop_existing_session', '--no_console_stats']
        : ['-process_name', 'acs.exe', '-output_file', pmFile, '-terminate_on_proc_exit', '-stop_existing_session', '-no_top']
      try { const k = spawn(pm, args, { windowsHide: true, stdio: 'ignore' }); k.on('error', () => {}); kids.push(k) } catch { unavailable.push('Frame times / FPS: PresentMon failed to start (it needs admin rights or the Performance Log Users group).'); pmFile = null }
    }
    tpFile = join(o.dir, `typeperf-${o.id}.csv`)
    try {
      const k = spawn('typeperf', ['\\Processor Information(_Total)\\% Processor Utility', '\\GPU Engine(*engtype_3D)\\Utilization Percentage', '\\GPU Adapter Memory(*)\\Dedicated Usage', '-si', '2', '-f', 'CSV', '-o', tpFile, '-y'], { windowsHide: true, stdio: 'ignore' })
      k.on('error', () => {}); kids.push(k)
    } catch { tpFile = null; unavailable.push('CPU / GPU counters: typeperf failed to start.') }
    const probe = await run('nvidia-smi', ['--query-gpu=utilization.gpu,memory.used,memory.total,name', '--format=csv,noheader,nounits'], 5000)
    if (probe.ok) smiTimer = setInterval(() => { run('nvidia-smi', ['--query-gpu=utilization.gpu,memory.used,memory.total,name', '--format=csv,noheader,nounits'], 4000).then((r) => { const x = parseNvidiaSmi(r.out)[0]; if (x) smi.push(x) }) }, 2000)
  }
  return {
    id: o.id,
    stop: async ({ refreshHz, hardware, current }) => {
      if (smiTimer) clearInterval(smiTimer)
      for (const k of kids) { try { k.kill() } catch { /* gone */ } }
      await new Promise((r) => setTimeout(r, 800))
      const budgetMs = refreshHz ? 1000 / refreshHz : null
      const ms = pmFile ? parsePresentMonCsv((await readText(pmFile)) ?? '') : []
      const frames = frameStats(ms, budgetMs, 'PresentMon (acs.exe presents)')
      if (pmFile && !frames) unavailable.push('Frame times / FPS: PresentMon ran but recorded too few acs.exe frames (needs admin rights or Performance Log Users).')
      const tp: BenchSample[] = tpFile ? parseTypeperfCsv((await readText(tpFile)) ?? '') : []
      const cpu = rangeOf(tp.map((s) => s.cpuPct), 'Windows counter \\Processor Information(_Total)\\% Processor Utility')
      const gpu = smi.length ? rangeOf(smi.map((s) => s.gpuPct), 'nvidia-smi utilization.gpu') : rangeOf(tp.map((s) => s.gpuPct), 'Windows counter \\GPU Engine(*engtype_3D)\\Utilization Percentage')
      const vramMB = smi.length ? rangeOf(smi.map((s) => s.vramMB), 'nvidia-smi memory.used') : rangeOf(tp.map((s) => s.vramMB), 'Windows counter \\GPU Adapter Memory(*)\\Dedicated Usage')
      if (win() && !cpu) unavailable.push('CPU load: no readings from typeperf.')
      if (win() && !gpu) unavailable.push('GPU load: no readings (no nvidia-smi and no GPU Engine counters).')
      if (win() && !vramMB) unavailable.push('VRAM: no readings.')
      if (!refreshHz) unavailable.push('Refresh rate: not found in SteamVR or video.ini, so there is no frame-time budget (set it in Settings → Benchmark).')
      return { id: o.id, at: new Date().toISOString(), durationSec: Math.round((Date.now() - started) / 1000), frames, cpu, gpu, vramMB, hardware, refreshHz, budgetMs, current, unavailable: [...new Set(unavailable)] }
    }
  }
}

// ───────────────────────────── apply / backup / revert

export interface GraphicsBackup { id: string; at: string; files: { name: 'video.ini' | 'graphics_adjustments.ini'; existed: boolean }[]; applied: { id: string; from: string | null; to: string }[]; label: string }
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-')

/** Back up video.ini and CSP graphics_adjustments.ini, then write the changes (CAS always forced off). Atomic writes. */
export async function applyGraphics(acDocs: string, backupRoot: string, values: GraphicsValues, label: string): Promise<GraphicsBackup> {
  const p = cfgPaths(acDocs)
  if (!existsSync(p.video)) throw new Error(`AC's video.ini wasn't found at ${p.video}. Start AC once (or open Content Manager → Settings → AC → Video) and try again.`)
  const current = await readGraphics(acDocs)
  const id = stamp()
  const dir = join(backupRoot, id)
  await fs.mkdir(dir, { recursive: true })
  const files: GraphicsBackup['files'] = []
  for (const [name, f] of [['video.ini', p.video], ['graphics_adjustments.ini', p.csp]] as const) {
    const existed = existsSync(f)
    if (existed) await fs.copyFile(f, join(dir, name))
    files.push({ name, existed })
  }
  const want: GraphicsValues = { ...values, [CAS_KEY]: '0' }
  let video = (await readText(p.video)) ?? ''
  let csp = await readText(p.csp)
  const applied: GraphicsBackup['applied'] = []
  for (const k of GRAPHICS_KEYS) {
    const v = want[k.id]
    if (v === undefined) continue
    if (k.file === 'video') { if (current[k.id] !== v) { video = setIniValue(video, k.section, k.key, v); applied.push({ id: k.id, from: current[k.id] ?? null, to: v }) } }
    else if (csp !== null || v !== '0') { if (current[k.id] !== v) { csp = setIniValue(csp ?? '', k.section, k.key, v); applied.push({ id: k.id, from: current[k.id] ?? null, to: v }) } }
  }
  const b: GraphicsBackup = { id, at: new Date().toISOString(), files, applied, label }
  await atomicWrite(join(dir, 'manifest.json'), JSON.stringify(b, null, 2))
  await atomicWrite(p.video, video)
  if (csp !== null) { await fs.mkdir(join(acDocs, 'cfg', 'extension'), { recursive: true }); await atomicWrite(p.csp, csp) }
  return b
}

export async function listGraphicsBackups(backupRoot: string): Promise<GraphicsBackup[]> {
  const out: GraphicsBackup[] = []
  for (const d of (await fs.readdir(backupRoot).catch(() => [] as string[])).sort().reverse()) {
    const m = await readText(join(backupRoot, d, 'manifest.json'))
    if (m) try { out.push(JSON.parse(m) as GraphicsBackup) } catch { /* skip */ }
  }
  return out
}

/** Put back the files from a backup (latest by default). A file that didn't exist before is moved into the backup folder, not deleted. */
export async function revertGraphics(acDocs: string, backupRoot: string, id?: string): Promise<GraphicsBackup> {
  const list = await listGraphicsBackups(backupRoot)
  const b = id ? list.find((x) => x.id === id) : list.find((x) => !(x as GraphicsBackup & { reverted?: string }).reverted)
  if (!b) throw new Error('No graphics backup to revert to.')
  const p = cfgPaths(acDocs)
  const dir = join(backupRoot, b.id)
  for (const f of b.files) {
    const target = f.name === 'video.ini' ? p.video : p.csp
    if (f.existed) await atomicWrite(target, (await readText(join(dir, f.name))) ?? '')
    else if (existsSync(target)) await fs.rename(target, join(dir, `${f.name}.created-by-apex`))
  }
  // Liam's rule: CAS stays off even after a revert
  const csp = await readText(p.csp)
  if (csp && readGraphicsValues(null, csp)[CAS_KEY] === '1') await atomicWrite(p.csp, setIniValue(csp, 'ANTIALIASING', 'FFXCAS_PASS', '0'))
  await atomicWrite(join(dir, 'manifest.json'), JSON.stringify({ ...b, reverted: new Date().toISOString() }, null, 2))
  return b
}
