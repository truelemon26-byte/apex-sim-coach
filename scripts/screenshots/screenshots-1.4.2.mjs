// v1.4.2 (real images only, AC-only career, rivals) screenshots of the BUILT app.
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1600x1300x24" node scripts/screenshots-1.4.2.mjs
// DATA DISCLOSURE: temp data dir. The app scans a FIXTURE Assetto Corsa content folder
// (scripts/fixtures/ac-content-FIXTURE) whose car skin previews and track previews are real Wikimedia Commons photos
// (credits in that folder's CREDITS.FIXTURE.json / README.FIXTURE.txt), NOT Assetto Corsa previews. Car/track folder ids
// are real Kunos ids; skins are named fixture_*. There is no acs.exe on the screenshot box, so the launch environment
// honestly reads "unavailable" and nothing is launched. Every file is named *-FIXTURE and carries an on-screen label.
// Career credits, laps, results and rival challenges are SEEDED through the screenshot-only hooks.
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'screenshots-1.4.2'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots142-'))
const day = 86400000
writeFileSync(join(dataDir, '.seeded'), '1')
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], rig: { input: 'wheel', loadCell: false, screens: 'single' }, disciplines: ['gt'], experience: 'none', level: 'semipro', goals: [] }))
const fixtureAc = join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE')
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: fixtureAc }], driverName: 'Liam', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false, coachVoice: false, volume: 0 } }))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setContentSize(1560, 1180); w.show(); w.focus() })
await page.setViewportSize({ width: 1560, height: 1180 }).catch(() => {})
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(2500)
const wait = (ms) => page.waitForTimeout(ms)
const nav = async (label) => { await page.locator('.nav-item', { hasText: label }).first().evaluate((el) => el.click()); await wait(2600) }
const click = async (text, scope = 'button', after = 1200) => { await page.locator(scope, { hasText: text }).first().evaluate((el) => el.click()); await wait(after) }
const label = async (on) => page.evaluate((on) => {
  let el = document.getElementById('fixture-label')
  if (!on) { el?.remove(); return }
  if (!el) { el = document.createElement('div'); el.id = 'fixture-label'; document.body.appendChild(el) }
  el.textContent = 'FIXTURE — seeded career; car/track pictures are Commons photos in a FIXTURE AC folder'
  Object.assign(el.style, { position: 'fixed', top: '10px', right: '14px', zIndex: 300, padding: '6px 12px', borderRadius: '8px', background: 'rgba(255,176,32,0.95)', color: '#1a1200', font: '700 12px Inter, sans-serif', letterSpacing: '0.04em' })
}, on)
const snap = async (name) => { await page.screenshot({ path: join(outDir, name) }); console.log('saved', name) }
const shot = async (name) => { await page.mouse.move(5, 1170); await wait(500); await snap(name) }
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1200) }
const scrollTop = async () => { await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 }); await wait(400) }
const tab = async (t, sel, settle = 1800) => { await page.evaluate(([t, sel]) => { window.__apexCareerTab(t, sel); document.querySelector('.page').scrollTop = 0 }, [t, sel ?? null]); await wait(settle); if (settle > 600) await scrollTop() }
const hold = (on) => page.evaluate((on) => { window.__apexHold = on }, on)
const clearQueue = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null }))


await label(true)
await nav('Career Mode')
await shot('01-career-start-real-photo-FIXTURE.png')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click())
await wait(3000)
await clearQueue()
await wait(800)
// ---- FIXTURE seed ----
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  const cars = S.cars(), car = (id) => cars.find((c) => c.id === id)
  let st = S.st
  st = E.tx(st, 160000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'unit')
  st = E.buyCar(st, car('hh-abarth500'))
  st = E.buyCar(st, car('hh-mito'))
  st = E.buyCar(st, car('rally-595'))
  st = E.buyFacility(st, 'simroom')
  st = E.buyWear(st, E.RACEWEAR.find((w) => w.slot === 'helmet' && w.price > 0).id)
  st = E.buyWear(st, E.RACEWEAR.find((w) => w.slot === 'suit' && w.price > 0).id)
  st = E.hireStaff(st, 'engineer')
  st = E.signSponsor(st, E.SPONSORS[0].id)
  const ab = st.cars.find((c) => c.carId === 'hh-abarth500').uid
  st = { ...st, activeCar: ab, cars: st.cars.map((c) => (c.carId === 'hh-abarth500' ? { ...c, activeSkin: 'fixture_photo_1' } : c)) }
  st = { ...st, trophies: [
    { id: 'fx-t1', at: new Date().toISOString(), title: 'Brands Hatch Indy — P1 (FIXTURE)', detail: 'FIXTURE trophy for the screenshot', tier: 'gold' },
    { id: 'fx-t2', at: new Date().toISOString(), title: 'Magione — P3 (FIXTURE)', detail: 'FIXTURE trophy for the screenshot', tier: 'bronze' },
    { id: 'fx-t3', at: new Date().toISOString(), title: 'Vallelunga Club — P2 (FIXTURE)', detail: 'FIXTURE trophy for the screenshot', tier: 'silver' }] }
  S.save(st)
})
await wait(1500)
const abUid = await page.evaluate(() => window.__apexCareer.getState().st.cars.find((c) => c.carId === 'hh-abarth500').uid)
// season on installed FIXTURE tracks
await tab('season', null, 2200)
await page.locator('select.input').first().selectOption(abUid).catch(() => {})
await wait(800)
await click('Start season')
await wait(1500)
await clearQueue()
await tab('season', null, 2200)
await shot('02-calendar-installed-ac-tracks-FIXTURE.png')
// weekend: track hero, launch buttons, class-matched grid briefing
const r1 = await page.evaluate(() => window.__apexCareer.getState().st.seasons.at(-1).rounds[0].id)
await page.evaluate(async (r1) => { await window.__apexCareer.getState().enter(r1) }, r1)
await clearQueue()
await hold(true)
await tab('weekend', r1, 0)
await wait(1600)
await snap('03-race-intro-track-photo-mid-FIXTURE.png')
await wait(5000)
await hold(false)
await page.mouse.click(780, 300)
await wait(1500)
await scrollTop()
await shot('04-weekend-launch-in-ac-FIXTURE.png')
await scrollTo('[data-testid="grid-briefing"]', 160).catch(() => {})
await shot('05-weekend-grid-briefing-FIXTURE.png')
// garage
await tab('garage', null, 4200)
await shot('06-garage-collection-FIXTURE.png')
await tab('garage', abUid, 2600)
await page.locator('.tab', { hasText: 'Skins & colourways' }).first().evaluate((el) => el.click()).catch(() => {})
await wait(1500)
await scrollTo('text=Skins & colourways', 120).catch(() => {})
await shot('07-garage-real-skins-text-colourways-FIXTURE.png')
// dealer
await tab('dealer', null, 2600)
await shot('08-dealer-ac-previews-FIXTURE.png')
await scrollTo('text=Recommended tracks', 80).catch(() => {})
await shot('09-dealer-not-installed-text-tile-FIXTURE.png')
// driver kit
await tab('driver', null, 2600)
await shot('10-driver-kit-real-photos-FIXTURE.png')
// trophies + reveal
await tab('trophies', null, 2600)
await shot('11-trophies-real-photos-FIXTURE.png')
await hold(true)
await page.evaluate(() => window.__apexUnlockPreview('tr-title'))
await wait(2200)
await snap('12-trophy-reveal-photo-FIXTURE.png')
await clearQueue()
await hold(false)
await tab('licences', null, 2600)
await shot('13-licence-centre-FIXTURE.png')
await tab('about', null, 2600)
await shot('14-about-how-launching-FIXTURE.png')
await scrollTo('[data-testid="photo-credits"]', 90).catch(() => {})
await shot('15-about-photo-credits-FIXTURE.png')
// race result via a FIXTURE race_out (settles through the same path as AC)
await tab('weekend', r1, 2600)
await page.evaluate(async () => {
  const S = window.__apexCareer
  const L = (n, time) => ({ n, time, valid: true, timing: 'official', sessionId: 'fixture-weekend', car: 'abarth500', sim: 'ac', fixture: true })
  for (const kind of ['practice', 'qualifying']) {
    S.getState().startSession(S.getState().st.active?.roundId ?? S.getState().st.seasons.at(-1).rounds[0].id, kind, undefined, true)
    const t = S.getState().st.active.target
    for (let i = 0; i < t; i++) await S.getState().ingest(L(i + 1, 87.1 + (i % 3) * 0.3), { track: 'fixture', kind: 'timed' })
    if (S.getState().st.active) await S.getState().endSession()
  }
})
await wait(1500)
await page.evaluate(async () => {
  const S = window.__apexCareer
  S.getState().startSession(S.getState().st.seasons.at(-1).rounds[0].id, 'race', undefined, true)
  const L = (n, time) => ({ n, time, valid: true, timing: 'official', sessionId: 'fixture-weekend', car: 'abarth500', sim: 'ac', fixture: true })
  let i = 0
  while (S.getState().st.active && i < 40) { await S.getState().ingest(L(i + 1, 86.6 + (i % 4) * 0.25), { track: 'fixture', kind: 'timed' }); i++ }
})
await hold(true)
await wait(2600)
await snap('16-podium-driver-initials-FIXTURE.png')
await page.evaluate(() => window.__apexCareer.getState().dismiss())
await hold(false)
await clearQueue()
await wait(1200)
await scrollTo('text=Classification', 60).catch(() => {})
await shot('17-results-debrief-FIXTURE.png')
// rivals + challenges after the first FIXTURE race (challenges only start after a race; generated with the real engine, weather list seeded because there is no AC install here)
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = S.st
  const season = st.seasons.find((s) => !s.done)
  st = E.ensureRoster(st, season.series, season.rivals.map((r) => r.name))
  // FIXTURE: fixture laps never count as races and the generator waits for a first real race, so it runs on a copy
  // with a seeded race counter; only the generated challenges are copied back (stats/unlocks stay untouched).
  const real = st
  st = { ...st, stats: { ...st.stats, races: 3 } }
  const tracks = season.rounds.map((r) => r.track)
  const opts = (d) => ({ now: new Date(Date.now() + d * 86400000), tracks, installedCars: [{ id: 'abarth500', skins: ['fixture_photo_1', 'fixture_photo_2'] }, { id: 'ks_alfa_mito_qv', skins: ['fixture_photo_1', 'fixture_photo_2'] }],
    weathers: ['3_clear'], acModelFor: (uid) => ({ 'hh-abarth500': 'abarth500', 'hh-mito': 'ks_alfa_mito_qv' })[st.cars.find((c) => c.uid === uid)?.carId], seriesFor: () => 'hothatch',
    classPool: () => ['abarth500', 'ks_alfa_mito_qv'], suggested: E.suggestedAiLevel(season.tier, 'street') })
  for (let d = 0; d < 40 && st.challenges.length < 2; d++) st = E.generateChallenges(st, opts(d))
  st = { ...real, challenges: st.challenges, seq: st.seq }
  if (st.challenges[0]) st = E.acceptChallenge(st, st.challenges[0].id)
  S.save(st)
})
await wait(1200)
await clearQueue()
await tab('hub', null, 3200)
await shot('18-hub-full-bleed-FIXTURE.png')
await scrollTo('[data-testid="career-inbox"]', 90).catch(() => {})
await shot('19-hub-inbox-standings-FIXTURE.png')
await tab('rivals', null, 2600)
await shot('20-rivals-challenges-ratings-FIXTURE.png')
// Challenges page: AC launch panel on a stage
await nav('Challenges')
await wait(1500)
const hasAc = await page.locator('[data-testid="challenge-ac-launch"]').count()
if (!hasAc) { await page.locator('button', { hasText: /Brands|Magione|Monza|Spa|Silverstone/ }).first().evaluate((el) => el.click()).catch(() => {}); await wait(1500) }
await scrollTo('[data-testid="challenge-ac-launch"]', 200).catch(() => {})
await shot('21-challenge-launch-in-ac-FIXTURE.png')
await label(false)
// Mechanics: Brake pressure + Differential (the fixed bug)
await nav('Car Mechanics')
await page.locator('[data-narrate="Brake pressure / power"]').first().evaluate((el) => el.click())
await wait(2200)
await scrollTop()
await shot('22-mechanics-brake-pressure.png')
await page.locator('[data-narrate="Differential (preload, power, coast)"]').first().evaluate((el) => el.click())
await wait(2200)
await scrollTop()
await shot('23-mechanics-differential.png')
await app.close()
