// Builds the dealership patch payload: files in <newOut> that differ from or are absent in <baseOut>,
// plus a manifest listing replaced/added files and files that disappeared.
// usage: node scripts/make-dealer-patch.mjs <baseOutDir> <newOutDir> <patchDir>
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'

const [baseDir, newDir, patchDir] = process.argv.slice(2)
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
const next = new Map(walk(newDir).map((f) => [f, sha(join(newDir, f))]))
const replace = [...next].filter(([f, h]) => !f.endsWith('.map') && base.get(f) !== h).map(([f]) => 'out/' + f).sort()
const del = [...base.keys()].filter((f) => !next.has(f) && !f.endsWith('.map')).map((f) => 'out/' + f).sort()
let bytes = 0
for (const p of replace) {
  const src = join(newDir, p.slice(4))
  const dst = join(patchDir, 'files', p)
  mkdirSync(dirname(dst), { recursive: true })
  copyFileSync(src, dst)
  bytes += statSync(src).size
}
const manifest = { version: '1.0.56', base: 'f4a6197', replace, delete: del }
writeFileSync(join(patchDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log(JSON.stringify(manifest, null, 2))
console.log('patch payload bytes:', bytes)
const unexpected = [...replace, ...del].filter((p) => !p.startsWith('out/renderer/'))
if (unexpected.length) { console.error('Unexpected non-renderer changes: ' + unexpected.join(', ')); process.exit(1) }
if (bytes > 20 * 1024 * 1024) { console.error('Patch unexpectedly large'); process.exit(1) }
if (!replace.includes('out/renderer/index.html')) { console.error('index.html not in patch'); process.exit(1) }
