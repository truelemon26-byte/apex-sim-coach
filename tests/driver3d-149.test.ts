// v1.4.9: Liam's Meshy driver models + modular attire. Manifest, one-file default swap, Legends unlock, animation
// policy (reduced motion = static), bone-name binding, attire file naming, slot visibility, racewear recolours, assets.
import { existsSync, readFileSync, readdirSync, statSync } from 'fs'
import { join } from 'path'
import { describe, expect, it } from 'vitest'
import {
  ATTIRE_SLOTS, DEFAULT_DRIVER_MODEL_ID, DRIVER_MODELS, HELMET_LIVERIES, HELMET_MOUNT_NODE, KIT_RECOLOUR, LEGEND_COMPLETE_WITHIN, RACEWEAR, RENAULT_LEGEND_CARD,
  activeDriverModel, boneKey, clipFor, defaultDriverModel, driverModelById, driverMotion, driverUnlockStatus, kitColours, legendCompleted, legendTarget, matchBones, parseAttireFile, slotMeshName, slotVisibility,
  type LegendLookup
} from '../src/shared/career'
import { LEGENDS } from '../src/shared/legends'

const root = join(__dirname, '..')
const dDir = join(root, 'src', 'renderer', 'src', 'assets', 'drivers3d')
const aDir = join(root, 'src', 'renderer', 'src', 'assets', 'attire3d')
const glbJson = (p: string) => { const b = readFileSync(p); expect(b.toString('ascii', 0, 4)).toBe('glTF'); expect(b.readUInt32LE(8)).toBe(b.length); return JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))) as { extensionsUsed?: string[]; nodes: { name?: string; mesh?: number; skin?: number }[]; skins?: { joints: number[] }[]; animations?: { name: string }[]; images?: { mimeType?: string }[]; meshes: unknown[] } }
const lookup = (best: Record<string, number | null> = {}): LegendLookup => {
  const byId = new Map(LEGENDS.cards.map((c) => [c.id, c]))
  return { recordFor: (id) => byId.get(id)?.record?.seconds ?? null, bestFor: (id) => best[id] ?? null, cardIds: LEGENDS.cards.filter((c) => c.record).map((c) => c.id), nameFor: (id) => `${byId.get(id)?.venueName} — ${byId.get(id)?.layoutName}` }
}

describe('driver model manifest', () => {
  it('the default is the white-suit driver and swapping it is one constant', () => {
    expect(DEFAULT_DRIVER_MODEL_ID).toBe('white-suit')
    expect(defaultDriverModel().id).toBe(DEFAULT_DRIVER_MODEL_ID)
    expect(defaultDriverModel().unlock.kind).toBe('default')
    const src = readFileSync(join(root, 'src', 'shared', 'career', 'driver3d.ts'), 'utf8')
    expect(src.match(/export const DEFAULT_DRIVER_MODEL_ID/g)).toHaveLength(1)
    expect(src).toMatch(/ONE-FILE CHANGE/)
  })
  it('both models credit Liam\'s Meshy work; the Renault one flags its real sponsor marks', () => {
    for (const d of DRIVER_MODELS) expect(d.credit).toMatch(/Liam Gate in Meshy/)
    expect(driverModelById('renault-blue')!.credit).toMatch(/sponsor marks; personal use only/)
  })
  it('every model ships a meshopt GLB (mixamorig skeleton, Slot_ meshes, HelmetMount, its clips) plus a still and a recolour mask', () => {
    for (const d of DRIVER_MODELS) {
      const p = join(dDir, d.file); expect(existsSync(p), d.file).toBe(true)
      expect(statSync(p).size).toBeLessThan(2_000_000)
      const j = glbJson(p)
      expect(j.extensionsUsed).toContain('EXT_meshopt_compression')
      const names = j.nodes.map((n) => n.name ?? '')
      for (const s of ATTIRE_SLOTS) expect(names, `${d.file} ${s}`).toContain(slotMeshName(s))
      expect(names).toContain(HELMET_MOUNT_NODE); expect(names).toContain('Slot_helmet_under')
      expect(names.filter((n) => n.startsWith('mixamorig:')).length).toBe(52)
      for (const b of ['mixamorig:Hips', 'mixamorig:Head', 'mixamorig:LeftHand', 'mixamorig:RightFoot']) expect(names).toContain(b)
      expect(j.animations!.map((a) => a.name).sort()).toEqual(Object.values(d.clips).filter((v, i, a) => a.indexOf(v) === i).sort())
      expect(j.images!.every((i) => i.mimeType === 'image/webp')).toBe(true)
      for (const f of [d.still, d.recolourMask]) { expect(existsSync(join(dDir, f)), f).toBe(true); expect(statSync(join(dDir, f)).size).toBeLessThan(300_000) }
      expect(d.stats.triangles).toBeLessThan(30_000)
    }
  })
})

describe('Renault driver unlock (Legends challenge)', () => {
  it('ties to the Oulton Park Island card, whose verified record is a Formula Renault 2.0 lap', () => {
    const card = LEGENDS.cards.find((c) => c.id === RENAULT_LEGEND_CARD)!
    expect(card).toBeTruthy()
    expect(card.record!.class).toBe('Formula Renault 2.0')
    expect(driverModelById('renault-blue')!.unlock).toEqual({ kind: 'legend-card', cardId: RENAULT_LEGEND_CARD, within: 1.07 })
  })
  it('complete = a recorded lap within 107 % of the record; slower, missing or no-record never counts', () => {
    expect(LEGEND_COMPLETE_WITHIN).toBe(1.07)
    expect(legendTarget(78.556)).toBeCloseTo(84.055, 3)
    expect(legendCompleted(78.556, 84.05)).toBe(true)
    expect(legendCompleted(78.556, 84.06)).toBe(false)
    expect(legendCompleted(78.556, null)).toBe(false)
    expect(legendCompleted(null, 60)).toBe(false)
  })
  it('locked status gives a precise hint and the card to link to; unlocked once the lap exists', () => {
    const def = driverModelById('renault-blue')!
    const locked = driverUnlockStatus(def, lookup())
    expect(locked.unlocked).toBe(false); expect(locked.cardId).toBe(RENAULT_LEGEND_CARD)
    expect(locked.hint).toMatch(/Oulton Park — Island Circuit: a recorded lap of 1:24\.055 or quicker \(within 7 % of the record 1:18\.556\) · no lap recorded there yet/)
    const near = driverUnlockStatus(def, lookup({ [RENAULT_LEGEND_CARD]: 85.2 }))
    expect(near.unlocked).toBe(false); expect(near.hint).toMatch(/your best 1:25\.200/)
    expect(driverUnlockStatus(def, lookup({ [RENAULT_LEGEND_CARD]: 83.9 })).unlocked).toBe(true)
    expect(driverUnlockStatus(defaultDriverModel(), lookup()).unlocked).toBe(true)
  })
  it('a saved pick that is locked or unknown falls back to the default', () => {
    expect(activeDriverModel('renault-blue', (d) => d.unlock.kind === 'default').id).toBe('white-suit')
    expect(activeDriverModel('renault-blue', () => true).id).toBe('renault-blue')
    expect(activeDriverModel('nope', () => true).id).toBe('white-suit')
    expect(activeDriverModel(undefined, () => true).id).toBe('white-suit')
  })
})

describe('animation policy', () => {
  it('reduced motion: nothing autoplays, no camera drift', () => {
    for (const m of ['idle', 'greet', 'celebrate', 'victory'] as const) expect(driverMotion(true, m)).toEqual({ autoplay: false, oneShot: null, loop: null, autoRotate: false, crossFade: 0 })
  })
  it('otherwise a one-shot moment that settles into the idle loop', () => {
    expect(driverMotion(false, 'greet')).toMatchObject({ autoplay: true, oneShot: 'greet', loop: 'idle' })
    expect(driverMotion(false, 'idle')).toMatchObject({ autoplay: true, oneShot: null, loop: 'idle' })
  })
  it('missing clips fall back (Renault has no victory clip → celebrate)', () => {
    const r = driverModelById('renault-blue')!, w = driverModelById('white-suit')!
    expect(clipFor(r, 'victory')).toBe('Celebrate'); expect(clipFor(w, 'victory')).toBe('Victory')
    expect(clipFor({ clips: { idle: 'Idle' } }, 'celebrate')).toBe('Idle'); expect(clipFor({ clips: {} }, 'idle')).toBeNull()
    expect(w.sourceClips).toEqual({ idle: 'Long_Breathe_and_Look_Around', greet: 'Wave_One_Hand', celebrate: 'Cheer_with_Both_Hands_Up', victory: 'Victory_Fist_Pump' })
  })
})

describe('modular attire', () => {
  it('bone names bind across Mixamo, three.js-sanitised and prefixed forms', () => {
    for (const n of ['mixamorig:LeftHand', 'mixamorigLeftHand', 'mixamorig1:LeftHand', 'Armature|mixamorig:LeftHand', 'LeftHand']) expect(boneKey(n)).toBe('lefthand')
    const { map, report } = matchBones(['mixamorig:Hips', 'mixamorig:Head', 'mixamorig:Tail'], ['mixamorigHead', 'mixamorigHips'])
    expect(map).toEqual([1, 0, -1]); expect(report).toEqual({ matched: 2, missing: ['mixamorig:Tail'] })
  })
  it('attire files are <slot>_<name>.glb; anything else is ignored', () => {
    expect(parseAttireFile('assets/attire3d/gloves_carbon-black.glb')).toEqual({ slot: 'gloves', id: 'gloves:carbon-black', name: 'Carbon Black' })
    expect(parseAttireFile('C:\\x\\Suit_Rain.glb')).toEqual({ slot: 'suit', id: 'suit:rain', name: 'Rain' })
    for (const bad of ['gloves.glb', 'hat_red.glb', 'suit_red.fbx', 'suit_.glb', 'suit_red blue.glb']) expect(parseAttireFile(bad), bad).toBeNull()
  })
  it('a worn piece hides that slot\'s baked mesh; a swapped helmet shows the balaclava/collar filler', () => {
    expect(slotVisibility({})).toEqual({ Slot_helmet: true, Slot_suit: true, Slot_gloves: true, Slot_boots: true, Slot_helmet_under: false })
    expect(slotVisibility({ helmet: true, gloves: true })).toEqual({ Slot_helmet: false, Slot_suit: true, Slot_gloves: false, Slot_boots: true, Slot_helmet_under: true })
  })
  it('bundled attire pieces are skinned GLBs on the same 52-bone skeleton, one slot mesh each, no animation', () => {
    const files = readdirSync(aDir).filter((f) => f.endsWith('.glb'))
    expect(files.length).toBe(11) // 6 split from the two drivers + 5 race-attire baseline pieces
    for (const f of files) {
      const a = parseAttireFile(f)!; expect(a, f).not.toBeNull()
      const j = glbJson(join(aDir, f))
      expect(j.skins![0]!.joints.length).toBe(52)
      expect(j.nodes.filter((n) => n.mesh !== undefined).map((n) => n.name)).toEqual([slotMeshName(a.slot)])
      expect(j.animations ?? []).toHaveLength(0)
      expect(statSync(join(aDir, f)).size).toBeLessThan(700_000)
    }
  })
  it('racewear recolours: every catalogue item has an entry; the free starter kit keeps the model\'s own look', () => {
    for (const w of RACEWEAR) expect(KIT_RECOLOUR, w.id).toHaveProperty(w.id)
    expect(kitColours({ suit: 's-basic', gloves: 'g-basic', boots: 'b-basic' })).toEqual({ suit: null, gloves: null, boots: null })
    expect(kitColours({ suit: 's-red' }).suit![0]).toMatch(/^#[0-9a-f]{6}$/)
    for (const v of Object.values(KIT_RECOLOUR)) if (v) for (const c of v) if (c) expect(c).toMatch(/^#[0-9a-f]{6}$/)
  })
  it('the Meshy helmet sits in the livery ladder with a credit', () => {
    const h = HELMET_LIVERIES.find((x) => x.id === 'hl-iridium')!
    expect(h.credit).toMatch(/Liam Gate in Meshy/); expect(h.price).toBe(6500); expect(h.rule).toEqual({ kind: 'licence', grade: 3 })
  })
})
