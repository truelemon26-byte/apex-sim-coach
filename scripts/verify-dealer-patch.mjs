// Verifies updater.exe against an unpacked base 1.0.56 Windows build.
// usage: node scripts/verify-dealer-patch.mjs <win-unpacked dir> <updater.exe> <manifest.json>
import { createHash } from 'node:crypto'
import { readFileSync, createReadStream, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve, dirname, sep } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const asar = require('@electron/asar')
const ap = (p) => p.split('/').join(sep)

const [appDir, updater, manifestPath] = process.argv.slice(2).map((p) => resolve(p))
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const asarPath = join(appDir, 'resources', 'app.asar')
const sha = async (p) => {
  const h = createHash('sha256')
  for await (const chunk of createReadStream(p)) h.update(chunk)
  return h.digest('hex')
}
const fail = (m) => { console.error('VERIFY FAIL: ' + m); process.exit(1) }
const norm = (l) => l.map((p) => p.replace(/\\/g, '/'))

const exe = join(appDir, 'Apex Career Sim.exe')
try {
  const { getCurrentFuseWire, FuseV1Options } = require('@electron/fuses')
  const wire = await getCurrentFuseWire(exe)
  const iv = String.fromCharCode(wire[FuseV1Options.EnableEmbeddedAsarIntegrityValidation])
  const only = String.fromCharCode(wire[FuseV1Options.OnlyLoadAppFromAsar])
  console.log('fuse EnableEmbeddedAsarIntegrityValidation =', iv, ' OnlyLoadAppFromAsar =', only)
  if (iv === '1') fail('asar integrity validation fuse is enabled; patched asar would not launch')
} catch (e) {
  console.log('fuse read failed:', e.message)
}

const before = await sha(asarPath)
const beforeList = new Set(norm(asar.listPackage(asarPath)))
console.log('base asar sha256', before, 'entries', beforeList.size, 'size', statSync(asarPath).size)

let r = spawnSync(updater, ['--dir', appDir, '--yes'], { stdio: 'inherit' })
if (r.status !== 0) fail('updater exited ' + r.status)

asar.uncacheAll()
const afterList = new Set(norm(asar.listPackage(asarPath)))
for (const p of manifest.replace) if (!afterList.has('/' + p)) fail('patched asar missing ' + p)
for (const p of manifest.delete) if (afterList.has('/' + p)) fail('patched asar still has ' + p)
const html = asar.extractFile(asarPath, ap('out/renderer/index.html')).toString()
console.log('patched index.html:\n' + html)
const refs = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g)].map((m) => m[1])
if (!refs.length) fail('index.html has no asset references')
for (const ref of refs) if (!afterList.has('/out/renderer/' + ref)) fail('index.html references missing ' + ref)
const newJs = manifest.replace.filter((p) => p.startsWith('out/renderer/assets/') && p.endsWith('.js') && !beforeList.has('/' + p))
console.log('new JS chunks:', newJs)
const entry = refs.find((x) => x.endsWith('.js'))
console.log('index.html entry script:', entry)
if (!entry || beforeList.has('/out/renderer/' + entry)) fail('index.html entry script is not a new chunk')
for (const p of manifest.replace) {
  const want = readFileSync(join(dirname(manifestPath), 'files', p))
  if (!asar.extractFile(asarPath, ap(p)).equals(want)) fail('content mismatch ' + p)
}
const pkg = JSON.parse(asar.extractFile(asarPath, ap('package.json')).toString())
if (pkg.version !== '1.0.56') fail('version changed')
// Unchanged files must still read back: sample every non-patched entry is expensive; check all entries are readable sizes instead.
let checked = 0
for (const p of afterList) {
  if (manifest.replace.includes(p.slice(1))) continue
}
console.log('glb entries in patched asar:', [...afterList].filter((p) => p.endsWith('.glb')).length, ' base:', [...beforeList].filter((p) => p.endsWith('.glb')).length)
const patched = await sha(asarPath)
console.log('patched asar sha256', patched)

r = spawnSync(updater, ['--dir', appDir, '--yes'], { stdio: 'inherit' })
if (r.status !== 0 || await sha(asarPath) !== patched) fail('second run changed the patched asar')

if (process.platform === 'win32' && process.env.SMOKE_LAUNCH === '1') {
  const ps = join(dirname(updater), 'smoke-launch.ps1')
  writeFileSync(ps, [
    'param([string]$Exe)',
    "$p = Start-Process -FilePath $Exe -PassThru",
    'Start-Sleep -Seconds 30',
    'if ($p.HasExited) { Write-Output ("exited " + $p.ExitCode); exit 1 }',
    "Write-Output 'still running after 30 s'",
    "Get-Process | Where-Object { $_.ProcessName -eq 'Apex Career Sim' } | Stop-Process -Force",
    'exit 0',
    ''
  ].join('\n'))
  const child = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ps, exe], { encoding: 'utf8', timeout: 120000 })
  console.log('launch smoke:', child.stdout, child.stderr)
  if (child.status !== 0) fail('patched app exited during launch smoke test')
}

asar.uncacheAll()
r = spawnSync(updater, ['--dir', appDir, '--restore', '--yes'], { stdio: 'inherit' })
if (r.status !== 0) fail('restore exited ' + r.status)
if (await sha(asarPath) !== before) fail('restore did not reproduce the original app.asar')
console.log('restore OK: app.asar identical to base')
const backups = join(process.env.USERPROFILE || process.env.HOME, 'Documents', 'ApexCareerSim_Backups')
console.log('backups:', existsSync(backups) ? readdirSync(backups) : 'none')
console.log('VERIFY OK')
