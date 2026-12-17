// v1.5.1 career save slots: pure helpers shared by the main-process slot store (src/main/careerSlots.ts)
// and the renderer (slot cards, autosave triggers). File handling lives in the main process.
import { LICENCES, SERIES } from './catalog'
import { regionById } from './regions'
import type { CareerState, LedgerKind } from './engine'

export const SLOT_COUNT = 5
export const AUTOSAVE_KEEP = 3
export type SlotKey = `slot-${number}` | `autosave-${number}`
export interface SlotMeta {
  key: string
  kind: 'manual' | 'autosave'
  /** 1-based slot number (manual) or rotation position (autosave, 1 = newest) */
  index: number
  name: string
  savedAt: string
  playTimeSec: number
  driverName: string
  driverModel: string | null
  started: boolean
  season: string | null
  region: string | null
  credits: number
  licence: string | null
  cars: number
  /** last driver photo, if one was taken */
  driverPhoto?: string | null
  /** why an autosave was written ('race settled', 'purchase', 'sale', 'quit') */
  reason?: string
}
export interface SlotFile { meta: SlotMeta; career: CareerState }
export interface SlotIndex { activeKey: string | null; playTimeSec: number; migratedAt?: string }

export const slotKey = (n: number): string => `slot-${n}`
export const autosaveKey = (n: number): string => `autosave-${n}`
export const isSlotKey = (k: unknown): k is string => typeof k === 'string' && (/^slot-[1-9]\d*$/.test(k) && Number(k.slice(5)) <= SLOT_COUNT || /^autosave-[1-9]$/.test(k) && Number(k.slice(9)) <= AUTOSAVE_KEEP)
export const cleanSlotName = (s: unknown, fallback: string) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 40) : '') || fallback

/** What a slot card shows, read from the career itself. */
export function slotMeta(st: CareerState, o: { key: string; name: string; driverName: string; savedAt: string; playTimeSec: number; reason?: string }): SlotMeta {
  const kind = o.key.startsWith('autosave') ? 'autosave' : 'manual'
  const se = st.seasons.find((s) => s.id === st.currentSeason) ?? st.seasons[st.seasons.length - 1]
  const series = se ? SERIES.find((x) => x.id === se.series) : undefined
  const held = LICENCES.filter((l) => st.licences.includes(l.id)).sort((a, b) => b.grade - a.grade)[0]
  return {
    key: o.key, kind, index: Number(o.key.split('-')[1]), name: o.name, savedAt: o.savedAt, playTimeSec: Math.max(0, Math.round(o.playTimeSec)),
    driverName: o.driverName, driverModel: st.driverModel ?? null, started: !!st.started,
    season: se ? `Season ${se.number} · ${st.seriesNames?.[se.series] ?? series?.short ?? se.series}` : null,
    region: se?.region ? regionById(se.region)?.short ?? se.region : null,
    credits: Math.round(st.credits), licence: held?.name ?? null, cars: st.cars.length, driverPhoto: st.driverPhoto ?? null, ...(o.reason ? { reason: o.reason } : {})
  }
}

const PURCHASE: LedgerKind[] = ['garage', 'car', 'upgrade', 'livery', 'racewear', 'helmet', 'licence', 'staff', 'transport', 'facility', 'tyres', 'emote']
/** Autosave trigger: a race/rally was settled (or DNF'd), something was bought, or something sold. Else null. */
export function autosaveReason(prev: CareerState, next: CareerState): string | null {
  if (prev === next || !next.started) return null
  const done = (s: CareerState) => s.seasons.reduce((a, se) => a + se.rounds.filter((r) => r.status === 'done').length, 0) + (s.cup?.seasons ?? []).reduce((a, c) => a + c.rounds.filter((r) => r.status === 'done').length, 0)
  if (done(next) > done(prev)) return 'race settled'
  const stamp = (s: CareerState) => s.seasons.map((se) => se.rounds.map((r) => `${r.practice?.at ?? ''}:${r.qualifying?.at ?? ''}:${r.race?.at ?? ''}`).join(',')).join(';')
  if (stamp(next) !== stamp(prev)) return 'session'
  const fresh = next.ledger.slice(prev.ledger.length)
  if (fresh.some((e) => e.kind === 'sale')) return 'sale'
  if (fresh.some((e) => PURCHASE.includes(e.kind) && e.amount < 0)) return 'purchase'
  if (next.tryout?.result && next.tryout.result !== prev.tryout?.result) return 'try-out'
  return null
}

/** "3h 05m" */
export const fmtPlayTime = (sec: number) => { const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return h ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m` }
/** Last played in UK time, e.g. "11 Dec 2026, 18:52 GMT". */
export function fmtUkTime(iso: string): string {
  const d = new Date(iso)
  if (!Number.isFinite(d.getTime())) return '—'
  const s = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZoneName: 'short' }).format(d)
  return s.replace(/ at /, ', ')
}
