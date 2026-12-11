// v1.5.2 S-class hot hatches screenshots of the BUILT app.
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1600x1300x24" node scripts/screenshots-sclass.mjs
// DATA DISCLOSURE: temp data dir. The app scans a temporary Assetto Corsa content folder made of (a) the older FIXTURE tree
// (Commons photos, other cars) and (b) the three real S-class mods' own ui_car.json + real skin preview.jpg files from Liam's
// archives (Scirocco GTS by MNBA, GR Yaris by Adriaan Suy / MNBA, A45 AMG AWD, author not named). Car images are therefore the mods' real
// previews, shown for personal use only. Career credits and purchases are SEEDED (FIXTURE). No acs.exe here, so nothing launches.
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync, cpSync, copyFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, process.env.OUT ?? 'screenshots-sclass'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots-sclass-'))
const day = 86400000
writeFileSync(join(dataDir, '.seeded'), '1')
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], rig: { input: 'wheel', loadCell: false, screens: 'single' }, disciplines: ['gt'], experience: 'none', level: 'semipro', goals: [] }))
const fixtureAc = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), fixtureAc, { recursive: true })
// The three S-class mods: their own ui_car.json, badge and real skin preview.jpg files, copied from Liam's unpacked archives (SCLASS_SRC).
const SRC = process.env.SCLASS_SRC ?? '/workspace/meshy-intake/cars'
const MODS = [['vw-scirocco-gts-2016', 'mnba_vw_scirocco_gts_2016', ['00_Pure_White', '03_Rising_Blue']], ['toyota-gr-yaris-rz', 'as_toyota_yaris_gr', ['Lime Green', 'GR Rally']], ['mercedes-a45-amg-awd', 'mercedes_a45amg_awd', ['elbaite_green', 'cirrus_white']]]
for (const [dir, folder, skins] of MODS) {
  const from = join(SRC, dir, folder), to = join(fixtureAc, 'content', 'cars', folder)
  mkdirSync(join(to, 'ui'), { recursive: true }); mkdirSync(join(to, 'data'), { recursive: true }); writeFileSync(join(to, 'data', 'FIXTURE.txt'), 'FIXTURE marker so the scanner treats this as an installed car; the real data.acd is not copied')
  for (const f of ['ui_car.json', 'badge.png']) if (existsSync(join(from, 'ui', f))) copyFileSync(join(from, 'ui', f), join(to, 'ui', f))
  for (const s of skins) { mkdirSync(join(to, 'skins', s), { recursive: true }); copyFileSync(join(from, 'skins', s, 'preview.jpg'), join(to, 'skins', s, 'preview.jpg')) }
}
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: fixtureAc }], driverName: 'Liam', programmeStart: new Date(Date.now() - 60 * day).toISOString(), careerTutorial: 'skipped', voice: { nudges: false, enabled: false, menuNarration: false, coachVoice: false, volume: 0 } }))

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
  el.textContent = 'FIXTURE — seeded career; S-class pictures are the mods’ own previews (personal use only)'
  Object.assign(el.style, { position: 'fixed', top: '10px', right: '14px', zIndex: 300, padding: '6px 12px', borderRadius: '8px', background: 'rgba(255,176,32,0.95)', color: '#1a1200', font: '700 12px Inter, sans-serif', letterSpacing: '0.04em' })
}, on)
const snap = async (name) => { await page.screenshot({ path: join(outDir, name) }); console.log('saved', name) }
const shot = async (name) => { await page.mouse.move(5, 1170); await wait(500); await snap(name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1200) }
const scrollTop = async () => { await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 }); await wait(400) }
const tab = async (t, sel, settle = 1800) => { await page.evaluate(([t, sel]) => { window.__apexCareerTab(t, sel); document.querySelector('.page').scrollTop = 0 }, [t, sel ?? null]); await wait(settle); if (settle > 600) await scrollTop() }
const clearQueue = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null }))

await label(true)
await nav('Career Mode')
await wait(1500)
// FIXTURE seed: start without the sponsor try-out so the dealership is open
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = E.startCareer(S.st, new Date().toISOString())
  st = E.tx(st, 120000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'unit')
  S.save(st)
})
await wait(1500); await clearQueue()
await tab('dealer', null, 2600)
await click('Rescan cars', 'button', 6000)
await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 })
await shot('01-dealer-hot-hatch-top.png')
await scrollTo('[data-testid="s-class-chip"]', 140)
await wait(1500)
await shot('02-dealer-s-class-cards-real-previews-FIXTURE.png')
// buy the GR Yaris through the dealer's own flow
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  const car = S.cars().find((c) => c.id === 'hh-s-gr-yaris')
  S.save(E.buyCar(S.st, car))
})
await wait(1500); await clearQueue()
await tab('dealer', null, 2600)
await scrollTo('[data-testid="s-class-chip"]', 140)
await shot('03-dealer-after-buying-gr-yaris-FIXTURE.png')
await tab('garage', null, 3200)
await shot('04-garage-s-class-car-FIXTURE.png')
// season in the S-class car: grid is S-class only
const uid = await page.evaluate(() => window.__apexCareer.getState().st.cars.find((c) => c.carId === 'hh-s-gr-yaris').uid)
await tab('season', null, 2200)
await page.locator('select.input').first().selectOption(uid).catch(() => {})
await wait(800)
await click('Start season')
await wait(1500); await clearQueue()
await tab('season', null, 2200)
await shot('05-season-s-class-calendar-FIXTURE.png')
const r1 = await page.evaluate(() => window.__apexCareer.getState().st.seasons.at(-1)?.rounds[0]?.id)
if (r1) {
  await page.evaluate(async (r1) => { await window.__apexCareer.getState().enter(r1) }, r1)
  await clearQueue()
  await page.evaluate(() => { window.__apexHold = true })
  await tab('weekend', r1, 0)
  await wait(7000)
  await page.evaluate(() => { window.__apexHold = false })
  await page.mouse.click(780, 300); await wait(1500); await scrollTop()
  await scrollTo('[data-testid="grid-briefing"]', 160).catch(() => {})
  await shot('06-weekend-grid-s-class-only-FIXTURE.png')
}
await tab('about', null, 2600)
await scrollTo('[data-testid="sclass-credits"]', 90)
await shot('07-about-s-class-credits-and-support-mod.png')
await label(false)
await app.close()
