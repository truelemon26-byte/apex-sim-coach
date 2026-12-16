// Fill the small holes in clothing meshes (the tears in the screenshots) and
// push any vertex that sits inside the driver's suit out by a few millimetres.
// Keeps the Mixamo skeleton and weights. Textures are copied from the source GLB.
//
//   node scripts/fit-wardrobe.mjs
//   node scripts/fit-wardrobe.mjs --gap 0.003 --maxhole 40
//
// --maxhole  skip boundary loops longer than this (neck, cuffs, ankles stay open)
// --gap      metres to push a vertex out if it is inside the base suit
globalThis.self = globalThis
if (typeof FileReader === 'undefined') {
  globalThis.FileReader = class {
    readAsArrayBuffer(blob) { blob.arrayBuffer().then((ab) => { this.result = ab; this.onloadend?.() }) }
    readAsDataURL(blob) { blob.arrayBuffer().then((ab) => { this.result = 'data:application/octet-stream;base64,' + Buffer.from(ab).toString('base64'); this.onloadend?.() }) }
  }
}
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const THREE = require('three')
const { GLTFLoader } = require('three/examples/jsm/loaders/GLTFLoader.js')
const { GLTFExporter } = require('three/examples/jsm/exporters/GLTFExporter.js')
const { MeshoptDecoder } = require('three/examples/jsm/libs/meshopt_decoder.module.js')

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const num = (flag, d) => { const i = args.indexOf(flag); return i >= 0 ? Number(args[i + 1]) : d }
const gap = num('--gap', 0.003)
const maxHole = num('--maxhole', 48)
const outDir = args.includes('--out') ? args[args.indexOf('--out') + 1] : join(root, 'src/renderer/src/assets/attire3d-fitted')
const driverFile = join(root, 'src/renderer/src/assets/drivers3d/driver_158.glb')
const attireDir = join(root, 'src/renderer/src/assets/attire3d')

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)
function load(file) {
  return new Promise((resolve, reject) => {
    const buf = readFileSync(file)
    const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
    loader.parse(ab, pathToFileURL(dirname(file) + '/').href, resolve, reject)
  })
}

function boundaryLoops(index) {
  const edge = new Map()
  const add = (a, b) => {
    const k = a < b ? `${a},${b}` : `${b},${a}`
    const e = edge.get(k) || { a: Math.min(a, b), b: Math.max(a, b), n: 0 }
    e.n++; edge.set(k, e)
  }
  for (let i = 0; i < index.count; i += 3) add(index.getX(i), index.getX(i + 1)), add(index.getX(i + 1), index.getX(i + 2)), add(index.getX(i + 2), index.getX(i))
  const adj = new Map()
  for (const e of edge.values()) if (e.n === 1) {
    if (!adj.has(e.a)) adj.set(e.a, [])
    if (!adj.has(e.b)) adj.set(e.b, [])
    adj.get(e.a).push(e.b); adj.get(e.b).push(e.a)
  }
  const seen = new Set()
  const loops = []
  for (const start of adj.keys()) {
    if (seen.has(start)) continue
    const loop = []
    let cur = start, prev = -1
    while (!seen.has(cur)) {
      seen.add(cur); loop.push(cur)
      const nxt = (adj.get(cur) || []).find((n) => n !== prev)
      if (nxt == null) break
      prev = cur; cur = nxt
    }
    if (loop.length >= 3) loops.push(loop)
  }
  return loops
}

function fillHoles(mesh, maxLen) {
  const geo = mesh.geometry
  const index = geo.index
  if (!index) return 0
  const loops = boundaryLoops(index).filter((l) => l.length <= maxLen)
  if (!loops.length) return 0
  const extra = []
  const pos = geo.attributes.position
  for (const loop of loops) {
    // Fan from the loop centroid's nearest vertex. Good enough for the small tears.
    let cx = 0, cy = 0, cz = 0
    for (const i of loop) { cx += pos.getX(i); cy += pos.getY(i); cz += pos.getZ(i) }
    cx /= loop.length; cy /= loop.length; cz /= loop.length
    let hub = loop[0], best = Infinity
    for (const i of loop) {
      const d = (pos.getX(i) - cx) ** 2 + (pos.getY(i) - cy) ** 2 + (pos.getZ(i) - cz) ** 2
      if (d < best) { best = d; hub = i }
    }
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i + 1) % loop.length]
      if (a !== hub && b !== hub) extra.push(hub, a, b)
    }
  }
  const arr = index.array
  const next = new (arr.constructor)(arr.length + extra.length)
  next.set(arr)
  for (let i = 0; i < extra.length; i++) next[arr.length + i] = extra[i]
  geo.setIndex(new THREE.BufferAttribute(next, 1))
  return loops.length
}

function suitSamples(scene) {
  const pts = []
  scene.traverse((o) => {
    if (!o.isMesh || o.name !== 'Slot_suit') return
    const pos = o.geometry.attributes.position
    o.updateWorldMatrix(true, false)
    for (let i = 0; i < pos.count; i += 3) pts.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld))
  })
  return pts
}

function pushOut(mesh, pts, gapM) {
  if (!pts.length) return 0
  const pos = mesh.geometry.attributes.position
  const nor = mesh.geometry.attributes.normal
  mesh.updateWorldMatrix(true, false)
  const inv = mesh.matrixWorld.clone().invert()
  let moved = 0
  const v = new THREE.Vector3(), n = new THREE.Vector3(), w = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
    let best = Infinity, bp = pts[0]
    for (const q of pts) { const d = v.distanceToSquared(q); if (d < best) { best = d; bp = q } }
    if (Math.sqrt(best) < gapM) {
      n.fromBufferAttribute(nor, i).transformDirection(mesh.matrixWorld).normalize()
      w.copy(bp).addScaledVector(n, gapM).applyMatrix4(inv)
      pos.setXYZ(i, w.x, w.y, w.z)
      moved++
    }
  }
  pos.needsUpdate = true
  return moved
}

const driver = await load(driverFile)
const pts = suitSamples(driver.scene)
console.log(`base suit samples: ${pts.length}`)
mkdirSync(outDir, { recursive: true })
const exporter = new GLTFExporter()
for (const name of readdirSync(attireDir).filter((f) => f.endsWith('.glb'))) {
  const gltf = await load(join(attireDir, name))
  let holes = 0, moved = 0
  gltf.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return
    holes += fillHoles(o, maxHole)
    moved += pushOut(o, pts, gap)
  })
  const bin = await exporter.parseAsync(gltf.scene, { binary: true })
  writeFileSync(join(outDir, name), Buffer.from(bin))
  console.log(`${name}: filled ${holes} holes, pushed ${moved} verts`)
}
console.log(`wrote ${outDir}`)
