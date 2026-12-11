// Save slots + sponsor try-out + benchmark screenshots (BUILT app, temp data dir, temp Documents).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-saves-tryout.mjs
// DATA: everything here is FIXTURE (incl. the grid recommendation, which is computed from the FIXTURE benchmark). The try-out laps, the benchmark readings and the AC cfg files (video.ini +
// CSP graphics_adjustments.ini in a temp Documents folder) are made up for the screenshot and labelled FIXTURE in
// the UI and in every file name. No AC ran; nothing was read from a real PC. Window 1280×720.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-saves-tryout'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shotsslots-'))
const acDir = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
// temp Documents (Electron reads XDG user dirs on Linux) with FIXTURE AC cfg files: VR mode, CAS switched ON to show it forced off
const xdg = join(dataDir, 'xdg'); const docs = join(dataDir, 'Documents'); mkdirSync(xdg, { recursive: true })
writeFileSync(join(xdg, 'user-dirs.dirs'), `XDG_DOCUMENTS_DIR="${docs}"\n`)
mkdirSync(join(docs, 'Assetto Corsa', 'cfg', 'extension'), { recursive: true })
writeFileSync(join(docs, 'Assetto Corsa', 'cfg', 'video.ini'), '; FIXTURE video.ini for screenshots\n[VIDEO]\nFULLSCREEN=0\nWIDTH=1920\nHEIGHT=1080\nREFRESH=90\nAASAMPLES=2\nANISOTROPIC=8\nSHADOW_MAP_SIZE=1024\nVSYNC=0\n\n[CAMERA]\nMODE=OPENVR\n\n[ASSETTOCORSA]\nHIDE_ARMS=0\nWORLD_DETAIL=3\n\n[CUBEMAP]\nSIZE=512\nFACES_PER_FRAME=1\nFARPLANE=300\n\n[MIRROR]\nSIZE=256\nHQ=0\n\n[EFFECTS]\nMOTION_BLUR=0\nSMOKE=1\n\n[POST_PROCESS]\nENABLED=1\nQUALITY=2\n')
writeFileSync(join(docs, 'Assetto Corsa', 'cfg', 'extension', 'graphics_adjustments.ini'), '; FIXTURE\n[BASIC]\nENABLED=1\n\n[ANTIALIASING]\nMODE=FXAA3\nFFXCAS_PASS=1\nFFXCAS_SHARPNESS=0.5\n')
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro',
  wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', careerTutorial: 'skipped', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false } }))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env: { ...process.env, XDG_CONFIG_HOME: xdg, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(w, h); b.show() }, [w, h]); await page.setViewportSize({ width: w, height: h }) }
await size(1280, 720)
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(3500)
const wait = (ms) => page.waitForTimeout(ms)
const docsSeen = await app.evaluate(({ app }) => app.getPath('documents')); console.log('documents =', docsSeen)
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(2200); await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 }) }
const shot = async (name) => { await page.mouse.move(5, 700); await wait(500); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1000) }
const clear = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
const ctab = async (t) => { await page.evaluate((t) => { window.__apexCareerTab(t); window.__apexCareer.setState({ unlockQueue: [], celebration: null }); document.querySelector('.page').scrollTop = 0 }, t); await wait(2200) }
const clickEl = (sel) => page.locator(sel).first().evaluate((el) => el.click())

await nav('career')
await shot('01-new-career-start-mentions-sponsor-try-out.png')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500); await clear(); await wait(600)
await shot('02-try-out-gate-garage-and-dealer-locked-FIXTURE-career.png')
// the engine refuses a garage purchase before the try-out (toast shows the lock message)
await page.evaluate(() => { const S = window.__apexCareer.getState(); S.act((st) => window.__apexCareerEngine.buyGarage(st, 'lockup')) }); await wait(900)
await shot('03-buying-a-garage-refused-until-try-out-FIXTURE-career.png')
// FIXTURE live attempt: 3 of 5 laps
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  const L = (n, t, v = true) => ({ n, time: t, valid: v, timing: 'official', sessionId: 'FIXTURE', car: E.TRYOUT.model, sim: 'ac', fixture: true })
  let st = E.startTryout(S.st, { id: 'tryout-FIXTURE', fixture: true })
  for (const l of [L(1, 96.412), L(2, 95.873), L(3, 97.205, false)]) st = E.addTryoutLap(st, l)
  window.__apexCareer.setState({ st, acLaunch: { tagId: 'tryout-FIXTURE', label: 'Sponsor try-out — Magione', method: 'cm', tryout: true, at: new Date().toISOString() } })
}); await wait(1500)
await shot('04-try-out-live-3-of-5-laps-FIXTURE.png')
// finish with FIXTURE laps 4-5 → results; FIXTURE benchmark (made-up numbers, labelled)
await page.evaluate(async () => {
  const E = window.__apexCareerEngine, C = window.__apexCareer
  const L = (n, t, v = true) => ({ n, time: t, valid: v, timing: 'official', sessionId: 'FIXTURE', car: E.TRYOUT.model, sim: 'ac', fixture: true })
  let st = C.getState().st
  for (const l of [L(4, 95.611), L(5, 95.744)]) st = E.addTryoutLap(st, l)
  const r = E.completeTryout(st, st.tryout.live.laps)
  const bench = { id: 'tryout-FIXTURE', at: new Date().toISOString(), durationSec: 540, fixture: true,
    frames: { source: 'PresentMon (acs.exe presents) — FIXTURE', count: 48600, avgFps: 89.9, low1Fps: 82.4, avgMs: 11.12, p95Ms: 7.2, p99Ms: 9.9, overBudgetPct: 0.4 },
    cpu: { avg: 31.5, max: 58, source: 'Windows counter (FIXTURE)' }, gpu: { avg: 78.4, max: 97, source: 'nvidia-smi (FIXTURE)' }, vramMB: { avg: 7300, max: 8120, source: 'nvidia-smi (FIXTURE)' },
    hardware: { cpu: 'FIXTURE CPU (8 cores)', cores: 8, gpu: 'FIXTURE GPU', gpuVramMB: 12288, ramGB: 32, resolution: '1920×1080', monitorHz: 144, vr: true, vrMode: 'OPENVR', headset: 'FIXTURE headset', vrHz: 90, sources: [] },
    refreshHz: 90, budgetMs: 11.11, current: {}, unavailable: [] }
  C.setState({ acLaunch: null, bench })
  await C.getState().save(r.state)
}); await wait(2500); await clear(); await ctab('tryout'); await wait(1500)
await shot('05-try-out-results-ai-level-and-sponsor-FIXTURE.png')
await scrollTo('[data-testid="tryout-results"] ol', 120); await shot('06-try-out-reasoning-and-sponsor-tiers-FIXTURE.png')
await scrollTo('[data-testid="bench-panel"]', 80); await wait(1500); await shot('07-benchmark-and-recommended-graphics-diff-CAS-off-FIXTURE.png')
await scrollTo('[data-testid="bench-recommendation"]', 80); await shot('08-recommended-preset-diff-vs-video-ini-FIXTURE.png')
await scrollTo('[data-testid="grid-recommendation"]', 80); await shot('08a-recommended-grid-teams-and-clubman-FIXTURE.png')
await clickEl('[data-testid="grid-accept"]'); await wait(1200); await clear(); await scrollTo('[data-testid="grid-recommendation"]', 80); await shot('08b-grid-accepted-stored-in-career-FIXTURE.png')
console.log('gridSize stored:', JSON.stringify(await page.evaluate(() => window.__apexCareer.getState().st.gridSize)))
// 1.5.0-demo: the grid size override lives in Settings → Career · Grid & benchmark (the try-out screen only accepts)
await nav('settings'); await scrollTo('[data-testid="settings-career-grid"]', 80)
await page.locator('[data-testid="settings-career-grid"] [data-testid="grid-teams"]').fill('8'); await page.locator('[data-testid="settings-career-grid"] [data-testid="grid-clubman"]').fill('14'); await wait(500); await shot('08c-grid-override-by-hand-in-settings-FIXTURE.png')
await clickEl('[data-testid="settings-career-grid"] [data-testid="grid-accept"]'); await wait(1000); await clear()
console.log('gridSize after override:', JSON.stringify(await page.evaluate(() => window.__apexCareer.getState().st.gridSize)))
await nav('career'); await ctab('tryout'); await wait(800)
await scrollTo('[data-testid="bench-recommendation"]', 80)
await clickEl('[data-testid="bench-apply"]'); await wait(2000); await scrollTo('[data-testid="bench-apply"]', 300); await shot('09-applied-with-backup-revert-available-FIXTURE.png')
console.log('video.ini after apply:\n' + readFileSync(join(docs, 'Assetto Corsa', 'cfg', 'video.ini'), 'utf8').slice(0, 400))
await clickEl('[data-testid="bench-revert"]'); await wait(1500); await shot('10-reverted-to-previous-cfg-CAS-kept-off-FIXTURE.png')
console.log('csp after revert:\n' + readFileSync(join(docs, 'Assetto Corsa', 'cfg', 'extension', 'graphics_adjustments.ini'), 'utf8'))
// FIXTURE money, garage + car (autosaves after the purchases)
await page.evaluate(() => { const E = window.__apexCareerEngine, S = window.__apexCareer.getState(); let st = E.tx(S.st, 30000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture'); st = E.buyGarage(st, 'lockup'); S.save(st) }); await wait(1200)
await page.evaluate(() => { const E = window.__apexCareerEngine, S = window.__apexCareer.getState(); S.save(E.buyCar(S.st, S.cars().find((c) => c.id === 'hh-giulietta'))) }); await wait(1500); await clear()
// saves: Save to slot 1 (renamed), Save As slot 3
await ctab('saves'); await wait(1500)
await page.evaluate(async () => { await window.__apexSlots.getState().save('slot-1'); await window.__apexSlots.getState().rename('slot-1', 'FIXTURE · Hot hatch career'); await window.__apexSlots.getState().save('slot-3'); await window.__apexSlots.getState().rename('slot-3', 'FIXTURE · Backup before season 1') }); await wait(1500); await clear()
await shot('11-save-slots-panel-five-slots-FIXTURE.png')
await page.evaluate(() => { const el = [...document.querySelectorAll('h3')].find((h) => h.textContent.includes('Autosaves')); const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - 90 }); await wait(800); await shot('12-autosaves-rotating-last-3-FIXTURE.png')
await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 }); await wait(600)
await clickEl('[data-testid="slot-delete-slot-3"]'); await wait(900); await shot('13-delete-save-danger-confirm-FIXTURE.png')
await clickEl('[data-testid="slot-delete-yes"]'); await wait(1500); await clear()
await page.evaluate(() => { const el = [...document.querySelectorAll('h3')].find((h) => h.textContent.includes('Recently deleted')); if (el) { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - 90 } }); await wait(800)
await shot('14-deleted-save-recoverable-restore-FIXTURE.png')
// entry screen (as on the next app start)
await page.evaluate(() => { window.__apexSlots.setState({ entered: false }); window.__apexSlots.getState().refresh() }); await nav('dashboard'); await nav('career'); await wait(1500)
await shot('15-career-entry-continue-load-new-FIXTURE.png')
await clickEl('[data-testid="entry-load"]'); await wait(1500); await shot('16-entry-load-a-save-FIXTURE.png')
await page.evaluate(() => window.__apexSlots.setState({ entered: true })); await wait(800)
// settings card
await nav('settings'); await scrollTo('[data-testid="settings-career-saves"]', 80); await shot('17-settings-career-general-and-saves.png')
await scrollTo('[data-testid="settings-career-grid"]', 80); await shot('17b-settings-career-grid-and-benchmark.png')
// reduced motion: results still render (static)
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true } }) })
await nav('career'); await ctab('tryout'); await shot('18-reduced-motion-try-out-results-FIXTURE.png')
await app.close()
