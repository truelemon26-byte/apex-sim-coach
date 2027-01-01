// Builds the combined patch payload: files in <newOut> that differ from or are absent in <baseOut>
// (or optional <extraBaseOut>, e.g. 1.0.56 with the earlier dealer patch applied),
// plus a manifest listing replaced/added files and stale files from either base that disappeared.
// usage: node scripts/make-dealer-patch.mjs <baseOutDir> <newOutDir> <patchDir> [extraBaseOutDir]
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, mkdirSync, copyFileSync, writeFileSync, rmSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'

const [baseDir, newDir, patchDir, extraBaseDir] = process.argv.slice(2)
function walk(root, rel = '') {
  const out = []
  for (const name of readdirSync(join(root, rel))) {
    const r = rel ? rel + '/' + name : name
    if (statSync(join(root, r)).isDirectory()) out.push(...walk(root, r))
    else out.push(r)
  }
  return out
}
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
const base = new Map(walk(baseDir).map((f) => [f, sha(join(baseDir, f))]))
const extra = extraBaseDir && existsSync(extraBaseDir)
  ? new Map(walk(extraBaseDir).map((f) => [f, sha(join(extraBaseDir, f))]))
  : null
const next = new Map(walk(newDir).map((f) => [f, sha(join(newDir, f))]))

const replace = [...next]
  .filter(([f, h]) => !f.endsWith('.map') && (base.get(f) !== h || (extra !== null && extra.get(f) !== h)))
  .map(([f]) => 'out/' + f)
  .sort()

const baseKeys = new Set([...base.keys(), ...(extra ? extra.keys() : [])])
const del = [...baseKeys]
  .filter((f) => !next.has(f) && !f.endsWith('.map'))
  .map((f) => 'out/' + f)
  .sort()

if (existsSync(join(patchDir, 'files'))) rmSync(join(patchDir, 'files'), { recursive: true, force: true })
let bytes = 0
for (const p of replace) {
  const src = join(newDir, p.slice(4))
  const dst = join(patchDir, 'files', p)
  mkdirSync(dirname(dst), { recursive: true })
  copyFileSync(src, dst)
  bytes += statSync(src).size
}
const manifest = { version: '1.0.56', base: 'f4a6197+6783b31', replace, delete: del }
writeFileSync(join(patchDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log(JSON.stringify(manifest, null, 2))
console.log('patch payload bytes:', bytes)
const unexpected = [...replace, ...del].filter((p) => !p.startsWith('out/'))
if (unexpected.length) { console.error('Unexpected non-out changes: ' + unexpected.join(', ')); process.exit(1) }
if (bytes > 40 * 1024 * 1024) { console.error('Patch unexpectedly large: ' + bytes); process.exit(1) }
if (!replace.includes('out/renderer/index.html')) { console.error('index.html not in patch'); process.exit(1) }
