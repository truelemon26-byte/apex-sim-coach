/// <reference types="vite/client" />
// v1.5.7 Engine bay: the high-detail race engine (1.6M triangles, 4K albedo + normal maps, 2K metal/rough, meshopt-compressed GLB)
// in an interactive three.js viewer. Hover a part to light it up; click a part or its pin for the workshop card with condition,
// upgrade level, stat boost and Repair / Upgrade actions. Without WebGL the same parts list works on its own.
// No <svg> or <img>: the canvas, HTML pins and cards only.
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpCircle, Gauge, RotateCw, Wrench, Zap } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import engineUrl from '../../assets/engine3d/race_engine.glb?url'
import crimsonUrl from '../../assets/engine3d/crimson_v8.glb?url'
import v842Url from '../../assets/engine3d/v8_42.glb?url'
import superchargedUrl from '../../assets/engine3d/supercharged_v8.glb?url'
import redBlockUrl from '../../assets/engine3d/red_block_v8.glb?url'
import v12Url from '../../assets/engine3d/v12.glb?url'
import {
  ENGINE_PARTS, GEARBOX_LABEL, ZONE_LABEL, PART_MAX_LEVEL, PERF_STATS, PERF_STAT_LABEL, SHIFT_MS, carStats, upgradePreview, convertToPaddle, enginePart, fmtCr, gearboxOf,
  damageOf, paddleConversionCost, paddleEligible, parcFermeMessage, partCondition, partLevel, partLevelAllowed, partRepairQuote, partUpgradeCost, partsReliefPct, repairEnginePart, stagePower, upgradeEnginePart,
  carPi, PI_CLASS_LETTER, partCalibration,
  BUYABLE_ENGINES, ENGINE_TYPES, engineSwapCost, fittedEngine, swapEngine, engineOverall, discountedPartCost,
  type CareerCar, type EnginePartId, type EngineTypeId, type GearboxKind, type OwnedCar
} from '@shared/career'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { useCalm } from '../../lib/motion'
import { disposeObject3D, disposeRenderer } from '../../lib/threeDispose'
import { useCtx } from '../../pages/career/ctx'
import { EngineUpgradePanel } from './UpgradeSystem'
import { ParcFermePanel } from './ParcFermePanel'

export function webglOk(): boolean {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

/** Gearbox of an owned car from the scanned AC car (tags / name) or the series. */
export function useGearbox(def: CareerCar): GearboxKind {
  const { carLibrary } = useApp()
  const { st } = useCareer()
  const link = st.links[def.id]
  const inst = carLibrary.cars.find((c) => c.sim === 'ac' && !!link && c.id.toLowerCase() === link.carId.toLowerCase())
  return gearboxOf(def, inst ? { tags: (inst as { tags?: string[] }).tags, name: inst.name } : null).kind
}

const ENGINE_MODEL: Record<EngineTypeId, string> = {
  stock: engineUrl,
  'crimson-v8': crimsonUrl,
  'v8-42': v842Url,
  'supercharged-v8': superchargedUrl,
  'red-block-v8': redBlockUrl,
  v12: v12Url,
}
const condColor = (c: number) => (c >= 85 ? 'var(--green)' : c >= 60 ? '#f5c451' : 'var(--red, #ff5d5d)')

function usePartActions(own: OwnedCar, def: CareerCar) {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const z = damageOf(own)
  const restr = stagePower(null, own.stage).restrictorPct
  return useMemo(() => ENGINE_PARTS.map((p) => {
    const lvl = partLevel(own, p.id)
    const cond = Math.round(partCondition(z, p.id))
    const quote = cond < 100 ? partRepairQuote(st, own, def, p.id) : null
    const next = lvl + 1
    const list = lvl < PART_MAX_LEVEL ? partUpgradeCost(def, p.id, next) : 0
    const cost = lvl < PART_MAX_LEVEL ? discountedPartCost(def, own, p.id, next) : 0
    const ferme = parcFermeMessage(st, 'upgrade')
    const block = ferme ?? (lvl >= PART_MAX_LEVEL ? 'Top level fitted' : !partLevelAllowed(own.stage, next) ? `Level ${next} needs ${next === 2 ? 'Stage 1' : 'Stage 2'}` : cond < 60 ? 'Repair first (below 60%)' : st.credits < cost ? 'Not enough credits' : null)
    return {
      p, lvl, cond, quote, cost, list, block, restr, calib: partCalibration(own, p.id),
      repair: () => quote && quote.items.length && ask({ title: `Repair ${p.short.toLowerCase()}: ${def.name}`, price: quote.net, balance: st.credits, detail: `${quote.items.map((i) => `${i.label} ${Math.round(i.pct)}%`).join(', ')}. Bill ${fmtCr(quote.total)}${quote.sponsorCovered ? `, sponsors cover ${quote.sponsorPct}% (${fmtCr(quote.sponsorCovered)})` : ''}. Repair bills are capped below the lowest race win.`, onConfirm: () => act((x) => repairEnginePart(x, own.uid, def, p.id), { ok: `${p.short} repaired.`, say: `${p.short} is fixed. Back to full strength.` }) }),
      upgrade: () => !block && ask({ title: `${p.tiers[next]}: ${def.name}`, price: cost, balance: st.credits, detail: `${p.short} level ${next}: ${PERF_STAT_LABEL[p.stat]} +${p.gainPerLevel}.${p.reliefPerLevel ? ' Power part: also takes RESTRICTOR off your car only (up to 4% in total, never below 0%).' : ' Handling parts improve your rating and setup advice; Assetto Corsa physics files are never edited.'}`, onConfirm: () => act((x) => upgradeEnginePart(x, own.uid, def, p.id), { ok: `${p.tiers[next]} fitted.`, celebrate: { kind: 'purchase', title: p.tiers[next], sub: def.name }, say: `${p.tiers[next]} fitted. ${PERF_STAT_LABEL[p.stat]} is up.` }) })
    }
  }), [own, def, st, act, ask, z, restr])
}

type Row = ReturnType<typeof usePartActions>[number]

function PartCard({ r, compact }: { r: Row; compact?: boolean }) {
  const { p, lvl, cond, quote } = r
  return (
    <div data-testid={`engine-part-${p.id}`} style={{ display: 'grid', gap: 8 }}>
      <div className="row spread"><b style={{ fontSize: 14 }}>{p.name}</b><span className="chip" style={{ fontSize: 10.5 }}>{PERF_STAT_LABEL[p.stat]}</span></div>
      {!compact && <div className="dim" style={{ fontSize: 11.5, lineHeight: 1.45 }}>{p.blurb}</div>}
      <div>
        <div className="row spread" style={{ fontSize: 11.5 }}><span>Condition</span><b style={{ color: condColor(cond) }}>{cond}%</b></div>
        <div style={{ height: 6, borderRadius: 4, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', marginTop: 3 }}><motion.div initial={{ width: 0 }} animate={{ width: `${cond}%` }} transition={{ duration: 0.6 }} style={{ height: '100%', background: condColor(cond) }} /></div>
      </div>
      <div className="row" style={{ gap: 4 }}>{Array.from({ length: PART_MAX_LEVEL }, (_, i) => <span key={i} style={{ flex: 1, height: 5, borderRadius: 3, background: i < lvl ? 'var(--accent)' : 'rgba(255,255,255,0.1)' }} />)}</div>
      <div style={{ fontSize: 11.5 }}>Level {lvl}/{PART_MAX_LEVEL}: {p.tiers[lvl]} · <b>{PERF_STAT_LABEL[p.stat]} +{lvl * p.gainPerLevel}</b></div>
      {lvl > 0 && r.calib < 100 && <div data-testid={`part-calibration-${p.id}`} style={{ fontSize: 11, color: '#f5c451' }}>Calibrating {r.calib}%: half of level {lvl}'s gain until clean practice laps finish it</div>}
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <button className="btn sm" disabled={!quote?.items.length} onClick={r.repair} data-testid={`repair-${p.id}`}><Wrench size={12} /> {quote?.items.length ? `Repair · ${fmtCr(quote.net)}` : 'Undamaged'}</button>
        <button className="btn primary sm" disabled={!!r.block} title={r.block ?? ''} onClick={r.upgrade} data-testid={`upgrade-${p.id}`}><ArrowUpCircle size={12} /> {lvl >= PART_MAX_LEVEL ? 'Maxed' : r.list > r.cost ? <>Upgrade · <s className="dim">{fmtCr(r.list)}</s> {fmtCr(r.cost)}</> : `Upgrade · ${fmtCr(r.cost)}`}</button>
      </div>
      {r.block && lvl < PART_MAX_LEVEL && <div className="dim" style={{ fontSize: 10.5 }}>{r.block}</div>}
    </div>
  )
}

export function EngineBay({ own, def }: { own: OwnedCar; def: CareerCar }) {
  const rows = usePartActions(own, def)
  // v1.5.43: the next round's track type for the build-philosophy synergy
  const { st: careerSt } = useCareer()
  const nextTrack = careerSt.seasons.find((s) => !s.done && s.carUid === own.uid)?.rounds.find((r) => r.status !== 'done')?.track.type ?? null
  const gearbox = useGearbox(def)
  const fitted = fittedEngine(own)
  const [webgl] = useState(() => webglOk())
  const [sel, setSel] = useState<EnginePartId | null>(null)
  const [hover, setHover] = useState<EnginePartId | null>(null)
  const active = sel ?? hover
  const row = rows.find((r) => r.p.id === active) ?? null
  return (
    <div data-testid="engine-bay">
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.7fr) minmax(260px, 1fr)', gap: 14 }}>
        <div style={{ position: 'relative' }}>
          {webgl ? <EngineViewer3D key={fitted.id} modelUrl={ENGINE_MODEL[fitted.id]} active={active} onHover={setHover} onSelect={(id) => setSel((s) => (s === id ? null : id))} /> : <div data-testid="engine-webgl-fallback" className="dim" style={{ padding: 18, borderRadius: 14, border: '1px solid var(--line)', fontSize: 12.5 }}>3D needs WebGL, which is not available here. Every part, repair and upgrade is in the list.</div>}
          <AnimatePresence>
            {row && webgl && (
              <motion.div key={row.p.id} initial={{ opacity: 0, y: 8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6 }} transition={{ duration: 0.18 }}
                onMouseEnter={() => setHover(row.p.id)}
                style={{ position: 'absolute', right: 12, top: 12, width: 270, padding: 14, borderRadius: 14, background: 'rgba(12,10,12,0.92)', border: '1px solid var(--accent)', boxShadow: '0 12px 40px rgba(0,0,0,0.5)', backdropFilter: 'blur(6px)' }}>
                <PartCard r={row} compact />
                {row.quote && <div style={{ fontSize: 12, lineHeight: 1.5, marginTop: 8 }}>{ZONE_LABEL[row.quote.items[0]?.zone ?? 'centre']}: click Repair to clear this. It stays on the car, and on the next race, until you do. Cost {fmtCr(row.quote.net)}.</div>}
                {sel && <button className="btn ghost sm" style={{ marginTop: 6 }} onClick={() => setSel(null)}>Close</button>}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        <StatsCard own={own} def={def} gearbox={gearbox} preview={active} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginTop: 14 }}>
        {rows.map((r) => (
          <motion.div key={r.p.id} onMouseEnter={() => setHover(r.p.id)} onMouseLeave={() => setHover(null)} whileHover={{ y: -2 }}
            style={{ padding: 12, borderRadius: 12, border: `1px solid ${active === r.p.id ? 'var(--accent)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)', transition: 'border-color .2s' }}>
            <PartCard r={r} />
            {r.lvl < PART_MAX_LEVEL && <button className="btn ghost sm" style={{ marginTop: 6 }} data-testid={`preview-${r.p.id}`} onFocus={() => setHover(r.p.id)} onBlur={() => setHover(null)} onClick={() => setSel((s) => (s === r.p.id ? null : r.p.id))}>{sel === r.p.id ? 'Hide preview' : 'Preview upgrade'}</button>}
          </motion.div>
        ))}
      </div>
      <EngineTypeShop own={own} def={def} />
      <ParcFermePanel st={careerSt} />
      <EngineUpgradePanel own={own} def={def} track={nextTrack} />
    </div>
  )
}

export function StatsCard({ own, def, gearbox, preview }: { own: OwnedCar; def: CareerCar; gearbox: GearboxKind; preview?: EnginePartId | 'paddle' | null }) {
  const restr = stagePower(null, own.stage).restrictorPct
  const s = carStats(own, def, { gearbox, stageRestrictorPct: restr })
  // v1.5.9: green segment + "+N" for what the selected / hovered part's next level adds (real carStats math; nothing when maxed)
  const pv = upgradePreview(own, def, preview, { gearbox, stageRestrictorPct: restr })
  return (
    <div data-testid="engine-stats" style={{ padding: 14, borderRadius: 14, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)', display: 'grid', gap: 10, alignContent: 'start' }}>
      <div className="row spread" style={{ gap: 6 }}><span className="row" style={{ gap: 6 }}><Gauge size={15} /><b>Performance</b></span><span className="chip mono" data-testid="stats-pi" title="Performance Index (build spec: base + stage + calibrated parts + paddles + engine map + engine type)" style={{ fontSize: 10.5 }}>PI {carPi(own, def)} · {PI_CLASS_LETTER(carPi(own, def))}</span></div>
      <div className="dim" data-testid="fitted-engine" style={{ fontSize: 11 }}>Engine: {fittedEngine(own).name} · {fittedEngine(own).style}</div>
      {PERF_STATS.map((k) => (
        <div key={k}>
          <div className="row spread" style={{ fontSize: 12 }}><span>{PERF_STAT_LABEL[k]}</span><span className="row" style={{ gap: 6 }}>{pv && pv.delta[k] > 0 && <b className="mono" data-testid={`stat-preview-delta-${k}`} style={{ color: 'var(--green, #3ddc84)' }}>+{pv.delta[k]}</b>}<b className="mono">{s.total[k]}</b></span></div>
          <div style={{ position: 'relative', height: 7, borderRadius: 4, background: 'rgba(255,255,255,0.08)', overflow: 'hidden', marginTop: 3 }}>
            <motion.div initial={{ width: 0 }} animate={{ width: `${s.total[k]}%` }} transition={{ duration: 0.7 }} style={{ height: '100%', background: 'linear-gradient(90deg, var(--accent), #ffd27a)' }} />
            {pv && pv.delta[k] > 0 && <motion.div data-testid={`stat-preview-bar-${k}`} initial={{ opacity: 0 }} animate={{ opacity: [0.65, 1, 0.65] }} transition={{ duration: 1.6, repeat: Infinity }} style={{ position: 'absolute', top: 0, bottom: 0, left: `${s.total[k]}%`, width: `${pv.delta[k]}%`, background: 'var(--green, #3ddc84)', boxShadow: '0 0 8px rgba(61,220,132,0.6)' }} />}
          </div>
          <div className="dim" style={{ fontSize: 10.5 }}>base {s.base[k]} · stage +{s.stage[k]} · parts +{s.parts[k]}{s.engine[k] ? ` · engine ${s.engine[k] > 0 ? '+' : ''}${s.engine[k]}` : ''}{s.paddle[k] ? ` · paddles +${s.paddle[k]}` : ''}{s.damage[k] ? ` · damage ${s.damage[k]}` : ''}</div>
        </div>
      ))}
      <div className="dim" style={{ fontSize: 11 }}>Gearbox: {own.paddleShiftConverted ? 'Paddle shift (converted)' : GEARBOX_LABEL[gearbox]}{s.shiftMs ? ` · ~${s.shiftMs} ms shifts` : ''}</div>
      <div className="dim" style={{ fontSize: 11 }}>RESTRICTOR {Math.max(0, restr - partsReliefPct(own, restr))}% on your car{partsReliefPct(own, restr) ? ` (stage ${restr}% − ${partsReliefPct(own, restr)}% from power parts)` : ` (stage spec)`}. AI cars keep the stage spec and their skill.</div>
    </div>
  )
}

const signStat = (n: number) => (n > 0 ? `+${n}` : `${n}`)
const clampPct = (n: number) => Math.max(0, Math.min(100, n))

/** Animated bars for an engine's own boost, plus the car's projected rating if it is fitted. */
function EngineBoostBars({ stats, accent, projected, current }: { stats: { acceleration: number; topSpeed: number; handling: number }; accent: string; projected?: { acceleration: number; topSpeed: number; handling: number }; current?: { acceleration: number; topSpeed: number; handling: number } }) {
  const overall = engineOverall(stats)
  return (
    <div data-testid="engine-boost-bars" style={{ display: 'grid', gap: 6 }}>
      {PERF_STATS.map((k) => {
        const boost = stats[k]
        const width = clampPct(Math.abs(boost) * 6.5)
        return (
          <div key={k}>
            <div className="row spread" style={{ fontSize: 10.5 }}>
              <span>{PERF_STAT_LABEL[k]}</span>
              <span className="row" style={{ gap: 6 }}>
                {projected && current && <b className="mono" style={{ fontSize: 10, color: 'rgba(255,255,255,0.55)' }}>{current[k]} → {projected[k]}</b>}
                <b className="mono" style={{ color: boost > 0 ? 'var(--green, #3ddc84)' : boost < 0 ? 'var(--red, #ff5d5d)' : 'inherit' }}>{signStat(boost)}</b>
              </span>
            </div>
            <div style={{ position: 'relative', height: 7, borderRadius: 4, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
              {projected && <motion.div initial={{ width: 0 }} animate={{ width: `${projected[k]}%` }} transition={{ duration: 0.75 }} style={{ position: 'absolute', inset: 0, width: `${projected[k]}%`, background: 'rgba(255,255,255,0.16)' }} />}
              <motion.div initial={{ width: 0 }} animate={{ width: `${width}%` }} transition={{ duration: 0.7, delay: 0.05 }} style={{ position: 'relative', height: '100%', background: boost >= 0 ? accent : '#ff5d5d', boxShadow: boost > 0 ? `0 0 10px ${accent}` : undefined }} />
            </div>
          </div>
        )
      })}
      <div>
        <div className="row spread" style={{ fontSize: 10.5 }}><span>Overall boost</span><b className="mono" style={{ color: overall > 0 ? 'var(--green, #3ddc84)' : overall < 0 ? 'var(--red, #ff5d5d)' : 'inherit' }}>{signStat(overall)}</b></div>
        <div style={{ height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
          <motion.div initial={{ width: 0 }} animate={{ width: `${clampPct(Math.max(6, overall * 5))}%` }} transition={{ duration: 0.85 }} style={{ height: '100%', background: `linear-gradient(90deg, ${accent}, #ffd27a)` }} />
        </div>
      </div>
    </div>
  )
}

/** Buy or refit an engine. Swapping clears the old engine's part upgrades. */
export function EngineTypeShop({ own, def }: { own: OwnedCar; def: CareerCar }) {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const fitted = fittedEngine(own)
  const gearbox = useGearbox(def)
  const [previewId, setPreviewId] = useState<EngineTypeId>(fitted.id)
  const [webgl] = useState(() => webglOk())
  const options = ENGINE_TYPES.filter((e) => e.id === 'stock' || (BUYABLE_ENGINES as readonly string[]).includes(e.id))
  const preview = options.find((e) => e.id === previewId) ?? fitted
  const current = carStats(own, def, { gearbox })
  const projectedOf = (stats: { acceleration: number; topSpeed: number; handling: number }) => ({
    acceleration: clampPct(current.total.acceleration - fitted.stats.acceleration + stats.acceleration),
    topSpeed: clampPct(current.total.topSpeed - fitted.stats.topSpeed + stats.topSpeed),
    handling: clampPct(current.total.handling - fitted.stats.handling + stats.handling),
  })
  return (
    <div data-testid="engine-type-shop" style={{ marginTop: 14, padding: 14, borderRadius: 14, border: '1px solid var(--line)' }}>
      <div className="row spread"><b>Engine type</b><span className="chip" data-testid="fitted-engine-chip" style={{ color: fitted.accent }}>{fitted.name}</span></div>
      <div className="dim" style={{ fontSize: 11.5, marginTop: 6, lineHeight: 1.5 }}>
        Each engine is a specialty: a significant boost to acceleration, top speed, handling or overall, plus a workshop incentive.
        Fitting a different engine clears the upgrades bought for the old one. Paddle shift and cooling stay.
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.4fr) minmax(240px, 1fr)', gap: 12, marginTop: 12 }}>
        <div>
          {webgl
            ? <EngineViewer3D key={preview.id} modelUrl={ENGINE_MODEL[preview.id]} showPins={false} active={null} onHover={() => {}} onSelect={() => {}} />
            : <div className="dim" style={{ padding: 18, borderRadius: 14, border: '1px solid var(--line)', fontSize: 12.5 }}>3D preview needs WebGL. The boost bars still show what each engine does.</div>}
          <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Preview: {preview.name}. Hover a card to spin that engine.</div>
        </div>
        <div style={{ padding: 12, borderRadius: 12, border: `1px solid ${preview.accent}`, background: 'rgba(255,255,255,0.03)', display: 'grid', gap: 8, alignContent: 'start' }}>
          <div className="row spread"><b>{preview.name}</b><span className="chip" style={{ color: preview.accent, fontSize: 10 }}>{preview.style}</span></div>
          <EngineBoostBars stats={preview.stats} accent={preview.accent} current={current.total} projected={projectedOf(preview.stats)} />
          <div className="dim" style={{ fontSize: 11.5, lineHeight: 1.45 }}>{preview.blurb}</div>
          <div style={{ fontSize: 11.5, color: preview.accent }}>{preview.incentive}</div>
        </div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginTop: 12 }}>
        {options.map((e) => {
          const on = e.id === fitted.id
          const hot = e.id === preview.id
          const cost = engineSwapCost(def, e.id)
          const afford = st.credits >= cost
          const overall = engineOverall(e.stats)
          return (
            <div key={e.id} data-testid={`engine-option-${e.id}`} onMouseEnter={() => setPreviewId(e.id)} onFocus={() => setPreviewId(e.id)}
              style={{ padding: 12, borderRadius: 12, border: `1px solid ${on ? e.accent : hot ? e.accent : 'var(--line)'}`, background: on || hot ? 'rgba(255,255,255,0.04)' : 'transparent', display: 'grid', alignContent: 'start', gap: 6 }}>
              <div className="row spread"><b style={{ fontSize: 13 }}>{e.name}</b>{on && <span className="chip" style={{ fontSize: 10 }}>Fitted</span>}</div>
              <div className="dim" style={{ fontSize: 11 }}>{e.style}</div>
              <EngineBoostBars stats={e.stats} accent={e.accent} />
              <div className="mono" style={{ fontSize: 11 }}>Overall {signStat(overall)} · {e.ballastKg ? `${e.ballastKg} kg ballast` : 'no ballast'} · {e.restrictorPct < 0 ? `${-e.restrictorPct}% more power` : e.restrictorPct > 0 ? `${e.restrictorPct}% less power` : 'stock power'}</div>
              <div style={{ fontSize: 11, color: e.accent }}>{e.incentive}</div>
              <div className="dim" style={{ fontSize: 10.5, lineHeight: 1.4 }}>{e.blurb}</div>
              <button className="btn primary sm" style={{ marginTop: 2 }} disabled={on || !afford} data-testid={`fit-engine-${e.id}`}
                onClick={() => ask({
                  title: `${e.id === 'stock' ? 'Refit original engine' : `Fit ${e.name}`}: ${def.name}`,
                  price: cost,
                  balance: st.credits,
                  detail: `${e.blurb} ${e.incentive}. Upgrades bought for the ${fitted.name} are cleared: part levels, calibration, wear and the engine map start again. Paddle shift and cooling stay. In Assetto Corsa your car picks up ${e.ballastKg ? `${e.ballastKg} kg of ballast` : 'no extra ballast'} and ${e.restrictorPct < 0 ? `${-e.restrictorPct}% less restrictor` : e.restrictorPct > 0 ? `${e.restrictorPct}% more restrictor` : 'the stage restrictor'}.`,
                  onConfirm: () => act((x) => swapEngine(x, own.uid, def, e.id), { ok: `${e.name} fitted.`, celebrate: { kind: 'purchase', title: e.name, sub: def.name }, say: `${e.name} is in. ${e.incentive}.` }),
                })}>
                {on ? 'Fitted' : cost ? `Fit · ${fmtCr(cost)}` : 'Refit original'}
              </button>
              {!on && !afford && <div className="dim" style={{ fontSize: 10.5 }}>Not enough credits</div>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Paddle-shift conversion card (Garage → R&D / upgrades). */
export function PaddleConversion({ own, def }: { own: OwnedCar; def: CareerCar }) {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const kind = useGearbox(def)
  const cost = paddleConversionCost(def)
  if (!own.paddleShiftConverted && !paddleEligible(kind)) return null
  return (
    <div data-testid="paddle-conversion" style={{ marginTop: 14, padding: 14, borderRadius: 14, border: `1px solid ${own.paddleShiftConverted ? 'var(--green)' : 'var(--line)'}` }}>
      <div className="row spread"><b className="row" style={{ gap: 6 }}><Zap size={14} /> Paddle-shift conversion</b>{own.paddleShiftConverted ? <span className="chip" style={{ color: 'var(--green)' }}>Fitted</span> : <span className="mono">{fmtCr(cost)}</span>}</div>
      <div className="dim" style={{ fontSize: 11.5, marginTop: 6, lineHeight: 1.5 }}>This car only has a stick shift. The conversion fits an actuated clutch and steering-wheel paddles: shifts drop from ~{SHIFT_MS['h-pattern']} ms to ~{SHIFT_MS.paddle} ms (Acceleration +3). In Assetto Corsa you shift with Gear up / Gear down on your paddles and keep Auto clutch on; the car's own drivetrain.ini is never edited.</div>
      {!own.paddleShiftConverted && <button className="btn primary sm" style={{ marginTop: 10 }} disabled={st.credits < cost} onClick={() => ask({ title: `Paddle-shift conversion: ${def.name}`, price: cost, balance: st.credits, detail: 'Actuated clutch and wheel paddles instead of the H-pattern stick.', onConfirm: () => act((x) => convertToPaddle(x, own.uid, def, kind), { ok: 'Paddle shift fitted.', celebrate: { kind: 'purchase', title: 'Paddle-shift conversion', sub: def.name }, say: 'Paddles are on. Flat-shift heaven.' }) })}><Zap size={12} /> Convert to paddle shift</button>}
    </div>
  )
}

// ───────────────────────── three.js viewer

type T3 = typeof import('three')
const MAX_BOXES = 6

export function EngineViewer3D({ modelUrl, active, onHover, onSelect, showPins = true }: { modelUrl: string; active: EnginePartId | null; onHover: (id: EnginePartId | null) => void; onSelect: (id: EnginePartId) => void; showPins?: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  const pins = useRef<Record<string, HTMLButtonElement | null>>({})
  const rig = useRef<{ setActive: (id: EnginePartId | null) => void; setAuto: (b: boolean) => void; dispose: () => void } | null>(null)
  const [progress, setProgress] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [auto, setAuto] = useState(true)
  const reduce = useCalm() // Phase 2 (B5): OS reduced-motion preference as well as Settings → Reduce motion
  const cbs = useRef({ onHover, onSelect }); cbs.current = { onHover, onSelect }

  useEffect(() => {
    let dead = false
    ;(async () => {
      try {
        const r = await createEngineRig(host.current!, pins.current, modelUrl, { hover: (id) => cbs.current.onHover(id), select: (id) => cbs.current.onSelect(id), progress: (p) => !dead && setProgress(p) })
        if (dead) { r.dispose(); return }
        rig.current = r
        r.setAuto(!reduce)
        setState('ready')
      } catch (e) { console.warn('[engine-3d]', e instanceof Error ? e.message : e); if (!dead) setState('failed') }
    })()
    return () => { dead = true; rig.current?.dispose(); rig.current = null }
  }, [modelUrl])
  useEffect(() => { rig.current?.setActive(active) }, [active, state])
  useEffect(() => { rig.current?.setAuto(auto && !reduce) }, [auto, reduce, state])

  return (
    <div data-testid="engine-viewer" data-state={state} style={{ position: 'relative', width: '100%', aspectRatio: '16 / 10', borderRadius: 14, overflow: 'hidden', background: 'radial-gradient(ellipse at 50% 60%, #2b2f38 0%, #14161b 55%, #07080a 100%)' }}>
      <div ref={host} aria-label="Interactive 3D race engine. Drag to orbit, scroll to zoom, hover a part to inspect it." style={{ position: 'absolute', inset: 0, cursor: 'grab', touchAction: 'none' }} />
      {showPins && ENGINE_PARTS.map((p) => (
        <button key={p.id} ref={(el) => { pins.current[p.id] = el }} data-testid={`engine-pin-${p.id}`} onMouseEnter={() => onHover(p.id)} onMouseLeave={() => onHover(null)} onClick={() => onSelect(p.id)}
          style={{ position: 'absolute', left: 0, top: 0, opacity: 0, transform: 'translate(-50%, -50%)', padding: '3px 8px', borderRadius: 999, fontSize: 10.5, fontWeight: 700, border: `1px solid ${active === p.id ? 'var(--accent)' : 'rgba(255,255,255,0.35)'}`, background: active === p.id ? 'var(--accent)' : 'rgba(10,10,12,0.72)', color: active === p.id ? '#111' : '#fff', cursor: 'pointer', transition: 'background .15s, opacity .2s', whiteSpace: 'nowrap', pointerEvents: state === 'ready' ? 'auto' : 'none' }}>
          {enginePart(p.id).short}
        </button>
      ))}
      {state === 'loading' && <div className="chip" style={{ position: 'absolute', left: 12, top: 12 }}>Loading high-detail engine… {Math.round(progress * 100)}%</div>}
      {state === 'failed' && <div className="dim" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: 12.5 }}>The 3D engine could not load. Use the parts list below.</div>}
      {state === 'ready' && showPins && <div className="row" style={{ position: 'absolute', left: 12, bottom: 10, gap: 8 }}>
        <button className="btn sm" onClick={() => setAuto((a) => !a)} data-testid="engine-autorotate"><RotateCw size={12} /> {auto ? 'Stop rotating' : 'Auto-rotate'}</button>
        <span className="dim" style={{ fontSize: 11, alignSelf: 'center' }}>Drag to orbit · scroll to zoom · click a part</span>
      </div>}
    </div>
  )
}

async function createEngineRig(el: HTMLDivElement, pinEls: Record<string, HTMLButtonElement | null>, modelUrl: string, cb: { hover: (id: EnginePartId | null) => void; select: (id: EnginePartId) => void; progress: (p: number) => void }) {
  const [T, { OrbitControls }, { GLTFLoader }, { MeshoptDecoder }, { RoomEnvironment }] = await Promise.all([
    import('three'), import('three/examples/jsm/controls/OrbitControls.js'), import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js'), import('three/examples/jsm/environments/RoomEnvironment.js')
  ]) as [T3, typeof import('three/examples/jsm/controls/OrbitControls.js'), typeof import('three/examples/jsm/loaders/GLTFLoader.js'), typeof import('three/examples/jsm/libs/meshopt_decoder.module.js'), typeof import('three/examples/jsm/environments/RoomEnvironment.js')]
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.setClearColor(0x000000, 0)
  const canvas = renderer.domElement
  canvas.style.cssText = 'width:100%;height:100%;display:block'
  el.appendChild(canvas)
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(32, 16 / 10, 0.05, 40)
  const pmrem = new T.PMREMGenerator(renderer)
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.03)
  scene.environment = envRT.texture
  pmrem.dispose()
  // studio three-point lighting on top of the room reflections
  const key = new T.DirectionalLight(0xfff1e0, 2.2); key.position.set(3, 4, 3); scene.add(key)
  const fill = new T.DirectionalLight(0xdfe8ff, 0.8); fill.position.set(-4, 2, 1.5); scene.add(fill)
  const rim = new T.DirectionalLight(0xffffff, 1.4); rim.position.set(0, 3, -4); scene.add(rim)
  scene.add(new T.HemisphereLight(0xffffff, 0x202020, 0.35))

  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true; controls.dampingFactor = 0.07
  controls.enablePan = false; controls.minDistance = 1.6; controls.maxDistance = 6.5
  controls.rotateSpeed = 0.75; controls.zoomSpeed = 0.8; controls.autoRotateSpeed = 0.9
  camera.position.set(2.7, 1.5, 3.1); controls.target.set(0, -0.05, 0); controls.update()

  // model: centred and scaled so the longest side is 2 units, the space regions.json / anchors.json were mapped in
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  const gltf = await loader.loadAsync(modelUrl, (e) => { if (e.total) cb.progress(e.loaded / e.total) })
  const root = gltf.scene
  const box = new T.Box3().setFromObject(root)
  const size = box.getSize(new T.Vector3()), centre = box.getCenter(new T.Vector3())
  const k = 2 / Math.max(size.x, size.y, size.z)
  const holder = new T.Group()
  root.position.sub(centre)
  holder.scale.setScalar(k)
  holder.add(root)
  scene.add(holder)

  // glow: emissive pulse on fragments inside the active part's boxes (world space = normalised model space)
  const uniforms = { uBoxMin: { value: Array.from({ length: MAX_BOXES }, () => new T.Vector3()) }, uBoxMax: { value: Array.from({ length: MAX_BOXES }, () => new T.Vector3()) }, uBoxN: { value: 0 }, uGlow: { value: 0 }, uTime: { value: 0 }, uGlowColor: { value: new T.Color(0xff8a2a) } }
  root.traverse((o) => {
    const m = o as import('three').Mesh
    if (!m.isMesh) return
    const mats = Array.isArray(m.material) ? m.material : [m.material]
    for (const mat of mats) {
      const sm = mat as import('three').MeshStandardMaterial
      if (sm.map) sm.map.anisotropy = renderer.capabilities.getMaxAnisotropy()
      sm.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, uniforms)
        sh.vertexShader = 'varying vec3 vWorldP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;')
        sh.fragmentShader = `varying vec3 vWorldP;\nuniform vec3 uBoxMin[${MAX_BOXES}];\nuniform vec3 uBoxMax[${MAX_BOXES}];\nuniform int uBoxN;\nuniform float uGlow;\nuniform float uTime;\nuniform vec3 uGlowColor;\n` + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float hit = 0.0;
  for (int i = 0; i < ${MAX_BOXES}; i++) { if (i < uBoxN && all(greaterThanEqual(vWorldP, uBoxMin[i])) && all(lessThanEqual(vWorldP, uBoxMax[i]))) hit = 1.0; }
  totalEmissiveRadiance += hit * uGlow * uGlowColor * (0.45 + 0.25 * sin(uTime * 4.0));`)
      }
      sm.needsUpdate = true
    }
  })

  // cheap invisible proxy boxes for hover picking (raycasting 1.6M triangles per mouse move would stall)
  const proxyMat = new T.MeshBasicMaterial({ visible: false })
  const proxies: import('three').Mesh[] = []
  for (const p of ENGINE_PARTS) for (const b of p.boxes) {
    const g = new T.BoxGeometry(b[3] - b[0], b[4] - b[1], b[5] - b[2])
    const mesh = new T.Mesh(g, proxyMat)
    mesh.position.set((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2)
    mesh.userData.part = p.id
    scene.add(mesh); proxies.push(mesh)
  }
  const ray = new T.Raycaster(), ndc = new T.Vector2()
  let hovered: EnginePartId | null = null
  const pick = (ev: PointerEvent) => {
    const r = canvas.getBoundingClientRect()
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObjects(proxies, false)[0]
    return (hit?.object.userData.part as EnginePartId | undefined) ?? null
  }
  let down = { x: 0, y: 0 }
  const onMove = (ev: PointerEvent) => { if (ev.buttons) return; const id = pick(ev); if (id !== hovered) { hovered = id; cb.hover(id); canvas.style.cursor = id ? 'pointer' : 'grab' } }
  const onDown = (ev: PointerEvent) => { down = { x: ev.clientX, y: ev.clientY } }
  const onUp = (ev: PointerEvent) => { if (Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 5) { const id = pick(ev); if (id) cb.select(id) } }
  const onLeave = () => { if (hovered) { hovered = null; cb.hover(null) } }
  canvas.addEventListener('pointermove', onMove); canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointerup', onUp); canvas.addEventListener('pointerleave', onLeave)
  controls.addEventListener('start', () => { controls.autoRotate = false })

  let activeId: EnginePartId | null = null
  const setActive = (id: EnginePartId | null) => {
    activeId = id
    const bx = id ? enginePart(id).boxes.slice(0, MAX_BOXES) : []
    bx.forEach((b, i) => { uniforms.uBoxMin.value[i].set(b[0], b[1], b[2]); uniforms.uBoxMax.value[i].set(b[3], b[4], b[5]) })
    uniforms.uBoxN.value = bx.length
  }
  const resize = () => { const w = el.clientWidth || 1, h = el.clientHeight || 1; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
  const ro = new ResizeObserver(resize); ro.observe(el); resize()
  const v = new T.Vector3(), n = new T.Vector3(), toCam = new T.Vector3()
  let raf = 0, last = performance.now()
  const loop = (t: number) => {
    raf = requestAnimationFrame(loop)
    if (document.hidden) return
    const dt = Math.min(0.05, (t - last) / 1000); last = t
    uniforms.uTime.value += dt
    uniforms.uGlow.value += ((activeId ? 1 : 0) - uniforms.uGlow.value) * Math.min(1, dt * 10)
    controls.update()
    renderer.render(scene, camera)
    const w = el.clientWidth, h = el.clientHeight
    for (const p of ENGINE_PARTS) {
      const pin = pinEls[p.id]; if (!pin) continue
      v.set(...p.anchor); n.set(...p.normal)
      toCam.copy(camera.position).sub(v).normalize()
      const facing = n.dot(toCam)
      v.project(camera)
      pin.style.left = `${((v.x + 1) / 2) * w}px`; pin.style.top = `${((1 - v.y) / 2) * h}px`
      pin.style.opacity = String(p.id === activeId ? 1 : facing > 0.05 ? 0.92 : 0.28)
    }
  }
  raf = requestAnimationFrame(loop)
  return {
    setActive,
    setAuto: (b: boolean) => { controls.autoRotate = b },
    dispose: () => {
      cancelAnimationFrame(raf); ro.disconnect(); controls.dispose()
      canvas.removeEventListener('pointermove', onMove); canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointerup', onUp); canvas.removeEventListener('pointerleave', onLeave)
      disposeObject3D(scene as unknown as Parameters<typeof disposeObject3D>[0]) // Phase 2 (B5): shared disposer
      envRT.dispose(); disposeRenderer(renderer); canvas.remove() // also releases the WebGL context (it used to leak one per visit)
    }
  }
}
