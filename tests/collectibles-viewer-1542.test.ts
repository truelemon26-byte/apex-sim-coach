// v1.5.42: Collectibles Room 3D viewer fix. The meshopt GLBs (quantised NORMAL, 4-byte stride) load as
// InterleavedBufferAttribute, which has no onUpload; loadTrophyModel called attr.onUpload and threw, and TrophyViewer's
// inverted catch (mine !== token) swallowed the error, leaving an empty 3D view stuck on "Loading full detail…".
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { freeAfterUpload } from '../src/renderer/src/components/career/trophyLoad'

type Buf = { array: unknown; cbs: (() => void)[]; onUpload: (f: () => void) => Buf }
const buf = (): Buf => { const b: Buf = { array: new Float32Array(3), cbs: [], onUpload: (f) => { b.cbs.push(f); return b } }; return b }
const upload = (b: Buf) => b.cbs.forEach((f) => f.call(b))

describe('v1.5.42 freeAfterUpload (full-detail trophy / collectible loader)', () => {
  it('hooks plain attributes and the index, and frees their CPU arrays after upload', () => {
    const pos = buf(), idx = buf()
    expect(freeAfterUpload({ attributes: { position: pos }, index: idx })).toBe(2)
    upload(pos); upload(idx)
    expect(pos.array).toBeNull(); expect(idx.array).toBeNull()
  })
  it('hooks the shared InterleavedBuffer of interleaved attributes (no onUpload on the attribute itself), once', () => {
    const shared = buf()
    const normal = { isInterleavedBufferAttribute: true, array: shared.array, data: shared }
    const uv = { isInterleavedBufferAttribute: true, array: shared.array, data: shared }
    expect(() => freeAfterUpload({ attributes: { position: buf(), normal, uv } })).not.toThrow()
    expect(shared.cbs.length).toBe(1)
    upload(shared); expect(shared.array).toBeNull()
  })
  it('never throws on an attribute without an upload hook', () => {
    expect(() => freeAfterUpload({ attributes: { odd: { array: [] } }, index: null })).not.toThrow()
  })
  it('the real bundled collectible GLBs use quantised, strided (interleaved) vertex data, which the loader must handle', () => {
    const b = readFileSync(join(__dirname, '..', 'resources', 'collectibles', 'collectible_funko-senna.glb'))
    const len = b.readUInt32LE(12)
    const j = JSON.parse(b.subarray(20, 20 + len).toString('utf8')) as { extensionsRequired?: string[]; bufferViews: { byteStride?: number }[] }
    expect(j.extensionsRequired).toContain('EXT_meshopt_compression')
    expect(j.bufferViews.some((v) => v.byteStride === 4)).toBe(true)
  })
})

describe('v1.5.42 TrophyViewer load failure', () => {
  const src = readFileSync(join(__dirname, '..', 'src', 'renderer', 'src', 'components', 'career', 'TrophyViewer.tsx'), 'utf8')
  it('re-throws the current model\'s load failure (so the viewer falls back to the studio still) instead of swallowing it', () => {
    expect(src).not.toMatch(/!disposed && mine !== token/)
    expect(src).toMatch(/if \(disposed \|\| mine !== token\) return\s+throw e/)
  })
  it('the loader no longer calls onUpload directly on vertex attributes', () => {
    const load = readFileSync(join(__dirname, '..', 'src', 'renderer', 'src', 'components', 'career', 'trophyLoad.ts'), 'utf8')
    expect(load).toMatch(/freeAfterUpload\(mesh\.geometry\)/)
    expect(load).not.toMatch(/as unknown as \{ onUpload/)
  })
})
