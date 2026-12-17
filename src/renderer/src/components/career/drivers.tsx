// v1.4.9 3D driver models in Career: unlock status from real Legends laps, the model picker, and the driver stage
// (viewer + moment buttons + helmet-on-driver choice). Data rules: unlocks only count recorded, non-demo laps.
import { useMemo, useState } from 'react'
import { ExternalLink, Lock, Sparkles } from 'lucide-react'
import {
  DRIVER_MODELS, BASE_PACK, IDLE_CLIPS, kitUnlockStatus, playableClips, activeDriverModel, defaultDriverModel, driverUnlockStatus, helmetById, type DriverModelDef, type DriverMoment, type DriverUnlockStatus, type LegendLookup, type WearSlot, type CareerState
} from '@shared/career'
import { LEGENDS, myTimesFor } from '@shared/legends'
import { useApp } from '../../lib/store'
import { DriverStill, DriverViewer, type DriverLook } from './DriverViewer'

export interface DriverModelRow { def: DriverModelDef; status: DriverUnlockStatus }
/** Unlock status for every driver model, from Liam's recorded Legends laps. */
export function useDriverModels(): DriverModelRow[] {
  const sessions = useApp((s) => s.sessions)
  const library = useApp((s) => s.library)
  return useMemo(() => {
    const byId = new Map(LEGENDS.cards.map((c) => [c.id, c]))
    const L: LegendLookup = {
      recordFor: (id) => byId.get(id)?.record?.seconds ?? null,
      bestFor: (id) => { const c = byId.get(id); return c ? myTimesFor(c, sessions, library.entries).best?.time ?? null : null },
      cardIds: LEGENDS.cards.filter((c) => c.record).map((c) => c.id),
      nameFor: (id) => { const c = byId.get(id); return c ? `${c.venueName} — ${c.layoutName}` : id }
    }
    return DRIVER_MODELS.map((def) => ({ def, status: driverUnlockStatus(def, L) }))
  }, [sessions, library])
}
/** v1.5.8: is a driver kit (WearItem.driver, e.g. the Renault kit) unlocked? Same Legends rules as the driver models had. */
export function useKitUnlocked(): (kit: string) => boolean {
  const sessions = useApp((s) => s.sessions)
  const library = useApp((s) => s.library)
  return useMemo(() => {
    const byId = new Map(LEGENDS.cards.map((c) => [c.id, c]))
    const L: LegendLookup = {
      recordFor: (id) => byId.get(id)?.record?.seconds ?? null,
      bestFor: (id) => { const c = byId.get(id); return c ? myTimesFor(c, sessions, library.entries).best?.time ?? null : null },
      cardIds: LEGENDS.cards.filter((c) => c.record).map((c) => c.id),
      nameFor: (id) => { const c = byId.get(id); return c ? c.venueName + ' — ' + c.layoutName : id }
    }
    return (kit: string) => kitUnlockStatus(kit, L).unlocked
  }, [sessions, library])
}
export function useActiveDriver(st: CareerState): DriverModelDef {
  const rows = useDriverModels()
  return activeDriverModel(st.driverModel, (d) => !!rows.find((r) => r.def.id === d.id)?.status.unlocked)
}
export const lookFor = (st: CareerState, model: DriverModelDef, kit: Partial<Record<WearSlot, string>>, attire: Partial<Record<WearSlot, string>> = {}): DriverLook =>
  ({ modelId: model.id, helmet: st.helmets.equipped, kit, attire })

/** Link to the Legends card that unlocks a driver (never a dead end: it opens that exact card). */
export function LegendLink({ cardId, label = 'Open the Legends challenge' }: { cardId?: string; label?: string }) {
  const openLegend = useApp((s) => s.openLegend)
  if (!cardId) return null
  return <button className="btn sm" style={{ maxWidth: '100%', whiteSpace: 'normal', textAlign: 'left', lineHeight: 1.25 }} title="Open the Legends challenge" data-testid={`legend-link-${cardId}`} onClick={() => openLegend(cardId)}><ExternalLink size={12} style={{ flex: 'none' }} /> {label}</button>
}

/** Driver model picker: unlocked models can be chosen; locked ones say exactly what unlocks them and link to it. */
export function DriverPicker({ st, rows, previewId, onPreview, onUse }: { st: CareerState; rows: DriverModelRow[]; previewId: string; onPreview: (id: string) => void; onUse: (id: string) => void }) {
  const active = activeDriverModel(st.driverModel, (d) => !!rows.find((r) => r.def.id === d.id)?.status.unlocked)
  return (
    <div data-testid="driver-picker" style={{ display: 'grid', gap: 8, marginTop: 12, textAlign: 'left' }}>
      <div className="eyebrow">Driver models</div>
      {rows.map(({ def, status }) => {
        const isNew = status.unlocked && def.unlock.kind !== 'default' && !(st.driverModelsSeen ?? []).includes(def.id)
        const on = active.id === def.id
        return (
          <div key={def.id} data-testid={`driver-model-${def.id}`} data-status={status.unlocked ? (on ? 'active' : 'unlocked') : 'locked'}
            style={{ display: 'grid', gridTemplateColumns: '54px 1fr', gap: 10, padding: 8, borderRadius: 12, border: `1px solid ${previewId === def.id ? 'var(--accent)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)' }}>
            <button onClick={() => onPreview(def.id)} aria-label={`Preview ${def.name}`} style={{ padding: 0, border: 0, background: '#0b0d12', borderRadius: 8, height: 72, cursor: 'pointer', overflow: 'hidden' }}><DriverStill def={def} locked={!status.unlocked} /></button>
            <div style={{ minWidth: 0 }}>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <b style={{ fontSize: 13 }}>{def.name}</b>
                {on && <span className="chip cyan" style={{ fontSize: 10 }}>Your driver</span>}
                {isNew && <span className="chip amber" style={{ fontSize: 10 }}><Sparkles size={10} /> New</span>}
                {!status.unlocked && <span className="chip" style={{ fontSize: 10 }}><Lock size={10} /> Locked</span>}
              </div>
              <div className="dim" style={{ fontSize: 11, lineHeight: 1.4, marginTop: 2 }} data-testid={`driver-hint-${def.id}`}>{status.unlocked ? def.blurb : status.hint}</div>
              <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                {status.unlocked && !on && <button className="btn sm primary" data-testid={`driver-use-${def.id}`} onClick={() => onUse(def.id)}>Use this driver</button>}
                {!status.unlocked && <LegendLink cardId={status.cardId} />}
              </div>
            </div>
          </div>
        )
      })}
      <div className="dim" style={{ fontSize: 10.5, lineHeight: 1.45 }}>The driver was made by Liam in Meshy (Mixamo rig, 60 fps animations via Meshy); the finger rig and the fit of every helmet, overall, glove and boot were done in Blender.</div>
    </div>
  )
}

/** Viewer + animation buttons (the free 5-clip base pack and every Emote you own). The free idles cycle by themselves.
 *  "initial" = the moment played when the stage appears (greet on reveal, celebrate on unlock, victory after a win). */
export function DriverStage({ look, initial, locked = false, wins, emotes = [], helmetOn, onHelmetToggle }: { look: DriverLook; initial: DriverMoment; locked?: boolean; wins: number; emotes?: string[]; helmetOn?: boolean; onHelmetToggle?: (on: boolean) => void }) {
  const [moment] = useState<DriverMoment>(initial)
  const [clipReq, setClipReq] = useState<string | null>(null)
  const [k, setK] = useState(0)
  const [clip, setClip] = useState<string | null>(null)
  const helmet = look.helmet ? helmetById(look.helmet) : null
  const list = playableClips(emotes)
  void wins
  return (
    <div>
      <DriverViewer look={look} moment={moment} locked={locked} onClipChange={setClip} clip={clipReq} clipKey={k} helmetOn={helmetOn} onHelmetToggle={onHelmetToggle} />
      <div className="row" style={{ gap: 6, marginTop: 8, justifyContent: 'center', flexWrap: 'wrap' }} data-testid="driver-anims">
        {list.map((c) => <button key={c.clip} className="btn sm" data-testid={'driver-anim-' + c.clip} data-kind={c.kind} disabled={locked} onClick={() => { setClipReq(c.clip); setK((x) => x + 1) }}>{c.name}</button>)}
      </div>
      <div className="dim" style={{ fontSize: 10.5, marginTop: 4 }} data-testid="driver-clip">{clip ? 'Playing: ' + clip : 'Still pose (reduced motion), nothing plays automatically'}{' · ' + BASE_PACK.length + ' base animations + ' + emotes.length + ' emotes · ' + IDLE_CLIPS.length + ' idles cycle on their own'}{helmet ? ' · Helmet: ' + helmet.name : ''}</div>
    </div>
  )
}
export { defaultDriverModel }
