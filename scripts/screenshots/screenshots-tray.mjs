// Tray-mode screenshots (BUILT app under Xvfb, FIXTURE AC via the tray harness). Everything with a race in it is FIXTURE: no real AC ran.
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-tray.mjs
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { start, openPage, nav, fixtureSpec, raceOutFixture, windows, waitWindows, root } from './lib-tray.mjs'

const out = join(root, 'screenshots-tray'); mkdirSync(out, { recursive: true })
const { app, harnessDir } = await start()
const page = await openPage(app)
await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(1280, 720) })
await page.setViewportSize({ width: 1280, height: 720 })
await page.waitForTimeout(3000)
const shot = async (pg, name) => { await pg.mouse.move(5, 700); await pg.waitForTimeout(500); await pg.screenshot({ path: join(out, name) }); console.log('saved', name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await page.waitForTimeout(900) }

// 1. Settings card (real UI, real defaults: both ON)
await nav(page, 'settings')
await scrollTo('[data-testid="settings-tray-mode"]', 90)
await shot(page, '01-settings-career-performance-tray-defaults-on.png')
await page.locator('[data-testid="settings-tray-mode"]').screenshot({ path: join(out, '02-settings-tray-card-closeup.png') }); console.log('saved 02')
// 2. both toggled off (each applies on click and persists)
await page.locator('[data-testid="settings-tray-mode"] [data-narrate^="Reopen when the race finishes"]').first().click(); await page.waitForTimeout(400)
await page.locator('[data-testid="settings-tray-mode"] [data-narrate^="Minimise to tray during races"]').first().click(); await page.waitForTimeout(600)
await page.locator('[data-testid="settings-tray-mode"]').screenshot({ path: join(out, '03-settings-tray-card-both-off.png') }); console.log('saved 03')
const saved = await page.evaluate(() => window.apex.settings.get().then((s) => ({ trayDuringRaces: s.trayDuringRaces, trayReopen: s.trayReopen })))
console.log('persisted settings', JSON.stringify(saved))
await page.locator('[data-testid="settings-tray-mode"] [data-narrate^="Minimise to tray during races"]').first().click()
await page.locator('[data-testid="settings-tray-mode"] [data-narrate^="Reopen when the race finishes"]').first().click(); await page.waitForTimeout(500)

// 3. race hand-off: tray menu + light window + reopen on the results screen
await nav(page, 'career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()).catch(() => {})
await page.waitForTimeout(2500)
await page.evaluate(() => { window.__apexCareerTab('weekend'); window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null, acLaunch: { tagId: 'harness-shot', label: 'FIXTURE race · Magione', method: 'cm', roundId: 'FIXTURE-round', kind: 'race', at: new Date().toISOString() } }) })
await page.waitForTimeout(1500)
await page.evaluate((spec) => window.apex.ac.launch(spec), fixtureSpec('weekend', 'harness-shot', 'FIXTURE race · Magione'))
await waitWindows(app, 0, 20000)
await new Promise((r) => setTimeout(r, 2500))

// the real tray menu (built from the same template the tray uses), popped up natively and grabbed from the X display
const grab = async (name, crop) => {
  const png = join(out, name)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'x11grab', '-video_size', '1920x1200', '-i', process.env.DISPLAY, '-frames:v', '1', ...(crop ? ['-vf', `crop=${crop}`] : []), png])
  console.log('saved', name)
}
await app.evaluate(({ BrowserWindow }) => {
  const m = globalThis.__apexTrayMenu
  const host = new BrowserWindow({ x: 40, y: 40, width: 420, height: 160, frame: false, show: true, backgroundColor: '#1b1d26' })
  host.loadURL('data:text/html,<body style="margin:0;background:%231b1d26;color:%23aab0bf;font:12px sans-serif;padding:10px">FIXTURE host window for the native tray menu (the system tray icon itself cannot be shown under Xvfb)</body>')
  host.once('ready-to-show', () => { host.focus(); m.popup({ window: host, x: 24, y: 40 }) })
  globalThis.__trayHost = host
})
await new Promise((r) => setTimeout(r, 2500))
await grab('04-tray-menu-native-popup-Show-status-Quit.png', '520:260:20:20')
await app.evaluate(() => { globalThis.__trayHost?.destroy() })
await new Promise((r) => setTimeout(r, 800))

// light window (Show Apex Coach mid-race)
await app.evaluate(() => globalThis.__apexRaceTray.onShow())
await waitWindows(app, 1, 20000)
const peek = await app.firstWindow(); await peek.waitForSelector('[data-testid="race-peek"]', { timeout: 30000 }); await peek.waitForTimeout(3000)
await peek.screenshot({ path: join(out, '05-light-window-race-in-progress-FIXTURE.png') }); console.log('saved 05')
await peek.locator('[data-testid="race-peek-close"]').click(); await waitWindows(app, 0, 20000)

// race ends → window comes back on the results (Race weekend) screen
writeFileSync(join(harnessDir, 'finish.json'), JSON.stringify({ mode: 'result', raceOut: raceOutFixture() }))
await waitWindows(app, 1, 40000)
const back = await app.firstWindow(); await back.waitForSelector('.sidebar', { timeout: 60000 }); await back.waitForTimeout(4000)
await back.setViewportSize({ width: 1280, height: 720 }).catch(() => {})
await shot(back, '06-reopened-on-saved-career-screen-FIXTURE.png')
console.log('windows', JSON.stringify(await windows(app)))
await app.close()
