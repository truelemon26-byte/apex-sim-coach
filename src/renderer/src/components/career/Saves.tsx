// v1.5.1 career save slots: the entry screen (Continue / Load / New career) and the Saves panel
// (Save, Save As, Load, Rename, Delete with a danger confirm, restore from the deleted-saves folder).
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { AlertTriangle, ArchiveRestore, FolderOpen, Pencil, Play, Plus, Save, SaveAll, Trash2, X } from 'lucide-react'
import { SLOT_COUNT, driverModelById, defaultDriverModel, fmtCr, fmtPlayTime, fmtUkTime, type SlotMeta } from '@shared/career'
import { Card } from '../ui'
import { DriverStill } from './DriverViewer'
import { useSlots } from '../../lib/slots'
import { imgUrl } from './media'
import { useCareer } from '../../lib/career'

function Thumb({ m }: { m: SlotMeta }) {
  const def = driverModelById(m.driverModel) ?? defaultDriverModel()
  if (m.driverPhoto) return <img src={imgUrl(m.driverPhoto)} alt="" style={{ width: 64, height: 86, objectFit: 'cover', borderRadius: 10, border: '1px solid rgba(255,255,255,0.12)' }} />
  return <div style={{ width: 64, height: 86, borderRadius: 10, overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 70%, #5c2a14 0%, #1a0c07 100%)', border: '1px solid rgba(255,255,255,0.12)' }}><DriverStill def={def} /></div>
}

export function SlotCard({ m, active, children }: { m: SlotMeta; active?: boolean; children?: React.ReactNode }) {
  return (
    <div className={`slot-card${active ? ' active' : ''}`} data-testid={`slot-${m.key}`} data-narrate={`${m.name}, ${m.driverName}, last played ${fmtUkTime(m.savedAt)}`}>
      {m.index > 0 && <span className="slot-no">{m.kind === 'autosave' ? `AUTO ${m.index}` : `SLOT ${m.index}`}</span>}
      <Thumb m={m} />
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 900, fontSize: 15, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', paddingRight: 56 }}>{m.name}{active && <span className="chip green" style={{ marginLeft: 8 }}>Playing</span>}</div>
        <div className="dim" style={{ fontSize: 12.5, marginTop: 2 }}>{m.driverName}{m.reason ? ` · after ${m.reason}` : ''}</div>
        <div className="kv" style={{ fontSize: 12, marginTop: 8 }}>
          <span>Season</span><span>{m.season ? `${m.season}${m.region ? ` · ${m.region}` : ''}` : m.started ? 'No season yet' : 'Not started'}</span>
          <span>Credits</span><span className="mono">{fmtCr(m.credits)}</span>
          <span>Licence</span><span>{m.licence ?? 'None yet'}</span>
          <span>Last played</span><span>{fmtUkTime(m.savedAt)}</span>
          <span>Play time</span><span className="mono">{fmtPlayTime(m.playTimeSec)}</span>
        </div>
        {children && <div className="row" style={{ gap: 6, marginTop: 10, flexWrap: 'wrap' }}>{children}</div>}
      </div>
    </div>
  )
}

/** Danger-styled confirm for deleting a save. */
function DeleteConfirm({ m, onCancel, onConfirm }: { m: SlotMeta; onCancel: () => void; onConfirm: () => void }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCancel}
      style={{ position: 'fixed', inset: 0, zIndex: 95, background: 'rgba(5,6,10,0.75)', backdropFilter: 'blur(8px)', display: 'grid', placeItems: 'center' }}>
      <motion.div role="alertdialog" aria-label={`Delete ${m.name}?`} data-testid="slot-delete-confirm" initial={{ scale: 0.94, y: 16 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0 }}
        onClick={(e) => e.stopPropagation()} className="card" style={{ width: 480, padding: 24, borderColor: 'rgba(255,45,85,0.6)', boxShadow: '0 0 0 1px rgba(255,45,85,0.4), 0 30px 80px -20px rgba(255,45,85,0.45)' }}>
        <div className="row spread"><div className="eyebrow" style={{ color: '#ff6f8a', display: 'flex', gap: 6, alignItems: 'center' }}><AlertTriangle size={14} /> Delete save</div><button className="btn ghost sm" onClick={onCancel} aria-label="Cancel"><X size={14} /></button></div>
        <h2 style={{ margin: '6px 0 10px', fontSize: 22 }}>Delete “{m.name}”?</h2>
        <div className="dim" style={{ fontSize: 13, lineHeight: 1.55 }}>{m.driverName} · {fmtCr(m.credits)} · last played {fmtUkTime(m.savedAt)}. The save moves to the deleted-saves folder, so you can restore it from this screen later. Your current career isn’t affected.</div>
        <div className="row" style={{ gap: 8, marginTop: 18, justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onCancel} autoFocus>Keep it</button>
          <button className="btn danger solid" data-testid="slot-delete-yes" onClick={onConfirm}><Trash2 size={14} /> Delete save</button>
        </div>
      </motion.div>
    </motion.div>
  )
}

/** Saves panel: 5 manual slots, the 3 rotating autosaves and recoverable deleted saves. */
export function SavesPanel({ onLoaded }: { onLoaded?: () => void }) {
  const { list, refresh, save, load, rename, remove, restore, busy } = useSlots()
  const st = useCareer((s) => s.st)
  const [del, setDel] = useState<SlotMeta | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [saveAs, setSaveAs] = useState(false)
  useEffect(() => { refresh() }, [])
  if (!list) return <Card hover={false} style={{ padding: 20 }}><div className="dim">Reading save slots…</div></Card>
  const active = list.activeKey
  const empty = list.slots.map((s, i) => (s ? null : i + 1)).filter((x): x is number => x !== null)
  return (
    <div data-testid="saves-panel" data-tour="saves">
      <Card hover={false} style={{ padding: 18 }}>
        <div className="row spread" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div className="eyebrow">Save slots</div>
            <h2 style={{ fontSize: 22, margin: '4px 0' }}>{list.working ? `Playing: ${list.working.name}` : 'No career loaded'}</h2>
            <div className="dim" style={{ fontSize: 12.5 }}>{SLOT_COUNT} slots. Each slot is a whole career: loading one switches everything. Autosaves run after every race result, purchase or sale, and when you quit (Settings → Career autosave).</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn primary" data-testid="slot-save" disabled={!st.started || busy} onClick={() => (active && active.startsWith('slot-') ? save(active) : setSaveAs(true))}><Save size={14} /> Save</button>
            <button className="btn" data-testid="slot-save-as" disabled={!st.started || busy} onClick={() => setSaveAs((x) => !x)}><SaveAll size={14} /> Save as…</button>
            <button className="btn" data-testid="slot-new" disabled={busy} onClick={async () => { const empty = list.slots.findIndex((x) => !x); if (empty < 0) { window.alert('All 5 slots are full. Delete or overwrite one first.'); return } if (!window.confirm('Start a new career? The current one is autosaved first and never overwritten.')) return; const { newCareer } = useSlots.getState(); if (await newCareer(`slot-${empty + 1}`)) onLoaded?.() }}><Plus size={14} /> New career</button>
          </div>
        </div>
        {saveAs && (
          <div className="row" data-testid="slot-save-as-picker" style={{ gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
            <span className="dim" style={{ fontSize: 12 }}>Save to:</span>
            {list.slots.map((s, i) => (
              <button key={i} className={`btn sm${s ? '' : ' primary'}`} disabled={busy} onClick={async () => { if (s && !window.confirm(`Overwrite “${s.name}” with the current career?`)) return; await save(`slot-${i + 1}`); setSaveAs(false) }}>
                Slot {i + 1}{s ? ` · ${s.name} (overwrite)` : ' · empty'}
              </button>
            ))}
          </div>
        )}
      </Card>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 12, marginTop: 14 }}>
        {list.slots.map((m, i) => m ? (
          <SlotCard key={m.key} m={m} active={active === m.key}>
            {editing === m.key ? (
              <form className="row" style={{ gap: 6 }} onSubmit={async (e) => { e.preventDefault(); await rename(m.key, name); setEditing(null) }}>
                <input className="input" aria-label="Save name" autoFocus value={name} maxLength={40} onChange={(e) => setName(e.target.value)} style={{ width: 170 }} />
                <button className="btn sm primary" type="submit">Rename</button><button className="btn sm" type="button" onClick={() => setEditing(null)}>Cancel</button>
              </form>
            ) : (<>
              <button className="btn sm primary" data-testid={`slot-load-${m.key}`} disabled={busy || active === m.key} onClick={async () => { if (await load(m.key)) onLoaded?.() }}><FolderOpen size={13} /> Load</button>
              <button className="btn sm" disabled={busy || !st.started} onClick={() => save(m.key)}><Save size={13} /> Save here</button>
              <button className="btn sm" onClick={() => { setEditing(m.key); setName(m.name) }}><Pencil size={13} /> Rename</button>
              <button className="btn sm danger" data-testid={`slot-delete-${m.key}`} onClick={() => setDel(m)}><Trash2 size={13} /> Delete</button>
            </>)}
          </SlotCard>
        ) : (
          <div key={i} className="slot-card" style={{ gridTemplateColumns: '1fr', placeItems: 'center', minHeight: 150, borderStyle: 'dashed' }} data-testid={`slot-empty-${i + 1}`}>
            <span className="slot-no">SLOT {i + 1}</span>
            <div style={{ textAlign: 'center' }}>
              <div className="dim" style={{ fontSize: 13 }}>Empty slot</div>
              <button className="btn sm" style={{ marginTop: 8 }} disabled={!st.started || busy} onClick={() => save(`slot-${i + 1}`)}><Save size={13} /> Save current career here</button>
            </div>
          </div>
        ))}
      </div>
      <h3 style={{ margin: '20px 0 8px', fontSize: 15 }}>Autosaves <span className="dim" style={{ fontSize: 12, fontWeight: 500 }}>· newest first, last 3 kept</span></h3>
      {list.autosaves.length ? (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 12 }}>
          {list.autosaves.map((m) => <SlotCard key={m.key} m={m}><button className="btn sm" disabled={busy} onClick={async () => { if (await load(m.key)) onLoaded?.() }}><FolderOpen size={13} /> Load autosave</button>
            {empty.length > 0 && <button className="btn sm" disabled={busy} onClick={async () => { if (await load(m.key)) await save(`slot-${empty[0]}`) }}><Save size={13} /> Keep in slot {empty[0]}</button>}</SlotCard>)}
        </div>
      ) : <div className="dim" style={{ fontSize: 12.5 }}>No autosaves yet.</div>}
      {list.deleted.length > 0 && (<>
        <h3 style={{ margin: '20px 0 8px', fontSize: 15 }}>Recently deleted <span className="dim" style={{ fontSize: 12, fontWeight: 500 }}>· kept in the careers/deleted folder</span></h3>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 12 }}>
          {list.deleted.slice(0, 6).map((d) => <SlotCard key={d.file} m={d.meta}>{empty.length ? <button className="btn sm" data-testid="slot-restore" disabled={busy} onClick={() => restore(d.file, `slot-${empty[0]}`)}><ArchiveRestore size={13} /> Restore to slot {empty[0]}</button> : <span className="dim" style={{ fontSize: 12 }}>Free a slot to restore this save.</span>}</SlotCard>)}
        </div>
      </>)}
      <AnimatePresence>{del && <DeleteConfirm m={del} onCancel={() => setDel(null)} onConfirm={async () => { const m = del; setDel(null); await remove(m.key) }} />}</AnimatePresence>
    </div>
  )
}

/** First screen of Career mode each time the app opens: Continue (latest), Load, New career. */
export function CareerEntry({ onContinue, onNew }: { onContinue: () => void; onNew: () => void }) {
  const { list, refresh, load, busy } = useSlots()
  const [mode, setMode] = useState<'menu' | 'load'>('menu')
  useEffect(() => { refresh() }, [])
  const saves = list ? [...list.slots.filter((s): s is SlotMeta => !!s), ...list.autosaves] : []
  const latest = list?.working ?? [...saves].sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0] ?? null
  if (mode === 'load') return (
    <div data-testid="career-entry-load">
      <button className="btn sm" style={{ marginBottom: 12 }} onClick={() => setMode('menu')}>← Back</button>
      <SavesPanel onLoaded={onContinue} />
    </div>
  )
  return (
    <Card hover={false} data-testid="career-entry" style={{ padding: 28, overflow: 'hidden', position: 'relative' }}>
      <div aria-hidden style={{ position: 'absolute', inset: 0, background: 'linear-gradient(115deg, rgba(255,45,85,0.18), transparent 40%), repeating-linear-gradient(135deg, rgba(255,255,255,0.025) 0 12px, transparent 12px 24px)' }} />
      <div style={{ position: 'relative' }}>
        <div className="eyebrow">Career mode</div>
        <h2 style={{ fontSize: 34, margin: '6px 0 18px', letterSpacing: '-0.02em' }}>Welcome back.</h2>
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)', gap: 16, alignItems: 'start' }}>
          <div>
            {latest ? <SlotCard m={latest} active /> : <div className="dim" style={{ fontSize: 13 }}>No saved careers yet.</div>}
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            <button className="btn primary" data-testid="entry-continue" disabled={!latest || busy} style={{ justifyContent: 'center', padding: '14px 16px', fontSize: 15 }}
              onClick={async () => { if (list?.working) return onContinue(); if (latest && await load(latest.key)) onContinue() }}><Play size={16} /> Continue{latest ? ` · ${latest.name}` : ''}</button>
            <button className="btn" data-testid="entry-load" disabled={!saves.length} style={{ justifyContent: 'center', padding: '12px 16px' }} onClick={() => setMode('load')}><FolderOpen size={15} /> Load a save ({saves.length})</button>
            <button className="btn" data-testid="entry-new" style={{ justifyContent: 'center', padding: '12px 16px' }} onClick={onNew}><Plus size={15} /> New career</button>
            <div className="dim" style={{ fontSize: 11.5, lineHeight: 1.5 }}>Starting a new career autosaves the current one first. It never overwrites a slot.</div>
          </div>
        </div>
      </div>
    </Card>
  )
}
