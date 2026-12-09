// v1.1 screenshots of the BUILT app. Usage: npm run build && xvfb-run -a -s "-screen 0 1600x1000x24" node scripts/screenshots-1.1.mjs
// The box has no sims installed, so the track library is pointed at a GENERATED AC-format fixture folder
// ("Fixture Raceway", procedurally drawn — not a real circuit) to exercise the real scanner and AI-line reader.
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'screenshots-1.1'); mkdirSync(outDir, { recursive: true })
const only = process.argv.slice(2)

// ---------- generated AC fixture
function aiBytes(pts) {
  const n = pts.length, dv = new DataView(new ArrayBuffer(16 + n * 20))
  dv.setInt32(0, 7, true); dv.setInt32(4, n, true)
  let len = 0
  pts.forEach((p, i) => { if (i) len += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); const o = 16 + i * 20; dv.setFloat32(o, p.x, true); dv.setFloat32(o + 4, 0, true); dv.setFloat32(o + 8, p.z, true); dv.setFloat32(o + 12, len, true); dv.setInt32(o + 16, i, true) })
  return { buf: new Uint8Array(dv.buffer), len }
}
function circuit(R, a, b, c, n = 1400) {
  const pts = []
  for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2; const r = R * (1 + a * Math.sin(3 * t) + b * Math.cos(5 * t + 0.6) + c * Math.sin(2 * t + 1.1)); pts.push({ x: r * Math.cos(t), z: r * Math.sin(t) * 0.72 }) }
  return pts
}
const fx = mkdtempSync(join(tmpdir(), 'apex-acfixture-'))
const mk = (id, layout, name, pts, extra = {}) => {
  const ui = layout ? join(fx, id, 'ui', layout) : join(fx, id, 'ui'); mkdirSync(ui, { recursive: true })
  const aiDir = layout ? join(fx, id, layout, 'ai') : join(fx, id, 'ai'); mkdirSync(aiDir, { recursive: true })
  const { buf, len } = aiBytes(pts)
  writeFileSync(join(aiDir, 'fast_lane.ai'), buf)
  writeFileSync(join(ui, 'ui_track.json'), JSON.stringify({ name, length: `${Math.round(len)}m`, country: 'Great Britain', author: 'Apex test fixture', tags: ['circuit', 'fixture'], pitboxes: 24, description: 'Generated test track used to exercise the AC scanner on a machine without Assetto Corsa installed.', ...extra }))
}
mk('fixture_raceway', null, 'Fixture Raceway', circuit(520, 0.18, 0.09, 0.12))
mk('fixture_park', 'national', 'Fixture Park', circuit(380, 0.12, 0.14, 0.05), { configuration: 'National' })
mk('fixture_park', 'club', 'Fixture Park', circuit(300, 0.1, 0.06, 0.08), { configuration: 'Club' })

const shot = async (page, name, target) => { if (only.length && !only.includes(name)) return; await page.mouse.move(5, 990); await page.waitForTimeout(400); await (target ?? page).screenshot({ path: join(outDir, `${name}.png`) }); console.log('saved', name) }
const launch = async (dataDir) => {
  const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
  const page = await app.firstWindow()
  page.on('pageerror', (e) => console.log('[pageerror]', e.message))
  page.on('console', (m) => { if (m.type() === 'error') console.log('[renderer]', m.text().slice(0, 240)) })
  await page.setViewportSize({ width: 1560, height: 960 }).catch(() => {})
  await page.waitForSelector('.sidebar', { timeout: 30000 })
  await page.waitForTimeout(2500)
  return { app, page }
}
const nav = async (page, label) => { await page.locator('.nav-item', { hasText: label }).first().click(); await page.waitForTimeout(2200) }
const scrollTo = async (page, text) => { await page.locator('.card-title, .card h3, .card', { hasText: text }).first().scrollIntoViewIfNeeded(); await page.waitForTimeout(900) }

// ---------- 1) onboarding (fresh install, no profile)
{
  const { app, page } = await launch(mkdtempSync(join(tmpdir(), 'apex-onb-')))
  await page.waitForSelector('.onboard-step', { timeout: 10000 })
  await page.locator('input[placeholder="e.g. Liam Gate"]').fill('Liam Gate')
  await page.locator('input[placeholder="What the coach calls you"]').fill('Liam')
  await page.waitForTimeout(800)
  await shot(page, '01-onboarding')
  for (let i = 0; i < 4; i++) { await page.locator('button', { hasText: 'Next' }).click(); await page.waitForTimeout(900) }
  await shot(page, '02-onboarding-level')
  await app.close()
}

// ---------- 2) main run with a profile and the fixture folder
const dataDir = mkdtempSync(join(tmpdir(), 'apex-shots11-'))
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 44 * 86400000).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac', 'acc', 'iracing', 'lmu'], rig: { input: 'wheel', wheel: 'Fanatec CSL DD 8 Nm', pedals: 'CSL Pedals LC', loadCell: true, screens: 'ultrawide' }, disciplines: ['gt', 'endurance'], experience: 'none', level: 'semipro', goals: ['Brands Hatch Indy under 49.5 s', 'Earn iRacing D licence', 'First clean league race'], targetLicence: 'D' }))
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: fx }], driverName: 'Liam' }))
const { app, page } = await launch(dataDir)
// a few app-open days so attendance looks like a real week
await page.evaluate(async () => { const p = await window.apex.progress.get(); const d = new Date(); const k = (x) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; const days = new Set(p.logins ?? []); for (const back of [0, 1, 3, 6, 8, 9, 13, 15, 20]) { const x = new Date(d); x.setDate(x.getDate() - back); days.add(k(x)) } p.logins = [...days]; await window.apex.progress.set(p) })
await page.reload(); await page.waitForSelector('.sidebar'); await page.waitForTimeout(3000)

await nav(page, 'Driver Profile'); await page.waitForTimeout(2500); await shot(page, '03-profile')
await page.locator('.page').evaluate((el) => el.scrollTo(0, 820)); await page.waitForTimeout(1500); await shot(page, '04-profile-skills-attendance')
await page.locator('.page').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await page.waitForTimeout(1500); await shot(page, '05-profile-academy-badges')
await nav(page, 'Dashboard'); await page.waitForTimeout(1500); await shot(page, '06-dashboard')

await page.locator('.nav-item', { hasText: 'Settings' }).click(); await page.waitForTimeout(2000)
await shot(page, '07-learning-level')
await scrollTo(page, 'Voice'); await shot(page, '08-voice-settings')

await nav(page, 'Track Library'); await page.waitForTimeout(3500); await shot(page, '09-track-library')
await page.locator('.tab, button', { hasText: /^Assetto Corsa$/ }).last().click(); await page.waitForTimeout(1500); await shot(page, '09b-track-library-ac-mods')
await page.locator('.tab, button', { hasText: /^All$/ }).first().click(); await page.waitForTimeout(800)
await page.locator('.track-tile', { hasText: 'Brands Hatch Indy' }).first().click(); await page.waitForTimeout(4500); await shot(page, '10-track-breakdown')
await page.locator('.page').evaluate((el) => el.scrollTo(0, 900)); await page.waitForTimeout(1500); await shot(page, '11-track-breakdown-corners')
await page.locator('.page').evaluate((el) => el.scrollTo(0, el.scrollHeight)); await page.waitForTimeout(1500); await shot(page, '12-track-strategy')
await nav(page, 'Track Library'); await page.waitForTimeout(1500)
await page.locator('.track-tile', { hasText: 'Fixture Raceway' }).first().click(); await page.waitForTimeout(4500); await shot(page, '13-track-breakdown-ac-fixture')

await nav(page, '12-Month Programme'); await page.waitForTimeout(1500)
await page.locator('.yt-thumb').first().scrollIntoViewIfNeeded(); await page.waitForTimeout(500)
await page.locator('.yt-thumb').first().click(); await page.waitForTimeout(9000)
await page.locator('.yt').first().evaluate((el) => el.closest('.card').scrollIntoView({ block: 'end' })); await page.waitForTimeout(800)
await shot(page, '14-lesson-video')
// answer the quick check: first two right, last one wrong (shows both states)
const keyPoints = await page.locator('.card-title:has-text("Key points")').locator('xpath=..').locator('div.row').allInnerTexts()
const kp = keyPoints.map((t) => t.replace(/^\d+\s*/, '').trim())
const cards = page.locator('.stat-label:has-text("Quick check")').locator('xpath=../..').locator('div.grid > div')
for (let i = 0; i < 3; i++) {
  const btns = cards.nth(i).locator('button'); const texts = (await btns.allInnerTexts()).map((t) => t.trim())
  const right = texts.findIndex((t) => kp.includes(t))
  await btns.nth(i < 2 ? right : (right + 1) % texts.length).click(); await page.waitForTimeout(700)
}
await page.locator('.stat-label:has-text("Quick check")').scrollIntoViewIfNeeded(); await page.locator('.page').evaluate((el) => el.scrollBy(0, 420)); await page.waitForTimeout(900)
await shot(page, '15-lesson-quiz-drill')

await nav(page, 'Garage & Setup'); await page.locator('.tab', { hasText: 'SimHub' }).click(); await page.waitForTimeout(1500)
await page.locator('button', { hasText: 'Test connection' }).click(); await page.waitForTimeout(2500)
await shot(page, '16-simhub-setup')
await nav(page, 'Race Coach'); await page.waitForTimeout(1500)
await page.locator('form input.input').fill('What gears and brake boards here?'); await page.locator('form button[type=submit]').click(); await page.waitForTimeout(1500)
await page.locator('.card-title, .card', { hasText: 'Your plan' }).first().evaluate((el) => el.scrollIntoView({ block: 'start' })); await page.locator('.page').evaluate((el) => el.scrollBy(0, -30)); await page.waitForTimeout(1000)
await shot(page, '17-coach-plan')
await nav(page, 'Tips Library'); await page.locator('button', { hasText: 'Braking' }).first().click(); await page.waitForTimeout(1500); await shot(page, '18-tips-video')
await app.close()
console.log('done ->', outDir)
