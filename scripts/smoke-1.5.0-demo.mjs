// 1.5.0-demo smoke run of the BUILT app (out/) under xvfb: launches (NOT screenshot mode, so the soundtrack runs),
// visits every main screen and career tab, checks Settings → Career, the Demo build badge and the dashboard empty state,
// and fails on any renderer console error or page error. Temp data dir; no AC; nothing on a real PC is touched.
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1600x1000x24" node scripts/smoke-1.5.0-demo.mjs
import { _electron as electron } from 'playwright'
import { mkdtempSync, writeFileSync, mkdirSync, cpSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dataDir = mkdtempSync(join(tmpdir(), 'apex-smoke150-'))
const acDir = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
const xdg = join(dataDir, 'xdg'); mkdirSync(xdg, { recursive: true }); writeFileSync(join(xdg, 'user-dirs.dirs'), `XDG_DOCUMENTS_DIR="${join(dataDir, 'Documents')}"\n`)
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date().toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro', wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', careerTutorial: 'skipped', voice: { menuNarration: false, coachVoice: false, nudges: false } }))

const errors = []
const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'], env: { ...process.env, APEX_DATA_DIR: dataDir, XDG_CONFIG_HOME: xdg, APEX_SCREENSHOT: '' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message))
page.on('console', (m) => { if (m.type() === 'error') errors.push('[console] ' + m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
await page.waitForTimeout(3000)
const wait = (ms) => page.waitForTimeout(ms)
const results = { routes: {}, career: {} }
const routes = await page.locator('[data-narrate-key^="menu."]').evaluateAll((els) => [...new Set(els.map((e) => e.getAttribute('data-narrate-key').slice(5)))])
for (const r of routes) {
  await page.locator(`[data-narrate-key="menu.${r}"]`).first().evaluate((el) => el.click()); await wait(1500)
  const info = await page.evaluate(() => ({ len: (document.querySelector('.main')?.textContent ?? '').trim().length, boundary: !!document.querySelector('[data-testid="error-boundary"]') }))
  results.routes[r] = info
}
await page.locator('[data-narrate-key="menu.dashboard"]').first().evaluate((el) => el.click()); await wait(1500)
results.dashboardEmpty = await page.evaluate(() => (document.querySelector('.main')?.textContent ?? '').includes('More Driver Data Needed'))
await page.locator('[data-narrate-key="menu.settings"]').first().evaluate((el) => el.click()); await wait(1500)
results.settingsCareer = await page.evaluate(() => { const s = document.querySelector('[data-testid="settings-career"]'); return s ? [...s.querySelectorAll('[data-testid="career-settings-nav"] button')].map((b) => b.textContent) : null })
await page.locator('[data-narrate-key="menu.career"]').first().evaluate((el) => el.click()); await wait(2000)
results.careerCog = await page.evaluate(() => !!document.querySelector('[data-testid="career-settings-cog"]'))
for (const t of ['about', 'saves']) {
  await page.evaluate((t) => window.__apexCareerTab?.(t), t); await wait(1500)
  results.career[t] = await page.evaluate(() => ({ len: (document.querySelector('.main')?.textContent ?? '').trim().length, boundary: !!document.querySelector('[data-testid="error-boundary"]'), demo: (document.querySelector('.main')?.textContent ?? '').includes('Demo build'), music: (document.querySelector('.main')?.textContent ?? '').includes('Dj Ap3Xxx') }))
}
results.version = await app.evaluate(({ app }) => app.getVersion())
await wait(3000)
results.nowPlaying = await page.evaluate(() => { const n = document.querySelector('[data-testid="now-playing"]'); return n ? n.getAttribute('aria-label') : null })
results.errors = errors
console.log(JSON.stringify(results, null, 2))
await app.close()
const bad = Object.entries(results.routes).filter(([, v]) => v.boundary || v.len < 100)
process.exit(errors.length || bad.length || !results.dashboardEmpty || !results.settingsCareer ? 1 : 0)
