// Rebuild driver_158 from the full-resolution Mixamo FBX body.
// Keeps the existing 64-joint skeleton (24 Mixamo joints + 40 Blender finger bones) and all 31 clips.
// Mesh and textures stay uncompressed: float attributes, original PNGs, no meshopt, no WebP.
import { readFileSync, writeFileSync } from 'node:fs'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'

globalThis.self = globalThis
globalThis.document = { createElementNS: () => ({ width: 1, height: 1, style: {}, addEventListener() {}, setAttribute() {} }) }
globalThis.Image = class { set src(_) { queueMicrotask(() => this.onload?.()) } }

const SRC = process.argv[2]
const OUT = process.argv[3]
const DIR = SRC.slice(0, SRC.lastIndexOf('/'))
const STEM = SRC.slice(SRC.lastIndexOf('/') + 1, -4)

const key = (s) => s.replace(/^mixamorig/i, '').replace(/[^a-z0-9]/gi, '').toLowerCase()
function mul(a, b) {
  const o = new Array(16).fill(0)
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
    o[c * 4 + r] = s
  }
  return o
}
function invert(m) {
  const o = new Array(16)
  const b00 = m[0] * m[5] - m[1] * m[4], b01 = m[0] * m[6] - m[2] * m[4], b02 = m[0] * m[7] - m[3] * m[4]
  const b03 = m[1] * m[6] - m[2] * m[5], b04 = m[1] * m[7] - m[3] * m[5], b05 = m[2] * m[7] - m[3] * m[6]
  const b06 = m[8] * m[13] - m[9] * m[12], b07 = m[8] * m[14] - m[10] * m[12], b08 = m[8] * m[15] - m[11] * m[12]
  const b09 = m[9] * m[14] - m[10] * m[13], b10 = m[9] * m[15] - m[11] * m[13], b11 = m[10] * m[15] - m[11] * m[14]
  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06
  if (!det) throw new Error('singular bone')
  det = 1 / det
  o[0] = (m[5] * b11 - m[6] * b10 + m[7] * b09) * det
  o[1] = (m[2] * b10 - m[1] * b11 - m[3] * b09) * det
  o[2] = (m[13] * b05 - m[14] * b04 + m[15] * b03) * det
  o[3] = (m[10] * b04 - m[9] * b05 - m[11] * b03) * det
  o[4] = (m[6] * b08 - m[4] * b11 - m[7] * b07) * det
  o[5] = (m[0] * b11 - m[2] * b08 + m[3] * b07) * det
  o[6] = (m[14] * b02 - m[12] * b05 - m[15] * b01) * det
  o[7] = (m[8] * b05 - m[10] * b02 + m[11] * b01) * det
  o[8] = (m[4] * b10 - m[5] * b08 + m[7] * b06) * det
  o[9] = (m[1] * b08 - m[0] * b10 - m[3] * b06) * det
  o[10] = (m[12] * b04 - m[13] * b02 + m[15] * b00) * det
  o[11] = (m[9] * b02 - m[8] * b04 - m[11] * b00) * det
  o[12] = (m[5] * b07 - m[4] * b09 - m[6] * b06) * det
  o[13] = (m[0] * b09 - m[1] * b07 + m[2] * b06) * det
  o[14] = (m[13] * b01 - m[12] * b03 - m[14] * b00) * det
  o[15] = (m[8] * b03 - m[9] * b01 + m[10] * b00) * det
  return o
}

const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js')
const fbxBuf = readFileSync(SRC)
const group = new FBXLoader().parse(fbxBuf.buffer.slice(fbxBuf.byteOffset, fbxBuf.byteOffset + fbxBuf.byteLength), SRC)
let mesh = null
group.traverse((o) => { if (o.isMesh && !mesh) mesh = o })
const geo = mesh.geometry
const N = geo.attributes.position.count
const fbxBones = mesh.skeleton.bones.map((b) => key(b.name))
console.log('fbx verts', N, 'bones', fbxBones.length)

await MeshoptDecoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
const doc = await io.read(new URL('../../src/renderer/src/assets/drivers3d/driver_158.glb', import.meta.url).pathname)
const root = doc.getRoot()
const skin = root.listSkins()[0]
const joints = skin.listJoints()
const jointKey = joints.map((j) => key(j.getName()))
const fbxToJoint = fbxBones.map((k) => {
  const i = jointKey.indexOf(k)
  if (i < 0) throw new Error('FBX bone missing on driver_158: ' + k)
  return i
})

const bonesJson = JSON.parse(readFileSync(new URL('./driver_bones.json', import.meta.url).pathname, 'utf8'))
const worldByKey = new Map(bonesJson.bones.map((b) => [key(b.name), b.world]))
const ibm = new Float32Array(joints.length * 16)
for (let i = 0; i < joints.length; i++) {
  const w = worldByKey.get(jointKey[i])
  if (!w) throw new Error('no world matrix for ' + joints[i].getName())
  const inv = invert(w)
  ibm.set(inv, i * 16)
}
for (const s of root.listSkins()) s.getInverseBindMatrices().setArray(ibm.slice())

group.updateMatrixWorld(true)
const e = mesh.matrixWorld.elements
const srcPos = geo.attributes.position
const srcNrm = geo.attributes.normal
const uv = geo.attributes.uv
const si = geo.attributes.skinIndex
const sw = geo.attributes.skinWeight
const pos = { getX: (i) => e[0]*srcPos.getX(i)+e[4]*srcPos.getY(i)+e[8]*srcPos.getZ(i)+e[12], getY: (i) => e[1]*srcPos.getX(i)+e[5]*srcPos.getY(i)+e[9]*srcPos.getZ(i)+e[13], getZ: (i) => e[2]*srcPos.getX(i)+e[6]*srcPos.getY(i)+e[10]*srcPos.getZ(i)+e[14] }
function nrmAt(i) {
  const x = srcNrm.getX(i), y = srcNrm.getY(i), z = srcNrm.getZ(i)
  let rx = e[0]*x+e[4]*y+e[8]*z, ry = e[1]*x+e[5]*y+e[9]*z, rz = e[2]*x+e[6]*y+e[10]*z
  const L = Math.hypot(rx, ry, rz) || 1
  return [rx/L, ry/L, rz/L]
}
const nrm = { getX: (i) => nrmAt(i)[0], getY: (i) => nrmAt(i)[1], getZ: (i) => nrmAt(i)[2] }

const HAND = new Set(['lefthand', 'righthand'])
const FOOT = new Set(['leftfoot', 'rightfoot', 'lefttoebase', 'righttoebase'])
const HEAD = new Set(['head', 'headtopend', 'neck', 'headfront'])
function slotOf(jointIndex) {
  const k = jointKey[jointIndex]
  if (HAND.has(k) || k.includes('hand') && /thumb|index|middle|ring|pinky/.test(k)) return 'gloves'
  if (FOOT.has(k)) return 'boots'
  if (HEAD.has(k)) return 'body'
  return 'suit'
}

const dom = new Int32Array(N)
const slot = new Array(N)
for (let i = 0; i < N; i++) {
  let best = 0, bw = -1
  for (let k = 0; k < 4; k++) {
    const wt = sw.getComponent(i, k) // three may already be 0-1
    if (wt > bw) { bw = wt; best = fbxToJoint[si.getX ? si.getComponent(i, k) : si.array[i * 4 + k]] }
  }
  // three BufferAttribute getComponent
  dom[i] = best
  slot[i] = slotOf(best)
}

// FBX weights everywhere. Finger vertices (within 2.2 cm of a finger bone) take that
// finger's own joints only, so a curl cannot pull one finger toward the next.
const fingerOf = []
for (let i = 0; i < joints.length; i++) {
  const k = jointKey[i]
  const finger = k.match(/hand(thumb|index|middle|ring|pinky)/)?.[1]
  if (!finger) continue
  const w = worldByKey.get(k)
  fingerOf.push({ i, side: k.startsWith('left') ? 'l' : 'r', finger, p: [w[12], w[13], w[14]] })
}
const weights = new Float32Array(N * 4)
const jindex = new Uint8Array(N * 4)
for (let i = 0; i < N; i++) {
  for (let k = 0; k < 4; k++) {
    jindex[i * 4 + k] = fbxToJoint[si.getComponent(i, k)]
    weights[i * 4 + k] = sw.getComponent(i, k)
  }
  if (slot[i] !== 'gloves') continue
  const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
  const side = x >= 0 ? 'l' : 'r'
  let best = null
  for (const b of fingerOf) {
    if (b.side !== side) continue
    const d = Math.hypot(x - b.p[0], y - b.p[1], z - b.p[2])
    if (!best || d < best.d) best = { ...b, d }
  }
  if (!best || best.d > 0.022) continue
  const chain = fingerOf.filter((b) => b.side === side && b.finger === best.finger).map((b) => {
    const d = Math.hypot(x - b.p[0], y - b.p[1], z - b.p[2])
    return { i: b.i, w: Math.exp(-d / 0.008) }
  }).sort((a, b) => b.w - a.w).slice(0, 2)
  const sum = chain.reduce((s, t) => s + t.w, 0) || 1
  for (let k = 0; k < 4; k++) {
    jindex[i * 4 + k] = chain[k]?.i ?? jindex[i * 4]
    weights[i * 4 + k] = (chain[k]?.w ?? 0) / sum
  }
}
const triCount = N / 3

const groups = { body: [], gloves: [], boots: [], suit: [] }
for (let t = 0; t < triCount; t++) {
  const ids = [t * 3, t * 3 + 1, t * 3 + 2]
  const used = new Set(ids.map((i) => slot[i]))
  for (const s of used) groups[s].push(...ids)
}
console.log('slots', Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length / 3])))

const nodeFor = { body: 'DriverBody', gloves: 'Slot_gloves', boots: 'Slot_boots', suit: 'Slot_suit' }
const meshFor = {}
for (const n of root.listNodes()) if (n.getMesh()) meshFor[n.getName()] = n
const buffer = root.listBuffers()[0]
function makePrim(ids) {
  const m = ids.length
  const P = new Float32Array(m * 3), Nr = new Float32Array(m * 3), T = new Float32Array(m * 2)
  const J = new Uint8Array(m * 4), W = new Float32Array(m * 4)
  const I = new Uint32Array(m)
  for (let k = 0; k < m; k++) {
    const i = ids[k]
    P.set([pos.getX(i), pos.getY(i), pos.getZ(i)], k * 3)
    Nr.set([nrm.getX(i), nrm.getY(i), nrm.getZ(i)], k * 3)
    T.set([uv.getX(i), uv.getY(i)], k * 2)
    J.set(jindex.slice(i * 4, i * 4 + 4), k * 4)
    W.set(weights.slice(i * 4, i * 4 + 4), k * 4)
    I[k] = k
  }
  const prim = doc.createPrimitive()
  const acc = (type, arr) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(arr)
  prim.setAttribute('POSITION', acc('VEC3', P))
  prim.setAttribute('NORMAL', acc('VEC3', Nr))
  prim.setAttribute('TEXCOORD_0', acc('VEC2', T))
  prim.setAttribute('JOINTS_0', acc('VEC4', J))
  prim.setAttribute('WEIGHTS_0', acc('VEC4', W))
  prim.setIndices(acc('SCALAR', I))
  return prim
}

const scene = root.listScenes()[0]
const arm = root.listNodes().find((n) => n.getName() === 'Armature')
for (const [slotName, nodeName] of Object.entries(nodeFor)) {
  const node = meshFor[nodeName]
  if (!node) throw new Error('missing node ' + nodeName)
  const oldMesh = node.getMesh()
  for (const p of oldMesh.listPrimitives()) {
    for (const a of p.listAttributes()) a.dispose()
    p.getIndices()?.dispose()
    p.dispose()
  }
  oldMesh.dispose()
  const fresh = doc.createMesh(nodeName).addPrimitive(makePrim(groups[slotName]))
  node.setMesh(fresh)
  arm.removeChild(node)
  scene.addChild(node)
  node.setTranslation([0, 0, 0]); node.setRotation([0, 0, 0, 1]); node.setScale([1, 1, 1])
}

const mat = root.listMaterials()[0]
mat.setDoubleSided(true)
mat.setMetallicFactor(1)
mat.setRoughnessFactor(1)
function tex(path, mime = 'image/png') {
  return doc.createTexture().setMimeType(mime).setImage(readFileSync(path))
}
const keep = new Set()
const base = tex(`${DIR}/${STEM}.png`); keep.add(base)
const normal = tex(`${DIR}/${STEM}_normal.png`); keep.add(normal)
const mr = tex('/tmp/driver-mr.png'); keep.add(mr)
mat.setBaseColorTexture(base)
mat.setNormalTexture(normal)
mat.setMetallicRoughnessTexture(mr)
for (const t of root.listTextures()) if (!keep.has(t)) t.dispose()
for (const e of [...root.listExtensions()]) e.dispose()

const outIo = new NodeIO()
const bin = await outIo.writeBinary(doc)
writeFileSync(OUT, bin)
console.log('wrote', OUT, bin.length)
