// v1.3.0 screenshots of the BUILT app. Usage: npm run build && xvfb-run -a -s "-screen 0 1600x1300x24" node scripts/screenshots-1.3.mjs
// DATA DISCLOSURE: temp data dir, no demo data. challenges.json is SEEDED with two fixture passes (r1, r2; summary says FIXTURE)
// so the ladder shows passed/unlocked/locked states. The HUD and reward frames are driven by the renderer's fixture hook
// (only exposed when APEX_SCREENSHOT=1); fixture attempts are labelled FIXTURE in the UI and are never saved.
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'screenshots-1.3'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots13-'))
const day = 86400000
writeFileSync(join(dataDir, '.seeded'), '1')
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 64 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac', 'acc'], rig: { input: 'wheel', loadCell: false, screens: 'single' }, disciplines: ['gt'], experience: 'none', level: 'casual', goals: [] }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ driverName: 'Liam', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false, coachVoice: false } }))
const at = (d) => new Date(Date.now() - d * day).toISOString()
writeFileSync(join(dataDir, 'challenges.json'), JSON.stringify({ version: 1, attempts: [], targets: {}, badges: [], grandfatheredMonth: 3, active: null, xp: 200,
  passes: {
    'r1-first-clean': { at: at(6), attemptId: 'fixture-seed-1', target: { lap: null, total: null }, weatherVerified: false, summary: 'FIXTURE seed' },
    'r2-national-pace': { at: at(2), attemptId: 'fixture-seed-2', target: { lap: 87.45, total: null }, weatherVerified: false, summary: 'FIXTURE seed' }
  } }))
const fixture = JSON.parse(readFileSync(join(root, 'scripts/fixtures/fixture_ac_brands_indy.json'), 'utf8'))

const launch = () => electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
let app = await launch()
let page = await app.firstWindow()
await page.waitForSelector('.sidebar', { timeout: 30000 })
await page.evaluate((s) => window.apex.sessions.save(s), fixture)
await app.close()
app = await launch()
page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text()) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setContentSize(1560, 1180); w.show(); w.focus() })
await page.setViewportSize({ width: 1560, height: 1180 }).catch(() => {})
await page.waitForTimeout(2500)
const nav = async (label) => { await page.locator('.nav-item', { hasText: label }).first().evaluate((el) => el.click()); await page.waitForTimeout(2800) }
const shot = async (name) => { await page.mouse.move(5, 1170); await page.waitForTimeout(400); await page.screenshot({ path: join(outDir, name) }); console.log('saved', name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await page.waitForTimeout(1200) }

// 1. hub
await nav('Challenges')
await page.waitForTimeout(2000)
await shot('challenges-hub.png')
// 2. stage detail (Rookie r6 Monza ten)
await page.locator('[data-narrate^="Monza ten."]').first().evaluate((el) => el.click())
await page.waitForTimeout(1800)
await scrollTo('[data-narrate^="Monza ten."]', 40)
await page.waitForTimeout(1500)
await shot('challenges-stage-detail.png')
// 3. live attempt HUD — FIXTURE laps on Bronze "Monza GT4 ten": 6 laps, lap 3 invalid (resets the run)
const t = await page.evaluate(() => window.__apexChallenges.getState().st.targets['b2-monza-gt4-ten'])
console.log('b2 target', JSON.stringify(t?.total), JSON.stringify(t?.formula))
const per = t?.total ? t.total / 10 / 1.01 : 126
await page.evaluate((per) => {
  const times = [per + 1.9, per + 0.6, per + 0.3, per - 0.2, per + 0.1, per - 0.4, per + 0.2]
  window.__apexChallenges.getState().fixture('b2-monza-gt4-ten', times.map((time, i) => ({ time, valid: i !== 2, maxWheelsOut: i === 2 ? 3 : 0 })))
}, per)
await page.waitForTimeout(2500)
await shot('challenge-live-hud-FIXTURE.png')
// 4. reward celebration frame (FIXTURE)
await page.evaluate((per) => { window.__apexChallenges.getState().fixture('b2-monza-gt4-ten', Array.from({ length: 10 }, (_, i) => ({ time: per - 0.3 + (i % 3) * 0.2 })), true) }, per)
await page.waitForTimeout(2600)
await shot('challenge-reward-FIXTURE.png')
await page.evaluate(() => { const s = window.__apexChallenges.getState(); s.dismiss(); window.__apexChallenges.setState({ st: { ...s.st, active: null, attempts: s.st.attempts.filter((a) => !a.fixture) }, evalNow: null }) })
await page.waitForTimeout(800)
// 5. programme test (month 3: one lap of Monza)
await nav('Programme')
await page.waitForTimeout(1500)
await scrollTo('[data-narrate="Take the month 3 test"]', 520)
await shot('programme-month-test.png')
await app.close()
