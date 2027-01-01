// v1.1.1 screenshots of the BUILT app. Usage: npm run build && xvfb-run -a -s "-screen 0 1600x1000x24" node scripts/screenshots-1.1.1.mjs
// Uses a GENERATED AMS2-style install root (engine folders + Pakfiles/TRACKS with a few .bff files) and a
// cached library containing the bad v1.1 entries (AUDIO, GUI, …) to show the purge.
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'screenshots-1.1.1'); mkdirSync(outDir, { recursive: true })
const ams = mkdtempSync(join(tmpdir(), 'apex-ams2-'))
for (const d of ['Audio', 'GUI', 'Languages', 'Movies', 'Pakfiles', 'Pakfiles.x64', 'Render', 'Resources', 'Settings', 'Support', 'TextureOverrides', 'TOCFiles', 'UserData', 'Vehicles', 'x64']) mkdirSync(join(ams, d), { recursive: true })
const t = join(ams, 'Pakfiles', 'TRACKS'); mkdirSync(t, { recursive: true })
for (const f of ['BrandsHatch_GP.bff', 'BrandsHatch_GP_Physics.bff', 'BrandsHatch_Indy.bff', 'BrandsHatch_Indy_Physics.bff', 'WIN_BrandsHatch_GP.bff', 'Interlagos_GP.bff', 'Interlagos_GP_Physics.bff', 'Silverstone_GP.bff', 'Silverstone_GP_Physics.bff', 'Spa_Francorchamps.bff', 'Spa_Francorchamps_Physics.bff', 'Monza.bff', 'Monza_Physics.bff', 'Oulton_Park_International.bff', 'Oulton_Park_International_Physics.bff', 'FixtureModTrack.bff', 'FixtureModTrack_Physics.bff']) writeFileSync(join(t, f), 'x')

const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots111-'))
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 44 * 86400000).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ams2', 'acc'], rig: { input: 'wheel', loadCell: true, screens: 'single' }, disciplines: ['gt'], experience: 'none', level: 'semipro', goals: [] }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ams2', path: ams }], driverName: 'Liam', voice: { nudges: false } }))
const bad = ['Audio', 'GUI', 'Languages', 'Movies', 'Pakfiles', 'Pakfiles.x64', 'Render', 'Resources', 'Settings', 'Support', 'TextureOverrides', 'TOCFiles', 'UserData', 'Vehicles', 'X64']
writeFileSync(join(dataDir, 'tracklib.json'), JSON.stringify({ entries: bad.map((n) => ({ key: `ams2:${n.toLowerCase()}`, sim: 'ams2', name: n.toUpperCase(), folder: n, source: 'scanned', aliases: [n] })), reports: [], scannedAt: new Date().toISOString() }))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
await page.setViewportSize({ width: 1560, height: 1180 }).catch(() => {})
await page.waitForSelector('.sidebar', { timeout: 30000 })
await page.waitForTimeout(2500)
const nav = async (label) => { await page.locator('.nav-item', { hasText: label }).first().click(); await page.waitForTimeout(2200) }

await nav('Track Library')
await page.locator('button', { hasText: 'Rescan' }).first().click().catch(() => {})
await page.waitForTimeout(4000)
await page.locator('.tabs .tab', { hasText: 'Automobilista 2' }).first().click()
// no search: show the AMS2 list as Liam sees it
await page.waitForTimeout(1500)
await page.mouse.move(5, 990)
await page.screenshot({ path: join(outDir, 'track-library-ams2.png') })
const lib = await page.evaluate(() => window.apex.tracks.list())
const amsE = lib.entries.filter((e) => e.sim === 'ams2')
console.log('ams2 entries', amsE.length, 'on disk', amsE.filter((e) => e.pakFile).map((e) => e.layout), 'engine-named', amsE.filter((e) => /^(audio|gui|pakfiles|vehicles|x64)$/i.test(e.folder ?? '')).length)

await nav('Settings')
await page.locator('.page').evaluate((el) => { const b = document.querySelector('[data-narrate="Narrator voice"]'); el.scrollTop += b.getBoundingClientRect().bottom - (window.innerHeight - 40) })
await page.waitForTimeout(800)
await page.locator('[data-narrate="Narrator voice"]').first().click()
console.log('listbox', await page.locator('[role=listbox]').count())
await page.waitForTimeout(1200)
const card = page.locator('.card', { has: page.locator('[data-narrate="Narrator voice"]') }).first()
await page.mouse.move(5, 990)
await page.screenshot({ path: join(outDir, 'voice-dropdown.png') })
await app.close()
