// Compare the owner's Mixamo FBX to driver_158.glb: bone names, rest-pose joint positions, height.
import { readFileSync } from 'node:fs'
globalThis.document = { createElementNS: () => ({ width: 1, height: 1, style: {}, addEventListener() {}, setAttribute() {} }) }
globalThis.Image = class { set src(_) { queueMicrotask(() => this.onload?.()) } }
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js')
const { NodeIO } = await import('@gltf-transform/core')
const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions')
const { MeshoptDecoder } = await import('meshoptimizer')

const fbxPath = process.argv[2]
const glbPath = new URL('../../src/renderer/src/assets/drivers3d/driver_158.glb', import.meta.url).pathname
const bonesPath = new URL('./driver_bones.json', import.meta.url).pathname

const buf = readFileSync(fbxPath)
const group = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), fbxPath)
const bones = []
group.traverse((o) => { if (o.isBone) bones.push(o) })
const short = (s) => s.replace(/^mixamorig[:_]?/i, '')
const key = (s) => short(s).replace(/[^a-z0-9]/gi, '').toLowerCase()
console.log('FBX bones', bones.length)
console.log('FBX anims')
for (const a of group.animations ?? []) console.log(' ', a.name, a.duration.toFixed(3) + 's', 'tracks', a.tracks.length)
const names = bones.map((b) => b.name)
console.log('FBX bone names', names.join(', '))
console.log('finger bones', names.filter((n) => /Hand(Thumb|Index|Middle|Ring|Pinky)/.test(n)).length)
let min = [1e9, 1e9, 1e9]
let maxb = [-1e9, -1e9, -1e9]
let vc = 0
group.updateMatrixWorld(true)
group.traverse((o) => {
  if (!o.isMesh || !o.geometry?.attributes?.position) return
  const pos = o.geometry.attributes.position
  vc += pos.count
  o.updateMatrixWorld(true)
  const e = o.matrixWorld.elements
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); const y = pos.getY(i); const z = pos.getZ(i)
    const wx = e[0] * x + e[4] * y + e[8] * z + e[12]
    const wy = e[1] * x + e[5] * y + e[9] * z + e[13]
    const wz = e[2] * x + e[6] * y + e[10] * z + e[14]
    min = [Math.min(min[0], wx), Math.min(min[1], wy), Math.min(min[2], wz)]
    maxb = [Math.max(maxb[0], wx), Math.max(maxb[1], wy), Math.max(maxb[2], wz)]
  }
})
console.log('FBX mesh verts', vc, 'size m', maxb.map((v, i) => +(v - min[i]).toFixed(3)).join(' x '))

await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const doc = await io.read(glbPath)
const glbNames = doc.getRoot().listNodes().map((n) => n.getName()).filter(Boolean)
console.log('GLB nodes', glbNames.length, 'anims', doc.getRoot().listAnimations().map((a) => a.getName()).join(', '))
const fbxSet = new Set(names.map(key))
const glbSet = new Set(glbNames.map(key))
const riggy = (n) => /hips|spine|arm|hand|leg|foot|head|neck|thumb|index|middle|ring|pinky|shoulder|toe/i.test(n)
console.log('rig names only in FBX', [...fbxSet].filter((n) => riggy(n) && !glbSet.has(n)).join(' | ') || '(none)')
console.log('rig names only in GLB', [...glbSet].filter((n) => riggy(n) && !fbxSet.has(n)).join(' | ') || '(none)')

group.updateMatrixWorld(true)
const fbxPos = new Map()
for (const b of bones) {
  const e = b.matrixWorld.elements
  fbxPos.set(key(b.name), [e[12], e[13], e[14]])
}
const db = JSON.parse(readFileSync(bonesPath, 'utf8'))
let n = 0
let max = 0
let worst = ''
const rows = []
for (const b of db.bones) {
  const f = fbxPos.get(key(b.name))
  if (!f) continue
  const g = [b.world[12], b.world[13], b.world[14]]
  const d = Math.hypot(g[0] - f[0], g[1] - f[1], g[2] - f[2])
  n++
  rows.push(d)
  if (d > max) { max = d; worst = `${b.name} glb [${g.map((v) => v.toFixed(3))}] fbx [${f.map((v) => v.toFixed(3))}]` }
}
rows.sort((a, b) => a - b)
const q = (p) => rows[Math.min(rows.length - 1, Math.floor(p * (rows.length - 1)))]
console.log('rest-pose joints compared', n, 'median m', q(0.5).toFixed(4), 'p90', q(0.9).toFixed(4), 'max', max.toFixed(4))
console.log('worst', worst)

const body = doc.getRoot().listMeshes().find((m) => (m.getName() ?? '').startsWith('DriverBody'))
const pos = body.listPrimitives()[0].getAttribute('POSITION').getArray()
let bmin = [1e9, 1e9, 1e9]; let bmax = [-1e9, -1e9, -1e9]
for (let i = 0; i < pos.length; i += 3) {
  bmin = [Math.min(bmin[0], pos[i]), Math.min(bmin[1], pos[i + 1]), Math.min(bmin[2], pos[i + 2])]
  bmax = [Math.max(bmax[0], pos[i]), Math.max(bmax[1], pos[i + 1]), Math.max(bmax[2], pos[i + 2])]
}
console.log('GLB DriverBody verts', pos.length / 3, 'size', bmax.map((v, i) => (v - bmin[i]).toFixed(3)).join(' x '), 'y0', bmin[1].toFixed(3), 'y1', bmax[1].toFixed(3))
