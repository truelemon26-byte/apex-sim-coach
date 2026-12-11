// Fair grids (v1.5.2) screenshots: BUILT app, temp data dir.
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-fair-grids.mjs
// DATA: the CAR figures are REAL: scripts/fixtures/fair-cars-entries.json is what the app's own scanner read from Liam's
// installed Assetto Corsa cars (read-only extract of ui_car.json + unpacked data files, 11 Dec 2026). The career
// (money, season, rivals, calendar) and the AC track content are FIXTURE (seeded through the screenshot hooks), and every
// screenshot carries a banner saying so. No AC ran. Window 1280×900.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-fair-grids'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shotsfair-'))
const acDir = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
const cars = JSON.parse(readFileSync(join(root, 'scripts', 'fixtures', 'fair-cars-entries.json'), 'utf8')).cars
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro',
  wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', careerTutorial: 'skipped', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false } }))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(w, h); b.show() }, [w, h]); await page.setViewportSize({ width: w, height: h }) }
await size(1280, 900)
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(3500)
const wait = (ms) => page.waitForTimeout(ms)
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(2200); await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 }) }
const banner = (text) => page.evaluate((text) => {
  let el = document.getElementById('fixture-label')
  if (!el) { el = document.createElement('div'); el.id = 'fixture-label'; document.body.appendChild(el) }
  el.textContent = text
  Object.assign(el.style, { position: 'fixed', bottom: '8px', right: '12px', zIndex: 400, padding: '5px 10px', borderRadius: '8px', background: 'rgba(255,176,32,0.95)', color: '#1a1200', font: '700 11px Inter, sans-serif', letterSpacing: '0.03em', maxWidth: '560px' })
}, text)
const BANNER = 'CAR DATA: REAL (Liam’s installed AC cars, read-only extract) · CAREER, RIVALS, SEASON, TRACKS: FIXTURE'
const shot = async (name, label = BANNER) => { await banner(label); await page.mouse.move(5, 880); await wait(500); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1000) }
const clear = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
const ctab = async (t) => { await page.evaluate((t) => { window.__apexCareerTab(t); window.__apexCareer.setState({ unlockQueue: [], celebration: null }); document.querySelector('.page').scrollTop = 0 }, t); await wait(2200) }
const setLib = () => page.evaluate((cars) => window.__apexApp.setState({ carLibrary: { cars, reports: [], scannedAt: new Date().toISOString() } }), cars)

await nav('career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500); await clear()
// FIXTURE career: finish the sponsor try-out, fund a garage + the Abarth 500, start a season, enter round 1
await page.evaluate(async () => {
  const E = window.__apexCareerEngine, C = window.__apexCareer, A = window.__apexApp.getState()
  const L = (n, t) => ({ n, time: t, valid: true, timing: 'official', sessionId: 'FIXTURE', car: E.TRYOUT.model, sim: 'ac', fixture: true })
  let st = E.startTryout(C.getState().st, { id: 'tryout-FIXTURE', fixture: true })
  for (const l of [L(1, 96.4), L(2, 95.9), L(3, 96.1), L(4, 95.6), L(5, 95.7)]) st = E.addTryoutLap(st, l)
  st = E.completeTryout(st, st.tryout.live.laps).state
  st = E.tx(st, 160000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = E.buyCar(st, C.getState().cars().find((c) => c.id === 'hh-abarth500'))
  const entries = A.library.entries
  const pool = E.buildPool(entries, st.trackTypes).filter((t) => t.sim === 'ac' && E.installedState(t, entries) === 'installed')
  const car = C.getState().cars().find((c) => c.id === 'hh-abarth500')
  st = E.newSeason(st, { series: 'hothatch', car, carUid: st.cars[0].uid, tier: 1, tracks: pool, fallback: false, level: 'semipro', startDate: new Date().toISOString().slice(0, 10) })
  st = E.enterRound(st, st.seasons[0].rounds[0].id, car, 'semipro')
  window.__apexCareer.setState({ acLaunch: null })
  await C.getState().save(st)
}); await wait(1500); await clear()
await page.evaluate(() => { const s = window.__apexCareer.getState().st; for (const r of s.seasons[0].rounds) sessionStorage.setItem(`apex-intro-${r.id}`, '1') })
await setLib()

// 1 · briefing: Grid balance panel (default: player is the reference; the band widened to reach 3+ models)
await ctab('weekend'); await setLib(); await wait(1500)
await scrollTo('[data-testid="grid-balance"]', 70).catch(() => console.log('no panel'))
await shot('01-race-briefing-grid-balance-player-is-reference.png')
await page.evaluate(() => { const t = document.querySelector('[data-testid="gb-table"]'); t.parentElement.scrollTop = t.parentElement.scrollHeight })
await wait(500); await shot('02-grid-balance-rest-of-the-grid-scrolled.png')
console.log('panel text:', (await page.locator('[data-testid="grid-balance"]').innerText()).replace(/\n+/g, ' | ').slice(0, 900))

// 2 · Settings → Career (all balancing options live here, not on career screens)
await nav('settings'); await scrollTo('[data-testid="settings-career-balance"]', 70); await shot('03-settings-career-grid-balance-options.png')

// 3 · tighter tolerance and equalise-all (set the way the Settings card does)
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, careerBalance: { tolerancePct: 8, equalisePlayer: true } } }) }); await wait(600)
await scrollTo('[data-testid="settings-career-balance"]', 70); await shot('04-settings-equalise-all-on-tolerance-8.png')
await nav('career'); await ctab('weekend'); await setLib(); await wait(1500)
await scrollTo('[data-testid="grid-balance"]', 70); await shot('05-briefing-equalise-all-player-trimmed-and-shown.png')
await page.evaluate(() => { const t = document.querySelector('[data-testid="gb-table"]'); t.parentElement.scrollTop = 0 }); await scrollTo('[data-testid="gb-row-me"]', 140); await shot('06-equalise-all-what-the-player-received.png')

// 4 · ballast off, restrictor only
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, careerBalance: { tolerancePct: 4, ballast: false } } }) }); await wait(1500)
await scrollTo('[data-testid="grid-balance"]', 70); await shot('07-restrictor-only-ballast-switched-off-in-settings.png')

// 5 · balancing off → plain class grid
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, careerBalance: { enabled: false } } }) }); await wait(1500)
await scrollTo('[data-testid="grid-balance"]', 70); await shot('08-balancing-off-plain-class-grid.png')

// 6 · one-make cup grid (the Clubman Cup is another worker's: shown through the helper so the guarantee is visible)
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, careerBalance: undefined } }) })
await page.evaluate(() => {
  const E = window.__apexCareerEngine, C = window.__apexCareer.getState(), st = C.st, s = st.seasons[0], rid = s.rounds[0].id
  const inst = E.installedFromLibrary(window.__apexApp.getState().carLibrary.cars, {}).map((c) => ({ ...c, skins: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] }))
  const rs = E.ensureRoster(st, 'hothatch', s.rivals.map((r) => r.name))
  const rivals = s.rivals.map((r) => rs.rivalRoster.find((p) => p.series === 'hothatch' && p.name === r.name)).filter(Boolean)
  const plan = E.buildOneMakeGrid({ series: 'hothatch', playerModel: 'ks_alfa_mito_qv', playerSkin: 'a', installed: inst, rivals, size: 8, suggested: 85, eventId: 'cup-demo' })
  window.__apexCareer.setState({ gridPlans: { [rid]: plan } })
}); await wait(1500)
await scrollTo('[data-testid="grid-balance"]', 70); await shot('09-one-make-cup-identical-cars-ballast-0-restrictor-0.png', 'CAR DATA: REAL · ONE-MAKE DEMO via buildOneMakeGrid (cup UI is another worker’s) · CAREER: FIXTURE')

// 7 · reduced motion
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true, careerBalance: undefined } }); window.__apexCareer.setState({ gridPlans: {} }) }); await wait(1500)
await nav('career'); await ctab('weekend'); await setLib(); await wait(1500)
await scrollTo('[data-testid="grid-balance"]', 70); await shot('10-reduced-motion-panel-static.png')
await app.close()
