// v1.5.42 Collectibles Room 3D viewer check (BUILT app, software GL, FIXTURE career data). Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1600x1000x24" node scripts/screenshots-collectibles-1542.mjs
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-1.5.42'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots1542-'))
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 90 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro', wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ driverName: 'Liam', careerTutorial: 'skipped', voice: { nudges: false, enabled: false, menuNarration: false } }))
const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[console.' + m.type() + ']', m.text().slice(0, 400)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
const Wd = 1440, H = 900
await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(w, h); b.show() }, [Wd, H]); await page.setViewportSize({ width: Wd, height: H })
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(3500)
const wait = (ms) => page.waitForTimeout(ms)
const clickEl = (sel) => page.locator(sel).first().evaluate((el) => el.click())
await page.locator('[data-narrate-key="menu.career"]').first().evaluate((el) => el.click()); await wait(2200)
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500)
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = { ...S.st, tryout: undefined } // FIXTURE: skip the sponsor try-out
  st = E.tx(st, 90000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  S.save(st)
})
await wait(1200)
await page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
if (await page.locator('[data-testid="tutorial-skip"]').count()) { await clickEl('[data-testid="tutorial-skip"]'); await wait(800) }
await page.evaluate(() => { window.__apexCareerTab('collectibles'); window.__apexCareer.setState({ unlockQueue: [], celebration: null }) }); await wait(2600)
const fetchRes = await page.evaluate(async () => { try { const r = await fetch('apexcollectible://models/collectible_funko-senna.glb'); const b = await r.arrayBuffer(); return r.status + ' ' + b.byteLength } catch (e) { return 'ERR ' + e.message } })
console.log('renderer fetch apexcollectible:', fetchRes)
await page.screenshot({ path: join(outDir, 'collectibles-room-locked-FIXTURE.png') })
const first = await page.locator('[data-testid^="collectible-preview-"]').first().getAttribute('data-testid')
console.log('clicking', first)
await clickEl('[data-testid^="collectible-preview-"]')
for (let i = 0; i < 180; i++) {
  const s = await page.evaluate(() => { const v = document.querySelector('[data-testid="collectible-inspector"] [data-testid="trophy-viewer"]'); if (!v) return 'no viewer'; const c = v.querySelector('canvas'); return 'mode=' + v.getAttribute('data-mode') + ' detail=' + v.getAttribute('data-detail') + ' canvas=' + (c ? c.width + 'x' + c.height : 'none') })
  if (i % 10 === 0) console.log('t=' + (i / 2) + 's', s)
  if (/mode=3d detail=full/.test(s) || /mode=still/.test(s)) { console.log('final', s); break }
  await wait(500)
}
await wait(2500)
await page.screenshot({ path: join(outDir, 'collectible-co-senna-locked-silhouette-FIXTURE.png') })
await page.keyboard.press('Escape'); await wait(1000)
// FIXTURE: mark all ten collectibles earned so every textured full-detail GLB is loaded and checked
const ids = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="collectible-card-"]')].map((e) => e.getAttribute('data-testid').replace('collectible-card-', '')))
await page.evaluate((ids) => { const S = window.__apexCareer.getState(); const at = new Date().toISOString(); S.save({ ...S.st, unlocked: [...S.st.unlocked.filter((u) => !ids.includes(u.id)), ...ids.map((id) => ({ id, at }))] }); window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }) }, ids)
await wait(1500)
await page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null })); await wait(800)
await page.screenshot({ path: join(outDir, 'collectibles-room-all-earned-FIXTURE.png') })
const results = []
for (const id of ids) {
  await page.locator('[data-testid="collectible-card-' + id + '"]').first().evaluate((el) => el.click()); await wait(500)
  if (!(await page.locator('[data-testid="collectible-inspector"]').count())) { await page.locator('[data-testid="collectible-card-' + id + '"] button').first().evaluate((el) => el.click()).catch(() => {}); await wait(500) }
  let st = ''
  for (let i = 0; i < 240; i++) { st = await page.evaluate(() => { const v = document.querySelector('[data-testid="collectible-inspector"] [data-testid="trophy-viewer"]'); return v ? 'mode=' + v.getAttribute('data-mode') + ' detail=' + v.getAttribute('data-detail') : 'no viewer' }); if (/detail=full|mode=still/.test(st)) break; await wait(500) }
  await wait(2000)
  await page.screenshot({ path: join(outDir, 'collectible-' + id + '-earned-FIXTURE.png') })
  results.push(id + ': ' + st); console.log(id + ': ' + st)
  await page.keyboard.press('Escape'); await wait(900)
}
console.log('ALL_FULL', results.every((r) => /mode=3d detail=full/.test(r)))
await app.close()
