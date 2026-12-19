import { readFileSync, readdirSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { MeshoptDecoder } from 'meshoptimizer'
import { RACEWEAR, SUIT_FIT, SUIT_REFERENCE } from '../src/shared/career'

const dir = join(__dirname, '..', 'src', 'renderer', 'src', 'assets', 'attire3d')

type Gltf = {
  nodes: { name?: string; translation?: number[]; rotation?: number[]; scale?: number[]; children?: number[] }[]
  meshes: { primitives: { attributes: Record<string, number> }[] }[]
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[]
  bufferViews: { byteOffset?: number; byteLength: number; extensions?: { EXT_meshopt_compression?: { byteOffset?: number; byteLength: number; byteStride: number; count: number; mode: string; filter?: string } } }[]
  skins: { joints: number[]; inverseBindMatrices: number }[]
}

function load(file: string): { js: Gltf; bin: Buffer } {
  const b = readFileSync(join(dir, file))
  const jsonLen = b.readUInt32LE(12)
  const js = JSON.parse(b.toString('utf8', 20, 20 + jsonLen)) as Gltf
  const binOff = 20 + jsonLen
  return { js, bin: b.subarray(binOff + 8, binOff + 8 + b.readUInt32LE(binOff)) }
}

async function decoded(js: Gltf, bin: Buffer, idx: number): Promise<Buffer> {
  await MeshoptDecoder.ready
  const a = js.accessors[idx]
  const bv = js.bufferViews[a.bufferView]
  const n = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 } as Record<string, number>)[a.type]
  const size = ({ 5126: 4, 5123: 2, 5125: 4, 5121: 1, 5122: 2 } as Record<number, number>)[a.componentType]
  const ext = bv.extensions?.EXT_meshopt_compression
  if (!ext) {
    const off = (bv.byteOffset || 0) + (a.byteOffset || 0)
    return Buffer.from(bin.subarray(off, off + a.count * n * size))
  }
  const src = bin.subarray(ext.byteOffset || 0, (ext.byteOffset || 0) + ext.byteLength)
  const out = new Uint8Array(ext.count * ext.byteStride)
  MeshoptDecoder.decodeGltfBuffer(out, ext.count, ext.byteStride, src, ext.mode as 'ATTRIBUTES', ext.filter as 'NONE')
  return Buffer.from(out)
}

describe('overall fit', () => {
  it('places every overall with the Renault blue specs', () => {
    expect(SUIT_REFERENCE).toBe('suit_renault-blue.glb')
    expect(SUIT_FIT).toEqual({ scale: 1, position: [0, 0, 0], rotation: [0, 0, 0] })
  })

  it('gives every overall the Renault blue mesh, skin weights and inverse binds', async () => {
    const ref = load(SUIT_REFERENCE)
    const rp = ref.js.meshes[0].primitives[0]
    const suits = RACEWEAR.filter((w) => w.slot === 'suit').map((w) => w.model!)
    expect(suits).toContain(SUIT_REFERENCE)
    expect(readdirSync(dir).filter((n) => n.startsWith('suit_') && n.endsWith('.glb')).sort()).toEqual([...suits].sort())
    for (const file of suits) {
      const cur = load(file)
      const p = cur.js.meshes[0].primitives[0]
      for (const key of ['POSITION', 'NORMAL', 'JOINTS_0', 'WEIGHTS_0']) {
        expect(await decoded(cur.js, cur.bin, p.attributes[key]), `${file} ${key}`).toEqual(await decoded(ref.js, ref.bin, rp.attributes[key]))
      }
      expect(cur.js.skins[0].joints.map((j) => cur.js.nodes[j].name)).toEqual(ref.js.skins[0].joints.map((j) => ref.js.nodes[j].name))
      expect(await decoded(cur.js, cur.bin, cur.js.skins[0].inverseBindMatrices), `${file} inverse binds`).toEqual(await decoded(ref.js, ref.bin, ref.js.skins[0].inverseBindMatrices))
      const bones = (js: Gltf) => js.nodes.filter((n) => n.name !== js.nodes.find((x) => x.name?.startsWith('suit_'))?.name).map((n) => ({ name: n.name, t: n.translation ?? null, r: n.rotation ?? null, s: n.scale ?? null }))
      expect(bones(cur.js), `${file} skeleton`).toEqual(bones(ref.js))
    }
  })
})
