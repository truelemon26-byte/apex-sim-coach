import { AnimatePresence, motion } from 'framer-motion'
import { BookOpenCheck, Car, Check, ChevronRight, ExternalLink, GraduationCap, Lightbulb, Loader2, Map as MapIcon, RefreshCw, Search, Sparkles, Square, Volume2, Wrench } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { SimId } from '@shared/types'
import type { TrackEntry } from '@shared/tracklib/library'
import { GROUPS, SIM_LABEL, SYSTEMS, systemById, type MechSystem, type SimKey } from '@shared/mechanics/systems'
import { buildProfile, personalEvidence, recommendSetup, type SetupAdvice } from '@shared/mechanics/recommend'
import { builtinCars, CLASS_LABEL, genericCar, GENERIC_CLASSES, type CarEntry } from '@shared/cars'
import { cardForSession, outlineOf } from '@shared/legends'
import { ALL_WEEKS } from '@shared/programme/curriculum'
import { Card, CardHead, ease, Page, PageHeader, swap, Tabs } from '../components/ui'
import { Diagram } from '../components/mechanics/Diagram'
import { useApp } from '../lib/store'
import { useBreakdown } from '../lib/useBreakdown'
import { reportFor, useAllSessions } from '../lib/useSession'
import { onSpeaking, speak, stopSpeaking } from '../lib/voice'
import { simName } from '../lib/format'

type View = 'learn' | 'setup'
const SIM_KEY: Partial<Record<SimId, SimKey>> = { ac: 'ac', acc: 'acc', ams2: 'ams2', pcars2: 'ams2', iracing: 'iracing', lmu: 'lmu', rf2: 'lmu', f1: 'f1', gt7: 'gt7' }

function useSpeaking() { const [s, set] = useState(false); useEffect(() => onSpeaking(set), []); return s }

export default function Mechanics() {
  const { mechanicsFocus } = useApp()
  const [view, setView] = useState<View>('learn')
  useEffect(() => { if (mechanicsFocus) setView('learn') }, [mechanicsFocus])
  return (
    <Page>
      <PageHeader eyebrow="Car mechanics & setup" title="Know your" accent="car"
        subtitle={<>What every mechanical setting does — brakes, engine maps, diff, gearing, tyres, alignment, suspension, aero and fuel — and where to start for the track and car you pick. Starting points with reasons, not magic numbers.</>}
        right={<Tabs id="mech-view" value={view} onChange={(v) => { stopSpeaking(); setView(v) }} options={[{ value: 'learn', label: 'Explainers' }, { value: 'setup', label: 'Setup by track & car' }]} />} />
      <AnimatePresence mode="wait">
        {/* variant labels (not inline objects): <Card> uses `variants={rise}` and only animates in when an
            ancestor propagates hidden→show. Inline initial/animate objects left every remounted Card stuck
            at `hidden` (opacity 0) after a topic switch — the 1.4.1 "blank Explainer" bug. */}
        <motion.div key={view} variants={swap} initial="hidden" animate="show" exit="exit">
          {view === 'learn' ? <Learn /> : <Setup />}
        </motion.div>
      </AnimatePresence>
    </Page>
  )
}

// ───────────────────────────────────────────────────────────── explainers

export function Learn() {
  const { mechanicsFocus, progress, saveProgress, go } = useApp()
  const [id, setId] = useState(mechanicsFocus && systemById(mechanicsFocus) ? mechanicsFocus : SYSTEMS[0].id)
  const learned = new Set(progress.mechanicsLearned ?? [])
  const sys = systemById(id)!
  const toggleLearned = () => {
    const next = new Set(learned)
    if (next.has(id)) next.delete(id); else next.add(id)
    const ach = new Set(progress.achievements)
    if (next.size >= 5) ach.add('mechanic-5')
    if (next.size >= SYSTEMS.length) ach.add('mechanic-all')
    saveProgress({ ...progress, mechanicsLearned: [...next], achievements: [...ach] })
  }
  return (
    <div className="grid" style={{ gridTemplateColumns: '270px minmax(0,1fr)', gap: 18, alignItems: 'start' }}>
      <Card hover={false} style={{ padding: 14 }}>
        <div className="spread" style={{ marginBottom: 8 }}><span className="stat-label">Systems</span><span className="chip green">{learned.size}/{SYSTEMS.length} learned</span></div>
        <div style={{ height: 4, borderRadius: 4, background: 'rgba(255,255,255,0.06)', overflow: 'hidden', marginBottom: 10 }}>
          <motion.div animate={{ width: `${(learned.size / SYSTEMS.length) * 100}%` }} transition={{ duration: 0.8, ease }} style={{ height: '100%', background: 'var(--grad)' }} />
        </div>
        {GROUPS.map((g, gi) => (
          <div key={g} style={{ marginBottom: 6 }}>
            <div className="nav-section" style={{ padding: '6px 6px 2px' }}>{g}</div>
            {SYSTEMS.filter((s) => s.group === g).map((s, i) => (
              <motion.button key={s.id} className={`nav-item ${s.id === id ? 'active' : ''}`} style={{ width: '100%', fontSize: 13 }}
                initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.02 * (gi * 3 + i) }}
                onClick={() => { stopSpeaking(); setId(s.id) }} data-narrate={s.name}>
                {s.id === id && <motion.span layoutId="mech-bg" className="nav-bg" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
                <span style={{ flex: 1, textAlign: 'left' }}>{s.name}</span>
                {learned.has(s.id) && <Check size={14} color="var(--green)" />}
              </motion.button>
            ))}
          </div>
        ))}
      </Card>
      <AnimatePresence mode="wait">
        <motion.div key={sys.id} variants={swap} initial="hidden" animate="show" exit="exit" data-testid="mech-explainer">
          <Explainer sys={sys} learned={learned.has(sys.id)} onLearned={toggleLearned} onWeek={() => go('programme')} />
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Explainer({ sys, learned, onLearned, onWeek }: { sys: MechSystem; learned: boolean; onLearned: () => void; onWeek: () => void }) {
  const sims = Object.keys(sys.sims) as SimKey[]
  const [sim, setSim] = useState<SimKey>(sims[0])
  const speaking = useSpeaking()
  const weeks = sys.academy.map((w) => ALL_WEEKS.find((x) => x.id === w)).filter(Boolean)
  const talk = () => { if (speaking) return stopSpeaking(); stopSpeaking(); speak(`${sys.name}. ${sys.what} ${sys.tip}`, { priority: 'coach' }) }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Card hover={false} style={{ padding: 22 }} data-testid="mech-header">
        <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) 340px', gap: 22, alignItems: 'center' }}>
          <div>
            <div className="eyebrow" style={{ margin: 0 }}>{sys.group}</div>
            <h2 className="title" style={{ fontSize: 34, margin: '4px 0 6px' }}>{sys.name}</h2>
            <div className="muted" style={{ fontSize: 13, marginBottom: 10 }}>{sys.short}</div>
            <p style={{ fontSize: 14.5, lineHeight: 1.65, margin: 0 }}>{sys.what}</p>
            <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
              <motion.button className="btn primary sm" whileTap={{ scale: 0.96 }} onClick={talk} data-narrate={`Explain ${sys.name}`}>{speaking ? <Square size={13} /> : <Volume2 size={14} />} {speaking ? 'Stop' : 'Explain it to me'}</motion.button>
              <motion.button className={`btn sm ${learned ? '' : 'ghost'}`} whileTap={{ scale: 0.96 }} onClick={onLearned} data-narrate={learned ? 'Marked as learned' : 'Mark as learned'}>{learned ? <Check size={14} color="var(--green)" /> : <BookOpenCheck size={14} />} {learned ? 'Learned' : 'Mark as learned'}</motion.button>
            </div>
          </div>
          <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.5, ease }} data-testid="mech-diagram" style={{ padding: 10, borderRadius: 16, background: 'rgba(255,255,255,0.025)', border: '1px solid var(--line)' }}>
            <Diagram kind={sys.diagram} size={320} />
          </motion.div>
        </div>
      </Card>

      <div className="grid" style={{ gridTemplateColumns: '1.2fr 1fr', gap: 18 }}>
        <Card hover={false} data-testid="mech-how">
          <CardHead icon={<Sparkles size={16} />} title="How it works" />
          {sys.how.map((h, i) => (
            <motion.div key={h} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.07 }} className="row" style={{ gap: 10, alignItems: 'flex-start', padding: '7px 0', borderBottom: '1px solid var(--line)', fontSize: 13.5 }}>
              <span style={{ width: 20, height: 20, borderRadius: 6, background: 'rgba(255,45,85,0.18)', color: 'var(--accent)', display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 700, flex: 'none' }}>{i + 1}</span>{h}
            </motion.div>
          ))}
        </Card>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[['More / higher', sys.more, 'var(--accent)'], ['Less / lower', sys.less, 'var(--cyan)']].map(([l, t, c], i) => (
            <motion.div key={l} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.1 }} className="card" data-testid={i === 0 ? 'mech-more' : 'mech-less'} style={{ padding: 16, borderLeft: `3px solid ${c}` }}>
              <div className="stat-label" style={{ color: c }}>{l}</div><div style={{ fontSize: 13.5, marginTop: 4, lineHeight: 1.5 }}>{t}</div>
            </motion.div>
          ))}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="card" data-testid="mech-tip" style={{ padding: 16 }}>
            <div className="stat-label row" style={{ gap: 6, color: '#ffc83d' }}><Lightbulb size={13} /> Tip</div><div style={{ fontSize: 13.5, marginTop: 4, lineHeight: 1.5 }}>{sys.tip}</div>
          </motion.div>
        </div>
      </div>

      <Card hover={false} data-testid="mech-symptoms">
        <CardHead icon={<Wrench size={16} />} title="Symptom → fix" />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.2fr', gap: 0, fontSize: 13 }}>
          {['If you feel…', 'Try…', 'Why'].map((h) => <div key={h} className="stat-label" style={{ padding: '6px 10px' }}>{h}</div>)}
          {sys.symptoms.map((s, i) => (
            <motion.div key={s.symptom} style={{ display: 'contents' }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 + i * 0.08 }}>
              <div style={{ padding: '10px', borderTop: '1px solid var(--line)', fontWeight: 600 }}>{s.symptom}</div>
              <div style={{ padding: '10px', borderTop: '1px solid var(--line)', color: 'var(--green)' }}>{s.fix}</div>
              <div className="muted" style={{ padding: '10px', borderTop: '1px solid var(--line)' }}>{s.why}</div>
            </motion.div>
          ))}
        </div>
      </Card>

      <div className="grid" style={{ gridTemplateColumns: '1.4fr 1fr', gap: 18 }}>
        <Card hover={false}>
          <CardHead icon={<Car size={16} />} title="Where to find it in each sim" />
          <div className="tabs" style={{ flexWrap: 'wrap', marginBottom: 12 }}>
            {sims.map((s) => <button key={s} className={`tab ${sim === s ? 'active' : ''}`} onClick={() => setSim(s)}>{sim === s && <motion.span layoutId={`tab-mechsim-${sys.id}`} className="tab-bg" />}{SIM_LABEL[s]}</button>)}
          </div>
          <AnimatePresence mode="wait"><motion.div key={sim} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ fontSize: 13.5, lineHeight: 1.6 }}>{sys.sims[sim]}</motion.div></AnimatePresence>
          <div className="dim" style={{ fontSize: 11, marginTop: 10 }}>Menu names vary by car and game version.</div>
        </Card>
        <Card hover={false}>
          <CardHead icon={<GraduationCap size={16} />} title="Academy" />
          <div className="muted" style={{ fontSize: 12.5, marginBottom: 8 }}>Supports these programme lessons. Marking explainers as learned counts toward the Spanner in Hand and Race Engineer achievements.</div>
          {weeks.map((w) => (
            <motion.button key={w!.id} className="row" whileHover={{ x: 4 }} onClick={onWeek} style={{ width: '100%', gap: 8, padding: '8px 10px', borderRadius: 10, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)', marginBottom: 6, color: 'inherit', cursor: 'pointer', textAlign: 'left' }} data-narrate={`Programme: ${w!.title}`}>
              <span className="chip">M{w!.month} · W{w!.week}</span><span style={{ flex: 1, fontSize: 13 }}>{w!.title}</span><ChevronRight size={14} />
            </motion.button>
          ))}
        </Card>
      </div>
    </div>
  )
}

// ───────────────────────────────────────────────────────────── setup

function Setup() {
  const { library, carLibrary, refreshCars, carScanning, profile, sessions } = useApp()
  const [q, setQ] = useState('')
  const [sim, setSim] = useState<string>('all')
  const [trackKey, setTrackKey] = useState<string | null>(null)
  const [carKey, setCarKey] = useState<string | null>(null)
  const [cq, setCq] = useState('')
  const entry = library.entries.find((e) => e.key === trackKey) ?? null

  const drivenKeys = useMemo(() => new Set(sessions.filter((s) => !s.demo && s.trackKey).map((s) => s.trackKey!)), [sessions])
  const sims = useMemo(() => ['all', ...Array.from(new Set(library.entries.filter((e) => e.sim !== 'demo').map((e) => e.sim)))], [library])
  const tracks = useMemo(() => {
    const qq = q.trim().toLowerCase()
    return library.entries.filter((e) => e.sim !== 'demo' && (sim === 'all' || e.sim === sim) && (!qq || `${e.name} ${e.layoutName ?? ''} ${e.country ?? ''}`.toLowerCase().includes(qq)))
      .sort((a, b) => Number(drivenKeys.has(b.key)) - Number(drivenKeys.has(a.key)) || a.name.localeCompare(b.name))
  }, [library, q, sim, drivenKeys])

  const cars = useMemo(() => {
    if (!entry) return []
    const scanned = carLibrary.cars.filter((c) => c.sim === entry.sim)
    const base = scanned.length ? scanned : builtinCars(entry.sim)
    const qq = cq.trim().toLowerCase()
    return [...base, ...GENERIC_CLASSES.map((c) => genericCar(entry.sim, c))].filter((c) => !qq || `${c.name} ${CLASS_LABEL[c.class]}`.toLowerCase().includes(qq))
  }, [entry, carLibrary, cq])
  const car = cars.find((c) => c.key === carKey) ?? null
  useEffect(() => { setCarKey(null); setCq('') }, [trackKey])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div className="row" style={{ gap: 10 }}>
        {[['1', 'Track', entry ? `${entry.name}${entry.layoutName ? ' · ' + entry.layoutName : ''}` : 'Pick a track'], ['2', 'Car', car ? car.name : entry ? 'Pick a car' : '—'], ['3', 'Setup', car && entry ? 'Ready' : '—']].map(([n, l, v], i) => (
          <motion.div key={n} className="card" style={{ padding: '10px 14px', flex: 1, borderColor: (i === 0 && !entry) || (i === 1 && entry && !car) || (i === 2 && car) ? 'var(--accent)' : undefined }} layout>
            <div className="stat-label">{n} · {l}</div><div style={{ fontWeight: 700, fontSize: 13.5, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{v}</div>
          </motion.div>
        ))}
      </div>

      <div className="grid" style={{ gridTemplateColumns: entry ? '1fr 1fr' : '1fr', gap: 18 }}>
        <Card hover={false} style={{ padding: 16 }}>
          <CardHead icon={<MapIcon size={16} />} title="Choose a track" right={<span className="dim" style={{ fontSize: 11.5 }}>{tracks.length} in your library · mods included</span>} />
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            <div className="row" style={{ position: 'relative', flex: '1 1 200px' }}>
              <Search size={14} style={{ position: 'absolute', left: 12, color: 'var(--text-3)' }} />
              <input className="input" style={{ paddingLeft: 34 }} placeholder="Search tracks…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <select className="input" style={{ width: 160 }} value={sim} onChange={(e) => setSim(e.target.value)}>{sims.map((s) => <option key={s} value={s}>{s === 'all' ? 'All sims' : simName[s] ?? s}</option>)}</select>
          </div>
          <div style={{ maxHeight: 300, overflowY: 'auto', display: 'grid', gridTemplateColumns: entry ? '1fr' : 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8, paddingRight: 4 }}>
            {tracks.slice(0, 200).map((e, i) => <TrackPick key={e.key} e={e} i={i} active={e.key === trackKey} driven={drivenKeys.has(e.key)} onClick={() => { stopSpeaking(); setTrackKey(e.key) }} />)}
            {!tracks.length && <div className="dim" style={{ padding: 10 }}>No tracks — rescan in Track Library.</div>}
          </div>
        </Card>
        <AnimatePresence>
          {entry && (
            <motion.div key="cars" variants={swap} initial="hidden" animate="show" exit="exit">
              <Card hover={false} style={{ padding: 16, height: '100%' }}>
                <CardHead icon={<Car size={16} />} title={`Choose a car · ${simName[entry.sim] ?? entry.sim}`}
                  right={<button className="btn ghost sm" onClick={() => refreshCars(true)} disabled={carScanning} data-narrate="Rescan cars">{carScanning ? <Loader2 size={13} className="spin" /> : <RefreshCw size={13} />} Rescan</button>} />
                <div className="row" style={{ position: 'relative', marginBottom: 10 }}>
                  <Search size={14} style={{ position: 'absolute', left: 12, color: 'var(--text-3)' }} />
                  <input className="input" style={{ paddingLeft: 34 }} placeholder="Search cars or classes…" value={cq} onChange={(e) => setCq(e.target.value)} />
                </div>
                <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, paddingRight: 4 }}>
                  {cars.slice(0, 250).map((c, i) => <CarPick key={c.key} c={c} i={i} active={c.key === carKey} onClick={() => { stopSpeaking(); setCarKey(c.key) }} />)}
                </div>
                <div className="dim" style={{ fontSize: 11, marginTop: 8 }}>{carLibrary.reports.find((r) => r.sim === entry.sim)?.note ?? (carLibrary.cars.some((c) => c.sim === entry.sim) ? 'Cars found on this PC.' : 'Built-in roster / generic classes for this sim.')}</div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait">
        {entry && car && <motion.div key={entry.key + car.key} variants={swap} initial="hidden" animate="show" exit="exit">
          <SetupResult entry={entry} car={car} beginner={profile.level === 'casual'} />
        </motion.div>}
      </AnimatePresence>
    </div>
  )
}

function TrackPick({ e, i, active, driven, onClick }: { e: TrackEntry; i: number; active: boolean; driven: boolean; onClick: () => void }) {
  return (
    <motion.button onClick={onClick} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 20) * 0.02 }} whileHover={{ x: 3 }}
      className="row" data-narrate={`${e.name}${e.layoutName ? ', ' + e.layoutName : ''}`}
      style={{ gap: 10, padding: '9px 12px', borderRadius: 12, border: `1px solid ${active ? 'var(--accent)' : 'var(--line)'}`, background: active ? 'rgba(255,45,85,0.10)' : 'rgba(255,255,255,0.02)', color: 'inherit', cursor: 'pointer', textAlign: 'left', position: 'relative' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 13.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.name}</div>
        <div className="dim" style={{ fontSize: 11 }}>{simName[e.sim] ?? e.sim}{e.layoutName ? ` · ${e.layoutName}` : ''}{e.lengthM ? ` · ${(e.lengthM / 1000).toFixed(2)} km` : ''}</div>
      </div>
      {e.isMod && <span className="chip violet">Mod</span>}
      {driven && <span className="chip green">Driven</span>}
    </motion.button>
  )
}

function CarPick({ c, i, active, onClick }: { c: CarEntry; i: number; active: boolean; onClick: () => void }) {
  return (
    <motion.button onClick={onClick} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 20) * 0.02 }} whileHover={{ x: 3 }}
      className="row" data-narrate={c.name}
      style={{ gap: 10, padding: '8px 12px', borderRadius: 12, border: `1px solid ${active ? 'var(--accent)' : 'var(--line)'}`, background: active ? 'rgba(255,45,85,0.10)' : 'rgba(255,255,255,0.02)', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</div>
        <div className="dim" style={{ fontSize: 11 }}>{CLASS_LABEL[c.class]}{c.drivetrain ? ` · ${c.drivetrain}` : ''}{c.bhp ? ` · ${c.bhp} bhp` : ''}</div>
      </div>
      {c.isMod && <span className="chip violet">Mod</span>}
      {c.id === c.class && c.key.includes(':class:') && <span className="chip">Class</span>}
    </motion.button>
  )
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '')

function SetupResult({ entry, car, beginner }: { entry: TrackEntry; car: CarEntry; beginner: boolean }) {
  const { library, openMechanics } = useApp()
  const all = useAllSessions()
  const breakdown = useBreakdown(entry.key)
  const speaking = useSpeaking()
  const card = useMemo(() => cardForSession({ sim: entry.sim, track: `${entry.name}${entry.layoutName ? ' - ' + entry.layoutName : ''}`, trackKey: entry.key }, library.entries), [entry, library])
  const generic = car.key.includes(':class:')
  const { advice, basis } = useMemo(() => {
    const here = all.filter((s) => !s.demo && s.trackKey === entry.key)
    const sameCar = generic ? [] : here.filter((s) => norm(s.car) === norm(car.name) || norm(s.car) === norm(car.id) || norm(s.car).includes(norm(car.name)))
    const used = sameCar.length ? sameCar : []
    const pe = used.length ? personalEvidence(used, used.map((s) => reportFor(s).findings)) : null
    const profile = buildProfile({ breakdown: breakdown && breakdown.provenance !== 'none' ? breakdown : null, card, outline: card ? outlineOf(card) : null })
    const advice: SetupAdvice = recommendSetup({ sim: entry.sim, car, trackName: `${entry.name}${entry.layoutName ? ' ' + entry.layoutName : ''}`, profile, personal: pe, beginner })
    return { advice, basis: { profile, sessions: used.length, otherCars: here.length - used.length } }
  }, [all, entry, car, breakdown, card, beginner, generic])
  const simKey = SIM_KEY[entry.sim]
  const talk = () => { if (speaking) return stopSpeaking(); stopSpeaking(); speak(advice.speech, { priority: 'coach' }) }

  return (
    <Card hover={false} glow="rgba(53,242,154,0.08)" style={{ padding: 22 }}>
      <div className="spread" style={{ alignItems: 'flex-start', gap: 16 }}>
        <div>
          <div className="eyebrow" style={{ margin: 0 }}>Setup starting points</div>
          <h2 className="title" style={{ fontSize: 28, margin: '4px 0' }}>{advice.headline}</h2>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            <span className="chip">{CLASS_LABEL[car.class]}</span>{car.drivetrain && <span className="chip">{car.drivetrain}</span>}
            {advice.downforce !== 'unknown' && <span className={`chip ${advice.downforce === 'high' ? 'amber' : advice.downforce === 'low' ? 'cyan' : ''}`}>Downforce: {advice.downforce}</span>}
            {basis.sessions > 0 && <span className="chip green">Personalised · {basis.sessions} session{basis.sessions === 1 ? '' : 's'}</span>}
          </div>
        </div>
        <motion.button className="btn primary" whileTap={{ scale: 0.96 }} onClick={talk} data-narrate="Speak setup advice">{speaking ? <Square size={14} /> : <Volume2 size={15} />} {speaking ? 'Stop' : 'Speak'}</motion.button>
      </div>
      <div className="grid" style={{ gridTemplateColumns: '1fr 2.2fr', gap: 18, marginTop: 16 }}>
        <div style={{ padding: 14, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
          <div className="stat-label" style={{ marginBottom: 6 }}>Track character</div>
          {advice.profileSummary.length ? advice.profileSummary.map((l) => <div key={l} style={{ fontSize: 12.5, lineHeight: 1.5, padding: '3px 0' }}>{l}</div>) : <div className="dim" style={{ fontSize: 12.5 }}>Not known yet.</div>}
          <div className="dim" style={{ fontSize: 11, marginTop: 8 }}>{basis.profile.sourceNote}</div>
          {basis.sessions === 0 && <div className="dim" style={{ fontSize: 11, marginTop: 8 }}>{generic ? 'Generic class selected — pick your actual car to personalise from telemetry.' : basis.otherCars ? `You have ${basis.otherCars} session(s) here in other cars; drive this car here to personalise.` : 'No laps here in this car yet — advice will personalise once you drive it.'}</div>}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {advice.items.map((r, i) => {
            const sys = systemById(r.system)
            return (
              <motion.div key={r.title + i} initial={{ opacity: 0, x: 14 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }}
                style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid var(--line)', borderLeft: `3px solid ${r.personal ? 'var(--green)' : r.priority === 1 ? 'var(--accent)' : r.priority === 2 ? '#ffc83d' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)' }}>
                <div className="spread" style={{ gap: 10 }}>
                  <div className="row" style={{ gap: 8 }}><span style={{ fontWeight: 700, fontSize: 13.5 }}>{r.title}</span>{r.personal && <span className="chip green">From your telemetry</span>}{r.priority === 1 && !r.personal && <span className="chip red">Do first</span>}</div>
                  {sys && <button className="btn ghost sm" onClick={() => openMechanics(sys.id)} data-narrate={`Learn about ${sys.name}`}>Learn <ChevronRight size={13} /></button>}
                </div>
                <div style={{ fontSize: 13.5, marginTop: 4, lineHeight: 1.5 }}>{r.direction}</div>
                <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>Why: {r.reason}</div>
                {r.exact && <a href={r.exact.citation.url} target="_blank" rel="noreferrer" className="row" style={{ gap: 5, fontSize: 11.5, marginTop: 6, color: 'var(--cyan)', textDecoration: 'none' }} title={r.exact.citation.quote}><ExternalLink size={11} /> {r.exact.value} — {r.exact.citation.title}</a>}
                {sys && simKey && sys.sims[simKey] && <div className="dim" style={{ fontSize: 11, marginTop: 4 }}>In {SIM_LABEL[simKey]}: {sys.sims[simKey]}</div>}
              </motion.div>
            )
          })}
          <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>{advice.caveat}</div>
        </div>
      </div>
    </Card>
  )
}
