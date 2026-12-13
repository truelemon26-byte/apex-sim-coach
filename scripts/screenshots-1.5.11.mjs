// v1.5.11 screenshots: BUILT app, temp data dir. Calendar + time simulation, night / dusk briefing with Pure seasonal weather, Settings → Weather & time (Pure).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-1.5.11.mjs
// DATA: the CAR figures are REAL (scripts/fixtures/fair-cars-entries.json = what the app's own scanner read from Liam's installed AC cars,
// read-only extract). The career (money, season, rivals), the AC track content and the Pure install are FIXTURE (seeded through the screenshot
// hooks / a temp AC folder); every screenshot carries a banner saying so. No AC ran. Window 1280×900.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-1.5.11'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots1511-'))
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
const nav = async (id) => { await page.locator('[data-narrate-key="menu.' + id + '"]').first().evaluate((el) => el.click()); await wait(2200); await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 }) }
const banner = (text) => page.evaluate((text) => {
  let el = document.getElementById('fixture-label')
  if (!el) { el = document.createElement('div'); el.id = 'fixture-label'; document.body.appendChild(el) }
  el.textContent = text
  Object.assign(el.style, { position: 'fixed', bottom: '8px', right: '12px', zIndex: 400, padding: '5px 10px', borderRadius: '8px', background: 'rgba(255,176,32,0.95)', color: '#1a1200', font: '700 11px Inter, sans-serif', letterSpacing: '0.03em', maxWidth: '560px' })
}, text)
const BANNER = 'CAR DATA: REAL (installed AC cars, read-only extract) · CAREER, SEASON, TRACKS: FIXTURE'
// transient narration captions / toasts sit over the page bottom: hidden so they do not cover the UI being verified
await page.addStyleTag({ content: '[data-testid="vo-subtitle"], .callout-toast { display: none !important }' })
const shot = async (name, label = BANNER) => { await banner(label); await page.mouse.move(5, 880); await wait(500); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1000) }
const clear = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
const ctab = async (t) => { await page.evaluate((t) => { window.__apexCareerTab(t); window.__apexCareer.setState({ unlockQueue: [], celebration: null }); document.querySelector('.page').scrollTop = 0 }, t); await wait(2200) }
const setLib = () => page.evaluate((cars) => window.__apexApp.setState({ carLibrary: { cars, reports: [], scannedAt: new Date().toISOString() } }), cars)

await nav('career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500); await clear()
// FIXTURE career: finish the sponsor try-out, fund a garage + the Abarth 500, start a season whose first round is five days out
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
  const start = new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10)
  st = E.newSeason(st, { series: 'hothatch', car, carUid: st.cars[0].uid, tier: 1, tracks: pool, fallback: false, level: 'semipro', startDate: start })
  window.__apexCareer.setState({ acLaunch: null })
  await C.getState().save(st)
}); await wait(1500); await clear()
await page.evaluate(() => { const s = window.__apexCareer.getState().st; for (const r of s.seasons[0].rounds) sessionStorage.setItem('apex-intro-' + r.id, '1') })
await setLib()
console.log('calendar:', await page.evaluate(() => { const s = window.__apexCareer.getState().st; return JSON.stringify({ date: s.calendar?.date, items: s.calendar?.scheduled.length, rounds: s.seasons[0].rounds.map((r) => r.index + ' ' + r.date.slice(0, 10) + ' ' + r.track.name) }) }))

await size(1280, 1320)
// 1 · Calendar tab: month grid, upcoming events and the Simulate time controls
await ctab('calendar'); await setLib(); await wait(1200)
await shot('01-calendar-month-and-controls.png')
console.log('calendar text:', (await page.locator('[data-testid="calendar-page"]').innerText()).replace(/\n+/g, ' | ').slice(0, 700))

// 2 · Simulate to next major event → the arrived email / news / race summary
await page.locator('[data-testid="sim-next-major"]').first().evaluate((el) => el.click()); await wait(3500)
await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 }); await wait(500)
console.log('report opacity:', await page.locator('[data-testid="sim-report"]').first().evaluate((el) => { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= Number(getComputedStyle(n).opacity); return o }))
await shot('02-calendar-simulated-event.png')
console.log('report:', (await page.locator('[data-testid="sim-report"]').first().innerText().catch(() => '')).replace(/\n+/g, ' | ').slice(0, 600))

// 3 · a night round's Weekend briefing: earlier rounds are marked raced (FIXTURE), the Night round is entered, the calendar sits in race week
await page.evaluate(async () => {
  const E = window.__apexCareerEngine, C = window.__apexCareer
  let st = C.getState().st
  const s = st.seasons[0]
  const night = s.rounds.find((r) => E.nightPlanFor(s, r).timeOfDay === 'night')
  st = { ...st, seasons: st.seasons.map((x, i) => (i === 0 ? { ...x, rounds: x.rounds.map((r) => (r.index < night.index ? { ...r, status: 'done' } : r)) } : x)) }
  st = { ...st, calendar: { ...E.calendarOf(st), date: E.addDays(night.date.slice(0, 10), -2) } }
  st = E.tx(st, 60000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  const car = C.getState().cars().find((c) => c.id === 'hh-abarth500')
  st = E.enterRound(st, night.id, car, 'semipro', new Date())
  window.__apexCareer.setState({ acLaunch: null })
  await C.getState().save(st)
}); await wait(1500); await clear()
await size(1280, 1100)
await ctab('weekend'); await setLib(); await wait(1500)
await scrollTo('[data-testid="conditions-card"]', 80).catch(() => console.log('no conditions card'))
await shot('03-night-race-briefing-pure-seasons.png')
console.log('conditions:', (await page.locator('[data-testid="conditions-card"]').innerText().catch(() => '')).replace(/\n+/g, ' | ').slice(0, 900))

// 4 · Settings → Career → Weather & time (Pure) (a FIXTURE Pure install in a temp folder is not needed: the card reports the real detection result)
await size(1280, 900)
await nav('settings'); await scrollTo('[data-testid="settings-pure-weather"]', 70); await shot('04-settings-pure-weather.png')
console.log('pure card:', (await page.locator('[data-testid="settings-pure-weather"]').innerText()).replace(/\n+/g, ' | ').slice(0, 900))
await app.close()
