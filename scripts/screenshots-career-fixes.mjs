// Screenshots for the race-session / career UI fixes. Career, credits and the open map are FIXTURE.
// The car picture is the fixture install's own skin preview (a real JPEG in the fixture tree), not drawn art.
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1440x900x24" node scripts/screenshots-career-fixes.mjs
import { _electron as electron } from 'playwright'
import { cpSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { mkdtempSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-career-fixes')
mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots-fixes-'))
const acDir = join(dataDir, 'ac-content-FIXTURE')
cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
writeFileSync(join(acDir, 'acs.exe'), 'FIXTURE')
const openMap = join(acDir, 'content', 'tracks', 'fixture_open_map', 'ui')
mkdirSync(openMap, { recursive: true })
cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE', 'content', 'tracks', 'magione', 'ui', 'preview.png'), join(openMap, 'preview.png'))
writeFileSync(join(openMap, 'ui_track.json'), JSON.stringify({
  name: 'FIXTURE Open Map',
  length: '12000m',
  description: 'FIXTURE free roam open map for a screenshot. Not a real circuit.',
  tags: ['FIXTURE', 'free roam'],
  author: 'FIXTURE'
}))
const xdg = join(dataDir, 'xdg')
mkdirSync(xdg, { recursive: true })
writeFileSync(join(xdg, 'user-dirs.dirs'), `XDG_DOCUMENTS_DIR="${join(dataDir, 'Documents')}"\n`)
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro', wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({
  trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', careerTutorial: 'skipped', careerAutosave: false,
  programmeStart: new Date(Date.now() - 60 * day).toISOString(), reducedMotion: false,
  careerPracticeMin: 25, careerQualifyingMin: 25,
  voice: { nudges: false, enabled: false, menuNarration: false, coachVoice: false }
}))

const app = await electron.launch({
  args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  env: { ...process.env, XDG_CONFIG_HOME: xdg, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' }
})
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 400)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(1440, 900); b.show() })
await page.setViewportSize({ width: 1440, height: 900 })
await page.evaluate(() => { window.__apexMute = true })
const wait = (ms) => page.waitForTimeout(ms)
await wait(2500)
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(1600); await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 }) }
const label = () => page.evaluate(() => {
  document.querySelectorAll('[data-testid="vo-subtitle"]').forEach((n) => n.remove())
  let el = document.getElementById('fx-label')
  if (!el) {
    el = document.createElement('div'); el.id = 'fx-label'; el.textContent = 'FIXTURE'
    el.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:99999;background:#ff2d55;color:#fff;font:800 13px/1 Inter,sans-serif;letter-spacing:.2em;padding:6px 12px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.45)'
    document.body.appendChild(el)
  }
})
const shot = async (name) => {
  await page.mouse.move(8, 8)
  await label(); await wait(250)
  await page.screenshot({ path: join(outDir, name), timeout: 150000 })
  console.log('saved', name)
}
const clear = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
const ctab = async (t) => { await page.evaluate((t) => { window.__apexCareerTab(t); window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }); const p = document.querySelector('.page'); if (p) p.scrollTop = 0 }, t); await wait(1200) }

await nav('career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click())
await wait(2000); await clear()
await page.evaluate(async () => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = { ...S.st, tryout: undefined }
  st = E.tx(st, 80000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup')
  st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  S.save(st)
  await window.__apexApp.getState().refreshCars(true)
  await window.__apexApp.getState().refreshLibrary(true)
})
await wait(2500)
const scanned = await page.evaluate(() => window.__apexApp.getState().carLibrary.cars.filter((c) => c.sim === 'ac').map((c) => c.id))
console.log('scanned cars', scanned)
const maps = await page.evaluate(() => window.__apexApp.getState().library.entries.filter((e) => e.sim === 'ac').map((e) => `${e.folder}|${e.key}|ai=${e.aiLine}`))
console.log('tracks', maps.slice(0, 8))
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState(), A = window.__apexApp.getState()
  const open = A.library.entries.find((e) => e.folder === 'fixture_open_map')
  if (!open) return
  const fr = E.freeRoamOf(S.st)
  S.save({ ...S.st, freeRoam: { ...fr, marks: { ...fr.marks, [open.key]: 'free-roam' } } })
})
await ctab('freeroam'); await wait(1500)
const hero = await page.locator('[data-testid="fr-car-hero"] img').count()
console.log('car hero images', hero, await page.locator('[data-testid="fr-car-hero"]').innerText().catch(() => ''))
await shot('01-free-roam-car-image-FIXTURE.png')
await page.locator('[data-testid="car-bio"]').scrollIntoViewIfNeeded().catch(() => {})
await wait(1400)
const bioText = await page.locator('[data-testid="car-bio"]').innerText().catch(() => 'missing')
console.log('car bio', bioText.slice(0, 400))
await shot('11-free-roam-car-bio-FIXTURE.png')
await ctab('garage'); await wait(800)
await shot('07-garage-car-preview-FIXTURE.png')
await ctab('dealer'); await wait(800)
await shot('08-dealership-car-preview-FIXTURE.png')
await ctab('driver'); await wait(800)
await page.locator('[data-testid="driver-car"]').scrollIntoViewIfNeeded().catch(() => {})
await wait(400)
await shot('09-driver-car-preview-FIXTURE.png')

await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 })
await wait(300)
await page.evaluate(() => {
  const S = window.__apexSoundtrack
  S.setState({ track: { id: 'midnight-velocity', title: 'Midnight Velocity', album: 'Tarmac Theory', genre: 'Modern Trap', durationS: 163, art: 'webm' }, playing: true, startedSeq: 1 })
})
await wait(700)
await shot('02-career-topbar-soundtrack-FIXTURE.png')
await page.evaluate(() => {
  const S = window.__apexSoundtrack
  S.setState({ track: { id: 'born-for-the-street', title: 'Born For The Street', album: 'No Brakes', genre: 'Not stated', durationS: 180, artist: 'Street Kings', art: 'cover', cover: 'street-kings-no-brakes' }, playing: true, startedSeq: 2 })
})
await wait(1400)
await shot('02b-soundtrack-widget-born-for-the-street-FIXTURE.png')
await page.evaluate(() => {
  const S = window.__apexSoundtrack
  S.setState({ track: { id: 'aim-higher', title: 'Aim Higher', album: 'Podium Dreams', genre: 'Not stated', durationS: 195, artist: 'The Circuit', art: 'cover', cover: 'aim-higher__podium-dreams' }, playing: true, startedSeq: 3 })
})
await wait(800)
await shot('02c-soundtrack-widget-aim-higher-FIXTURE.png')

await page.evaluate(() => window.__apexSoundtrack.setState({ playing: false }))
await ctab('trophyroom'); await wait(800)
await shot('03-trophy-room-centred-FIXTURE.png')
await page.locator('[data-testid="room-item-tr-title"]').first().evaluate((el) => el.click())
await wait(800)
let mode = 'missing'
for (let i = 0; i < 50; i++) {
  mode = await page.locator('[data-testid="trophy-viewer"]').getAttribute('data-mode').catch(() => 'missing')
  const canvas = await page.locator('[data-testid="trophy-viewer"] canvas').count()
  if (mode === '3d' || (mode === 'still' && i > 8)) { console.log('trophy viewer', mode, 'canvas', canvas); break }
  await wait(400)
}
console.log('trophy viewer mode', mode)
await wait(mode === '3d' ? 1500 : 400)
await shot('04-trophy-3d-view-FIXTURE.png')
await page.locator('[data-testid="trophy-view-side"]').evaluate((el) => el.click()).catch(() => {})
await wait(600)
await shot('05-trophy-3d-side-view-FIXTURE.png')

await nav('settings')
await page.locator('[data-testid="settings-career-sessions"]').first().evaluate((el) => { const pg = document.querySelector('.page'); if (pg) pg.scrollTop += el.getBoundingClientRect().top - 80 })
await wait(600)
await shot('06-settings-career-session-lengths-FIXTURE.png')
await page.locator('[data-testid="career-settings-nav"] button[data-section="audio"]').evaluate((el) => el.click())
await wait(700)
await page.locator('[data-testid="settings-voiceover"]').scrollIntoViewIfNeeded()
await wait(400)
await shot('10-settings-career-audio-FIXTURE.png')

await app.close()
console.log('done', outDir)
