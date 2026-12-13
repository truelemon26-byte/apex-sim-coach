// Rest-pose bone matrices of driver_158 (glTF Y-up, metres). Used to fit and skin attire.
import { writeFileSync } from 'fs'
import { fileURLToPath } from 'url'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression, KHRMeshQuantization, EXTTextureWebP } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'

const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization, EXTTextureWebP])
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const glb = fileURLToPath(new URL('../../src/renderer/src/assets/drivers3d/driver_158.glb', import.meta.url))
const doc = await io.read(glb)
const root = doc.getRoot()
const skin = root.listSkins()[0]
function localOf(n) {
  const t = n.getTranslation(), r = n.getRotation(), s = n.getScale()
  const [x, y, z, w] = r
  const x2 = x + x, y2 = y + y, z2 = z + z
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2
  const m = new Float64Array(16)
  m[0] = (1 - (yy + zz)) * s[0]; m[1] = (xy + wz) * s[0]; m[2] = (xz - wy) * s[0]
  m[4] = (xy - wz) * s[1]; m[5] = (1 - (xx + zz)) * s[1]; m[6] = (yz + wx) * s[1]
  m[8] = (xz + wy) * s[2]; m[9] = (yz - wx) * s[2]; m[10] = (1 - (xx + yy)) * s[2]
  m[12] = t[0]; m[13] = t[1]; m[14] = t[2]; m[15] = 1
  return { t, r, s, m }
}
function mul(a, b) {
  const o = new Float64Array(16)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]
  return o
}
const world = new Map()
function worldOf(n) {
  if (world.has(n)) return world.get(n)
  const p = n.getParentNode()
  const L = localOf(n).m
  const W = p ? mul(worldOf(p), L) : L
  world.set(n, W)
  return W
}
const bones = skin.listJoints().map((j) => {
  const W = worldOf(j)
  const loc = localOf(j)
  const parent = j.getParentNode()
  return {
    name: j.getName(),
    parent: parent ? parent.getName() : null,
    translation: loc.t,
    rotation: loc.r,
    scale: loc.s,
    world: Array.from(W)
  }
})
const out = fileURLToPath(new URL('./driver_bones.json', import.meta.url))
writeFileSync(out, JSON.stringify({ source: 'driver_158.glb', bones }))
console.log('bones', bones.length, '->', out)
