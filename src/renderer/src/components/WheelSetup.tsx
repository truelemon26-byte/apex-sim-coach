// Garage → Wheel & pedals: wheel profile, per-sim FFB/rotation recommendations with adjusters,
// "Apply to AC" (controls.ini, previewed + backed up) and refinement from telemetry.
import { AnimatePresence, motion } from 'framer-motion'
import { Activity, AlertTriangle, Check, CheckCircle2, Disc3, FileDiff, History, Loader2, RotateCcw, Save, Search, Settings2, SlidersHorizontal, Sparkles, Wand2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Session, SimId } from '@shared/types'
import { acceptRefinement, acControlsValues, CAR_TYPES, clampRotation, ddSafetyNotes, sanitiseRotation, sanitiseTorque, DEFAULT_WHEEL, FFB_SIMS, recommendFfb, refineFromLaps, resolveBase, WHEEL_BASES, type DriveType, type FfbSim, type IniChange, type WheelProfile } from '@shared/wheel'
import { detectCorners } from '@shared/analysis/corners'
import { bestLap } from '@shared/analysis/laps'
import { Card, CardHead, ease, Tabs } from './ui'
import { useApp } from '../lib/store'
import { api } from '../lib/api'
import { relDate, simName } from '../lib/format'

const DRIVE_LABEL: Record<DriveType, string> = { gear: 'Gear drive', belt: 'Belt drive', dd: 'Direct drive' }
const SIM_OF: Partial<Record<SimId, FfbSim>> = { ac: 'ac', acc: 'acc', iracing: 'iracing', ams2: 'ams2', pcars2: 'ams2', lmu: 'lmu', rf2: 'lmu' }
const LEVEL_LABEL = { casual: 'Casual', semipro: 'Semi-Pro', pro: 'Professional' }

function Stepper({ value, onChange, step = 1, min = 0, max = 100, unit = '' }: { value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; unit?: string }) {
  return (
    <div className="row" style={{ gap: 6 }}>
      <motion.button whileTap={{ scale: 0.9 }} className="btn ghost sm" onClick={() => onChange(Math.max(min, +(value - step).toFixed(2)))}>−</motion.button>
      <motion.span key={value} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="mono" style={{ minWidth: 56, textAlign: 'center', fontWeight: 700 }}>{value}{unit}</motion.span>
      <motion.button whileTap={{ scale: 0.9 }} className="btn ghost sm" onClick={() => onChange(Math.min(max, +(value + step).toFixed(2)))}>+</motion.button>
    </div>
  )
}

export function WheelSetup() {
  const { profile, saveProfile, sessions, loadSession } = useApp()
  const saved = profile.wheel ?? DEFAULT_WHEEL
  const [w, setW] = useState<WheelProfile>(saved)
  useEffect(() => { setW(profile.wheel ?? DEFAULT_WHEEL) }, [profile.wheel])
  const dirty = JSON.stringify(w) !== JSON.stringify(saved)
  const save = (next = w) => saveProfile({ ...profile, wheel: next })
  const base = resolveBase(w)
  const [q, setQ] = useState('')
  const [pickOpen, setPickOpen] = useState(false)
  const [sim, setSim] = useState<FfbSim>(SIM_OF[profile.sims[0]] ?? 'ac')
  const driver = { level: profile.level, yearsDriving: w.yearsDriving, driverAge: w.driverAge }
  const rec = useMemo(() => recommendFfb(w, driver, sim), [w, profile.level, sim])
  const pristine = useMemo(() => recommendFfb({ ...w, adjust: {} }, driver, sim), [w, profile.level, sim])
  const list = WHEEL_BASES.filter((b) => !q || `${b.brand} ${b.name} ${DRIVE_LABEL[b.drive]}`.toLowerCase().includes(q.toLowerCase()))
  const setAdj = (key: string, v: number) => setW({ ...w, adjust: { ...w.adjust, [sim]: { ...(w.adjust[sim] ?? {}), [key]: v } } })
  const resetAdj = () => setW({ ...w, adjust: { ...w.adjust, [sim]: {} } })

  // Apply to AC
  const [preview, setPreview] = useState<{ path: string; exists: boolean; changes: IniChange[]; running: string[] } | null>(null)
  const [applyMsg, setApplyMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const openPreview = async () => { setApplyMsg(null); setBusy(true); try { setPreview(await api.wheel.acPreview(acControlsValues(rec))) } finally { setBusy(false) } }
  const doApply = async () => {
    setBusy(true)
    try {
      const r = await api.wheel.acApply(acControlsValues(rec)) as { ok: boolean; backup?: string; error?: string; changes?: IniChange[] }
      setApplyMsg(r.ok ? (r.changes?.length ? `Written. Backup saved as ${r.backup}` : 'controls.ini already had these values.') : `Not written: ${r.error}`)
      if (r.ok) setPreview(null); else setPreview(await api.wheel.acPreview(acControlsValues(rec)))
    } finally { setBusy(false) }
  }

  // refinement
  const candidates = sessions.filter((s) => !s.demo && SIM_OF[s.sim] === sim).slice(0, 8)
  const [refSid, setRefSid] = useState<string>('')
  useEffect(() => { setRefSid(candidates[0]?.id ?? '') }, [sim, sessions.length])
  const [refBusy, setRefBusy] = useState(false)
  const analyse = async () => {
    if (!refSid) return
    setRefBusy(true)
    try {
      const s = (await loadSession(refSid)) as Session | null
      if (!s) return
      const b = bestLap(s) ?? s.laps.find((l) => l.kind !== 'out')
      const corners = b ? detectCorners(b.trace, s.track, s.trackId).map((z) => ({ name: z.name, start: z.start, end: z.end })) : []
      const r = refineFromLaps(s.laps, corners, { sessionId: s.id, sim: s.sim, car: s.car, track: s.track })
      if (r) { const next = { ...w, refinements: [r, ...w.refinements].slice(0, 30) }; setW(next); await save(next) }
    } finally { setRefBusy(false) }
  }
  const accept = async (id: string) => { const ref = w.refinements.find((x) => x.id === id)!; const next = acceptRefinement(w, ref, rec); setW(next); await save(next) }
  const history = w.refinements.filter((r) => SIM_OF[r.sim as SimId] === sim)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {base.drive === 'dd' && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="card" data-testid="dd-safety" role="note"
          style={{ padding: 16, border: `1px solid ${w.ddSafetyAck ? 'var(--line)' : 'var(--amber, #ffb020)'}`, background: w.ddSafetyAck ? undefined : 'rgba(255,176,32,0.08)' }}>
          <div className="spread" style={{ gap: 12, alignItems: 'flex-start' }}>
            <div>
              <div className="stat-label" style={{ color: 'var(--amber, #ffb020)' }}>Direct-drive safety{w.ddSafetyAck ? ' · read' : ' · please read before your first session'}</div>
              <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 13, lineHeight: 1.55 }}>
                {ddSafetyNotes(base).map((n) => <li key={n}>{n}</li>)}
              </ul>
            </div>
            {!w.ddSafetyAck && <button className="btn primary sm" style={{ flex: 'none', whiteSpace: 'nowrap' }} data-narrate="I understand the direct drive safety notes" onClick={() => { const next = { ...w, ddSafetyAck: new Date().toISOString() }; setW(next); save(next) }}>I understand</button>}
          </div>
        </motion.div>
      )}
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.25fr)', gap: 18, alignItems: 'start' }}>
        <Card hover={false}>
          <CardHead icon={<Disc3 size={16} />} title="Your wheel" right={<motion.button className={`btn sm ${dirty ? 'primary' : 'ghost'}`} whileTap={{ scale: 0.95 }} onClick={() => save()} disabled={!dirty} title={dirty ? "Save wheel profile" : "No unsaved changes"} data-narrate="Save wheel profile"><Save size={13} /> {dirty ? 'Save' : 'Saved'}</motion.button>} />
          <div className="stat-label" style={{ marginBottom: 6 }}>Wheelbase</div>
          <motion.button className="row" onClick={() => setPickOpen(!pickOpen)} whileHover={{ y: -2 }} data-narrate="Choose your wheelbase"
            style={{ width: '100%', gap: 10, padding: '12px 14px', borderRadius: 12, border: '1px solid var(--accent)', background: 'rgba(255,45,85,0.08)', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, fontSize: 15 }}>{base.brand} {base.name}</div>
              <div className="dim" style={{ fontSize: 11.5 }}>{DRIVE_LABEL[base.drive]} · {base.torqueSource === 'approx' ? '≈' : ''}{base.torqueNm} Nm{base.torqueSource === 'approx' ? ' (not published)' : ''} · {base.maxRotation ? `${base.maxRotation}° max` : 'rotation set in software'}</div>
            </div>
            <Search size={15} />
          </motion.button>
          <AnimatePresence>
            {pickOpen && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease }} style={{ overflow: 'hidden' }}>
                <input className="input" style={{ marginTop: 10 }} placeholder="Search Logitech, Fanatec, Moza, Simucube…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
                <div style={{ maxHeight: 220, overflowY: 'auto', marginTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {list.map((b, i) => (
                    <motion.button key={b.id} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 15) * 0.015 }} onClick={() => { setW({ ...w, baseId: b.id }); setPickOpen(false) }}
                      className="row" style={{ gap: 8, padding: '7px 10px', borderRadius: 10, border: `1px solid ${b.id === w.baseId ? 'var(--accent)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
                      <span style={{ flex: 1, fontSize: 13 }}><b>{b.brand}</b> {b.name}</span>
                      <span className={`chip ${b.drive === 'dd' ? 'violet' : b.drive === 'belt' ? 'cyan' : ''}`}>{DRIVE_LABEL[b.drive]}</span>
                      <span className="mono dim" style={{ fontSize: 11 }}>{b.torqueSource === 'approx' ? '≈' : ''}{b.torqueNm} Nm</span>
                    </motion.button>
                  ))}
                  <button onClick={() => { setW({ ...w, baseId: 'custom', custom: w.custom ?? { name: 'My wheel', drive: 'dd', torqueNm: 8, maxRotation: null } }); setPickOpen(false) }} className="btn ghost sm">+ Custom wheel</button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {w.baseId === 'custom' && w.custom && (
            <div className="grid" style={{ gridTemplateColumns: '1.4fr 1fr 1fr 1fr', gap: 8, marginTop: 10 }}>
              <input className="input" value={w.custom.name} onChange={(e) => setW({ ...w, custom: { ...w.custom!, name: e.target.value } })} placeholder="Name" />
              <select className="input" value={w.custom.drive} onChange={(e) => setW({ ...w, custom: { ...w.custom!, drive: e.target.value as DriveType } })}>{(['gear', 'belt', 'dd'] as DriveType[]).map((d) => <option key={d} value={d}>{DRIVE_LABEL[d]}</option>)}</select>
              <input className="input" type="number" value={w.custom.torqueNm} onChange={(e) => setW({ ...w, custom: { ...w.custom!, torqueNm: sanitiseTorque(e.target.value) } })} min={0.5} max={50} step={0.5} title="Max torque (Nm)" />
              <input className="input" type="number" value={w.custom.maxRotation ?? ''} placeholder="Max °" onChange={(e) => setW({ ...w, custom: { ...w.custom!, maxRotation: e.target.value ? +e.target.value : null } })} onBlur={() => setW({ ...w, custom: { ...w.custom!, maxRotation: sanitiseRotation(w.custom!.maxRotation) } })} min={180} max={2520} step={10} title="Maximum rotation in degrees (180–2520)" />
            </div>
          )}
          <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 14, marginTop: 16 }}>
            <div><div className="stat-label" style={{ marginBottom: 6 }}>Wheel age</div><Stepper value={w.ageYears} onChange={(v) => setW({ ...w, ageYears: v })} max={20} unit=" yr" /></div>
            <div><div className="stat-label" style={{ marginBottom: 6 }}>Years sim driving</div><Stepper value={w.yearsDriving} onChange={(v) => setW({ ...w, yearsDriving: v })} max={40} step={0.5} unit=" yr" /></div>
            <div><div className="stat-label" style={{ marginBottom: 6 }}>Your age</div><input className="input" type="number" placeholder="optional" value={w.driverAge ?? ''} onChange={(e) => setW({ ...w, driverAge: e.target.value ? Math.max(5, Math.min(100, +e.target.value)) : undefined })} /></div>
            <div><div className="stat-label" style={{ marginBottom: 6 }}>Experience level</div><span className="chip">{LEVEL_LABEL[profile.level]}</span><div className="dim" style={{ fontSize: 11, marginTop: 4 }}>From your driver profile</div></div>
          </div>
        </Card>

        <Card hover={false}>
          <CardHead icon={<SlidersHorizontal size={16} />} title="Force feedback — starting points" right={<Tabs id="ffbsim" value={sim} onChange={(v) => { setSim(v); setPreview(null); setApplyMsg(null) }} options={FFB_SIMS.map((s) => ({ value: s.id, label: s.label.replace('Assetto Corsa', 'AC') }))} />} />
          <motion.div key={sim + base.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease }}>
            <div style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)', marginBottom: 12 }}>
              <div className="stat-label">In {rec.vendor.app}</div>
              <div className="row" style={{ gap: 18, marginTop: 4 }}>
                <div><span className="dim" style={{ fontSize: 11 }}>Rotation</span><div className="mono" style={{ fontWeight: 800, fontSize: 20 }}>{rec.vendor.rotation}°</div></div>
                <div><span className="dim" style={{ fontSize: 11 }}>Strength</span><div className="mono" style={{ fontWeight: 800, fontSize: 20 }}>{rec.vendor.strengthPct}%</div></div>
                <div className="dim" style={{ fontSize: 11.5, flex: 1 }}>{rec.vendor.note}</div>
              </div>
            </div>
            {rec.settings.map((s, i) => {
              const orig = pristine.settings.find((x) => x.key === s.key)!.value
              return (
                <motion.div key={s.key} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
                  <div className="spread">
                    <span style={{ fontWeight: 700, fontSize: 13.5 }}>{s.label}</span>
                    <span className="row" style={{ gap: 8 }}>{s.value !== orig && <span className="dim" style={{ fontSize: 11 }}>rec. {orig}{s.unit}</span>}<Stepper value={s.value} onChange={(v) => setAdj(s.key, v)} step={s.step} min={s.min} max={s.max} unit={s.unit} /></span>
                  </div>
                  <input type="range" min={s.min} max={s.max} step={s.step} value={s.value} onChange={(e) => setAdj(s.key, +e.target.value)} style={{ width: '100%', accentColor: 'var(--accent)' }} aria-label={s.label} />
                  <div className="dim" style={{ fontSize: 11 }}>{s.where}{s.hint ? ` — ${s.hint}` : ''}</div>
                </motion.div>
              )
            })}
            <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <button className="btn ghost sm" onClick={resetAdj} data-narrate="Reset to recommendation"><RotateCcw size={13} /> Reset</button>
              {sim === 'ac'
                ? <motion.button className="btn primary sm" whileTap={{ scale: 0.95 }} onClick={openPreview} disabled={busy} data-narrate="Apply to Assetto Corsa">{busy ? <Loader2 size={13} className="spin" /> : <FileDiff size={13} />} Apply to AC…</motion.button>
                : <span className="dim" style={{ fontSize: 11.5 }}>{sim === 'acc' ? 'ACC' : sim === 'iracing' ? 'iRacing' : sim === 'ams2' ? 'AMS2' : 'LMU/rF2'} keeps these in files Apex won’t edit (undocumented formats) — enter the values above in the game’s menu.</span>}
            </div>
            {applyMsg && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`chip ${applyMsg.startsWith('Written') || applyMsg.includes('already') ? 'green' : 'amber'}`} style={{ marginTop: 10, whiteSpace: 'normal' }}>{applyMsg}</motion.div>}
            <AnimatePresence>
              {preview && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} style={{ overflow: 'hidden', marginTop: 12 }}>
                  <div style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line)' }}>
                    <div className="stat-label" style={{ marginBottom: 6 }}>Changes to {preview.path}</div>
                    {!preview.exists ? <div className="muted" style={{ fontSize: 12.5 }}>controls.ini wasn’t found — open AC and set up your wheel once first.</div> : preview.changes.length ? (
                      <table className="data"><thead><tr><th>Section</th><th>Key</th><th>Now</th><th>New</th></tr></thead>
                        <tbody>{preview.changes.map((c) => <tr key={c.section + c.key}><td>[{c.section}]</td><td className="mono">{c.key}</td><td className="mono dim">{c.from ?? '—'}</td><td className="mono" style={{ color: 'var(--green)' }}>{c.to}</td></tr>)}</tbody></table>
                    ) : <div className="muted" style={{ fontSize: 12.5 }}>Already set — nothing to change.</div>}
                    {preview.running.length > 0 && <div className="row" style={{ gap: 6, color: '#ffc83d', fontSize: 12.5, marginTop: 8 }}><AlertTriangle size={14} /> Close {preview.running.join(', ')} first — it would overwrite the file.</div>}
                    <div className="dim" style={{ fontSize: 11, marginTop: 8 }}>A backup copy is saved next to controls.ini before writing. Damping lives in the AC install folder (assetto_corsa.ini) and is not edited.</div>
                    <div className="row" style={{ gap: 8, marginTop: 10 }}>
                      <button className="btn primary sm" onClick={doApply} disabled={busy || !preview.exists || preview.running.length > 0 || !preview.changes.length}><Check size={13} /> Back up & write</button>
                      <button className="btn ghost sm" onClick={() => setPreview(null)}>Cancel</button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            {rec.notes.map((n) => <div key={n} className="row" style={{ gap: 8, alignItems: 'flex-start', fontSize: 12, marginTop: 8, color: 'var(--text-2, #c9cdd6)' }}><Sparkles size={13} style={{ flex: 'none', marginTop: 2 }} />{n}</div>)}
            <div className="dim" style={{ fontSize: 11, marginTop: 8 }}>Starting points — adjust by feel, then let “Refine from telemetry” check clipping.</div>
          </motion.div>
        </Card>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 18, alignItems: 'start' }}>
        <Card hover={false}>
          <CardHead icon={<Settings2 size={16} />} title="Steering rotation by car" />
          <div className="muted" style={{ fontSize: 12.5, marginBottom: 8, lineHeight: 1.5 }}>{rec.rotation.softLock}</div>
          <table className="data">
            <thead><tr><th>Car type</th><th>Real lock</th><th>Use</th></tr></thead>
            <tbody>{CAR_TYPES.map((c) => {
              const v = w.rotation[c.id] ?? Math.round((c.min + c.max) / 2 / 10) * 10
              return <tr key={c.id}><td><div style={{ fontWeight: 600 }}>{c.label}</div><div className="dim" style={{ fontSize: 11 }}>{c.note}</div></td><td className="mono dim">{c.min}–{c.max}°</td>
                <td><Stepper value={v} onChange={(x) => setW({ ...w, rotation: { ...w.rotation, [c.id]: clampRotation(x, base.maxRotation) } })} step={10} min={180} max={base.maxRotation ?? 2520} unit="°" /></td></tr>
            })}</tbody>
          </table>
          <div className="dim" style={{ fontSize: 11.5, marginTop: 10, lineHeight: 1.5 }}>“Use” is the rotation to set for that car type when a sim can’t match the car automatically (a per-car profile in {base.app}). With soft lock, keep the base at {rec.rotation.base}°.</div>
        </Card>

        <Card hover={false}>
          <CardHead icon={<Activity size={16} />} title="Refine from telemetry" right={<span className="chip">{history.length} saved</span>} />
          <div className="row" style={{ gap: 8 }}>
            <select className="input" value={refSid} onChange={(e) => setRefSid(e.target.value)} style={{ flex: 1 }}>
              {candidates.length ? candidates.map((s) => <option key={s.id} value={s.id}>{s.track} · {s.car} · {relDate(s.date)}</option>) : <option value="">No {FFB_SIMS.find((x) => x.id === sim)?.label} sessions yet</option>}
            </select>
            <motion.button className="btn primary sm" whileTap={{ scale: 0.95 }} onClick={analyse} disabled={!refSid || refBusy} title={!refSid ? 'Drive a real session in this sim first — demo sessions aren’t used for your wheel.' : undefined} data-narrate="Analyse force feedback">{refBusy ? <Loader2 size={13} className="spin" /> : <Wand2 size={13} />} Analyse</motion.button>
          </div>
          <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Measures FFB clipping per lap and corner (AC/ACC finalFF, iRacing steering torque) plus steering lock use and sawing.</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
            <AnimatePresence initial={false}>
              {history.map((r) => (
                <motion.div key={r.id} layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} style={{ padding: 12, borderRadius: 12, border: `1px solid ${r.accepted ? 'rgba(53,242,154,0.4)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)' }}>
                  <div className="spread">
                    <span className="row" style={{ gap: 6, fontSize: 12 }}><History size={12} /> {new Date(r.date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })} · {r.track} · {simName[r.sim] ?? r.sim}</span>
                    {r.accepted ? <span className="chip green"><CheckCircle2 size={11} /> Accepted</span>
                      : (r.change.gainPct || r.change.dampingPct) ? <button className="btn primary sm" onClick={() => accept(r.id)} data-narrate="Accept refinement"><Check size={12} /> Accept</button> : null}
                  </div>
                  <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                    {r.peakFfb !== null && <span className={`chip ${r.clipPct >= 3 ? 'amber' : 'green'}`}>Clipping {r.clipPct}%</span>}
                    <span className="chip">Lock hits {r.lockPct}%</span><span className="chip">{r.reversalsPerMin} corrections/min</span><span className="chip">{r.laps} laps</span>
                  </div>
                  {r.lines.map((l) => <div key={l} style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.45 }}>{l}</div>)}
                </motion.div>
              ))}
            </AnimatePresence>
            {!history.length && <div className="dim" style={{ fontSize: 12.5 }}>{candidates.length ? 'No refinements yet — drive a few laps, then press Analyse.' : 'No real sessions in this sim yet. Drive a few laps with Apex running (demo sessions don’t count), then come back and press Analyse.'}</div>}
          </div>
        </Card>
      </div>
    </div>
  )
}
