// v1.5 Trophy Room screenshots (BUILT app, temp data dir).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/screenshots-trophies.mjs
// DATA: everything career-side is FIXTURE, seeded through the screenshot hooks (seasons, results, unlocks, credits,
// licences); a FIXTURE banner is drawn on every shot. Recorded laps: two FIXTURE copies of Liam's real Howdon Road
// session (Oct/Nov 2026, lap times edited) plus his real 9 Dec 2026 session. The trophies are the real bundled Meshy
// GLBs rendered by software GL (SwiftShader). Window 1440×900.
import { _electron as electron } from 'playwright'
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.env.OUT ?? join(root, 'screenshots-trophies'); mkdirSync(outDir, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shotstrophies-'))
const acDir = join(dataDir, 'ac-content-FIXTURE'); cpSync(join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE'), acDir, { recursive: true })
const day = 86400000
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 90 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], level: 'semipro',
  wheel: { baseId: 'dd2', ageYears: 1, yearsDriving: 0, adjust: {}, rotation: {}, refinements: [] } }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: acDir }], driverName: 'Liam', careerTutorial: 'skipped', programmeStart: new Date(Date.now() - 80 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false } }))
const liam = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', 'ac_howdon_session.json'), 'utf8'))
const fx = (id, date, time) => ({ ...liam, id, date, timingVersion: 2, laps: liam.laps.map((l, i) => ({ ...l, id: `${id}_L${i + 1}`, time, timing: 'official', kind: 'timed' })) })
const sessions = [fx('ac_fixture_oct', '2026-10-14T19:10:00.000Z', 179.95), fx('ac_fixture_nov', '2026-11-18T19:40:00.000Z', 176.62), liam]
mkdirSync(join(dataDir, 'sessions'), { recursive: true })
for (const s of sessions) writeFileSync(join(dataDir, 'sessions', `${s.id}.json`), JSON.stringify(s))
writeFileSync(join(dataDir, 'index.json'), JSON.stringify(sessions.map((s) => ({ id: s.id, date: s.date, sim: 'ac', track: s.track, car: s.car, type: s.type, lapCount: s.laps.length }))))

const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 300)) })
await page.waitForSelector('.sidebar', { timeout: 30000 })
const W = 1440, H = 900
await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(w, h); b.show() }, [W, H]); await page.setViewportSize({ width: W, height: H })
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(3500)
const wait = (ms) => page.waitForTimeout(ms)
const banner = () => page.evaluate(() => { if (document.getElementById('fx-banner')) return; const d = document.createElement('div'); d.id = 'fx-banner'; d.textContent = 'FIXTURE career data (screenshot seed) · trophies: real Meshy models, full detail where installed'; Object.assign(d.style, { position: 'fixed', right: '12px', bottom: '10px', zIndex: 9999, padding: '4px 10px', borderRadius: '8px', background: 'rgba(255,176,32,0.92)', color: '#111', font: '700 11px system-ui', pointerEvents: 'none' }); document.body.appendChild(d) })
const shot = async (name) => { await banner(); await page.mouse.move(5, H - 5); await wait(600); await page.screenshot({ path: join(outDir, name), timeout: 150000 }); console.log('saved', name) }
const nav = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(2200) }
const clear = () => page.evaluate(() => window.__apexCareer.setState({ unlockQueue: [], celebration: null, toast: null }))
const ctab = async (t, sel) => { await page.evaluate(([t, sel]) => { window.__apexCareerTab(t, sel); window.__apexCareer.setState({ unlockQueue: [], celebration: null }); document.querySelector('.page').scrollTop = 0 }, [t, sel]); await wait(2600) }
const clickEl = (sel) => page.locator(sel).first().evaluate((el) => el.click())
const scrollTo = async (sel, off = 90) => { await page.locator(sel).first().evaluate((el, off) => { const pg = document.querySelector('.page'); pg.scrollTop += el.getBoundingClientRect().top - off }, off); await wait(1000) }
const tabBtn = (label) => page.locator('button', { hasText: new RegExp(`^${label}$`) }).first().evaluate((el) => el.click())
const skipTour = async () => { if (await page.locator('[data-testid="tutorial-skip"]').count()) { await clickEl('[data-testid="tutorial-skip"]'); await wait(800) } }
const await3d = async (sel) => {
  for (let i = 0; i < 90; i++) {
    if (await page.locator(`${sel} canvas`).count()) {
      // v1.5 full-detail models: wait until the inspector chip says the full model is in (or has fallen back), or the cabinet has finished upgrading
      if (sel.includes('inspector')) { for (let k = 0; k < 400; k++) { const d = await page.locator('[data-testid="trophy-detail-chip"]').first().getAttribute('data-detail', { timeout: 1000 }).catch(() => null); if (d && d !== 'loading') { console.log('  inspector detail:', d, await page.locator('[data-testid="trophy-detail-chip"]').first().innerText({ timeout: 1000 }).catch(() => '')); break } await wait(500) } }
      else { for (let k = 0; k < 840; k++) { const t = await page.locator('[data-testid="trophy-detail-note"]').first().innerText({ timeout: 1000 }).catch(() => ''); if (t && (!/Loading/.test(t) || k === 839)) { console.log('  cabinet:', t.trim()); break } await wait(500) } }
      await wait(2500); return true
    }
    await wait(500)
  }
  console.log('no canvas for', sel); return false
}

await nav('career')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()); await wait(2500); await clear(); await wait(600)
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = S.st
  st = E.tx(st, 90000, 'prize', 'FIXTURE credits (screenshot seed)', 'fixture')
  st = E.buyGarage(st, 'lockup'); st = E.buyCar(st, S.cars().find((c) => c.id === 'hh-abarth500'))
  st = { ...st, licences: [...new Set([...st.licences, 'novice', 'club', 'national'])] } // FIXTURE licences
  S.save(st)
})
await wait(1200); await clear(); await skipTour()
await ctab('season'); await skipTour(); await wait(800)
await shot('01-season-planner-length-by-tier-FIXTURE.png')
{ const t = page.locator('select').nth(2); if (await t.count()) { const opts = await t.locator('option').count(); await t.selectOption({ index: Math.max(0, opts - 1) }); await wait(800); await shot('02-season-planner-higher-tier-longer-season-FIXTURE.png') } }

// FIXTURE career history: a won British Clubman season and a European Clubman season under way
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  let st = S.st
  const tracks = E.STOCK_TRACKS.filter((t) => t.sim === 'ac' && ['club', 'gp'].includes(t.type))
  st = E.newSeason(st, { series: 'hothatch', car: E.careerCarById('hh-abarth500'), carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2026-09-01T10:00:00Z' })
  const pos = [3, 1, 2, 1, 1, 4, 1]
  const s1 = st.seasons[st.seasons.length - 1]
  const r1 = s1.rounds.map((r, i) => ({ ...r, status: 'done', race: { at: new Date(Date.UTC(2026, 8, 6 + i * 4, 15)).toISOString() }, result: { position: pos[i % pos.length], points: [25, 18, 15, 12][pos[i % pos.length] - 1], prize: 1200, bonuses: [], costs: 0, basis: 'ac-result', clean: true } }))
  st = { ...st, seasons: st.seasons.map((x) => (x.id === s1.id ? { ...x, rounds: r1, done: true, finalPosition: 1, points: 150, region: 'british' } : x)), currentSeason: null }
  st = E.newSeason(st, { series: 'hothatch', car: E.careerCarById('hh-abarth500'), carUid: st.cars[0].uid, tier: 1, tracks, fallback: false, level: 'semipro', startDate: '2026-11-02T10:00:00Z' })
  const s2 = st.seasons[st.seasons.length - 1]
  const r2 = s2.rounds.map((r, i) => (i < 2 ? { ...r, status: 'done', race: { at: new Date(Date.UTC(2026, 10, 7 + i * 7, 15)).toISOString() }, result: { position: i ? 1 : 2, points: i ? 25 : 18, prize: 2400, bonuses: [], costs: 0, basis: 'ac-result' } } : r))
  st = { ...st, seasons: st.seasons.map((x) => (x.id === s2.id ? { ...x, rounds: r2, region: 'european' } : x)) }
  const at = (d) => new Date(Date.UTC(2026, 8, d, 15, 30)).toISOString()
  const un = [['tr-first-race', 6], ['tr-first-podium', 6], ['tr-licence', 3], ['tr-first-win', 10], ['tr-clean-3', 14], ['tr-podium-5', 22], ['tr-rival-first', 18], ['tr-wins-5', 30], ['tr-title', 30]]
  st = { ...st, unlocked: [...st.unlocked.filter((u) => !un.some(([id]) => id === u.id)), ...un.map(([id, d]) => ({ id, at: at(d) }))] }
  S.save(st)
})
await wait(1500); await clear()
await ctab('trophyroom'); await await3d('[data-testid="trophy-cabinet-3d"]')
await shot('03-trophy-room-3d-cabinet-earned-lit-unearned-silhouettes-FIXTURE.png')
{ const b = await page.locator('[data-testid="trophy-cabinet-3d"] canvas').first().boundingBox(); if (b) { await page.mouse.move(b.x + b.width * 0.5, b.y + b.height * 0.22); await wait(1500); await page.screenshot({ path: join(outDir, '04-trophy-room-hover-chip-FIXTURE.png'), timeout: 150000 }); console.log('saved 04') } }
await clickEl('[data-testid="room-item-tr-title"]'); await await3d('[data-testid="trophy-inspector"]'); await shot('05-inspector-champion-f1-drivers-trophy-turntable-FIXTURE.png')
await clickEl('[data-testid="inspector-close"]'); await wait(600)
await clickEl('[data-testid="room-item-tr-first-win"]'); await await3d('[data-testid="trophy-inspector"]'); await shot('06-inspector-first-win-austrian-gp-1977-FIXTURE.png')
await clickEl('[data-testid="inspector-close"]'); await wait(600)
await clickEl('[data-testid="room-item-tr-perfect-season"]'); await await3d('[data-testid="trophy-inspector"]'); await shot('07-inspector-unearned-silhouette-how-to-earn-FIXTURE.png')
await clickEl('[data-testid="inspector-close"]'); await wait(600)
await scrollTo('[data-testid="room-shelf-championship"]', 80); await shot('08-trophy-room-shelf-list-hints-and-progress-FIXTURE.png')
await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 })
await clickEl('[data-testid="room-tab-awards"]'); await await3d('[data-testid="trophy-cabinet-3d"]'); await shot('09-awards-regional-circuit-car-of-the-month-FIXTURE.png')
await scrollTo('[data-testid="room-shelf-region"]', 80); await shot('10-awards-shelves-FIXTURE.png')
await clickEl('[data-testid="room-item-aw-region-british"]'); await await3d('[data-testid="trophy-inspector"]'); await shot('11-inspector-british-championship-lion-FIXTURE.png')
await clickEl('[data-testid="inspector-close"]'); await wait(600)
if (await page.locator('[data-testid^="room-item-aw-month-2"]').count()) { await clickEl('[data-testid^="room-item-aw-month-2"]'); await await3d('[data-testid="trophy-inspector"]'); await shot('12-inspector-car-of-the-month-november-FIXTURE.png'); await clickEl('[data-testid="inspector-close"]'); await wait(600) }
await page.evaluate(() => { document.querySelector('.page').scrollTop = 0 })
await clickEl('[data-testid="room-tab-collectibles"]'); await await3d('[data-testid="trophy-cabinet-3d"]'); await shot('13-collectibles-funko-figures-personal-use.png')
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: true } }) })
await clickEl('[data-testid="room-tab-achievements"]'); await await3d('[data-testid="trophy-cabinet-3d"]'); await shot('14-reduced-motion-still-cabinet-FIXTURE.png')
await page.evaluate(() => { const A = window.__apexApp; A.setState({ settings: { ...A.getState().settings, reducedMotion: false } }) })
await ctab('trophies'); await shot('15-trophies-tab-replica-stills-FIXTURE.png')
await ctab('hub'); await scrollTo('[data-testid="hub-trophy-room"]', 200); await shot('16-hub-trophy-cabinet-card-FIXTURE.png')
await ctab('driver'); await wait(2500); await scrollTo('[data-testid="racewear-helmets"]', 140); await shot('17-attire-shop-all-11-helmets-FIXTURE.png')
await tabBtn('Gloves'); await wait(1200); await scrollTo('[data-testid="racewear-gloves"]', 140); await shot('18-attire-shop-all-gloves-renault-locked-FIXTURE.png')
await ctab('about'); await scrollTo('[data-testid="trophy-credits"]', 80); await shot('19-about-trophy-room-credits.png')
await app.close()
console.log('done ->', outDir)
