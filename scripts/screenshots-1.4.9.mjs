// v1.4.9 screenshots: Liam's Meshy 3D drivers in Career (default white suit, Renault unlock via a Legends challenge), drag-to-rotate, animation, racewear recolours, livery/Meshy helmets on the driver, modular attire swaps (BUILT app, temp data dir).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-1.4.9.mjs
// DATA: Career = FIXTURE credits and FIXTURE licences seeded through the screenshot hooks (nothing here was earned);
// AC content = a temp copy of scripts/fixtures/ac-content-FIXTURE. The 3D drivers/helmets are the real bundled GLBs rendered by software GL (SwiftShader). The Oulton Park Island lap that unlocks the Renault driver in shots 13+ is a FIXTURE session injected into the app store for the screenshot (not a real lap). Window 1280×720.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-1.4.9'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots149-'))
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
const shot = async (name) => { await page.evaluate(() => { const v = document.querySelector('[data-testid="driver-viewer"]'); if (v) { const r = v.getBoundingClientRect(); if (r.bottom > innerHeight || r.top < 0) v.scrollIntoView({ block: 'center' }) } }); await page.mouse.move(5, 700); await wait(500); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name); if (process.env.STOP && ++shots >= +process.env.STOP) { await app.close(); process.exit(0) } }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1000) }
const clear = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
const ctab = async (t, sel) => { await page.evaluate(([t, sel]) => { window.__apexCareerTab(t, sel); window.__apexCareer.setState({ unlockQueue: [], celebration: null }); document.querySelector('.page').scrollTop = 0 }, [t, sel]); await wait(2600) }




const clickEl = (sel) => page.locator(sel).first().evaluate((el) => el.click())
const dCanvas = async () => page.locator('[data-testid="driver-viewer"] canvas').first().boundingBox()
const dDrag = async (dx, dy, steps = 12) => { const b = await dCanvas(); const x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps }); await page.mouse.up(); await wait(900) }
const dMode = () => page.locator('[data-testid="driver-viewer"]').first().getAttribute('data-mode')
const await3dDriver = async () => { for (let i = 0; i < 80; i++) { if ((await dMode()) === '3d') return true; await wait(500) } console.log('driver viewer never reached 3d, mode =', await dMode()); return false }
const hMode = () => page.locator('[data-testid="helmet-viewer"]').first().getAttribute('data-mode')
const await3dHelmet = async () => { for (let i = 0; i < 60; i++) { if ((await hMode()) === '3d') return true; await wait(500) } return false }
const seed = (fn, arg) => page.evaluate(([f, a]) => { const E = window.__apexCareerEngine, S = window.__apexCareer.getState(); const st = new Function('E', 'st', 'a', f)(E, S.st, a); S.save(st) }, [fn.toString().replace(/^[^{]*{|}$/g, ''), arg ?? null])
const clip = () => page.locator('[data-testid="driver-clip"]').first().textContent()

await nav('career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500); await clear(); await wait(600)
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = S.st
  st = E.tx(st, 60000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  st = { ...st, licences: [...new Set([...st.licences, 'club', 'national'])] } // FIXTURE licences
  S.save(st)
})
await wait(1200); await clear()
await ctab('hub'); await wait(1500); await shot('01-hub-3d-driver-and-locked-renault-hint-FIXTURE.png')
await ctab('driver'); await await3dDriver(); await wait(1600); console.log('clip:', await clip()); await shot('02-driver-kit-3d-white-suit-greeting-wave-FIXTURE.png')
await wait(5000); console.log('clip:', await clip()); await shot('03-driver-settles-into-idle-loop-FIXTURE.png')
await dDrag(-150, 0); await shot('04-driver-dragged-to-rotate-FIXTURE.png')
await dDrag(-170, 0); await shot('05-driver-dragged-round-to-the-back-FIXTURE.png')
{ const b = await dCanvas(); await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.25); for (let i = 0; i < 5; i++) { await page.mouse.wheel(0, -250); await wait(120) } await wait(1200) }
await shot('06-driver-zoomed-on-helmet-FIXTURE.png')
{ const b = await dCanvas(); await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2); await wait(1200) }
// racewear recolours (FIXTURE purchases)
await page.evaluate(() => { const S = window.__apexCareer.getState(); let st = S.st; st = { ...st, wardrobe: [...new Set([...st.wardrobe, 's-red', 'g-white', 'b-red'])], avatar: { ...st.avatar, suit: 's-red', gloves: 'g-white', boots: 'b-red' } }; S.save(st) })
await wait(2500); await shot('07-racewear-red-suit-white-gloves-red-boots-recolour-FIXTURE.png')
await page.evaluate(() => { const S = window.__apexCareer.getState(); let st = S.st; st = { ...st, wardrobe: [...new Set([...st.wardrobe, 's-gold', 'g-clean', 'b-veteran'])], avatar: { ...st.avatar, suit: 's-gold', gloves: 'g-clean', boots: 'b-veteran' }, helmets: { owned: [...new Set([...st.helmets.owned, 'hl-champion', 'hl-iridium'])], equipped: 'hl-champion' } }; S.save(st) })
await wait(3500); await shot('08-yellow-kit-and-gold-leaf-livery-helmet-on-head-bone-FIXTURE.png')
await page.evaluate(() => { const S = window.__apexCareer.getState(); S.save({ ...S.st, helmets: { ...S.st.helmets, equipped: 'hl-iridium' } }) })
await wait(3500); await shot('09-meshy-iridium-charger-helmet-on-driver-FIXTURE.png')
await clickEl('[data-testid="driver-own-helmet"]'); await wait(2500); await shot('10-models-own-helmet-toggle-FIXTURE.png')
await clickEl('[data-testid="driver-own-helmet"]'); await wait(800)
await page.evaluate(() => { const S = window.__apexCareer.getState(); let st = S.st; st = { ...st, avatar: { ...st.avatar, suit: 's-basic', gloves: 'g-basic', boots: 'b-basic' }, helmets: { ...st.helmets, equipped: 'hl-rookie' } }; S.save(st) })
await wait(2500)
// attire swaps (bundled per-slot GLBs bound by bone name)
await clickEl('[data-testid="attire-gloves_white-suit.glb"]'); await wait(2500); await shot('11-attire-piece-white-gloves-bound-by-bone-name-FIXTURE.png')
const locked = await page.locator('[data-testid="attire-gloves_renault-blue.glb"]').first().isDisabled(); console.log('renault gloves locked before unlock:', locked)
await clickEl('[data-testid="attire-gloves-own"]'); await wait(800)
// Renault locked preview + link to its Legends card
await clickEl('[aria-label="Preview Blue Renault racer"]'); await await3dDriver(); await wait(2500); await shot('12-renault-driver-locked-preview-with-unlock-hint-FIXTURE.png')
await clickEl('[data-testid="legend-link-oulton-island-circuit-2003-present"]'); await wait(2500); await shot('13-legends-card-opened-from-unlock-hint-FIXTURE.png')
// FIXTURE lap at Oulton Park Island (AMS2), within 107 % of the Formula Renault 2.0 record → unlock
await page.evaluate(() => { const A = window.__apexApp; const s = A.getState(); A.setState({ sessions: [...s.sessions, { id: 'fixture-oulton-island', date: new Date().toISOString(), sim: 'ams2', track: 'oultonparkisland', car: 'FIXTURE Formula Trainer', type: 'practice', lapCount: 6, bestLap: 83.612, demo: false }] }) })
await nav('career'); await ctab('hub'); await wait(1500); await shot('14-hub-after-fixture-legends-lap-renault-unlocked-FIXTURE.png')
await ctab('driver'); await await3dDriver(); await wait(800)
await clickEl('[aria-label="Preview Blue Renault racer"]'); await await3dDriver(); await wait(900); console.log('clip:', await clip()); await shot('15-renault-unlocked-celebration-FIXTURE.png')
await clickEl('[data-testid="driver-use-renault-blue"]'); await wait(3000); await shot('16-renault-driver-in-use-with-livery-helmet-FIXTURE.png')
await clickEl('[data-testid="attire-suit_white-suit.glb"]'); await wait(3000); await shot('17-attire-white-suit-piece-on-renault-driver-FIXTURE.png')
await clickEl('[data-testid="attire-gloves_white-suit.glb"]'); await clickEl('[data-testid="attire-boots_white-suit.glb"]'); await wait(3000); await shot('18-attire-full-swap-suit-gloves-boots-FIXTURE.png')
await clickEl('[data-testid="attire-suit-own"]'); await clickEl('[data-testid="attire-gloves-own"]'); await clickEl('[data-testid="attire-boots-own"]'); await wait(800)
await clickEl('[aria-label="Preview Racing driver — white suit"]'); await wait(600); await clickEl('[data-testid="driver-use-white-suit"]'); await await3dDriver(); await wait(1000)
await clickEl('[data-testid="attire-boots_renault-blue.glb"]'); await clickEl('[data-testid="attire-gloves_renault-blue.glb"]'); await wait(3000); await shot('19-attire-renault-gloves-boots-on-white-driver-FIXTURE.png')
await clickEl('[data-testid="attire-gloves-own"]'); await clickEl('[data-testid="attire-boots-own"]')
// helmets shop with the 7th helmet
await ctab('helmets'); await clickEl('[data-testid="helmet-card-hl-iridium"] button[aria-label^="Show"]'); await wait(600); await await3dHelmet(); await wait(1500)
await page.locator('[data-testid="helmet-shop"]').first().evaluate((el) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - 60 }); await wait(800)
await shot('20-helmet-shop-iridium-charger-3d-FIXTURE.png')
await clickEl('[data-testid="helmet-view-side"]'); await wait(1600); await shot('21-iridium-charger-side-FIXTURE.png')
await page.locator('[data-testid="helmet-card-hl-rookie"]').first().evaluate((el) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - 90 }); await wait(900); await shot('22-helmet-cards-seven-FIXTURE.png')
// reduced motion
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true } }) })
await ctab('driver'); await await3dDriver(); await wait(1500)
console.log('reduced flag', await page.locator('[data-testid="driver-viewer"]').first().getAttribute('data-reduced'), 'clip:', await clip())
await shot('23-reduced-motion-static-pose-no-autoplay-FIXTURE.png')
await clickEl('[data-testid="driver-moment-celebrate"]'); await wait(1500); console.log('after celebrate click (reduced):', await clip()); await shot('24-reduced-motion-still-static-after-click-FIXTURE.png')
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: false } }) })
await ctab('about'); await page.evaluate(() => { const t = document.querySelector('[data-testid="credit-meshy"]'); if (t) t.scrollIntoView({ block: 'center' }) }); await wait(700); await shot('25-about-credits-meshy-models.png')
await app.close()
