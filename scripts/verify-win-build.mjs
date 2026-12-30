// v1.5.40: also fail if any of the ten collectible GLBs or their stills are missing.
// v1.5.38: also fail if the cold-start intro video is missing from the packaged resources.
// v1.5.5: fail the Windows build if the unpacked app lacks koffi's Windows native module.
import { existsSync, readFileSync } from 'node:fs'
import { readdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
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
// v1.5.40: the ten full-detail rare collectible figures (apexcollectible:// serves them from resources/collectibles)
const coFiles = [...readFileSync('src/shared/career/collectibles.ts', 'utf8').matchAll(/file: '(collectible_[a-z0-9-]+\.glb)'/g)].map((m) => m[1])
if (coFiles.length !== 10) { console.error('[verify-win] expected 10 collectibles in collectibles.ts, found ' + coFiles.length); process.exit(1) }
const coManifest = JSON.parse(readFileSync('resources/collectibles/manifest.json', 'utf8')).models
for (const c of coFiles) {
  const f = 'release-artifacts/win-unpacked/resources/collectibles/' + c
  if (!existsSync(f)) { console.error('[verify-win] missing ' + f); process.exit(1) }
  const g = readFileSync(f)
  const json = JSON.parse(g.subarray(20, 20 + g.readUInt32LE(12)).toString('utf8'))
  const tris = json.meshes.flatMap((m) => m.primitives).reduce((a, p) => a + json.accessors[p.indices].count / 3, 0)
  const want = coManifest[c]
  if (g.subarray(0, 4).toString('latin1') !== 'glTF' || !want || g.length !== want.bytes || tris !== want.sourceTriangles || !(json.extensionsUsed ?? []).includes('EXT_meshopt_compression')) { console.error('[verify-win] ' + f + ' is not the full-detail collectible GLB'); process.exit(1) }
}
console.log('[verify-win] 10 collectible GLBs OK (every source triangle present)')
// v1.5.42: Liam's four full-detail bundled trophies (podium 1st/2nd/3rd + Lights Out; apexaward:// serves them from resources/trophies)
const awManifest = JSON.parse(readFileSync('resources/trophies/manifest.json', 'utf8')).models
const awFiles = ['trophy_podium-1st.glb', 'trophy_podium-2nd.glb', 'trophy_podium-3rd.glb', 'trophy_lights-out.glb']
for (const c of awFiles) {
  const f = 'release-artifacts/win-unpacked/resources/trophies/' + c
  if (!existsSync(f)) { console.error('[verify-win] missing ' + f); process.exit(1) }
  const g = readFileSync(f)
  const json = JSON.parse(g.subarray(20, 20 + g.readUInt32LE(12)).toString('utf8'))
  const tris = json.meshes.flatMap((m) => m.primitives).reduce((a, p) => a + json.accessors[p.indices].count / 3, 0)
  const want = awManifest[c]
  if (g.subarray(0, 4).toString('latin1') !== 'glTF' || !want || g.length !== want.bytes || tris !== want.sourceTriangles || !(json.extensionsUsed ?? []).includes('EXT_meshopt_compression')) { console.error('[verify-win] ' + f + ' is not the full-detail trophy GLB'); process.exit(1) }
}
console.log('[verify-win] 4 bundled trophy GLBs OK (podium 1st/2nd/3rd + Lights Out, every source triangle present)')

// v1.5.39 full audit: the renderer-bundled assets must all be inside app.asar too: the 17 full-detail driver attire GLBs,
// every SFX slot file, the 3 licence ceremony clips and the whole soundtrack (Vite names them <stem>-<hash>.<ext>), plus
// kokoro-js's phonemizer (the offline narrator voice needs it). A missing one used to surface only at run time.
const asarPath = 'release-artifacts/win-unpacked/resources/app.asar'
if (!existsSync(asarPath)) { console.error('[verify-win] missing ' + asarPath); process.exit(1) }
const asar = createRequire(import.meta.url)('@electron/asar')
const packed = asar.listPackage(asarPath).map((p) => p.replace(/\\/g, '/'))
const assetNames = new Set(packed.filter((p) => p.startsWith('/out/renderer/assets/')).map((p) => p.slice('/out/renderer/assets/'.length)))
const esc = (s) => s.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&')
const bundled = (file) => { const dot = file.lastIndexOf('.'); const re = new RegExp('^' + esc(file.slice(0, dot)) + '-[A-Za-z0-9_-]{8}' + esc(file.slice(dot)) + '$'); return [...assetNames].some((a) => re.test(a)) }
const expectDir = (dir, re, want, label) => {
  const files = readdirSync(dir).filter((f) => re.test(f) && statSync(dir + '/' + f).isFile())
  if (want != null && files.length !== want) { console.error('[verify-win] expected ' + want + ' ' + label + ' in ' + dir + ', found ' + files.length); process.exit(1) }
  const missing = files.filter((f) => !bundled(f))
  if (missing.length) { console.error('[verify-win] ' + label + ' missing from app.asar: ' + missing.join(', ')); process.exit(1) }
  console.log('[verify-win] ' + files.length + ' ' + label + ' OK')
}
expectDir('src/renderer/src/assets/attire3d', /\.glb$/, 17, 'driver attire GLBs')
expectDir('resources/voiceover/sfx', /^sfx\..+\.(mp3|wav|ogg|oga|flac|m4a|aac|webm|opus)$/, 22, 'SFX clips')
{
  const voiceDir = 'resources/voiceover/WrjxnKxK0m1uiaH0uteU'
  const clips = readdirSync(voiceDir).filter((f) => f.endsWith('.mp3'))
  if (clips.length < 2104) { console.error('[verify-win] expected at least 2104 narration clips, found ' + clips.length); process.exit(1) }
  const missing = clips.filter((f) => !bundled(f))
  if (missing.length) { console.error('[verify-win] narration clips missing from app.asar: ' + missing.slice(0, 12).join(', ') + (missing.length > 12 ? ' …' : '')); process.exit(1) }
  console.log('[verify-win] ' + clips.length + ' narration clips OK')
}
expectDir('resources/licences/sfx', /\.(mp3|wav|ogg)$/, 3, 'licence ceremony clips')
expectDir('resources/soundtrack', /\.mp3$/, 29, 'soundtrack tracks')
expectDir('src/renderer/src/assets/trophies', /^collectible_.+\.webp$/, 10, 'collectible stills')
expectDir('src/renderer/src/assets/trophies', /^trophy_(podium-(1st|2nd|3rd)|lights-out)\.webp$/, 4, 'bundled trophy stills (v1.5.42 podium + Lights Out)')
if (!packed.some((p) => p.startsWith('/node_modules/phonemizer/'))) { console.error('[verify-win] phonemizer is missing from app.asar'); process.exit(1) }
console.log('[verify-win] phonemizer OK')

// v1.5.47: verify LICENSE, THIRD-PARTY-NOTICES.txt and README.md are packaged, and Crew Chief / Content Manager are NOT shipped
for (const doc of ['LICENSE', 'THIRD-PARTY-NOTICES.txt', 'README.md']) {
  const p = 'release-artifacts/win-unpacked/resources/' + doc
  if (!existsSync(p) || statSync(p).size < 100) { console.error('[verify-win] missing or empty ' + p); process.exit(1) }
}
console.log('[verify-win] LICENSE, THIRD-PARTY-NOTICES.txt and README.md OK')
const forbidden = packed.filter((p) => /crew.?chief.*\.(exe|msi)|content.?manager.*\.(exe|msi|zip)/i.test(p))
if (forbidden.length) { console.error('[verify-win] forbidden third-party installer packaged: ' + forbidden.join(', ')); process.exit(1) }
console.log('[verify-win] no Crew Chief or Content Manager installers packaged OK')
