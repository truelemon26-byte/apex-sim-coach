// Drive-21 NSIS payload is over 2 GiB, so the Windows installer is built with NSISBI.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

function sevenZip() {
  const finder = process.platform === 'win32' ? 'where' : 'which'
  for (const bin of ['7z', '7za', '7z.exe', '7za.exe']) {
    try { execFileSync(finder, [bin], { stdio: 'ignore' }); return bin } catch { /* try the next extractor */ }
  }
  const bundled = join(process.cwd(), 'node_modules', '7zip-bin', process.platform === 'win32' ? join('win', 'x64', '7za.exe') : join('linux', 'x64', '7za'))
  if (existsSync(bundled)) return bundled
  const cache = join(homedir(), '.cache', 'electron-builder', '7zip@1.0.0')
  if (existsSync(cache)) {
    for (const dir of readdirSync(cache)) {
      const bin = join(cache, dir, 'bin', '7za')
      if (existsSync(bin)) return bin
    }
  }
  throw new Error('[nsisbi] 7z or 7za is required to extract NSISBI')
}

const URL = 'https://github.com/SoundSafari/NSISBI-ElectronBuilder/releases/download/1.0.0/nsisbi-electronbuilder-3.10.3.7z'
const SHA512_B64 = 'WRmZUsACjIc2s7bvsFGFRofK31hfS7riPlcfI1V9uFB2Q8s7tidgI/9U16+X0I9X2ZhNxi8N7Z3gKvm6ojvLvg=='
const here = dirname(fileURLToPath(import.meta.url))
const root = join(homedir(), '.cache', 'apex-nsisbi')
const archive = join(root, 'nsisbi-electronbuilder-3.10.3.7z')
const bundle = join(root, 'bundle')

mkdirSync(root, { recursive: true })
if (!existsSync(archive)) {
  execFileSync('curl', ['-fsSL', '-o', archive, URL], { stdio: 'inherit' })
}
const digest = createHash('sha512').update(readFileSync(archive)).digest('base64')
if (digest !== SHA512_B64) throw new Error('[nsisbi] checksum mismatch for ' + archive)
if (!existsSync(join(bundle, 'Bin', 'makensis.exe'))) {
  mkdirSync(bundle, { recursive: true })
  execFileSync(sevenZip(), ['x', '-y', '-o' + bundle, archive], { stdio: 'inherit' })
}
copyFileSync(join(here, 'nsisbi-wineify.py'), join(bundle, 'nsisbi-wineify.py'))
for (const rel of ['linux/makensis', 'mac/makensis']) {
  mkdirSync(join(bundle, rel.split('/')[0]), { recursive: true })
  copyFileSync(join(here, 'nsisbi-makensis.sh'), join(bundle, rel))
  chmodSync(join(bundle, rel), 0o755)
}
console.log(bundle)
