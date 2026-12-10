// v1.4.1 (animated career, trophies & unlockables) screenshots of the BUILT app.
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1600x1300x24" node scripts/screenshots-1.4.1.mjs
// DATA DISCLOSURE: temp data dir, no demo data and no scanned sims, so every picture is Apex's own illustrated art
// (installed AC previews only appear on a machine with AC content). Shots 01–05 are the real flow, including the real
// "The Rookie" title unlock that fires when a career starts. From shot 06 the career is SEEDED with FIXTURE credits and
// FIXTURE laps through the screenshot-only hook; those files are named *-FIXTURE and carry an on-screen FIXTURE label.
// Unlock animations in FIXTURE shots are played with the screenshot-only preview hook, which shows its own
// "FIXTURE preview — nothing was earned" chip and grants nothing. "-mid" files are captured mid-animation.
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'screenshots-1.4.1'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots141-'))
const day = 86400000
writeFileSync(join(dataDir, '.seeded'), '1')
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], rig: { input: 'wheel', loadCell: false, screens: 'single' }, disciplines: ['gt'], experience: 'none', level: 'semipro', goals: [] }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ driverName: 'Liam', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false, coachVoice: false, volume: 0 } }))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setContentSize(1560, 1180); w.show(); w.focus() })
await page.setViewportSize({ width: 1560, height: 1180 }).catch(() => {})
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(2500)
const wait = (ms) => page.waitForTimeout(ms)
const nav = async (label) => { await page.locator('.nav-item', { hasText: label }).first().evaluate((el) => el.click()); await wait(2600) }
const click = async (text, scope = 'button', after = 1200) => { await page.locator(scope, { hasText: text }).first().evaluate((el) => el.click()); await wait(after) }
const label = async (on) => page.evaluate((on) => {
  let el = document.getElementById('fixture-label')
  if (!on) { el?.remove(); return }
  if (!el) { el = document.createElement('div'); el.id = 'fixture-label'; document.body.appendChild(el) }
  el.textContent = 'FIXTURE DATA — seeded for screenshots, not real results'
  Object.assign(el.style, { position: 'fixed', top: '10px', right: '14px', zIndex: 300, padding: '6px 12px', borderRadius: '8px', background: 'rgba(255,176,32,0.95)', color: '#1a1200', font: '700 12px Inter, sans-serif', letterSpacing: '0.04em' })
}, on)
const snap = async (name) => { await page.screenshot({ path: join(outDir, name) }); console.log('saved', name) }
const shot = async (name) => { await page.mouse.move(5, 1170); await wait(500); await snap(name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1200) }
const scrollTop = async () => { await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 }); await wait(400) }
const tab = async (t, sel, settle = 1800) => { await page.evaluate(([t, sel]) => { window.__apexCareerTab(t, sel); document.querySelector('.page').scrollTop = 0 }, [t, sel ?? null]); await wait(settle); if (settle > 600) await scrollTop() }
const hold = (on) => page.evaluate((on) => { window.__apexHold = on }, on)
const clearQueue = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null }))

// 01. career intro (real)
await nav('Career Mode')
await shot('01-career-intro.png')
// 02. start → the real "The Rookie" title unlock (mid-animation, then full)
await hold(true)
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click())
await wait(750)
await snap('02a-unlock-rookie-title-mid.png')
await wait(2000)
await snap('02b-unlock-rookie-title.png')
await hold(false)
await clearQueue()
await wait(1200)
await shot('03-garage-purchase-illustrated.png')
// 04. buy the lock-up → roller-door reveal (real, mid-animation)
await click('Buy Lock-up', 'button', 900)
await page.locator('[role="dialog"] button.primary').first().evaluate((el) => el.click())
await wait(900)
await snap('04-garage-door-reveal-mid.png')
await page.evaluate(() => window.__apexCareer.getState().dismiss())
await wait(2500)
// 05. dealership with turntable showcases + recommended track images (real)
await tab('dealer', null, 2600)
await shot('05-dealership-turntable.png')
await scrollTo('text=Recommended tracks', 80)
await shot('05b-dealership-recommended-track-art.png')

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
  st = E.buyLivery(st, E.LIVERIES[1].id)
  st = E.applyLivery(st, ab, E.LIVERIES[1].id)
  st = E.buyLivery(st, E.LIVERIES[5].id)
  st = E.buyLivery(st, E.LIVERIES[3].id)
  st = E.applyLivery(st, st.cars.find((c) => c.carId === 'rally-595').uid, E.LIVERIES[3].id)
  st = E.buyWear(st, E.RACEWEAR.find((w) => w.slot === 'helmet' && w.price > 0).id)
  st = E.hireStaff(st, 'engineer')
  st = E.signSponsor(st, E.SPONSORS[0].id)
  st = { ...st, activeCar: ab }
  S.save(st)
})
await clearQueue()
await label(true)
await wait(800)
// 06. garage: door rolling up, lights flickering on, cars rolling in (mid), then settled
await tab('hub', null, 400)
await tab('garage', null, 0)
await wait(1000)
await snap('06a-garage-door-lights-mid-FIXTURE.png')
await wait(420)
await snap('06b-garage-cars-rolling-in-mid-FIXTURE.png')
await wait(3200)
await shot('06c-garage-scene-FIXTURE.png')
// 07. upgrade install progress (mid)
const abUid = await page.evaluate(() => window.__apexCareer.getState().st.cars.find((c) => c.carId === 'hh-abarth500').uid)
await tab('garage', abUid, 2600)
await scrollTo('text=Spent', 120)
await page.evaluate(() => { window.__apexHoldAt = 0.62 })
await click('Upgrade', 'button.primary', 700)
await page.locator('[role="dialog"] button.primary').first().evaluate((el) => el.click())
await wait(2600)
await snap('07-upgrade-install-progress-mid-FIXTURE.png')
await page.evaluate(() => { window.__apexHoldAt = undefined })
await wait(1200)
await page.evaluate(() => window.__apexCareer.getState().dismiss())
await wait(800)
// 08. livery paint booth (mid)
await page.locator('.tab', { hasText: 'Livery' }).first().evaluate((el) => el.click()).catch(async () => { await click('Livery') })
await wait(1500)
await hold(true)
const lv = await page.evaluate(() => window.__apexCareerEngine.LIVERIES[5].name)
await page.locator(`[data-narrate="${lv}"]`).first().evaluate((el) => el.click())
await wait(800)
await snap('08-livery-paint-booth-mid-FIXTURE.png')
await hold(false)
// 09. trophy unlock reveal (FIXTURE preview): mid spin, then shine + sparkles
await hold(true)
await page.evaluate(() => window.__apexUnlockPreview('tr-title'))
await wait(700)
await snap('09a-trophy-unlock-mid-FIXTURE.png')
await wait(1500)
await snap('09b-trophy-unlock-shine-FIXTURE.png')
await clearQueue()
await page.evaluate(() => window.__apexUnlockPreview('ul-h-champion'))
await wait(1400)
await snap('09c-helmet-unlock-mid-FIXTURE.png')
await clearQueue()
await hold(false)
// 10. trophy cabinet + unlockables
await tab('trophies', null, 2600)
await shot('10a-trophy-cabinet-FIXTURE.png')
await scrollTo('text=Never sold', 120)
await click('Garage décor', 'button', 1400)
await shot('10b-unlockables-silhouettes-FIXTURE.png')
// 11. licence card issue (FIXTURE celebration of the free novice permit)
await hold(true)
await page.evaluate(() => window.__apexCareer.setState({ celebration: { kind: 'licence', licenceId: 'club', title: 'Apex Club Licence', sub: 'Tier 2 events unlocked', fixture: true } }))
await wait(900)
await snap('11-licence-card-issue-mid-FIXTURE.png')
await clearQueue()
await hold(false)
// 12. calendar with track art + transporter
await tab('season', null, 2000)
await page.locator('select.input').first().selectOption(abUid)
await wait(800)
await click('Start season')
await wait(1200)
const r1 = await page.evaluate(() => window.__apexCareer.getState().st.seasons.at(-1).rounds[0].id)
await page.evaluate(async (r1) => { await window.__apexCareer.getState().enter(r1) }, r1)
await clearQueue()
await wait(1500)
await scrollTop()
await shot('12-calendar-track-art-FIXTURE.png')
// 13. race weekend intro: flyover title, then grid lights (mid)
await hold(true)
await tab('weekend', r1, 0)
await wait(1300)
await snap('13a-race-intro-flyover-mid-FIXTURE.png')
await wait(2500)
await snap('13b-race-intro-grid-lights-mid-FIXTURE.png')
await wait(2300)
await snap('13c-race-intro-lights-out-FIXTURE.png')
await hold(false)
await page.mouse.click(780, 300)
await wait(1500)
// 14. weekend with live race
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
  const r = [59.6, 59.4, 59.5, 59.3]
  for (let i = 0; i < 4; i++) await S.getState().ingest(L(i + 1, r[i]), meta)
}, [r1])
await wait(2600)
await shot('14-race-weekend-track-hero-FIXTURE.png')
// 15. finish → podium rises (mid) → results reveal
await hold(true)
await page.evaluate(async () => {
  const S = window.__apexCareer
  const L = (n, time, valid = true) => ({ n, time, valid, timing: 'official', sessionId: 'fixture-weekend', car: 'abarth500_s1', sim: 'ac', fixture: true })
  const r = [59.4, 59.35, 59.5, 59.3, 59.45, 59.25, 59.5, 59.4, 59.3, 59.45, 59.35, 59.3]
  let i = S.getState().st.active.laps.length
  while (S.getState().st.active) { await S.getState().ingest(L(i + 1, r[i % r.length], i !== 6), { track: 'fixture', kind: 'timed' }); i++ }
})
await wait(1000)
await snap('15a-podium-rising-mid-FIXTURE.png')
await wait(1600)
await snap('15b-podium-FIXTURE.png')
await page.evaluate(() => window.__apexCareer.getState().dismiss())
await hold(false)
await clearQueue()
await scrollTo('text=Classification vs pace targets', 60)
await wait(300)
await snap('15c-results-reveal-mid-FIXTURE.png')
await wait(1800)
await shot('15d-results-and-debrief-FIXTURE.png')
// 16. sponsor signing (real UI click on the FIXTURE career)
await tab('team', null, 2000)
await hold(true)
await page.locator('button', { hasText: /^Sign$/ }).first().evaluate((el) => el.click())
await wait(1500)
await snap('16-sponsor-signing-mid-FIXTURE.png')
await clearQueue()
await hold(false)
// 17. ledger sliding in, 18. hub
await tab('ledger', null, 0)
await wait(450)
await snap('17a-ledger-sliding-in-mid-FIXTURE.png')
await wait(2200)
await shot('17b-ledger-FIXTURE.png')
await tab('hub', null, 3200)
await shot('18-career-hub-FIXTURE.png')
await app.close()
