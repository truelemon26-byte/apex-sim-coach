import { describe, it, expect, beforeEach } from 'vitest'
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { detectSlot, slotBone, makeItemId, suggestCategory, parseCatalog, upsertCatalog, validateListing, boneKey, SIZE_PRESETS, type CatalogItem, type ComponentSpec } from '../src/shared/wardrobe'
import { transferSkinWeights, cleanWeights, rigidWeights, guessUnitScale } from '../src/shared/rigmath'
import { saveToStore, readCatalog, removeFromStore, apexUserDataCandidates, detectApexUserData, customStoreDir } from '../src/main/store'

const comp = (over: Partial<ComponentSpec> = {}): ComponentSpec => ({ id: 'c1', name: 'Carbon helmet', slot: 'helmet', bone: 'mixamorig:Head', rigMode: 'bone-attach', position: { x: 0.0004, y: 0.0812, z: 0 }, rotation: { x: 0, y: 12.3456, z: 0 }, scale: { x: 0.1529674, y: 0.1529674, z: 0.1529674 }, sizePreset: 'M', dimensionsCm: { x: 32.34, y: 33.01, z: 43.92 }, vertexCount: 53163, triangleCount: 98724, materialCount: 4, sourceFile: 'helmet_pro.glb', ...over })
const payload = (name: string, over: Record<string, unknown> = {}) => ({ name, price: 2500, description: 'A light carbon helmet.', category: 'helmet' as const, credit: '3D model made by Liam Gate in Meshy (personal use only)', personalUse: true, driver: { model: 'Meshy male driver', bones: 24, heightCm: 180 }, components: [comp()], glb: new Uint8Array([1, 2, 3, 4]), still: new Uint8Array([5, 6]), stillExt: 'webp' as const, ...over })

describe('slot detection and ids', () => {
  it('detects clothing slots from file names', () => {
    expect(detectSlot('Meshy_AI_Carbon_Helmet_texture.zip')).toBe('helmet')
    expect(detectSlot('racing_suit_red.glb')).toBe('suit')
    expect(detectSlot('Sparco-Gloves.fbx')).toBe('gloves')
    expect(detectSlot('race boots.obj')).toBe('boots')
    expect(detectSlot('team_cap.glb')).toBe('cap')
    expect(detectSlot('paddock jacket.glb')).toBe('paddock')
    expect(detectSlot('helmet_visor.glb')).toBe('visor')
    expect(detectSlot('thing.glb')).toBe('accessory')
  })
  it('maps slots to Mixamo bones and categories', () => {
    expect(slotBone('helmet')).toBe('mixamorig:Head')
    expect(slotBone('boots')).toBe('mixamorig:LeftFoot')
    expect(suggestCategory(['helmet', 'visor'])).toBe('helmet')
    expect(suggestCategory(['suit', 'gloves', 'boots'])).toBe('kit')
  })
  it('makes unique wc- ids', () => {
    expect(makeItemId('Custom Carbon Helmet')).toBe('wc-custom-carbon-helmet')
    expect(makeItemId('Custom Carbon Helmet', ['wc-custom-carbon-helmet'])).toBe('wc-custom-carbon-helmet-2')
    expect(makeItemId('***')).toBe('wc-item')
  })
  it('normalises Meshy and Mixamo bone names to the same key', () => {
    expect(boneKey('Spine02')).toBe(boneKey('mixamorig:Spine'))
    expect(boneKey('Spine')).toBe(boneKey('mixamorig:Spine2'))
    expect(boneKey('neck')).toBe(boneKey('mixamorig:Neck'))
    expect(boneKey('mixamorigLeftHand')).toBe('lefthand')
  })
  it('size presets step around M', () => { expect(SIZE_PRESETS.M).toBe(1); expect(SIZE_PRESETS.XS).toBeLessThan(SIZE_PRESETS.S); expect(SIZE_PRESETS.XL).toBeGreaterThan(SIZE_PRESETS.L) })
  it('validates listings', () => {
    expect(validateListing({ name: '', price: 1, description: '', category: 'suit' })).toHaveLength(1)
    expect(validateListing({ name: 'Suit', price: -1, description: '', category: 'suit' })).toHaveLength(1)
    expect(validateListing({ name: 'Suit', price: 0, description: '', category: 'nope' })).toHaveLength(1)
    expect(validateListing({ name: 'Suit', price: 0, description: 'Free', category: 'suit' })).toHaveLength(0)
  })
})

describe('rigging maths', () => {
  const src = { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0, 0.5, 0.5, 0.2], joints: [1, 0, 0, 0, 2, 0, 0, 0, 3, 0, 0, 0, 4, 0, 0, 0, 1, 2, 0, 0], weights: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0.5, 0.5, 0, 0], count: 5 }
  it('copies weights of a coincident source vertex', () => {
    const r = transferSkinWeights([1, 0, 0], 1, src)
    expect(r.joints[0]).toBe(2); expect(r.weights[0]).toBeCloseTo(1)
  })
  it('blends nearest neighbours and normalises to 1', () => {
    const r = transferSkinWeights([0.5, 0.0, 0], 1, src, { neighbours: 2 })
    const sum = r.weights[0]! + r.weights[1]! + r.weights[2]! + r.weights[3]!
    expect(sum).toBeCloseTo(1, 5)
    expect([r.joints[0], r.joints[1]]).toContain(1)
    expect([r.joints[0], r.joints[1]]).toContain(2)
  })
  it('cleans tiny influences and fixes unweighted vertices', () => {
    const r = cleanWeights([1, 2, 3, 0, 5, 0, 0, 0], [0.9, 0.097, 0.003, 0, 0, 0, 0, 0], 2, 0.01)
    expect(r.removed).toBe(1)
    expect(r.weights[0]! + r.weights[1]!).toBeCloseTo(1)
    expect(r.fixedUnweighted).toBe(1)
    expect(r.weights[4]).toBe(1); expect(r.joints[4]).toBe(5)
  })
  it('rigid weights bind every vertex to one bone', () => {
    const r = rigidWeights(3, 7)
    expect([...r.joints]).toEqual([7, 0, 0, 0, 7, 0, 0, 0, 7, 0, 0, 0])
    expect([...r.weights]).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0])
  })
  it('guesses units', () => {
    expect(guessUnitScale(1.7).unit).toBe('m')
    expect(guessUnitScale(170).unit).toBe('cm')
    expect(guessUnitScale(1700).unit).toBe('mm')
  })
})

describe('Save to Apex store', () => {
  let dir: string
  beforeEach(() => { dir = customStoreDir(mkdtempSync(join(tmpdir(), 'apex-wc-'))) })
  it('writes glb, still, spec.json and catalog atomically with full specs', async () => {
    const r = await saveToStore(dir, payload('Custom Carbon Helmet'), makeItemId)
    expect(r.item.id).toBe('wc-custom-carbon-helmet')
    const files = readdirSync(dir).sort()
    expect(files).toEqual(['custom-store-catalog.json', 'wc-custom-carbon-helmet.glb', 'wc-custom-carbon-helmet.spec.json', 'wc-custom-carbon-helmet.webp'])
    expect(files.some((f) => f.includes('.tmp-'))).toBe(false)
    const spec = JSON.parse(readFileSync(join(dir, 'wc-custom-carbon-helmet.spec.json'), 'utf8'))
    expect(spec.components[0].bone).toBe('mixamorig:Head')
    expect(spec.components[0].scale).toEqual({ x: 0.153, y: 0.153, z: 0.153 })
    expect(spec.components[0].rotation.y).toBe(12.346)
    expect(spec.components[0].dimensionsCm).toEqual({ x: 32.3, y: 33, z: 43.9 })
    expect(spec.units).toEqual({ position: 'm', rotation: 'deg', dimensions: 'cm' })
    const cat = parseCatalog(readFileSync(join(dir, 'custom-store-catalog.json'), 'utf8'))
    expect(cat.items).toHaveLength(1)
    expect(cat.items[0]).toMatchObject({ name: 'Custom Carbon Helmet', price: 2500, category: 'helmet', slot: 'helmet', personalUse: true })
  })
  it('updates an existing item in place and appends new ones', async () => {
    await saveToStore(dir, payload('Monaco Team Suit', { category: 'suit' }), makeItemId)
    await saveToStore(dir, payload('Race Gloves', { category: 'gloves', price: 0 }), makeItemId)
    const upd = await saveToStore(dir, payload('Monaco Team Suit', { id: 'wc-monaco-team-suit', category: 'suit', price: 3200 }), makeItemId)
    expect(upd.catalog.items).toHaveLength(2)
    expect(upd.catalog.items.find((i) => i.id === 'wc-monaco-team-suit')!.price).toBe(3200)
    const again = await saveToStore(dir, payload('Monaco Team Suit', { category: 'suit' }), makeItemId)
    expect(again.item.id).toBe('wc-monaco-team-suit-2')
    const removed = await removeFromStore(dir, 'wc-race-gloves')
    expect(removed.items.map((i) => i.id).sort()).toEqual(['wc-monaco-team-suit', 'wc-monaco-team-suit-2'])
    expect(readdirSync(dir)).not.toContain('wc-race-gloves.glb')
  })
  it('refuses invalid listings and empty outfits', async () => {
    await expect(saveToStore(dir, payload(''), makeItemId)).rejects.toThrow(/name/)
    await expect(saveToStore(dir, payload('X', { components: [] }), makeItemId)).rejects.toThrow(/component/)
  })
  it('recovers from a damaged catalogue', async () => {
    await saveToStore(dir, payload('A'), makeItemId)
    writeFileSync(join(dir, 'custom-store-catalog.json'), '{broken')
    expect((await readCatalog(dir)).items).toHaveLength(0)
    const r = await saveToStore(dir, payload('B'), makeItemId)
    expect(r.catalog.items).toHaveLength(1)
  })
  it('upsert keeps createdAt', () => {
    const base = { id: 'wc-a', createdAt: 'old' } as CatalogItem
    const c = upsertCatalog(null, base, 't1')
    const c2 = upsertCatalog(c, { ...base, createdAt: 'new' } as CatalogItem, 't2')
    expect(c2.items[0]!.createdAt).toBe('old')
  })
  it('looks for the Apex Career Sim userData folder (productName "Apex Sim Coach") first', async () => {
    const c = apexUserDataCandidates('/appdata')
    expect(c[0]).toBe(join('/appdata', 'Apex Sim Coach'))
    const d = await detectApexUserData('/definitely/missing')
    expect(d.exists).toBe(false)
  })
})
