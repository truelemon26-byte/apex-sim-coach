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
  it('v1.5.8: one default driver (the finger-rigged Meshy driver), swapping it is still one constant', () => {
    expect(DRIVER_MODELS).toHaveLength(1)
    expect(defaultDriverModel().id).toBe(DEFAULT_DRIVER_MODEL_ID)
    expect(driverModelById('white-suit')).toBeUndefined()
    expect(defaultDriverModel().credit).toMatch(/Liam Gate in Meshy/)
  })
})

describe('Renault driver unlock (Legends challenge)', () => {
  it('complete = a recorded lap within 107 % of the record; slower, missing or no-record never counts', () => {
    expect(LEGEND_COMPLETE_WITHIN).toBe(1.07)
    expect(legendTarget(78.556)).toBeCloseTo(84.055, 3)
    expect(legendCompleted(78.556, 84.05)).toBe(true)
    expect(legendCompleted(78.556, 84.06)).toBe(false)
    expect(legendCompleted(78.556, null)).toBe(false)
    expect(legendCompleted(null, 60)).toBe(false)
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
  it('the Meshy helmet sits in the livery ladder with a credit', () => {
    const h = HELMET_LIVERIES.find((x) => x.id === 'hl-iridium')!
    expect(h.credit).toMatch(/Liam Gate in Meshy/); expect(h.price).toBe(6500); expect(h.rule).toEqual({ kind: 'licence', grade: 3 })
  })
})
