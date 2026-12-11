// v1.4.9 3D driver models (Meshy, Mixamo-rigged, made by Liam) and modular attire: pure logic, no three.js import,
// so it's unit-tested without WebGL. The viewer (components/career/DriverViewer.tsx) does the rendering.
//
// ─── SWAPPING THE DEFAULT DRIVER IS A ONE-FILE CHANGE ─────────────────────────────────────────────────────────────
// Change DEFAULT_DRIVER_MODEL_ID below to another entry in DRIVER_MODELS (or add a new entry pointing at a new GLB in
// src/renderer/src/assets/drivers3d/ and make it the default). Nothing else needs touching: the career hub, the
// driver card, Driver & kit, the model picker and the unlock logic all read from this file. See docs/MESHY-ATTIRE-GUIDE.md.
import { wearById, type WearSlot } from './catalog'

export type DriverModelId = 'white-suit' | 'renault-blue'
export type DriverMoment = 'idle' | 'greet' | 'celebrate' | 'victory'
/** How a driver model is earned. 'legend-card': a recorded (non-demo) lap on that Legends card within `within` × the verified record. */
export type DriverUnlock = { kind: 'default' } | { kind: 'legend-card'; cardId: string; within: number } | { kind: 'any-legend'; within: number }
/** Per-slot luminance references (linear light) for the recolour shader: [main, panel, accent]. Measured from the model's own texture. */
export type RecolourRefs = Record<WearSlot, [number, number, number]>
export interface DriverModelDef {
  id: DriverModelId
  name: string
  blurb: string
  /** GLB in src/renderer/src/assets/drivers3d/ (meshopt + webp, mixamorig skeleton, Slot_<slot> meshes, HelmetMount node). */
  file: string
  /** Still render (webp) shown until the 3D model loads, without WebGL, and on the career hub. */
  still: string
  /** RGB recolour mask (R = main, G = panel, B = accent) for the suit/gloves/boots islands of this model's texture. */
  recolourMask: string
  refs: RecolourRefs
  /** Clip names inside the GLB for each moment (missing moments fall back: victory → celebrate → greet → idle). */
  clips: Partial<Record<DriverMoment, string>>
  /** Clip length in seconds (from the converted GLB), for tests and the reveal timing. */
  clipSeconds: Partial<Record<DriverMoment, number>>
  /** Source clip names in Liam's Meshy export, for the credits/notes. */
  sourceClips: Partial<Record<DriverMoment, string>>
  unlock: DriverUnlock
  credit: string
  stats: { triangles: number; kb: number }
}

/** The Legends card tied to the Renault driver: Oulton Park Island Circuit, whose verified race lap record was set in a
 *  Formula Renault 2.0 car (the only Renault-related record in the Legends data; see legends.json). */
export const RENAULT_LEGEND_CARD = 'oulton-island-circuit-2003-present'
/** "Completing" a Legends challenge = a recorded lap within 107 % of the verified record (the yardstick of F1's 107 % rule). */
export const LEGEND_COMPLETE_WITHIN = 1.07

export const DRIVER_MODELS: DriverModelDef[] = [
  {
    id: 'white-suit', name: 'Racing driver — white suit', blurb: 'White, black and red race suit with a matching helmet. Your starting driver.',
    file: 'driver_white.glb', still: 'driver_white.webp', recolourMask: 'recolour_white.webp',
    refs: { suit: [0.86316, 0.00273, 0.09043], gloves: [0.0028, 0.02315, 0.05562], boots: [0.00295, 0.05639, 0.0781] },
    clips: { idle: 'Idle', greet: 'Greet', celebrate: 'Celebrate', victory: 'Victory' },
    clipSeconds: { idle: 11.28, greet: 4.12, celebrate: 1.88, victory: 1.52 },
    sourceClips: { idle: 'Long_Breathe_and_Look_Around', greet: 'Wave_One_Hand', celebrate: 'Cheer_with_Both_Hands_Up', victory: 'Victory_Fist_Pump' },
    unlock: { kind: 'default' },
    credit: 'Racing Driver In White Suit — 3D model made by Liam Gate in Meshy (Mixamo rig and animations via Meshy).',
    stats: { triangles: 24808, kb: 1355 }
  },
  {
    id: 'renault-blue', name: 'Blue Renault racer', blurb: 'Light-blue and yellow mid-2000s Renault F1-style overalls and helmet.',
    file: 'driver_renault.glb', still: 'driver_renault.webp', recolourMask: 'recolour_renault.webp',
    refs: { suit: [0.25989, 0.02063, 0.68971], gloves: [0.47563, 0.0141, 0.5], boots: [0.1248, 0.03528, 0.5] },
    clips: { idle: 'Idle', greet: 'Greet', celebrate: 'Celebrate' },
    clipSeconds: { idle: 4.02, greet: 5.35, celebrate: 1.88 },
    sourceClips: { idle: 'Idle', greet: 'Big_Wave_Hello', celebrate: 'Cheer_with_Both_Hands_Up' },
    unlock: { kind: 'legend-card', cardId: RENAULT_LEGEND_CARD, within: LEGEND_COMPLETE_WITHIN },
    credit: 'Blue Renault Racer — 3D model made by Liam Gate in Meshy (Mixamo rig and animations via Meshy). The suit texture carries real sponsor marks; personal use only.',
    stats: { triangles: 10808, kb: 1398 }
  }
]

/** ← THE ONE LINE TO CHANGE to swap the default career driver. */
export const DEFAULT_DRIVER_MODEL_ID: DriverModelId = 'white-suit'

export const driverModelById = (id: string | undefined | null) => DRIVER_MODELS.find((m) => m.id === id)
export const defaultDriverModel = (): DriverModelDef => driverModelById(DEFAULT_DRIVER_MODEL_ID) ?? DRIVER_MODELS[0]

// ─── unlocks ────────────────────────────────────────────────────────────────────────────────────────────────────────
export interface LegendLookup {
  /** Verified record seconds for a card (null if the card has no verified record). */
  recordFor: (cardId: string) => number | null
  /** Liam's best recorded (non-demo) lap on a card, seconds, or null. */
  bestFor: (cardId: string) => number | null
  /** Every card id (for 'any-legend'). */
  cardIds: string[]
  /** Display name for a card ("Oulton Park — Island Circuit"). */
  nameFor: (cardId: string) => string
}
export interface DriverUnlockStatus { unlocked: boolean; hint: string; cardId?: string; target?: number; best?: number | null }
export const legendTarget = (record: number, within = LEGEND_COMPLETE_WITHIN) => Math.round(record * within * 1000) / 1000
export function legendCompleted(record: number | null, best: number | null | undefined, within = LEGEND_COMPLETE_WITHIN): boolean {
  return record != null && record > 0 && best != null && best > 0 && best <= legendTarget(record, within)
}
const fmt = (t: number) => { const m = Math.floor(t / 60); const s = t - m * 60; return `${m}:${s.toFixed(3).padStart(6, '0')}` }
export function driverUnlockStatus(def: DriverModelDef, L: LegendLookup): DriverUnlockStatus {
  const u = def.unlock
  if (u.kind === 'default') return { unlocked: true, hint: 'Starting driver' }
  if (u.kind === 'legend-card') {
    const rec = L.recordFor(u.cardId); const best = L.bestFor(u.cardId); const name = L.nameFor(u.cardId)
    if (rec == null) return { unlocked: false, cardId: u.cardId, best, hint: `Legends challenge: ${name} (no verified record, so it can’t be completed yet)` }
    const target = legendTarget(rec, u.within)
    const unlocked = legendCompleted(rec, best, u.within)
    return { unlocked, cardId: u.cardId, target, best, hint: unlocked ? `Unlocked — Legends challenge at ${name} completed` : `Complete the Legends challenge at ${name}: a recorded lap of ${fmt(target)} or quicker (within ${Math.round((u.within - 1) * 100)} % of the record ${fmt(rec)})${best ? ` · your best ${fmt(best)}` : ' · no lap recorded there yet'}` }
  }
  const done = L.cardIds.find((id) => legendCompleted(L.recordFor(id), L.bestFor(id), u.within))
  return { unlocked: !!done, cardId: done, hint: done ? `Unlocked — Legends challenge at ${L.nameFor(done)} completed` : `Complete any Legends challenge: a recorded lap within ${Math.round((u.within - 1) * 100)} % of a verified record` }
}
/** The model actually shown: the saved pick if it's known and unlocked, otherwise the default. */
export function activeDriverModel(picked: string | undefined | null, isUnlocked: (d: DriverModelDef) => boolean): DriverModelDef {
  const d = driverModelById(picked)
  return d && isUnlocked(d) ? d : defaultDriverModel()
}

// ─── animation ──────────────────────────────────────────────────────────────────────────────────────────────────────
const FALLBACK: Record<DriverMoment, DriverMoment[]> = { victory: ['victory', 'celebrate', 'greet', 'idle'], celebrate: ['celebrate', 'greet', 'idle'], greet: ['greet', 'idle'], idle: ['idle'] }
export function clipFor(def: Pick<DriverModelDef, 'clips'>, moment: DriverMoment): string | null {
  for (const m of FALLBACK[moment]) if (def.clips[m]) return def.clips[m]!
  return null
}
/** What the viewer plays. Reduced motion: no autoplay at all — the idle clip's first frame as a static pose, no camera drift.
 *  Otherwise a one-shot moment (greet on reveal, celebrate on unlock, victory after a win) that then settles into the idle loop. */
export function driverMotion(reduce: boolean, moment: DriverMoment): { autoplay: boolean; oneShot: DriverMoment | null; loop: 'idle' | null; autoRotate: boolean; crossFade: number } {
  if (reduce) return { autoplay: false, oneShot: null, loop: null, autoRotate: false, crossFade: 0 }
  return { autoplay: true, oneShot: moment === 'idle' ? null : moment, loop: 'idle', autoRotate: false, crossFade: 0.45 }
}
export const DRIVER_CAMERA = { fov: 26, target: [0, 0.98, 0] as [number, number, number], distance: 4.6, minDistance: 1.6, maxDistance: 6.5, minPolar: Math.PI * 0.2, maxPolar: Math.PI * 0.58, damping: 0.08 } as const

// ─── modular attire ─────────────────────────────────────────────────────────────────────────────────────────────────
export type AttireSlot = 'helmet' | WearSlot
export const ATTIRE_SLOTS: AttireSlot[] = ['helmet', 'suit', 'gloves', 'boots']
/** Mesh names inside a driver GLB: the model's own (baked) kit split into one mesh per slot, plus the filler under a swapped helmet. */
export const slotMeshName = (s: AttireSlot) => `Slot_${s}`
export const HELMET_UNDER_MESH = 'Slot_helmet_under'
export const HELMET_MOUNT_NODE = 'HelmetMount'
/** Bone names from Mixamo/Meshy ("mixamorig:LeftHand"), three.js's sanitised form ("mixamorigLeftHand") and other rigs'
 *  prefixes ("mixamorig1:", "Armature|") all reduce to the same key, so attire made on the same skeleton binds by name. */
export function boneKey(name: string): string {
  return name.replace(/^.*[|]/, '').replace(/^mixamorig\d*[:_]?/i, '').replace(/[^a-z0-9]/gi, '').toLowerCase()
}
export interface BindReport { matched: number; missing: string[] }
/** Match an attire item's bones to the base skeleton by name. Missing bones are reported (the item is skipped if any are missing). */
export function matchBones(itemBones: string[], baseBones: string[]): { map: number[]; report: BindReport } {
  const idx = new Map(baseBones.map((b, i) => [boneKey(b), i]))
  const map: number[] = []; const missing: string[] = []
  for (const b of itemBones) { const i = idx.get(boneKey(b)); if (i === undefined) { missing.push(b); map.push(-1) } else map.push(i) }
  return { map, report: { matched: itemBones.length - missing.length, missing } }
}
/** Bundled attire files are named <slot>_<name>.glb (e.g. gloves_carbon-black.glb). Anything else is ignored. */
export function parseAttireFile(path: string): { slot: AttireSlot; id: string; name: string } | null {
  const f = path.split(/[\\/]/).pop() ?? ''
  const m = /^(helmet|suit|gloves|boots)_([a-z0-9][a-z0-9-]*)\.glb$/i.exec(f)
  if (!m) return null
  const id = m[2].toLowerCase()
  return { slot: m[1].toLowerCase() as AttireSlot, id: `${m[1].toLowerCase()}:${id}`, name: id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') }
}
/** Which baked slot meshes to hide: every slot that has a replacement on. A swapped helmet also shows the balaclava/collar filler. */
export function slotVisibility(worn: Partial<Record<AttireSlot, boolean>>): Record<string, boolean> {
  const v: Record<string, boolean> = {}
  for (const s of ATTIRE_SLOTS) v[slotMeshName(s)] = !worn[s]
  v[HELMET_UNDER_MESH] = !!worn.helmet
  return v
}

/** Racewear colours on the driver model: [main, panel, accent] per catalogue item, applied by the recolour shader to that slot only.
 *  null = the model's own kit as Liam made it (the free starter items), so the default look is untouched. */
export const KIT_RECOLOUR: Record<string, [string, string, string | null] | null> = {
  's-basic': null, 'g-basic': null, 'b-basic': null,
  's-red': ['#d01f3c', '#4a0b16', '#14161c'], 's-cyan': ['#eef3f6', '#1fb6cf', '#22d3ee'], 's-gold': ['#e2b52a', '#15171c', '#15171c'], 's-podium': ['#c3c9d3', '#3a4150', '#15171c'],
  'g-red': ['#1c1e23', '#e0213f', null], 'g-white': ['#f1f2f3', '#22d3ee', null], 'g-clean': ['#f4f4f4', '#15171c', null],
  'b-red': ['#d81f3e', '#f2f2f2', null], 'b-gold': ['#eef0f2', '#1f9d55', null], 'b-veteran': ['#3b2a20', '#c9a227', null],
  // race-attire baseline 3D pieces: worn as their own mesh, so no recolour (they look as Liam made them)
  's-sodi': null, 's-white-team': null, 's-petronas': null, 's-navy-team': null, 'g-ferrari': null, 'g-white-suit': null, 'g-renault': null
}
/** Recolour masks for the race-attire baseline GLBs (assets/attire3d/masks/<file>.webp; R main, G panel, B accent) and the
 *  linear-luminance reference of each channel. Lets a kit colour from the Racewear shop recolour a swapped mesh too. */
export const ATTIRE_RECOLOUR: Record<string, { refs: [number, number, number] }> = {
  'suit_sodi-kart.glb': { refs: [0.00158, 0.30632, 0.98225] },
  'suit_white-team.glb': { refs: [0.98161, 0.19402, 0.55638] },
  'suit_petronas-works.glb': { refs: [0.00521, 0.0715, 0.78495] },
  'suit_navy-team.glb': { refs: [0.00534, 0.03125, 0.19824] },
  'gloves_ferrari-red.glb': { refs: [0.15613, 0.00182, 0.0331] }
}
export const attireMaskFile = (file: string) => file.replace(/\.glb$/, '.webp')
/** Which attire GLB each slot wears: a try-on choice first, else the equipped racewear item's own 3D piece (if it has one). */
export function attireFor(kit: Partial<Record<WearSlot, string>>, tryOn: Partial<Record<WearSlot, string>> = {}, modelOf: (id: string) => string | undefined = (id) => wearById(id)?.model): Partial<Record<WearSlot, string>> {
  const out: Partial<Record<WearSlot, string>> = {}
  for (const s of ['suit', 'gloves', 'boots'] as WearSlot[]) { const f = tryOn[s] ?? (kit[s] ? modelOf(kit[s]!) : undefined); if (f) out[s] = f }
  return out
}
export function kitColours(kit: Partial<Record<WearSlot, string>>): Record<WearSlot, [string, string, string | null] | null> {
  return { suit: KIT_RECOLOUR[kit.suit ?? ''] ?? null, gloves: KIT_RECOLOUR[kit.gloves ?? ''] ?? null, boots: KIT_RECOLOUR[kit.boots ?? ''] ?? null }
}
