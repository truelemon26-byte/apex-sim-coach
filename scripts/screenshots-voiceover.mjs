// v1.5.2 recorded narration screenshots (BUILT app, temp data dir). Real UI and the real recorded clips/subtitles.
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-voiceover.mjs
// DATA: the career is a fresh temp career; the try-out laps used for the result screen are FIXTURE (made up, labelled
// FIXTURE in the UI and in the file names). No AC ran. Window 1280×720.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-voiceover'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shotsvo-'))
const acDir = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
const xdg = join(dataDir, 'xdg'); mkdirSync(xdg, { recursive: true })
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro', wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
// generated (Kokoro/Piper) voice off so only the recorded clips play
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', careerTutorial: 'skipped', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, coachVoice: false, menuNarration: true, engine: 'system', volume: 0.8, rate: 1.2, kokoroVoice: 'bf_emma', piperVoice: 'en_GB-cori-high', pack: 'default', expressiveness: 'natural', reverb: 'off' } }))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], env: { ...process.env, XDG_CONFIG_HOME: xdg, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(1280, 720); b.show() })
await page.setViewportSize({ width: 1280, height: 720 })
const wait = (ms) => page.waitForTimeout(ms)
await wait(3000)
const sub = () => page.evaluate(() => document.querySelector('[data-testid="vo-subtitle"]')?.textContent ?? null)
const shot = async (name) => { await page.mouse.move(5, 700); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name, '| subtitle:', await sub()) }
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()) }
const waitSub = async (re) => { for (let i = 0; i < 40; i++) { const t = await sub(); if (t && re.test(t)) return t; await wait(100) } console.log('!! subtitle not seen for', re); return null }

// 1. Settings → Career · Audio card
await nav('settings'); await wait(2000)
await page.locator('[data-testid="settings-voiceover"]').first().evaluate((el) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - 70 })
await wait(1200); await shot('01-settings-career-audio-card.png')

// 2. Career start screen, narrated with subtitles (fresh career, no fixture data)
await nav('career'); await waitSub(/lock-up/); await wait(700)
await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 })
await shot('02-career-start-narration-subtitle.png')

// 3. Start a career → sponsor try-out gate narration
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click())
await page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null }))
await waitSub(/Five laps/); await wait(600)
await shot('03-try-out-intro-narration-subtitle.png')

// 4. FIXTURE try-out result → band line (FIXTURE laps, labelled)
await page.evaluate(async () => {
  const E = window.__apexCareerEngine, C = window.__apexCareer
  const L = (n, t, v = true) => ({ n, time: t, valid: v, timing: 'official', sessionId: 'FIXTURE', car: E.TRYOUT.model, sim: 'ac', fixture: true })
  let st = E.startTryout(C.getState().st, { id: 'tryout-FIXTURE', fixture: true })
  for (const l of [L(1, 94.412), L(2, 93.873), L(3, 94.205), L(4, 93.611), L(5, 93.744)]) st = E.addTryoutLap(st, l)
  const r = E.completeTryout(st, st.tryout.live.laps)
  await C.getState().save(r.state)
})
await waitSub(/try-out|pace|start|Outstanding/i); await wait(400)
await page.evaluate(() => { window.__apexCareerTab('tryout'); document.querySelector('.page').scrollTop = 0 })
await wait(500); await shot('04-try-out-result-narration-subtitle-FIXTURE.png')

// 5. reduced motion: subtitle appears without animation (FIXTURE result line replayed through the Settings test button)
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true } }) })
await nav('settings'); await wait(1500)
await page.locator('[data-testid="settings-voiceover"]').first().evaluate((el) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - 70 })
await page.locator('[data-testid="vo-test"]').first().evaluate((el) => el.click())
await waitSub(/Chequered/); await wait(300)
await shot('05-reduced-motion-test-line-subtitle.png')
await app.close()
