// v1.5.4 Garage: animated car diagnostics (damage by zone, real-world faults, performance impact) and repair for Apex
// Credits, with the sponsor share taken off at checkout. Data: OwnedCar.damage (recorded from AC's carDamage after
// every session, damage.ts).
import { AnimatePresence, motion } from 'framer-motion'
import { Activity, AlertTriangle, CheckCircle2, ShieldCheck, Wrench } from 'lucide-react'
import { useState } from 'react'
import type React from 'react'
import { CarPhoto } from './media'
import { CSP_DAMAGE_NOTE, LOWEST_RACE_WIN, REPAIR_COST_CAP, DAMAGE_ZONES, SEVERITY_COLOUR, SEVERITY_LABEL, ZONE_LABEL, damageOf, damageReport, fmtCr, mechanicReport, repairCar, repairQuote, severityOf, type CareerCar, type DamageZone, type OwnedCar } from '@shared/career'
import { CardHead } from '../ui'
import { useCareer } from '../../lib/career'
import { playSfxEvent } from '../../lib/voiceover'
import { useCtx } from '../../pages/career/ctx'

/** Plan-view zone map (no drawn art: CSS panels laid out nose-up over the car's real AC preview). Grid areas per zone. */
const ZONE_AREA: Record<DamageZone, string> = { front: 'front', rear: 'rear', left: 'left', right: 'right', centre: 'centre' }

function ZoneMap({ zones, repairing, focus, onFocus, photo }: { zones: Record<DamageZone, number>; repairing: boolean; focus: DamageZone | null; onFocus: (z: DamageZone | null) => void; photo: React.ReactNode }) {
  return (
    <div data-testid="diag-schematic" style={{ position: 'relative' }}>
      <div style={{ opacity: 0.9 }}>{photo}</div>
      <div style={{ display: 'grid', gridTemplateAreas: '". front ." "left centre right" ". rear ."', gridTemplateColumns: '1fr 1.4fr 1fr', gridTemplateRows: '54px 90px 54px', gap: 4, marginTop: 8, position: 'relative', overflow: 'hidden', borderRadius: 12, padding: 4, background: 'rgba(0,0,0,0.25)', border: '1px solid var(--line)' }}>
        {DAMAGE_ZONES.map((k) => {
          const pct = repairing ? 0 : zones[k]
          const sev = severityOf(pct)
          const col = SEVERITY_COLOUR[sev]
          const hot = sev !== 'none'
          return (
            <motion.div key={k} data-testid={`diag-zone-${k}`} data-severity={sev} onMouseEnter={() => onFocus(k)} onMouseLeave={() => onFocus(null)}
              initial={false}
              animate={hot ? { boxShadow: [`0 0 0px ${col}00`, `0 0 16px ${col}cc`, `0 0 0px ${col}00`] } : { boxShadow: '0 0 0px #0000' }}
              transition={hot ? { duration: sev === 'critical' ? 0.8 : sev === 'heavy' ? 1.1 : 1.6, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.6 }}
              style={{ gridArea: ZONE_AREA[k], borderRadius: 10, cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: `${col}${hot ? '33' : '14'}`, border: `${focus === k ? 2 : 1}px solid ${col}${hot ? 'cc' : '55'}`, fontSize: 10.5, textAlign: 'center' }}>
              <span style={{ fontWeight: 800, fontSize: 13 }}>{Math.round(pct)}%</span><span className="dim" style={{ fontSize: 9.5 }}>{ZONE_LABEL[k]}</span>
            </motion.div>
          )
        })}
        <motion.div style={{ position: 'absolute', left: 0, right: 0, height: 40, background: 'linear-gradient(180deg, rgba(34,211,238,0), rgba(34,211,238,0.35), rgba(34,211,238,0))', pointerEvents: 'none' }} initial={{ top: -40 }} animate={{ top: [-40, 210, -40] }} transition={{ duration: repairing ? 1.2 : 4, repeat: Infinity, ease: 'linear' }} />
        <AnimatePresence>{repairing && <motion.div key="rep" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, color: '#35f29a', fontSize: 15, background: 'rgba(0,0,0,0.35)' }}>REPAIRING…</motion.div>}</AnimatePresence>
      </div>
    </div>
  )
}

function Gauge({ value, label }: { value: number; label: string }) {
  const col = value >= 90 ? '#35f29a' : value >= 70 ? '#facc15' : value >= 45 ? '#ffb020' : '#ff2d55'
  return (
    <motion.div data-testid="diag-condition" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }}
      style={{ width: 110, height: 110, borderRadius: '50%', background: `conic-gradient(${col} ${value * 3.6}deg, rgba(255,255,255,0.08) 0deg)`, display: 'grid', placeItems: 'center', flex: 'none' }}>
      <div style={{ width: 88, height: 88, borderRadius: '50%', background: '#0c0f17', display: 'grid', placeItems: 'center', textAlign: 'center' }}>
        <div><div style={{ fontSize: 20, fontWeight: 900 }}>{Math.round(value)}%</div><div className="dim" style={{ fontSize: 9 }}>{label}</div></div>
      </div>
    </motion.div>
  )
}

function Bar({ label, value, max, unit = '%', tone, testid }: { label: string; value: number; max: number; unit?: string; tone: string; testid?: string }) {
  return (
    <div style={{ fontSize: 12, marginTop: 6 }} data-testid={testid}>
      <div className="row spread"><span>{label}</span><span className="mono">{value > 0 ? '−' : ''}{value.toFixed(1)}{unit}</span></div>
      <div style={{ height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.07)', overflow: 'hidden', marginTop: 3 }}>
        <motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(100, (value / max) * 100)}%` }} transition={{ duration: 0.9, ease: 'easeOut' }} style={{ height: '100%', background: tone }} />
      </div>
    </div>
  )
}

export function CarDiagnostics({ own, def }: { own: OwnedCar; def: CareerCar }) {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const [repairing, setRepairing] = useState(false)
  const [focus, setFocus] = useState<DamageZone | null>(null)
  const zones = damageOf(own)
  const rep = damageReport(zones)
  const full = repairQuote(st, own, def)
  const im = rep.impact
  const doRepair = (z: readonly DamageZone[], title: string) => {
    const q = repairQuote(st, own, def, z)
    ask({
      title, price: q.net, balance: st.credits, cta: q.net === 0 ? 'Repair (sponsor-paid)' : 'Repair',
      detail: `Repair bill ${fmtCr(q.total)}${q.discountLabel ? ` (after ${q.discountLabel})` : ''}. Sponsors cover ${q.sponsorPct}% at checkout (−${fmtCr(q.sponsorCovered)}${q.sponsors.length ? `, ${q.sponsors.join(' & ')}` : ''}). You pay ${fmtCr(q.net)}.`,
      onConfirm: () => { setRepairing(true); setTimeout(() => { setRepairing(false); if (act((s) => repairCar(s, own.uid, def, z), { ok: `${def.name} repaired. You paid ${fmtCr(q.net)}, sponsors covered ${fmtCr(q.sponsorCovered)}.`, say: 'Repairs done. The car is back to race condition.' })) playSfxEvent('garage.repair') }, 1400) }
    })
  }
  return (
    <div data-testid="car-diagnostics">
      <CardHead icon={<Activity size={16} />} title="Damage & diagnostics" right={<span className={`chip ${rep.damaged ? 'red' : 'green'}`} data-testid="diag-summary-chip">{rep.damaged ? `Condition ${im.conditionPct}%` : 'Race condition'}</span>} />
      <div className="dim" style={{ fontSize: 12, marginBottom: 10 }} data-testid="diag-summary">{rep.summary} {own.damage?.sessions ? `Recorded from Assetto Corsa's damage telemetry over ${own.damage.sessions} session${own.damage.sessions > 1 ? 's' : ''}; unrepaired damage carries into the next session (and costs power on launch).` : ''}</div>
      <div className="grid" style={{ gridTemplateColumns: '220px 1fr 1fr', gap: 18, alignItems: 'start' }}>
        <div style={{ padding: 10, borderRadius: 14, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--line)' }}>
          <ZoneMap zones={zones} repairing={repairing} focus={focus} onFocus={setFocus} photo={<CarPhoto car={def} link={st.links[def.id]} stage={own.stage} skin={own.activeSkin} width="100%" height={110} label={false} />} />
        </div>
        <div>
          <div className="row" style={{ gap: 12, alignItems: 'center' }}><Gauge value={repairing ? 100 : im.conditionPct} label="CONDITION" /><div style={{ flex: 1 }}>
            {DAMAGE_ZONES.map((k, i) => {
              const pct = zones[k], sev = severityOf(pct)
              return (
                <div key={k} style={{ fontSize: 12, marginTop: i ? 6 : 0, opacity: focus && focus !== k ? 0.5 : 1 }} data-testid={`diag-bar-${k}`}>
                  <div className="row spread"><span>{ZONE_LABEL[k]}</span><span className="mono" style={{ color: SEVERITY_COLOUR[sev] }}>{SEVERITY_LABEL[sev]} · {Math.round(pct)}%</span></div>
                  <div style={{ height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.07)', overflow: 'hidden', marginTop: 2 }}><motion.div initial={{ width: 0 }} animate={{ width: `${repairing ? 0 : pct}%` }} transition={{ duration: 0.8, delay: i * 0.08 }} style={{ height: '100%', background: SEVERITY_COLOUR[sev] }} /></div>
                </div>
              )
            })}
          </div></div>
          <div className="eyebrow" style={{ marginTop: 14 }}>Performance impact</div>
          <Bar label="Top speed (aero drag)" value={im.topSpeedPct} max={10} tone="#22d3ee" testid="diag-impact-topspeed" />
          <Bar label="Cornering grip" value={im.corneringGripPct} max={12} tone="#a78bfa" testid="diag-impact-grip" />
          <Bar label="Braking stability" value={im.brakingStabilityPct} max={12} tone="#ffb020" testid="diag-impact-braking" />
          <Bar label="Cooling efficiency" value={im.coolingPct} max={60} tone="#ff6f3c" testid="diag-impact-cooling" />
          <Bar label="Reliability risk" value={im.reliabilityRiskPct} max={100} unit="% risk" tone="#ff2d55" testid="diag-impact-reliability" />
          {im.pullSide && <div className="chip amber" style={{ marginTop: 8 }}>Pulls {im.pullSide} (~{im.pullDeg}° steering offset)</div>}
        </div>
        <div>
          <div className="eyebrow">Repair checkout</div>
          {full.items.length ? (
            <div data-testid="diag-checkout" style={{ marginTop: 6 }}>
              {full.items.map((i) => (
                <div key={i.zone} className="row spread" style={{ fontSize: 12.5, padding: '5px 0', borderTop: '1px solid var(--line)' }}>
                  <span>{i.label} <span className="dim">({Math.round(i.pct)}%)</span></span>
                  <span className="row" style={{ gap: 6 }}><span className="mono">{fmtCr(i.cost)}</span><button className="btn sm" disabled={repairing} data-testid={`diag-repair-${i.zone}`} onClick={() => doRepair([i.zone], `Repair ${i.label.toLowerCase()}`)}><Wrench size={11} /> Fix</button></span>
                </div>
              ))}
              <div className="kv" style={{ fontSize: 12.5, marginTop: 8 }} data-testid="diag-sponsor-cover">
                <span>Repair bill</span><span className="mono">{fmtCr(full.total)}</span>
                {full.discountLabel && <><span className="dim">incl. {full.discountLabel}</span><span className="mono dim">−{fmtCr(full.discount)}</span></>}
                <span>Sponsors cover {full.sponsorPct}%</span><span className="mono" style={{ color: 'var(--green)' }}>−{fmtCr(full.sponsorCovered)}</span>
                <span><b>You pay</b></span><span className="mono"><b>{fmtCr(full.net)}</b></span>
              </div>
              <div className="dim" style={{ fontSize: 11, marginTop: 4 }} title={full.sponsorReasons.join(' · ')}><ShieldCheck size={11} /> {full.sponsorReasons.join(' · ')}{full.sponsorPct < 100 ? '. Better sponsor deals raise the cover towards 100%.' : '. Repairs are fully sponsor-paid.'}</div>
              <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} className="btn primary" style={{ marginTop: 10, width: '100%', justifyContent: 'center' }} disabled={repairing || st.credits < full.net} data-testid="diag-full-repair" onClick={() => doRepair(DAMAGE_ZONES, `Full repair: ${def.name}`)}>
                <Wrench size={13} /> Full repair · {fmtCr(full.net)}
              </motion.button>
            </div>
          ) : <div className="row" style={{ gap: 6, fontSize: 13, marginTop: 8, color: 'var(--green)' }} data-testid="diag-healthy"><CheckCircle2 size={15} /> Nothing to repair.</div>}
          <div className="dim" style={{ fontSize: 11, marginTop: 8, lineHeight: 1.45 }} data-testid="diag-repair-cap"><ShieldCheck size={11} /> Repair cap: a full repair never costs more than {fmtCr(REPAIR_COST_CAP)} before discounts, always less than the lowest race win ({fmtCr(LOWEST_RACE_WIN)}).</div>
          <div className="dim" style={{ fontSize: 11, marginTop: 6, lineHeight: 1.45 }} data-testid="diag-csp-note"><AlertTriangle size={11} /> {CSP_DAMAGE_NOTE}</div>
        </div>
      </div>
      {(() => {
        const report = mechanicReport(zones, full)
        if (!report.findings.length) return null
        return (
          <div style={{ marginTop: 16 }} data-testid="mechanic-report">
            <div className="eyebrow">Mechanic's report</div>
            <div style={{ fontSize: 13.5, lineHeight: 1.55, marginTop: 6 }}>{report.headline}</div>
            {report.findings.map((f) => (
              <div key={f.zone} style={{ marginTop: 10, padding: '10px 12px', borderRadius: 12, borderLeft: `3px solid ${SEVERITY_COLOUR[f.severity]}`, background: 'rgba(255,255,255,0.03)' }}>
                <div className="row spread"><b>{f.title}</b>
                  <button className="btn sm" onClick={() => doRepair([f.zone], `Repair ${ZONE_LABEL[f.zone].toLowerCase()}: ${def.name}`)}><Wrench size={12} /> Repair · {fmtCr(f.cost)}</button>
                </div>
                <div style={{ fontSize: 13, lineHeight: 1.55, marginTop: 4 }}>{f.body}</div>
              </div>
            ))}
            <div className="dim" style={{ fontSize: 12.5, marginTop: 8, lineHeight: 1.5 }}>{report.carry}</div>
          </div>
        )
      })()}
      {rep.faults.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div className="eyebrow">Fault diagnosis (real-world issues by damaged area)</div>
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 8, marginTop: 6 }}>
            {rep.faults.map((f, i) => (
              <motion.div key={f.zone + f.part} data-testid="diag-fault" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 * i }} onMouseEnter={() => setFocus(f.zone)} onMouseLeave={() => setFocus(null)}
                style={{ padding: '8px 10px', borderRadius: 10, borderLeft: `3px solid ${SEVERITY_COLOUR[f.severity]}`, background: 'rgba(255,255,255,0.03)', fontSize: 12 }}>
                <div className="row spread"><b><AlertTriangle size={11} color={SEVERITY_COLOUR[f.severity]} /> {f.part}</b><span className="dim" style={{ fontSize: 10.5 }}>{ZONE_LABEL[f.zone]} · {SEVERITY_LABEL[f.severity]}</span></div>
                <div style={{ marginTop: 3 }}>{f.issue}</div>
                <div className="dim" style={{ marginTop: 2 }}>{f.effect}</div>
              </motion.div>
            ))}
          </div>
        </div>
      )}
      {!!own.damage?.log.length && (
        <div className="dim" style={{ fontSize: 11.5, marginTop: 12 }} data-testid="diag-history">
          Damage history: {own.damage.log.slice(0, 5).map((l) => `${l.label} (${DAMAGE_ZONES.filter((k) => l.added[k] >= 0.5).map((k) => `${ZONE_LABEL[k].toLowerCase()} +${Math.round(l.added[k])}%`).join(', ')})`).join(' · ')}
        </div>
      )}
    </div>
  )
}
