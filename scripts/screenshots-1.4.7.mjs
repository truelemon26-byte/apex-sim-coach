// v1.4.7 screenshots: interactive 3D helmet viewer, photo helmets retired, rounded attributes (BUILT app, temp data dir).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-1.4.7.mjs
// DATA: Career = FIXTURE credits and FIXTURE licences seeded through the screenshot hooks (nothing here was earned);
// AC content = a temp copy of scripts/fixtures/ac-content-FIXTURE. The 3D helmets are the real bundled GLBs rendered by software GL (SwiftShader). Window 1280×720.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-1.4.7'); mkdirSync(outDir, { recursive: true })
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

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(w, h); b.show() }, [w, h]); await page.setViewportSize({ width: w, height: h }) }
await size(1280, 720)
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(3500)
let shots = 0
const wait = (ms) => page.waitForTimeout(ms)
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(2200); await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 }) }
const shot = async (name) => { await page.mouse.move(5, 700); await wait(500); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name); if (process.env.STOP && ++shots >= +process.env.STOP) { await app.close(); process.exit(0) } }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1000) }
const clear = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
const ctab = async (t, sel) => { await page.evaluate(([t, sel]) => { window.__apexCareerTab(t, sel); window.__apexCareer.setState({ unlockQueue: [], celebration: null }); document.querySelector('.page').scrollTop = 0 }, [t, sel]); await wait(2600) }



const clickEl = (sel) => page.locator(sel).first().evaluate((el) => el.click())
const canvasBox = async () => { const b = await page.locator('[data-testid="helmet-viewer"] canvas').first().boundingBox(); return b }
const drag = async (dx, dy, steps = 12) => { const b = await canvasBox(); const x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps }); await page.mouse.up(); await wait(900) }
const mode = () => page.locator('[data-testid="helmet-viewer"]').first().getAttribute('data-mode')
const await3d = async () => { for (let i = 0; i < 60; i++) { if ((await mode()) === '3d') return true; await wait(500) } console.log('viewer never reached 3d, mode =', await mode()); return false }
const sel = async (id) => { await clickEl(`[data-testid="helmet-card-${id}"] button[aria-label^="Show"]`); await wait(600); await await3d(); await wait(1500) }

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
await ctab('helmets'); await scrollTo('[data-testid="helmet-shop"]', 60)
await await3d(); await wait(600); await shot('00a-viewer-idle-auto-rotate-start-FIXTURE.png'); await wait(12000); await shot('00b-viewer-idle-auto-rotate-12s-later-FIXTURE.png')
await clickEl('[data-testid="helmet-view-hero"]'); await wait(1500); await shot('01-viewer-three-quarter-rookie-FIXTURE.png')
await drag(-160, 0); await shot('02-viewer-dragged-left-FIXTURE.png')
await drag(-220, -30); await shot('03-viewer-dragged-further-FIXTURE.png')
await drag(0, 70); await shot('04-viewer-from-above-FIXTURE.png')
await clickEl('[data-testid="helmet-view-side"]'); await wait(1600); await shot('05-viewer-side-preset-FIXTURE.png')
await clickEl('[data-testid="helmet-view-rear"]'); await wait(1600); await shot('06-viewer-rear-preset-FIXTURE.png')
const b = await canvasBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, -300); await wait(120) } await wait(1200); await shot('07-viewer-zoomed-in-FIXTURE.png')
await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2); await wait(1800); await shot('08-viewer-double-click-reset-FIXTURE.png')
await sel('hl-club'); await shot('09-viewer-club-gunmetal-FIXTURE.png')
await sel('hl-national'); await shot('10-viewer-national-green-FIXTURE.png')
await sel('hl-pro'); await shot('11-viewer-pro-locked-FIXTURE.png')
await sel('hl-elite'); await shot('12-viewer-elite-locked-FIXTURE.png')
await sel('hl-champion'); await clickEl('[data-testid="helmet-view-rear"]'); await wait(1800); await shot('13-viewer-champion-locked-rear-clear-FIXTURE.png')
await clickEl('[data-testid="helmet-view-hero"]'); await wait(1800); await shot('14-viewer-champion-locked-three-quarter-FIXTURE.png')
await scrollTo('[data-testid="helmet-card-hl-rookie"]', 90); await shot('15-helmet-cards-stills-FIXTURE.png')

// photo helmets retired: legacy purchase → migration refund
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = E.tx(S.st, -1800, 'purchase', 'Full-face helmet — black (FIXTURE legacy purchase)', 'h-halo')
  st = { ...st, wardrobe: [...st.wardrobe, 'h-halo'], avatar: { ...st.avatar, helmet: 'h-halo' } }
  st = E.retirePhotoHelmets(st)
  S.save(st)
})
await wait(800); await clear()
await ctab('driver'); await shot('16-driver-and-kit-no-photo-helmets-FIXTURE.png')
await page.locator('[data-testid="racewear-helmets-note"]').first().evaluate((el) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - 120 }).catch(() => {})
await wait(500)
const tabs = await page.evaluate(() => [...document.querySelectorAll('button,[role=tab]')].map((e) => e.textContent.trim()).filter((t) => /helmets|suit|gloves|boots/i.test(t)).slice(0, 12)); console.log('tabs', tabs)
await ctab('ledger'); await shot('17-ledger-photo-helmet-refund-FIXTURE.png')
await ctab('about'); await page.evaluate(() => { const t = [...document.querySelectorAll('*')].find((e) => /Wikimedia|Commons/.test(e.textContent) && e.children.length < 3); if (t) t.scrollIntoView({ block: 'center' }) }); await wait(700); await shot('18-about-credits-no-helmet-photos.png')
// attributes rounded
await ctab('driver'); await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  S.save({ ...S.st, stats: { ...S.st.stats, races: 12, cleanRaces: 8, wins: 2, podiums: 5 } })
}); await wait(800); await ctab('driver')
await page.evaluate(() => { const t = [...document.querySelectorAll('*')].find((e) => /^pace$/i.test(e.textContent.trim()) && e.children.length === 0); if (t) t.scrollIntoView({ block: 'center' }) }); await wait(600); await shot('19-attributes-rounded-FIXTURE.png')
const attrs = await page.evaluate(() => document.body.innerText.match(/\d+\.\d{3,}/g)); console.log('long decimals on driver page:', attrs)

// reduced motion
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true } }) })
await ctab('helmets'); await scrollTo('[data-testid="helmet-shop"]', 60); await await3d(); await wait(1500)
const r1 = await page.evaluate(() => document.querySelector('[data-testid="helmet-viewer"]').getAttribute('data-reduced'))
await clickEl('[data-testid="helmet-view-side"]'); await wait(250); await shot('20-viewer-reduced-motion-side-snap-FIXTURE.png'); console.log('reduced flag', r1)
await app.close()
