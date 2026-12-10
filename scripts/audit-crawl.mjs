// v1.4.3 audit crawler: visits every route, tab, mechanics topic and career tab of the BUILT app,
// logs console errors / React warnings / page errors / main-process IPC errors and runs DOM checks
// (empty main, stuck-hidden text, horizontal overflow, suspicious text, US spellings, a11y basics).
// Usage: npx electron-vite build && xvfb-run -a -s "-screen 0 1920x1200x24" node scripts/audit-crawl.mjs <outDir> <width> <height> [onboarding]
// DATA: temp data dir; demo sessions are the app's own labelled demo data; career is FIXTURE-seeded.
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = process.argv[2] ?? join(root, 'audit-out'); mkdirSync(outDir, { recursive: true })
const W = +(process.argv[3] ?? 1280), H = +(process.argv[4] ?? 720)
const onboardingRun = process.argv[5] === 'onboarding'
const SHOTS = process.env.AUDIT_SHOTS !== '0'
const dataDir = mkdtempSync(join(tmpdir(), 'apex-audit-'))
const day = 86400000
if (!onboardingRun) writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date(Date.now() - 70 * day).toISOString(), onboarded: true, name: 'Liam Gate', nickname: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], rig: { input: 'wheel', loadCell: false, screens: 'single' }, disciplines: ['gt'], experience: 'none', level: 'semipro', goals: [] }))
const fixtureAc = join(root, 'scripts', 'fixtures', 'ac-content-FIXTURE')
writeFileSync(join(dataDir, 'settings.json'), JSON.stringify({ trackFolders: [{ sim: 'ac', path: fixtureAc }], driverName: 'Liam', programmeStart: new Date(Date.now() - 60 * day).toISOString(), voice: { nudges: false, enabled: false, menuNarration: false, coachVoice: false, volume: 0 } }))

const report = { viewport: `${W}x${H}`, screens: [], console: [], pageErrors: [], mainErrors: [] }
const app = await electron.launch({ args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'], env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' } })
app.process().stderr?.on('data', (d) => { const s = d.toString(); if (/Error|error|Unhandled|reject/.test(s) && !/GPU|dbus|gpu|viz|Fontconfig|libva|vaapi|ALSA|Gtk|Gdk/.test(s)) report.mainErrors.push(s.slice(0, 400)) })
const page = await app.firstWindow()
let where = 'boot'
page.on('pageerror', (e) => report.pageErrors.push({ where, msg: e.message.slice(0, 400) }))
page.on('console', (m) => { const t = m.type(); const x = m.text(); if (t === 'error' || (t === 'warning' && /Warning:|React|key/.test(x))) report.console.push({ where, type: t, msg: x.slice(0, 400) }) })
await page.waitForSelector('.app', { timeout: 30000 })
await app.evaluate(({ BrowserWindow }, [w, h]) => { const b = BrowserWindow.getAllWindows()[0]; b.setMinimumSize(800, 600); b.setContentSize(w, h); b.show() }, [W, H])
await page.setViewportSize({ width: W, height: H }).catch(() => {})
await page.evaluate(() => { window.__apexMute = true })
await page.waitForTimeout(2500)
const wait = (ms) => page.waitForTimeout(ms)
let n = 0
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50)

async function analyse(name) {
  where = name
  await wait(250)
  const r = await page.evaluate(() => {
    const main = document.querySelector('.main') || document.body
    const pg = main.querySelector('.page') || main
    const text = main.innerText || ''
    const out = { textLen: text.trim().length, nodes: document.querySelectorAll('*').length, issues: [] }
    // horizontal overflow
    if (pg.scrollWidth > pg.clientWidth + 2) out.issues.push(`h-overflow page scrollWidth ${pg.scrollWidth} > ${pg.clientWidth}`)
    const mr = main.getBoundingClientRect()
    const over = []
    main.querySelectorAll('*').forEach((el) => {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) return
      if (r.right > mr.right + 4 && r.left < mr.right) {
        let p = el.parentElement, clipped = false
        while (p && p !== main) { const cs = getComputedStyle(p); if (/(hidden|auto|scroll|clip)/.test(cs.overflowX) && p.getBoundingClientRect().right <= mr.right + 4) { clipped = true; break } p = p.parentElement }
        if (!clipped) over.push(`${el.tagName.toLowerCase()}.${(el.className?.baseVal ?? el.className ?? '').toString().split(' ')[0]} "${(el.innerText || el.getAttribute?.('aria-label') || '').slice(0, 40)}" right=${Math.round(r.right)}`)
      }
    })
    if (over.length) out.issues.push(`overflow-right x${over.length}: ${over.slice(0, 3).join(' | ')}`)
    // stuck hidden text (accumulated opacity ~0) inside main
    const hidden = []
    main.querySelectorAll('h1,h2,h3,p,.card,button,.stat-label').forEach((el) => {
      const t = (el.innerText || '').trim(); if (t.length < 3) return
      let o = 1, p = el; while (p && p !== document.body) { o *= +getComputedStyle(p).opacity; p = p.parentElement }
      const r = el.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return // off-screen = whileInView, not stuck
      if (o < 0.05) hidden.push(t.slice(0, 40))
    })
    if (hidden.length) out.issues.push(`stuck-hidden x${hidden.length}: ${hidden.slice(0, 4).join(' | ')}`)
    // suspicious text
    const sus = text.match(/\b(coming soon|todo|tbd|lorem ipsum|undefined|NaN|\[object Object\]|Infinity)\b/gi)
    if (sus) out.issues.push(`suspicious text: ${[...new Set(sus)].join(', ')}`)
    const us = text.match(/\b(color|colors|colored|center|centered|favorite|favorites|analyze|analyzed|analyzing|tire|tires|gray|behavior|behaviors|optimize|optimized|organize|realize|meters|liter|liters|defense|catalog|modeled|traveled|canceled|program)\b/g)
    if (us) out.issues.push(`US spelling?: ${[...new Set(us)].join(', ')}`)
    // a11y basics
    const unl = [...main.querySelectorAll('button')].filter((b) => !(b.innerText || '').trim() && !b.getAttribute('aria-label') && !b.getAttribute('title'))
    if (unl.length) out.issues.push(`a11y: ${unl.length} icon-only button(s) without aria-label/title`)
    const noalt = [...main.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt'))
    if (noalt.length) out.issues.push(`a11y: ${noalt.length} img without alt`)
    const broken = [...main.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute('src'))
    if (broken.length) out.issues.push(`broken img x${broken.length}: ${broken.slice(0, 2).map((i) => i.getAttribute('src').slice(0, 60)).join(' | ')}`)
    const dis = [...main.querySelectorAll('button[disabled]')].filter((b) => !b.getAttribute('title') && !b.closest('[data-explained]'))
    if (dis.length) out.issues.push(`disabled w/o reason x${dis.length}: ${dis.slice(0, 4).map((b) => (b.innerText || '').trim().slice(0, 30)).join(' | ')}`)
    if (out.textLen < 200) out.issues.push(`thin/empty main (${out.textLen} chars)`)
    return out
  })
  const file = `${String(++n).padStart(3, '0')}-${slug(name)}.png`
  if (SHOTS) await page.screenshot({ path: join(outDir, file) })
  report.screens.push({ name, file, ...r })
  console.log(`${file}  len=${r.textLen} nodes=${r.nodes}  ${r.issues.join(' ; ')}`)
}
const navTo = async (id) => { await page.locator(`[data-narrate-key="menu.${id}"]`).first().evaluate((el) => el.click()); await wait(1800); await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 }) }
async function crawlTabs(prefix, depth = 0, seen = new Set()) {
  const labels = await page.$$eval('.main .tabs .tab', (els) => els.map((e) => (e.innerText || '').trim()))
  for (const l of labels) {
    if (seen.has(l) || !l) continue
    seen.add(l)
    const ok = await page.locator('.main .tabs .tab', { hasText: l }).first().evaluate((el) => { el.click(); return true }).catch(() => false)
    if (!ok) continue
    await wait(1300)
    await analyse(`${prefix} › ${l}`)
    if (depth < 1) await crawlTabs(`${prefix} › ${l}`, depth + 1, seen)
  }
}

if (onboardingRun) {
  for (let i = 0; i < 8; i++) {
    await analyse(`onboarding step ${i + 1}`)
    const next = page.locator('.onboarding button, [class*=onboard] button', { hasText: /Next|Continue|Let|Start|Finish|Done/ }).last()
    if (!(await next.count())) break
    await next.evaluate((el) => el.click()).catch(() => {})
    await wait(1500)
  }
  await page.evaluate(() => { const p = document.querySelector('.main'); return p?.innerText?.length })
  writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2))
  await app.close(); process.exit(0)
}

const ROUTES = ['dashboard', 'profile', 'live', 'tracks', 'challenges', 'legends', 'sessions', 'analysis', 'coach', 'programme', 'tips', 'goals', 'mechanics', 'garage', 'settings']
for (const r of ROUTES) {
  await navTo(r)
  await analyse(r)
  if (r !== 'mechanics') await crawlTabs(r)
  if (r === 'tracks') {
    const ok = await page.locator('.main .card').filter({ hasText: /Brands|Silverstone|Monza|Vallelunga|Magione|Spa/ }).first().evaluate((el) => { el.click(); return true }).catch(() => false)
    if (ok) { await wait(2000); await analyse('track breakdown (first track)'); await crawlTabs('track breakdown') }
  }
  if (r === 'sessions') {
    const ok = await page.locator('.main tr, .main .card, .main [data-session]').filter({ hasText: /:\d\d\.\d/ }).first().evaluate((el) => { el.click(); return true }).catch(() => false)
    if (ok) { await wait(2000); await analyse('session opened') }
  }
  if (r === 'programme') {
    const ok = await page.locator('.main button, .main .card').filter({ hasText: /Week 1\b|Lesson|Start/ }).first().evaluate((el) => { el.click(); return true }).catch(() => false)
    if (ok) { await wait(1800); await analyse('programme item opened') }
  }
  if (r === 'legends') {
    const ok = await page.locator('.main .track-tile').nth(2).evaluate((el) => { el.click(); return true }).catch(() => false)
    if (ok) { await wait(1800); await analyse('legends card opened') }
  }
}
// Mechanics explainers: every topic, with the Brake-bias depth contract
await navTo('mechanics')
const topics = await page.$$eval('.main .nav-item', (els) => els.map((e) => e.getAttribute('data-narrate')))
report.mechanics = []
for (const t of topics) {
  await page.locator(`.main .nav-item[data-narrate="${t}"]`).first().evaluate((el) => el.click())
  await wait(1100)
  await page.evaluate(() => { const p = document.querySelector('.page'); if (p) p.scrollTop = 0 })
  const d = await page.evaluate(() => Object.fromEntries(['mech-header', 'mech-diagram', 'mech-how', 'mech-more', 'mech-less', 'mech-tip', 'mech-symptoms'].map((k) => { const el = document.querySelector(`[data-testid="${k}"]`); return [k, !!el && +getComputedStyle(el).opacity > 0.5] })))
  report.mechanics.push({ topic: t, ...d })
  await analyse(`mechanics › ${t}`)
}
await page.locator('.main .tabs .tab', { hasText: 'Setup by track' }).first().evaluate((el) => el.click()).catch(() => {})
await wait(1500); await analyse('mechanics › Setup by track & car')
// Career: start + FIXTURE seed, then all 12 tabs
await navTo('career')
await analyse('career start (unstarted)')
await page.locator('button', { hasText: 'Start my career' }).first().evaluate((el) => el.click()).catch(() => {})
await wait(2500)
await analyse('career after start (garage gate)')
await page.evaluate(() => {
  const E = window.__apexCareerEngine, S = window.__apexCareer.getState()
  const cars = S.cars(), car = (id) => cars.find((c) => c.id === id)
  let st = S.st
  st = E.tx(st, 160000, 'prize', 'FIXTURE credits (audit seed)', 'fixture')
  st = E.buyGarage(st, 'unit'); st = E.buyCar(st, car('hh-abarth500'))
  S.save(st); window.__apexCareer.setState({ unlockQueue: [], celebration: null })
})
await wait(1500)
for (const t of ['hub', 'dealer', 'garage', 'driver', 'licences', 'season', 'weekend', 'rivals', 'trophies', 'team', 'ledger', 'about']) {
  await page.evaluate((t) => { window.__apexCareerTab(t); window.__apexCareer.setState({ unlockQueue: [], celebration: null }) }, t)
  await wait(1800)
  await analyse(`career › ${t}`)
  await crawlTabs(`career › ${t}`)
}
// Wheel & pedals (garage tab) is crawled by crawlTabs; settings toggles reduced motion check
writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 2))
console.log('console', report.console.length, 'pageErrors', report.pageErrors.length, 'mainErrors', report.mainErrors.length)
await app.close()
