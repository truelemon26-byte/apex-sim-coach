// v1.5.3 Free Roam screenshots (BUILT app, temp data dir, temp Documents).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-free-roam.mjs
// DATA: the map is Horizon Life's REAL Nevada Roads (preview.png, outline.png, ui_track.json, traffic.json and map.ini copied from Liam's laptop
// into FREEROAM_META, default /workspace/freeroam-work/meta). The 1.5 GB kn5 models are NOT copied: tiny FIXTURE stand-in kn5 files carry only the AC_PIT_n
// node names the real scan found (27 north, 87 south) so the layout scanner sees the same "no start, no timing, no AB" evidence. Career, car and the
// 2REAL / HRL apps are FIXTURE (stand-ins, not the licensed originals); miles are a FIXTURE seed. No AC ran.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-free-roam'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shotsfr-'))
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
const META = process.env.FREEROAM_META ?? '/workspace/freeroam-work/meta'
const NEV = join(acDir, 'content', 'tracks', 'horizon_life_nevada_roads')
for (const lay of ['north_nevada', 'south_nevada']) {
  mkdirSync(join(NEV, 'ui', lay), { recursive: true }); mkdirSync(join(NEV, lay, 'data'), { recursive: true }); mkdirSync(join(NEV, lay, 'ai'), { recursive: true })
  for (const f of ['preview.png', 'outline.png', 'ui_track.json']) cpSync(join(META, 'ui', lay, f), join(NEV, 'ui', lay, f))
  for (const f of ['traffic.json', 'map.ini', 'surfaces.ini']) cpSync(join(META, lay, 'data', f), join(NEV, lay, 'data', f))
  cpSync(join(META, lay, 'map.png'), join(NEV, lay, 'map.png'))
  cpSync(join(META, `models_${lay}.ini`), join(NEV, `models_${lay}.ini`))
  const pits = lay === 'north_nevada' ? 27 : 87
  writeFileSync(join(NEV, lay === 'north_nevada' ? 'pit_north.kn5' : 'pit_south.kn5'), Buffer.from('FIXTURE stand-in kn5 ' + Array.from({ length: pits }, (_, i) => `AC_PIT_${i}`).join(' ')))
}
const installFixtureHrl = () => { mkdirSync(join(acDir, 'apps', 'lua', 'HRL_Lods_Protect_V2'), { recursive: true }); writeFileSync(join(acDir, 'apps', 'lua', 'HRL_Lods_Protect_V2', 'manifest.ini'), '[ABOUT]\nNAME=HRL LOD & Patreon activation (FIXTURE stand-in)\nVERSION=2.2.0\n'); writeFileSync(join(acDir, 'apps', 'lua', 'HRL_Lods_Protect_V2', 'HRL_Lods_Protect_V2.lua'), '-- FIXTURE\n') }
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


// 1 · career: FIXTURE credits, a garage and the Abarth; no season needed for Free Roam
await nav('career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500); await clear()
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = { ...S.st, tryout: undefined }
  st = E.tx(st, 160000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  st = { ...st, gridSize: { teams: 6, drivers: 12, clubman: 12, source: 'manual', at: new Date().toISOString(), maxAi: 30 } }
  S.save(st)
})
await wait(1500); await clear()
await page.evaluate(() => window.__apexApp.getState().refreshLibrary(true)); await wait(4000)
console.log('layouts', await page.evaluate(() => window.__apexApp.getState().library.entries.filter((e) => e.folder === 'horizon_life_nevada_roads').map((e) => `${e.layout} ${e.lengthM} pits=${e.pitboxes} traffic=${e.trafficRoute} markers=${JSON.stringify(e.routeMarkers)}`)))
await ctab('freeroam'); await wait(1500)
await shot('01-free-roam-nevada-roads-real-preview.png')
await scrollTo('[data-testid="fr-verdict"]', 400); await shot('02-why-this-is-free-roam-and-credit.png')
await scrollTo('[data-testid="fr-brief"]', 100); await shot('03-this-drive-traffic-and-hrl-app-absent.png')
// traffic levels
await page.locator('.tab', { hasText: 'Busy' }).first().evaluate((el) => el.click()).catch(() => {}); await wait(700); await shot('04-traffic-busy-plan.png')
// HRL app present (FIXTURE stand-in)
installFixtureHrl(); await ctab('hub'); await ctab('freeroam'); await wait(1200); await scrollTo('[data-testid="fr-hrl"]', 300); await shot('05-hrl-app-installed-still-not-needed.png')
// other layout (south, 87 spawn points)
await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 }); await wait(300)
await scrollTo('[data-testid="fr-layouts"]', 200); await page.locator('[data-testid="fr-layout"]').nth(1).evaluate((el) => el.click()); await wait(1200); await shot('06-second-layout-selected.png')
// seeded miles (FIXTURE)
await page.evaluate(() => { const S = window.__apexCareer.getState(); const uid = S.st.cars[0].uid; S.save({ ...S.st, freeRoam: { ...(S.st.freeRoam ?? { marks: {} }), marks: S.st.freeRoam?.marks ?? {}, stats: { metres: 61200, sessions: 3, perMap: { 'ac:horizon_life_nevada_roads:south_nevada': { metres: 61200, sessions: 3, lastAt: new Date().toISOString() } }, perCar: { [uid]: 61200 }, awarded: ['fr-25'] } } }) }); await wait(1200)
await scrollTo('[data-testid="fr-stats"]', 120); await shot('07-miles-driven-FIXTURE-seed.png')
// no traffic: switched off in Settings
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, freeRoamTraffic: false } }) }); await wait(700)
await scrollTo('[data-testid="fr-brief"]', 100); await shot('08-traffic-switched-off-in-settings.png')
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, freeRoamTraffic: true } }) }); await wait(400)
// empty states
await page.evaluate(() => { const A = window.__apexApp; A.setState({ library: { ...A.getState().library, entries: A.getState().library.entries.filter((e) => e.folder !== 'horizon_life_nevada_roads') } }) }); await wait(1000)
await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 }); await wait(300); await shot('09-no-open-map-installed-next-step.png')
await page.evaluate(() => window.__apexApp.getState().refreshLibrary(true)); await wait(3500)
// settings + reduced motion + about
await nav('settings'); await scrollTo('[data-testid="settings-free-roam"]', 60); await shot('10-settings-career-free-roam.png')
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true } }) }); await wait(500)
await nav('career'); await ctab('freeroam'); await wait(1200); await shot('11-reduced-motion-free-roam.png')
await ctab('about'); await scrollTo('[data-testid="free-roam-credits-about"]', 80).catch(() => {}); await shot('12-about-credits-horizon-life.png')
await app.close()
console.log('done')
