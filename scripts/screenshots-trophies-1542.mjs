// v1.5.42 podium 3D trophy + Trophy Room Lights Out check (BUILT app, software GL, FIXTURE career data).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1600x1000x24" node scripts/screenshots-trophies-1542.mjs
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-1.5.42'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots1542t-'))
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
  let st = { ...S.st, tryout: undefined }
  st = E.tx(st, 90000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  const tracks = E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && ['club', 'gp'].includes(t.type))
  st = E.newSeason(st, { series: 'hothatch', car: E.careerCarById('hh-abarth500'), carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  const s = st.seasons[0]
  const pos = [1, 2, 3]
  const rounds = s.rounds.map((r, i) => (i < 3 ? { ...r, status: 'done', result: { position: pos[i], points: [25, 18, 15][i], prize: 1000, bonuses: [], costs: 0, basis: 'ac-result' } } : r))
  st = { ...st, seasons: [{ ...s, rounds }], unlocked: [...(st.unlocked ?? []).filter((u) => u.id !== 'tr-first-race'), { id: 'tr-first-race', at: '2027-01-10T15:05:00Z' }] }
  S.save(st)
})
await wait(1500)
await page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
if (await page.locator('[data-testid="tutorial-skip"]').count()) { await clickEl('[data-testid="tutorial-skip"]'); await wait(800) }
for (const u of ['trophy_podium-1st', 'trophy_lights-out']) {
  console.log(u, await page.evaluate(async (u) => { const r = await fetch('apexaward://models/' + u + '.glb'); const b = await r.arrayBuffer(); return r.status + ' ' + b.byteLength }, u))
}
const viewerState = (scope) => page.evaluate((scope) => [...document.querySelectorAll(scope + ' [data-testid="trophy-viewer"]')].map((v) => 'mode=' + v.getAttribute('data-mode') + ' detail=' + v.getAttribute('data-detail') + ' canvas=' + (v.querySelector('canvas') ? 'yes' : 'no')).join(' | '), scope)
async function waitFull(scope, label) {
  let st = ''
  for (let i = 0; i < 240; i++) { st = await viewerState(scope); if (/mode=3d detail=full/.test(st) || /mode=still/.test(st)) break; await wait(500) }
  await wait(2500)
  console.log(label + ': ' + st); return st
}
// FIXTURE: dismiss any storyline chapter cards so they do not cover the Trophy Room
async function dismissStory() {
  for (let i = 0; i < 12; i++) {
    const btn = page.locator('button', { hasText: /^Continue$/ })
    if (!(await btn.count())) return
    await btn.first().evaluate((el) => el.click()).catch(() => {}); await wait(700)
  }
}
await dismissStory()
// Podium celebrations
await page.evaluate(() => { window.__apexHold = true })
for (const p of [1, 2, 3]) {
  await page.evaluate((p) => window.__apexCareer.setState({ unlockQueue: [], toast: null, celebration: { kind: 'podium', position: p, title: 'P' + p + ' — podium!', sub: 'Season 1 · FIXTURE result' } }), p)
  await wait(1500)
  await waitFull('[data-testid="podium-trophy"]', 'podium P' + p)
  const info = await page.evaluate(() => { const t = document.querySelector('[data-testid="podium-trophy"]'); return t ? t.getAttribute('data-place') + ' ' + t.getAttribute('data-model') + ' ' + t.querySelector('[data-testid="podium-trophy-name"]').textContent : 'no trophy' })
  console.log('podium trophy:', info)
  await page.screenshot({ path: join(outDir, 'podium-p' + p + '-3d-trophy-FIXTURE.png') })
  await page.evaluate(() => window.__apexCareer.setState({ celebration: null })); await wait(800)
}
await page.evaluate(() => { window.__apexHold = false })
// Trophy Room: achievements (Lights Out)
await page.evaluate(() => window.__apexCareerTab('trophyroom')); await wait(2000); await dismissStory(); await wait(2000)
await waitFull('[data-testid="trophy-room"]', 'trophy room stage')
await page.locator('[data-testid="room-item-tr-first-race"]').first().evaluate((el) => el.scrollIntoView({ block: 'center' })); await wait(1500)
await page.screenshot({ path: join(outDir, 'trophy-room-achievements-lights-out-FIXTURE.png') })
await clickEl('[data-testid="room-item-tr-first-race"]'); await wait(800)
await waitFull('[data-testid="trophy-inspector"]', 'Lights Out inspector')
console.log('inspector replica:', await page.evaluate(() => document.querySelector('[data-testid="inspector-replica"]')?.textContent))
await page.screenshot({ path: join(outDir, 'trophy-room-lights-out-inspector-FIXTURE.png') })
await page.keyboard.press('Escape'); await wait(900)
// Awards: podium shelf
await clickEl('[data-testid="room-tab-awards"]'); await wait(1500); await dismissStory(); await wait(1500)
await page.locator('[data-testid="room-shelf-podium"]').first().evaluate((el) => el.scrollIntoView({ block: 'center' })).catch(() => {})
await wait(1500)
console.log('podium shelf:', await page.evaluate(() => [...document.querySelectorAll('[data-testid^="room-item-aw-podium-"]')].map((e) => e.getAttribute('data-testid') + '=' + e.getAttribute('data-earned')).join(' ')))
await page.screenshot({ path: join(outDir, 'trophy-room-awards-podium-shelf-FIXTURE.png') })
await clickEl('[data-testid="room-item-aw-podium-1"]'); await wait(800)
await waitFull('[data-testid="trophy-inspector"]', '1st place podium inspector')
await page.screenshot({ path: join(outDir, 'trophy-room-podium-1st-inspector-FIXTURE.png') })
await app.close()
