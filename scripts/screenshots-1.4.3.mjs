// v1.4.3 audit "after" screenshots of the key fixes (BUILT app, temp data dir).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-1.4.3.mjs
// DATA: the app's own labelled demo sessions; career seeded with FIXTURE credits through the screenshot hooks;
// AC content is the FIXTURE folder (Commons photos, see scripts/fixtures/ac-content-FIXTURE). Window 1280×720
// unless noted, which is the size most 1.4.2 layout bugs showed at.
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'screenshots-1.4.3'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots143-'))
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], rig: { input: 'wheel', loadCell: false, screens: 'single' }, disciplines: ['gt'], experience: 'none', level: 'semipro', goals: [],
  wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
const fixtureAc = join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE')
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: fixtureAc }], driverName: 'Liam', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false, coachVoice: false, volume: 0 } }))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(w, h); b.show() }, [w, h]); await page.setViewportSize({ width: w, height: h }).catch(() => {}); await page.waitForTimeout(600) }
await size(1280, 720)
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(2500)
const wait = (ms) => page.waitForTimeout(ms)
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(2200); await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 }) }
const shot = async (name) => { await page.mouse.move(5, 700); await wait(400); await page.screenshot({ path: join(outDir, name) }); console.log('saved', name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1000) }
const tab = async (label) => { await page.locator('.main .tabs .tab', { hasText: label }).first().evaluate((el) => el.click()); await wait(1500) }

await nav('dashboard'); await shot('after-01-dashboard-1280-gauges-fit.png')
await nav('sessions'); await shot('after-02-sessions-1280-no-overflow.png')
await nav('programme'); await shot('after-03-programme-1280-month-strip-wraps.png')
await nav('garage'); await shot('after-04-garage-1280-tabs-no-wrap.png')
await tab('Wheel'); await shot('after-05-wheel-dd-safety-first-use.png')
await scrollTo('text=Direct drive safety', 120).catch(() => {}); await shot('after-06-wheel-dd-recommendation-notes.png')
await nav('garage'); await tab('Car setup'); await shot('after-07-setup-basics-why-learn.png')
await nav('coach'); await scrollTo('[data-testid="healthy-practice"]', 120).catch(() => {}); await shot('after-08-coach-healthy-practice.png')
await nav('settings'); await scrollTo('text=Break reminders', 160).catch(() => {}); await shot('after-09-settings-break-reminders.png')
await scrollTo('text=Open data folder', 300).catch(() => {}); await shot('after-10-settings-ports-data-folder.png')
await nav('career'); await shot('after-11-career-start-1280.png')
await scrollTo('[data-testid="career-how"]', 90).catch(() => {}); await shot('after-12-career-start-how-it-works.png')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500)
await page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null })); await wait(600)
await shot('after-13-career-garage-gate-need-more.png')
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = S.st
  st = E.tx(st, 160000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'unit'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  S.save(st); window.__apexCareer.setState({ unlockQueue: [], celebration: null })
})
await wait(1500)
const ctab = async (t) => { await page.evaluate((t) => { window.__apexCareerTab(t); window.__apexCareer.setState({ unlockQueue: [], celebration: null }); document.querySelector('.page').scrollTop = 0 }, t); await wait(2600) }
await ctab('hub'); await shot('after-14-career-hub-1280-credits-no-overlap-FIXTURE.png')
await ctab('weekend'); await shot('after-15-career-weekend-guide-FIXTURE.png')
await ctab('rivals'); await shot('after-16-career-rivals-guide-FIXTURE.png')
await scrollTo('[data-testid="rivals-guide"]', 90).catch(() => {}); await shot('after-17-career-rivals-how-it-works-FIXTURE.png')
await nav('legends')
for (const s of ['Assetto Corsa', 'ACC', 'iRacing', 'All sims']) { await tab(s) }
const nodes = await page.evaluate(() => document.querySelectorAll('.main .track-tile').length)
console.log('legends tiles in DOM after 4 filter switches:', nodes)
await shot('after-18-legends-after-filter-switches.png')
await size(1920, 1080)
await nav('mechanics'); await page.locator('.main .nav-item[data-narrate="Toe"]').first().evaluate((el) => el.click()); await wait(1500); await shot('after-19-mechanics-toe-1920.png')
await nav('dashboard'); await shot('after-20-dashboard-1920.png')
await app.close()
