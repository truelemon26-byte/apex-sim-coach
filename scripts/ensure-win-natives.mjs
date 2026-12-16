// v1.5.5: the Windows installer is built on Linux, where npm only installs koffi's Linux native package. Without
// @koromix/koffi-win32-x64 the packaged app cannot load koffi, so Assetto Corsa shared memory (live laps, damage,
// pit-return auto end, restart detection) silently never works on Windows (found on Smokey's 1.5.4 install).
// This fetches the win32-x64 package matching the installed koffi version into node_modules before electron-builder runs.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const root = process.cwd()
const ver = JSON.parse(readFileSync(join(root, 'node_modules/koffi/package.json'), 'utf8')).version
const dest = join(root, 'node_modules/@koromix/koffi-win32-x64')
const node = join(dest, 'win32_x64/koffi.node')
const have = existsSync(join(dest, 'package.json')) ? JSON.parse(readFileSync(join(dest, 'package.json'), 'utf8')).version : null
if (have === ver && existsSync(node)) { console.log(`[win-natives] @koromix/koffi-win32-x64@${ver} present`); process.exit(0) }
const tmp = mkdtempSync(join(tmpdir(), 'koffi-win-'))
execFileSync('npm', ['pack', `@koromix/koffi-win32-x64@${ver}`, '--silent'], { cwd: tmp, stdio: ['ignore', 'pipe', 'inherit'] })
rmSync(dest, { recursive: true, force: true }); mkdirSync(dest, { recursive: true })
execFileSync('tar', ['xzf', join(tmp, `koromix-koffi-win32-x64-${ver}.tgz`), '-C', dest, '--strip-components=1'])
rmSync(tmp, { recursive: true, force: true })
const head = readFileSync(node).subarray(0, 2).toString('latin1')
if (head !== 'MZ') { console.error('[win-natives] koffi.node is not a Windows PE file'); process.exit(1) }
console.log(`[win-natives] installed @koromix/koffi-win32-x64@${ver}`)
