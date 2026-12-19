// v1.5.43 Engine & Car Upgrade System in the Garage engine bay and the race-weekend preview: Performance Index vs the class
// cap (with the BoP that kicks in above it), the build philosophy and its track-type synergy, engine wear / thermal load /
// reliability with service, rebuild, engine map and cooling actions, and practice calibration of newly fitted parts.
// Presentational cards take computed values (unit-testable with renderToStaticMarkup); EngineUpgradePanel wires the actions.
import { Activity, Flame, Gauge, Scale, ShieldCheck, Thermometer, Wrench, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  BOP_CAPS, COOLING_MAX_LEVEL, COOLING_TIERS, ENGINE_MAPS, ENGINE_MAP_LABEL, ENGINE_PARTS, PHILOSOPHY_BLURB, PHILOSOPHY_LABEL, PHILOSOPHY_SHORT, PI_FORMULA, PI_UPGRADE_ALLOWANCE, SERVICE_WEAR, TRACK_TYPE_LABEL,
  allCareerCars, buildPhilosophy, coolingCost, dynoCalibrate, dynoCalibrationCost, engineHealth, fmtCr, overallCalibration, partCalibration, partLevel, philosophyScores, philosophySynergy, piReport,
  parcFermeMessage, practiceLapsToCalibrate, rdReliefPct, rebuildCost, rebuildEngine, serviceCost, serviceEngine, setEngineMap, synergyNote, uncalibratedParts, upgradeCooling,
  type BuildPhilosophy, type CareerCar, type CareerState, type EngineHealth, type OwnedCar, type PiReport, type Round, type Season, type Synergy, type TrackType
} from '@shared/career'
import { useCareer } from '../../lib/career'
import { useCtx } from '../../pages/career/ctx'

const box = { padding: 14, borderRadius: 14, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)', display: 'grid', gap: 8, alignContent: 'start' as const, minWidth: 0 }
const SYN_COLOUR: Record<Synergy, string> = { strong: 'var(--green, #3ddc84)', neutral: '#9aa4b2', weak: '#f5a524' }
const SYN_LABEL: Record<Synergy, string> = { strong: 'Strong', neutral: 'Neutral', weak: 'Weak' }
const PHIL_COLOUR: Record<BuildPhilosophy, string> = { power: '#f97316', grip: '#38bdf8', endurance: '#a78bfa', balanced: '#9aa4b2' }
const TRACKS: TrackType[] = ['gp', 'club', 'street', 'hillclimb', 'kart', 'rally', 'rallycross']

function Bar({ pct, colour, marker, testid }: { pct: number; colour: string; marker?: number; testid?: string }) {
  return (
    <div data-testid={testid} style={{ position: 'relative', height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.08)', overflow: 'visible' }}>
      <div style={{ width: Math.max(0, Math.min(100, pct)) + '%', height: '100%', borderRadius: 4, background: colour, transition: 'width .5s' }} />
      {marker != null && <div title="Class cap" style={{ position: 'absolute', top: -3, bottom: -3, left: 'calc(' + Math.max(0, Math.min(100, marker)) + '% - 1px)', width: 2, background: '#fff', boxShadow: '0 0 4px rgba(255,255,255,0.7)' }} />}
    </div>
  )
}
function Head({ icon, title, right }: { icon: ReactNode; title: string; right?: ReactNode }) {
  return <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}><b className="row" style={{ gap: 6, fontSize: 13.5 }}>{icon}{title}</b>{right}</div>
}
const thermalColour = (t: number) => (t < 45 ? 'var(--green, #3ddc84)' : t < 70 ? '#f5c451' : 'var(--red, #ff5d5d)')
const wearColour = (w: number) => (w < 40 ? 'var(--green, #3ddc84)' : w < 60 ? '#f5c451' : 'var(--red, #ff5d5d)')

/** Pillar 1: PI vs the class cap, headroom or over-cap warning, and the BoP written to race.ini. */
export function PiCapCard({ r, oneMake }: { r: PiReport; oneMake?: boolean }) {
  const scale = Math.max(r.cap + 60, r.pi + 20)
  const floor = Math.max(0, Math.min(r.stockPi, r.cap - PI_UPGRADE_ALLOWANCE) - 60)
  const pos = (v: number) => ((v - floor) / (scale - floor)) * 100
  return (
    <div data-testid="pi-cap-card" data-over={r.over ? 'yes' : 'no'} style={{ ...box, borderColor: r.over && !oneMake ? 'var(--red, #ff5d5d)' : 'var(--line)' }}>
      <Head icon={<Gauge size={14} />} title="Performance Index" right={<span className="chip" style={{ fontSize: 10.5 }}>Class {r.letter}</span>} />
      <div className="row" style={{ gap: 10, alignItems: 'baseline', flexWrap: 'wrap' }}>
        <b className="mono" data-testid="pi-value" style={{ fontSize: 26, color: r.over ? 'var(--red, #ff5d5d)' : 'var(--accent)' }}>{r.pi}</b>
        <span className="dim mono" data-testid="pi-cap" style={{ fontSize: 12 }}>/ cap {r.cap}</span>
        <span className="dim" style={{ fontSize: 11 }}>stock {r.stockPi}</span>
      </div>
      <Bar pct={pos(r.pi)} marker={pos(r.cap)} colour={r.over ? 'linear-gradient(90deg, var(--accent), var(--red, #ff5d5d))' : 'linear-gradient(90deg, var(--accent), #ffd27a)'} testid="pi-bar" />
      {oneMake ? <div className="chip" style={{ fontSize: 11, whiteSpace: 'normal' }}>One-make cup: BALLAST 0 and RESTRICTOR 0 for everybody.</div>
        : r.over ? (
          <div data-testid="bop-warning" style={{ fontSize: 11.5, lineHeight: 1.45, padding: '6px 8px', borderRadius: 8, background: 'rgba(255,93,93,0.1)', border: '1px solid rgba(255,93,93,0.45)' }}>
            <b className="row" style={{ gap: 5 }}><Scale size={12} /> Over the class cap by {r.bop.overPi} PI: BoP applies</b>
            <span data-testid="bop-values">+{r.bop.ballastKg} kg BALLAST and +{r.bop.restrictorPct}% RESTRICTOR on your car in Assetto Corsa</span>. Take a part off or swap the engine map to get back under {r.cap}.
          </div>
        ) : <div data-testid="pi-headroom" style={{ fontSize: 11.5, color: 'var(--green, #3ddc84)' }}>{r.headroom} PI headroom: no BoP. Spend it where your build philosophy wants it.</div>}
      <div className="dim" style={{ fontSize: 10.5, lineHeight: 1.4 }}>{r.classLabel}. Cap = strongest stock car in the class + stage + {PI_UPGRADE_ALLOWANCE} PI. BoP: {BOP_CAPS.ballastStep} kg per {BOP_CAPS.piPerBallastStep} PI over (≤{BOP_CAPS.ballastKg} kg), 1% per {BOP_CAPS.piPerRestrictor} PI (≤{BOP_CAPS.restrictorPct}%).</div>
      <div className="dim" style={{ fontSize: 10, lineHeight: 1.35 }} title={PI_FORMULA}>PI = 3.4 × Accel + 3.3 × Top speed + 3.3 × Handling</div>
    </div>
  )
}

/** Pillar 2: the build philosophy, what drives it, and how it fits each track type (the round's highlighted). */
export function PhilosophyCard({ philosophy, scores, track }: { philosophy: BuildPhilosophy; scores: { power: number; grip: number; endurance: number }; track?: TrackType | null }) {
  const max = Math.max(4, scores.power, scores.grip, scores.endurance)
  return (
    <div data-testid="philosophy-card" data-philosophy={philosophy} style={box}>
      <Head icon={<Activity size={14} />} title="Build philosophy" right={<span className="chip" data-testid="philosophy-chip" style={{ fontSize: 10.5, color: PHIL_COLOUR[philosophy], borderColor: PHIL_COLOUR[philosophy] }}>{PHILOSOPHY_LABEL[philosophy]}</span>} />
      <div className="dim" style={{ fontSize: 11.5, lineHeight: 1.4 }}>{PHILOSOPHY_BLURB[philosophy]}</div>
      {(['power', 'grip', 'endurance'] as const).map((k) => (
        <div key={k} className="row" style={{ gap: 8, fontSize: 11 }}>
          <span style={{ width: 66, flex: 'none' }}>{PHILOSOPHY_SHORT[k]}</span>
          <div style={{ flex: 1 }}><Bar pct={(scores[k] / max) * 100} colour={PHIL_COLOUR[k]} /></div>
          <span className="mono" style={{ width: 26, textAlign: 'right', flex: 'none' }}>{Math.round(scores[k] * 10) / 10}</span>
        </div>
      ))}
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }} data-testid="synergy-chips">
        {TRACKS.map((t) => { const s = philosophySynergy(philosophy, t); return <span key={t} className="chip" data-synergy={s} style={{ fontSize: 9.5, padding: '1px 6px', color: SYN_COLOUR[s], borderColor: t === track ? '#fff' : undefined, fontWeight: t === track ? 800 : 500 }}>{TRACK_TYPE_LABEL[t].replace(' circuit', '')} · {SYN_LABEL[s]}</span> })}
      </div>
      {track && <div data-testid="synergy-note" style={{ fontSize: 11.5, color: SYN_COLOUR[philosophySynergy(philosophy, track)] }}>{synergyNote(philosophy, track)}</div>}
      <div className="dim" style={{ fontSize: 10.5 }}>The AI field runs complementary philosophies inside your PI band. AI skill never changes.</div>
    </div>
  )
}

/** Pillar 3: wear, thermal load and reliability, with the maintenance actions. */
export function EngineHealthCard({ h, rebuild, service, actions }: { h: EngineHealth; rebuild: number; service: number; actions?: ReactNode }) {
  return (
    <div data-testid="engine-health-card" style={box}>
      <Head icon={<Flame size={14} />} title="Power vs reliability" right={<span className="chip" data-testid="reliability-rating" style={{ fontSize: 10.5, color: h.reliability >= 75 ? 'var(--green, #3ddc84)' : h.reliability >= 50 ? '#f5c451' : 'var(--red, #ff5d5d)' }}><ShieldCheck size={11} /> Reliability {h.reliability}</span>} />
      <div>
        <div className="row spread" style={{ fontSize: 11.5 }}><span className="row" style={{ gap: 4 }}><Thermometer size={12} /> Thermal load</span><b data-testid="thermal-value" style={{ color: thermalColour(h.thermal) }}>{h.thermal} · {h.thermalBand}</b></div>
        <Bar pct={h.thermal} colour={thermalColour(h.thermal)} testid="thermal-bar" />
      </div>
      <div>
        <div className="row spread" style={{ fontSize: 11.5 }}><span className="row" style={{ gap: 4 }}><Wrench size={12} /> Engine wear</span><b data-testid="wear-value" style={{ color: wearColour(h.wear) }}>{Math.round(h.wear)}%</b></div>
        <Bar pct={h.wear} colour={wearColour(h.wear)} testid="wear-bar" />
      </div>
      <div className="dim" style={{ fontSize: 11, lineHeight: 1.45 }}>{h.wearPerLap.toFixed(2)}% wear per lap at this heat · {ENGINE_MAP_LABEL[h.map]} map · cooling L{h.cooling}/{COOLING_MAX_LEVEL}.{h.wearRestrictorPct ? <b style={{ color: 'var(--red, #ff5d5d)' }}> Worn engine: −{h.wearRestrictorPct}% power in AC until serviced.</b> : ' Power loss starts at 40% wear.'}</div>
      <div className="dim" style={{ fontSize: 10.5 }}>Rebuild {rebuild ? fmtCr(rebuild) : 'not needed'} · service {service ? fmtCr(service) + ' (−' + SERVICE_WEAR + '% wear)' : 'not needed'}. High-output parts and the aggressive map raise both.</div>
      {actions}
    </div>
  )
}

/** Pillar 4b: calibration of newly fitted parts. */
export function CalibrationCard({ own, dynoCost, action }: { own: OwnedCar; dynoCost: number; action?: ReactNode }) {
  const fitted = ENGINE_PARTS.filter((p) => partLevel(own, p.id) > 0)
  const pending = uncalibratedParts(own)
  const overall = overallCalibration(own)
  return (
    <div data-testid="calibration-card" data-calibration={overall} style={box}>
      <Head icon={<Zap size={14} />} title="Practice calibration" right={<span className="chip" style={{ fontSize: 10.5, color: pending.length ? '#f5c451' : 'var(--green, #3ddc84)' }}>{pending.length ? overall + '% calibrated' : 'All calibrated'}</span>} />
      {!fitted.length && <div className="dim" style={{ fontSize: 11.5 }}>No engine parts fitted yet. New parts start raw (half of the new level's gain) and calibrate over clean practice laps.</div>}
      {fitted.map((p) => { const c = partCalibration(own, p.id); return (
        <div key={p.id} data-testid={'calib-' + p.id}>
          <div className="row spread" style={{ fontSize: 11 }}><span>{p.short} L{partLevel(own, p.id)}</span><b className="mono" style={{ color: c >= 100 ? 'var(--green, #3ddc84)' : '#f5c451' }}>{c}%</b></div>
          <Bar pct={c} colour={c >= 100 ? 'var(--green, #3ddc84)' : '#f5c451'} />
        </div>
      ) })}
      {pending.length > 0 && <div style={{ fontSize: 11, lineHeight: 1.45 }} data-testid="calibration-hint">{practiceLapsToCalibrate(own)} clean practice laps (12.5% a lap) bring everything to 100%. Qualifying and race laps add 5% a lap, or book a dyno session for {fmtCr(dynoCost)}.</div>}
      {action}
    </div>
  )
}

/** The four upgrade-system cards with their actions (Garage → Engine bay). */
export function EngineUpgradePanel({ own, def, track }: { own: OwnedCar; def: CareerCar; track?: TrackType | null }) {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const report = piReport(own, def, allCareerCars(st.modList))
  const h = engineHealth(own)
  const rb = rebuildCost(own, def), sv = serviceCost(own, def), dyno = dynoCalibrationCost(own, def)
  const rebuildLock = parcFermeMessage(st, 'rebuild')
  const dynoLock = parcFermeMessage(st, 'dyno')
  const upgradeLock = parcFermeMessage(st, 'upgrade')
  const cl = h.cooling < COOLING_MAX_LEVEL ? coolingCost(def, h.cooling + 1) : 0
  const healthActions = (
    <div style={{ display: 'grid', gap: 6 }}>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }} data-testid="engine-map">
        {ENGINE_MAPS.map((m) => <button key={m} className={'btn sm' + (h.map === m ? ' primary' : '')} data-testid={'engine-map-' + m} onClick={() => h.map !== m && act((x) => setEngineMap(x, own.uid, m), { ok: ENGINE_MAP_LABEL[m] + ' map selected.' })}>{m === 'eco' ? 'Eco' : m === 'standard' ? 'Standard' : 'Aggressive'}</button>)}
      </div>
      <div className="row" style={{ gap: 4, flexWrap: 'wrap' }}>
        <button className="btn sm" data-testid="engine-service" disabled={!sv || st.credits < sv} onClick={() => ask({ title: 'Engine service: ' + def.name, price: sv, balance: st.credits, detail: 'Takes up to ' + SERVICE_WEAR + ' points of wear off (now ' + Math.round(h.wear) + '%).', onConfirm: () => act((x) => serviceEngine(x, own.uid, def), { ok: 'Engine serviced.' }) })}><Wrench size={12} /> Service{sv ? ' · ' + fmtCr(sv) : ''}</button>
        <button className="btn sm" data-testid="engine-rebuild" disabled={!!rebuildLock || !rb || st.credits < rb} title={rebuildLock ?? ''} onClick={() => !rebuildLock && ask({ title: 'Engine rebuild: ' + def.name, price: rb, balance: st.credits, detail: 'Full rebuild: wear ' + Math.round(h.wear) + '% → 0%, full power and reliability back.', onConfirm: () => act((x) => rebuildEngine(x, own.uid, def), { ok: 'Engine rebuilt.', say: 'Fresh engine. Full power again.' }) })}><Wrench size={12} /> Rebuild{rb ? ' · ' + fmtCr(rb) : ''}</button>
        <button className="btn primary sm" data-testid="cooling-upgrade" disabled={!!upgradeLock || h.cooling >= COOLING_MAX_LEVEL || st.credits < cl} title={upgradeLock ?? (h.cooling < COOLING_MAX_LEVEL ? COOLING_TIERS[h.cooling + 1] : 'Top level fitted')} onClick={() => !upgradeLock && ask({ title: COOLING_TIERS[h.cooling + 1] + ': ' + def.name, price: cl, balance: st.credits, detail: 'Cooling & reliability L' + (h.cooling + 1) + ': thermal load −9, slower wear, cheaper rebuilds. No PI cost.', onConfirm: () => act((x) => upgradeCooling(x, own.uid, def), { ok: COOLING_TIERS[h.cooling + 1] + ' fitted.' }) })}><Thermometer size={12} /> {h.cooling >= COOLING_MAX_LEVEL ? 'Cooling maxed' : 'Cooling L' + (h.cooling + 1) + ' · ' + fmtCr(cl)}</button>
      </div>
    </div>
  )
  return (
    <div data-testid="upgrade-system" className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 10, marginTop: 14 }}>
      <PiCapCard r={report} />
      <PhilosophyCard philosophy={buildPhilosophy(own)} scores={philosophyScores(own)} track={track} />
      <EngineHealthCard h={h} rebuild={rb} service={sv} actions={healthActions} />
      <CalibrationCard own={own} dynoCost={dyno} action={dyno ? <button className="btn sm" data-testid="dyno-calibrate" disabled={!!dynoLock || st.credits < dyno} title={dynoLock ?? ''} onClick={() => !dynoLock && ask({ title: 'Dyno calibration: ' + def.name, price: dyno, balance: st.credits, detail: 'Calibrates every fitted part to 100% now, without practice laps.', onConfirm: () => act((x) => dynoCalibrate(x, own.uid, def), { ok: 'Parts calibrated on the dyno.' }) })}><Zap size={12} /> Dyno calibration · {fmtCr(dyno)}</button> : undefined} />
    </div>
  )
}

/** Race-weekend preview strip: PI / cap / BoP, philosophy synergy for this track, calibration (practice), engine health and the field's R&D. */
export function WeekendUpgradeStrip({ st, own, def, season, round }: { st: CareerState; own: OwnedCar; def: CareerCar; season: Season; round: Round }) {
  const r = piReport(own, def, allCareerCars(st.modList))
  const phil = buildPhilosophy(own)
  const syn = philosophySynergy(phil, round.track.type)
  const h = engineHealth(own)
  const cal = overallCalibration(own)
  const pend = uncalibratedParts(own).length
  const rd = rdReliefPct(season)
  const pk = season.rdPackages ?? []
  const cell = (label: string, value: ReactNode, sub: ReactNode, colour?: string, testid?: string) => (
    <div data-testid={testid} style={{ padding: '8px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)', minWidth: 0 }}>
      <div className="dim" style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
      <div style={{ fontSize: 14, fontWeight: 800, color: colour, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</div>
      <div className="dim" style={{ fontSize: 10.5, lineHeight: 1.35 }}>{sub}</div>
    </div>
  )
  return (
    <div data-testid="weekend-upgrade-strip" style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: 8 }}>
      {cell('PI vs class cap', <span className="mono">{r.pi} / {r.cap}</span>, r.over ? <span style={{ color: 'var(--red, #ff5d5d)' }}>BoP +{r.bop.ballastKg} kg · +{r.bop.restrictorPct}% RESTRICTOR</span> : r.headroom + ' PI headroom · no BoP', r.over ? 'var(--red, #ff5d5d)' : undefined, 'wk-pi')}
      {cell('Build philosophy', PHILOSOPHY_SHORT[phil], <span style={{ color: SYN_COLOUR[syn] }}>{SYN_LABEL[syn]} on {TRACK_TYPE_LABEL[round.track.type].toLowerCase()}</span>, PHIL_COLOUR[phil], 'wk-philosophy')}
      {cell('Calibration', pend ? cal + '%' : '100%', pend ? practiceLapsToCalibrate(own) + ' clean practice laps to 100%' : 'All parts at full gain', pend ? '#f5c451' : 'var(--green, #3ddc84)', 'wk-calibration')}
      {cell('Engine', Math.round(h.wear) + '% wear · ' + h.thermalBand, h.wearRestrictorPct ? '−' + h.wearRestrictorPct + '% power until serviced' : 'Reliability ' + h.reliability + ' · ' + h.wearPerLap.toFixed(2) + '%/lap', wearColour(h.wear), 'wk-engine')}
      {cell('Field R&D', rd ? '−' + rd + '% RESTRICTOR' : pk.length ? 'In band' : 'None yet', pk.length ? pk.length + ' package' + (pk.length > 1 ? 's' : '') + ' · AI skill unchanged' : 'Packages arrive mid-season', rd ? '#a78bfa' : undefined, 'wk-rd')}
    </div>
  )
}
