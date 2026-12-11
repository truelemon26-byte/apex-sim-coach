// v1.5 Career → Trophy Room: Liam's Meshy replicas of real trophies in a lit 3D cabinet (broadcast style). Earned ones are
// lit and turn slowly; unearned ones stand as dark silhouettes with how to earn them. Click one to inspect it on a
// turntable with its name, the real trophy it replicates, when it was earned and at which event. Awards for regional
// titles, circuit wins and Car of the Month, and Liam's figure collectibles, have their own shelves. Real data only.
import { AnimatePresence, motion } from 'framer-motion'
import { Award as AwardIcon, Box, Lock, Medal, Trophy as TrophyIcon, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AWARD_MODELS, AWARD_RULES, COLLECTIBLES, REGIONS, TROPHY_COLOUR, TROPHY_PERSONAL_USE, TROPHY_TIER_LABEL, awardSummary, careerFacts, regionModel, roomTrophies,
  type Award, type AwardModelDef, type RegionId, type RoomTrophy, type TrophyTier
} from '@shared/career'
import { Card, CardHead } from '../../components/ui'
import { TrophyCabinet3D, TrophyTurntable, webglOk, type CabinetDetail, type CabinetItem } from '../../components/career/TrophyCabinet3D'
import { TrophyInstaller, trophiesApi } from '../../components/career/TrophyInstaller'
import { useTrophyModels } from '../../lib/trophyModels'
import { TROPHY_SOURCES, estimateGpuBytes, trophyFullUrl } from '@shared/career/trophyInstall'
import { TrophyStill, trophyGlbUrl, useReduce } from '../../components/career/trophies'
import { useCareer } from '../../lib/career'
import { useProfileData } from '../../lib/profileData'
import { useCtx } from './ctx'

type Section = 'achievements' | 'awards' | 'collectibles'
/** Achievement shelves in the 3D cabinet: tier order (championship first), eight to a shelf. */
const PER_SHELF = 8
const date = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const SHOW_MAX = 6

interface Entry { id: string; name: string; file: string | null; still: string; earned: boolean; row: number; scale?: number; colour: string; kind: 'trophy' | 'award' | 'collectible'; trophy?: RoomTrophy; awards?: Award[]; model?: AwardModelDef; rule?: string; credit?: string; sub: string }

export function TrophyRoom() {
  const { st } = useCareer()
  const { go } = useCtx()
  const { sessions } = useProfileData()
  const reduce = useReduce()
  const [section, setSection] = useState<Section>('achievements')
  const [open, setOpen] = useState<string | null>(null)
  const [webgl] = useState(() => webglOk())
  const [failed, setFailed] = useState(false)
  const models = useTrophyModels()
  const [installOpen, setInstallOpen] = useState(false)
  const [detail, setDetail] = useState<CabinetDetail | null>(null)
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
    const regions = REGIONS.filter((r) => ['british', 'european', 'international'].includes(r.id) || awards.region.some((a) => a.region === r.id))
    const reg: Entry[] = regions.map((r) => { const list = awards.region.filter((a) => a.region === r.id); const m = regionModel(r.id as RegionId); return { id: `aw-region-${r.id}`, name: `${r.name}${list.length > 1 ? ` ×${list.length}` : ''}`, file: m.file, still: m.still, earned: list.length > 0, row: 0, scale: 1.1, colour: '#ffb020', kind: 'award', awards: list, model: m, rule: AWARD_RULES.region.rule, sub: 'Regional title' } })
    const circ: Entry[] = awards.circuit.length ? [...awards.circuit].reverse().slice(0, SHOW_MAX).map((a) => ({ id: a.id, name: `${a.name}${(a.count ?? 1) > 1 ? ` ×${a.count}` : ''}`, file: a.model.file, still: a.model.still, earned: true, row: 1, colour: '#ffd23f', kind: 'award', awards: [a], model: a.model, rule: AWARD_RULES.circuit.rule, sub: 'Circuit winner' }))
      : [{ id: 'aw-circuit-none', name: AWARD_MODELS.circuit.name, file: AWARD_MODELS.circuit.file, still: AWARD_MODELS.circuit.still, earned: false, row: 1, colour: '#ffd23f', kind: 'award', awards: [], model: AWARD_MODELS.circuit, rule: AWARD_RULES.circuit.rule, sub: 'Circuit winner' }]
    const mon: Entry[] = awards.month.length ? [...awards.month].reverse().slice(0, SHOW_MAX).map((a) => ({ id: a.id, name: a.name, file: a.model.file, still: a.model.still, earned: true, row: 2, colour: '#22d3ee', kind: 'award', awards: [a], model: a.model, rule: AWARD_RULES.month.rule, sub: 'Car of the Month' }))
      : [{ id: 'aw-month-none', name: AWARD_MODELS.month.name, file: AWARD_MODELS.month.file, still: AWARD_MODELS.month.still, earned: false, row: 2, colour: '#22d3ee', kind: 'award', awards: [], model: AWARD_MODELS.month, rule: AWARD_RULES.month.rule, sub: 'Car of the Month' }]
    // Clubman Cup awards (clubman-cup/<series>/<kind> award ids) on their own shelf, shown only once one is earned
    const cupE: Entry[] = awards.cup.map((a) => ({ id: a.id, name: `${a.name}${(a.count ?? 1) > 1 ? ` ×${a.count}` : ''}`, file: a.model.file, still: a.model.still, earned: true, row: 3, colour: '#ff6b9a', kind: 'award', awards: [a], model: a.model, rule: AWARD_RULES.cup.rule, sub: 'Clubman Cup' }))
    const col: Entry[] = COLLECTIBLES.map((c) => ({ id: c.id, name: c.name, file: c.file, still: c.still, earned: true, row: 0, colour: '#a78bfa', kind: 'collectible', credit: c.credit, sub: 'Collectible figure' }))
    return { achievements: ach, awards: [...reg, ...circ, ...mon, ...cupE], collectibles: col }
  }, [trophies, awards])

  const list = entries[section]
  const items: CabinetItem[] = list.map((e) => { const m = models.info(e.file); return { id: e.id, file: e.file, still: e.still, earned: e.earned, label: e.name, row: e.row, scale: e.scale, full: m && e.file ? { url: trophyFullUrl(e.file), gpuBytes: estimateGpuBytes(m) } : undefined } })
  const sel = open ? list.find((e) => e.id === open) ?? null : null
  const earnedCount = trophies.filter((t) => t.earned).length
  const show3d = webgl && !failed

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
          <div style={{ fontSize: 12.5, lineHeight: 1.45 }}><b>Your original trophy downloads are on this PC.</b> {offer.n} full-detail model{offer.n === 1 ? '' : 's'} can be installed from <span className="mono">{offer.folder}</span> (the cabinet is showing the lower-detail copies until then).</div>
          <div className="row" style={{ gap: 8 }}>
            <button className="btn sm primary" data-testid="trophy-offer-install" onClick={() => { setOffer(null); setInstallOpen(true) }}><Box size={13} /> Install…</button>
            <button className="btn sm" data-testid="trophy-offer-dismiss" onClick={() => { setOffer(null); void (trophiesApi() as unknown as { dismissOffer?: () => Promise<boolean> } | undefined)?.dismissOffer?.() }}>Not now</button>
          </div>
        </div>
      )}

      <div className="row" role="tablist" aria-label="Trophy Room shelves" style={{ gap: 6, marginBottom: 10 }}>
        {([['achievements', 'Achievements', <TrophyIcon key="a" size={13} />], ['awards', 'Championships & awards', <Medal key="b" size={13} />], ['collectibles', 'Collectibles', <Box key="c" size={13} />]] as const).map(([id, label, icon]) => (
          <button key={id} role="tab" aria-selected={section === id} className="btn sm" data-testid={`room-tab-${id}`} onClick={() => { setSection(id); setOpen(null) }}
            style={{ borderColor: section === id ? 'var(--accent)' : undefined, background: section === id ? 'rgba(255,45,85,0.14)' : undefined }}>{icon} {label}</button>
        ))}
      </div>

      <Card hover={false} style={{ padding: 0, overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 20%, #1a2233 0%, #0b0e15 65%, #06070a 100%)' }}>
        {show3d ? (
          <TrophyCabinet3D key={section} items={items} reduce={reduce} onPick={setOpen} onFail={() => setFailed(true)} onDetail={setDetail} paused={!!sel} height={section === 'achievements' ? 470 : 400}
            label={`Interactive 3D trophy cabinet: ${items.filter((i) => i.earned).length} of ${items.length} earned. Drag to look around, click a trophy to inspect it.`} />
        ) : (
          <div className="dim" data-testid="trophy-room-2d-note" style={{ padding: '10px 14px', fontSize: 11.5 }}>3D cabinet unavailable on this PC, so the trophies are shown as studio renders below. Everything else works the same.</div>
        )}
        <div style={{ padding: '6px 14px 10px', fontSize: 11 }} className="dim">{section === 'collectibles' ? 'Liam’s figures from Meshy, on display (not awards).' : 'Lit = earned. Dark silhouettes show what’s still to win.'} {show3d ? 'Drag to look around · click a trophy to inspect.' : ''}
          {show3d && detail && detail.earnedModels > 0 && <span data-testid="trophy-detail-note" data-full={detail.full} data-lower={detail.lower}> · {detail.loading ? `Loading full detail… ${detail.full} of ${detail.earnedModels}` : detail.full === detail.earnedModels ? 'Full detail on every earned trophy.' : `Full detail on ${detail.full} of ${detail.earnedModels} earned trophies; the others show the lower-detail copy${installedCount < TROPHY_SOURCES.length ? ' (install the rest in Settings → Career)' : ' to keep memory in check — open one to see it at full detail'}.`}</span>}
        </div>
      </Card>

      {/* shelf list: the same trophies as accessible buttons (and the whole display when there's no WebGL) */}
      {(section === 'achievements' ? (['championship', 'special', 'gold', 'silver', 'bronze'] as TrophyTier[]).map((t) => ({ key: t, title: TROPHY_TIER_LABEL[t], colour: TROPHY_COLOUR[t], rows: list.filter((e) => e.trophy?.def.tier === t) }))
        : section === 'awards' ? [{ key: 'region', title: AWARD_RULES.region.title, colour: '#ffb020', rows: list.filter((e) => e.row === 0) }, { key: 'circuit', title: AWARD_RULES.circuit.title, colour: '#ffd23f', rows: list.filter((e) => e.row === 1) }, { key: 'month', title: AWARD_RULES.month.title, colour: '#22d3ee', rows: list.filter((e) => e.row === 2) }, ...(awards.cup.length ? [{ key: 'cup', title: AWARD_RULES.cup.title, colour: '#ff6b9a', rows: list.filter((e) => e.row === 3) }] : [])]
        : [{ key: 'co', title: 'Collectibles', colour: '#a78bfa', rows: list }]).map((g) => (
        <div key={g.key} style={{ marginTop: 14 }} data-testid={`room-shelf-${g.key}`}>
          <div className="row" style={{ gap: 8, marginBottom: 6 }}><span style={{ width: 10, height: 10, borderRadius: '50%', background: g.colour, boxShadow: `0 0 10px ${g.colour}` }} /><b>{g.title}</b>
            {section === 'awards' && g.key === 'circuit' && awards.circuit.length > SHOW_MAX && <span className="dim" style={{ fontSize: 11 }}>{awards.circuit.length} venues won · newest {SHOW_MAX} on the shelf</span>}
            {section === 'awards' && g.key === 'month' && awards.monthSoFar && <span className="dim" style={{ fontSize: 11 }} data-testid="month-so-far">This month so far: {awards.monthSoFar.detail} ({awards.monthSoFar.event})</span>}
          </div>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
            {g.rows.map((e, i) => (
              <motion.button key={e.id} data-testid={`room-item-${e.id}`} data-earned={e.earned ? '1' : '0'} onClick={() => setOpen(e.id)}
                initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.03 * i }} whileHover={reduce ? undefined : { y: -4 }}
                aria-label={`${e.name}: ${e.earned ? 'earned' : 'not yet earned'}. Inspect.`}
                style={{ padding: 10, borderRadius: 12, textAlign: 'center', cursor: 'pointer', color: 'inherit', background: e.earned ? `radial-gradient(circle at 50% 25%, ${e.colour}22, rgba(255,255,255,0.02) 70%)` : 'rgba(255,255,255,0.015)', border: `1px solid ${e.earned ? e.colour + '88' : 'var(--line)'}` }}>
                <div style={{ display: 'grid', placeItems: 'center' }}><TrophyStill still={e.still} alt={e.name} size={92} locked={!e.earned} /></div>
                <div style={{ fontWeight: 800, fontSize: 12.5, marginTop: 4 }}>{e.name}</div>
                <div className="dim" style={{ fontSize: 10.5, minHeight: 26 }}>{e.kind === 'trophy' ? (e.earned ? `Earned ${date(e.trophy!.at)}` : e.trophy!.def.hint) : e.kind === 'award' ? (e.earned ? `${e.awards![e.awards!.length - 1]!.detail}` : 'Not yet won') : 'On display'}</div>
                {e.kind === 'trophy' && !e.earned && <ProgressBar have={e.trophy!.progress.have} need={e.trophy!.progress.need} reduce={reduce} />}
              </motion.button>
            ))}
          </div>
        </div>
      ))}
      <div className="dim" style={{ fontSize: 11, marginTop: 14, lineHeight: 1.5 }}>{TROPHY_PERSONAL_USE} Full list with the real trophies and their reference photos: <button className="btn sm ghost" onClick={() => go('about')}>About & credits</button></div>

      <TrophyInstaller open={installOpen} onClose={() => setInstallOpen(false)} />
      <AnimatePresence>{sel && <Inspector key={sel.id} e={sel} reduce={reduce} webgl={show3d} onClose={() => setOpen(null)} goTrophies={() => go('trophies')} />}</AnimatePresence>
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

function Inspector({ e, reduce, webgl, onClose, goTrophies }: { e: Entry; reduce: boolean; webgl: boolean; onClose: () => void; goTrophies: () => void }) {
  const closeBtn = useRef<HTMLButtonElement>(null)
  const [fail, setFail] = useState(false)
  useEffect(() => { closeBtn.current?.focus(); const k = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [])
  const t = e.trophy; const m = t?.model
  const has3d = webgl && !fail && !!trophyGlbUrl(e.file)
  const { info } = useTrophyModels(); const inst = info(e.file)
  return (
    <motion.div role="dialog" aria-modal="true" aria-label={`${e.name} — trophy details`} data-testid="trophy-inspector" onClick={onClose}
      initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={reduce ? undefined : { opacity: 0 }}
      style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(3,4,8,0.78)', display: 'grid', placeItems: 'center', padding: 20 }}>
      <motion.div onClick={(ev) => ev.stopPropagation()} initial={reduce ? false : { y: 30, scale: 0.97 }} animate={{ y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 20 }}
        className="card" style={{ width: 'min(920px, 100%)', display: 'grid', gridTemplateColumns: 'minmax(260px, 1fr) 1.1fr', gap: 0, padding: 0, overflow: 'hidden', border: `1px solid ${e.colour}66` }}>
        <div style={{ position: 'relative', minHeight: 380, background: 'radial-gradient(ellipse at 50% 35%, #26324a 0%, #0c1018 70%)' }}>
          {has3d ? <TrophyTurntable file={e.file!} full={inst && e.file ? { url: trophyFullUrl(e.file), triangles: inst.triangles, maxMap: Math.max(0, ...inst.textures.map((x) => Math.max(x.width, x.height))) } : null} earned={e.earned} reduce={reduce} label={`3D model of ${e.name}. Drag to turn it.`} onFail={() => setFail(true)} />
            : <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><TrophyStill still={e.still} alt={e.name} size={230} locked={!e.earned} /></div>}
          {!e.earned && <div className="chip amber" style={{ position: 'absolute', left: 12, top: 12 }}><Lock size={11} /> Not yet earned</div>}
          {has3d && <div className="dim" style={{ position: 'absolute', left: 12, bottom: 10, fontSize: 11 }}>{reduce ? 'Drag to turn it' : 'Turning · drag to look closer'}</div>}
        </div>
        <div style={{ padding: 20, maxHeight: '80vh', overflow: 'auto' }}>
          <div className="row spread"><span className="eyebrow" style={{ color: e.colour }}>{e.sub}</span><button ref={closeBtn} className="btn sm ghost" onClick={onClose} aria-label="Close" data-testid="inspector-close"><X size={14} /></button></div>
          <div style={{ fontWeight: 900, fontSize: 26, letterSpacing: '-0.02em', margin: '2px 0 8px' }} data-testid="inspector-name">{e.name}</div>
          {t && (
            <div className="kv" style={{ fontSize: 13 }}>
              <span>Achievement</span><span>{t.def.detail}</span>
              <span>Replica of</span><span data-testid="inspector-replica">{m?.replicaOf ?? '—'}{m?.look ? <span className="dim"> — {m.look}</span> : null}</span>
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
          {e.kind === 'collectible' && <div className="dim" style={{ fontSize: 12.5 }}>A figure on the shelf, not an award.</div>}
          <div className="dim" style={{ fontSize: 11, marginTop: 14, lineHeight: 1.5 }} data-testid="inspector-credit">
            {m ? <>{TROPHY_PERSONAL_USE} {m.meshy ? <>Model: <span className="mono">{m.meshy}</span>. </> : <>No Meshy model for this one yet: the replica reference image is shown. </>}Reference photo: {m.refAuthor}, {m.refLicence}, Wikimedia Commons.</>
              : e.model ? e.model.credit : e.credit}
          </div>
          {t && <button className="btn sm" style={{ marginTop: 12 }} onClick={goTrophies}><AwardIcon size={13} /> All unlocks</button>}
        </div>
      </motion.div>
    </motion.div>
  )
}
