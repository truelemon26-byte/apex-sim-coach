// Render the starter kit the way DriverViewer wears it: driver_158, the scanned overalls,
// the Apex helmet on HelmetMount, bare hands and bare feet. Writes PNGs at least 1600px tall.
import { createServer } from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = fileURLToPath(new URL('..', import.meta.url))
const outDir = process.argv[2] ?? '/tmp/starter-preview'
mkdirSync(outDir, { recursive: true })

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp' }

const server = createServer((req, res) => {
  const url = decodeURIComponent((req.url ?? '/').split('?')[0])
  const rel = normalize(url).replace(/^(\.\.[/\\])+/, '')
  const path = join(root, rel)
  if (!path.startsWith(root)) { res.writeHead(403); res.end(); return }
  try {
    const buf = readFileSync(path)
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'content-length': buf.length })
    res.end(buf)
  } catch {
    res.writeHead(404); res.end('missing ' + url)
  }
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const port = server.address().port

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1400, height: 1800 }, deviceScaleFactor: 1 })
page.on('console', (m) => console.log('[page]', m.type(), m.text()))
page.on('pageerror', (e) => console.error('[pageerror]', e.message))
await page.goto(`http://127.0.0.1:${port}/scripts/preview-starter.html`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
await page.waitForFunction(() => window.__previewReady === true || window.__previewError, null, { timeout: 180_000 })
const early = await page.evaluate(() => window.__previewError)
if (early) throw new Error(early)
const shots = [
  ['preview-starter-front.png', 'front'],
  ['preview-starter-back.png', 'back'],
  ['preview-starter-side.png', 'side'],
  ['preview-starter-34.png', 'threequarter'],
  ['preview-starter-helmet.png', 'helmet']
]
for (const [name, view] of shots) {
  await page.evaluate((v) => window.__shot(v), view)
  await page.waitForTimeout(80)
  const canvas = page.locator('canvas')
  await canvas.screenshot({ path: join(outDir, name) })
  console.log('wrote', join(outDir, name))
}
const info = await page.evaluate(() => window.__previewInfo)
console.log(JSON.stringify(info, null, 2))
await browser.close()
server.close()
