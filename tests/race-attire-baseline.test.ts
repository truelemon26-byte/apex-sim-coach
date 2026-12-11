// Race-attire baseline: Liam's Meshy helmets, overalls and gloves added to career mode as 3D pieces on the shared skeleton.
// Catalogue (slot, price, licence gate, credit), assets (GLB, still, recolour mask), buy rules and how a look picks the mesh.
import { existsSync, readFileSync, statSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import {
  ATTIRE_RECOLOUR, CareerError, HELMET_LIVERIES, HELMET_VIEWS, KIT_RECOLOUR, RACEWEAR, WEAR_LICENCE_NAME, attireFor, attireMaskFile, buyHelmet, buyWear, emptyCareer, equip,
  kitColours, licenceGradeHeld, parseAttireFile, startCareer, tx, verifyLedger, wearById, wearLicenceOk, type CareerState
} from '../src/shared/career'

const A = join(__dirname, '..', 'src', 'renderer', 'src', 'assets')
const started = () => tx(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 100000, 'bonus', 'test funds')
const withLicences = (st: CareerState, ...l: CareerState['licences']) => ({ ...st, licences: [...new Set([...st.licences, ...l])] })
const glbJson = (p: string) => { const b = readFileSync(p); expect(b.toString('ascii', 0, 4)).toBe('glTF'); expect(b.readUInt32LE(8)).toBe(b.length); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as { extensionsUsed?: string[]; nodes: { name?: string; mesh?: number }[]; skins?: { joints: number[] }[]; materials: unknown[]; images?: { mimeType?: string }[]; animations?: unknown[] } }
// v1.5: the driver models' own gloves (g-white-suit, g-renault) are sold too, but they're the driver models' kit, not the baseline
const DRIVER_KIT = ['g-white-suit', 'g-renault']
const PIECES = RACEWEAR.filter((w) => w.model && !DRIVER_KIT.includes(w.id))
const NEW_HELMETS = ['hl-crimson', 'hl-claw', 'hl-spectrum', 'hl-redshadow']

describe('race-attire baseline catalogue', () => {
  it('four overalls and one pair of gloves, each a 3D piece with a sensible slot, price and licence gate', () => {
    expect(PIECES.map((w) => w.id)).toEqual(['s-sodi', 's-white-team', 's-petronas', 's-navy-team', 'g-ferrari'])
    for (const w of PIECES) {
      expect(parseAttireFile(w.model!)!.slot, w.id).toBe(w.slot)
      expect(w.unlock).toBeUndefined()
      if (w.slot === 'suit') { expect(w.price).toBeGreaterThanOrEqual(1500); expect(w.price).toBeLessThanOrEqual(6500) }
      else { expect(w.price).toBeGreaterThanOrEqual(450); expect(w.price).toBeLessThanOrEqual(1500) }
      expect(w.name).toMatch(/ — /)
      expect(w.primary).toMatch(/^#[0-9a-f]{6}$/); expect(w.secondary).toMatch(/^#[0-9a-f]{6}$/)
    }
    // the suit ladder rises with the licence it needs (none → Club → National → International)
    const suits = PIECES.filter((w) => w.slot === 'suit')
    expect(suits.map((w) => w.licence ?? 0)).toEqual([0, 2, 3, 4])
    for (let i = 1; i < suits.length; i++) expect(suits[i]!.price).toBeGreaterThan(suits[i - 1]!.price)
  })
  it('every piece credits Liam’s Meshy model and labels the real marks it carries as personal use only', () => {
    for (const w of PIECES) { expect(w.credit, w.id).toMatch(/Liam Gate in Meshy/); expect(w.credit).toMatch(/personal use only/) }
    expect(wearById('s-white-team')!.credit).toMatch(/Red Bull/); expect(wearById('s-navy-team')!.credit).toMatch(/Red Bull/)
    expect(wearById('s-petronas')!.credit).toMatch(/Petronas/); expect(wearById('g-ferrari')!.credit).toMatch(/Ferrari/); expect(wearById('s-sodi')!.credit).toMatch(/SODI/)
  })
  it('four new Signature helmets slot into the price ladder by licence, each with a Meshy credit and personal-use marks note', () => {
    for (const id of NEW_HELMETS) {
      const h = HELMET_LIVERIES.find((x) => x.id === id)!
      expect(h.tier).toBe('Signature'); expect(h.rule.kind).toBe('licence'); expect(h.credit).toMatch(/Liam Gate in Meshy/); expect(h.credit).toMatch(/personal use only/)
      const i = HELMET_LIVERIES.indexOf(h)
      expect(h.price).toBeGreaterThan(HELMET_LIVERIES[i - 1]!.price); expect(h.price).toBeLessThan(HELMET_LIVERIES[i + 1]!.price)
    }
    expect(HELMET_LIVERIES.find((h) => h.id === 'hl-crimson')!.credit).toMatch(/Red Bull/)
    expect(HELMET_LIVERIES.find((h) => h.id === 'hl-redshadow')!.rule).toEqual({ kind: 'licence', grade: 4 })
  })
})

describe('race-attire baseline assets', () => {
  it('each piece is a meshopt + webp skinned GLB on the 52-bone skeleton with one Slot mesh, a shop still and a recolour mask', () => {
    for (const w of PIECES) {
      const p = join(A, 'attire3d', w.model!); expect(existsSync(p), p).toBe(true)
      const j = glbJson(p)
      expect(j.extensionsUsed).toContain('EXT_meshopt_compression'); expect(j.extensionsUsed).toContain('EXT_texture_webp')
      expect(j.skins![0]!.joints.length).toBe(52)
      expect(j.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name)).toEqual([`Slot_${w.slot}`])
      expect(j.materials).toHaveLength(1); expect((j.images ?? []).every((i) => i.mimeType === 'image/webp')).toBe(true)
      expect(j.animations ?? []).toHaveLength(0)
      expect(statSync(p).size).toBeLessThan(700_000)
      const still = join(A, 'attire', w.still!); expect(existsSync(still), still).toBe(true); expect(statSync(still).size).toBeLessThan(60_000)
      const mask = join(A, 'attire3d', 'masks', attireMaskFile(w.model!)); expect(existsSync(mask), mask).toBe(true)
      expect(readFileSync(mask).toString('ascii', 8, 12)).toBe('WEBP'); expect(statSync(mask).size).toBeLessThan(160_000)
      const r = ATTIRE_RECOLOUR[w.model!]!; expect(r.refs).toHaveLength(3); for (const v of r.refs) { expect(v).toBeGreaterThan(0); expect(v).toBeLessThanOrEqual(1) }
    }
  })
  it('each new helmet is one fused Meshy mesh with one PBR material and three webp maps, plus three card stills', () => {
    for (const id of NEW_HELMETS) {
      const h = HELMET_LIVERIES.find((x) => x.id === id)!
      const p = join(A, 'helmets3d', `helmet_${h.key}.glb`); const j = glbJson(p)
      expect(j.nodes.map((n) => n.name)).toContain('Helmet_meshy'); expect(j.materials).toHaveLength(1); expect(j.images).toHaveLength(3)
      expect(j.extensionsUsed).toContain('EXT_meshopt_compression'); expect(statSync(p).size).toBeLessThan(1_500_000)
      for (const v of HELMET_VIEWS) expect(existsSync(join(A, 'helmets', `${h.key}_${v}.webp`))).toBe(true)
    }
  })
})

describe('buying and wearing a 3D piece', () => {
  it('licence-gated pieces refuse to sell until the licence is held, then buy through the ledger and equip', () => {
    let st = started()
    expect(wearLicenceOk(st, wearById('s-sodi')!)).toBe(true)
    expect(() => buyWear(st, 's-petronas')).toThrow(CareerError)
    expect(() => buyWear(st, 's-petronas')).toThrow(WEAR_LICENCE_NAME[3])
    st = withLicences(st, 'novice', 'club', 'national')
    expect(licenceGradeHeld(st)).toBe(3)
    const before = st.credits
    st = buyWear(st, 's-petronas')
    expect(st.credits).toBe(before - 4800); expect(st.wardrobe).toContain('s-petronas'); expect(st.avatar.suit).toBe('s-petronas')
    expect(verifyLedger(st).ok).toBe(true)
    expect(() => buyWear(st, 's-navy-team')).toThrow(WEAR_LICENCE_NAME[4])
    st = buyWear(st, 's-sodi'); st = equip(st, 'suit', 's-petronas'); expect(st.avatar.suit).toBe('s-petronas')
  })
  it('new helmets follow the same licence rules as the other liveries', () => {
    const st = started()
    expect(() => buyHelmet(st, 'hl-redshadow')).toThrow(CareerError)
    const s2 = buyHelmet(withLicences(st, 'novice', 'club'), 'hl-crimson')
    expect(s2.helmets.equipped).toBe('hl-crimson'); expect(s2.credits).toBe(st.credits - 3200)
  })
  it('the look wears the equipped piece’s mesh; try-on overrides it, and an empty try-on means the driver’s own kit', () => {
    const kit = { suit: 's-sodi', gloves: 'g-ferrari', boots: 'b-basic' }
    expect(attireFor(kit)).toEqual({ suit: 'suit_sodi-kart.glb', gloves: 'gloves_ferrari-red.glb' })
    expect(attireFor(kit, { suit: 'suit_white-suit.glb' })).toEqual({ suit: 'suit_white-suit.glb', gloves: 'gloves_ferrari-red.glb' })
    expect(attireFor(kit, { suit: '', gloves: '' })).toEqual({})
    expect(attireFor({ suit: 's-red', gloves: 'g-basic' })).toEqual({})
  })
  it('a 3D piece shows as made (no recolour) when it is the equipped item; a colour item recolours a tried-on piece through its mask', () => {
    for (const w of PIECES) expect(KIT_RECOLOUR[w.id], w.id).toBeNull()
    expect(kitColours({ suit: 's-sodi', gloves: 'g-ferrari' })).toEqual({ suit: null, gloves: null, boots: null })
    expect(kitColours({ suit: 's-red' }).suit).not.toBeNull()
    for (const f of Object.keys(ATTIRE_RECOLOUR)) expect(PIECES.some((w) => w.model === f), f).toBe(true)
  })
})

describe('v1.5 driver-model gloves in the shop', () => {
  it('both pairs are 3D pieces with a still and a personal-use Meshy credit; the Renault pair waits for its driver', () => {
    for (const id of DRIVER_KIT) {
      const w = wearById(id)!
      expect(w.slot).toBe('gloves'); expect(existsSync(join(A, 'attire3d', w.model!))).toBe(true); expect(existsSync(join(A, 'attire', w.still!))).toBe(true)
      expect(w.credit).toMatch(/Liam Gate in Meshy/); expect(w.credit).toMatch(/personal use only/)
    }
    expect(wearById('g-renault')!.driver).toBe('renault-blue'); expect(wearById('g-white-suit')!.driver).toBeUndefined()
  })
})
