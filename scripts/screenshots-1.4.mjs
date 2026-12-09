// v1.4.0 Career Mode screenshots of the BUILT app. Usage: npm run build && xvfb-run -a -s "-screen 0 1600x1300x24" node scripts/screenshots-1.4.mjs
// DATA DISCLOSURE: temp data dir, no demo data, no scanned sims (so mappings show "not scanned"/"needs mod").
// Shots 1–3 are the real flow (start career, buy the lock-up, dealership). From shot 4 the career is SEEDED with
// FIXTURE credits/purchases and FIXTURE laps through the screenshot-only hook; those files are named *-FIXTURE and carry an
// on-screen "Fixture data" label. Fixture race results are never paid by the engine.
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'screenshots-1.4'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots14-'))
const day = 86400000
writeFileSync(join(dataDir, '.seeded'), '1')
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], rig: { input: 'wheel', loadCell: false, screens: 'single' }, disciplines: ['gt'], experience: 'none', level: 'semipro', goals: [] }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ driverName: 'Liam', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false, coachVoice: false } }))

const launch = () => electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const app = await launch()
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setContentSize(1560, 1180); w.show(); w.focus() })
await page.setViewportSize({ width: 1560, height: 1180 }).catch(() => {})
await page.waitForTimeout(2500)
const wait = (ms) => page.waitForTimeout(ms)
const nav = async (label) => { await page.locator('.nav-item', { hasText: label }).first().evaluate((el) => el.click()); await wait(2600) }
const click = async (text, scope = 'button') => { await page.locator(scope, { hasText: text }).first().evaluate((el) => el.click()); await wait(1200) }
const label = async (on) => page.evaluate((on) => {
  let el = document.getElementById('fixture-label')
  if (!on) { el?.remove(); return }
  if (!el) { el = document.createElement('div'); el.id = 'fixture-label'; document.body.appendChild(el) }
  el.textContent = 'FIXTURE DATA — seeded for screenshots, not real results'
  Object.assign(el.style, { position: 'fixed', top: '10px', right: '14px', zIndex: 200, padding: '6px 12px', borderRadius: '8px', background: 'rgba(255,176,32,0.95)', color: '#1a1200', font: '700 12px Inter, sans-serif', letterSpacing: '0.04em' })
}, on)
const shot = async (name) => { await page.mouse.move(5, 1170); await wait(500); await page.screenshot({ path: join(outDir, name) }); console.log('saved', name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1200) }
const scrollTop = async () => { await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 }); await wait(500) }
const tab = async (t, sel) => { await page.evaluate(([t, sel]) => window.__apexCareerTab(t, sel), [t, sel ?? null]); await wait(1800); await scrollTop() }

// 1. career start → garage purchase (real flow)
await nav('Career Mode')
await click('Start my career')
await wait(1500)
await shot('01-career-start-garage-purchase.png')
// 2. purchase confirmation
await click('Buy Lock-up')
await wait(900)
await shot('02-garage-purchase-confirm.png')
await page.locator('[role="dialog"] button.primary').first().evaluate((el) => el.click())
await wait(1200)
await shot('02b-garage-purchase-celebration.png')
await page.evaluate(() => window.__apexCareer.getState().dismiss())
await wait(2500)
// 3. dealership (real state: lock-up owned, 7,000 AC¢ left)
await tab('dealer')
await shot('03-dealership-hot-hatch.png')
await scrollTo('text=Recommended tracks', 80)
await shot('03b-dealership-recommended-tracks.png')

// ---- FIXTURE seed from here ----
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  const cars = S.cars()
  const car = (id) => cars.find((c) => c.id === id)
  let st = S.st
  st = E.tx(st, 160000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyCar(st, car('hh-abarth500'))
  st = E.buyGarage(st, 'unit')
  st = E.buyCar(st, car('vw-golf-mk2'))
  st = E.buyCar(st, car('rally-595'))
  st = E.buyFacility(st, 'simroom')
  st = E.buyFacility(st, 'partsstore')
  const ab = st.cars.find((c) => c.carId === 'hh-abarth500').uid
  st = E.upgradeCar(st, ab, car('hh-abarth500'))
  st = E.buyLivery(st, E.LIVERIES[1].id)
  st = E.applyLivery(st, ab, E.LIVERIES[1].id)
  st = E.buyLivery(st, E.LIVERIES[3].id)
  st = E.applyLivery(st, st.cars.find((c) => c.carId === 'rally-595').uid, E.LIVERIES[3].id)
  const helmet = E.RACEWEAR.find((w) => w.slot === 'helmet' && w.price > 0)
  st = E.buyWear(st, helmet.id)
  st = E.hireStaff(st, 'engineer')
  st = E.signSponsor(st, E.SPONSORS[0].id)
  st = { ...st, activeCar: ab }
  S.save(st)
})
await label(true)
await wait(1000)
// 4. garage scene
await tab('garage')
await wait(2200)
await shot('04-garage-scene-FIXTURE.png')
// 5. upgrade screen
const abUid = await page.evaluate(() => window.__apexCareer.getState().st.cars.find((c) => c.carId === 'hh-abarth500').uid)
await tab('garage', abUid)
await scrollTo('text=Garage upgrades', 20)
await scrollTo('text=Spent', 200)
await shot('05-upgrade-screen-FIXTURE.png')
// 6. livery
await page.locator('.tab', { hasText: 'Livery' }).first().evaluate((el) => el.click()).catch(async () => { await click('Livery') })
await wait(1500)
await page.locator('[data-narrate="' + (await page.evaluate(() => window.__apexCareerEngine.LIVERIES[5].name)) + '"]').first().hover().catch(() => {})
await wait(900)
await page.screenshot({ path: join(outDir, '06-livery-FIXTURE.png') }); console.log('saved 06-livery-FIXTURE.png')
// 7. avatar & racewear shop
await tab('driver')
const suit = await page.evaluate(() => window.__apexCareerEngine.RACEWEAR.find((w) => w.slot === 'helmet' && w.price > 1000)?.name)
if (suit) { await page.locator(`[data-narrate^="${suit}"]`).first().hover().catch(() => {}); await wait(1200) }
await page.screenshot({ path: join(outDir, '07-avatar-racewear-shop-FIXTURE.png') }); console.log('saved 07-avatar-racewear-shop-FIXTURE.png')
// 8. logistics calendar: start a season through the UI (hot hatch, AC only → labelled fallback to club tracks)
await tab('season')
await page.locator('select.input').first().selectOption(abUid)
await wait(800)
await click('Start season')
await wait(1500)
await scrollTop()
await shot('08-logistics-calendar-FIXTURE.png')
// 9. race weekend: enter round 1, run FIXTURE practice + qualifying, race live
const r1 = await page.evaluate(() => window.__apexCareer.getState().st.seasons.at(-1).rounds[0].id)
await page.evaluate(async (r1) => { await window.__apexCareer.getState().enter(r1) }, r1)
await tab('weekend', r1)
const lap = (n, time, valid = true) => ({ n, time, valid, timing: 'official', sessionId: 'fixture-weekend', car: 'abarth500_s1', sim: 'ac', fixture: true })
await page.evaluate(async ([r1]) => {
  const S = window.__apexCareer
  const L = (n, time, valid = true) => ({ n, time, valid, timing: 'official', sessionId: 'fixture-weekend', car: 'abarth500_s1', sim: 'ac', fixture: true })
  const meta = { track: 'fixture', kind: 'timed' }
  S.getState().startSession(r1, 'practice', undefined, true)
  const p = [62.9, 62.1, 61.8, 61.9, 61.5, 61.7, 61.4, 61.6]
  const pt = S.getState().st.active.target
  for (let i = 0; i < pt; i++) await S.getState().ingest(L(i + 1, p[i % p.length], i !== 2), meta)
  if (S.getState().st.active) await S.getState().endSession()
  S.getState().startSession(r1, 'qualifying', undefined, true)
  const q = [61.3, 61.05, 61.2]
  const qt = S.getState().st.active.target
  for (let i = 0; i < qt; i++) await S.getState().ingest(L(i + 1, q[i % q.length]), meta)
  if (S.getState().st.active) await S.getState().endSession()
  S.getState().startSession(r1, 'race', undefined, true)
  const r = [61.6, 61.3, 61.4, 61.2]
  for (let i = 0; i < 4; i++) await S.getState().ingest(L(i + 1, r[i]), meta)
}, [r1])
await wait(2200)
await shot('09-race-weekend-FIXTURE.png')
// 10. finish the race → engineering debrief
await page.evaluate(async () => {
  const S = window.__apexCareer
  const L = (n, time, valid = true) => ({ n, time, valid, timing: 'official', sessionId: 'fixture-weekend', car: 'abarth500_s1', sim: 'ac', fixture: true })
  const r = [61.3, 61.25, 61.5, 61.2, 61.35, 61.15, 61.4, 61.3, 61.2, 61.45, 61.3, 61.25]
  let i = S.getState().st.active.laps.length
  while (S.getState().st.active) { await S.getState().ingest(L(i + 1, r[i % r.length], i !== 6), { track: 'fixture', kind: 'timed' }); i++ }
})
await wait(1800)
await shot('10a-podium-celebration-FIXTURE.png')
await page.evaluate(() => window.__apexCareer.getState().dismiss())
await wait(1200)
await scrollTo('text=Engineering debrief', 60)
await shot('10-engineering-debrief-FIXTURE.png')
// 11. ledger
await tab('ledger')
await wait(2200)
await shot('11-ledger-FIXTURE.png')
// 12. hub
await tab('hub')
await wait(2200)
await shot('12-career-hub-FIXTURE.png')
await app.close()
