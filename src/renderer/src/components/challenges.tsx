// Challenges UI pieces: tier map, stage detail, live HUD, reward celebration, trophy cabinet, entry cards.
import { AnimatePresence, motion } from 'framer-motion'
import { Award, CheckCircle2, ChevronRight, CloudRain, CloudSun, Flag as FlagIcon, Fuel, Gauge, History, Info, Lock, Minimize2, Play, Repeat, Sparkles, Square, Sun, Timer, Trophy, X, XCircle, Zap } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import {
  ALL_CHALLENGES, GATE_TESTS, STAGES, TIERS, challengeById, currentTitle, fmt, fmtTotal, liveNumbers, stageStatus, unlockedMonth, weatherVerifiable, xpLevel,
  type Challenge, type ChallengeState, type StageStatus,
  challengeTrackOk
} from '@shared/challenges'
import { CIRCUIT_ONLY_LABEL } from '@shared/career/suitability'
import { CLASS_LABEL, builtinCars } from '@shared/cars'
import { LEGENDS } from '@shared/legends'
import { AnimatedNumber, Card, CardHead, ease } from './ui'
import { useApp } from '../lib/store'
import { useChallenges } from '../lib/challenges'
import { simName, relDate } from '../lib/format'
import { Outline } from '../pages/Legends'

export const tierOf = (id: string) => TIERS.find((t) => t.id === id)!
export const cardOf = (c: Challenge) => LEGENDS.cards.find((x) => x.id === c.track.card)
const W_ICON = { any: CloudSun, dry: Sun, wet: CloudRain, changing: CloudSun }

export function targetText(c: Challenge, st: ChallengeState): string {
  const t = st.passes[c.id]?.target ?? st.targets[c.id]
  if (c.target.method === 'none') return c.endurance ? `${c.endurance.minDurationMin} min` : c.consistencyS ? `±${c.consistencyS} s band` : `${c.laps.count} clean`
  if (!t || (t.lap === null && t.total === null)) return 'Set baseline'
  return t.total !== null ? `${c.laps.count} laps < ${fmtTotal(t.total)}` : `${c.target.lapMode === 'every' ? 'Each <' : '<'} ${fmt(t.lap!)}`
}

// ───────────────────────────── tier map

export function TierMap({ tier, selected, onSelect }: { tier: string; selected: string | null; onSelect: (id: string) => void }) {
  const st = useChallenges((s) => s.st)
  const stages = STAGES.filter((s) => s.tier === tier)
  const col = tierOf(tier).colour
  const n = stages.length
  const pts = stages.map((_, i) => ({ x: 70 + (i * 860) / Math.max(1, n - 1), y: i % 2 ? 175 : 85 }))
  const d = pts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `C ${pts[i - 1].x + 70} ${pts[i - 1].y}, ${p.x - 70} ${p.y}, ${p.x} ${p.y}`)).join(' ')
  const passed = stages.filter((s) => st.passes[s.id]).length
  const frac = n > 1 ? Math.min(1, Math.max(0, (passed - (passed === n ? 1 : 0)) / (n - 1) + (passed && passed < n ? 0.5 / (n - 1) : 0))) : passed ? 1 : 0
  return (
    <div style={{ position: 'relative', width: '100%', aspectRatio: '1000 / 260' }}>
      <svg viewBox="0 0 1000 260" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
        <defs><linearGradient id={`tg-${tier}`} x1="0" x2="1"><stop offset="0%" stopColor={col} /><stop offset="100%" stopColor="#ff2d55" /></linearGradient></defs>
        <path d={d} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={14} strokeLinecap="round" />
        <path d={d} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={2} strokeDasharray="4 10" strokeLinecap="round" />
        <motion.path key={tier + passed} d={d} fill="none" stroke={`url(#tg-${tier})`} strokeWidth={6} strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: frac }} transition={{ duration: 1.4, ease }} style={{ filter: `drop-shadow(0 0 8px ${col})` }} />
      </svg>
      {stages.map((s, i) => <StageNode key={s.id} c={s} i={i} status={stageStatus(s, st)} active={selected === s.id} x={pts[i].x / 10} y={(pts[i].y / 260) * 100} colour={col} onClick={() => onSelect(s.id)} />)}
    </div>
  )
}

function StageNode({ c, i, status, active, x, y, colour, onClick }: { c: Challenge; i: number; status: StageStatus; active: boolean; x: number; y: number; colour: string; onClick: () => void }) {
  const size = c.reward.badge ? 64 : 54
  return (
    <motion.button onClick={onClick} data-narrate={`${c.title}. ${status === 'locked' ? 'Locked' : status === 'passed' ? 'Passed' : 'Unlocked'}`}
      initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.15 + i * 0.07, type: 'spring', stiffness: 320, damping: 20 }} whileHover={{ scale: 1.1 }} whileTap={{ scale: 0.94 }}
      style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2, borderRadius: '50%', cursor: 'pointer', display: 'grid', placeItems: 'center',
        border: `2px solid ${status === 'locked' ? 'rgba(255,255,255,0.14)' : colour}`, color: status === 'locked' ? 'var(--text-3)' : '#fff',
        background: status === 'passed' ? `radial-gradient(circle at 35% 30%, ${colour}, ${colour}55 70%)` : status === 'unlocked' ? 'rgba(14,16,24,0.95)' : 'rgba(14,16,24,0.85)',
        boxShadow: active ? `0 0 0 5px ${colour}44, 0 0 26px ${colour}` : status === 'passed' ? `0 0 18px ${colour}66` : 'none' }}>
      {status === 'unlocked' && <motion.span style={{ position: 'absolute', inset: -7, borderRadius: '50%', border: `2px solid ${colour}` }} animate={{ scale: [1, 1.25], opacity: [0.7, 0] }} transition={{ repeat: Infinity, duration: 1.6, ease: 'easeOut' }} />}
      {status === 'locked' ? <Lock size={18} /> : status === 'passed' ? <CheckCircle2 size={22} /> : c.reward.badge ? <Trophy size={22} color={colour} /> : <span className="mono" style={{ fontWeight: 800, fontSize: 16 }}>{i + 1}</span>}
      <span style={{ position: 'absolute', top: size + 6, width: 130, left: size / 2 - 65, textAlign: 'center', fontSize: 11, fontWeight: 600, lineHeight: 1.2, color: status === 'locked' ? 'var(--text-3)' : 'var(--text-1, #e9ecf2)' }}>{c.title}</span>
    </motion.button>
  )
}

// ───────────────────────────── stage detail

export function StageDetail({ c }: { c: Challenge }) {
  const { st, start, evalNow } = useChallenges()
  const { carLibrary, go } = useApp()
  const card = cardOf(c)
  const status = stageStatus(c, st)
  const t = st.passes[c.id]?.target ?? st.targets[c.id]
  const locked = st.targets[c.id]
  const tier = tierOf(c.tier)
  const isActive = st.active?.stageId === c.id
  const attempts = st.attempts.filter((a) => a.stageId === c.id && !a.fixture).slice(-5).reverse()
  const WIcon = W_ICON[c.weather]
  const myCars = useMemo(() => c.sims.flatMap((sim) => {
    const scanned = carLibrary.cars.filter((x) => x.sim === sim && c.car.classes.includes(x.class))
    return (scanned.length ? scanned : builtinCars(sim).filter((x) => c.car.classes.includes(x.class))).slice(0, 4).map((x) => ({ sim, name: x.name, scanned: !!scanned.length }))
  }), [c, carLibrary])
  const reqs: { icon: typeof Timer; label: string; value: string; note?: string }[] = [
    { icon: Gauge, label: 'Sim', value: c.sims.map((s) => simName[s] ?? s).join(' or ') },
    { icon: FlagIcon, label: 'Car', value: c.car.label, note: `Any car ${c.sims.length > 1 ? 'each sim' : 'the sim'} classes as ${c.car.classes.map((k) => CLASS_LABEL[k]).join(' / ')}` },
    { icon: Repeat, label: 'Laps', value: c.endurance ? `${c.endurance.minDurationMin} minutes${c.endurance.maxInvalid !== undefined ? `, ≤ ${c.endurance.maxInvalid} invalid` : ''}` : `${c.laps.count} ${c.laps.consecutive ? 'consecutive ' : ''}${c.laps.mustBeValid ? 'valid ' : ''}lap${c.laps.count > 1 ? 's' : ''}`, note: c.laps.consecutive ? 'An invalid lap, a pit visit or a slow lap resets the count.' : undefined },
    ...(c.consistencyS ? [{ icon: Timer, label: 'Consistency', value: `All laps within ${c.consistencyS} s` }] : []),
    { icon: WIcon, label: 'Weather', value: c.weather === 'any' ? 'Any' : c.weather[0].toUpperCase() + c.weather.slice(1), note: c.weather === 'any' ? undefined : c.sims.every(weatherVerifiable) ? 'Verified from the sim’s weather channels.' : 'Set in sim — honour system (this sim doesn’t publish weather).' },
    ...(c.rules?.noPitStop ? [{ icon: Fuel, label: 'Pit rule', value: 'No pit stop' }] : []),
    ...(c.rules?.mandatoryPitStop ? [{ icon: Fuel, label: 'Pit rule', value: 'One mandatory stop' }] : []),
    ...(c.rules?.fuelSavePct ? [{ icon: Fuel, label: 'Fuel', value: `${c.rules.fuelSavePct}% less per lap than your 2 calibration laps`, note: 'Measured from the sim’s fuel level.' }] : [])
  ]
  return (
    <Card hover={false} glow={`${tier.colour}22`} style={{ padding: 22 }}>
      <div className="row" style={{ gap: 18, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span className="chip" style={{ color: tier.colour, borderColor: `${tier.colour}66` }}>{c.kind === 'gate' ? `Programme · Month ${c.month}` : `${tier.label} tier`}</span>
            <span className="chip">{c.track.type}</span>
            {status === 'passed' && <span className="chip green"><CheckCircle2 size={11} /> Passed {relDate(st.passes[c.id].at)}</span>}
            {status === 'locked' && <span className="chip"><Lock size={11} /> Locked</span>}
          </div>
          <h2 className="title" style={{ fontSize: 30, margin: '8px 0 4px' }}>{c.title}</h2>
          <div className="muted" style={{ fontSize: 13.5, lineHeight: 1.55 }}>{c.brief}</div>
          <div className="muted" style={{ fontSize: 12.5, marginTop: 8 }}>{card?.venueName} · {card?.layoutName}{card?.lengthM ? ` · ${(card.lengthM / 1000).toFixed(2)} km` : ''}</div>
        </div>
        {card && <div style={{ flex: 'none' }}><Outline card={card} size={150} stroke={2.2} delay={0.1} /></div>}
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1.1fr) minmax(0,1fr)', gap: 16, marginTop: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {reqs.map((r, i) => (
            <motion.div key={r.label + i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }} className="row" style={{ gap: 10, alignItems: 'flex-start', padding: '7px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.025)', border: '1px solid var(--line)' }}>
              <r.icon size={15} style={{ marginTop: 2, flex: 'none', color: tier.colour }} />
              <div style={{ flex: 1 }}><div className="row spread"><span className="stat-label">{r.label}</span><span style={{ fontWeight: 650, fontSize: 13 }}>{r.value}</span></div>{r.note && <div className="dim" style={{ fontSize: 11, marginTop: 2 }}>{r.note}</div>}</div>
            </motion.div>
          ))}
          {myCars.length > 0 && <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>{myCars[0].scanned ? 'On your PC: ' : 'For example: '}{myCars.map((x) => `${x.name} (${(simName[x.sim] ?? x.sim).replace('Assetto Corsa Competizione', 'ACC')})`).join(', ')}</div>}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ padding: 14, borderRadius: 14, border: `1px solid ${tier.colour}55`, background: `linear-gradient(150deg, ${tier.colour}18, rgba(0,0,0,0) 70%)` }}>
            <div className="stat-label">Target</div>
            <div className="mono" style={{ fontSize: 30, fontWeight: 800, marginTop: 2 }}>{targetText(c, st)}</div>
            <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
              {(locked?.formula ?? []).map((f, i) => <div key={i} className="dim" style={{ fontSize: 11, lineHeight: 1.45 }}>{f}</div>)}
            </div>
            {st.passes[c.id] && <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Locked at the time you passed — later recalibrations never change it.</div>}
            {!!locked?.history.length && !st.passes[c.id] && (
              <div style={{ marginTop: 8 }}>{locked.history.slice(-3).map((h, i) => <div key={i} className="chip amber" style={{ whiteSpace: 'normal', marginTop: 4 }}>{new Date(h.at).toLocaleDateString('en-GB')}: {h.from} → {h.to}. {h.reason}</div>)}</div>
            )}
          </div>
          <div className="row" style={{ gap: 8 }}>
            {status === 'locked' ? (
              <div className="muted row" style={{ gap: 6, fontSize: 12.5 }}><Lock size={14} /> Pass {c.prerequisites.map((p) => challengeById(p)?.title).join(', ')} first.</div>
            ) : isActive ? (
              <span className="chip green"><span className="dot pulse" style={{ color: 'var(--green)' }} /> Attempt running — drive!</span>
            ) : (
              <motion.button className="btn primary" whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => start(c.id)} disabled={!t && c.target.method !== 'none'} data-narrate={`Start attempt: ${c.title}`}
                style={{ boxShadow: `0 0 24px ${tier.colour}55` }}>
                <Play size={15} /> {status === 'passed' ? 'Drive it again' : 'Start attempt'}
              </motion.button>
            )}
            <span className="dim" style={{ fontSize: 11 }}>+{c.reward.xp} XP{c.reward.badge ? ` · ${c.reward.badge} badge` : ''}</span>
          </div>
          {isActive && evalNow && <div className="dim" style={{ fontSize: 11.5 }}>{evalNow.run.length}/{evalNow.needed} counted · {evalNow.lapsDriven} driven</div>}
          {attempts.length > 0 && (
            <div>
              <div className="stat-label row" style={{ gap: 6, marginBottom: 4 }}><History size={12} /> Attempts</div>
              {attempts.map((a) => (
                <div key={a.id} className="row spread" style={{ fontSize: 12, padding: '4px 0', borderBottom: '1px solid var(--line)' }}>
                  <span>{new Date(a.startedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                  <span className={`chip ${a.status === 'passed' ? 'green' : a.status === 'running' ? 'cyan' : 'red'}`}>{a.status}</span>
                  <span className="dim" style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.summary ?? a.reason ?? `${a.laps.length} laps`}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {c.kind === 'gate' && <div className="row" style={{ gap: 8, marginTop: 12 }}><button className="btn ghost sm" onClick={() => go('programme')}>Open Month {c.month} in the programme <ChevronRight size={13} /></button></div>}
    </Card>
  )
}

// ───────────────────────────── live HUD

export function ChallengeHud() {
  const { st, evalNow, hudMin, setHudMin, end, setFocus } = useChallenges()
  const { frame, go } = useApp()
  const a = st.active ? st.attempts.find((x) => x.id === st.active!.attemptId) : undefined
  const c = a ? challengeById(a.stageId) : undefined
  if (!a || !c || !evalNow) return null
  const live = liveNumbers(c, a.target, evalNow, frame?.lapTime)
  const tier = tierOf(c.tier)
  const lastReset = evalNow.resets[evalNow.resets.length - 1]
  const lastLap = a.laps[a.laps.length - 1]
  if (hudMin) {
    return (
      <motion.button className="challenge-hud-min" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={() => setHudMin(false)}
        style={{ position: 'fixed', right: 22, bottom: 22, zIndex: 60, padding: '10px 14px', borderRadius: 14, border: `1px solid ${tier.colour}`, background: 'rgba(10,12,18,0.92)', color: '#fff', cursor: 'pointer', display: 'flex', gap: 8, alignItems: 'center' }}>
        <span className="dot pulse" style={{ color: 'var(--green)' }} /> {c.title} · {evalNow.run.length}/{evalNow.needed}
      </motion.button>
    )
  }
  return (
    <motion.div initial={{ y: 60, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}
      style={{ position: 'fixed', right: 22, bottom: 22, zIndex: 60, width: 380, borderRadius: 18, border: `1px solid ${tier.colour}88`, background: 'rgba(10,12,18,0.94)', backdropFilter: 'blur(14px)', boxShadow: `0 20px 60px rgba(0,0,0,0.5), 0 0 30px ${tier.colour}33`, padding: 16 }}>
      <div className="row" style={{ gap: 8 }}>
        {a.fixture ? <span className="chip amber">FIXTURE DATA</span> : <span className="chip green"><span className="dot pulse" style={{ color: 'var(--green)' }} /> LIVE</span>}
        <span style={{ fontWeight: 700, fontSize: 13.5, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</span>
        <button className="btn ghost sm" onClick={() => setHudMin(true)} title="Minimise"><Minimize2 size={13} /></button>
      </div>
      <div className="row" style={{ gap: 14, marginTop: 12, alignItems: 'center' }}>
        <div style={{ position: 'relative', width: 86, height: 86, flex: 'none' }}>
          <svg viewBox="0 0 100 100" width={86} height={86}>
            <circle cx={50} cy={50} r={42} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={8} />
            <motion.circle cx={50} cy={50} r={42} fill="none" stroke={tier.colour} strokeWidth={8} strokeLinecap="round" transform="rotate(-90 50 50)"
              initial={false} animate={{ pathLength: c.endurance ? Math.min(1, (evalNow.durationS ?? 0) / ((c.endurance.minDurationMin ?? 1) * 60)) : evalNow.run.length / evalNow.needed }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} />
          </svg>
          <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center' }}>
            <div><motion.div key={evalNow.run.length} initial={{ scale: 1.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mono" style={{ fontSize: 22, fontWeight: 800 }}>{c.endurance ? fmtTotal(evalNow.durationS ?? 0) : `${evalNow.run.length}/${evalNow.needed}`}</motion.div>
              <div className="dim" style={{ fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '0.1em' }}>{c.endurance ? 'driven' : c.laps.consecutive ? 'in a row' : 'counted'}</div></div>
          </div>
        </div>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {live.remainingS !== undefined && <div><div className="stat-label">{c.endurance ? 'Time to go' : 'Time remaining'}</div><div className="mono" style={{ fontSize: 22, fontWeight: 800, color: live.remainingS < 0 ? '#ff6f8a' : '#fff' }}>{live.remainingS < 0 ? '−' : ''}{fmtTotal(Math.abs(live.remainingS))}</div></div>}
          {live.paceDelta !== undefined && <span className={`chip ${live.paceDelta <= 0 ? 'green' : 'red'}`}>Projected {live.paceDelta <= 0 ? '' : '+'}{live.paceDelta.toFixed(1)} s vs limit</span>}
          {a.target.lap !== null && <div className="row" style={{ gap: 6, fontSize: 12 }}><Timer size={13} /> Target <b className="mono">{fmt(a.target.lap)}</b>{live.lapDelta !== undefined && <span className={`mono ${live.lapDelta <= 0 ? 'up' : 'down'}`}>{live.lapDelta <= 0 ? '' : '+'}{live.lapDelta.toFixed(3)}</span>}</div>}
          {frame?.lapTime ? <div className="dim mono" style={{ fontSize: 11.5 }}>Current lap {fmt(frame.lapTime)}</div> : null}
        </div>
      </div>
      {!c.endurance && (
        <div className="row" style={{ gap: 4, marginTop: 12, flexWrap: 'wrap' }}>
          {Array.from({ length: evalNow.needed }).map((_, i) => (
            <motion.span key={i} initial={false} animate={{ background: i < evalNow.run.length ? tier.colour : 'rgba(255,255,255,0.08)', scale: i === evalNow.run.length - 1 ? [1.4, 1] : 1 }}
              style={{ flex: 1, minWidth: 10, height: 8, borderRadius: 4 }} />
          ))}
        </div>
      )}
      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
        {evalNow.checks.map((k) => (
          <div key={k.label} className="row spread" style={{ fontSize: 11.5 }}>
            <span className="row" style={{ gap: 6 }}>{k.ok === true ? <CheckCircle2 size={12} color="var(--green)" /> : k.ok === false ? <XCircle size={12} color="#ff6f8a" /> : <Info size={12} color="var(--text-3)" />}{k.label}</span>
            <span className="mono dim">{k.detail}</span>
          </div>
        ))}
        <div className="row" style={{ gap: 6, fontSize: 11 }}>{evalNow.weatherVerified ? <CloudSun size={12} color="var(--cyan)" /> : <Info size={12} color="var(--amber)" />}<span className="dim">{evalNow.weatherNote}</span></div>
      </div>
      <AnimatePresence mode="wait">
        {lastReset && (
          <motion.div key={evalNow.resets.length} initial={{ opacity: 0, x: -10, backgroundColor: 'rgba(255,45,85,0.35)' }} animate={{ opacity: 1, x: 0, backgroundColor: 'rgba(255,45,85,0.08)' }} transition={{ duration: 0.8 }}
            style={{ marginTop: 8, padding: '6px 10px', borderRadius: 10, border: '1px solid rgba(255,45,85,0.3)', fontSize: 12 }}>
            Lap {lastReset.n}: {lastReset.reason}{c.laps.consecutive ? ' Count reset.' : ''}
          </motion.div>
        )}
      </AnimatePresence>
      {lastLap && <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Last lap {lastLap.n}: <span className="mono">{fmt(lastLap.time)}</span> · {lastLap.timing}{lastLap.valid ? '' : ' · invalid'}</div>}
      <div className="row" style={{ gap: 8, marginTop: 12 }}>
        <button className="btn ghost sm" onClick={() => { setFocus(c.id); go('challenges') }}>Details</button>
        <motion.button className="btn sm" whileTap={{ scale: 0.95 }} onClick={() => end()} data-narrate="End attempt" style={{ marginLeft: 'auto' }}><Square size={12} /> End attempt</motion.button>
      </div>
    </motion.div>
  )
}

// ───────────────────────────── celebration

export function RewardCelebration() {
  const { celebration, failure, dismiss, start, st, setFocus } = useChallenges()
  const { go } = useApp()
  const c = celebration ? challengeById(celebration.stageId) : failure ? challengeById(failure.stageId) : undefined
  const next = celebration && c ? ALL_CHALLENGES.find((x) => x.prerequisites.includes(c.id) && stageStatus(x, st) === 'unlocked') : undefined
  const particles = useMemo(() => Array.from({ length: 28 }, (_, i) => ({ a: (i / 28) * Math.PI * 2 + Math.random() * 0.3, r: 160 + Math.random() * 160, s: 4 + Math.random() * 7, d: Math.random() * 0.3, col: ['#ff2d55', '#ffc83d', '#22d3ee', '#ff9a1a', '#35f29a'][i % 5] })), [celebration?.stageId])
  return (
    <AnimatePresence>
      {celebration && c && (
        <motion.div key="cel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={dismiss}
          style={{ position: 'fixed', inset: 0, zIndex: 80, display: 'grid', placeItems: 'center', background: 'rgba(4,5,9,0.72)', backdropFilter: 'blur(10px)' }}>
          <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative', width: 520, textAlign: 'center' }}>
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 18, ease: 'linear' }}
              style={{ position: 'absolute', left: '50%', top: 110, width: 520, height: 520, marginLeft: -260, marginTop: -260, borderRadius: '50%', background: `repeating-conic-gradient(${tierOf(c.tier).colour}22 0deg 8deg, transparent 8deg 22deg)`, maskImage: 'radial-gradient(circle, black 30%, transparent 68%)', WebkitMaskImage: 'radial-gradient(circle, black 30%, transparent 68%)' }} />
            {particles.map((p, i) => (
              <motion.span key={i} initial={{ x: 0, y: 0, opacity: 1, scale: 0 }} animate={{ x: Math.cos(p.a) * p.r, y: Math.sin(p.a) * p.r, opacity: 0, scale: 1 }} transition={{ duration: 1.6, delay: 0.25 + p.d, ease: 'easeOut' }}
                style={{ position: 'absolute', left: '50%', top: 110, width: p.s, height: p.s, borderRadius: i % 3 ? '50%' : 2, background: p.col }} />
            ))}
            <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 200, damping: 12, delay: 0.1 }}
              style={{ position: 'relative', margin: '0 auto', width: 150, height: 150, borderRadius: '50%', display: 'grid', placeItems: 'center', background: `radial-gradient(circle at 35% 30%, #fff6, ${tierOf(c.tier).colour} 45%, #1a1206 100%)`, boxShadow: `0 0 60px ${tierOf(c.tier).colour}aa, inset 0 -8px 20px rgba(0,0,0,0.4)` }}>
              <motion.div animate={{ y: [0, -5, 0] }} transition={{ repeat: Infinity, duration: 2.4, ease: 'easeInOut' }}><Trophy size={70} color="#fff" strokeWidth={1.6} /></motion.div>
            </motion.div>
            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }} className="eyebrow" style={{ marginTop: 26, justifyContent: 'center' }}>Challenge passed</motion.div>
            <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }} className="title" style={{ fontSize: 40, margin: '4px 0' }}>{c.title}</motion.h1>
            <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.75, type: 'spring' }} className="mono" style={{ fontSize: 34, fontWeight: 800, color: '#ffc83d' }}>
              +<AnimatedNumber value={celebration.reward.xp} duration={1.4} /> XP
            </motion.div>
            <div className="row" style={{ gap: 8, justifyContent: 'center', marginTop: 10, flexWrap: 'wrap' }}>
              {celebration.reward.badge && <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.0 }} className="chip amber" style={{ fontSize: 12.5, padding: '6px 12px' }}><Award size={13} /> {celebration.reward.badge}</motion.span>}
              {celebration.reward.title && <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }} className="chip violet" style={{ fontSize: 12.5, padding: '6px 12px' }}><Sparkles size={13} /> Title: {celebration.reward.title}</motion.span>}
              {celebration.reward.levelUp && <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }} className="chip green" style={{ fontSize: 12.5, padding: '6px 12px' }}><Zap size={13} /> Level {celebration.reward.levelUp}</motion.span>}
            </div>
            {celebration.reward.unlocked.length > 0 && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }} style={{ marginTop: 14 }}>
                <div className="stat-label">Unlocked</div>
                {celebration.reward.unlocked.slice(0, 3).map((u, i) => <motion.div key={u} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.4 + i * 0.1 }} style={{ fontWeight: 650, marginTop: 4 }}>🔓 {u}</motion.div>)}
              </motion.div>
            )}
            {celebration.fixture && <div className="chip amber" style={{ marginTop: 12 }}>Fixture data — shown for screenshots, not saved</div>}
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.5 }} className="row" style={{ gap: 10, justifyContent: 'center', marginTop: 22 }}>
              {next && <motion.button className="btn primary" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} onClick={() => { dismiss(); setFocus(next.id); go('challenges') }} data-narrate={`Next stage: ${next.title}`}>Next stage: {next.title} <ChevronRight size={15} /></motion.button>}
              <button className="btn ghost" onClick={dismiss}><X size={14} /> Close</button>
            </motion.div>
          </div>
        </motion.div>
      )}
      {failure && c && (
        <motion.div key="fail" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
          style={{ position: 'fixed', left: '50%', bottom: 30, marginLeft: -230, width: 460, zIndex: 80, padding: 18, borderRadius: 16, background: 'rgba(14,10,14,0.96)', border: '1px solid rgba(255,45,85,0.45)', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}>
          <div className="row" style={{ gap: 10 }}><XCircle size={20} color="#ff6f8a" /><b>Attempt over — {c.title}</b></div>
          <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>{failure.reason}</div>
          <div className="row" style={{ gap: 8, marginTop: 12 }}>
            <motion.button className="btn primary sm" whileTap={{ scale: 0.95 }} onClick={() => { dismiss(); start(c.id) }}><Repeat size={13} /> Try again</motion.button>
            <button className="btn ghost sm" onClick={dismiss}>Close</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// ───────────────────────────── trophy cabinet & entry cards

export function TrophyCabinet() {
  const { st } = useChallenges()
  const { go } = useApp()
  const lv = xpLevel(st.xp)
  const all = [...STAGES.filter((s) => s.reward.badge), ...GATE_TESTS]
  const title = currentTitle(st)
  return (
    <Card hover={false}>
      <CardHead icon={<Trophy size={16} />} title="Trophy cabinet" right={<button className="btn ghost sm" onClick={() => go('challenges')}>Challenges <ChevronRight size={13} /></button>} />
      <div className="row" style={{ gap: 16, alignItems: 'center' }}>
        <div><div className="stat-label">Level</div><div className="mono" style={{ fontSize: 30, fontWeight: 800 }}>{lv.level}</div></div>
        <div style={{ flex: 1 }}>
          <div className="row spread" style={{ fontSize: 11.5 }}><span className="dim">{st.xp} XP{title ? ` · ${title}` : ''}</span><span className="dim">{lv.into}/{lv.need} to level {lv.level + 1}</span></div>
          <div style={{ height: 7, borderRadius: 4, background: 'rgba(255,255,255,0.07)', marginTop: 6, overflow: 'hidden' }}><motion.div initial={{ width: 0 }} animate={{ width: `${(lv.into / lv.need) * 100}%` }} transition={{ duration: 1.1, ease }} style={{ height: '100%', background: 'linear-gradient(90deg,#ffc83d,#ff2d55)' }} /></div>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(78px, 1fr))', gap: 10, marginTop: 14 }}>
        {all.map((c, i) => {
          const got = !!st.passes[c.id]
          const col = c.kind === 'gate' ? '#a78bfa' : tierOf(c.tier).colour
          return (
            <motion.div key={c.id} title={`${c.reward.badge} — ${c.title}`} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }} whileHover={{ y: -3 }}
              style={{ textAlign: 'center', padding: '10px 4px', borderRadius: 12, border: `1px solid ${got ? col : 'var(--line)'}`, background: got ? `${col}18` : 'rgba(255,255,255,0.02)', opacity: got ? 1 : 0.45 }}>
              <div style={{ width: 36, height: 36, margin: '0 auto', borderRadius: '50%', display: 'grid', placeItems: 'center', background: got ? `radial-gradient(circle at 35% 30%, #fff5, ${col})` : 'rgba(255,255,255,0.05)', boxShadow: got ? `0 0 14px ${col}88` : 'none' }}>
                {got ? (c.kind === 'gate' ? <FlagIcon size={16} color="#fff" /> : <Trophy size={16} color="#fff" />) : <Lock size={14} />}
              </div>
              <div style={{ fontSize: 10, fontWeight: 650, marginTop: 6, lineHeight: 1.2 }}>{c.kind === 'gate' ? `Month ${c.month}` : c.reward.badge}</div>
            </motion.div>
          )
        })}
      </div>
    </Card>
  )
}

/** "Next challenge" card for the Coach and Dashboard. */
export function NextChallengeCard() {
  const { st, start, setFocus } = useChallenges()
  const { go } = useApp()
  // v1.4.4: circuit-only classes never point at a non-circuit (defensive: every stock stage is a real circuit)
  const next = STAGES.find((s) => stageStatus(s, st) === 'unlocked' && challengeTrackOk(s).ok)
  const done = STAGES.filter((s) => st.passes[s.id]).length
  if (!next) return null
  const tier = tierOf(next.tier)
  return (
    <Card hover={false} glow={`${tier.colour}22`}>
      <CardHead icon={<Trophy size={16} color={tier.colour} />} title="Next challenge" right={<span className="chip">{done}/{STAGES.length} stages</span>} />
      <div className="stat-label" style={{ color: tier.colour }}>{tier.label} tier</div>
      <div style={{ fontWeight: 800, fontSize: 19, marginTop: 2 }}>{next.title}{challengeTrackOk(next).restricted && <span className="chip violet" data-testid="next-circuit-only" style={{ fontSize: 10, marginLeft: 8, verticalAlign: 'middle' }} title="GT, formula, junior, kart and Le Mans classes only run at recognised race circuits (karts: kart circuits); GT, formula and Le Mans classes can also use recognised championship street circuits such as Monaco">{CIRCUIT_ONLY_LABEL}</span>}</div>
      <div className="muted" style={{ fontSize: 12.5, lineHeight: 1.5, marginTop: 4 }}>{next.brief}</div>
      <div className="row" style={{ gap: 8, marginTop: 12 }}>
        <span className="chip mono">{targetText(next, st)}</span>
        <motion.button className="btn primary sm" whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => start(next.id)} disabled={st.active?.stageId === next.id} style={{ marginLeft: 'auto' }}><Play size={13} /> {st.active?.stageId === next.id ? 'Running' : 'Start'}</motion.button>
        <button className="btn ghost sm" onClick={() => { setFocus(next.id); go('challenges') }}>Details</button>
      </div>
    </Card>
  )
}

/** Programme month test card. */
export function GateTestCard({ month }: { month: number }) {
  const { st, start, setFocus } = useChallenges()
  const { go } = useApp()
  const g = GATE_TESTS.find((x) => x.month === month)!
  const status = stageStatus(g, st)
  const open = unlockedMonth(st)
  return (
    <Card hover={false} glow="rgba(167,139,250,0.14)" style={{ border: '1px solid rgba(167,139,250,0.35)' }}>
      <CardHead icon={<FlagIcon size={16} color="#a78bfa" />} title={`Month ${month} test`} right={status === 'passed' ? <span className="chip green"><CheckCircle2 size={11} /> Passed</span> : status === 'locked' ? <span className="chip"><Lock size={11} /> Locked</span> : <span className="chip violet">Open</span>} />
      <div style={{ fontWeight: 750, fontSize: 15 }}>{g.title.replace(/^Month \d+ test: /, '')}</div>
      <div className="muted" style={{ fontSize: 12.5, lineHeight: 1.5, marginTop: 4 }}>{g.brief}</div>
      <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <span className="chip mono">{targetText(g, st)}</span>
        <span className="dim" style={{ fontSize: 11 }}>{month < 12 ? (month < open && status !== 'passed' ? `Month ${month + 1} is already open (it was open before tests existed)` : `Passing opens Month ${month + 1}`) : 'Final assessment'}</span>
      </div>
      <div className="row" style={{ gap: 8, marginTop: 12 }}>
        {status !== 'locked' && <motion.button className="btn primary sm" whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.96 }} onClick={() => start(g.id)} disabled={st.active?.stageId === g.id} data-narrate={`Take the month ${month} test`}><Play size={13} /> {st.active?.stageId === g.id ? 'Running' : status === 'passed' ? 'Retake' : 'Take the test'}</motion.button>}
        <button className="btn ghost sm" onClick={() => { setFocus(g.id); go('challenges') }}>How it’s judged</button>
      </div>
    </Card>
  )
}

export function ChallengeToast() {
  const toast = useChallenges((s) => s.toast)
  useEffect(() => { if (!toast) return; const t = setTimeout(() => useChallenges.setState({ toast: null }), 6000); return () => clearTimeout(t) }, [toast])
  return (
    <AnimatePresence>
      {toast && (
        <motion.div key={toast} initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
          style={{ position: 'fixed', top: 18, left: '50%', transform: 'translateX(-50%)', zIndex: 70, padding: '9px 16px', borderRadius: 12, background: 'rgba(12,14,20,0.95)', border: '1px solid var(--line-hi)', fontSize: 12.5, maxWidth: 560 }}>
          <Trophy size={13} style={{ verticalAlign: -2, marginRight: 6 }} color="#ffc83d" />{toast}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
