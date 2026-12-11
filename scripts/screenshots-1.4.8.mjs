// v1.4.8 screenshots: tabbed, animated Dashboard and the "More Driver Data Needed" empty state (BUILT app, temp data dirs).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-1.4.8.mjs
// DATA: run A = a brand-new profile with NO sessions at all (a true empty state; only the profile name is a FIXTURE).
//       run B = FIXTURE sessions from scripts/gen-fixture-sessions-148.ts: the app's own physics simulator, 5 Assetto Corsa sessions at Monza over 13 days
//       plus 1 iRacing session at Brands Hatch Indy, stored as ordinary non-demo records. Nothing in run B was driven by Liam.
// Window 1280×1000 for the empty states (so the action button shows), 1280×720 for the rest; software GL (SwiftShader), so animation frames are slower than on a real GPU.
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-1.4.8'); mkdirSync(outDir, { recursive: true })
const day = 86400000
let shots = 0
function makeProfile(withSessions) {
  const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots148-'))
  writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 20 * day).toISOString(), onboarded: true, name: 'FIXTURE Driver', nickname: 'Fixture', initials: 'FD', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac', 'acc'], level: 'semipro',
    wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
  writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ driverName: 'Fixture', voice: { nudges: false, enabled: false, menuNarration: false } }))
  if (withSessions) {
    const gen = join(dataDir, 'gen-fixture.cjs')
    execFileSync('npx', ['rolldown', join(root, 'scripts', 'gen-fixture-sessions-148.ts'), '--platform', 'node', '--format', 'cjs', '-o', gen], { cwd: root, stdio: 'ignore' })
    execFileSync(process.execPath, [gen, dataDir], { stdio: 'inherit' })
  }
  return dataDir
}
async function launch(dataDir, h = 720) {
  const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
  const page = await app.firstWindow()
  page.on('pageerror', (e) => console.log('[pageerror]', e.message))
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
  await page.waitForSelector('.sidebar', { timeout: 60000 })
  await app.evaluate(({ BrowserWindow }, h) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(1280, h); b.show() }, h)
  await page.setViewportSize({ width: 1280, height: h })
  await page.evaluate(() => { window.__apexMute = true })
  await page.waitForTimeout(3500)
  return { app, page }
}
const finish = async (app) => { await app.close() }
const mk = (app, page) => {
  const wait = (ms) => page.waitForTimeout(ms)
  const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(3500) }
  const tab = async (id, settle = 3200) => { await page.locator(`[data-testid="sim-tab-${id}"]`).first().evaluate((el) => el.click()); await wait(settle) }
  const shot = async (name) => { await page.mouse.move(5, 700); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name); if (process.env.STOP && ++shots >= +process.env.STOP) { await app.close(); process.exit(0) } }
  const info = () => page.evaluate(() => { const p = document.querySelector('[data-testid="dashboard-panel"]'); return p ? { tab: p.getAttribute('data-tab'), empty: p.getAttribute('data-empty'), heading: document.querySelector('[data-testid="dashboard-empty-heading"]')?.textContent ?? null } : null })
  return { wait, nav, tab, shot, info }
}

// ---------- A: brand-new profile, nothing recorded ----------
{
  const { app, page } = await launch(makeProfile(false), 1000); const { nav, tab, shot, info, wait } = mk(app, page)
  await nav('dashboard')
  console.log('A all', await info()); await shot('01-dashboard-all-sims-empty-more-driver-data-needed.png')
  await tab('ac'); console.log('A ac', await info()); await shot('02-dashboard-assetto-corsa-empty-launch-action.png')
  await tab('acc'); console.log('A acc', await info()); await shot('03-dashboard-acc-never-launched-empty-setup-action.png')
  await tab('iracing'); console.log('A iracing', await info()); await shot('04-dashboard-iracing-never-launched-empty-setup-action.png')
  await finish(app)
}
// ---------- B: FIXTURE sessions ----------
{
  const { app, page } = await launch(makeProfile(true)); const { nav, tab, shot, info, wait } = mk(app, page)
  await nav('dashboard')
  await wait(2500)
  console.log('B all', await info()); await shot('05-dashboard-all-sims-with-data-FIXTURE.png')
  await tab('ac', 3800); console.log('B ac', await info()); await shot('06-dashboard-assetto-corsa-with-data-FIXTURE.png')
  await page.evaluate(() => { const p = document.querySelector('.page'); p.scrollTop = p.scrollHeight }); await wait(1500); await shot('07-dashboard-assetto-corsa-lower-half-FIXTURE.png')
  await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 }); await wait(600)
  await tab('acc', 3500); console.log('B acc', await info()); await shot('08-dashboard-acc-never-launched-while-ac-has-data-FIXTURE.png')
  // mid-animation: switch tab and capture straight away (software GL, so the frame lands part-way through the entrance)
  await tab('ac', 0); await shot('09-dashboard-assetto-corsa-MID-ANIMATION-tab-change-FIXTURE.png')
  await wait(3500)
  // hover lift
  const card = page.locator('[data-testid="stat-best"]').first(); await card.hover(); await wait(700); await page.screenshot({ path: join(outDir, '10-dashboard-hover-lift-glow-FIXTURE.png'), timeout: 150000 }); console.log('saved hover')
  // reduced motion: values and layout are final immediately after the switch
  await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true } }) })
  await tab('all', 0); await wait(120); console.log('reduced-motion laps text at +120ms:', await page.locator('[data-testid="stat-laps-value"]').first().textContent())
  await shot('11-dashboard-all-sims-REDUCED-MOTION-120ms-after-tab-click-FIXTURE.png')
  await finish(app)
}
