// Shared set-up for scripts/tray-measure.mjs and scripts/screenshots-tray.mjs: BUILT app (npx electron-vite build), temp data dir,
// APEX_TRAY_HARNESS=1 (src/main/trayHarness.ts stands in for Content Manager / AC; FIXTURE only — no real AC ran).
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = join(dirname(fileURLToPath(import.meta.url)), '..')
export const raceOutFixture = () => JSON.parse(readFileSync(join(root, 'tests/fixtures/ac/race_out.race.FIXTURE.json'), 'utf8'))

export async function start({ settings = {}, keepDirs = null } = {}) {
  const dataDir = keepDirs?.dataDir ?? mkdtempSync(join(tmpdir(), 'apex-tray-'))
  const harnessDir = keepDirs?.harnessDir ?? join(dataDir, 'harness'); mkdirSync(harnessDir, { recursive: true })
  const acDir = join(dataDir, 'ac-content-FIXTURE')
  if (!keepDirs) cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
  const xdg = join(dataDir, 'xdg'); mkdirSync(xdg, { recursive: true })
  const day = 86400000
  if (!keepDirs) {
    writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro',
      wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
    writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', careerTutorial: 'skipped', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false }, ...settings }))
  }
  const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    env: { ...process.env, XDG_CONFIG_HOME: xdg, APEX_DATA_DIR: dataDir, APEX_TRAY_HARNESS: '1', APEX_TRAY_HARNESS_DIR: harnessDir, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
  return { app, dataDir, harnessDir }
}

export async function openPage(app) {
  const page = await app.firstWindow()
  page.on('pageerror', (e) => console.log('[pageerror]', e.message))
  await page.waitForSelector('.sidebar', { timeout: 60000 })
  await page.evaluate(() => { window.__apexMute = true })
  return page
}
export const nav = async (page, id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await page.waitForTimeout(1800) }

/** FIXTURE launch spec for the harness (shape of LaunchSpec; the harness never builds a race.ini). */
export const fixtureSpec = (kind, id, label) => ({ tag: { kind, id, label }, car: { model: 'abarth500', skin: 'red_white' }, track: { folder: 'magione', layout: '' } })

/** Electron's own per-process memory (KB) + Linux PSS (kB) summed over the whole process tree. */
export async function memory(app) {
  const m = await app.evaluate(async ({ app }) => {
    const procs = app.getAppMetrics().map((p) => ({ pid: p.pid, type: p.type, name: p.name ?? '', workingSetKB: p.memory.workingSetSize, privateKB: p.memory.privateBytes ?? 0, sharedKB: p.memory.sharedBytes ?? 0 }))
    const main = await process.getProcessMemoryInfo()
    return { procs, mainInfo: main, pid: process.pid }
  })
  const pss = (pid) => { try { const t = readFileSync(`/proc/${pid}/smaps_rollup`, 'utf8'); return Number(/Pss:\s+(\d+)/.exec(t)?.[1] ?? 0) } catch { return 0 } }
  for (const p of m.procs) p.pssKB = pss(p.pid)
  const sum = (k) => m.procs.reduce((n, p) => n + p[k], 0)
  const byType = {}
  for (const p of m.procs) { const t = (byType[p.type] ??= { count: 0, workingSetKB: 0, privateKB: 0, pssKB: 0 }); t.count++; t.workingSetKB += p.workingSetKB; t.privateKB += p.privateKB; t.pssKB += p.pssKB }
  return { processes: m.procs.length, totalWorkingSetKB: sum('workingSetKB'), totalPrivateKB: sum('privateKB'), totalPssKB: sum('pssKB'), mainProcess: { pid: m.pid, ...m.mainInfo }, byType, procs: m.procs }
}
export async function median(app, n = 5, gapMs = 1500) {
  const runs = []
  for (let i = 0; i < n; i++) { runs.push(await memory(app)); await new Promise((r) => setTimeout(r, gapMs)) }
  const pick = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[Math.floor(n / 2)]
  const mid = runs.slice().sort((a, b) => a.totalPssKB - b.totalPssKB)[Math.floor(n / 2)]
  return { samples: n, medianTotalWorkingSetKB: pick('totalWorkingSetKB'), medianTotalPrivateKB: pick('totalPrivateKB'), medianTotalPssKB: pick('totalPssKB'), minPssKB: runs.reduce((a, r) => Math.min(a, r.totalPssKB), Infinity), maxPssKB: runs.reduce((a, r) => Math.max(a, r.totalPssKB), 0), medianRun: mid, allPss: runs.map((r) => r.totalPssKB) }
}
export const windows = (app) => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed()).map((w) => ({ bounds: w.getBounds(), visible: w.isVisible(), focused: w.isFocused(), url: w.webContents.getURL().replace(/^.*\/out\//, 'out/'), title: w.getTitle() })))
export const waitWindows = async (app, n, ms = 30000) => { const t0 = Date.now(); for (;;) { const w = await windows(app); if (w.length === n) return w; if (Date.now() - t0 > ms) throw new Error(`expected ${n} windows, have ${w.length}`); await new Promise((r) => setTimeout(r, 200)) } }
export { readdirSync }
