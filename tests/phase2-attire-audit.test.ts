// Phase 2 · B5 attire audit: all 17 attire GLBs at full detail (no decimation), one skin each on the shared driver
// skeleton frame, consistent scale per slot, framed by the default driver camera; every GLB viewer uses the shared
// threeDispose helpers and the app-wide useCalm() reduced-motion rule.
import { readFileSync, readdirSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import { measureGlb, type GlbInfo } from './helpers/glbMeasure'
import { ATTIRE_ARMATURE_SCALE, ATTIRE_BASELINE, ATTIRE_FILE_COUNT, ATTIRE_SLOT_SCALE, fitsCamera, scaledBox, slotOfFile, type AttireSlot } from '../src/shared/attire/attireFit'
import { DRIVER_CAMERA } from '../src/shared/career/driver3d'

const DIR = 'src/renderer/src/assets/attire3d'
const files = readdirSync(DIR).filter((f) => f.endsWith('.glb')).sort()
const measured = new Map<string, GlbInfo>()
const get = async (f: string) => { if (!measured.has(f)) measured.set(f, await measureGlb(join(DIR, f))); return measured.get(f)! }

describe('B5 attire GLBs', () => {
  it('17 files: 10 suits, 4 glove sets, 3 boot sets', () => {
    expect(files).toHaveLength(17)
    for (const slot of ['suit', 'gloves', 'boots'] as AttireSlot[]) expect(files.filter((f) => slotOfFile(f) === slot), slot).toHaveLength(ATTIRE_FILE_COUNT[slot])
  })

  it('full detail: vertex and triangle counts match the source baseline exactly (never decimated)', async () => {
    for (const f of files) {
      const m = await get(f), b = ATTIRE_BASELINE[slotOfFile(f)!]
      expect(m.vertices, f).toBe(b.vertices)
      expect(m.triangles, f).toBe(b.triangles)
    }
  }, 60000)

  it('one skinned mesh and one skin each, on the shared Armature (scale 0.01), meshopt + quantised, no simplifier', async () => {
    for (const f of files) {
      const m = await get(f)
      expect(m.meshes, f).toBe(1); expect(m.skinned, f).toBe(1); expect(m.skins, f).toBe(1)
      expect(m.armatureScale, f).toBe(ATTIRE_ARMATURE_SCALE)
      expect(m.extensions, f).toEqual(expect.arrayContaining(['EXT_meshopt_compression', 'KHR_mesh_quantization']))
    }
    const src = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? src(join(dir, e.name)) : /\.(ts|tsx)$/.test(e.name) ? [readFileSync(join(dir, e.name), 'utf8')] : [])
    for (const text of src('src')) expect(text).not.toMatch(/meshopt_simplifier|SimplifyModifier/)
  }, 60000)

  it('bounding boxes are normalised: centred, on the floor, identical within each slot', async () => {
    for (const f of files) {
      const m = await get(f), b = ATTIRE_BASELINE[slotOfFile(f)!]
      expect(Math.abs(m.centre[0]), f).toBeLessThan(0.01)
      expect(m.min[1], f).toBeGreaterThanOrEqual(-0.01)
      for (let k = 0; k < 3; k++) { expect(m.size[k], f).toBeCloseTo(b.size[k], 2); expect(m.min[k], f).toBeCloseTo(b.min[k], 2); expect(m.max[k], f).toBeCloseTo(b.max[k], 2) }
    }
    // slots line up with each other: boots under the suit hem, gloves at arm height inside the suit's span
    expect(ATTIRE_BASELINE.boots.max[1]).toBeLessThan(ATTIRE_BASELINE.suit.min[1] + 0.1)
    expect(ATTIRE_BASELINE.gloves.min[1]).toBeGreaterThan(ATTIRE_BASELINE.suit.min[1])
    expect(ATTIRE_BASELINE.gloves.max[1]).toBeLessThan(ATTIRE_BASELINE.suit.max[1])
  }, 60000)

  it('the per-slot outward scale is small and the suit is never stretched', () => {
    expect(ATTIRE_SLOT_SCALE.suit).toBe(1)
    for (const k of Object.values(ATTIRE_SLOT_SCALE)) { expect(k).toBeGreaterThanOrEqual(1); expect(k).toBeLessThanOrEqual(1.05) }
  })

  it('the default driver camera frames every slot (scaled) at the narrowest viewer aspect', () => {
    for (const slot of Object.keys(ATTIRE_BASELINE) as AttireSlot[]) {
      const box = scaledBox(ATTIRE_BASELINE[slot], ATTIRE_SLOT_SCALE[slot])
      const fit = fitsCamera(box, DRIVER_CAMERA, 1.3)
      expect(fit.fits, `${slot} ${JSON.stringify(fit)}`).toBe(true)
    }
    expect(fitsCamera({ min: [-5, 0, 0], max: [5, 3, 0] }, DRIVER_CAMERA, 1).fits).toBe(false)
  })
})

describe('B5 viewers', () => {
  const viewers = ['DriverViewer.tsx', 'HelmetViewer.tsx', 'LicenceReveal.tsx', 'LicenceModelPreview.tsx', 'TrophyCabinet3D.tsx', 'TrophyViewer.tsx', 'EngineBay.tsx']
  it('every WebGL viewer releases its renderer through disposeRenderer (context loss included)', () => {
    for (const v of viewers) {
      const s = readFileSync(join('src/renderer/src/components/career', v), 'utf8')
      expect(s, v).toMatch(/disposeRenderer\(/)
      expect(s, v).not.toMatch(/renderer\.dispose\(\);\s*renderer\.forceContextLoss/)
    }
  })
  it('the attire viewer uses disposeObject3D, useCalm and the shared slot scale (no magic numbers)', () => {
    const s = readFileSync('src/renderer/src/components/career/DriverViewer.tsx', 'utf8')
    expect(s).toMatch(/disposeObject3D\(/); expect(s).toMatch(/useCalm\(\)/); expect(s).toMatch(/slotScale\(slot\)/)
    expect(s).not.toMatch(/useReducedMotion/); expect(s).not.toMatch(/setScalar\(1\.0[34]\)/)
    for (const v of ['HelmetViewer.tsx', 'EngineBay.tsx']) expect(readFileSync(join('src/renderer/src/components/career', v), 'utf8'), v).toMatch(/useCalm\(\)/)
  })
})
