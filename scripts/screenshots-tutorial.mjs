// Career tutorial screenshots (BUILT app, temp data dir). Career = FIXTURE credits seeded through the screenshot hooks; AC content = temp copy of scripts/fixtures/ac-content-FIXTURE.
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-tutorial.mjs
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-tutorial'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots-tut-'))
const acDir = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro',
  wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false } }))
const liam = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', 'ac_howdon_session.json'), 'utf8'))
mkdirSync(join(dataDir, 'sessions'), { recursive: true })
writeFileSync(join(dataDir, 'sessions', `${liam.id}.json`), JSON.stringify(liam))
writeFileSync(join(dataDir, 'index.json'), JSON.stringify([{ id: liam.id, date: liam.date, sim: 'ac', track: liam.track, car: liam.car, type: liam.type, lapCount: liam.laps.length }]))

const launch = () => electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
let app = await launch()
let page = await app.firstWindow()
const wait = (ms) => page.waitForTimeout(ms)
const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(w, h); b.show() }, [w, h]); await page.setViewportSize({ width: w, height: h }) }
const shot = async (name) => { await page.mouse.move(5, 700); await wait(400); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name) }
const clickEl = (sel) => page.locator(sel).first().evaluate((el) => el.click())
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(2200) }
const tour = async () => page.evaluate(() => { const t = document.querySelector('[data-testid="career-tutorial"]'); return t ? `${t.dataset.step} target=${t.dataset.target} reduced=${t.dataset.reduced} side=${document.querySelector('[data-testid="tutorial-card"]')?.dataset.side}` : 'no tour' })
const next = async () => { await clickEl('[data-testid="tutorial-next"]'); await wait(1800); console.log('  ', await tour()) }
const setup = async () => { await page.waitForSelector('.sidebar', { timeout: 30000 }); await size(1280, 720); await page.evaluate(() => { window.__apexMute = true }); await wait(3000) }

await setup()
await nav('career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500)
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = S.st
  st = E.tx(st, 20000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  S.save(st)
})
// auto-start on first career visit
await page.waitForSelector('[data-testid="career-tutorial"]', { timeout: 15000 }); await wait(2500)
console.log('auto-start:', await tour()); await shot('01-autostart-hub-overview-FIXTURE.png')
await next(); await shot('02-money-card-rookie-loan-FIXTURE.png')
// interactive: click the highlighted Money card
await page.locator('[data-tour="hub-money"]').first().evaluate((el) => el.click()); await wait(2000)
console.log('after clicking money card:', await tour()); await shot('03-ledger-after-clicking-money-card-FIXTURE.png')
await next(); await shot('04-race-weekends-and-costs-FIXTURE.png')
await next(); await shot('05-garage-and-cars-FIXTURE.png')
await next(); await shot('06-licences-FIXTURE.png')
await next(); await shot('07-sponsors-and-teams-FIXTURE.png')
await next(); await shot('08-racewear-helmets-driver-FIXTURE.png')
await next(); await wait(1000); await shot('09-legends-challenges-FIXTURE.png')
await next(); await shot('10-trophies-and-unlocks-done-FIXTURE.png')
await clickEl('[data-testid="tutorial-next"]'); await wait(2000)
console.log('after Done:', await tour(), 'settings:', JSON.stringify((await page.evaluate(() => window.__apexApp?.getState?.().settings?.careerTutorial)) ?? null))
await shot('11-after-done-back-on-starting-tab-FIXTURE.png')
console.log('settings.json careerTutorial:', JSON.parse(readFileSync(join(dataDir, 'settings.json'), 'utf8')).careerTutorial)
// replay from the Tutorial button, then Esc
await clickEl('[data-testid="career-tutorial-button"]'); await wait(2500); console.log('replay:', await tour()); await shot('12-replay-from-tutorial-button-FIXTURE.png')
await page.keyboard.press('Escape'); await wait(1200); console.log('after Esc:', await tour())
await shot('13-after-esc-tutorial-closed-FIXTURE.png')
// restart app: no auto-start now
await app.close()
app = await launch(); page = await app.firstWindow(); await setup()
await nav('career'); await wait(3000); console.log('after restart:', await tour()); await shot('14-restart-no-autostart-tutorial-button-FIXTURE.png')
// reduced motion replay
await page.emulateMedia({ reducedMotion: 'reduce' }); await nav('settings'); await clickEl('[data-narrate^="Reduce motion"]'); await wait(800); console.log('reduce toggle on:', await page.locator('[data-narrate^="Reduce motion"]').first().getAttribute('aria-pressed')); await nav('career'); await wait(1500)
await clickEl('[data-testid="career-tutorial-button"]'); await wait(2500); await next()
console.log('reduced:', await tour()); await shot('15-reduced-motion-money-step-FIXTURE.png')
await clickEl('[data-testid="tutorial-skip"]'); await wait(1000); console.log('after Skip:', await tour(), JSON.parse(readFileSync(join(dataDir, 'settings.json'), 'utf8')).careerTutorial)
await app.close()
