/// <reference types="vite/client" />
// v1.4.2 real photos for career mode. Every bundled photo is a freely licensed Wikimedia Commons file
// (PD / CC0 / CC BY / CC BY-SA, licence verified on its file page) listed with source, author and
// licence in assets/career-photos/credits.json and shown on Career → Credits. No illustrations: a
// category without a suitable photo is shown as text only.
import { motion } from 'framer-motion'
import { useCalm } from '../../lib/motion'
import type { ReactNode } from 'react'
import { TROPHY_TIER_LABEL, UNLOCK_KIND_LABEL, collectibleById, helmetById, wearById, type TrophyTier, type UnlockDef, type WearSlot } from '@shared/career'
import credits from '../../assets/career-photos/credits.json'
import { imgUrl } from './media'
import { HelmetBadge, HelmetImage } from './helmet'
import { useCareer } from '../../lib/career'
import { TrophyStill, trophyStillUrl } from './trophies'
import { trophyModelFor, DEFAULT_DOOR, doorById, type DoorStyle } from '@shared/career'

export interface PhotoCredit { id: string; file: string; category: string; use: string; title: string; source: string; author: string; credit: string; licence: string; licenceUrl: string; width: number; height: number; verified: string; flags: string[] }
export const PHOTO_CREDITS = credits as PhotoCredit[]
const urls = import.meta.glob('../../assets/career-photos/*.jpg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const byFile = new Map(Object.entries(urls).map(([k, v]) => [k.split('/').pop()!, v]))
export const photoUrl = (c: PhotoCredit | undefined) => (c ? byFile.get(c.file) : undefined)
export const photoFor = (category: string, use: string) => PHOTO_CREDITS.filter((c) => c.category === category && c.use === use)
const hash = (s: string) => { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0 }

function Photo({ c, size, h, rounded = 12, children, testid }: { c: PhotoCredit; size: number | string; h?: number | string; rounded?: number; children?: ReactNode; testid: string }) {
  return (
    <div data-testid={testid} data-photo={c.id} style={{ position: 'relative', width: size, height: h ?? size, borderRadius: rounded, overflow: 'hidden', background: '#0b0d12', flex: 'none' }}>
      <img src={photoUrl(c)} alt={`${c.title.replace(/\.(jpe?g|png)$/i, '')} — photo: ${c.author}, ${c.licence}`} title={`Photo: ${c.author} · ${c.licence} · Wikimedia Commons`} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} draggable={false} />
      {children}
    </div>
  )
}

export function TextTile({ title, sub, size, h, colour = '#9aa3b5' }: { title: string; sub?: string; size: number | string; h?: number | string; colour?: string }) {
  return (
    <div data-testid="text-tile" style={{ width: size, height: h ?? size, borderRadius: 12, display: 'grid', placeItems: 'center', textAlign: 'center', padding: 10, boxSizing: 'border-box', background: 'linear-gradient(160deg, #171b26, #0b0d13)', border: `1.5px solid ${colour}55`, flex: 'none' }}>
      <div><div style={{ fontWeight: 900, fontSize: 14, color: colour }}>{title}</div>{sub && <div className="dim" style={{ fontSize: 10.5, marginTop: 4 }}>{sub}</div>}</div>
    </div>
  )
}

/** Real trophy photo for a tier (two per tier; `seed` picks one deterministically). */
export function TrophyPhoto({ tier, seed = '', size = 90 }: { tier: TrophyTier; seed?: string; size?: number }) {
  const opts = photoFor('trophy', tier)
  const c = opts[hash(seed) % opts.length]
  if (!c) return <TextTile title={TROPHY_TIER_LABEL[tier]} sub="trophy" size={size} />
  return <Photo c={c} size={size} h={size * 1.2} testid="trophy-photo" />
}

/** Real photo of a racewear/helmet item, or a text tile when there's no suitable photo. */
const attireStills = import.meta.glob('../../assets/attire/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export const attireStillUrl = (file?: string) => (file ? attireStills[`../../assets/attire/${file}`] : undefined)
export function KitPhoto({ wearId, size = 90, width }: { wearId: string; size?: number; width?: number | string }) {
  const w = wearById(wearId)
  // race-attire baseline pieces: a studio render of the 3D driver wearing it (Blender, from Liam's Meshy model)
  const still = attireStillUrl(w?.still)
  if (w && still) return (
    <div data-testid="kit-still" data-wear={w.id} style={width !== undefined ? { width, aspectRatio: '4 / 3', borderRadius: 12, overflow: 'hidden', background: '#0b0d12', flex: 'none' } : { width: size, height: size, borderRadius: 12, overflow: 'hidden', background: '#0b0d12', flex: 'none' }}>
      <img src={still} alt={`${w.name} — 3D render (Meshy model by Liam Gate)`} title={w.credit} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: width !== undefined ? '50% 50%' : '50% 30%', display: 'block' }} draggable={false} />
    </div>
  )
  const c = PHOTO_CREDITS.find((x) => x.use === wearId)
  if (!c) return <TextTile title={w?.name ?? wearId} sub={w ? w.slot : undefined} size={size} />
  return <Photo c={c} size={size} testid="kit-photo" />
}

const SLOTS: WearSlot[] = ['suit', 'gloves', 'boots']
/** Driver photo (picked by Liam) or name/initials text, with the equipped kit as real photos beside it. */
export function DriverCard({ name, photo, kit, size = 150, title, helmet }: { name: string; photo: string | null; kit?: Partial<Record<WearSlot, string>>; size?: number; title?: string; helmet?: string | null }) {
  const liv = helmetById(helmet)
  return (
    <div className="row" style={{ gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <DriverPhoto name={name} photo={photo} size={size} title={title} helmet={null} />
      {kit && (
        <div data-testid="kit-display" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, auto)', gap: 8 }}>
          {liv && <div data-testid="kit-helmet-livery" style={{ gridColumn: '1 / span 2' }}><HelmetImage id={liv.id} width={size * 0.98 + 8} /><div className="dim" style={{ fontSize: 10, marginTop: 3 }}>{liv.name} · {liv.tier} livery</div></div>}
          {SLOTS.map((s) => kit[s] ? <div key={s}><KitPhoto wearId={kit[s]!} size={size * 0.48} /><div className="dim" style={{ fontSize: 10, marginTop: 3, maxWidth: size * 0.48 }}>{wearById(kit[s]!)?.name ?? s}</div></div> : null)}
        </div>
      )}
    </div>
  )
}
export const initialsOf = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('') || '—'
/** `helmet`: undefined = the career's equipped helmet livery; null = no badge; an id = that livery. */
export function DriverPhoto({ name, photo, size = 150, title, helmet }: { name: string; photo: string | null; size?: number; title?: string; helmet?: string | null }) {
  const equipped = useCareer((s) => s.st.helmets?.equipped ?? null)
  const hid = helmet === undefined ? equipped : helmet
  return (
    <div data-testid="driver-photo" style={{ width: size, flex: 'none' }}>
      <div style={{ position: 'relative' }}>
      {photo ? (
        <img src={imgUrl(photo)} alt={`${name} — your driver photo`} style={{ width: size, height: size * 1.15, objectFit: 'cover', borderRadius: 14, display: 'block' }} />
      ) : (
        <div aria-label={`${name} (no driver photo)`} style={{ width: size, height: size * 1.15, borderRadius: 14, display: 'grid', placeItems: 'center', background: 'linear-gradient(160deg, #1a1f2c, #0b0d13)', border: '1px solid rgba(255,255,255,0.08)' }}>
          <span style={{ fontSize: size * 0.36, fontWeight: 900, letterSpacing: '-0.03em', color: 'rgba(255,255,255,0.85)' }}>{initialsOf(name)}</span>
        </div>
      )}
      {hid && <HelmetBadge id={hid} size={Math.round(Math.max(56, size * 0.52))} />}
      </div>
      <div style={{ fontWeight: 900, marginTop: 6, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={name}>{name}</div>
      {title && <div className="dim" style={{ fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={title}>{title}</div>}
    </div>
  )
}

const TIER_ALT: Record<string, string> = { lockup: 'A row of lock-up garages', unit: 'Industrial units on a trading estate', workshop: 'A motorsport team race shop' }
/** v1.4.4: the real photo for a garage tier (lock-up row / trading-estate unit / race shop), else the pit garage. */
export const garagePhotoFor = (tier?: string) => (tier ? photoFor('garage', tier)[0] : undefined) ?? photoFor('garage', 'garage')[0]

/** v1.5.34 one animated garage door (any DoorStyle): slats, optional overlay, light strip and bottom rail. */
export function GarageDoorFace({ door, rail = 18 }: { door: DoorStyle; rail?: number }) {
  return (
    <>
      {door.overlay && <div style={{ position: 'absolute', inset: 0, background: door.overlay, opacity: 0.9 }} />}
      {door.trim && <div style={{ position: 'absolute', left: 0, right: 0, bottom: rail, height: 4, background: door.trim, boxShadow: `0 0 14px ${door.trim}, 0 0 4px ${door.trim}` }} />}
      <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: rail, background: door.rail }} />
    </>
  )
}

/** A real garage photo (Commons) for the garage hero, with a shutter-up reveal in the chosen door style (v1.5.34). `tier` picks the tier's own photo. */
export function GaragePhoto({ height = 260, tier, door, room, children }: { height?: number; tier?: string; door?: DoorStyle; room?: ReactNode; children?: ReactNode }) {
  const reduce = useCalm()
  const c = garagePhotoFor(tier)
  const d = door ?? doorById(DEFAULT_DOOR)!
  const what = (tier && TIER_ALT[tier] && c?.use === tier) ? TIER_ALT[tier] : 'Pit garage'
  return (
    <div data-testid="garage-photo" data-photo={room ? undefined : c?.id} data-door={d.id} style={{ position: 'relative', height, borderRadius: 16, overflow: 'hidden', background: '#0b0d12' }}>
      {room ?? (c && <img src={photoUrl(c)} alt={`${what} — photo: ${c.author}, ${c.licence}`} title={`Photo: ${c.author} · ${c.licence} · Wikimedia Commons`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />)}
      {!room && <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(5,6,10,0.15), rgba(5,6,10,0.85))' }} />}
      {!reduce && <motion.div aria-hidden data-testid="garage-door" data-door={d.id} initial={{ y: 0 }} animate={{ y: '-100%' }} transition={{ duration: 1.1, ease: [0.7, 0, 0.3, 1], delay: 0.15 }}
        style={{ position: 'absolute', inset: 0, background: d.face }}><GarageDoorFace door={d} rail={10} /></motion.div>}
      {children}
    </div>
  )
}

/** Visual for any unlockable: trophy → trophy photo; racewear → kit photo; trophy-shelf décor → cabinet photo; everything else → text. locked → greyed. */
export function UnlockVisual({ def, size = 90, locked = false }: { def: UnlockDef; size?: number; locked?: boolean }) {
  let v: ReactNode
  const tm = def.kind === 'trophy' ? trophyModelFor(def.id) : undefined
  // v1.5.40 rare collectibles: the figure's studio still (silhouette while locked)
  const co = def.kind === 'collectible' ? collectibleById(def.id) : undefined
  if (co && trophyStillUrl(co.still)) return <div style={{ display: 'grid', placeItems: 'center', minHeight: size }} data-testid="collectible-unlock-visual"><TrophyStill still={co.still} alt={co.name} size={size * 0.85} locked={locked} /></div>
  if (tm && trophyStillUrl(tm.still)) return <div style={{ display: 'grid', placeItems: 'center', minHeight: size }}><TrophyStill still={tm.still} alt={tm.replicaOf ? `${def.name} — replica of ${tm.replicaOf}` : def.name} size={size * 0.85} locked={locked} /></div>
  if (def.kind === 'trophy') v = <TrophyPhoto tier={def.tier!} seed={def.id} size={size * 0.85} />
  else if (def.kind === 'racewear' && def.grants) v = <KitPhoto wearId={def.grants} size={size} />
  else if (def.kind === 'decor' && photoFor('decor', def.id)[0]) v = <Photo c={photoFor('decor', def.id)[0]} size={size * 1.3} h={size} testid="decor-photo" />
  else v = <TextTile title={def.name.replace(/^"|"$/g, '')} sub={def.kind === 'livery' ? 'Colourway / skin slot' : UNLOCK_KIND_LABEL[def.kind]} size={size * 1.3} h={size * 0.8} colour={def.colour} />
  return (
    <div style={{ position: 'relative', display: 'grid', placeItems: 'center', minHeight: size }}>
      <div style={locked ? { filter: 'grayscale(1) brightness(0.45)', opacity: 0.7 } : undefined}>{v}</div>
      {locked && <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 800, color: 'rgba(255,255,255,0.75)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>Locked</div>}
    </div>
  )
}
