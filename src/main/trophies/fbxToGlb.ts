// Original Meshy FBX + PNG maps → one GLB the Trophy Room can load, with nothing thrown away:
//  · every triangle of the FBX is kept (only exact-duplicate vertices are merged, which changes no shading);
//  · positions and normals are copied bit-for-bit (the FBX node transform is kept as the glTF node matrix);
//  · the base-colour, normal and emission PNGs are embedded byte-for-byte (original resolution, nothing re-encoded);
//  · Meshy's roughness + metallic maps become one metallic-roughness image (G/B channels), same resolution, same values;
//  · the only number that changes is the texture V coordinate (FBX is V-up, glTF V-down): v → 1 − v.
// Pure Node (no Electron): runs in a utility process inside the app, and from the command line on the laptop.
import { createHash } from 'crypto'
import { promises as fs } from 'fs'
import * as THREE from 'three'
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js'
import { pngInfo, packMetallicRoughness } from './png'

export const CONVERTER_VERSION = 1

export interface ConvertInput { fbx: string; baseColor?: string; normal?: string; metallic?: string; roughness?: string; emission?: string; out: string }
export interface TextureStat { role: 'baseColor' | 'normal' | 'metallicRoughness' | 'emissive'; width: number; height: number; bytes: number; sha256: string; origin: 'original' | 'packed from roughness + metallic' }
export interface ConvertResult { triangles: number; vertices: number; fbxVertices: number; meshes: number; textures: TextureStat[]; glbBytes: number; sha256: string; bounds: { min: number[]; max: number[] } }

const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
const pad4 = (n: number) => (n + 3) & ~3

/** Merges vertices whose position, normal and uv are bit-identical (what an indexed export would have shared anyway). */
type F32 = Float32Array<ArrayBuffer>
export function weld(pos: Float32Array, nrm: Float32Array, uv: Float32Array): { index: Uint32Array<ArrayBuffer>; pos: F32; nrm: F32; uv: F32 } {
  const n = pos.length / 3
  const inter = new Float32Array(n * 8)
  for (let i = 0; i < n; i++) { inter.set(pos.subarray(i * 3, i * 3 + 3), i * 8); inter.set(nrm.subarray(i * 3, i * 3 + 3), i * 8 + 3); inter.set(uv.subarray(i * 2, i * 2 + 2), i * 8 + 6) }
  const w = new Uint32Array(inter.buffer)
  let size = 1; while (size < n * 2) size <<= 1
  const table = new Int32Array(size).fill(-1)
  const index = new Uint32Array(n); const keep = new Uint32Array(n); let m = 0
  for (let i = 0; i < n; i++) {
    const o = i * 8
    let h = 2166136261
    for (let k = 0; k < 8; k++) h = Math.imul(h ^ w[o + k]!, 16777619)
    h = (h ^ (h >>> 15)) & (size - 1)
    for (;;) {
      const c = table[h]!
      if (c < 0) { table[h] = m; keep[m] = i; index[i] = m; m++; break }
      const co = keep[c]! * 8
      if (w[co] === w[o] && w[co + 1] === w[o + 1] && w[co + 2] === w[o + 2] && w[co + 3] === w[o + 3] && w[co + 4] === w[o + 4] && w[co + 5] === w[o + 5] && w[co + 6] === w[o + 6] && w[co + 7] === w[o + 7]) { index[i] = c; break }
      h = (h + 1) & (size - 1)
    }
  }
  const p = new Float32Array(m * 3), nn = new Float32Array(m * 3), u = new Float32Array(m * 2)
  for (let j = 0; j < m; j++) { const o = keep[j]! * 8; p.set(inter.subarray(o, o + 3), j * 3); nn.set(inter.subarray(o + 3, o + 6), j * 3); u.set(inter.subarray(o + 6, o + 8), j * 2) }
  return { index, pos: p, nrm: nn, uv: u }
}

const view = (a: ArrayBufferView) => Buffer.from(a.buffer, a.byteOffset, a.byteLength)

export async function convertFbxToGlb(input: ConvertInput, onStep: (msg: string) => void = () => {}): Promise<ConvertResult> {
  onStep('Reading the FBX…')
  const fbxBuf = await fs.readFile(input.fbx)
  const manager = new THREE.LoadingManager()
  manager.addHandler(/.*/, { load: () => new THREE.Texture(), setCrossOrigin() {}, setPath() {}, setResourcePath() {} } as unknown as THREE.Loader)
  const warn = console.warn; console.warn = () => {} // the loader grumbles about maps it doesn't use; we read the PNGs ourselves
  let root: THREE.Group
  try { root = new FBXLoader(manager).parse(fbxBuf.buffer.slice(fbxBuf.byteOffset, fbxBuf.byteOffset + fbxBuf.byteLength) as ArrayBuffer, '') } finally { console.warn = warn }
  root.updateMatrixWorld(true)
  const meshes: THREE.Mesh[] = []
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh) })
  if (!meshes.length) throw new Error('The FBX has no mesh in it.')

  onStep('Merging identical vertices (lossless)…')
  const prims = meshes.map((mesh) => {
    const g = mesh.geometry
    const pa = g.getAttribute('position') as THREE.BufferAttribute
    if (!pa) throw new Error('A mesh has no positions.')
    const pos: F32 = Float32Array.from(pa.array as ArrayLike<number>)
    let nrm: F32
    if (g.getAttribute('normal')) nrm = Float32Array.from((g.getAttribute('normal') as THREE.BufferAttribute).array as ArrayLike<number>)
    else { g.computeVertexNormals(); nrm = Float32Array.from((g.getAttribute('normal') as THREE.BufferAttribute).array as ArrayLike<number>) }
    const ua = g.getAttribute('uv') as THREE.BufferAttribute | undefined
    const uv: F32 = ua ? Float32Array.from(ua.array as ArrayLike<number>) : new Float32Array((pos.length / 3) * 2)
    for (let i = 1; i < uv.length; i += 2) uv[i] = 1 - uv[i]! // FBX V-up → glTF V-down
    let p: F32 = pos, nn: F32 = nrm, u: F32 = uv, index: Uint32Array<ArrayBuffer>
    if (g.index) { index = Uint32Array.from(g.index.array as ArrayLike<number>) } else { const w = weld(pos, nrm, uv); p = w.pos; nn = w.nrm; u = w.uv; index = w.index }
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { const v = p[i + k]!; if (v < min[k]!) min[k] = v; if (v > max[k]!) max[k] = v }
    return { matrix: mesh.matrixWorld.elements.slice(), pos: p, nrm: nn, uv: u, index, min, max, fbxVertices: pos.length / 3 }
  })

  onStep('Reading the textures…')
  const images: { role: TextureStat['role']; data: Buffer; origin: TextureStat['origin']; info: { width: number; height: number } }[] = []
  const load = async (role: TextureStat['role'], p?: string) => { if (!p) return; const data = await fs.readFile(p); images.push({ role, data, origin: 'original', info: pngInfo(data) }) }
  await load('baseColor', input.baseColor); await load('normal', input.normal)
  if (input.metallic || input.roughness) {
    const packed = packMetallicRoughness(input.roughness ? await fs.readFile(input.roughness) : null, input.metallic ? await fs.readFile(input.metallic) : null)
    images.push({ role: 'metallicRoughness', data: packed.png, origin: 'packed from roughness + metallic', info: { width: packed.width, height: packed.height } })
  }
  await load('emissive', input.emission)

  // ---- glTF JSON + binary layout
  const bufferViews: { buffer: 0; byteOffset: number; byteLength: number; target?: number }[] = []
  const parts: Buffer[] = []
  let off = 0
  const add = (b: Buffer, target?: number) => { bufferViews.push({ buffer: 0, byteOffset: off, byteLength: b.length, ...(target ? { target } : {}) }); parts.push(b); const padn = pad4(b.length) - b.length; if (padn) parts.push(Buffer.alloc(padn)); off += pad4(b.length); return bufferViews.length - 1 }
  const accessors: Record<string, unknown>[] = []
  const gltfMeshes: unknown[] = []; const nodes: unknown[] = []
  let triangles = 0, vertices = 0, fbxVertices = 0
  const bmin = [Infinity, Infinity, Infinity], bmax = [-Infinity, -Infinity, -Infinity]
  prims.forEach((p, i) => {
    const acc = (view_: number, type: string, count: number, ct: number, extra: object = {}) => { accessors.push({ bufferView: view_, componentType: ct, count, type, ...extra }); return accessors.length - 1 }
    const aPos = acc(add(view(p.pos), 34962), 'VEC3', p.pos.length / 3, 5126, { min: p.min, max: p.max })
    const aNrm = acc(add(view(p.nrm), 34962), 'VEC3', p.nrm.length / 3, 5126)
    const aUv = acc(add(view(p.uv), 34962), 'VEC2', p.uv.length / 2, 5126)
    const aIdx = acc(add(view(p.index), 34963), 'SCALAR', p.index.length, 5125)
    gltfMeshes.push({ name: `Trophy_${i}`, primitives: [{ attributes: { POSITION: aPos, NORMAL: aNrm, TEXCOORD_0: aUv }, indices: aIdx, material: 0, mode: 4 }] })
    nodes.push({ name: `Trophy_${i}`, mesh: i, matrix: p.matrix })
    triangles += p.index.length / 3; vertices += p.pos.length / 3; fbxVertices += p.fbxVertices
    // world-space bounds (for the manifest only)
    const e = p.matrix
    for (const x of [p.min[0]!, p.max[0]!]) for (const y of [p.min[1]!, p.max[1]!]) for (const z of [p.min[2]!, p.max[2]!]) {
      const wx = e[0]! * x + e[4]! * y + e[8]! * z + e[12]!, wy = e[1]! * x + e[5]! * y + e[9]! * z + e[13]!, wz = e[2]! * x + e[6]! * y + e[10]! * z + e[14]!
      ;[wx, wy, wz].forEach((v, k) => { if (v < bmin[k]!) bmin[k] = v; if (v > bmax[k]!) bmax[k] = v })
    }
  })
  const imageDefs = images.map((im) => ({ bufferView: add(im.data), mimeType: 'image/png', name: im.role }))
  const textures = images.map((_, i) => ({ source: i, sampler: 0 }))
  const idx = (role: TextureStat['role']) => images.findIndex((x) => x.role === role)
  const material: Record<string, unknown> = { name: 'Meshy PBR', pbrMetallicRoughness: { metallicFactor: 1, roughnessFactor: 1 }, doubleSided: false }
  const pbr = material.pbrMetallicRoughness as Record<string, unknown>
  if (idx('baseColor') >= 0) pbr.baseColorTexture = { index: idx('baseColor') }
  if (idx('metallicRoughness') >= 0) pbr.metallicRoughnessTexture = { index: idx('metallicRoughness') }
  else { pbr.metallicFactor = 0; pbr.roughnessFactor = 0.6 }
  if (idx('normal') >= 0) material.normalTexture = { index: idx('normal') }
  if (idx('emissive') >= 0) { material.emissiveTexture = { index: idx('emissive') }; material.emissiveFactor = [1, 1, 1] }
  const json = {
    asset: { version: '2.0', generator: 'Apex Sim Coach trophy installer (Meshy FBX → GLB, nothing decimated)' },
    scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes: gltfMeshes, materials: [material],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], textures, images: imageDefs,
    accessors, bufferViews, buffers: [{ byteLength: off }]
  }
  const jb = Buffer.from(JSON.stringify(json), 'utf8'); const jpad = Buffer.alloc(pad4(jb.length) - jb.length, 0x20)
  const total = 12 + 8 + jb.length + jpad.length + 8 + off
  const head = Buffer.alloc(12 + 8); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(total, 8); head.writeUInt32LE(jb.length + jpad.length, 12); head.writeUInt32LE(0x4e4f534a, 16)
  const binHead = Buffer.alloc(8); binHead.writeUInt32LE(off, 0); binHead.writeUInt32LE(0x004e4942, 4)
  onStep('Writing the GLB…')
  const h = createHash('sha256'); const fh = await fs.open(input.out, 'w')
  try { for (const part of [head, jb, jpad, binHead, ...parts]) { h.update(part); await fh.write(part) } } finally { await fh.close() }
  return {
    triangles, vertices, fbxVertices, meshes: prims.length,
    textures: images.map((im) => ({ role: im.role, width: im.info.width, height: im.info.height, bytes: im.data.length, sha256: sha(im.data), origin: im.origin })),
    glbBytes: total, sha256: h.digest('hex'), bounds: { min: bmin, max: bmax }
  }
}

export interface GlbInfo { bytes: number; triangles: number; vertices: number; images: { name: string; bytes: number; sha256: string }[] }
/** Re-reads an installed GLB: structure, triangle count and the SHA-256 of every embedded image. */
export async function readGlbInfo(file: string): Promise<GlbInfo> {
  const fh = await fs.open(file, 'r')
  try {
    const st = await fh.stat(); const head = Buffer.alloc(20); await fh.read(head, 0, 20, 0)
    if (head.readUInt32LE(0) !== 0x46546c67 || head.readUInt32LE(4) !== 2) throw new Error('Not a GLB file.')
    if (head.readUInt32LE(8) !== st.size) throw new Error('GLB length doesn’t match the file (truncated copy?).')
    const jl = head.readUInt32LE(12); const jb = Buffer.alloc(jl); await fh.read(jb, 0, jl, 20)
    const j = JSON.parse(jb.toString('utf8')) as { accessors: { count: number; type: string }[]; meshes: { primitives: { indices: number; attributes: { POSITION: number } }[] }[]; bufferViews: { byteOffset: number; byteLength: number }[]; images?: { bufferView: number; name?: string }[] }
    const binStart = 20 + jl + 8
    let tris = 0, verts = 0
    for (const m of j.meshes) for (const p of m.primitives) { tris += j.accessors[p.indices]!.count / 3; verts += j.accessors[p.attributes.POSITION]!.count }
    const images: GlbInfo['images'] = []
    for (const im of j.images ?? []) {
      const bv = j.bufferViews[im.bufferView]!; const b = Buffer.alloc(bv.byteLength); await fh.read(b, 0, b.length, binStart + (bv.byteOffset ?? 0))
      images.push({ name: im.name ?? '', bytes: b.length, sha256: sha(b) })
    }
    return { bytes: st.size, triangles: tris, vertices: verts, images }
  } finally { await fh.close() }
}
