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
const outDir = process.env.OUT ?? join(root, 'screenshots-1.5.9'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots159-'))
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
const dMode = () => page.locator('[data-testid="driver-viewer"]').first().getAttribute('data-mode')
const await3dDriver = async () => { for (let i = 0; i < 80; i++) { if ((await dMode()) === '3d') return true; await wait(500) } console.log('driver viewer never reached 3d, mode =', await dMode()); return false }
const dCanvas = async () => page.locator('[data-testid="driver-viewer"] canvas').first().boundingBox()
const dDrag = async (dx) => { const b = await dCanvas(); if (!b) return; const x = b.x + b.width / 2, y = b.y + b.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y, { steps: 12 }); await page.mouse.up(); await wait(900) }
const skipTour = async () => { if (await page.locator('[data-testid="tutorial-skip"]').count()) { await clickEl('[data-testid="tutorial-skip"]'); await wait(800) } }
const tabBtn = (label) => page.locator('button', { hasText: new RegExp('^' + label + '$') }).first().evaluate((el) => el.click())
const wear = (o) => page.evaluate((o) => { const S = window.__apexCareer.getState(); let st = S.st; const ids = [o.suit, o.gloves, o.boots].filter(Boolean); st = { ...st, wardrobe: [...new Set([...st.wardrobe, ...ids])], avatar: { ...st.avatar, ...(o.suit ? { suit: o.suit } : {}), ...(o.gloves ? { gloves: o.gloves } : {}), ...(o.boots ? { boots: o.boots } : {}) }, helmets: o.helmet ? { owned: [...new Set([...st.helmets.owned, o.helmet])], equipped: o.helmet } : st.helmets }; S.save(st) }, o)
const anim = async (clip, ms) => { if (await page.locator('[data-testid="driver-anim-' + clip + '"]').count()) { await clickEl('[data-testid="driver-anim-' + clip + '"]') } else console.log('no anim button', clip); await wait(ms) }
const helmet = async (on) => { const b = page.locator('[data-testid="driver-helmet-toggle"]').first(); if (!(await b.count())) { console.log('no helmet toggle'); return } const p = (await b.getAttribute('aria-pressed')) === 'true'; if (p !== on) { await b.evaluate((el) => el.click()); await wait(2500) } }
const viewShot = async (name) => { await page.evaluate(() => { const v = document.querySelector('[data-testid="driver-viewer"]'); if (v) v.scrollIntoView({ block: 'center' }) }); await wait(600); await page.screenshot({ path: join(outDir, name) }); shots++; console.log('shot', name) }
const pageShot = async (name, sel, off = 90) => { if (sel) { const n = await page.locator(sel).count(); if (!n) console.log('MISSING', sel); else await scrollTo(sel, off) } await page.screenshot({ path: join(outDir, name) }); shots++; console.log('shot', name) }

await nav('career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500); await clear(); await wait(600)
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = { ...S.st, tryout: undefined } // FIXTURE: skip the sponsor try-out
  st = E.tx(st, 400000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = { ...st, garage: { ...st.garage, slots: 4 } }
  st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-mito'))
  st = { ...st, licences: [...new Set([...st.licences, 'novice', 'club', 'national'])] }
  S.save(st)
})
await wait(1200); await clear(); await skipTour()
await ctab('hub'); await wait(1200); await skipTour(); await ctab('driver'); await wait(2000)
await await3dDriver(); await wait(2500)
await helmet(true); await anim('Idle', 2500); await viewShot('01-starter-kit-helmet-on-idle.png')
await helmet(false); await anim('Idle', 2500); await viewShot('02-starter-kit-helmet-off-idle.png')
await anim('Wave_One_Hand', 1600); await viewShot('03-starter-kit-helmet-off-wave-one-hand.png')
await helmet(true); await anim('Big_Heart_Gesture', 2400); await viewShot('04-starter-kit-helmet-on-big-heart.png')
await wear({ suit: 's-purple-sparco', gloves: 'g-trueforce', boots: 'b-purple-sparco', helmet: 'hl-claw' }); await wait(4500); await helmet(true); await anim('Idle', 2000); await viewShot('05-purple-sparco-overalls-trueforce-gloves-purple-boots-claw-helmet.png')
await anim('Wave_One_Hand', 1600); await viewShot('06-purple-sparco-kit-wave.png')
await wear({ suit: 's-martini-gt', gloves: 'g-trueforce', boots: 'b-purple-sparco', helmet: 'hl-crimson' }); await wait(4500); await helmet(false); await anim('Idle', 2000); await viewShot('07-martini-gt-overalls-trueforce-gloves-purple-boots-helmet-off.png')
await wear({ suit: 's-sparco-black', gloves: 'g-trueforce', boots: 'b-purple-sparco', helmet: 'hl-redshadow' }); await wait(4500); await helmet(true); await anim('Big_Heart_Gesture', 2400); await viewShot('08-sparco-black-overalls-trueforce-big-heart.png')
await dDrag(-200); await viewShot('09-sparco-black-rear-view.png'); await dDrag(-200)
await wear({ suit: 's-white-suit', gloves: 'g-white-suit', boots: 'b-white-suit' }); await wait(3000)
await tabBtn('Overalls'); await wait(1500)
await pageShot('10-shop-overalls-tab.png', '[data-testid="racewear-suit"]', 70)
if (await page.locator('[data-testid^="wear-locked-"][data-testid*="renault"]').count()) await pageShot('11-shop-overalls-renault-locked-legends-button.png', '[data-testid^="wear-locked-"][data-testid*="renault"]', 260)
await tabBtn('Gloves'); await wait(1500); await pageShot('12-shop-gloves-tab.png', '[data-testid="racewear-gloves"]', 70)
await tabBtn('Boots'); await wait(1500); await pageShot('13-shop-boots-tab.png', '[data-testid="racewear-boots"]', 70)
await tabBtn('Helmets'); await wait(1500); await pageShot('14-shop-helmets-tab-reference.png', '[data-testid="racewear-helmets"]', 70)
// Garage engine bay
await ctab('garage'); await wait(2000)
await page.locator('button', { hasText: 'Engine bay (3D)' }).first().evaluate((el) => el.click()); await wait(1500)
for (let i = 0; i < 90; i++) { const s = await page.locator('[data-testid="engine-viewer"]').first().getAttribute('data-state').catch(() => null); if (s && s !== 'loading') { console.log('engine viewer', s); break } await wait(1000) }
await wait(2000)
if (await page.locator('[data-testid="preview-turbo"]').count()) await clickEl('[data-testid="preview-turbo"]'); else console.log('no preview-turbo')
await wait(1500)
await pageShot('15-garage-engine-bay-turbo-selected-green-preview.png', '[data-testid="engine-bay"]', 70)
console.log('preview bars', await page.locator('[data-testid^="stat-preview-bar-"]').count(), await page.locator('[data-testid^="stat-preview-delta-"]').allTextContents())
await page.locator('[data-testid="engine-stats"]').first().screenshot({ path: join(outDir, '16-garage-performance-card-green-preview-closeup.png') })
if (await page.locator('[data-testid="preview-head"]').count()) { await clickEl('[data-testid="preview-turbo"]'); await clickEl('[data-testid="preview-head"]'); await wait(1200); await page.locator('[data-testid="engine-stats"]').first().screenshot({ path: join(outDir, '17-garage-performance-card-heads-preview-topspeed.png') }) }
// Season clubs
await ctab('season'); await wait(2500)
await page.evaluate(() => { const d = document.querySelector('[data-testid="maker-clubs"]'); if (d) d.open = true }); await wait(800)
await pageShot('18-season-manufacturer-clubs.png', '[data-testid="maker-clubs"]', 70)
await pageShot('19-season-manufacturer-clubs-alfa-eligible.png', '[data-testid="club-club-alfa-romeo"]', 200)
// Settings
await nav('settings'); await wait(1500)
await pageShot('20-settings-narrator-elevenlabs-only.png', '[data-testid="narration-eleven-only"]', 120)
await pageShot('21-settings-elevenlabs-card.png', '[data-testid="settings-elevenlabs"]', 90)
console.log('shots', shots)
await app.close()
