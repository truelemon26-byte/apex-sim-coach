// Build a delta update between two unpacked Windows app directories.
// Usage:
//   node scripts/build-delta-update.mjs --from <dir> --to <dir> --from-version 1.0.56 --to-version 1.0.57 --out <dir>
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, copyFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { spawnSync } from 'node:child_process'

function arg(name, fallback = '') {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : fallback
}

const fromDir = arg('--from')
const toDir = arg('--to')
const fromVersion = arg('--from-version')
const toVersion = arg('--to-version')
const outDir = arg('--out', 'release-artifacts/delta')
if (!fromDir || !toDir || !fromVersion || !toVersion) {
  console.error('Usage: node scripts/build-delta-update.mjs --from <dir> --to <dir> --from-version <ver> --to-version <ver> --out <dir>')
  process.exit(1)
}

function walk(root, dir = root, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    const stat = statSync(path)
    if (stat.isDirectory()) walk(root, path, out)
    else out.push(relative(root, path).replaceAll('\\', '/'))
  }
  return out
}

async function sha256File(path) {
  const hash = createHash('sha256')
  const stream = createReadStream(path)
  for await (const chunk of stream) hash.update(chunk)
  return hash.digest('hex')
}

const fromFiles = new Set(walk(fromDir))
const toFiles = walk(toDir)
const changed = []
for (const file of toFiles) {
  const next = join(toDir, file)
  const prev = join(fromDir, file)
  const nextHash = await sha256File(next)
  if (!fromFiles.has(file) || !existsSync(prev) || (await sha256File(prev)) !== nextHash) {
    changed.push({ path: file, sha256: nextHash, bytes: statSync(next).size })
  }
}

mkdirSync(outDir, { recursive: true })
const stage = join(outDir, 'stage')
mkdirSync(join(stage, 'payload'), { recursive: true })
for (const file of changed) {
  const dest = join(stage, 'payload', file.path)
  mkdirSync(dirname(dest), { recursive: true })
  copyFileSync(join(toDir, file.path), dest)
}
const manifest = {
  fromVersion,
  toVersion,
  fileCount: changed.length,
  files: changed,
}
writeFileSync(join(stage, 'manifest.json'), JSON.stringify(manifest, null, 2))
const zipName = `Apex-Career-Sim-Update-${fromVersion}-to-${toVersion}.zip`
const zipPath = join(outDir, zipName)
// Compress-Archive fails once a payload passes about 2 GB. Windows tar writes a zip Expand-Archive can open.
const packed = process.platform === 'win32'
  ? spawnSync('tar.exe', ['-a', '-c', '-f', zipPath, '-C', stage, 'manifest.json', 'payload'], { stdio: 'inherit' })
  : spawnSync('zip', ['-qr', zipPath, 'manifest.json', 'payload'], { cwd: stage, stdio: 'inherit' })
if (packed.status !== 0 || !existsSync(zipPath)) {
  console.error('Could not write the delta zip.')
  process.exit(packed.status ?? 1)
}
const digest = await sha256File(zipPath)
writeFileSync(join(outDir, `${zipName}.sha256`), `${digest}  ${zipName}\n`)
copyFileSync('scripts/Apply-ApexCareerSimUpdate.ps1', join(outDir, 'Apply-ApexCareerSimUpdate.ps1'))
const updaterHash = await sha256File(join(outDir, 'Apply-ApexCareerSimUpdate.ps1'))
writeFileSync(join(outDir, 'Apply-ApexCareerSimUpdate.ps1.sha256'), `${updaterHash}  Apply-ApexCareerSimUpdate.ps1\n`)
writeFileSync(join(outDir, 'delta-manifest.json'), JSON.stringify({ zipName, digest, updaterHash, fileCount: changed.length, bytes: changed.reduce((n, f) => n + f.bytes, 0) }, null, 2))
console.log(`[delta] ${changed.length} changed files, package ${zipName}`)
console.log(`[delta] sha256 ${digest}`)
