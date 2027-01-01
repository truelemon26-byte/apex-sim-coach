// Clubman Cup screenshots (BUILT app, temp data dir). Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-clubman-cup.mjs
// DATA: everything is FIXTURE. The careers are seeded with the real engine functions and made-up results; the AC content is the
// FIXTURE folder (scripts/fixtures/ac-content-FIXTURE). No AC ran and no sample was read from a real PC. Every screenshot carries a
// visible "FIXTURE DATA" banner and the file names say FIXTURE. Window 1280×720.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-clubman-cup'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shotscup-'))
const acDir = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro',
  wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', careerTutorial: 'skipped', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false } }))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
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
const banner = () => page.evaluate(() => { if (document.getElementById('fx-banner')) return; const d = document.createElement('div'); d.id = 'fx-banner'; d.textContent = 'FIXTURE DATA · sample career, made-up results · no AC ran'; d.style.cssText = 'position:fixed;top:6px;right:8px;z-index:99999;background:#ffb020;color:#1a1200;font:700 11px/1 Inter,sans-serif;padding:5px 9px;border-radius:6px;letter-spacing:.06em'; document.body.appendChild(d) })
const shot = async (name) => { await banner(); await page.mouse.move(5, 700); await wait(600); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1000) }
const clear = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
const ctab = async (t) => { await page.evaluate((t) => { window.__apexCareerTab(t); window.__apexCareer.setState({ unlockQueue: [], celebration: null }); document.querySelector('.page').scrollTop = 0 }, t); await wait(2200) }
const clickEl = (sel) => page.locator(sel).first().evaluate((el) => el.click())

// seed: a Clubman season (Hot Hatch: Abarth 500 owned) with `n` normal rounds settled (made-up results, FIXTURE)
const seed = (opts) => page.evaluate(async ({ series, carId, n }) => {
  const E = window.__apexCareerEngine, C = window.__apexCareer
  const app = window.__apexApp.getState()
  const tracks = E.buildPool(app.library.entries, {}, {}).filter((t) => t.sim === 'ac')
  let st = E.buyGarage(E.startCareer(E.emptyCareer(), '2027-01-04T10:00:00Z', { hardcore: false }), 'lockup')
  st = E.setGridSize(st, { teams: 6, clubman: 8, source: 'manual' })
  st = E.buyCar(E.tx(st, 60000, 'bonus', 'FIXTURE funds'), E.careerCarById(carId))
  const car = E.careerCarById(carId)
  st = E.newSeason(st, { series, car, carUid: st.cars[0].uid, tier: 1, tracks, fallback: true, level: 'semipro', startDate: '2027-01-05T10:00:00Z', seed: 'cup-fixture' })
  const pos = [5, 3, 4, 2, 6]
  for (let i = 0; i < n; i++) { const r = st.seasons[0].rounds[i]; st = E.enterRound(st, r.id, car, 'pro', new Date(Date.UTC(2027, 0, 5 + i * 7))); st = E.settleRound(st, r.id, { position: pos[i % 5], cleanLaps: 5, spreadOk: false, incidents: 0, cleanRun: 5, spread: 1 }, car) }
  await C.getState().replace(st)
  return { tracks: tracks.length, cars: app.carLibrary.cars.map((c) => c.id) }
}, opts)

await nav('career'); await wait(1500)
const info = await seed({ series: 'hothatch', carId: 'hh-abarth500', n: 1 }); console.log('library', JSON.stringify(info))
await ctab('cup'); await shot('01-cup-tab-before-invite-progress-and-three-cups-FIXTURE.png')
await seed({ series: 'hothatch', carId: 'hh-abarth500', n: 3 }); await ctab('hub'); await clear()
await scrollTo('[data-testid="cup-invite"]', 70); await shot('02-hub-broadcast-invitation-card-FIXTURE.png')
await clickEl('[data-testid="cup-accept"]'); await wait(2500); await clear()
await scrollTo('[data-testid="cup-hub-strip"]', 200); await shot('03-hub-cup-strip-after-accepting-FIXTURE.png')
await ctab('cup'); await shot('04-cup-tab-header-briefing-fair-grid-FIXTURE.png')
await scrollTo('[data-testid="cup-briefing"]', 70); await shot('04b-briefing-fair-grid-ballast-restrictor-loan-rules-FIXTURE.png')
await scrollTo('[data-testid="cup-calendar"]', 80); await shot('05-calendar-cup-rounds-interleaved-with-season-FIXTURE.png')
// a ready (open) cup round: play round 4 of the normal season so Cup R1 opens
await page.evaluate(() => {
  const E = window.__apexCareerEngine, C = window.__apexCareer
  let st = C.getState().st; const car = E.careerCarById('hh-abarth500'); const r = st.seasons[0].rounds[3]
  st = E.enterRound(st, r.id, car, 'pro', new Date(Date.UTC(2027, 1, 2))); st = E.settleRound(st, r.id, { position: 3, cleanLaps: 5, spreadOk: false, incidents: 0, cleanRun: 5, spread: 1 }, car)
  C.setState({ st })
}); await ctab('cup'); await scrollTo('[data-testid="cup-calendar"]', 80); await shot('06-cup-round-1-open-enter-and-launch-FIXTURE.png')
// race.ini evidence (what Apex would hand to Content Manager), written from the engine
const ini = await page.evaluate(() => {
  const E = window.__apexCareerEngine, C = window.__apexCareer
  let st = C.getState().st; const cup = E.activeCup(st); st = E.ensureRoster(st, cup.series, cup.rivals.map((r) => r.name))
  const installed = window.__apexApp.getState().carLibrary.cars.filter((c) => c.sim === 'ac').map((c) => ({ id: c.id.toLowerCase(), skins: ['fixture_photo_1', 'fixture_photo_2'] }))
  const b = E.specForCupRound(st, cup, cup.rounds[0], { driverName: 'Liam Gate', installed, weathers: ['3_clear'], pool: [cup.car.model], model: cup.car.model, skin: 'fixture_photo_1' })
  return { ini: E.buildRaceIni(b.spec), fair: b.fairness }
})
writeFileSync(join(outDir, 'race-ini-cup-round-1-FIXTURE.ini'), `; FIXTURE: generated by specForCupRound for a sample career (no AC ran). Every CAR_n has the same MODEL, BALLAST=0, RESTRICTOR=0, SETUP empty; FIXED_SETUP=1.\n; fairness check: ${JSON.stringify(page ? ini.fair.ok : null)} ${ini.fair.rows.map((r) => `${r.label}: ${r.value}`).join(' | ')}\n\n${ini.ini}`)
// play 2 cup rounds + finish normal rounds so the table moves
await page.evaluate(() => {
  const E = window.__apexCareerEngine, C = window.__apexCareer
  let st = C.getState().st; const car = E.careerCarById('hh-abarth500')
  const ord = (cup, me) => { const ids = cup.rivals.map((r) => r.id); return ids.map((id, i) => ({ id, position: i + (i + 1 >= me ? 2 : 1) })) }
  const play = (st, id, pos, week) => { const c = E.activeCup(st); st = E.enterCupRound(st, id, car, new Date(Date.UTC(2027, 1, 8 + week * 7))); return E.settleCupRound(st, id, { position: pos, finished: true, cleanLaps: 6, incidents: 0, order: ord(c, pos) }, car) }
  st = play(st, E.activeCup(st).rounds[0].id, 2, 0)
  const m5 = st.seasons[0].rounds[4]; st = E.enterRound(st, m5.id, car, 'pro', new Date(Date.UTC(2027, 1, 9))); st = E.settleRound(st, m5.id, { position: 4, cleanLaps: 5, spreadOk: false, incidents: 0, cleanRun: 5, spread: 1 }, car)
  st = play(st, E.activeCup(st).rounds[1].id, 1, 1)
  C.setState({ st })
}); await ctab('cup'); await scrollTo('[data-testid="cup-standings"]', 70); await shot('07-cup-standings-after-two-rounds-FIXTURE.png')
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true } }) })
await ctab('hub'); await clear(); await scrollTo('[data-testid="cup-hub-strip"]', 200); await shot('08-reduced-motion-hub-strip-FIXTURE.png')
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: false } }) })
// finish the cup: championship, award id, past seasons
await page.evaluate(() => {
  const E = window.__apexCareerEngine, C = window.__apexCareer
  let st = C.getState().st; const car = E.careerCarById('hh-abarth500')
  for (let i = 2; i < 5; i++) {
    const cup = E.activeCup(st); const r = cup.rounds[i]
    const main = st.seasons[0].rounds.find((x) => x.index === r.afterMain)
    if (main.status !== 'done') { st = E.enterRound(st, main.id, car, 'pro', new Date(Date.UTC(2027, 2, 1 + i * 7))); st = E.settleRound(st, main.id, { position: 4, cleanLaps: 5, spreadOk: false, incidents: 0, cleanRun: 5, spread: 1 }, car) }
    st = E.enterCupRound(st, r.id, car, new Date(Date.UTC(2027, 3, 1 + i * 7)))
    st = E.settleCupRound(st, r.id, { position: i === 3 ? 2 : 1, finished: true, cleanLaps: 6, incidents: 0, order: [] }, car)
  }
  C.setState({ st })
}); await ctab('cup'); await wait(900); await page.locator('[data-testid="cup-history"]').first().evaluate((el) => el.scrollIntoView({ block: 'start' })); await wait(700); await shot('09-cup-finished-champion-award-id-FIXTURE.png')
// declined path + "late" + missing car
await seed({ series: 'hothatch', carId: 'hh-abarth500', n: 3 }); await ctab('hub'); await clear()
await clickEl('[data-testid="cup-decline"]'); await wait(1800); await ctab('cup'); await shot('11-declined-offered-again-next-season-FIXTURE.png')
await seed({ series: 'vwclub', carId: 'vw-lupo', n: 3 }); await ctab('hub'); await clear()
await scrollTo('[data-testid="cup-invite"]', 70); await shot('12-invitation-needs-a-car-install-FIXTURE.png')
await nav('settings'); await scrollTo('[data-testid="settings-clubman-cup"]', 80); await shot('13-settings-career-clubman-cup-options.png')
await app.close()
