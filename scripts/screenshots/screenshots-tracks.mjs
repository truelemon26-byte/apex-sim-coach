// Track packs, class rules and regional series screenshots (BUILT app, temp data dir).
// FIXTURE data: a fake AC folder (scripts/fixtures/ac-content-FIXTURE + real ui_track.json files from Liam's install in
// scripts/fixtures/track-packs-FIXTURE/installed, with placeholder models and AI lines) and small FIXTURE archives built
// from the real ui_track.json files of his UK packs with the bundled 7-Zip. No real track models are used.
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-tracks.mjs
import { _electron as electron } from 'playwright'
import { execFileSync } from 'node:child_process'
import { chmodSync, cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sevenBin from '7zip-bin'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const FX = join(root, 'scripts', 'fixtures', 'track-packs-FIXTURE')
const outDir = process.env.OUT ?? join(root, 'screenshots-tracks'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots-tracks-'))
const acDir = join(dataDir, 'ac-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
const tracksDir = join(acDir, 'content', 'tracks')
const z7 = sevenBin.path7za; try { chmodSync(z7, 0o755) } catch { /* */ }
const put = (p, body) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, body) }

// fake AC install: real ui_track.json + placeholder model + AI line (none for Drift Maps roads)
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])
for (const folder of readdirSync(join(FX, 'installed'))) {
  const src = join(FX, 'installed', folder)
  cpSync(src, join(tracksDir, folder), { recursive: true })
  put(join(tracksDir, folder, `${folder.replace(/\s+/g, '_')}.kn5`), 'FIXTURE placeholder model')
  if (folder.startsWith('dm_')) continue
  const uis = walk(join(src, 'ui')).filter((f) => f.endsWith('ui_track.json'))
  for (const ui of uis) { const layout = dirname(ui) === join(src, 'ui') ? '' : dirname(ui).split(/[\\/]/).pop(); put(join(tracksDir, folder, layout, 'ai', 'fast_lane.ai'), 'FIXTURE AI line') }
}

// FIXTURE packs in Desktop\Asseto\Tracks style folders, built with the bundled 7-Zip
const packsDir = join(dataDir, 'Asseto', 'Tracks')
const manifest = JSON.parse(readFileSync(join(FX, 'manifest.json'), 'utf8'))
for (const p of manifest.packs) {
  const stage = mkdtempSync(join(tmpdir(), 'apex-pack-src-'))
  const base = p.style === 'wrap' ? join(stage, 'content', 'tracks', p.folder) : join(stage, p.folder)
  if (p.folder === 's2s_a19_north_tyneside_a98e20e1') cpSync(join(tracksDir, p.folder), base, { recursive: true }) // identical to the installed copy, as on Liam's PC
  else {
    cpSync(join(FX, 'packs', p.folder), base, { recursive: true })
    put(join(base, p.folder === 'ks_highlands' ? '9lg.kn5' : `${p.folder}.kn5`), 'FIXTURE placeholder model ' + 'x'.repeat(200000))
    for (const L of p.layouts) {
      if (L) put(join(base, `models_${L}.ini`), '[MODEL_0]\nFILE=FIXTURE.kn5\n')
      if (!p.noAi) put(join(base, L ?? '', 'ai', 'fast_lane.ai'), 'FIXTURE AI line')
    }
  }
  if (p.style === 'wrap') put(join(stage, 'readme.txt'), 'FIXTURE pack readme')
  const out = join(packsDir, p.archive); mkdirSync(dirname(out), { recursive: true })
  execFileSync(z7, ['a', p.archive.endsWith('.7z') ? '-t7z' : '-tzip', out, '.'], { cwd: stage, stdio: 'ignore' })
}

const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro',
  wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], trackPackFolder: packsDir, careerTutorial: 'skipped', driverName: 'Liam', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false } }))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
const wait = (ms) => page.waitForTimeout(ms)
const label = () => page.evaluate(() => { if (document.getElementById('fixture-label')) return; const d = document.createElement('div'); d.id = 'fixture-label'; d.textContent = 'FIXTURE · sample data (placeholder models, real ui_track.json metadata)'; Object.assign(d.style, { position: 'fixed', right: '10px', bottom: '8px', zIndex: 9999, font: '600 11px system-ui', color: '#ffb020', background: 'rgba(0,0,0,0.7)', padding: '3px 8px', borderRadius: '6px', border: '1px solid #ffb020', pointerEvents: 'none' }); document.body.appendChild(d) })
const shot = async (name) => { await page.mouse.move(5, 700); await page.evaluate(() => window.__apexCareer?.setState({ unlockQueue: [], celebration: null, toast: null })).catch(() => {}); await wait(300); await label(); await wait(400); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name) }
const clickEl = (sel) => page.locator(sel).first().evaluate((el) => el.click())
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(2200) }
await page.waitForSelector('.sidebar', { timeout: 30000 })
await app.evaluate(({ BrowserWindow }) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(1440, 900); b.show() })
await page.setViewportSize({ width: 1440, height: 900 })
await page.evaluate(() => { window.__apexMute = true }); await wait(4000)

// 1. Settings → Install track packs
await nav('settings')
await page.locator('[data-testid="settings-track-packs"]').first().scrollIntoViewIfNeeded(); await wait(600)
await shot('01-settings-install-track-packs-FIXTURE.png')
// 2. the dialog scans the remembered Desktop\Asseto\Tracks folder
await clickEl('[data-testid="settings-track-packs"] button'); await page.waitForSelector('[data-testid="packs-track"]', { timeout: 60000 }); await wait(1200)
await shot('02-installer-scan-review-FIXTURE.png')
await page.locator('[data-id="rivington_full_alignment_17"]').first().scrollIntoViewIfNeeded(); await wait(500)
await shot('03-installer-held-identical-no-ai-FIXTURE.png')
console.log('ticked:', await page.locator('[data-testid="packs-summary"]').first().textContent())
// 4. install
await clickEl('[data-testid="packs-install"]'); await page.waitForSelector('[data-testid="packs-result"]', { timeout: 120000 }); await wait(1500)
await shot('04-installer-done-report-FIXTURE.png')
console.log('installed into fake AC:', readdirSync(tracksDir).sort().join(', '))
console.log('highlands layouts:', readdirSync(join(tracksDir, 'ks_highlands', 'ui')).join(', '))
await clickEl('[data-testid="track-pack-installer"] .btn.primary'); await wait(800)
// 5. Track library with the Install button and the new tracks
await nav('tracks'); await wait(1500); await shot('05-track-library-install-button-FIXTURE.png')

// 6–9. Career: start, buy a hot hatch, plan a British season (stock + mod mix), region locks, lengths, calendar
await nav('career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()).catch(() => {}); await wait(2500)
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = S.st
  st = E.tx(st, 60000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'unit'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  S.save(st)
})
await wait(1500)
await page.evaluate(() => window.__apexCareerTab('season')); await wait(1200); await page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
await page.waitForSelector('[data-testid="season-regions"]', { timeout: 20000 }); await wait(1500)
await page.locator('[data-testid="season-regions"]').first().scrollIntoViewIfNeeded(); await wait(500)
await shot('06-season-setup-british-region-mix-FIXTURE.png')
await page.locator('[data-testid="season-ruled-out"] summary').first().evaluate((el) => el.click()).catch(() => {})
await page.locator('[data-testid="season-lengths"]').first().scrollIntoViewIfNeeded().catch(() => {}); await wait(600)
await shot('07-season-setup-ruled-out-and-track-lengths-FIXTURE.png')
console.log('mix chip:', await page.locator('[data-testid="season-mix"]').first().textContent())
await page.locator('button', { hasText: 'Start season' }).first().evaluate((el) => el.click()); await wait(2500)
await shot('08-british-calendar-stock-and-mods-FIXTURE.png')
const cal = await page.evaluate(() => { const s = window.__apexCareer.getState().st; const se = s.seasons.at(-1); return se ? `${se.region}: ${se.rounds.map((r) => `${r.track.name} [${r.track.origin}]`).join(' | ')}` : 'none' })
console.log('calendar:', cal)
// 9. About → credits
await page.evaluate(() => window.__apexCareerTab('about')); await wait(1500); await page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
await page.locator('[data-testid="track-pack-credits"]').first().scrollIntoViewIfNeeded().catch(() => {}); await wait(800)
if (await page.locator('[data-testid="track-pack-credits"]').count()) await shot('09-about-track-pack-and-extractor-credits-FIXTURE.png')
await app.close()
console.log('data dir:', dataDir)
