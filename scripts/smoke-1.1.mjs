// v1.1 smoke test of the BUILT app (out/): YouTube embed (error 153 check) and Kokoro voice in the utility worker.
// Usage: xvfb-run -a -s "-screen 0 1600x1000x24" node scripts/smoke-1.1.mjs [kokoroCacheToCopy]
import { _electron as electron } from 'playwright'
import { mkdtempSync, mkdirSync, writeFileSync, cpSync, existsSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'screenshots-1.1', 'smoke'); mkdirSync(out, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'apex-smoke-'))
writeFileSync(join(dataDir, 'profile.json'), JSON.stringify({ created: new Date().toISOString(), onboarded: true, name: 'Liam', initials: 'LG', avatarColour: '#ff2d55', nationality: 'GB', sims: ['ac'], rig: { input: 'wheel', loadCell: false, screens: 'single' }, disciplines: ['gt'], experience: 'none', level: 'semipro', goals: [] }))
const seed = process.argv[2]
if (seed && existsSync(seed)) { cpSync(seed, join(dataDir, 'voice', 'kokoro'), { recursive: true }); console.log('seeded kokoro cache') }

const packaged = process.env.APEX_EXE // optional: path to a packaged binary (tests asar + unpacked native modules)
const app = await electron.launch({ ...(packaged ? { executablePath: packaged, args: ['--no-sandbox', '--disable-gpu-sandbox'] } : { args: [join(root, 'out/main/index.js'), '--no-sandbox', '--disable-gpu-sandbox'] }), env: { ...process.env, APEX_DATA_DIR: dataDir, APEX_SCREENSHOT: '1' } })
const page = await app.firstWindow()
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
page.on('console', (m) => { if (m.type() === 'error') console.log('[renderer]', m.text().slice(0, 200)) })
await page.setViewportSize({ width: 1560, height: 960 }).catch(() => {})
await page.waitForSelector('.sidebar', { timeout: 30000 })
await page.waitForTimeout(2000)
const results = {}

// ---- YouTube
await page.locator('.nav-item', { hasText: '12-Month Programme' }).first().click(); await page.waitForTimeout(2000)
await page.locator('.yt-thumb').first().scrollIntoViewIfNeeded()
await page.locator('.yt-thumb').first().click()
await page.waitForTimeout(9000)
const frame = page.frames().find((f) => f.url().includes('youtube'))
let ytText = ''
if (frame) { try { ytText = await frame.evaluate(() => document.body.innerText.slice(0, 400)) } catch (e) { ytText = 'eval failed: ' + e.message } }
results.youtube = { frameUrl: frame?.url() ?? null, text: ytText, error153: /153|configuration error/i.test(ytText), hasVideo: frame ? await frame.evaluate(() => !!document.querySelector('video')).catch(() => false) : false }
await page.locator('.yt').first().screenshot({ path: join(out, 'youtube-embed.png') })

// ---- Kokoro
const t0 = Date.now()
results.kokoroInstall = await page.evaluate(() => window.apex.voice.installKokoro().then((r) => r, (e) => String(e)))
results.kokoroInstallMs = Date.now() - t0
const synth = async (text) => { const t = Date.now(); const r = await page.evaluate((text) => window.apex.voice.speak({ text, voice: 'en_GB-alba-medium', rate: 1.2, pack: 'default', engine: 'kokoro', kokoroVoice: 'bf_emma' }), text); return { r, ms: Date.now() - t } }
results.kokoro1 = await synth("Right then — nice one. You've got about three tenths in Paddock Hill.")
results.kokoro2 = await synth('Brake at the hundred board and let it roll to the apex.')
if (results.kokoro1.r?.url) { const f = decodeURIComponent(results.kokoro1.r.url.split('f=')[1]); results.kokoroWavBytes = existsSync(f) ? statSync(f).size : 0; if (existsSync(f)) cpSync(f, join(out, 'kokoro-sample.wav')) }
console.log(JSON.stringify(results, null, 2))
await app.close()
