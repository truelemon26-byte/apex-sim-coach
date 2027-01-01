// Race-attire baseline screenshots: Liam's Meshy helmets, overalls and gloves in Career (BUILT app, temp data dir).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-attire.mjs
// DATA: Career = FIXTURE credits and FIXTURE licences seeded through the screenshot hooks (nothing here was earned);
// AC content = a temp copy of scripts/fixtures/ac-content-FIXTURE. The 3D drivers/helmets are the real bundled GLBs rendered by software GL (SwiftShader). The Oulton Park Island lap that unlocks the Renault driver in shots 13+ is a FIXTURE session injected into the app store for the screenshot (not a real lap). Window 1280×720.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-attire'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shotsattire-'))
const acDir = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro',
  wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', careerTutorial: 'skipped', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false } }))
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
  st = { ...st, licences: [...new Set([...st.licences, 'novice', 'club', 'national'])] } // FIXTURE licences
  S.save(st)
})
await wait(1200); await clear()
if (await page.locator('[data-testid="tutorial-skip"]').count()) { await clickEl('[data-testid="tutorial-skip"]'); await wait(800) }
const own = (suit, gloves, helmet) => page.evaluate(([suit, gloves, helmet]) => { const S = window.__apexCareer.getState(); let st = S.st; st = { ...st, wardrobe: [...new Set([...st.wardrobe, suit, gloves].filter(Boolean))], avatar: { ...st.avatar, ...(suit ? { suit } : {}), ...(gloves ? { gloves } : {}) }, helmets: helmet ? { owned: [...new Set([...st.helmets.owned, helmet])], equipped: helmet } : st.helmets }; S.save(st) }, [suit, gloves, helmet])
const skipTour = async () => { if (await page.locator('[data-testid="tutorial-skip"]').count()) { await clickEl('[data-testid="tutorial-skip"]'); await wait(800) } }
const tabBtn = (label) => page.locator('button', { hasText: new RegExp(`^${label}$`) }).first().evaluate((el) => el.click())
await ctab('hub'); await wait(1500); await skipTour(); await ctab('driver'); await wait(2500); await page.screenshot({ path: '/tmp/dbg.png' }); console.log('viewer count', await page.locator('[data-testid="driver-viewer"]').count(), (await page.locator('.page').first().innerText()).slice(0, 200)); await await3dDriver(); await wait(2500)
await tabBtn('Race suits'); await wait(800)
await scrollTo('[data-testid="wear-s-sodi"]', 200); await shot('01-racewear-suits-shop-3d-pieces-and-locked-licence-gates-FIXTURE.png')
await page.evaluate(() => document.querySelector('.page').scrollTop = 0); await wait(500)
await own('s-sodi', null, null); await wait(3500); await shot('02-sodi-kart-overalls-on-3d-driver-FIXTURE.png')
await own('s-white-team', 'g-ferrari', null); await wait(3500); await shot('03-white-team-overalls-and-ferrari-gloves-FIXTURE.png')
await page.evaluate(() => { const S = window.__apexCareer.getState(); S.save({ ...S.st, licences: [...new Set([...S.st.licences, 'international'])] }); window.__apexCareer.setState({ unlockQueue: [], celebration: null }) })
await clear(); await own('s-petronas', null, 'hl-claw'); await wait(3500); await shot('04-petronas-works-overalls-with-purple-claw-helmet-FIXTURE.png')
await own('s-navy-team', 'g-ferrari', 'hl-redshadow'); await wait(3500); await shot('05-navy-team-overalls-ferrari-gloves-red-shadow-helmet-FIXTURE.png')
await dDrag(-170, 0); await shot('06-rear-view-navy-team-overalls-FIXTURE.png')
await dDrag(-170, 0)
await own('s-white-team', null, 'hl-spectrum'); await wait(3500); await shot('07-sponsor-spectrum-helmet-with-white-team-overalls-FIXTURE.png')
await own('s-sodi', null, 'hl-crimson'); await wait(3500); await shot('08-crimson-fury-helmet-with-sodi-overalls-FIXTURE.png')
await page.evaluate(() => { const S = window.__apexCareer.getState(); S.save({ ...S.st, avatar: { ...S.st.avatar, suit: 's-red', gloves: 'g-red' } , wardrobe: [...new Set([...S.st.wardrobe, 's-red', 'g-red'])] }) }); await wait(3000)
await scrollTo('[data-testid="attire-prototype"]', 120)
await clickEl('[data-testid="attire-suit_petronas-works.glb"]'); await wait(3200); await shot('09-try-on-petronas-piece-over-red-suit-recolours-by-mask-FIXTURE.png')
await clickEl('[data-testid="attire-suit-own"]'); await wait(1200); await shot('10-try-on-drivers-own-kit-FIXTURE.png')
await clickEl('[data-testid="attire-suit-equipped"]'); await wait(800)
await ctab('helmets'); await wait(1500)
await page.locator('[data-testid="helmet-card-hl-crimson"]').first().evaluate((el) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - 90 }); await wait(900); await shot('11-helmet-shop-eleven-helmets-crimson-fury-FIXTURE.png')
await page.locator('[data-testid="helmet-card-hl-redshadow"]').first().evaluate((el) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - 90 }); await wait(900); await shot('12-helmet-shop-red-shadow-locked-international-FIXTURE.png')
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true } }) })
await ctab('driver'); await await3dDriver(); await wait(2500); await shot('13-reduced-motion-static-pose-FIXTURE.png')
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: false } }) })
await ctab('about'); await page.evaluate(() => { const t = document.querySelector('[data-testid="attire-credits"]'); if (t) t.scrollIntoView({ block: 'start' }) }); await wait(700); await shot('14-about-race-attire-credits-and-personal-use-labels.png')
await app.close()
