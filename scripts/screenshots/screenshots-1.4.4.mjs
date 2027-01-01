// v1.4.4 screenshots of each fix (BUILT app, temp data dir).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-1.4.4.mjs
// DATA: Coach = Liam's real 9 Dec AC session at s2s_howdon_road_north (tests/fixtures/ac_howdon_session.json).
// Career = FIXTURE credits seeded through the screenshot hooks; AC content = a temp copy of the FIXTURE folder
// (scripts/fixtures/ac-content-FIXTURE) with a FIXTURE "Howdon Road North" track + FIXTURE car added mid-season
// and one track removed, to show the rescan notice, the rollover line and a swapped round. Window 1280×720.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'screenshots-1.4.4'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots144-'))
const acDir = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro',
  wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false } }))
// Liam's real session; the index entry is left incomplete so the app's own migration re-indexes it on start
const liam = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', 'ac_howdon_session.json'), 'utf8'))
mkdirSync(join(dataDir, 'sessions'), { recursive: true })
writeFileSync(join(dataDir, 'sessions', `${liam.id}.json`), JSON.stringify(liam))
writeFileSync(join(dataDir, 'index.json'), JSON.stringify([{ id: liam.id, date: liam.date, sim: 'ac', track: liam.track, car: liam.car, type: liam.type, lapCount: liam.laps.length }]))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
const size = async (w, h) => { await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(w, h); b.show() }, [w, h]); await page.setViewportSize({ width: w, height: h }) }
await size(1280, 720)
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(3500)
const wait = (ms) => page.waitForTimeout(ms)
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(2200); await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 }) }
const shot = async (name) => { await page.mouse.move(5, 700); await wait(500); await page.screenshot({ path: join(outDir, name) }); console.log('saved', name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1000) }
const clear = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
const ctab = async (t, sel) => { await page.evaluate(([t, sel]) => { window.__apexCareerTab(t, sel); window.__apexCareer.setState({ unlockQueue: [], celebration: null }); document.querySelector('.page').scrollTop = 0 }, [t, sel]); await wait(2600) }

// 1 · Coach: Liam's single Howdon Road lap
await page.evaluate(async (id) => { const A = window.__apexApp; await A.getState().refreshSessions?.(); A.setState({ selectedSessionId: id }) }, liam.id)
await nav('coach'); await shot('01-coach-howdon-partial-debrief.png')
await scrollTo('[data-testid="coach-excluded"]', 120).catch(() => console.log('no coach-excluded')); await shot('02-coach-laps-that-didnt-count.png')

// 2 · Settings: voice reverb + expressiveness; Hardcore card
await nav('settings'); await scrollTo('[data-testid="voice-reverb"]', 260).catch(() => console.log('no voice-reverb')); await shot('03-settings-voice-reverb-expressiveness.png')

// 3 · Career start: Hardcore choice + garage tier photos
await nav('career'); await scrollTo('[data-testid="start-hardcore"]', 200).catch(() => {}); await shot('04-career-start-hardcore-choice.png')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500); await clear(); await wait(600)
await shot('05-career-garage-tiers-own-photos.png')
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = S.st
  st = E.tx(st, 160000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  S.save(st)
})
await wait(1200); await clear()
await ctab('hub'); await shot('06-career-hub-lockup-photo-FIXTURE.png')
await ctab('garage'); await scrollTo('[data-testid="garage-upgrade-photo"]', 260).catch(() => console.log('no upgrade photo')); await shot('07-career-garage-upgrade-row-photos-FIXTURE.png')

// 4 · Season calendar from the installed pool, then a mid-season rescan
await page.evaluate(async () => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState(), A = window.__apexApp.getState()
  let st = S.st
  const entries = A.library.entries
  const pool = E.buildPool(entries, st.trackTypes).filter((t) => t.sim === 'ac' && E.installedState(t, entries) === 'installed')
  const car = S.cars().find((c) => c.id === 'hh-abarth500')
  st = E.newSeason(st, { series: 'hothatch', car, carUid: st.cars[0].uid, tier: 1, tracks: pool, fallback: false, level: 'semipro', startDate: new Date().toISOString().slice(0, 10) })
  await S.save(st)
  await S.scanContent({ rescan: false }) // baseline
})
await wait(800); await clear()
const removed = await page.evaluate(() => { const s = window.__apexCareer.getState().st; const r = s.seasons[0].rounds.find((x, i) => i > 0); return r.track.folder })
console.log('removing FIXTURE track folder', removed)
rmSync(join(acDir, 'content', 'tracks', removed), { recursive: true, force: true })
mkdirSync(join(acDir, 'content', 'tracks', 's2s_howdon_road_north_FIXTURE', 'ui'), { recursive: true })
writeFileSync(join(acDir, 'content', 'tracks', 's2s_howdon_road_north_FIXTURE', 'ui', 'ui_track.json'), JSON.stringify({ name: 'Howdon Road North (FIXTURE)', length: '59939m', description: 'FIXTURE: screenshot content, not the real mod. Public road through Tyneside.', tags: ['road', 'point to point', 'FIXTURE'], author: 'FIXTURE' }, null, 1))
mkdirSync(join(acDir, 'content', 'cars', 'ks_porsche_cayman_gt4_FIXTURE', 'ui'), { recursive: true }); mkdirSync(join(acDir, 'content', 'cars', 'ks_porsche_cayman_gt4_FIXTURE', 'data'), { recursive: true })
writeFileSync(join(acDir, 'content', 'cars', 'ks_porsche_cayman_gt4_FIXTURE', 'data', 'FIXTURE.txt'), 'FIXTURE')
writeFileSync(join(acDir, 'content', 'cars', 'ks_porsche_cayman_gt4_FIXTURE', 'ui', 'ui_car.json'), JSON.stringify({ name: 'Porsche Cayman GT4 (FIXTURE)', brand: 'Porsche', class: 'street', tags: ['FIXTURE'], description: 'FIXTURE: screenshot content.' }, null, 1))
await ctab('hub')
await page.locator('[data-testid="rescan-content"]').first().evaluate((el) => el.click())
await page.waitForSelector('[data-testid="content-notice"]', { timeout: 30000 }).catch(() => console.log('no notice'))
await wait(1500); await page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null })); await shot('08-career-new-content-notice-rescan-FIXTURE.png')
await page.evaluate(() => window.__apexCareer.setState({ toast: null }))
await ctab('season'); await scrollTo('[data-testid="calendar-locked"]', 130).catch(() => {}); await shot('09-career-calendar-locked-swapped-round-FIXTURE.png')

// 5 · Circuit-only class in the Dealership (GT3)
await ctab('dealer'); await page.locator('.main button', { hasText: /^GT3$/ }).first().evaluate((el) => el.click()); await wait(1500)
await scrollTo('[data-testid="circuit-only"]', 330).catch(() => console.log('no circuit-only chip')); await shot('10-career-dealer-gt3-circuit-only-class.png')

// 6 · Hardcore: launch banner, crash prompt, Settings toggle + confirmation
await page.evaluate(async () => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = S.st
  const r1 = st.seasons[0].rounds[0]
  st = E.enterRound(st, r1.id, S.cars().find((c) => c.id === 'hh-abarth500'), 'semipro')
  await S.save(st)
})
await wait(800); await clear()
await page.evaluate(() => { const s = window.__apexCareer.getState().st; for (const r of s.seasons[0].rounds) sessionStorage.setItem(`apex-intro-${r.id}`, '1') })
await ctab('weekend'); await scrollTo('[data-testid="hardcore-banner"]', 200).catch(() => console.log('no banner')); await shot('11-career-weekend-hardcore-banner-FIXTURE.png')
await page.evaluate(async () => { const S = window.__apexCareer.getState(); const st = S.st; const r1 = st.seasons[0].rounds[0]; await S.save({ ...st, pendingCrash: { roundId: r1.id, kind: 'race', at: new Date().toISOString(), crashHint: null } }) })
await ctab('hub'); await shot('12-career-crash-not-restart-prompt-FIXTURE.png')
await page.evaluate(async () => { const S = window.__apexCareer.getState(); await S.save({ ...S.st, pendingCrash: null }) })
await nav('settings'); await scrollTo('[data-testid="settings-hardcore"]', 90).catch(() => console.log('no hardcore card')); await shot('13-settings-hardcore-mode.png')
await page.locator('[data-testid="settings-hardcore"] .toggle').first().evaluate((el) => el.click()).catch(() => console.log('no toggle'))
await wait(800); await shot('14-settings-hardcore-off-confirmation.png')
await app.close()
