// v1.5.40 Career → Collectibles Room, right beside the Trophy Room. Liam's ten Meshy figures are rare career
// achievements: lit cards for the ones this career has earned, dark silhouettes (with the exact unlock rule and the
// real career numbers behind it) for the rest. Click an earned figure, or "Inspect preview" on a locked one, for the
// interactive full-detail 3D view (TrophyViewer: useCalm, disposeObject3D, disposeRenderer). The full-detail GLBs are
// bundled with the app (resources/collectibles), so 3D works without the Trophy Pack install. Real data only.
import { AnimatePresence, motion } from 'framer-motion'
import { Gem, Lock, Sparkles, Trophy as TrophyIcon, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { COLLECTIBLES_PERSONAL_USE, freeRoamCollectibleStatus, RARITY_COLOUR, RARITY_LABEL, RARITY_ORDER, careerFacts, collectibleModelUrl, collectibleStatus, type CollectibleRarity, type CollectibleStatus, type TrophyView, TROPHY_VIEWS, TROPHY_VIEW_LABEL } from '@shared/career'
import { TrophyViewer } from '../../components/career/TrophyViewer'
import { TrophyStill, useReduce } from '../../components/career/trophies'
import { useCareer } from '../../lib/career'
import { useCtx } from './ctx'

export type CollectibleFilter = 'all' | 'unlocked' | 'locked' | CollectibleRarity
const FILTERS: { id: CollectibleFilter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'unlocked', label: 'Unlocked' }, { id: 'locked', label: 'Locked' },
  { id: 'legendary', label: 'Legendary' }, { id: 'epic', label: 'Epic' }, { id: 'rare', label: 'Rare' }
]
const date = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
export const filterCollectibles = (list: CollectibleStatus[], f: CollectibleFilter) =>
  list.filter((c) => f === 'all' ? true : f === 'unlocked' ? c.earned : f === 'locked' ? !c.earned : c.def.rarity === f)

export function CollectiblesRoom() {
  const { st } = useCareer()
  const { go } = useCtx()
  const reduce = useReduce()
  const [filter, setFilter] = useState<CollectibleFilter>('all')
  const [open, setOpen] = useState<string | null>(null)
  const facts = useMemo(() => careerFacts(st), [st])
  const all = useMemo(() => collectibleStatus(st, facts).sort((a, b) => Number(b.earned) - Number(a.earned) || RARITY_ORDER.indexOf(a.def.rarity) - RARITY_ORDER.indexOf(b.def.rarity)), [st, facts])
  const list = filterCollectibles(all, filter)
  const earned = all.filter((c) => c.earned).length
  const sel = open ? all.find((c) => c.def.id === open) ?? null : null
  const byRarity = RARITY_ORDER.map((r) => ({ r, have: all.filter((c) => c.def.rarity === r && c.earned).length, of: all.filter((c) => c.def.rarity === r).length }))

  return (
    <div data-testid="collectibles-room" data-reduced={reduce ? '1' : '0'}>
      <motion.div initial={reduce ? false : { opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: reduce ? 0 : 0.45 }}
        style={{ position: 'relative', overflow: 'hidden', borderRadius: 16, padding: '16px 20px', marginBottom: 14, background: 'linear-gradient(100deg, #0b0e15 0%, #16132a 55%, #22142a 100%)', border: '1px solid var(--line)' }}>
        <div aria-hidden style={{ position: 'absolute', left: -20, top: 0, bottom: 0, width: 120, background: 'linear-gradient(100deg, #c084fc, transparent)', transform: 'skewX(-18deg)', opacity: 0.5 }} />
        <div className="row spread" style={{ position: 'relative', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="eyebrow" style={{ letterSpacing: '0.3em' }}>Career</div>
            <h2 style={{ margin: 0, fontWeight: 900, fontStyle: 'italic', fontSize: 30, letterSpacing: '-0.02em', textTransform: 'uppercase' }}>Collectibles Room</h2>
            <div className="dim" style={{ fontSize: 12, marginTop: 2 }}>Rare figures earned from genuinely rare career milestones. Every unlock comes from your real results.</div>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div data-testid="collectibles-counter" aria-label={`${earned} of ${all.length} rare collectibles earned`} style={{ padding: '6px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--line)', minWidth: 130 }}>
              <div className="stat-label">Rare collectibles</div><div className="mono" style={{ fontWeight: 900, fontSize: 20 }}>{earned} / {all.length}</div>
            </div>
            {byRarity.map((x) => (
              <div key={x.r} data-testid={`collectibles-count-${x.r}`} style={{ padding: '6px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.04)', border: `1px solid ${RARITY_COLOUR[x.r]}55`, minWidth: 96 }}>
                <div className="stat-label" style={{ color: RARITY_COLOUR[x.r] }}>{RARITY_LABEL[x.r]}</div><div className="mono" style={{ fontWeight: 900, fontSize: 18 }}>{x.have} / {x.of}</div>
              </div>
            ))}
            <button className="btn sm" data-testid="collectibles-to-trophy-room" onClick={() => go('trophyroom')}><TrophyIcon size={13} /> Trophy Room</button>
          </div>
        </div>
      </motion.div>

      <div className="row" role="tablist" aria-label="Filter rare collectibles" style={{ gap: 6, marginBottom: 12, flexWrap: 'wrap' }}>
        {FILTERS.map((f) => (
          <button key={f.id} role="tab" aria-selected={filter === f.id} className="btn sm" data-testid={`collectibles-filter-${f.id}`} onClick={() => setFilter(f.id)}
            style={{ borderColor: filter === f.id ? (f.id in RARITY_COLOUR ? RARITY_COLOUR[f.id as CollectibleRarity] : 'var(--accent)') : undefined, background: filter === f.id ? 'rgba(192,132,252,0.14)' : undefined }}>{f.label}</button>
        ))}
      </div>

      {list.length === 0 && <div className="dim" data-testid="collectibles-empty" style={{ padding: '18px 4px', fontSize: 13 }}>{filter === 'unlocked' ? 'None earned yet in this career. Each figure below shows exactly what unlocks it.' : 'Nothing in this filter.'}</div>}
      <div data-testid="collectibles-grid" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 12, maxWidth: 1080, margin: '0 auto' }}>
        {list.map((c, i) => {
          const col = RARITY_COLOUR[c.def.rarity]
          return (
            <motion.div key={c.def.id} data-testid={`collectible-card-${c.def.id}`} data-earned={c.earned ? '1' : '0'} data-rarity={c.def.rarity}
              initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.03 * i }} whileHover={reduce ? undefined : { y: -4 }}
              style={{ width: 196, padding: 12, borderRadius: 14, textAlign: 'center', background: c.earned ? `radial-gradient(circle at 50% 25%, ${col}2e, rgba(255,255,255,0.02) 70%)` : 'rgba(255,255,255,0.015)', border: `1px solid ${c.earned ? col + 'aa' : 'var(--line)'}`, boxShadow: c.earned ? `0 0 18px ${col}33` : undefined }}>
              <button className="btn ghost" onClick={() => setOpen(c.def.id)} aria-label={`${c.def.name}: ${RARITY_LABEL[c.def.rarity]} collectible, ${c.earned ? 'earned' : 'locked'}. ${c.earned ? 'Open the 3D view.' : 'Inspect the preview.'}`}
                style={{ display: 'grid', placeItems: 'center', width: '100%', padding: 0, background: 'none', border: 0, cursor: 'pointer', color: 'inherit' }}>
                <TrophyStill still={c.def.still} alt={c.def.name} size={110} locked={!c.earned} />
              </button>
              <div className="row" style={{ justifyContent: 'center', gap: 4, marginTop: 4 }}>
                <span className="chip" data-testid={`collectible-rarity-${c.def.id}`} style={{ fontSize: 10, color: col, borderColor: `${col}88` }}><Gem size={10} /> {RARITY_LABEL[c.def.rarity]}</span>
                {!c.earned && <span className="chip" style={{ fontSize: 10 }}><Lock size={9} /> Locked</span>}
              </div>
              <div style={{ fontWeight: 800, fontSize: 13, marginTop: 6 }}>{c.def.name}</div>
              {c.earned
                ? <div className="dim" style={{ fontSize: 11, marginTop: 2 }} data-testid={`collectible-earned-${c.def.id}`}>Earned {date(c.at)}</div>
                : <>
                    <div className="dim" style={{ fontSize: 11, marginTop: 4, lineHeight: 1.4, minHeight: 44 }} data-testid={`collectible-rule-${c.def.id}`}>{c.def.rule}</div>
                    <Progress have={c.progress.have} need={c.progress.need} reduce={reduce} colour={col} />
                    <div className="mono dim" style={{ fontSize: 10.5, marginTop: 3 }} data-testid={`collectible-readout-${c.def.id}`}>{c.readout}</div>
                    <button className="btn sm ghost" style={{ marginTop: 6 }} data-testid={`collectible-preview-${c.def.id}`} onClick={() => setOpen(c.def.id)}>Inspect preview</button>
                  </>}
            </motion.div>
          )
        })}
      </div>


      {/* Free Roam Exploration Collectibles */}
      {(() => {
        const frCols = freeRoamCollectibleStatus(st)
        const frEarned = frCols.filter((x) => x.earned).length
        return (
          <div style={{ marginTop: 22 }} data-testid="fr-collectibles-section">
            <div className="row spread" style={{ marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>Free Roam Exploration Collectibles</div>
              <span className="chip" style={{ fontSize: 11 }}>{frEarned} / {frCols.length} unlocked</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 12 }}>
              {frCols.map((item) => (
                <div key={item.def.id} data-testid={`fr-collectible-${item.def.id}`} style={{ padding: 14, borderRadius: 12, border: `1px solid ${item.earned ? item.def.colour : 'var(--line)'}`, background: item.earned ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.015)', opacity: item.earned ? 1 : 0.78 }}>
                  <div className="row spread" style={{ marginBottom: 6 }}>
                    <span className="chip" style={{ fontSize: 10, color: item.def.colour, borderColor: item.def.colour }}>{item.def.rarity}</span>
                    <span className={`chip ${item.earned ? 'green' : ''}`} style={{ fontSize: 10 }}>{item.earned ? 'Unlocked' : 'Locked'}</span>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 13 }}>{item.def.name}</div>
                  <div className="dim" style={{ fontSize: 11, marginTop: 4, lineHeight: 1.4 }}>{item.def.rule}</div>
                  <Progress have={item.current} need={item.target} reduce={reduce} colour={item.def.colour} />
                  <div className="mono dim" style={{ fontSize: 10.5, marginTop: 4 }}>{item.readout}</div>
                </div>
              ))}
            </div>
          </div>
        )
      })()}

      <div className="dim" data-testid="collectibles-personal-use" style={{ fontSize: 11, marginTop: 16, lineHeight: 1.5 }}>
        {COLLECTIBLES_PERSONAL_USE} Full-detail models (every Meshy triangle kept). Credits: <button className="btn sm ghost" data-testid="collectibles-credits" onClick={() => go('about')}>About & credits</button>
      </div>
      <AnimatePresence>{sel && <CollectibleInspector key={sel.def.id} c={sel} reduce={reduce} onClose={() => setOpen(null)} />}</AnimatePresence>
    </div>
  )
}

function Progress({ have, need, reduce, colour }: { have: number; need: number; reduce: boolean; colour: string }) {
  return (
    <div style={{ marginTop: 6 }} role="progressbar" aria-valuemin={0} aria-valuemax={need} aria-valuenow={have}>
      <div style={{ height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
        <motion.div initial={reduce ? false : { width: 0 }} animate={{ width: `${(have / Math.max(1, need)) * 100}%` }} transition={{ duration: reduce ? 0 : 0.8 }} style={{ height: '100%', background: colour }} />
      </div>
    </div>
  )
}

function CollectibleInspector({ c, reduce, onClose }: { c: CollectibleStatus; reduce: boolean; onClose: () => void }) {
  const closeBtn = useRef<HTMLButtonElement>(null)
  const [view, setView] = useState<TrophyView | null>('hero')
  useEffect(() => { closeBtn.current?.focus(); const k = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopPropagation(); onClose() } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [])
  const col = RARITY_COLOUR[c.def.rarity]
  return createPortal(
    <motion.div role="dialog" aria-modal="true" aria-label={`${c.def.name} — collectible details`} data-testid="collectible-inspector" onClick={onClose}
      initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduce ? undefined : { opacity: 0 }}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(3,4,8,0.78)', display: 'grid', placeItems: 'center', padding: 20 }}>
      <motion.div onClick={(ev) => ev.stopPropagation()} initial={reduce ? false : { y: 30, scale: 0.97 }} animate={{ y: 0, scale: 1 }} transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 160, damping: 20 }}
        className="card" style={{ width: 'min(960px, 100%)', display: 'grid', gridTemplateColumns: 'minmax(280px, 1.15fr) 1fr', gap: 0, padding: 0, overflow: 'hidden', border: `1px solid ${col}66` }}>
        <div style={{ position: 'relative', minHeight: 420, display: 'flex', flexDirection: 'column', background: 'radial-gradient(ellipse at 50% 45%, #2b2448 0%, #0c1018 70%)' }}>
          <div style={{ position: 'relative', flex: 1, minHeight: 360 }} data-testid="collectible-viewer" data-model={collectibleModelUrl(c.def.file)}>
            <TrophyViewer file={c.def.file} full={{ url: collectibleModelUrl(c.def.file) }} earned={c.earned} still={c.def.still} name={c.def.name} reduce={reduce} view={view} onViewChange={setView} />
            {!c.earned && <div className="chip amber" style={{ position: 'absolute', left: 12, top: 12, zIndex: 2 }}><Lock size={11} /> Locked · silhouette preview</div>}
          </div>
          <div className="row" role="tablist" aria-label="Collectible view" style={{ gap: 6, padding: 10, justifyContent: 'center' }}>
            {TROPHY_VIEWS.map((v) => (
              <button key={v} role="tab" aria-selected={view === v} className="btn sm" data-testid={`collectible-view-${v}`} onClick={() => setView(v)} style={{ borderColor: view === v ? col : undefined, background: view === v ? `${col}22` : undefined }}>{TROPHY_VIEW_LABEL[v]}</button>
            ))}
          </div>
        </div>
        <div style={{ padding: 20, maxHeight: '80vh', overflow: 'auto' }}>
          <div className="row spread"><span className="eyebrow" style={{ color: col }}><Sparkles size={11} /> {RARITY_LABEL[c.def.rarity]} collectible</span><button ref={closeBtn} className="btn sm ghost" onClick={onClose} aria-label="Close" data-testid="collectible-inspector-close"><X size={14} /></button></div>
          <div style={{ fontWeight: 900, fontSize: 26, letterSpacing: '-0.02em', margin: '2px 0 8px' }} data-testid="collectible-inspector-name">{c.def.name}</div>
          <div className="dim" style={{ fontSize: 12.5, marginBottom: 10 }}>{c.def.look}</div>
          <div className="kv" style={{ fontSize: 13 }}>
            <span>Unlock</span><span data-testid="collectible-inspector-rule">{c.def.rule}</span>
            <span>Status</span><span data-testid="collectible-inspector-status">{c.earned ? `Earned ${date(c.at)}` : 'Locked'}</span>
            {!c.earned && <><span>Progress</span><span className="mono">{c.readout}</span></>}
          </div>
          <div className="dim" style={{ fontSize: 11, marginTop: 14, lineHeight: 1.5 }} data-testid="collectible-inspector-credit">{c.def.credit} Model: <span className="mono">{c.def.meshy}</span>.</div>
        </div>
      </motion.div>
    </motion.div>, document.body)
}
