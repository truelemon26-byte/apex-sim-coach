// v1.5.43 Engine & Car Upgrade System check (BUILT app, software GL, FIXTURE career data).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1600x1000x24" node scripts/screenshots-upgrade-system-1543.mjs
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-1.5.43'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots1543u-'))
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 90 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro', wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ driverName: 'Liam', careerTutorial: 'skipped', voice: { nudges: false, enabled: false, menuNarration: false } }))
const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[console.' + m.type() + ']', m.text().slice(0, 400)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
const Wd = 1440, H = 900
await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(w, h); b.show() }, [Wd, H]); await page.setViewportSize({ width: Wd, height: H })
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(3500)
const wait = (ms) => page.waitForTimeout(ms)
const clickEl = (sel) => page.locator(sel).first().evaluate((el) => el.click())
const clickText = (text) => page.locator('button', { hasText: text }).first().evaluate((el) => el.click())
await page.locator('[data-narrate-key="menu.career"]').first().evaluate((el) => el.click()); await wait(2200)
await clickText('Start my career'); await wait(2500)

// FIXTURE: a Stage 2 hot hatch with the full parts tree (over the class cap), aggressive map, cooling L1, 48% wear,
// the newest part levels uncalibrated (turbo, head, block), and the first mid-season R&D package delivered.
const seedInfo = await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = { ...S.st, tryout: undefined }
  st = E.tx(st, 300000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  const uid = st.cars[0].uid
  const tracks = E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && ['club', 'gp'].includes(t.type))
  st = E.newSeason(st, { series: 'hothatch', car: E.careerCarById('hh-abarth500'), carUid: uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2027-01-05T10:00:00Z' })
  const s0 = st.seasons[0]
  const doneN = E.rdRounds(s0.rounds.length)[0]
  const pos = [2, 1, 3, 2, 4, 1, 3, 2]
  st = { ...st, seasons: [{ ...s0, rounds: s0.rounds.map((r, i) => (i < doneN - 1 ? { ...r, status: 'done', result: { position: pos[i % pos.length], points: 15, prize: 800, bonuses: [], costs: 0, basis: 'ac-result' } } : i === doneN - 1 ? { ...r, status: 'entered' } : r)) }] }
  st = { ...st, cars: st.cars.map((c) => ({ ...c, stage: 'stage2', engineMap: 'aggressive', cooling: 1, wear: 48, parts: { turbo: 3, head: 3, exhaust: 3, block: 3, ancillary: 2, gearbox: 2 }, calibration: { turbo: 50, head: 25, block: 75 } })) }
  st = E.settleRound(st, s0.rounds[doneN - 1].id, { position: 2, incidents: 0, cleanLaps: 0, cleanRun: 0, spreadOk: false, basis: 'ac-result' }, E.careerCarById('hh-abarth500'), [], '2027-02-20T15:00:00Z')
  const next = st.seasons[0].rounds.find((r) => r.status === 'upcoming')
  st = E.enterRound(st, next.id, E.careerCarById('hh-abarth500'), 'semipro', new Date('2027-02-24T09:00:00Z'))
  S.save(st)
  const def = E.careerCarById('hh-abarth500')
  const r = E.piReport(st.cars[0], def, E.allCareerCars(st.modList))
  return { rounds: s0.rounds.length, doneN, rd: st.seasons[0].rdPackages, pi: r.pi, cap: r.cap, bop: r.bop, phil: E.buildPhilosophy(st.cars[0]), health: E.engineHealth(st.cars[0]), calib: E.overallCalibration(st.cars[0]), next: next.track.name + ' / ' + next.track.type, entered: st.seasons[0].rounds.filter((x) => x.status === 'entered').length }
})
console.log('FIXTURE seed:', JSON.stringify(seedInfo))
await wait(1500)
await page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
if (await page.locator('[data-testid="tutorial-skip"]').count()) { await clickEl('[data-testid="tutorial-skip"]'); await wait(800) }
async function dismissStory() {
  for (let i = 0; i < 12; i++) {
    const btn = page.locator('button', { hasText: /^Continue$/ })
    if (!(await btn.count())) return
    await btn.first().evaluate((el) => el.click()).catch(() => {}); await wait(700)
  }
}
await dismissStory()

// ── Garage → Engine bay (3D)
await page.evaluate(() => window.__apexCareerTab('garage')); await wait(2500); await dismissStory()
await clickText('Engine bay (3D)'); await wait(1500)
for (let i = 0; i < 60; i++) { if (await page.evaluate(() => !!document.querySelector('[data-testid="engine-bay"] canvas'))) break; await wait(500) }
await wait(4000)
console.log('engine canvas:', await page.evaluate(() => { const c = document.querySelector('[data-testid="engine-bay"] canvas'); return c ? c.width + 'x' + c.height : 'none' }))
await page.locator('[data-testid="engine-bay"]').first().evaluate((el) => el.scrollIntoView({ block: 'start' })); await wait(1500)
await page.screenshot({ path: join(outDir, 'engine-bay-3d-performance-pi-FIXTURE.png') })
await page.locator('[data-testid="upgrade-system"]').first().evaluate((el) => el.scrollIntoView({ block: 'start' })); await wait(1500)
await page.screenshot({ path: join(outDir, 'engine-bay-upgrade-system-panel-FIXTURE.png') })
console.log('panel cards:', await page.evaluate(() => ['pi-cap-card', 'philosophy-card', 'engine-health-card', 'calibration-card', 'stats-pi'].map((id) => id + '=' + (document.querySelector('[data-testid="' + id + '"]') ? 'yes' : 'no')).join(' ')))
console.log('bop warning:', await page.evaluate(() => document.querySelector('[data-testid="bop-warning"]')?.textContent ?? 'none'))
// lower half of the parts list + panel top, to catch overlaps between the two
await page.locator('[data-testid="engine-health-card"]').first().evaluate((el) => el.scrollIntoView({ block: 'center' })); await wait(1200)
await page.screenshot({ path: join(outDir, 'engine-bay-health-calibration-FIXTURE.png') })

// ── Weekend
await page.locator('button', { hasText: /^Race weekend$/ }).first().evaluate((el) => el.click()); await wait(1500)
// FIXTURE: the race-weekend intro overlay plays on entry (~9 s); wait until it is gone before capturing
await wait(2000)
// the intro can mount a few seconds after the tab switch (software GL), so wait for it to appear first, then skip it by clicking it
const introSel = '[role="dialog"][aria-label^="Race weekend intro"]'
await page.locator(introSel).first().waitFor({ state: 'attached', timeout: 15000 }).catch(() => {})
if (await page.locator(introSel).count()) await page.locator(introSel).first().evaluate((el) => el.click()).catch(() => {})
await page.locator(introSel).first().waitFor({ state: 'detached', timeout: 30000 }).catch(() => {})
await wait(1500)
console.log('intro overlay still showing:', await page.locator(introSel).count())
await wait(2500); await dismissStory(); await wait(3000)
console.log('weekend:', await page.evaluate(() => ['weekend-upgrade-strip', 'grid-briefing'].map((id) => id + '=' + document.querySelectorAll('[data-testid="' + id + '"]').length).join(' ') + ' philosophy chips=' + document.querySelectorAll('[data-testid="grid-philosophy"]').length))
if (await page.locator('[data-testid="weekend-upgrade-strip"]').count()) {
  await page.locator('[data-testid="weekend-upgrade-strip"]').first().evaluate((el) => el.scrollIntoView({ block: 'center' })); await wait(1500)
  await page.screenshot({ path: join(outDir, 'weekend-upgrade-strip-FIXTURE.png') })
  console.log('strip:', (await page.evaluate(() => document.querySelector('[data-testid="weekend-upgrade-strip"]').textContent)))
}
if (await page.locator('[data-testid="grid-briefing"]').count()) {
  await page.locator('[data-testid="grid-briefing"]').first().evaluate((el) => el.scrollIntoView({ block: 'start' })); await wait(1500)
  await page.screenshot({ path: join(outDir, 'weekend-ai-grid-philosophy-pi-FIXTURE.png') })
  console.log('grid chips:', await page.evaluate(() => [...document.querySelectorAll('[data-testid="grid-philosophy"]')].map((e) => e.textContent).join(' | ')))
}

// ── Paddock Feed: mid-season R&D post
await page.evaluate(() => window.__apexCareerTab('feed')); await wait(3000); await dismissStory(); await wait(1500)
const rdPost = page.locator('[data-testid^="post-rd-"]')
console.log('rd posts:', await rdPost.count())
if (await rdPost.count()) {
  await rdPost.first().evaluate((el) => el.scrollIntoView({ block: 'center' })); await wait(1500)
  console.log('rd post text:', await rdPost.first().evaluate((el) => el.textContent.slice(0, 300)))
  await page.screenshot({ path: join(outDir, 'paddock-feed-mid-season-rd-FIXTURE.png') })
} else {
  await page.screenshot({ path: join(outDir, 'paddock-feed-FIXTURE.png') })
}

// ── Inbox (Hub): mid-season R&D email
await page.evaluate(() => window.__apexCareerTab('hub')); await wait(3000); await dismissStory(); await wait(1500)
const rdMail = page.locator('[data-testid^="mail-rd:"]')
console.log('rd mails in hub (limit 6):', await rdMail.count())
if (await rdMail.count()) {
  await rdMail.first().locator('div').first().evaluate((el) => el.click()); await wait(1200)
  await rdMail.first().evaluate((el) => el.scrollIntoView({ block: 'start' })); await wait(1200)
  await page.screenshot({ path: join(outDir, 'inbox-mid-season-rd-FIXTURE.png') })
} else {
  await page.locator('[data-testid="career-inbox"]').first().evaluate((el) => el.scrollIntoView({ block: 'start' })).catch(() => {})
  await wait(1000)
  await page.screenshot({ path: join(outDir, 'inbox-hub-FIXTURE.png') })
}
await app.close()
