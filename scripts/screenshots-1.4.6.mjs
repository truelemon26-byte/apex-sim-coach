// v1.4.4 screenshots of each fix (BUILT app, temp data dir).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-1.4.6.mjs
// DATA: Career = FIXTURE credits and FIXTURE licences seeded through the screenshot hooks (nothing here was earned);
// AC content = a temp copy of scripts/fixtures/ac-content-FIXTURE. The helmet images are the real bundled renders. Window 1280×720.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'screenshots-1.4.6'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots146-'))
const acDir = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro',
  wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false } }))
// Liam's real session; the index entry is left incomplete so the app's own migration re-indexes it on start
const liam = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', 'ac_howdon_session.json'), 'utf8'))
mkdirSync(join(dataDir, 'sessions'), { recursive: true })
writeFileSync(join(dataDir, 'sessions', `${liam.id}.json`), JSON.stringify(liam))
writeFileSync(join(dataDir, 'index.json'), JSON.stringify([{ id: liam.id, date: liam.date, sim: 'ac', track: liam.track, car: liam.car, type: liam.type, lapCount: liam.laps.length }]))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(w, h); b.show() }, [w, h]); await page.setViewportSize({ width: w, height: h }) }
await size(1280, 720)
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(3500)
const wait = (ms) => page.waitForTimeout(ms)
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(2200); await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 }) }
const shot = async (name) => { await page.mouse.move(5, 700); await wait(500); await page.screenshot({ path: join(outDir, name) }); console.log('saved', name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1000) }
const clear = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
const ctab = async (t, sel) => { await page.evaluate(([t, sel]) => { window.__apexCareerTab(t, sel); window.__apexCareer.setState({ unlockQueue: [], celebration: null }); document.querySelector('.page').scrollTop = 0 }, [t, sel]); await wait(2600) }


// 1 · start a career (FIXTURE funds + licences so some liveries are buyable and some stay locked)
await nav('career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500); await clear(); await wait(600)
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = S.st
  st = E.tx(st, 12000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  st = { ...st, licences: [...new Set([...st.licences, 'club', 'national'])] } // FIXTURE licences
  S.save(st)
})
await wait(1200); await clear()
await ctab('helmets'); await scrollTo('[data-testid="helmet-shop"]', 60); await shot('01-helmet-shop-overview-FIXTURE.png')
await page.locator('[data-testid="helmet-card-hl-champion"] button[aria-label^="Show"]').first().evaluate((el) => el.click()); await wait(900)
await scrollTo('[data-testid="helmet-shop"]', 60); await shot('02-helmet-champion-locked-unlock-rule-FIXTURE.png')
await page.locator('[data-testid="helmet-card-hl-club"] button[aria-label^="Show"]').first().evaluate((el) => el.click()); await wait(700)
await page.locator('[data-testid="helmet-view-side"]').evaluate((el) => el.click()); await wait(900); await shot('03-helmet-club-side-view-available-FIXTURE.png')
await page.locator('[data-testid="helmet-view-rear"]').evaluate((el) => el.click()); await wait(900); await shot('04-helmet-club-rear-view-FIXTURE.png')
await page.locator('[data-testid="helmet-view-hero"]').evaluate((el) => el.click()); await wait(500)
await page.locator('[data-testid="helmet-buy-hl-club"]').first().evaluate((el) => el.click()); await wait(1000); await shot('05-helmet-buy-confirmation-FIXTURE.png')
await page.locator('[role="dialog"] button.primary').first().evaluate((el) => el.click()).catch(() => console.log('no confirm button'))
await wait(1500); await shot('06-helmet-purchase-celebration-FIXTURE.png')
await clear(); await wait(700); await shot('07-helmet-club-owned-equipped-FIXTURE.png')
await page.locator('[data-testid="helmet-card-hl-national"] button[aria-label^="Show"]').first().evaluate((el) => el.click()); await wait(900)
await shot('08-helmet-national-available-FIXTURE.png')
await scrollTo('[data-testid="helmet-card-hl-rookie"]', 90); await shot('09-helmet-all-six-cards-FIXTURE.png')
await ctab('driver'); await shot('10-driver-card-equipped-helmet-FIXTURE.png')
await ctab('hub'); await shot('11-hub-driver-helmet-badge-FIXTURE.png')
await ctab('ledger'); await shot('12-ledger-helmet-purchase-FIXTURE.png')
// reduced motion
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true } }) })
await ctab('helmets'); await scrollTo('[data-testid="helmet-shop"]', 60); await page.locator('[data-testid="helmet-view-side"]').evaluate((el) => el.click()); await wait(300); await shot('13-helmet-shop-reduced-motion-FIXTURE.png')
await app.close()
