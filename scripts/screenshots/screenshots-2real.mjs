// v1.5.2 2REAL traffic integration screenshots (BUILT app, temp data dir, temp Documents).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-2real.mjs
// DATA: EVERYTHING here is FIXTURE. The AC folder is a temp copy of scripts/fixtures/ac-content-FIXTURE with an empty acs.exe,
// a stand-in "TrafficTool" app + traffic mode (the real 2REAL files are licensed for installation only and are NOT bundled),
// a FIXTURE street track with a traffic.json stand-in, and the career is seeded through the screenshot hooks. No AC ran.
// The real install on Liam's laptop is documented in docs/2REAL.md. Window 1280×720.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-2real'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots2real-'))
const acDir = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
const xdg = join(dataDir, 'xdg'); const docs = join(dataDir, 'Documents'); mkdirSync(xdg, { recursive: true })
writeFileSync(join(xdg, 'user-dirs.dirs'), `XDG_DOCUMENTS_DIR="${docs}"\n`)
mkdirSync(join(docs, 'Assetto Corsa', 'cfg', 'extension', 'state', 'lua', 'new_modes'), { recursive: true })
writeFileSync(join(docs, 'Assetto Corsa', 'cfg', 'extension', 'state', 'version.ini'), '[VERSION]\nBUILD=3465\n')
writeFileSync(join(docs, 'Assetto Corsa', 'cfg', 'extension', 'state', 'lua', 'new_modes', 'traffic__settings.ini'), '[SETTINGS]\nTRAFFIC_DENSITY=100\n')
// FIXTURE AC tree
writeFileSync(join(acDir, 'acs.exe'), 'FIXTURE'); writeFileSync(join(acDir, 'dwrite.dll'), 'FIXTURE'); mkdirSync(join(acDir, 'extension', 'lua'), { recursive: true })
const installFixture2real = () => {
  mkdirSync(join(acDir, 'apps', 'lua', 'TrafficTool'), { recursive: true })
  writeFileSync(join(acDir, 'apps', 'lua', 'TrafficTool', 'TrafficTool.lua'), '-- FIXTURE stand-in, not 2REAL code\n'); writeFileSync(join(acDir, 'apps', 'lua', 'TrafficTool', 'manifest.ini'), '[ABOUT]\nNAME=2REAL Traffic (FIXTURE stand-in)\nVERSION=2.2.1\n')
  mkdirSync(join(acDir, 'extension', 'lua', 'new-modes', 'traffic'), { recursive: true }); writeFileSync(join(acDir, 'extension', 'lua', 'new-modes', 'traffic', 'mode.lua'), "-- FIXTURE stand-in\nac.store('newmode.2REAL.traffic.active', 1)\n")
}
installFixture2real()
const track = (folder, name, tags, traffic) => {
  mkdirSync(join(acDir, 'content', 'tracks', folder, 'ui'), { recursive: true }); mkdirSync(join(acDir, 'content', 'tracks', folder, 'data'), { recursive: true })
  writeFileSync(join(acDir, 'content', 'tracks', folder, 'ui', 'ui_track.json'), JSON.stringify({ name, length: '5200m', pitboxes: 16, description: 'FIXTURE: screenshot content, not a real track.', tags, author: 'FIXTURE' }))
  if (traffic) writeFileSync(join(acDir, 'content', 'tracks', folder, 'data', 'traffic.json'), '[]')
}
track('town_road_FIXTURE', 'Town Road (FIXTURE)', ['street', 'road', 'FIXTURE'], true)
track('quiet_lanes_FIXTURE', 'Quiet Lanes (FIXTURE, no traffic route)', ['street', 'road', 'FIXTURE'], false)
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro', wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', careerTutorial: 'skipped', careerAutosave: false, programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false } }))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env: { ...process.env, XDG_CONFIG_HOME: xdg, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(1280, 720); b.show() }); await page.setViewportSize({ width: 1280, height: 720 })
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(3500)
const wait = (ms) => page.waitForTimeout(ms)
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(2200); await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 }) }
const shot = async (name) => { await page.mouse.move(5, 700); await wait(500); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1000) }
const clear = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
const ctab = async (t) => { await page.evaluate((t) => { window.__apexCareerTab(t); window.__apexCareer.setState({ unlockQueue: [], celebration: null }); document.querySelector('.page').scrollTop = 0 }, t); await wait(2200) }
const clickEl = (sel) => page.locator(sel).first().evaluate((el) => el.click())

// 1 · Settings card, FIXTURE install detected
await nav('settings'); await scrollTo('[data-testid="settings-two-real"]', 60); await shot('01-settings-2real-installed-FIXTURE.png')
await page.evaluate(() => { document.querySelector('[data-testid="settings-two-real"] details').open = true }); await wait(500); await scrollTo('[data-testid="settings-two-real"]', 60); await shot('02-settings-2real-credits-and-licence.png')

// 2 · FIXTURE career: a season on the street track with a traffic route, benchmark grid cap 20 AI cars
await nav('career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500); await clear()
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = S.st
  st = { ...st, tryout: undefined }
  st = E.tx(st, 160000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  const trackOf = (folder, name, type) => ({ key: `ac:${folder}:`, sim: 'ac', name, type, origin: 'mod', folder, lengthM: 5200, pitboxes: 16, country: 'GB' })
  const tracks = [trackOf('town_road_FIXTURE', 'Town Road (FIXTURE)', 'street'), trackOf('quiet_lanes_FIXTURE', 'Quiet Lanes (FIXTURE, no traffic route)', 'street'), trackOf('magione', 'Magione', 'club'), trackOf('ks_vallelunga', 'Vallelunga', 'club')]
  st = E.newSeason(st, { series: 'hothatch', car: S.cars().find((c) => c.id === 'hh-abarth500'), carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: new Date().toISOString().slice(0, 10) })
  st = { ...st, gridSize: { teams: 6, drivers: 12, clubman: 12, source: 'manual', at: new Date().toISOString(), maxAi: 20 } }
  st = E.enterRound(st, st.seasons[0].rounds[0].id, S.cars().find((c) => c.id === 'hh-abarth500'), 'semipro')
  S.save(st)
})
await wait(1500); await clear()
console.log('rounds', await page.evaluate(() => window.__apexCareer.getState().st.seasons[0].rounds.map((r) => `${r.index}:${r.track.name}:${r.track.type}`)))
await page.evaluate(() => { const s = window.__apexCareer.getState().st; for (const r of s.seasons[0].rounds) sessionStorage.setItem(`apex-intro-${r.id}`, '1') })
const setTrack = (i) => page.evaluate((i) => { const S = window.__apexCareer.getState(), st = S.st; const season = st.seasons[0]; const rounds = season.rounds.map((r, k) => (k === 0 ? { ...r, track: season.rounds[i].track } : r)); S.save({ ...st, gridSize: { ...st.gridSize, maxAi: 20 }, seasons: [{ ...season, rounds }, ...st.seasons.slice(1)] }) }, i)
await setTrack(3); await wait(1200)
await ctab('weekend'); await wait(1500)
await scrollTo('[data-testid="two-real-briefing"]', 120).catch(() => console.log('no briefing card')); await shot('03-briefing-2real-on-street-race-FIXTURE.png')
await page.evaluate(() => { const p = document.querySelector('.page'); p.scrollTop = 0 }); await wait(400)
const detail = await page.evaluate(() => document.querySelector('[data-testid="two-real-briefing"]')?.innerText); console.log('BRIEFING TEXT:\n' + detail)

// 3 · tight PC (benchmark leaves 14 AI slots, 11 rivals in this race) → capped density, no crash physics
await page.evaluate(() => { const S = window.__apexCareer.getState(); S.save({ ...S.st, gridSize: { ...S.st.gridSize, maxAi: 14 } }) }); await wait(1500); await ctab('weekend')
await scrollTo('[data-testid="two-real-briefing"]', 120).catch(() => {}); await shot('04-briefing-tight-pc-capped-FIXTURE.png')
// 4 · no traffic route on the layout, then a circuit
await setTrack(1); await wait(1500); await ctab('weekend'); await scrollTo('[data-testid="two-real-briefing"]', 120).catch(() => {}); await shot('05-briefing-no-traffic-route-FIXTURE.png')
await setTrack(2); await wait(1500); await ctab('weekend'); await scrollTo('[data-testid="two-real-briefing"]', 120).catch(() => {}); await shot('06-briefing-circuit-round-no-traffic-FIXTURE.png')
// 5 · switched off in Settings
await setTrack(3); await wait(800)
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, twoRealEnabled: false } }) }); await wait(600); await ctab('weekend'); await scrollTo('[data-testid="two-real-briefing"]', 120).catch(() => {}); await shot('07-briefing-switched-off-in-settings.png')
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, twoRealEnabled: true } }) }); await wait(400)
// 6 · reduced motion
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true } }) }); await wait(500)
await ctab('weekend'); await scrollTo('[data-testid="two-real-briefing"]', 120).catch(() => {}); await shot('08-reduced-motion-briefing-FIXTURE.png')
// 7 · About credits card
await ctab('about'); await scrollTo('[data-testid="two-real-credits-about"]', 80).catch(() => {}); await shot('09-about-2real-credit-and-licence.png')
await app.close()
console.log('settings files written:', existsSync(join(docs, 'Assetto Corsa', 'cfg', 'extension', 'state', 'lua', 'new_modes', 'traffic__settings.ini')) ? readFileSync(join(docs, 'Assetto Corsa', 'cfg', 'extension', 'state', 'lua', 'new_modes', 'traffic__settings.ini'), 'utf8') : 'none')
