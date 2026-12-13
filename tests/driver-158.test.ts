// v1.5.8: the finger-rigged Meshy driver, mix-and-match 3D gear in all four slots, Helmet On/Off, idle cycling, the free
// 5-clip base pack, Emotes sold through the ledger, the retirement of racewear with no 3D model, and GLB integrity.
import { readFileSync, readdirSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import {
  BASE_PACK, DRIVER_CLIPS, DRIVER_MODELS, EMOTES, HELMET_FIT, HELMET_LIVERIES, IDLE_CLIPS, RACEWEAR, RETIRED_FLAT_ATTIRE_IDS, STARTER_KIT, UNLOCKS,
  attireFor, buyEmote, buyHelmet, buyWear, clipUnlocked, defaultDriverModel, emptyCareer, equip, equipHelmet, helmetShown, idleHold, migrateCareer, nextIdle,
  parseAttireFile, playableClips, slotVisibility, startCareer, tx, verifyLedger, type CareerState
} from '../src/shared/career'

const A = join(__dirname, '..', 'src', 'renderer', 'src', 'assets')
type Gltf = { extensionsUsed?: string[]; nodes: { name?: string; mesh?: number; skin?: number }[]; meshes: { name?: string; primitives: { attributes: { POSITION: number } }[] }[]; accessors: { componentType: number; count: number; type: string }[]; skins?: { joints: number[] }[]; animations?: { name: string; channels: unknown[]; samplers: unknown[] }[]; images?: { mimeType?: string }[] }
const glb = (p: string): Gltf => { const b = readFileSync(p); expect(b.toString('ascii', 0, 4)).toBe('glTF'); expect(b.readUInt32LE(4)).toBe(2); expect(b.readUInt32LE(8)).toBe(b.length); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) }
const rich = (): CareerState => tx(startCareer(emptyCareer(), '2027-01-04T10:00:00Z'), 1_000_000, 'bonus', 'test funds')
const licensed = (st: CareerState): CareerState => ({ ...st, licences: [...new Set([...st.licences, 'club', 'national', 'international'] as CareerState['licences'])] })
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']

describe('driver GLB integrity', () => {
  const def = defaultDriverModel()
  const g = glb(join(A, 'drivers3d', def.file))
  const names = new Set(g.nodes.map((n) => n.name))
  it('one driver model, full-resolution float mesh and PNG textures, with a still', () => {
    expect(DRIVER_MODELS).toHaveLength(1)
    expect(g.extensionsUsed ?? []).not.toEqual(expect.arrayContaining(['EXT_meshopt_compression', 'EXT_texture_webp', 'KHR_draco_mesh_compression']))
    let verts = 0
    for (const mesh of g.meshes ?? []) for (const p of mesh.primitives) {
      const pos = g.accessors[p.attributes.POSITION]
      expect(pos.componentType).toBe(5126)
      verts += pos.count
    }
    expect(verts).toBeGreaterThan(29_000)
    for (const img of g.images ?? []) expect(img.mimeType).toBe('image/png')
    expect(readdirSync(join(A, 'drivers3d')).sort()).toEqual([def.file, def.still].sort())
  })
  it('all 10 fingers are rigged: five 3-bone chains (plus tip) on each hand, all skinned joints', () => {
    const joints = new Set(g.skins!.flatMap((s) => s.joints.map((j) => g.nodes[j].name)))
    let chains = 0
    for (const side of ['Left', 'Right']) for (const f of FINGERS) {
      for (const i of [1, 2, 3, 4]) expect(names.has('mixamorig:' + side + 'Hand' + f + i), side + f + i).toBe(true)
      for (const i of [1, 2, 3]) expect(joints.has('mixamorig:' + side + 'Hand' + f + i), 'skinned ' + side + f + i).toBe(true)
      chains++
    }
    expect(chains).toBe(10)
  })
  it('carries all 31 clips at 60 fps on every bone, including every finger, matching the clip manifest', () => {
    const anims = g.animations! as { name: string; channels: { target?: { node?: number } }[] }[]
    expect(anims).toHaveLength(31)
    expect(anims.map((a) => a.name).sort()).toEqual(DRIVER_CLIPS.map((c) => c.clip).sort())
    const bones = g.skins![0].joints.length
    const fingerNodes = new Set(g.nodes.map((n, i) => /Hand(Thumb|Index|Middle|Ring|Pinky)/.test(n.name ?? '') ? i : -1).filter((i) => i >= 0))
    expect(fingerNodes.size).toBeGreaterThanOrEqual(40)
    for (const a of anims) {
      expect(a.channels.length, a.name).toBe(bones * 3)
      const keyed = new Set(a.channels.map((c) => c.target?.node))
      for (const node of fingerNodes) expect(keyed.has(node), a.name + ' finger ' + g.nodes[node].name).toBe(true)
    }
  })
  it('splits hands, feet and the suited body into Slot_ meshes, and has the HelmetMount', () => {
    const meshes = new Set(g.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name))
    for (const m of ['Slot_gloves', 'Slot_boots', 'Slot_suit', 'DriverBody']) expect(meshes.has(m), m).toBe(true)
    expect(names.has('HelmetMount')).toBe(true)
  })
})

describe('gear: every piece is a fitted 3D model on the same skeleton', () => {
  const driverJoints = (() => { const g = glb(join(A, 'drivers3d', defaultDriverModel().file)); return new Set(g.skins![0].joints.map((j) => g.nodes[j].name)) })()
  it('the shop sells only racewear with its own 3D model, bundled with a still', () => {
    for (const w of RACEWEAR) {
      expect(w.model, w.id).toBeTruthy(); expect(w.still, w.id).toBeTruthy(); expect(w.blurb, w.id).toBeTruthy()
      expect(parseAttireFile(w.model!)!.slot).toBe(w.slot)
      expect(readdirSync(join(A, 'attire3d'))).toContain(w.model)
      expect(readdirSync(join(A, 'attire'))).toContain(w.still)
    }
    for (const id of RETIRED_FLAT_ATTIRE_IDS) expect(RACEWEAR.some((w) => w.id === id), id).toBe(false)
    expect(RACEWEAR.some((w) => w.unlock)).toBe(false)
    for (const u of UNLOCKS.filter((x) => x.kind === 'racewear')) expect(RACEWEAR.some((w) => w.id === u.grants), u.id).toBe(true)
  })
  it('the new pieces: four overalls, purple Sparco boots and the strapped gloves, with prices', () => {
    for (const id of ['s-purple-sparco', 's-sparco-black', 's-yokohama-teal', 's-martini-gt', 'b-purple-sparco', 'g-ferrari']) {
      const w = RACEWEAR.find((x) => x.id === id)!
      expect(w, id).toBeTruthy(); expect(w.price).toBeGreaterThan(0); expect(w.name).toMatch(/ — /)
    }
  })
  it('each attire GLB is a skinned piece whose bones all exist on the driver', () => {
    for (const w of RACEWEAR) {
      const g = glb(join(A, 'attire3d', w.model!))
      // v1.5.12 scans stay uncompressed (no meshopt / Draco). Older shells may still be meshopt.
      expect(g.extensionsUsed ?? [], w.model).not.toEqual(expect.arrayContaining(['KHR_draco_mesh_compression']))
      expect(g.skins?.length, w.model).toBeGreaterThan(0)
      expect(g.animations ?? []).toHaveLength(0)
      for (const s of g.skins!) for (const j of s.joints) expect(driverJoints.has(g.nodes[j].name), w.model + ' ' + g.nodes[j].name).toBe(true)
    }
  })
  it('every helmet has a fit on the new head', () => {
    for (const h of HELMET_LIVERIES) {
      const f = HELMET_FIT[h.key]
      expect(f, h.key).toBeTruthy(); expect(f.scale).toBeGreaterThan(0.05); expect(f.scale).toBeLessThan(0.3); expect(f.rotationY).toBeCloseTo(Math.PI)
    }
  })
})

describe('mix and match across all four slots', () => {
  it('helmets, overalls, gloves and boots are bought and equipped independently', () => {
    let st = licensed(rich())
    st = buyWear(st, 's-purple-sparco'); st = buyWear(st, 'g-ferrari'); st = buyWear(st, 'b-purple-sparco'); st = buyHelmet(st, 'hl-claw')
    expect(st.avatar).toMatchObject({ suit: 's-purple-sparco', gloves: 'g-ferrari', boots: 'b-purple-sparco' }); expect(st.helmets.equipped).toBe('hl-claw')
    st = equip(st, 'suit', STARTER_KIT.suit)
    expect(st.avatar).toMatchObject({ suit: 's-white-suit', gloves: 'g-ferrari', boots: 'b-purple-sparco' })
    st = buyHelmet(st, 'hl-rookie'); st = equipHelmet(st, 'hl-rookie'); expect(st.avatar.gloves).toBe('g-ferrari')
    expect(attireFor(st.avatar)).toEqual({ suit: 'suit_white-suit.glb', gloves: 'gloves_ferrari-red.glb', boots: 'boots_purple-sparco.glb' })
    expect(verifyLedger(st).ok).toBe(true)
  })
  it('every overall × gloves × boots combination resolves to three distinct pieces', () => {
    const by = (s: string) => RACEWEAR.filter((w) => w.slot === s)
    let n = 0
    for (const s of by('suit')) for (const g of by('gloves')) for (const b of by('boots')) { const a = attireFor({ suit: s.id, gloves: g.id, boots: b.id }); expect(Object.keys(a)).toHaveLength(3); n++ }
    expect(n).toBe(by('suit').length * by('gloves').length * by('boots').length)
  })
  it('worn gloves/boots/suit hide the body underneath; Helmet On/Off', () => {
    expect(slotVisibility({ gloves: true, boots: true })).toMatchObject({ Slot_gloves: false, Slot_boots: false, Slot_suit: true })
    expect(slotVisibility({ suit: true })).toMatchObject({ Slot_suit: false, Slot_gloves: true })
    expect(helmetShown('hl-claw', true)).toBe(true); expect(helmetShown('hl-claw', false)).toBe(false); expect(helmetShown(null, true)).toBe(false)
  })
  it('purchases persist through a save round trip; the starter kit is owned and worn by default', () => {
    const fresh = emptyCareer()
    expect(fresh.avatar).toMatchObject({ suit: STARTER_KIT.suit, gloves: '', boots: '' })
    expect(fresh.helmets).toEqual({ owned: [STARTER_KIT.helmet], equipped: STARTER_KIT.helmet })
    expect(fresh.wardrobe).toEqual(expect.arrayContaining([STARTER_KIT.suit]))
    let st = buyEmote(buyWear(licensed(rich()), 's-martini-gt'), 'Backflip_Jump')
    st = { ...st, helmetOff: true }
    const back = migrateCareer(JSON.parse(JSON.stringify(st)))
    expect(back.wardrobe).toContain('s-martini-gt'); expect(back.avatar.suit).toBe('s-martini-gt'); expect(back.emotes).toEqual(['Backflip_Jump']); expect(back.helmetOff).toBe(true)
  })
  it('old saves: paid flat racewear refunded once (idempotent), slots fall back to the starter kit', () => {
    const old = { ...rich(), wardrobe: ['s-basic', 's-gold', 'g-red', 'b-veteran'], avatar: { skin: '#e0b394', suit: 's-gold', gloves: 'g-red', boots: 'b-veteran', number: 7 } }
    const a = migrateCareer(JSON.parse(JSON.stringify(old)))
    expect(a.credits).toBe(old.credits + 4200 + 450)
    expect(a.avatar).toMatchObject({ suit: STARTER_KIT.suit, gloves: '', boots: '' })
    expect(a.helmets.equipped).toBe(STARTER_KIT.helmet)
    const b = migrateCareer(JSON.parse(JSON.stringify(a)))
    expect(b.credits).toBe(a.credits); expect(verifyLedger(b).ok).toBe(true)
  })
})

describe('animations: idles, base pack and Emotes', () => {
  it('31 clips: 3 idles, 5 base, 23 emotes', () => {
    expect(DRIVER_CLIPS).toHaveLength(31)
    expect(IDLE_CLIPS.sort()).toEqual(['Alert', 'Idle', 'Long_Breathe_and_Look_Around'])
    expect(BASE_PACK).toHaveLength(5)
    expect(BASE_PACK.sort()).toEqual(['Big_Heart_Gesture', 'Big_Wave_Hello', 'Cheer_with_Both_Hands_Up', 'Victory_Fist_Pump', 'Wave_One_Hand'])
    expect(EMOTES).toHaveLength(23)
    for (const i of IDLE_CLIPS) expect(BASE_PACK).not.toContain(i)
    for (const e of EMOTES) { expect(e.price, e.clip).toBeGreaterThan(0); expect(e.seconds).toBeGreaterThan(0.5) }
  })
  it('idles are all unlocked and cycle in order, wrapping, one full loop each', () => {
    for (const i of IDLE_CLIPS) expect(clipUnlocked(i)).toBe(true)
    const seen = [nextIdle(null)]; for (let k = 0; k < 3; k++) seen.push(nextIdle(seen[seen.length - 1]))
    expect(new Set(seen.slice(0, 3)).size).toBe(3); expect(seen[3]).toBe(seen[0])
    for (const i of IDLE_CLIPS) expect(idleHold(i)).toBeGreaterThanOrEqual(6)
  })
  it('only the base pack is playable on a new career; emotes unlock when bought', () => {
    expect(playableClips([]).map((c) => c.clip).sort()).toEqual([...BASE_PACK].sort())
    expect(clipUnlocked('Backflip_Jump', [])).toBe(false)
    expect(playableClips(['Backflip_Jump']).map((c) => c.clip)).toContain('Backflip_Jump')
  })
  it('buyEmote charges through the ledger, refuses a second purchase, and needs the credits', () => {
    const st0 = rich()
    const e = EMOTES[0]
    const st1 = buyEmote(st0, e.clip)
    expect(st1.credits).toBe(st0.credits - e.price)
    expect(st1.ledger[st1.ledger.length - 1]).toMatchObject({ kind: 'emote', amount: -e.price, ref: 'emote:' + e.clip })
    expect(() => buyEmote(st1, e.clip)).toThrow(/already own/)
    expect(() => buyEmote({ ...st0, credits: 0 }, EMOTES[1].clip)).toThrow(/Not enough credits/)
    expect(() => buyEmote(st0, 'Idle')).toThrow(/Unknown emote/)
    let all = st0; for (const x of EMOTES) all = buyEmote(all, x.clip)
    expect(all.emotes).toHaveLength(23); expect(verifyLedger(all).ok).toBe(true)
    expect(playableClips(all.emotes).length).toBe(28)
  })
})

describe('only the Apex driver body ships', () => {
  it('a save on the White Suit or Renault body moves to apex-driver and refunds the Renault suit', () => {
    const raw = emptyCareer()
    raw.version = 3
    raw.driverModel = 'renault-blue'
    raw.credits = 0
    raw.wardrobe = ['s-white-suit', 's-renault-blue']
    raw.avatar = { ...raw.avatar, suit: 's-renault-blue' }
    raw.ledger = []
    const st = migrateCareer(raw)
    expect(st.driverModel).toBe('apex-driver')
    expect(st.wardrobe).not.toContain('s-renault-blue')
    expect(st.avatar.suit).toBe('s-white-suit')
    expect(st.credits).toBe(3200)
    expect(st.ledger.some((e) => e.ref === 'attire-refund:s-renault-blue' && e.amount === 3200)).toBe(true)
    expect(st.news.some((n) => n.text.includes('Apex driver'))).toBe(true)
    expect(verifyLedger(st).ok).toBe(true)
    expect(readdirSync(join(A, 'drivers3d')).filter((f) => f.endsWith('.glb'))).toEqual(['driver_158.glb'])
    expect(RACEWEAR.some((w) => w.driver || w.id.includes('renault'))).toBe(false)
  })
})
