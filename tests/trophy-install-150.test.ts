// v1.5 full-detail trophy models: source matching, zip reading with CRC, PNG packing, FBX → GLB (lossless), the installer
// (scan, install, cancel, verify by hash) and the cabinet memory plan. All inputs are synthetic FIXTURE files made here.
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { zipSync } from 'fflate'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { CABINET_GPU_BUDGET, TROPHY_SOURCES, classifyTrophyFile, estimateGpuBytes, isDuplicateCopy, isTrophyReferencePack, matchTrophySource, planFullDetail, trophyFullUrl } from '../src/shared/career/trophyInstall'
import { extractEntry, readZipEntries } from '../src/main/trophies/zip'
import { crc32 } from '../src/main/trophies/crc'
import { encodePngRgb, packMetallicRoughness, pngInfo } from '../src/main/trophies/png'
import { convertFbxToGlb, readGlbInfo, weld } from '../src/main/trophies/fbxToGlb'
import { hashFile, installTrophyModels, scanTrophyFolders, trophyStatus, verifyInstalled, trophyFolderCandidates } from '../src/main/trophies/installer'

const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')
const png = (w: number, h: number, seed: number) => { const d = new Uint8Array(w * h * 3); for (let i = 0; i < d.length; i++) d[i] = (i * 7 + seed) & 255; return encodePngRgb(w, h, d) }
// FIXTURE: a unit square (two triangles) as ASCII FBX, with normals and UVs
const arr = (name: string, n: number, v: string, ind: string) => `${ind}${name}: *${n} {\n${ind}\ta: ${v}\n${ind}}\n`
const FBX = `; FBX 7.3.0 project file
FBXHeaderExtension:  {
	FBXHeaderVersion: 1003
	FBXVersion: 7300
}
Objects:  {
	Geometry: 1000, "Geometry::sq", "Mesh" {
${arr('Vertices', 12, '0,0,0,1,0,0,1,1,0,0,1,0', '\t\t')}${arr('PolygonVertexIndex', 6, '0,1,-3,0,2,-4', '\t\t')}		GeometryVersion: 124
		LayerElementNormal: 0 {
			Version: 101
			Name: ""
			MappingInformationType: "ByPolygonVertex"
			ReferenceInformationType: "Direct"
${arr('Normals', 18, '0,0,1,0,0,1,0,0,1,0,0,1,0,0,1,0,0,1', '\t\t\t')}		}
		LayerElementUV: 0 {
			Version: 101
			Name: "UVMap"
			MappingInformationType: "ByPolygonVertex"
			ReferenceInformationType: "IndexToDirect"
${arr('UV', 8, '0,0,1,0,1,1,0,1', '\t\t\t')}${arr('UVIndex', 6, '0,1,2,0,2,3', '\t\t\t')}		}
		Layer: 0 {
			Version: 100
			LayerElement:  {
				Type: "LayerElementNormal"
				TypedIndex: 0
			}
			LayerElement:  {
				Type: "LayerElementUV"
				TypedIndex: 0
			}
		}
	}
	Model: 2000, "Model::sq", "Mesh" {
		Version: 232
		Properties70:  {
		}
	}
}
Connections:  {
	C: "OO",2000,0
	C: "OO",1000,2000
}
`
const maps = { base: png(8, 8, 1), normal: png(8, 8, 2), rough: png(4, 4, 3), metal: png(4, 4, 4) }
const BOOT = 'Meshy_AI_BronzeBootTrophy_20261211_image-to-3d-texture'
const bootZip = () => Buffer.from(zipSync({ [`${BOOT}.fbx`]: Buffer.from(FBX), [`${BOOT}.png`]: maps.base, [`${BOOT}_normal.png`]: maps.normal, [`${BOOT}_roughness.png`]: maps.rough, [`${BOOT}_metallic.png`]: maps.metal }))

let root: string
beforeAll(() => { root = mkdtempSync(join(tmpdir(), 'apex-trophy-test-')) })
afterAll(() => { rmSync(root, { recursive: true, force: true }) })

describe('trophy sources', () => {
  it('knows all 37 models (v1.5.40: ten collectibles), each with a Meshy name and a unique file', () => {
    expect(TROPHY_SOURCES).toHaveLength(37)
    expect(new Set(TROPHY_SOURCES.map((s) => s.file)).size).toBe(37)
    expect(TROPHY_SOURCES.every((s) => /^Meshy_AI_/.test(s.meshy))).toBe(true)
    expect(TROPHY_SOURCES.filter((s) => s.kind === 'collectible')).toHaveLength(10)
  })
  it('matches downloads, skips "(1)" copies and ignores everything else (the AC map is not a trophy)', () => {
    expect(matchTrophySource(`${BOOT}.zip`)?.file).toBe('trophy_wrc-boot')
    expect(matchTrophySource(`${BOOT} (1).zip`)).toBeNull()
    expect(classifyTrophyFile(`${BOOT} (1).zip`, { self: 'aa', sibling: 'aa' })).toMatchObject({ action: 'ignore', reason: 'same-hash' })
    expect(classifyTrophyFile(`${BOOT} (1).zip`, { self: 'aa', sibling: null })).toMatchObject({ action: 'install', source: { file: 'trophy_wrc-boot' } })
    expect(classifyTrophyFile(`${BOOT} (1).zip`, { self: 'aa', sibling: 'bb' })).toMatchObject({ action: 'ignore', reason: 'hash-clash' })
    expect(classifyTrophyFile('Trophy-Refrence.zip')).toEqual({ action: 'reference' })
    expect(classifyTrophyFile('trophy-replicas-personal-use.zip')).toEqual({ action: 'reference' })
    expect(isTrophyReferencePack('Trophy-Refrence.zip')).toBe(true)
    expect(isDuplicateCopy('Meshy_AI_Victory_Trophy_20260719_texture (1).zip')).toBe(true)
    const release = ['Meshy_AI_BronzeBootTrophy_20261211_image-to-3d-texture.zip','Meshy_AI_Championship_Trophy_Cup_20261211_image-to-3d-texture.zip','Meshy_AI_ClassicalGoldTrophy_20261211_image-to-3d-texture.zip','Meshy_AI_Classical_Urn_Trophy_Cup_20261211_image-to-3d-texture.zip','Meshy_AI_FlutedSilverBowlTrophy_20261211_image-to-3d-texture.zip','Meshy_AI_Geometric_Star_Trophy_20261211_image-to-3d-texture.zip','Meshy_AI_Grand_Prix_Spiral_Trophy_Vase_20261211_image-to-3d-texture.zip','Meshy_AI_HammeredSilverTrophy_20261211_image-to-3d-texture.zip','Meshy_AI_Lion_Shield_Globe_Trophy_20261203_texture.zip','Meshy_AI_MetalWoodVase_20261211_image-to-3d-texture.zip','Meshy_AI_OrnateGoldTrophyCup_20261211_image-to-3d-texture.zip','Meshy_AI_Piston_Cup_Trophy_3D_20261203_texture_fbx.zip','Meshy_AI_PolishedSilverTrophy_20261211_image-to-3d-texture.zip','Meshy_AI_Racing_Trophy_20261211_image-to-3d-texture.zip','Meshy_AI_RedSilverColumnTrophy_20261211_image-to-3d-texture.zip','Meshy_AI_RibbedSilverTrophy_20261211_image-to-3d-texture.zip','Meshy_AI_SilverTrophyUrn_20261211_image-to-3d-texture.zip','Meshy_AI_Silver_Trophy_20261211_image-to-3d-texture.zip','Meshy_AI_Silver_Tureen_Championship_Trophy_20261211_image-to-3d-texture.zip','Meshy_AI_SpiralRacingTrophy_20261211_image-to-3d-texture.zip','Meshy_AI_SpiralRibbonTrophy_20261211_image-to-3d-texture.zip','Meshy_AI_TrophyCup_20261211_image-to-3d-texture.zip','Meshy_AI_Two_Tone_Trophy_Cup_20261211_image-to-3d-texture.zip','Meshy_AI_Vehicle_Of_The_Month_Trophy_20261129_texture.zip','Meshy_AI_Victory_Trophy_20260719_texture.zip','Meshy_AI_VintagePewterTrophyUrn_20261211_image-to-3d-texture.zip','Meshy_AI_Winged_Victory_Trophy_20261128_texture.zip']
    for (const name of release) expect(classifyTrophyFile(name).action, name).toBe('install')
    expect(matchTrophySource('horizon_life_nevada_roads')).toBeNull()
    expect(matchTrophySource('readme.txt')).toBeNull()
  })
  it('looks in the saved folder, Desktop\\Asseto\\trophy and the Meshy folder beside it', () => {
    const f = trophyFolderCandidates(join('/u', 'Desktop'), join('/x', 'T'))
    expect(f).toContain(join('/u', 'Desktop', 'Asseto', 'trophy')); expect(f).toContain(join('/u', 'Desktop', 'Asseto', 'Meshy')); expect(f[0]).toBe(join('/x', 'T'))
  })
  it('plans the cabinet inside a GPU budget and serves models from the apextrophy scheme', () => {
    const big = estimateGpuBytes({ vertices: 600000, triangles: 1200000, textures: [{ width: 4096, height: 4096 }, { width: 4096, height: 4096 }, { width: 2048, height: 2048 }] })
    expect(big).toBeGreaterThan(2e8); expect(big).toBeLessThan(3e8)
    const plan = planFullDetail(Array.from({ length: 30 }, (_, i) => ({ file: `m${i}`, gpuBytes: big })))
    expect(plan.full.length).toBe(Math.floor(CABINET_GPU_BUDGET / big)); expect(plan.full.length + plan.lower.length).toBe(30)
    expect(trophyFullUrl('trophy_wrc-boot.glb')).toBe('apextrophy://m/trophy_wrc-boot.glb')
  })
})

describe('zip, crc and png', () => {
  it('reads a zip, extracts with CRC + SHA-256, and refuses a corrupted entry', async () => {
    const z = join(root, 'a.zip'); const data = Buffer.from('hello trophy '.repeat(500)); writeFileSync(z, Buffer.from(zipSync({ 'x/a.txt': data })))
    const [e] = await readZipEntries(z); expect(e!.name).toBe('x/a.txt'); expect(e!.size).toBe(data.length)
    const out = await extractEntry(z, e!, join(root, 'out', 'a.txt')); expect(out.sha256).toBe(sha(data)); expect(readFileSync(out.dest)).toEqual(data)
    expect(crc32(data)).toBe(e!.crc)
    const bad = Buffer.from(readFileSync(z)); bad[60] ^= 0xff; writeFileSync(join(root, 'bad.zip'), bad)
    const [be] = await readZipEntries(join(root, 'bad.zip')); await expect(extractEntry(join(root, 'bad.zip'), be!, join(root, 'out', 'b.txt'))).rejects.toThrow()
  })
  it('packs roughness + metallic into one map at the original size', () => {
    const p = packMetallicRoughness(maps.rough, maps.metal); expect(p.width).toBe(4); expect(pngInfo(p.png)).toMatchObject({ width: 4, height: 4 })
  })
  it('welds only bit-identical vertices', () => {
    const w = weld(new Float32Array([0, 0, 0, 0, 0, 0, 1, 0, 0]), new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), new Float32Array([0, 0, 0, 0, 1, 1]))
    expect(w.pos.length / 3).toBe(2); expect(Array.from(w.index)).toEqual([0, 0, 1])
  })
})

describe('FBX → GLB keeps everything', () => {
  it('keeps every triangle and embeds the original maps byte-for-byte', async () => {
    const dir = join(root, 'conv'); mkdirSync(dir, { recursive: true })
    const f = { fbx: join(dir, 'm.fbx'), baseColor: join(dir, 'm.png'), normal: join(dir, 'm_normal.png'), roughness: join(dir, 'm_roughness.png'), metallic: join(dir, 'm_metallic.png'), out: join(dir, 'm.glb') }
    writeFileSync(f.fbx, FBX); writeFileSync(f.baseColor, maps.base); writeFileSync(f.normal, maps.normal); writeFileSync(f.roughness, maps.rough); writeFileSync(f.metallic, maps.metal)
    const r = await convertFbxToGlb(f)
    expect(r.triangles).toBe(2); expect(r.vertices).toBe(4)
    const glb = readFileSync(f.out); expect(glb.readUInt32LE(0)).toBe(0x46546c67); expect(glb.readUInt32LE(8)).toBe(glb.length)
    const info = await readGlbInfo(f.out); expect(info.triangles).toBe(2)
    const hashes = info.images.map((i) => i.sha256)
    expect(hashes).toContain(sha(maps.base)); expect(hashes).toContain(sha(maps.normal))
    expect(r.textures.find((t) => t.role === 'baseColor')).toMatchObject({ width: 8, height: 8, origin: 'original' })
    expect(r.textures.find((t) => t.role === 'metallicRoughness')).toMatchObject({ width: 4, height: 4 })
  })
})

describe('installer', () => {
  const dl = () => join(root, 'dl'); const dest = () => join(root, 'dest')
  beforeAll(() => {
    mkdirSync(dl(), { recursive: true }); mkdirSync(join(dl(), 'horizon_life_nevada_roads'), { recursive: true }); writeFileSync(join(dl(), 'horizon_life_nevada_roads', 'track.kn5'), 'not a trophy')
    writeFileSync(join(dl(), `${BOOT}.zip`), bootZip()); writeFileSync(join(dl(), `${BOOT} (1).zip`), bootZip()); writeFileSync(join(dl(), 'notes.txt'), 'x')
  })
  const convert = (i: Parameters<typeof convertFbxToGlb>[0], s: (m: string) => void) => convertFbxToGlb(i, s)
  it('scans only the known downloads, skipping duplicates and the AC map', async () => {
    const s = await scanTrophyFolders([dl(), join(root, 'nope')], dest())
    expect(s.items.map((i) => i.file)).toEqual(['trophy_wrc-boot']); expect(s.items[0]!.state).toBe('new'); expect(s.duplicatesSkipped).toHaveLength(1); expect(s.missing).toHaveLength(36)
    expect(existsSync(join(dl(), 'horizon_life_nevada_roads', 'track.kn5'))).toBe(true)
  })
  it('cancel leaves nothing behind', async () => {
    const s = await scanTrophyFolders([dl()], dest()); const ac = new AbortController(); ac.abort()
    const r = await installTrophyModels(s.items, { destDir: dest(), convert, signal: ac.signal })
    expect(r.cancelled).toBe(true); expect(existsSync(join(dest(), 'trophy_wrc-boot.glb'))).toBe(false); expect(readdirSync(dest()).filter((n) => n.startsWith('.') || n.endsWith('.part'))).toEqual([])
  })
  it('installs into <dest>\\<file>.glb with progress, a manifest and hash verification', async () => {
    const s = await scanTrophyFolders([dl()], dest()); const phases: string[] = []
    const r = await installTrophyModels(s.items, { destDir: dest(), convert, onProgress: (p) => phases.push(p.phase) })
    expect(r.errors).toEqual([]); expect(r.installed).toEqual(['trophy_wrc-boot']); expect(phases).toContain('extract'); expect(phases).toContain('verify'); expect(phases.at(-1)).toBe('done')
    expect(existsSync(join(dest(), '.staging'))).toBe(false)
    const st = await trophyStatus(dest()); expect(st.installed['trophy_wrc-boot']).toMatchObject({ triangles: 2 })
    expect((await verifyInstalled(dest())).ok).toBe(true)
    expect(await hashFile(join(dest(), 'trophy_wrc-boot.glb'))).toBe(st.installed['trophy_wrc-boot']!.sha256)
    expect((await scanTrophyFolders([dl()], dest())).items[0]!.state).toBe('installed')
  })
  it('verify spots a damaged or missing model', async () => {
    const p = join(dest(), 'trophy_wrc-boot.glb'); const b = Buffer.from(readFileSync(p)); b[b.length - 5] ^= 0xff; writeFileSync(p, b)
    const v = await verifyInstalled(dest()); expect(v.ok).toBe(false); expect(v.problems[0]).toMatchObject({ file: 'trophy_wrc-boot', problem: 'changed' })
    rmSync(p); expect((await verifyInstalled(dest())).problems[0]!.problem).toBe('missing')
  })
})
