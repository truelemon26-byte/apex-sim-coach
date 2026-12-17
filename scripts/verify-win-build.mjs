// v1.5.5: fail the Windows build if the unpacked app lacks koffi's Windows native module.
import { existsSync, readFileSync } from 'node:fs'
const f = 'release-artifacts/win-unpacked/resources/app.asar.unpacked/node_modules/@koromix/koffi-win32-x64/win32_x64/koffi.node'
if (!existsSync(f)) { console.error('[verify-win] missing ' + f); process.exit(1) }
const b = readFileSync(f)
const pe = b.readUInt32LE(0x3c)
if (b.subarray(0, 2).toString('latin1') !== 'MZ' || b.subarray(pe, pe + 4).toString('latin1') !== 'PE\0\0' || b.readUInt16LE(pe + 4) !== 0x8664) { console.error('[verify-win] koffi.node is not a PE32+ x86-64 DLL'); process.exit(1) }
console.log('[verify-win] koffi.node OK (PE32+ x86-64, ' + b.length + ' bytes)')
