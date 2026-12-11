import { AnimatePresence, motion } from 'framer-motion'
import { ArrowLeft, Crown, ExternalLink, Flag as FlagIcon, Loader2, MessageSquareText, Search, Square, Timer, Trophy, User } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Session } from '@shared/types'
import { LEGENDS, outlineOf, myTimesFor, showFeedbackButton, type LegendCard, type MyTimes } from '@shared/legends'
import { LEGEND_SIMS } from '@shared/legends/catalogue'
import { legendFeedback, type LegendFeedback } from '@shared/legends/feedback'
import { Card, CardHead, ease, Page, PageHeader, swap, Toggle } from '../components/ui'
import { Flag } from '../components/profile'
import { useApp } from '../lib/store'
import { useBreakdown } from '../lib/useBreakdown'
import { speak, stopSpeaking, onSpeaking } from '../lib/voice'
import { formatLapTime, simName } from '../lib/format'

const CARDS = LEGENDS.cards
const verified = CARDS.filter((c) => c.record).length

export default function Legends() {
  const { sessions, library } = useApp()
  const [q, setQ] = useState('')
  const [sim, setSim] = useState<string>('all')
  const [recOnly, setRecOnly] = useState(false)
  const [mineOnly, setMineOnly] = useState(false)
  const focus = useApp((x) => x.legendFocus)
  const [open, setOpen] = useState<string | null>(() => (focus && CARDS.some((c) => c.id === focus) ? focus : null))
  useEffect(() => { if (focus) useApp.setState({ legendFocus: null }) }, [focus])

  const times = useMemo(() => {
    const m = new Map<string, MyTimes>()
    for (const c of CARDS) m.set(c.id, myTimesFor(c, sessions, library.entries))
    return m
  }, [sessions, library])

  const list = useMemo(() => {
    const qq = q.trim().toLowerCase()
    return CARDS.filter((c) => (sim === 'all' || c.sims.some((s) => s.sim === sim)) && (!recOnly || c.record) && (!mineOnly || times.get(c.id)?.best)
      && (!qq || `${c.venueName} ${c.layoutName} ${c.country ?? ''} ${c.record?.driver ?? ''} ${c.record?.car ?? ''}`.toLowerCase().includes(qq)))
      .sort((a, b) => Number(!!times.get(b.id)?.best) - Number(!!times.get(a.id)?.best) || Number(!!b.record) - Number(!!a.record) || a.venueName.localeCompare(b.venueName))
  }, [q, sim, recOnly, mineOnly, times])

  const card = open ? CARDS.find((c) => c.id === open) ?? null : null
  const driven = [...times.values()].filter((t) => t.best).length

  return (
    <Page>
      <AnimatePresence mode="wait">
        {card ? (
          <motion.div key="detail" variants={swap} initial="hidden" animate="show" exit="exit">
            <Detail card={card} mine={times.get(card.id)!} onBack={() => { stopSpeaking(); setOpen(null) }} />
          </motion.div>
        ) : (
          <motion.div key="gallery" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}>
            <div data-tour="legends"><PageHeader eyebrow="Legends Challenge" title="Chase the" accent="legends"
              subtitle={<>Every stock circuit in your sims with its real race lap record — the driver, the car and the time — next to your own best lap. Records come only from cited sources; where none can be verified for the exact layout, it says so.</>} /></div>
            <div className="grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
              {[[Crown, 'Layouts', CARDS.length], [Trophy, 'Verified records', verified], [Square, 'No verified record', CARDS.length - verified], [Timer, 'You’ve driven', driven]].map(([I, l, v], i) => {
                const Icon = I as typeof Crown
                return (
                  <motion.div key={l as string} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i, duration: 0.5, ease }} className="card" style={{ padding: 16 }}>
                    <div className="stat-label row" style={{ gap: 6 }}><Icon size={13} />{l as string}</div><div className="stat-value">{v as number}</div>
                  </motion.div>
                )
              })}
            </div>
            <div className="row" style={{ marginTop: 18, gap: 12, flexWrap: 'wrap' }}>
              <div className="row" style={{ position: 'relative', flex: '1 1 240px' }}>
                <Search size={15} style={{ position: 'absolute', left: 12, color: 'var(--text-3)' }} />
                <input className="input" style={{ paddingLeft: 36 }} placeholder="Search circuits, drivers, cars…" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
              <div className="tabs" style={{ flexWrap: 'wrap' }}>
                {[{ id: 'all', label: 'All sims' }, ...LEGEND_SIMS].map((s) => (
                  <button key={s.id} className={`tab ${sim === s.id ? 'active' : ''}`} onClick={() => setSim(s.id)} data-narrate={`${s.label} tracks`}>
                    {sim === s.id && <motion.span layoutId="tab-legendsim" className="tab-bg" />}{s.label}
                  </button>
                ))}
              </div>
              <span className="row" style={{ gap: 14, fontSize: 12.5, whiteSpace: 'nowrap' }}>
                <span className="row" style={{ gap: 8 }}><Toggle on={recOnly} onChange={setRecOnly} label="Records only" /> Records</span>
                <span className="row" style={{ gap: 8 }}><Toggle on={mineOnly} onChange={setMineOnly} label="Driven only" /> Driven</span>
              </span>
            </div>
            {/* v1.4.3: no exit animation here. With the tiles' shared-layout outlines (layoutId) the exiting grid never
                finished, so every filter change left a full invisible grid in the page (DOM and memory growth). */}
            <motion.div key={`${sim}-${recOnly}-${mineOnly}`} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', marginTop: 16, gap: 14 }} variants={swap} initial="hidden" animate="show">
              {list.map((c) => <LegendTile key={c.id} c={c} mine={times.get(c.id)!} onOpen={() => setOpen(c.id)} />)}
            </motion.div>
            {!list.length && <div className="empty">No circuits match.</div>}
            <div className="dim" style={{ fontSize: 11, marginTop: 18, lineHeight: 1.6 }}>{LEGENDS.attribution.records} {LEGENDS.attribution.outlines}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </Page>
  )
}

export function Outline({ card, size, stroke = 3, id, delay = 0 }: { card: LegendCard; size: number; stroke?: number; id?: string; delay?: number }) {
  const o = outlineOf(card)
  if (!o) {
    return (
      <div style={{ width: size, height: size, display: 'grid', placeItems: 'center' }} title="No layout outline available">
        <svg viewBox="0 0 100 100" width={size} height={size}>
          <motion.rect x={14} y={24} width={72} height={52} rx={26} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={2.5} strokeDasharray="6 6"
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.2, delay, ease }} />
          <text x={50} y={54} textAnchor="middle" fontSize={9} fill="rgba(255,255,255,0.35)" fontWeight={700}>NO MAP</text>
        </svg>
      </div>
    )
  }
  const pad = 40
  return (
    <motion.svg layoutId={id} viewBox={`${-pad} ${-pad} ${o.width + pad * 2} ${o.height + pad * 2}`} width={size} height={size} style={{ display: 'block' }}>
      <motion.path d={o.path + 'Z'} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={stroke * 9} strokeLinejoin="round" />
      <motion.path d={o.path + 'Z'} fill="none" stroke="url(#legend-grad)" strokeWidth={stroke * 4} strokeLinejoin="round" strokeLinecap="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, delay, ease: 'easeInOut' }} style={{ filter: 'drop-shadow(0 0 10px rgba(255,45,85,0.45))' }} />
      <defs><linearGradient id="legend-grad" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#ff2d55" /><stop offset="100%" stopColor="#ff9a1a" /></linearGradient></defs>
    </motion.svg>
  )
}

function LegendTile({ c, mine, onOpen }: { c: LegendCard; mine: MyTimes; onOpen: () => void }) {
  const r = c.record
  const gap = r && mine.best ? mine.best.time - r.seconds : null
  return (
    <motion.button className="track-tile" variants={{ hidden: { opacity: 0, y: 14, scale: 0.98 }, show: { opacity: 1, y: 0, scale: 1 } }} whileHover={{ y: -5 }} onClick={onOpen}
      data-narrate={`${c.venueName}, ${c.layoutName}. ${r ? `Record ${r.time} by ${r.driver}` : 'No verified record'}`} style={{ textAlign: 'left' }}>
      <div className="spread" style={{ alignItems: 'flex-start', gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 7 }}>{c.country && <Flag code={c.country} height={11} />}<span className="dim" style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{c.sims.map((s) => simName[s.sim]?.split(' ')[0] ?? s.sim).filter((v, i, a) => a.indexOf(v) === i).join(' · ')}</span></div>
          <div style={{ fontFamily: 'var(--display)', fontWeight: 800, fontStyle: 'italic', fontSize: 20, textTransform: 'uppercase', lineHeight: 1.02, marginTop: 6 }}>{c.venueName}</div>
          <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{c.layoutName}{c.lengthM ? ` · ${(c.lengthM / 1000).toFixed(3)} km` : ''}</div>
        </div>
        <Outline card={c} size={78} id={`legend-outline-${c.id}`} />
      </div>
      <div style={{ marginTop: 12, padding: '10px 12px', borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)' }}>
        {r ? (
          <div className="spread" style={{ alignItems: 'flex-end' }}>
            <div style={{ minWidth: 0 }}>
              <div className="stat-label row" style={{ gap: 5, color: '#ffc83d' }}><Crown size={11} /> Lap record</div>
              <div className="mono" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.1 }}>{r.time}</div>
              <div className="dim" style={{ fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.driver} · {r.year}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="stat-label">You</div>
              <div className="mono" style={{ fontSize: 16, fontWeight: 700, color: mine.best ? 'var(--text)' : 'var(--text-3)' }}>{mine.best ? formatLapTime(mine.best.time) : '—'}</div>
              {gap !== null && <div className="mono" style={{ fontSize: 11, color: gap > 0 ? 'var(--red, #ff5d73)' : 'var(--green)' }}>{gap > 0 ? '+' : '−'}{Math.abs(gap).toFixed(3)}</div>}
            </div>
          </div>
        ) : (
          <div className="spread">
            <div><div className="stat-label">No verified record</div><div className="dim" style={{ fontSize: 11, marginTop: 2 }}>{c.fictional ? 'Fictional circuit' : 'Not published for this layout'}</div></div>
            <div style={{ textAlign: 'right' }}><div className="stat-label">You</div><div className="mono" style={{ fontSize: 16, fontWeight: 700, color: mine.best ? 'var(--text)' : 'var(--text-3)' }}>{mine.best ? formatLapTime(mine.best.time) : '—'}</div></div>
          </div>
        )}
      </div>
    </motion.button>
  )
}

function Detail({ card, mine, onBack }: { card: LegendCard; mine: MyTimes; onBack: () => void }) {
  const { loadSession } = useApp()
  const r = card.record
  const gap = r && mine.best ? mine.best.time - r.seconds : null
  const bestSession = mine.sessions.find((s) => s.id === mine.best?.sessionId)
  const breakdown = useBreakdown(bestSession?.trackKey ?? null)
  const [fb, setFb] = useState<LegendFeedback | null>(null)
  const [busy, setBusy] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  useEffect(() => onSpeaking(setSpeaking), [])
  useEffect(() => { setFb(null) }, [card.id])

  const feedback = async () => {
    setBusy(true)
    try {
      const full = (await Promise.all(mine.sessions.map((s) => loadSession(s.id)))).filter(Boolean) as Session[]
      const f = legendFeedback(card, mine, full, breakdown)
      setFb(f)
      if (f.speech) { stopSpeaking(); speak(f.speech, { priority: 'coach' }) }
    } finally { setBusy(false) }
  }

  return (
    <>
      <div className="row" style={{ gap: 10, marginBottom: 14 }}>
        <button className="btn ghost sm" onClick={onBack} data-narrate="Back to Legends"><ArrowLeft size={15} /> Legends</button>
        <span className="dim" style={{ fontSize: 12 }}>{card.sims.map((s) => `${simName[s.sim] ?? s.sim}${s.layout ? ` (${s.layout})` : ''}`).join(' · ')}</span>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,1fr)', gap: 18 }}>
        <Card hover={false} style={{ padding: 22 }}>
          <div className="row" style={{ gap: 8 }}>{card.country && <Flag code={card.country} height={13} />}<span className="eyebrow" style={{ margin: 0 }}>{card.kind === 'street' ? 'Street circuit' : card.kind === 'oval' ? 'Oval' : 'Circuit'}{card.era ? ` · layout ${card.era}` : ''}</span></div>
          <h1 className="title" style={{ margin: '6px 0 2px' }}>{card.venueName}</h1>
          <div className="muted" style={{ fontSize: 14 }}>{card.layoutName}{card.lengthM ? ` · ${(card.lengthM / 1000).toFixed(3)} km` : ''}</div>
          <div style={{ display: 'grid', placeItems: 'center', marginTop: 10 }}>
            <Outline card={card} size={380} stroke={2.4} id={`legend-outline-${card.id}`} delay={0.15} />
          </div>
          <div className="dim" style={{ fontSize: 10.5, textAlign: 'center' }}>{outlineOf(card) ? 'Outline: Apex, from OpenStreetMap geometry · © OpenStreetMap contributors (ODbL)' : 'No outline available for this layout — placeholder shown.'}</div>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <Card hover={false} glow="rgba(255,200,61,0.10)" style={{ padding: 22 }}>
            <CardHead icon={<Crown size={16} color="#ffc83d" />} title="The legend" right={r ? <span className="chip amber">{r.type}</span> : <span className="chip">No verified record</span>} />
            {r ? (
              <>
                <motion.div className="mono" initial={{ opacity: 0, letterSpacing: '0.3em' }} animate={{ opacity: 1, letterSpacing: '0.02em' }} transition={{ duration: 0.8, ease }} style={{ fontSize: 54, fontWeight: 800, lineHeight: 1, color: '#ffc83d', textShadow: '0 0 24px rgba(255,200,61,0.35)' }}>{r.time}</motion.div>
                <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
                  <Info icon={<User size={13} />} label="Driver" value={r.driver} />
                  <Info icon={<FlagIcon size={13} />} label="Car" value={r.car} />
                  <Info label="Year" value={r.year} />
                  <Info label="Class" value={r.class || '—'} />
                </div>
                <a href={r.source.permalink} target="_blank" rel="noreferrer" className="dim row" style={{ gap: 5, fontSize: 11, marginTop: 12, textDecoration: 'none' }} title={r.source.url}>
                  <ExternalLink size={11} /> Source: Wikipedia — {r.source.title} (revision {r.source.revid}, retrieved {r.source.retrieved}) · CC BY-SA 4.0
                </a>
              </>
            ) : (
              <div className="muted" style={{ fontSize: 13.5, lineHeight: 1.6 }}>{card.noRecordReason ?? 'No verified race lap record could be found for this exact layout, so none is shown.'}</div>
            )}
          </Card>

          <Card hover={false} style={{ padding: 22 }}>
            <CardHead icon={<Timer size={16} />} title="You" right={mine.best ? <span className="chip green">{mine.sessions.length} session{mine.sessions.length === 1 ? '' : 's'}</span> : undefined} />
            {mine.best ? (
              <>
                <div className="row" style={{ gap: 18, alignItems: 'flex-end' }}>
                  <motion.div className="mono" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2, duration: 0.6, ease }} style={{ fontSize: 44, fontWeight: 800, lineHeight: 1 }}>{formatLapTime(mine.best.time)}</motion.div>
                  {gap !== null && <motion.div className="mono" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.45 }} style={{ fontSize: 20, fontWeight: 700, color: gap > 0 ? '#ff5d73' : 'var(--green)', paddingBottom: 4 }}>{gap > 0 ? '+' : '−'}{Math.abs(gap).toFixed(3)} s</motion.div>}
                </div>
                <div className="dim" style={{ fontSize: 12, marginTop: 4 }}>Best overall in the {mine.best.car} · {new Date(mine.best.date).toLocaleDateString('en-GB', { dateStyle: 'medium' })}</div>
                {mine.perCar.length > 0 && (
                  <div style={{ marginTop: 12 }}>
                    <div className="stat-label" style={{ marginBottom: 6 }}>Best per car</div>
                    {mine.perCar.map((pc, i) => (
                      <motion.div key={pc.car} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.06 }} className="spread" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
                        <span>{pc.car}</span><span className="mono">{formatLapTime(pc.time)}{r ? <span className="dim" style={{ marginLeft: 10, fontSize: 11 }}>+{(pc.time - r.seconds).toFixed(3)}</span> : null}</span>
                      </motion.div>
                    ))}
                  </div>
                )}
                {showFeedbackButton(mine) && (
                  <motion.button className="btn primary" style={{ marginTop: 16 }} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} onClick={speaking && fb ? stopSpeaking : feedback} disabled={busy} data-narrate="Feedback">
                    {busy ? <Loader2 size={15} className="spin" /> : speaking && fb ? <Square size={14} /> : <MessageSquareText size={15} />} {speaking && fb ? 'Stop' : 'Feedback'}
                  </motion.button>
                )}
              </>
            ) : (
              <div className="muted" style={{ fontSize: 13.5, lineHeight: 1.6 }}>No recorded lap on this layout yet. Drive it with Apex connected and your best time — and the Feedback button — will appear here.</div>
            )}
          </Card>
        </div>
      </div>

      <AnimatePresence>
        {fb && (
          <motion.div variants={swap} initial="hidden" animate="show" exit="exit" style={{ marginTop: 18 }}>
            <Card hover={false} glow="rgba(34,211,238,0.08)" style={{ padding: 22 }}>
              <CardHead icon={<MessageSquareText size={16} />} title={`Feedback · ${fb.title}`} right={speaking ? <span className="speaking-wave"><i /><i /><i /><i /></span> : undefined} />
              <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
                {fb.sections.map((s, i) => (
                  <motion.div key={s.heading} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i }} style={{ padding: 14, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
                    <div className="card-title" style={{ marginBottom: 8 }}>{s.heading}</div>
                    {s.lines.map((l, j) => <div key={j} style={{ fontSize: 13, lineHeight: 1.55, padding: '4px 0' }}>{l}</div>)}
                  </motion.div>
                ))}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

function Info({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return <div><div className="stat-label row" style={{ gap: 5 }}>{icon}{label}</div><div style={{ fontWeight: 700, fontSize: 14, marginTop: 2 }}>{value}</div></div>
}
