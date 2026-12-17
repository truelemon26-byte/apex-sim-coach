// v1.5.38: also fail if the cold-start intro video is missing from the packaged resources.
// v1.5.5: fail the Windows build if the unpacked app lacks koffi's Windows native module.
import { existsSync, readFileSync } from 'node:fs'
const f = 'release-artifacts/win-unpacked/resources/app.asar.unpacked/node_modules/@koromix/koffi-win32-x64/win32_x64/koffi.node'
if (!existsSync(f)) { console.error('[verify-win] missing ' + f); process.exit(1) }
const b = readFileSync(f)
const pe = b.readUInt32LE(0x3c)
if (b.subarray(0, 2).toString('latin1') !== 'MZ' || b.subarray(pe, pe + 4).toString('latin1') !== 'PE\0\0' || b.readUInt16LE(pe + 4) !== 0x8664) { console.error('[verify-win] koffi.node is not a PE32+ x86-64 DLL'); process.exit(1) }
console.log('[verify-win] koffi.node OK (PE32+ x86-64, ' + b.length + ' bytes)')
const intro = 'release-artifacts/win-unpacked/resources/startup/intro.webm'
if (!existsSync(intro)) { console.error('[verify-win] missing ' + intro); process.exit(1) }
const ib = readFileSync(intro)
if (ib.length < 1_000_000 || ib.readUInt32BE(0) !== 0x1a45dfa3 || !ib.subarray(0, 65536).toString('latin1').includes('V_VP9')) { console.error('[verify-win] intro.webm is not a VP9 WebM'); process.exit(1) }
console.log('[verify-win] intro.webm OK (' + ib.length + ' bytes)')
// v1.5.38 audit: the six full-detail licence models must be packaged too (apexlicence:// serves them from resources/licences/models)
for (const m of ['rookie', 'class-d', 'class-c', 'class-b', 'class-a', 'pro']) {
  const f = 'release-artifacts/win-unpacked/resources/licences/models/' + m + '.glb'
  if (!existsSync(f)) { console.error('[verify-win] missing ' + f); process.exit(1) }
  const g = readFileSync(f)
  if (g.length < 1_000_000 || g.subarray(0, 4).toString('latin1') !== 'glTF') { console.error('[verify-win] ' + f + ' is not a full-detail GLB'); process.exit(1) }
}
console.log('[verify-win] 6 licence models OK')
