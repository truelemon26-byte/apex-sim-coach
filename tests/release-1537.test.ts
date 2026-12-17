// v1.5.37: Liam's SFX pack, three new Dj Ap3Xxx tracks and six full-detail 3D licence models.
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { SOUNDTRACK, trackArtist, SOUNDTRACK_ARTIST } from '../src/shared/soundtrack'
import { LICENCE_MODELS, licenceModelFor, licenceModelUrl } from '../src/shared/career/licenceModels'
import { LICENCES } from '../src/shared/career'

const ROOT = join(__dirname, '..')
const src = (p: string) => readFileSync(join(ROOT, p), 'utf8')

function glbInfo(p: string) {
  const b = readFileSync(p)
  expect(b.subarray(0, 4).toString('latin1')).toBe('glTF')
  const jl = b.readUInt32LE(12)
  const j = JSON.parse(b.subarray(20, 20 + jl).toString())
  let tris = 0
  for (const m of j.meshes) for (const pr of m.primitives) tris += (pr.indices != null ? j.accessors[pr.indices].count : j.accessors[pr.attributes.POSITION].count) / 3
  return { ext: (j.extensionsUsed ?? []) as string[], tris, images: (j.images ?? []).length }
}

describe('v1.5.37 new music tracks', () => {
  const NEW = [['empire-of-one', 'Empire of One', 'Sovereign Reign'], ['gravity-left-behind', 'Gravity Left Behind', 'Velvet Horizon'], ['titanium-bones', 'Titanium Bones', 'Sovereign Intent']] as const
  it('are in the soundtrack, credited to Dj Ap3Xxx, with MP3 and animated art', () => {
    expect(SOUNDTRACK.length).toBe(29)
    for (const [id, title, album] of NEW) {
      const t = SOUNDTRACK.find((x) => x.id === id)!
      expect(t, id).toBeTruthy()
      expect(t.title).toBe(title); expect(t.album).toBe(album); expect(t.art).toBe('webm')
      expect(trackArtist(t)).toBe(SOUNDTRACK_ARTIST)
      const mp3 = join(ROOT, 'resources/soundtrack', `${id}.mp3`)
      expect(statSync(mp3).size).toBeGreaterThan(1_000_000)
      for (const ext of ['webm', 'webp']) expect(existsSync(join(ROOT, 'resources/soundtrack/art', `${id}.${ext}`)), `${id}.${ext}`).toBe(true)
    }
    expect(SOUNDTRACK_ARTIST).toBe('Dj Ap3Xxx')
  })
})

describe('v1.5.37 3D licence models', () => {
  it('maps the circuit ladder and keeps Class B and Class A unmapped for preview', () => {
    expect(LICENCE_MODELS.map((m) => m.model)).toEqual(['rookie', 'class-d', 'class-c', 'class-b', 'class-a', 'pro'])
    expect(licenceModelFor('novice')?.model).toBe('rookie')
    expect(licenceModelFor('club')?.model).toBe('class-d')
    expect(licenceModelFor('national')?.model).toBe('class-c')
    expect(licenceModelFor('international')?.model).toBe('pro')
    for (const id of ['rally-novice', 'rally-club', 'rally-national']) expect(licenceModelFor(id)).toBeNull()
    for (const m of LICENCE_MODELS) if (m.licenceId) expect(LICENCES.some((l) => l.id === m.licenceId)).toBe(true)
    expect(licenceModelUrl('pro')).toBe('apexlicence://models/pro.glb')
  })
  it('ships all six as full-detail meshopt GLBs with textures', () => {
    const minTris: Record<string, number> = { rookie: 286780, 'class-d': 263802, 'class-c': 361464, 'class-b': 577708, 'class-a': 258018, pro: 473054 }
    for (const m of LICENCE_MODELS) {
      const p = join(ROOT, 'resources/licences/models', m.file)
      expect(existsSync(p), m.file).toBe(true)
      const info = glbInfo(p)
      expect(info.ext, m.file).toContain('EXT_meshopt_compression')
      expect(info.tris, m.file).toBeGreaterThanOrEqual(minTris[m.model])
      expect(info.images, m.file).toBeGreaterThanOrEqual(3)
    }
  })
  it('serves them through apexlicence:// from extraResources, allows it in the CSP, and decodes meshopt', () => {
    const main = src('src/main/index.ts')
    expect(main).toContain("scheme: 'apexlicence'")
    expect(main).toContain("protocol.handle('apexlicence'")
    expect(src('electron-builder.yml')).toMatch(/extraResources:[\s\S]*resources\/licences\/models/)
    expect(src('src/renderer/index.html')).toMatch(/connect-src[^;]*apexlicence:/)
    for (const f of ['src/renderer/src/components/career/LicenceReveal.tsx', 'src/renderer/src/components/career/LicenceModelPreview.tsx']) {
      const s = src(f)
      expect(s, f).toContain('MeshoptDecoder')
      expect(s, f).toContain('setMeshoptDecoder(MeshoptDecoder)')
    }
    expect(src('src/renderer/src/components/career/LicenceReveal.tsx')).toContain('licenceModelFor')
    expect(src('src/renderer/src/pages/career/Licences.tsx')).toContain('<LicenceModelPreview />')
  })
})
