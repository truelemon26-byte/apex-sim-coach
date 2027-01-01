// v1.5 Career → Trophy Room. Trophies sit in the centre of the page (earned lit, unearned as silhouettes).
// Click one for an interactive 3D view, the same kind of orbit the helmet shop uses: drag, zoom, and
// three-quarter / side / rear. Full-detail models come from the install in the app data folder and are
// never decimated. Awards have their own shelf; v1.5.40 moved the collectible figures to Career → Collectibles Room
// (rare career achievements), reached from the quick-jump button here. Real data only.
import { AnimatePresence, motion } from 'framer-motion'
import { Award as AwardIcon, Box, Gem, Lock, Medal, Trophy as TrophyIcon, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AWARD_MODELS, AWARD_RULES, COLLECTIBLES, PODIUM_MODELS, PODIUM_PLACES, podiumTierCounts, bundledTrophyUrl, isBundledTrophy, TROPHY_COLOUR, collectibleStatus, TROPHY_PERSONAL_USE, TROPHY_TIER_LABEL, TROPHY_VIEW_LABEL, TROPHY_VIEWS, awardSummary, careerFacts, regionById, regionModel, roomTrophies,
  type Award, type AwardModelDef, type PodiumPlace, type RegionId, type RoomTrophy, type TrophyTier, type TrophyView
} from '@shared/career'
import { webglOk } from '../../components/career/TrophyCabinet3D'
import { TrophyViewer } from '../../components/career/TrophyViewer'
import { TrophyInstaller, trophiesApi } from '../../components/career/TrophyInstaller'
import { useTrophyModels } from '../../lib/trophyModels'
import { TROPHY_SOURCES, trophyFullUrl } from '@shared/career/trophyInstall'
import { TrophyStill, useReduce } from '../../components/career/trophies'
import { useCareer } from '../../lib/career'
import { useProfileData } from '../../lib/profileData'
import { useCtx } from './ctx'

type Section = 'achievements' | 'awards'
/** Achievement shelves in the 3D cabinet: tier order (championship first), eight to a shelf. */
const PER_SHELF = 8
const date = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const SHOW_MAX = 6

interface Entry { id: string; name: string; file: string | null; still: string; earned: boolean; row: number; scale?: number; colour: string; kind: 'trophy' | 'award'; trophy?: RoomTrophy; awards?: Award[]; model?: AwardModelDef; rule?: string; credit?: string; sub: string }

export function TrophyRoom() {
  const { st } = useCareer()
  const { go } = useCtx()
  const { sessions } = useProfileData()
  const reduce = useReduce()
  const [section, setSection] = useState<Section>('achievements')
  const [open, setOpen] = useState<string | null>(null)
  const [webgl] = useState(() => webglOk())
  const models = useTrophyModels()
  const [installOpen, setInstallOpen] = useState(false)
  const [offer, setOffer] = useState<{ folder: string; n: number } | null>(null)
  const installedCount = models.status ? Object.keys(models.status.installed).length : 0
  // First open: look for the original downloads and offer the install (once; "Not now" is remembered)
  useEffect(() => {
    const t = trophiesApi() as unknown as { detect: () => Promise<{ folders: string[]; offerDismissed: boolean }>; scan: (f?: string[]) => Promise<{ items: { state: string }[]; folders: string[] }> } | undefined
    if (!t || !models.loaded) return
    let off = false
    ;(async () => {
      try {
        const d = await t.detect(); if (off || d.offerDismissed || !d.folders.length) return
        const sc = await t.scan(d.folders); const n = sc.items.filter((i) => i.state !== 'installed').length
        if (!off && n > 0) setOffer({ folder: sc.folders[0] ?? d.folders[0]!, n })
      } catch { /* no offer */ }
    })()
    return () => { off = true }
  }, [models.loaded])
  const facts = useMemo(() => careerFacts(st), [st])
  const trophies = useMemo(() => roomTrophies(st, facts), [st, facts])
  const awards = useMemo(() => awardSummary(st, sessions ?? []), [st, sessions])

  const entries: Record<Section, Entry[]> = useMemo(() => {
    const ach: Entry[] = trophies.map((t, i) => ({ id: t.def.id, name: t.def.name, file: t.model?.file ?? null, still: t.model?.still ?? '', earned: t.earned, row: Math.floor(i / PER_SHELF), scale: t.def.tier === 'championship' ? 1.12 : 1, colour: TROPHY_COLOUR[t.def.tier!], kind: 'trophy', trophy: t, sub: TROPHY_TIER_LABEL[t.def.tier!] }))
    const core: RegionId[] = ['british', 'european', 'international']
    const homeWin = (r?: RegionId) => !!r && r !== 'european' && r !== 'international'
    const reg: Entry[] = core.map((id) => {
      const list = awards.region.filter((a) => id === 'british' ? homeWin(a.region) : a.region === id)
      const m = regionModel(id)
      const named = id === 'british' && list.length && list.every((a) => a.region !== 'british') ? list[list.length - 1]!.name.replace(/ — champion$/, '') : regionById(id)!.name
      return { id: `aw-region-${id}`, name: `${named}${list.length > 1 ? ` ×${list.length}` : ''}`, file: m.file, still: m.still, earned: list.length > 0, row: 0, scale: 1.1, colour: '#ffb020', kind: 'award' as const, awards: list, model: m, rule: AWARD_RULES.region.rule, sub: id === 'international' ? 'International title' : id === 'european' ? 'European title' : 'Regional title' }
    })
    const circ: Entry[] = awards.circuit.length ? [...awards.circuit].reverse().slice(0, SHOW_MAX).map((a) => ({ id: a.id, name: `${a.name}${(a.count ?? 1) > 1 ? ` ×${a.count}` : ''}`, file: a.model.file, still: a.model.still, earned: true, row: 1, colour: '#ffd23f', kind: 'award', awards: [a], model: a.model, rule: AWARD_RULES.circuit.rule, sub: 'Circuit winner' }))
      : [{ id: 'aw-circuit-none', name: AWARD_MODELS.circuit.name, file: AWARD_MODELS.circuit.file, still: AWARD_MODELS.circuit.still, earned: false, row: 1, colour: '#ffd23f', kind: 'award', awards: [], model: AWARD_MODELS.circuit, rule: AWARD_RULES.circuit.rule, sub: 'Circuit winner' }]
    const mon: Entry[] = awards.month.length ? [...awards.month].reverse().slice(0, SHOW_MAX).map((a) => ({ id: a.id, name: a.name, file: a.model.file, still: a.model.still, earned: true, row: 2, colour: '#22d3ee', kind: 'award', awards: [a], model: a.model, rule: AWARD_RULES.month.rule, sub: 'Car of the Month' }))
      : [{ id: 'aw-month-none', name: AWARD_MODELS.month.name, file: AWARD_MODELS.month.file, still: AWARD_MODELS.month.still, earned: false, row: 2, colour: '#22d3ee', kind: 'award', awards: [], model: AWARD_MODELS.month, rule: AWARD_RULES.month.rule, sub: 'Car of the Month' }]
    // Clubman Cup awards (clubman-cup/<series>/<kind> award ids) on their own shelf, shown only once one is earned
    const cupE: Entry[] = awards.cup.map((a) => ({ id: a.id, name: `${a.name}${(a.count ?? 1) > 1 ? ` ×${a.count}` : ''}`, file: a.model.file, still: a.model.still, earned: true, row: 3, colour: '#ff6b9a', kind: 'award', awards: [a], model: a.model, rule: AWARD_RULES.cup.rule, sub: a.awardId?.startsWith('super-car-cup/') ? 'Super Car Cup' : 'Clubman Cup' }))
    // v1.5.42: Liam's 1st / 2nd / 3rd place podium trophies (bundled full detail), lit once you finish a real round in that place
    const pod: Entry[] = PODIUM_PLACES.map((p) => { const a = awards.podium.find((x) => x.model.key === PODIUM_MODELS[p].key); const m = PODIUM_MODELS[p]; return { id: `aw-podium-${p}`, name: `${m.name}${(a?.count ?? 1) > 1 ? ` ×${a!.count}` : ''}`, file: m.file, still: m.still, earned: !!a, row: 4, scale: 1, colour: p === 1 ? '#ffd23f' : p === 2 ? '#d4d4d8' : '#e0a36a', kind: 'award' as const, awards: a ? [a] : [], model: m, rule: AWARD_RULES.podium.rule, sub: 'Podium trophy' } })
    return { achievements: ach, awards: [...pod, ...reg, ...circ, ...mon, ...cupE] }
  }, [trophies, awards])

  const list = entries[section]
  const sel = open ? list.find((e) => e.id === open) ?? null : null
  const earnedCount = trophies.filter((t) => t.earned).length
  const collectiblesEarned = useMemo(() => collectibleStatus(st, facts).filter((c) => c.earned).length, [st, facts])

  return (
    <div data-testid="trophy-room" data-reduced={reduce ? '1' : '0'}>
      {/* broadcast header band */}
      <motion.div initial={reduce ? false : { opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45 }}
        style={{ position: 'relative', overflow: 'hidden', borderRadius: 16, padding: '16px 20px', marginBottom: 14, background: 'linear-gradient(100deg, #0b0e15 0%, #131a27 55%, #1b1220 100%)', border: '1px solid var(--line)' }}>
        <div aria-hidden style={{ position: 'absolute', left: -20, top: 0, bottom: 0, width: 120, background: 'linear-gradient(100deg, var(--accent), transparent)', transform: 'skewX(-18deg)', opacity: 0.55 }} />
        <div className="row spread" style={{ position: 'relative', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="eyebrow" style={{ letterSpacing: '0.3em' }}>Career</div>
            <div style={{ fontWeight: 900, fontStyle: 'italic', fontSize: 30, letterSpacing: '-0.02em', textTransform: 'uppercase' }}>Trophy Room</div>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }} data-testid="trophy-room-stats">
            <button className="btn sm" onClick={() => setInstallOpen(true)} data-testid="trophy-install-open" title="Build the full-detail models from your original Meshy downloads"><Box size={13} /> Install trophy models{models.status ? ` · ${installedCount}/${TROPHY_SOURCES.length}` : ''}</button>
            {[{ k: 'Achievement trophies', v: `${earnedCount} / ${trophies.length}` }, { k: 'Regional titles', v: String(awards.region.length) }, { k: 'Circuit cups', v: String(awards.circuit.length) }, { k: 'Cars of the Month', v: String(awards.month.length) }, ...(awards.cup.length ? [{ k: 'Clubman Cup awards', v: String(awards.cup.length) }] : [])].map((m, i) => (
              <motion.div key={m.k} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.06 }} style={{ padding: '6px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.04)', border: '1px solid var(--line)', minWidth: 120 }}>
                <div className="stat-label">{m.k}</div><div className="mono" style={{ fontWeight: 900, fontSize: 20 }}>{m.v}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </motion.div>

      {offer && (
        <div className="row spread" role="region" aria-label="Install the full-detail trophy models" data-testid="trophy-offer" style={{ gap: 12, flexWrap: 'wrap', padding: '10px 14px', marginBottom: 10, borderRadius: 12, border: '1px solid rgba(34,211,238,0.45)', background: 'rgba(34,211,238,0.07)' }}>
          <div style={{ fontSize: 12.5, lineHeight: 1.45 }}><b>Your original trophy downloads are on this PC.</b> {offer.n} full-detail model{offer.n === 1 ? '' : 's'} can be installed from <span className="mono">{offer.folder}</span>. Until then a trophy shows its picture and asks you to install it.</div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm primary" data-testid="trophy-offer-install" onClick={() => { setOffer(null); setInstallOpen(true) }}><Box size={13} /> Install…</button>
            <button className="btn sm" data-testid="trophy-offer-dismiss" onClick={() => { setOffer(null); void (trophiesApi() as unknown as { dismissOffer?: () => Promise<boolean> } | undefined)?.dismissOffer?.() }}>Not now</button>
          </div>
        </div>
      )}

      <div className="row" role="tablist" aria-label="Trophy Room shelves" style={{ gap: 6, marginBottom: 10 }}>
        {([['achievements', 'Achievements', <TrophyIcon key="a" size={13} />], ['awards', 'Championships & awards', <Medal key="b" size={13} />]] as const).map(([id, label, icon]) => (
          <button key={id} role="tab" aria-selected={section === id} className="btn sm" data-testid={`room-tab-${id}`} onClick={() => { setSection(id); setOpen(null) }}
            style={{ borderColor: section === id ? 'var(--accent)' : undefined, background: section === id ? 'rgba(255,45,85,0.14)' : undefined }}>{icon} {label}</button>
        ))}
        <button className="btn sm" data-testid="room-to-collectibles" onClick={() => go('collectibles')} title="The collectible figures are rare career achievements now, in their own room" style={{ marginLeft: 'auto', borderColor: 'rgba(192,132,252,0.6)' }}><Gem size={13} /> Collectibles Room · {collectiblesEarned} / {COLLECTIBLES.length}</button>
      </div>

      {!webgl && <div className="dim" data-testid="trophy-room-2d-note" style={{ padding: '8px 2px 4px', fontSize: 11.5 }}>3D view unavailable on this PC, so each trophy is shown as its studio render. Pick one to read how it was earned. Everything else works the same.</div>}

      {/* shelves sit in the centre of the page: a short row is centred, not pinned to the bottom under a cabinet */}
      <div data-testid="trophy-room-stage" style={{ maxWidth: 1080, margin: '0 auto' }}>
      {(section === 'achievements' ? (['championship', 'special', 'gold', 'silver', 'bronze'] as TrophyTier[]).map((t) => ({ key: t, title: TROPHY_TIER_LABEL[t], colour: TROPHY_COLOUR[t], rows: list.filter((e) => e.trophy?.def.tier === t) }))
        : [{ key: 'podium', title: AWARD_RULES.podium.title, colour: '#ffd23f', rows: list.filter((e) => e.row === 4) }, { key: 'region', title: AWARD_RULES.region.title, colour: '#ffb020', rows: list.filter((e) => e.row === 0) }, { key: 'circuit', title: AWARD_RULES.circuit.title, colour: '#ffd23f', rows: list.filter((e) => e.row === 1) }, { key: 'month', title: AWARD_RULES.month.title, colour: '#22d3ee', rows: list.filter((e) => e.row === 2) }, ...(awards.cup.length ? [{ key: 'cup', title: AWARD_RULES.cup.title, colour: '#ff6b9a', rows: list.filter((e) => e.row === 3) }] : [])]).map((g) => (
        <div key={g.key} style={{ marginTop: 14 }} data-testid={`room-shelf-${g.key}`}>
          <div className="row" style={{ gap: 8, marginBottom: 6 }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: g.colour, boxShadow: `0 0 10px ${g.colour}` }} /><b>{g.title}</b>
            {section === 'awards' && g.key === 'circuit' && awards.circuit.length > SHOW_MAX && <span className="dim" style={{ fontSize: 11 }}>{awards.circuit.length} venues won · newest {SHOW_MAX} on the shelf</span>}
            {section === 'awards' && g.key === 'month' && awards.monthSoFar && <span className="dim" style={{ fontSize: 11 }} data-testid="month-so-far">This month so far: {awards.monthSoFar.detail} ({awards.monthSoFar.event})</span>}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
            {g.rows.map((e, i) => (
              <motion.button key={e.id} data-testid={`room-item-${e.id}`} data-earned={e.earned ? '1' : '0'} onClick={() => setOpen(e.id)}
                initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.03 * i }} whileHover={reduce ? undefined : { y: -4 }}
                aria-label={`${e.name}: ${e.earned ? 'earned' : 'not yet earned'}. Inspect.`}
                style={{ width: 168, padding: 10, borderRadius: 12, textAlign: 'center', cursor: 'pointer', color: 'inherit', background: e.earned ? `radial-gradient(circle at 50% 25%, ${e.colour}22, rgba(255,255,255,0.02) 70%)` : 'rgba(255,255,255,0.015)', border: `1px solid ${e.earned ? e.colour + '88' : 'var(--line)'}` }}>
                <div style={{ display: 'grid', placeItems: 'center' }}><TrophyStill still={e.still} alt={e.name} size={92} locked={!e.earned} /></div>
                <div style={{ fontWeight: 800, fontSize: 12.5, marginTop: 4 }}>{e.name}</div>
                <div className="dim" style={{ fontSize: 10.5, minHeight: 26 }}>{e.kind === 'trophy' ? (e.earned ? `Earned ${date(e.trophy!.at)}` : e.trophy!.def.hint) : e.earned ? `${e.awards![e.awards!.length - 1]!.detail}` : 'Not yet won'}</div>
                {e.kind === 'trophy' && !e.earned && <ProgressBar have={e.trophy!.progress.have} need={e.trophy!.progress.need} reduce={reduce} />}
              </motion.button>
            ))}
          </div>
        </div>
      ))}
      </div>
      <div className="dim" style={{ fontSize: 11, marginTop: 14, lineHeight: 1.5 }}>Lit = earned. Dark silhouettes show what’s still to win. Liam’s collectible figures are rare career achievements in the Collectibles Room. Click a trophy for the interactive 3D view. {TROPHY_PERSONAL_USE} Full list with the real trophies and their reference photos: <button className="btn sm ghost" onClick={() => go('about')}>About & credits</button></div>

      <TrophyInstaller open={installOpen} onClose={() => setInstallOpen(false)} />
      <AnimatePresence>{sel && <Inspector key={sel.id} e={sel} reduce={reduce} onClose={() => setOpen(null)} goTrophies={() => go('trophies')} />}</AnimatePresence>
    </div>
  )
}

function ProgressBar({ have, need, reduce }: { have: number; need: number; reduce: boolean }) {
  return (
    <div style={{ marginTop: 4 }}>
      <div style={{ height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
        <motion.div initial={reduce ? false : { width: 0 }} animate={{ width: `${(have / Math.max(1, need)) * 100}%` }} transition={{ duration: reduce ? 0 : 0.8 }} style={{ height: '100%', background: 'var(--amber)' }} />
      </div>
      <div className="row" style={{ justifyContent: 'center', gap: 4, fontSize: 10, marginTop: 3 }}><Lock size={9} /><span className="mono">{have.toLocaleString('en-GB')} / {need.toLocaleString('en-GB')}</span></div>
    </div>
  )
}

function Inspector({ e, reduce, onClose, goTrophies }: { e: Entry; reduce: boolean; onClose: () => void; goTrophies: () => void }) {
  const closeBtn = useRef<HTMLButtonElement>(null)
  const [view, setView] = useState<TrophyView | null>('hero')
  useEffect(() => { closeBtn.current?.focus(); const k = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [])
  const t = e.trophy; const m = t?.model
  const { info } = useTrophyModels(); const inst = info(e.file)
  const { st } = useCareer()
  return createPortal(
    <motion.div role="dialog" aria-modal="true" aria-label={`${e.name} — trophy details`} data-testid="trophy-inspector" onClick={onClose}
      initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduce ? undefined : { opacity: 0 }}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(3,4,8,0.78)', display: 'grid', placeItems: 'center', padding: 20 }}>
      <motion.div onClick={(ev) => ev.stopPropagation()} initial={reduce ? false : { y: 30, scale: 0.97 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 20 }}
        className="card" style={{ width: 'min(960px, 100%)', display: 'grid', gridTemplateColumns: 'minmax(280px, 1.15fr) 1fr', gap: 0, padding: 0, overflow: 'hidden', border: `1px solid ${e.colour}66` }}>
        <div style={{ position: 'relative', minHeight: 420, display: 'flex', flexDirection: 'column', background: 'radial-gradient(ellipse at 50% 45%, #26324a 0%, #0c1018 70%)' }}>
          <div style={{ position: 'relative', flex: 1, minHeight: 360 }}>
            <TrophyViewer file={e.file} full={isBundledTrophy(e.file) ? { url: bundledTrophyUrl(e.file!) } : inst && e.file ? { url: trophyFullUrl(e.file) } : null} earned={e.earned} still={e.still} name={e.name} reduce={reduce} view={view} onViewChange={setView} />
            {!e.earned && <div className="chip amber" style={{ position: 'absolute', left: 12, top: 12, zIndex: 2 }}><Lock size={11} /> Not yet earned</div>}
          </div>
          <div className="row" role="tablist" aria-label="Trophy view" style={{ gap: 6, padding: 10, justifyContent: 'center' }}>
            {TROPHY_VIEWS.map((v) => (
              <button key={v} role="tab" aria-selected={view === v} className="btn sm" data-testid={`trophy-view-${v}`} onClick={() => setView(v)} style={{ borderColor: view === v ? e.colour : undefined, background: view === v ? `${e.colour}22` : undefined }}>{TROPHY_VIEW_LABEL[v]}</button>
            ))}
          </div>
        </div>
        <div style={{ padding: 20, maxHeight: '80vh', overflow: 'auto' }}>
          <div className="row spread"><span className="eyebrow" style={{ color: e.colour }}>{e.sub}</span><button ref={closeBtn} className="btn sm ghost" onClick={onClose} aria-label="Close" data-testid="inspector-close"><X size={14} /></button></div>
          <div style={{ fontWeight: 900, fontSize: 26, letterSpacing: '-0.02em', margin: '2px 0 8px' }} data-testid="inspector-name">{e.name}</div>
          {e.id.startsWith('aw-podium-') && e.earned && (() => {
            // v1.5.43 (t571u): podium trophy count per event tier, next to the overall count in the title
            const place = Number(e.id.slice('aw-podium-'.length)) as PodiumPlace
            const tiers = podiumTierCounts(st, place)
            const total = tiers.reduce((a, t) => a + t.count, 0)
            return (
              <div data-testid="inspector-podium-tiers" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '0 0 10px', fontSize: 12 }}>
                <span className="chip" style={{ fontSize: 11 }}>All tiers{total > 1 ? ' ×' + total : ''}</span>
                {tiers.map((t) => <span key={t.key} className="chip" data-testid={'inspector-podium-' + t.key} style={{ fontSize: 11 }}>{t.label}{t.count > 1 ? ' ×' + t.count : ' · 1'}</span>)}
              </div>
            )
          })()}
          {t && (
            <div className="kv" style={{ fontSize: 13 }}>
              <span>Achievement</span><span>{t.def.detail}</span>
              {m?.replicaOf ? <><span>Replica of</span><span data-testid="inspector-replica">{m.replicaOf}{m.look ? <span className="dim"> — {m.look}</span> : null}</span></> : <><span>Trophy</span><span data-testid="inspector-replica">Liam’s own design{m?.look ? <span className="dim"> — {m.look}</span> : null}</span></>}
              <span>Earned</span><span data-testid="inspector-earned">{t.earned ? date(t.at) : 'Not yet'}</span>
              {t.earned ? <><span>Event</span><span data-testid="inspector-event">{t.event}</span></> : <><span>How to earn</span><span data-testid="inspector-hint">{t.def.hint} <span className="mono dim">({t.progress.have.toLocaleString('en-GB')} / {t.progress.need.toLocaleString('en-GB')})</span></span></>}
            </div>
          )}
          {e.kind === 'award' && (
            <>
              <div className="kv" style={{ fontSize: 13 }}><span>Trophy</span><span>{e.model?.name} <span className="dim">— {e.model?.look}</span></span></div>
              {e.awards && e.awards.length > 0 ? (
                <ul style={{ margin: '10px 0 0', paddingLeft: 18, fontSize: 12.5, lineHeight: 1.6 }} data-testid="inspector-awards">
                  {e.awards.map((a) => <li key={a.id}><b>{a.name}</b>{a.count && (a.kind === 'circuit' || a.kind === 'cup') && a.count > 1 ? ` ×${a.count}` : ''} · {a.detail} · {a.event} · <span className="dim">{date(a.at)}</span></li>)}
                </ul>
              ) : <div className="dim" style={{ fontSize: 12.5, marginTop: 8 }} data-testid="inspector-hint">How to win it: {e.rule}</div>}
              {e.awards && e.awards.length > 0 && <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>{e.rule}</div>}
            </>
          )}
          <div className="dim" style={{ fontSize: 11, marginTop: 14, lineHeight: 1.5 }} data-testid="inspector-credit">
            {m ? (m.replicaOf ? <>{TROPHY_PERSONAL_USE} {m.meshy ? <>Model: <span className="mono">{m.meshy}</span>. </> : <>No Meshy model for this one yet: the replica reference image is shown. </>}Reference photo: {m.refAuthor}, {m.refLicence}, Wikimedia Commons.</> : <>3D model made by Liam Gate in Meshy{m.meshy ? <> (<span className="mono">{m.meshy}</span>)</> : null}. Full detail, bundled with the app.</>)
              : e.model ? e.model.credit : e.credit}
          </div>
          {t && <button className="btn sm" style={{ marginTop: 12 }} onClick={goTrophies}><AwardIcon size={13} /> All unlocks</button>}
        </div>
      </motion.div>
    </motion.div>, document.body)
}
