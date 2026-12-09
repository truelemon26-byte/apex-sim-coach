// Captures real screenshots of the built app in demo mode.
// Usage: npm run build && xvfb-run -a -s "-screen 0 1600x1000x24" node scripts/screenshots.mjs
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'screenshots-final')
mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots-'))
const only = process.argv.slice(2)

const app = await electron.launch({
  args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'],
  env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' }
})
const page = await app.firstWindow()
page.on('console', (m) => { if (m.type() === 'error') console.log('[renderer]', m.text()) })
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
await page.setViewportSize({ width: 1560, height: 960 }).catch(() => {})
await page.waitForSelector('.sidebar', { timeout: 30000 })
await page.waitForTimeout(2500)

const nav = async (label) => { await page.locator('.nav-item', { hasText: label }).first().click(); await page.waitForTimeout(2200) }
const shot = async (name) => { if (only.length && !only.includes(name)) return; await page.mouse.move(5, 950); await page.waitForTimeout(300); await page.screenshot({ path: join(outDir, `${name}.png`) }); console.log('saved', name) }

await nav('Dashboard'); await page.waitForTimeout(1500); await shot('01-dashboard')
await nav('Lap Analysis'); await page.waitForTimeout(1500)
{ const box = await page.locator('.chart-wrap svg').nth(1).boundingBox(); if (box) { await page.mouse.move(box.x + box.width * 0.42, box.y + 60); await page.waitForTimeout(500) } }
if (!only.length || only.includes('02-lap-analysis')) { await page.screenshot({ path: join(outDir, '02-lap-analysis.png') }); console.log('saved 02-lap-analysis') }
await nav('Race Coach'); await page.waitForTimeout(1200); await shot('03-coach')
await page.locator('form input.input').fill('How do I go faster through Parabolica?')
await page.locator('form button[type=submit]').click(); await page.waitForTimeout(1200)
await page.locator('.page').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await page.waitForTimeout(800)
await shot('04-coach-chat')
await nav('12-Month Programme'); await page.waitForTimeout(1000); await shot('05-programme')
await nav('Sessions'); await shot('06-sessions')
await nav('Tips Library'); await shot('07-tips')
await nav('Goals & Planner'); await shot('08-goals')
await nav('Garage & Setup'); await shot('09-garage')
await page.locator('.tab', { hasText: 'FOV calculator' }).click(); await page.waitForTimeout(1200); await shot('10-fov')
await page.locator('.nav-item', { hasText: 'Settings' }).click(); await page.waitForTimeout(2000); await shot('11-settings')
await nav('Live Telemetry'); await shot('12-live-idle')
if (!only.length || only.includes('13-live-demo')) {
await page.locator('button', { hasText: 'Start demo' }).click()
await page.waitForTimeout(56000) // > one Brands Hatch lap so delta, best and callouts are populated
await shot('13-live-demo')
await page.locator('button', { hasText: 'Stop demo' }).click().catch(() => {})
}
await app.close()
console.log('done ->', outDir)
