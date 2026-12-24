import { describe, it, expect, beforeEach } from 'vitest'
import { parseCatalog, catalogToWearItems, setCustomWearItems, customWearById, buyCustomWear, equipCustomWear, isCustomWorn, customAttireFor, specSummary, migrateCareer, buyWear, emptyCareer, tx } from '../src/shared/career'

const catalog = JSON.stringify({
  format: 'apex-custom-store', version: 1, updatedAt: '2026-12-24T02:00:00Z',
  items: [
    { id: 'wc-monaco-team-suit', name: 'Monaco Team Suit', price: 3000, description: 'Navy team suit.', category: 'suit', slot: 'suit', glbFile: 'wc-monaco-team-suit.glb', stillFile: 'wc-monaco-team-suit.webp', specFile: 'wc-monaco-team-suit.spec.json', specs: [{ id: 'c1', name: 'monaco_suit', slot: 'suit', bone: 'mixamorig:Spine1', rigMode: 'skinned', position: { x: 0, y: 0, z: 0 }, rotation: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 }, sizePreset: 'M', dimensionsCm: { x: 191.6, y: 200, z: 38.6 }, vertexCount: 29806, triangleCount: 53424, materialCount: 1, sourceFile: 'monaco.zip' }], credit: '3D model made by Liam Gate in Meshy (personal use only)', personalUse: true, createdAt: 'x', updatedAt: 'x' },
    { id: 'wc-carbon-helmet', name: 'Custom Carbon Helmet', price: 0, description: '', category: 'helmet', slot: 'helmet', glbFile: 'wc-carbon-helmet.glb', stillFile: 'wc-carbon-helmet.webp', specFile: 'wc-carbon-helmet.spec.json', specs: [], credit: '', personalUse: false, createdAt: 'x', updatedAt: 'x' },
    { id: 'bad id', name: 'Bad', price: 1 }
  ]
})

describe('Driver & kit store loads Wardrobe Creator items', () => {
  beforeEach(() => setCustomWearItems(catalogToWearItems(parseCatalog(catalog).items)))
  it('parses the catalogue and drops malformed entries', () => {
    const c = parseCatalog(catalog)
    expect(c.items.map((i) => i.id)).toEqual(['wc-monaco-team-suit', 'wc-carbon-helmet'])
    expect(parseCatalog('nope').items).toEqual([])
  })
  it('maps items to shop entries with model + thumbnail URLs', () => {
    const suit = customWearById('wc-monaco-team-suit')!
    expect(suit.model).toBe('custom-store/wc-monaco-team-suit.glb')
    expect(suit.stillUrl).toBe('apexcustom://store/wc-monaco-team-suit.webp')
    expect(suit.price).toBe(3000)
    expect(specSummary(suit.specs)[0]).toContain('scale 1, 1, 1')
    expect(specSummary(suit.specs)[0]).toContain('191.6 × 200 × 38.6 cm')
  })
  it('buys with credits and equips the saved model on the 3D driver', () => {
    let st = { ...emptyCareer(), started: true, credits: 5000 }
    st = buyWear(st, 'wc-monaco-team-suit')
    expect(st.credits).toBe(2000)
    expect(st.wardrobe).toContain('wc-monaco-team-suit')
    expect(st.avatar.suit).toBe('wc-monaco-team-suit')
    expect(customAttireFor(st, {}).attire.suit).toBe('custom-store/wc-monaco-team-suit.glb')
    st = equipCustomWear(st, 'wc-monaco-team-suit')
    expect(st.avatar.suit).toBe('s-white-suit')
  })
  it('wears helmet items on top and keeps them in customWorn', () => {
    let st = { ...emptyCareer(), started: true, credits: 10 }
    st = buyCustomWear(st, 'wc-carbon-helmet', tx as never)
    expect(isCustomWorn(st, 'wc-carbon-helmet')).toBe(true)
    expect(customAttireFor(st, {}).extras).toEqual(['custom-store/wc-carbon-helmet.glb'])
    st = equipCustomWear(st, 'wc-carbon-helmet')
    expect(isCustomWorn(st, 'wc-carbon-helmet')).toBe(false)
  })
  it('survives save migration (owned + equipped custom items are kept)', () => {
    let st = { ...emptyCareer(), started: true, credits: 5000 }
    st = buyWear(st, 'wc-monaco-team-suit')
    const m = migrateCareer(JSON.parse(JSON.stringify(st)))
    expect(m.wardrobe).toContain('wc-monaco-team-suit')
    expect(m.avatar.suit).toBe('wc-monaco-team-suit')
  })
})
