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
const outDir = process.env.OUT ?? join(root, 'screenshots-1.5.10'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots1510-'))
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
// ── v1.5.10 ZOOMED-IN close-ups of the live DriverViewer (camera + freeze-frame hooks exist only in screenshot mode)
const V = '[data-testid="driver-viewer"]'
const cam = (o) => page.evaluate((o) => window.__apexDriverCam(o), o)
const freeze = (clip, t) => page.evaluate(([c, t]) => window.__apexDriverFreeze(c, t), [clip, t])
const info = () => page.evaluate(() => window.__apexDriverInfo())
const close = async (name, o, clip = 'Idle', t = 1.0) => { await bigView(); await freeze(clip, t); if (process.env.HIDE) for (const n of process.env.HIDE.split(',')) await page.evaluate((n) => window.__apexDriverSetVisible?.(n, false), n); await cam(o); await wait(900); await page.locator(V).first().screenshot({ path: join(outDir, name) }); shots++; console.log('shot', name, JSON.stringify(await info())) }
const unequip = (slots) => page.evaluate((slots) => { const S = window.__apexCareer.getState(); const av = { ...S.st.avatar }; for (const s of slots) delete av[s]; S.save({ ...S.st, avatar: av }) }, slots)
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null
const run = async (tag, fn) => { if (!ONLY || ONLY.test(tag)) await fn() }
const TORSO = { target: [0, 1.22, 0], dist: 1.55, az: 0, el: 4 }, TORSO_Q = { target: [0, 1.22, 0], dist: 1.6, az: 35, el: 6 }
const HEAD_S = { target: [0, 1.5, 0], dist: 1.25, az: 15, el: 2 }, HEAD_F = { target: [0, 1.5, 0], dist: 1.25, az: 90, el: 2 }
const LEGS = { target: [0, 0.35, 0], dist: 1.5, az: 20, el: 8 }, HANDS = { target: [0.28, 0.88, 0], dist: 0.9, az: 30, el: 5 }
const FULL = { target: [0, 0.92, 0], dist: 4.2, az: 25, el: 4 }
await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 })
// pin the live viewer big (540x720) on top of the page so every close-up has real pixels to judge
const bigView = () => page.evaluate(() => { const v = document.querySelector('[data-testid="driver-viewer"]'); if (v) { if (!window.__shotSaved) { window.__shotSaved = []; for (let p = v; p && p !== document.body; p = p.parentElement) window.__shotSaved.push([p, p.getAttribute('style')]); for (const o of v.querySelectorAll('canvas')) window.__shotSaved.push([o, o.getAttribute('style')]) } for (let p = v.parentElement; p && p !== document.body; p = p.parentElement) { p.style.transform = 'none'; p.style.overflow = 'visible'; p.style.contain = 'none'; p.style.filter = 'none'; p.style.willChange = 'auto'; p.style.isolation = 'auto' } for (let c = v; c && c !== document.body; c = c.parentElement) for (const sib of c.parentElement ? c.parentElement.children : []) if (sib !== c && !sib.contains(v)) { sib.dataset.shotHidden = '1'; sib.style.visibility = 'hidden' } v.style.cssText += ';position:fixed;left:0;top:0;width:640px;height:720px;z-index:9999;aspect-ratio:auto;max-width:none;max-height:none;margin:0;transform:none'; for (const o of v.querySelectorAll('canvas')) { o.style.width = '100%'; o.style.height = '100%' } } document.querySelectorAll('.page [data-testid^="racewear-"], [data-testid="attire-prototype"]').forEach((e) => { e.style.visibility = 'hidden' }); window.dispatchEvent(new Event('resize')) })
await bigView(); await wait(800)
await run('starter', async () => {
  await helmet(false)
  await close('01-starter-torso-collar-arms-closeup.png', TORSO)
  await close('02-starter-torso-quarter-closeup.png', TORSO_Q)
  await close('03-starter-torso-big-heart-closeup.png', TORSO_Q, 'Big_Heart_Gesture', 2.4)
  await close('04-starter-legs-boots-closeup.png', LEGS)
  await close('05-starter-hand-glove-closeup.png', HANDS)
  await close('05b-starter-raised-arms-closeup.png', TORSO, 'Cheer_with_Both_Hands_Up', 0.9)
  await close('06-starter-full.png', FULL)
})
await run('none', async () => {
  await unequip(['suit', 'gloves', 'boots']); await wait(5000)
  await close('07-nothing-equipped-full.png', FULL)
  await close('08-nothing-equipped-torso-closeup.png', TORSO_Q)
  await wear({ suit: 's-white-suit', gloves: 'g-white-suit', boots: 'b-white-suit' }); await wait(5000)
})
await run('helmet', async () => {
  for (const h of (process.env.HELMETS ?? 'hl-rookie,hl-club,hl-crimson,hl-national,hl-claw,hl-iridium,hl-spectrum,hl-pro,hl-redshadow,hl-elite,hl-champion').split(',')) {
    await wear({ helmet: h }); await wait(4000); await helmet(true); await wait(1500)
    await close('10-helmet-' + h + '-side-closeup.png', HEAD_S)
    await close('11-helmet-' + h + '-front-closeup.png', HEAD_F)
  }
  await helmet(false)
})
await run('swap', async () => {
  const kits = (process.env.KITS ?? 's-sparco-black:g-trueforce:b-purple-sparco,s-purple-sparco:g-trueforce:b-purple-sparco,s-martini-gt:g-ferrari-red:b-renault-blue,s-sodi-kart:g-white-suit:b-purple-sparco,s-yokohama-teal:g-renault-blue:b-white-suit').split(',')
  for (const k of kits) {
    const [suit, gloves, boots] = k.split(':'); await wear({ suit, gloves, boots }); await wait(6000)
    await close('20-' + suit + '-front-closeup.png', TORSO)
    await close('21-' + suit + '-side-closeup.png', { ...TORSO, az: 80 })
    await close('22-' + suit + '-emote-closeup.png', TORSO_Q, 'Big_Heart_Gesture', 2.4)
    await close('23-' + suit + '-legs-boots-closeup.png', LEGS)
    await close('24-' + suit + '-full.png', FULL, 'Cheer_with_Both_Hands_Up', 0.9)
  }
})
await run('shop', async () => {
  await page.evaluate(() => { for (const [el, st] of window.__shotSaved ?? []) { if (st === null) el.removeAttribute('style'); else el.setAttribute('style', st) } window.__shotSaved = null; document.querySelectorAll('[data-shot-hidden]').forEach((e) => { e.style.visibility = ''; delete e.dataset.shotHidden }); document.querySelectorAll('[style*="visibility: hidden"]').forEach((e) => { e.style.visibility = '' }); window.dispatchEvent(new Event('resize')) }); await wait(2500)
  await wear({ suit: 's-white-suit', gloves: 'g-white-suit', boots: 'b-white-suit' }); await wait(2000)
  for (const t of ['Overalls', 'Gloves', 'Boots', 'Helmets']) { await tabBtn(t); await wait(1800); await pageShot('30-shop-' + t.toLowerCase() + '.png', '[data-testid="racewear-' + ({ Overalls: 'suit', Gloves: 'gloves', Boots: 'boots', Helmets: 'helmets' })[t] + '"]', 70) }
})
console.log('shots', shots)
await app.close()
