// v1.4.9 3D driver models (Meshy, Mixamo-rigged, made by Liam) and modular attire: pure logic, no three.js import,
// so it's unit-tested without WebGL. The viewer (components/career/DriverViewer.tsx) does the rendering.
//
// ─── SWAPPING THE DEFAULT DRIVER IS A ONE-FILE CHANGE ─────────────────────────────────────────────────────────────
// Change DEFAULT_DRIVER_MODEL_ID below to another entry in DRIVER_MODELS (or add a new entry pointing at a new GLB in
// src/renderer/src/assets/drivers3d/ and make it the default). Nothing else needs touching: the career hub, the
// driver card, Driver & kit, the model picker and the unlock logic all read from this file. See docs/MESHY-ATTIRE-GUIDE.md.
import { wearById, type WearSlot } from './catalog'

export type DriverModelId = 'apex-driver'
export type DriverMoment = 'idle' | 'greet' | 'celebrate' | 'victory'
/** How a driver model (or a driver kit in the shop) is earned. 'legend-card': a recorded (non-demo) lap on that Legends card within "within" x the verified record. */
export type DriverUnlock = { kind: 'default' } | { kind: 'legend-card'; cardId: string; within: number } | { kind: 'any-legend'; within: number }
/** Per-slot luminance references (linear light) for the recolour shader: [main, panel, accent]. */
export type RecolourRefs = Record<WearSlot, [number, number, number]>
export interface DriverModelDef {
  id: DriverModelId
  name: string
  blurb: string
  /** GLB in src/renderer/src/assets/drivers3d/ (meshopt + webp, mixamorig skeleton with 10 rigged fingers, Slot_gloves/Slot_boots meshes, HelmetMount node). */
  file: string
  /** Still render (webp) shown until the 3D model loads, without WebGL, and on the career hub. */
  still: string
  /** Optional RGB recolour mask (R main, G panel, B accent); the 1.5.8 driver has none (its kit is all 3D pieces). */
  recolourMask?: string
  refs: RecolourRefs
  /** Clip names inside the GLB for each moment (missing moments fall back: victory, celebrate, greet, idle). */
  clips: Partial<Record<DriverMoment, string>>
  /** Clip length in seconds (from the exported GLB), for tests and the reveal timing. */
  clipSeconds: Partial<Record<DriverMoment, number>>
  /** Source clip names in Liam's Meshy export, for the credits/notes. */
  sourceClips: Partial<Record<DriverMoment, string>>
  unlock: DriverUnlock
  credit: string
  stats: { triangles: number; kb: number }
}

/** The Legends card tied to the Renault kit: Oulton Park Island Circuit, whose verified race lap record was set in a
 *  Formula Renault 2.0 car (the only Renault-related record in the Legends data; see legends.json). */
export const RENAULT_LEGEND_CARD = 'oulton-island-circuit-2003-present'
/** "Completing" a Legends challenge = a recorded lap within 107 % of the verified record (the yardstick of F1's 107 % rule). */
export const LEGEND_COMPLETE_WITHIN = 1.07

/** v1.5.8: one driver (Liam's Meshy male driver, 10-finger Blender rig) wearing any mix of 3D helmets, overalls, gloves and boots. */
export const DRIVER_MODELS: DriverModelDef[] = [
  {
    id: 'apex-driver', name: 'Apex driver', blurb: 'Your racing driver: fully rigged hands, every gear slot swappable, 31 motion-captured animations.',
    file: 'driver_158.glb', still: 'driver_158.webp',
    refs: { suit: [1, 1, 1], gloves: [1, 1, 1], boots: [1, 1, 1] },
    clips: { idle: 'Idle', greet: 'Wave_One_Hand', celebrate: 'Cheer_with_Both_Hands_Up', victory: 'Victory_Fist_Pump' },
    clipSeconds: { idle: 4.0, greet: 4.1, celebrate: 1.87, victory: 1.5 },
    sourceClips: { idle: 'Idle', greet: 'Wave_One_Hand', celebrate: 'Cheer_with_Both_Hands_Up', victory: 'Victory_Fist_Pump' },
    unlock: { kind: 'default' },
    credit: 'Racing driver: 3D model made by Liam Gate in Meshy (Mixamo rig, 60 fps animations via Meshy); finger rig, retargeting and gear fitting done in Blender.',
    stats: { triangles: 10000, kb: 22425 }
  }
]
/** No second body is sold. Older driver kits (White Suit body, Blue Renault racer) are not in the app. */
export const KIT_UNLOCKS: Record<string, DriverUnlock> = {}
export const KIT_NAMES: Record<string, string> = {}
/** Bodies that used to be selectable. A save that still names one is moved onto apex-driver. Price is what a purchase refunds. */
export const REMOVED_DRIVERS: { id: string; name: string; price: number }[] = [
  { id: 'white-suit', name: 'Racing Driver In White Suit', price: 0 },
  { id: 'renault-blue', name: 'Blue Renault Racer', price: 0 },
  { id: 'renault', name: 'Blue Renault Racer', price: 0 },
]

/** THE ONE LINE TO CHANGE to swap the default career driver. */
export const DEFAULT_DRIVER_MODEL_ID: DriverModelId = 'apex-driver'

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
export function driverUnlockStatus(def: Pick<DriverModelDef, 'unlock'>, L: LegendLookup): DriverUnlockStatus {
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
/** Unlock status of a driver kit (WearItem.driver), e.g. the Renault kit. Unknown kit = unlocked. */
export function kitUnlockStatus(kit: string, L: LegendLookup): DriverUnlockStatus {
  const u = KIT_UNLOCKS[kit]
  return u ? driverUnlockStatus({ unlock: u }, L) : { unlocked: true, hint: '' }
}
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
/** v1.5.8: no recolour-only racewear any more; every item is its own fitted 3D piece, worn as made. */
export const KIT_RECOLOUR: Record<string, [string, string, string | null] | null> = {}
export const ATTIRE_RECOLOUR: Record<string, { refs: [number, number, number] }> = {}
export const attireMaskFile = (file: string) => file.replace(/\.glb$/, '.webp')
/** Which attire GLB each slot wears: a try-on choice first, else the equipped racewear item's own 3D piece (if it has one). */
export function attireFor(kit: Partial<Record<WearSlot, string>>, tryOn: Partial<Record<WearSlot, string>> = {}, modelOf: (id: string) => string | undefined = (id) => wearById(id)?.model): Partial<Record<WearSlot, string>> {
  const out: Partial<Record<WearSlot, string>> = {}
  for (const s of ['suit', 'gloves', 'boots'] as WearSlot[]) { const f = tryOn[s] ?? (kit[s] ? modelOf(kit[s]!) : undefined); if (f) out[s] = f }
  return out
}
/** v1.5.10: the base model's own split torso (Slot_suit) shows collar/shoulder shards in close-ups and raised-arm emotes, so it is
 *  never shown whole any more: with no overall worn (nothing equipped, or the "driver's own kit" try-on) the driver wears the clean
 *  rebuilt starter overall (suit_white-suit.glb, built on the body's own welded, skinned surface). Slot_suit only supplies the neck. */
export function withCleanBaseSuit(a: Partial<Record<WearSlot, string>>): Partial<Record<WearSlot, string>> {
  return a.suit ? a : { ...a, suit: wearById('s-white-suit')?.model ?? 'suit_white-suit.glb' }
}
export function kitColours(kit: Partial<Record<WearSlot, string>>): Record<WearSlot, [string, string, string | null] | null> {
  return { suit: KIT_RECOLOUR[kit.suit ?? ''] ?? null, gloves: KIT_RECOLOUR[kit.gloves ?? ''] ?? null, boots: KIT_RECOLOUR[kit.boots ?? ''] ?? null }
}

// ─── v1.5.8 animations: idles (free, auto-cycle), base pack (5 free) and Emotes (sold in the shop) ─────────────────────
export type ClipKind = 'idle' | 'base' | 'emote'
export interface DriverClip { clip: string; name: string; kind: ClipKind; price: number; seconds: number; /** locomotion: the viewer strips the hips' horizontal travel so the driver stays on the spot */ inPlace?: true }
export const DRIVER_CLIPS: DriverClip[] = [
  { clip: 'Alert', name: 'Alert stance', kind: 'idle', price: 0, seconds: 4.0 },
  { clip: 'Idle', name: 'Idle stance', kind: 'idle', price: 0, seconds: 4.0 },
  { clip: 'Long_Breathe_and_Look_Around', name: 'Deep breath, look around', kind: 'idle', price: 0, seconds: 11.27 },
  { clip: 'Big_Heart_Gesture', name: 'Big heart', kind: 'base', price: 0, seconds: 6.17 },
  { clip: 'Big_Wave_Hello', name: 'Big hello wave', kind: 'base', price: 0, seconds: 5.33 },
  { clip: 'Cheer_with_Both_Hands_Up', name: 'Both hands up', kind: 'base', price: 0, seconds: 1.87 },
  { clip: 'Victory_Fist_Pump', name: 'Victory fist pump', kind: 'base', price: 0, seconds: 1.5 },
  { clip: 'Wave_One_Hand', name: 'One-hand wave', kind: 'base', price: 0, seconds: 4.1 },
  { clip: 'Agree_Gesture', name: 'Nod of approval', kind: 'emote', price: 600, seconds: 13.0 },
  { clip: 'All_Night_Dance', name: 'All-night dance', kind: 'emote', price: 2400, seconds: 8.17 },
  { clip: 'Archery_Shot', name: 'Archery shot', kind: 'emote', price: 1500, seconds: 5.0 },
  { clip: 'Arm_Circle_Shuffle', name: 'Arm-circle shuffle', kind: 'emote', price: 1800, seconds: 9.67 },
  { clip: 'Backflip_Jump', name: 'Backflip', kind: 'emote', price: 3000, seconds: 4.1 },
  { clip: 'Boom_Dance', name: 'Boom dance', kind: 'emote', price: 2200, seconds: 7.13 },
  { clip: 'Casual_Walk', name: 'Casual paddock walk', kind: 'emote', price: 500, seconds: 4.17, inPlace: true },
  { clip: 'Cheer_with_Both_Hands', name: 'Two-hand cheer', kind: 'emote', price: 800, seconds: 2.93 },
  { clip: 'Cheer_with_Both_Hands_1', name: 'Two-hand cheer (bounce)', kind: 'emote', price: 800, seconds: 2.17 },
  { clip: 'Clapping_Run', name: 'Clapping run', kind: 'emote', price: 1200, seconds: 13.67, inPlace: true },
  { clip: 'Running', name: 'Running', kind: 'emote', price: 600, seconds: 0.63, inPlace: true },
  { clip: 'Skill_01', name: 'Show-off move', kind: 'emote', price: 1600, seconds: 1.07 },
  { clip: 'victory', name: 'Podium victory', kind: 'emote', price: 1400, seconds: 8.53 },
  { clip: 'Victory_Cheer', name: 'Victory cheer', kind: 'emote', price: 1200, seconds: 9.33 },
  { clip: 'Walking', name: 'Walk', kind: 'emote', price: 400, seconds: 1.03, inPlace: true },
  { clip: 'walking_2', name: 'Pit-lane walk', kind: 'emote', price: 400, seconds: 1.17, inPlace: true },
  { clip: 'walking_2_inplace', name: 'Pit-lane stroll', kind: 'emote', price: 400, seconds: 1.17, inPlace: true },
  { clip: 'Wave_for_Help', name: 'Flag down the marshal', kind: 'emote', price: 500, seconds: 5.03 },
  { clip: 'Wave_for_Help_1', name: 'Flag down the marshal I', kind: 'emote', price: 500, seconds: 0.53 },
  { clip: 'Wave_for_Help_2', name: 'Flag down the marshal II', kind: 'emote', price: 500, seconds: 1.5 },
  { clip: 'Wave_for_Help_3', name: 'Flag down the marshal III', kind: 'emote', price: 500, seconds: 3.17 },
  { clip: 'Wave_for_Help_4', name: 'Flag down the marshal IV', kind: 'emote', price: 500, seconds: 4.7 },
  { clip: 'You_Groove', name: 'You groove', kind: 'emote', price: 2000, seconds: 13.5 }
]
export const IDLE_CLIPS = DRIVER_CLIPS.filter((c) => c.kind === 'idle').map((c) => c.clip)
export const BASE_PACK = DRIVER_CLIPS.filter((c) => c.kind === 'base').map((c) => c.clip)
export const EMOTES = DRIVER_CLIPS.filter((c) => c.kind === 'emote')
export const emoteById = (clip: string) => EMOTES.find((e) => e.clip === clip)
export const driverClip = (clip: string) => DRIVER_CLIPS.find((c) => c.clip === clip)
/** Clips the player can play on demand: the 5-clip base pack plus every emote they own (idles cycle by themselves). */
export function playableClips(owned: readonly string[] = []): DriverClip[] {
  return DRIVER_CLIPS.filter((c) => c.kind === 'base' || (c.kind === 'emote' && owned.includes(c.clip)))
}
export const clipUnlocked = (clip: string, owned: readonly string[] = []) => { const c = driverClip(clip); return !!c && (c.kind !== 'emote' || owned.includes(clip)) }
/** Next idle in the auto-cycle (wraps; unknown or none gives the first). */
export function nextIdle(current: string | null | undefined, idles: readonly string[] = IDLE_CLIPS): string {
  const i = current ? idles.indexOf(current) : -1
  return idles[(i + 1) % idles.length]
}
/** How long an idle plays before cross-fading to the next: one full loop, never less than 6 s. */
export const idleHold = (clip: string) => Math.max(6, driverClip(clip)?.seconds ?? 6)
export const IDLE_CROSSFADE = 0.6
export const EMOTE_CROSSFADE = 0.35

// ─── v1.5.10 helmet fit: REAL motorsport-helmet size (r1510/fit_helmets3.py) ───────────────────────────────────────────
// 1.5.8/1.5.9 picked the smallest shell that still held the full-size head + hair, which blew most helmets up to 0.33 m wide
// (a bobblehead) and floated them high with a gap under the chin. Now every helmet is ~0.255-0.265 m wide (about 1.4x the
// driver's 0.18 m head incl. hair and ears, like a real lid) and seated as low as it goes, rim down over the jaw/neck. While a
// helmet is on, the head bone is shrunk to HELMET_HEAD_SHRINK (it's hidden inside the shell) so nothing pokes through.
/** Placement shared by every overall. Measured from the Renault blue overall, which fits the driver:
 *  identity scale, no offset, no extra rotation. The mesh is bound to the driver skeleton by bone name
 *  and keeps the GLB inverse-bind matrices. Boots and gloves keep their own outward scale. */
export const SUIT_FIT = { scale: 1, position: [0, 0, 0] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] }
export const SUIT_REFERENCE = 'suit_renault-blue.glb'

/** Head-bone scale while a helmet is worn (the fit below was solved against the head at exactly this scale). */
export const HELMET_HEAD_SHRINK = 0.75
/** Transform of each helmet GLB under the driver's HelmetMount node (glTF axes; scale, position in metres, half turn about Y),
 *  expressed for an UNshrunk head: the viewer compensates for HELMET_HEAD_SHRINK. */
export const HELMET_FIT: Record<string, { scale: number; position: [number, number, number]; rotationY: number }> = {
  champion: { scale: 0.125778, position: [0.00084, -0.03187, 0.00519], rotationY: Math.PI }, // 0.265 m wide (1.47x head), 0.271 m tall
  claw: { scale: 0.117423, position: [0.00084, -0.04489, -0.01481], rotationY: Math.PI }, // 0.255 m wide (1.41x head), 0.345 m tall
  club: { scale: 0.125778, position: [0.00084, -0.03187, 0.00519], rotationY: Math.PI }, // 0.265 m wide (1.47x head), 0.271 m tall
  crimson: { scale: 0.117405, position: [0.00084, -0.04462, -0.01481], rotationY: Math.PI }, // 0.255 m wide (1.41x head), 0.266 m tall
  elite: { scale: 0.125778, position: [0.00084, -0.03187, 0.00519], rotationY: Math.PI }, // 0.265 m wide (1.47x head), 0.271 m tall
  iridium: { scale: 0.117414, position: [0.00084, -0.04367, -0.00481], rotationY: Math.PI }, // 0.255 m wide (1.41x head), 0.308 m tall
  national: { scale: 0.125778, position: [0.00084, -0.03187, 0.00519], rotationY: Math.PI }, // 0.265 m wide (1.47x head), 0.271 m tall
  pro: { scale: 0.125778, position: [0.00084, -0.03187, 0.00519], rotationY: Math.PI }, // 0.265 m wide (1.47x head), 0.271 m tall
  redshadow: { scale: 0.117418, position: [0.00084, -0.04091, -0.00481], rotationY: Math.PI }, // 0.255 m wide (1.41x head), 0.353 m tall
  rookie: { scale: 0.125778, position: [0.00084, -0.03187, 0.00519], rotationY: Math.PI }, // 0.265 m wide (1.47x head), 0.271 m tall
  spectrum: { scale: 0.117423, position: [0.00084, -0.05082, -0.00481], rotationY: Math.PI } // 0.255 m wide (1.41x head), 0.273 m tall
}
/** Helmet on/off in the viewer: off shows the driver's bare head. */
export const helmetShown = (helmetId: string | null | undefined, helmetOn: boolean) => helmetOn && !!helmetId
