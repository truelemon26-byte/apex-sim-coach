import { motion } from 'framer-motion'
import { CalendarDays, ExternalLink, Flag, Package, Truck, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  EVENT_TIERS, EVENTS_PER_WEEK, SERIES, STAFF, TRACK_TYPE_LABEL, TRANSPORT, buildPool, buyTransport, buyTyres, costTotal, drivable, endSeason, eventCosts, fireStaff, fmtCr, hireStaff,
  CIRCUIT_ONLY_LABEL, RESTRICTED_LABEL, roundBadges, restrictionFor, trackSuitable, installedState, licenceById, maxEventTier, newSeason, seasonPool, travelBand, tyreCapacity, tyreSetPrice, type SeriesId, type TrackType
} from '@shared/career'
import { Card, CardHead } from '../../components/ui'
import { TrackPhoto } from '../../components/career/media'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { useCtx } from './ctx'

const TYPES = Object.keys(TRACK_TYPE_LABEL) as TrackType[]

export function Season() {
  const { st } = useCareer()
  const season = st.seasons.find((s) => !s.done)
  return (
    <div data-tour="season">
      {season ? <Calendar /> : <SeasonSetup />}
      <Logistics />
    </div>
  )
}

function SeasonSetup() {
  const { st, act, cars, save } = useCareer()
  const { profile, library, carLibrary } = useApp()
  const catalog = cars()
  const [carUid, setCarUid] = useState(st.cars[0]?.uid ?? '')
  const own = st.cars.find((c) => c.uid === carUid)
  const def = own ? catalog.find((c) => c.id === own.carId) : undefined
  const series = def ? SERIES.find((s) => s.id === def.series)! : SERIES[0]
  const max = own ? maxEventTier(st, own.uid, series.id) : 1
  const [tier, setTier] = useState<number>(1)
  // v1.4.2: career mode is Assetto Corsa only (the rest of the app stays multi-sim)
  const ownedSims = ['ac' as const]
  const d = def ? drivable(def, carLibrary.cars, ownedSims as never, st.links[def.id]) : null
  const pool = useMemo(() => buildPool(library.entries, st.trackTypes).filter((t) => t.sim === 'ac' && installedState(t, library.entries) !== 'not-found'), [library.entries, st.trackTypes])
  const sp = useMemo(() => seasonPool(series.id as SeriesId, pool, ownedSims as never, st.trackTypes), [series.id, pool, d?.sims.join(), st.trackTypes])
  // Only tracks the scan actually found can be launched in AC; stock recommendations that aren't installed are listed separately.
  const scannedAc = library.entries.some((e) => e.sim === 'ac' && (e.source === 'scanned' || e.source === 'mod'))
  // v1.4.4: circuit-only classes (GT, F1–F3, juniors, karts, Le Mans) never get streets, roads, touge, drift, freeroam or rally maps
  const restriction = restrictionFor(series.id as SeriesId, def ?? null)
  const raceable = useMemo(() => sp.tracks.filter((t) => installedState(t, library.entries) === 'installed' && trackSuitable(t, restriction).ok), [sp.tracks, library.entries, restriction])
  const restrictedOut = useMemo(() => restriction ? pool.filter((t) => installedState(t, library.entries) === 'installed' && [...series.trackTypes, ...series.fallbackTypes].includes(t.type) && !trackSuitable(t, restriction).ok) : [], [pool, restriction, series.id])
  const notInstalled = sp.tracks.filter((t) => !raceable.includes(t))
  const n = series.roundsPerSeason[profile.level]
  const locked = series.minLicence && !st.licences.includes(series.minLicence)
  const missingRecs = sp.recommended.filter((r) => !r.matches.length && !r.rec.stock).slice(0, 4)
  if (!st.cars.length) return <Card style={{ padding: 22 }}><div className="dim">Buy a car first.</div></Card>
  return (
    <Card hover={false} style={{ padding: 20 }}>
      <CardHead icon={<CalendarDays size={16} />} title="Plan a season" />
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
        <label className="field">Car<select className="input" value={carUid} onChange={(e) => setCarUid(e.target.value)}>{st.cars.map((c) => <option key={c.uid} value={c.uid}>{catalog.find((x) => x.id === c.carId)?.name ?? c.carId}</option>)}</select></label>
        <label className="field">Series<input className="input" readOnly value={st.seriesNames[series.id] ?? series.name} /></label>
        <label className="field">Event tier (max {max})<select className="input" value={Math.min(tier, max)} onChange={(e) => setTier(Number(e.target.value))}>{EVENT_TIERS.filter((t) => t.tier <= max).map((t) => <option key={t.tier} value={t.tier}>{t.name} · entry {fmtCr(t.entry)} · win {fmtCr(t.prize[0])}</option>)}</select></label>
      </div>
      <div className="dim" style={{ fontSize: 12.5, marginTop: 10 }}>
        {n} rounds ({profile.level === 'semipro' ? 'Semi-Pro' : profile.level} plan: up to {EVENTS_PER_WEEK[profile.level]} race weekend{EVENTS_PER_WEEK[profile.level] > 1 ? 's' : ''} a week). {d && (d.ok ? `Drivable in: ${d.why}.` : `Not drivable yet: ${d.why}`)}
      </div>
      {locked && <div className="chip amber" style={{ marginTop: 8 }}>Needs the {licenceById(series.minLicence!).name}</div>}
      <div style={{ marginTop: 14 }}>
        <div className="row spread"><b style={{ fontSize: 13 }}>Track pool · {series.trackTypes.map((t) => TRACK_TYPE_LABEL[t]).join(' / ')}</b>{sp.usingFallback && <span className="chip amber">Fallback: no {sp.preferredMissing.map((t) => TRACK_TYPE_LABEL[t].toLowerCase()).join('/')} tracks installed — using {series.fallbackTypes.map((t) => TRACK_TYPE_LABEL[t].toLowerCase()).join('/')}</span>}</div>
        <div style={{ display: 'grid', gap: 4, marginTop: 8, maxHeight: 260, overflow: 'auto' }}>
          {raceable.map((t) => (
            <div key={t.key} className="row spread" style={{ fontSize: 12.5, padding: '5px 8px', borderRadius: 8, background: 'rgba(255,255,255,0.02)' }}>
              <span>{t.name} <span className="dim" style={{ fontSize: 11 }}>· {t.origin}{t.note ? ` · ${t.note}` : ''}</span></span>
              <select className="input" style={{ width: 170, padding: '4px 8px', fontSize: 11.5 }} value={t.type} onChange={(e) => save({ ...st, trackTypes: { ...st.trackTypes, [t.key]: e.target.value } })} aria-label="Track type">
                {TYPES.map((ty) => <option key={ty} value={ty}>{TRACK_TYPE_LABEL[ty]}{t.overridden && t.type === ty ? ' (yours)' : ''}</option>)}
              </select>
            </div>
          ))}
          {!raceable.length && <div className="dim" style={{ fontSize: 12.5 }}>{scannedAc ? 'No installed Assetto Corsa tracks of this type yet.' : 'Scan your Assetto Corsa tracks (Track Library) first — career rounds only use installed tracks.'}</div>}
          {restriction && restrictedOut.length > 0 && <div style={{ fontSize: 11.5, padding: '4px 8px' }} data-testid="season-circuit-only"><span className="chip violet" style={{ fontSize: 10, marginRight: 6 }}>{CIRCUIT_ONLY_LABEL}</span><span className="dim">{RESTRICTED_LABEL[restriction]} only race at recognised circuits{restriction === 'kart' ? '' : ' (including championship street circuits such as Monaco)'}. Left out: {restrictedOut.slice(0, 6).map((t) => `${t.name} (${trackSuitable(t, restriction).reason.replace(/^Circuit-only class[^.]*\. /, '')})`).join('; ')}{restrictedOut.length > 6 ? ` and ${restrictedOut.length - 6} more` : ''}</span></div>}
          {notInstalled.length > 0 && <div className="dim" style={{ fontSize: 11.5, padding: '4px 8px' }} data-testid="season-not-installed">Not installed, left out of the calendar: {notInstalled.map((t) => t.name).join(', ')}. Install them in Content Manager to race them.</div>}
        </div>
        {missingRecs.length > 0 && (
          <div style={{ marginTop: 10, fontSize: 12 }}>
            <span className="dim">Recommended, not installed:</span>{' '}
            {missingRecs.map((r) => <a key={r.rec.url} href={r.rec.url} target="_blank" rel="noreferrer" className="chip cyan" style={{ fontSize: 10.5, marginRight: 6 }}><ExternalLink size={10} /> {r.rec.name}{r.rec.csp ? ' (CSP)' : ''}</a>)}
          </div>
        )}
        <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Change a track's type to move it into or out of a series. Installed recommended tracks are typed for the series automatically; anything not matched by name stays unknown.</div>
      </div>
      <button className="btn primary" style={{ marginTop: 14 }} disabled={!def || !d?.ok || !!locked || !raceable.length}
        title={!def ? 'Choose a car from your garage first.' : locked ? 'This event tier needs a higher licence (Licence centre).' : !raceable.length ? 'No installed AC tracks match this series yet — scan your AC folder in Settings or see the Dealership for free mods.' : !d?.ok ? 'This car isn’t ready to race (see the notes above).' : undefined}
        onClick={() => def && own && act((s) => newSeason(s, { series: series.id, car: def, carUid: own.uid, tier: Math.min(tier, max) as 1, tracks: raceable, fallback: sp.usingFallback, level: profile.level, startDate: new Date().toISOString().slice(0, 10) }), { ok: 'Season calendar published.', say: `Calendar's out. ${n} rounds. Let's get the first one entered.` })}>
        <Flag size={14} /> Start season
      </button>
    </Card>
  )
}

function Calendar() {
  const { st, act, cars, enter } = useCareer()
  const { go } = useCtx()
  const catalog = cars()
  const season = st.seasons.find((s) => !s.done)!
  const own = st.cars.find((c) => c.uid === season.carUid)
  const def = own ? catalog.find((c) => c.id === own.carId) : undefined
  const sName = st.seriesNames[season.series] ?? SERIES.find((s) => s.id === season.series)!.name
  const allDone = season.rounds.every((r) => r.status === 'done')
  return (
    <Card hover={false} style={{ padding: 20 }}>
      <CardHead icon={<CalendarDays size={16} />} title={`Season ${season.number} · ${sName} · ${EVENT_TIERS[season.tier - 1].name}`} right={<span className="row" style={{ gap: 6 }}>{restrictionFor(season.series, def ?? null) && <span className="chip violet" style={{ fontSize: 10 }} data-testid="calendar-circuit-only" title="This class only races at recognised race circuits (and recognised championship street circuits such as Monaco, except karts)">{CIRCUIT_ONLY_LABEL}</span>}<span className="dim" style={{ fontSize: 12 }}>{def?.name}</span></span>} />
      <div className="dim" style={{ fontSize: 11.5, margin: '-4px 0 8px' }} data-testid="calendar-locked">Calendar locked: venues were decided when the season was published. Tracks you install now join the calendar pool from Season {season.number + 1}.</div>
      <div style={{ position: 'relative', paddingLeft: 22 }}>
        <div style={{ position: 'absolute', left: 8, top: 6, bottom: 6, width: 2, background: 'var(--line)' }} />
        {season.rounds.map((r, i) => {
          const lines = def ? eventCosts(st, season, r, def) : []
          const band = travelBand(r.track.country)
          return (
            <motion.div key={r.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} style={{ position: 'relative', padding: '10px 12px', margin: '6px 0', borderRadius: 12, background: r.status === 'entered' ? 'rgba(255,45,85,0.08)' : 'rgba(255,255,255,0.02)', border: '1px solid var(--line)' }}>
              <span style={{ position: 'absolute', left: -19, top: 16, width: 10, height: 10, borderRadius: '50%', background: r.status === 'done' ? 'var(--green)' : r.status === 'entered' ? 'var(--accent)' : 'var(--text-3)' }} />
              <div className="row spread" style={{ gap: 12 }}>
                <div style={{ width: 150, flex: 'none' }}><TrackPhoto track={r.track} height={78} label={false} rounded={10}>{r.result && <span className="chip green" style={{ position: 'absolute', right: 6, bottom: 6, fontSize: 10 }}>{r.result.dnf ? "DNF" : `P${r.result.position}`}</span>}</TrackPhoto></div>
                <div style={{ flex: 1 }}>
                  <b>R{r.index} · {r.track.name}</b> <span className="chip" style={{ fontSize: 10 }}>{TRACK_TYPE_LABEL[r.track.type]}</span>{r.fallback && <span className="chip amber" style={{ fontSize: 10, marginLeft: 4 }}>Fallback</span>}{roundBadges(r).map((b) => <span key={b} className={`chip ${b === 'DNF' ? 'red' : 'amber'}`} style={{ fontSize: 10, marginLeft: 4 }}>{b}</span>)}
                  {r.swappedFrom && <div style={{ fontSize: 11.5, color: '#ffd166' }} data-testid="round-swapped">Moved from {r.swappedFrom.name}: {r.swappedFrom.reason}</div>}
                  {r.status === 'entered' && (
                    // logistics: the transporter on its way to the circuit
                    <div aria-label="Transporter en route" style={{ position: 'relative', height: 16, margin: '4px 0', borderBottom: '2px dashed var(--line)' }}>
                      <motion.span animate={{ left: ['0%', '92%'] }} transition={{ repeat: Infinity, duration: 6, ease: 'easeInOut', repeatType: 'reverse' }} style={{ position: 'absolute', top: -2 }}><Truck size={16} color="var(--amber)" /></motion.span>
                    </div>
                  )}
                  <div className="dim" style={{ fontSize: 11.5 }}>{new Date(r.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · {r.track.sim.toUpperCase()} · {band.band}{band.nominal ? ' (nominal)' : ''} · costs {fmtCr(costTotal(lines))}{r.result ? ` · ${r.result.dnf ? "DNF" : `P${r.result.position}`} vs pace targets · +${fmtCr(r.result.prize)}` : ''}</div>
                </div>
                {r.status === 'done' ? <button className="btn sm" onClick={() => go('weekend', r.id)}>Debrief</button>
                  : r.status === 'entered' ? <button className="btn sm primary" onClick={() => go('weekend', r.id)}>Race weekend</button>
                  : <button className="btn sm" disabled={i > 0 && season.rounds[i - 1].status !== 'done'} title={(i > 0 && season.rounds[i - 1].status !== 'done' ? 'Finish the previous round first.\n' : '') + lines.map((l) => `${l.label}: ${fmtCr(l.amount)}`).join('\n')} onClick={async () => { if (await enter(r.id)) go('weekend', r.id) }}>Enter · {fmtCr(costTotal(lines))}</button>}
              </div>
            </motion.div>
          )
        })}
      </div>
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <button className={`btn sm ${allDone ? 'primary' : ''}`} onClick={() => act((s) => endSeason(s, season.id), { celebrate: allDone ? { kind: 'season', title: `Season ${season.number} complete` } : undefined, ok: allDone ? undefined : 'Season closed early.' })}>{allDone ? 'Finish season' : 'Close season early'}</button>
      </div>
    </Card>
  )
}

function Logistics() {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const season = st.seasons.find((s) => !s.done)
  const series = season?.series ?? (st.cars[0] ? (useCareer.getState().cars().find((c) => c.id === st.cars[0].carId)?.series ?? 'hothatch') : 'hothatch')
  const cap = tyreCapacity(st)
  const price = tyreSetPrice(st, series, true)
  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginTop: 16 }}>
      <Card style={{ padding: 18 }}>
        <CardHead icon={<Truck size={16} />} title="Transport" />
        {TRANSPORT.map((t) => (
          <div key={t.id} className="row spread" style={{ fontSize: 12.5, padding: '6px 0', borderTop: '1px solid var(--line)' }}>
            <div><b>{t.name}</b><div className="dim" style={{ fontSize: 11 }}>Travel ×{t.travelFactor} · {t.tyreStock} tyre sets · {t.blurb}</div></div>
            {st.transport === t.id ? <span className="chip green">Yours</span> : <button className="btn sm" disabled={st.credits < t.price || TRANSPORT.findIndex((x) => x.id === t.id) < TRANSPORT.findIndex((x) => x.id === st.transport)} title={TRANSPORT.findIndex((x) => x.id === t.id) < TRANSPORT.findIndex((x) => x.id === st.transport) ? 'You already own better transport.' : st.credits < t.price ? `You need ${fmtCr(t.price - st.credits)} more.` : undefined} onClick={() => ask({ title: t.name, price: t.price, balance: st.credits, detail: t.blurb, onConfirm: () => act((s) => buyTransport(s, t.id), { celebrate: { kind: 'purchase', title: t.name } }) })}>{fmtCr(t.price)}</button>}
          </div>
        ))}
      </Card>
      <Card style={{ padding: 18 }}>
        <CardHead icon={<Package size={16} />} title="Tyre stock" />
        <div className="mono" style={{ fontSize: 28, fontWeight: 900 }}>{st.tyreStock}<span className="dim" style={{ fontSize: 14 }}> / {cap} sets</span></div>
        <div className="dim" style={{ fontSize: 11.5, margin: '6px 0 10px' }}>One set per weekend comes from stock; otherwise you pay trackside. {st.garage?.facilities.includes('tyrebay') ? 'Tyre bay: 15% bulk discount.' : 'A tyre bay adds 12 sets of storage and a bulk discount.'}</div>
        <div className="row" style={{ gap: 6 }}>
          {[1, 2, 4].map((n) => <button key={n} className="btn sm" disabled={st.tyreStock + n > cap || st.credits < price * n} title={st.tyreStock + n > cap ? `Your garage stores ${cap} sets of tyres — upgrade storage for more.` : st.credits < price * n ? `You need ${fmtCr(price * n - st.credits)} more.` : undefined} onClick={() => act((s) => buyTyres(s, series, n), { ok: `${n} set${n > 1 ? 's' : ''} in stock.` })}>+{n} · {fmtCr(price * n)}</button>)}
        </div>
      </Card>
      <Card style={{ padding: 18 }}>
        <CardHead icon={<Users size={16} />} title="Staff" />
        {STAFF.map((s) => {
          const has = st.staff.includes(s.id)
          return (
            <div key={s.id} className="row spread" style={{ fontSize: 12.5, padding: '6px 0', borderTop: '1px solid var(--line)' }}>
              <div><b>{s.name}</b> <span className="dim">· {s.role}</span><div className="dim" style={{ fontSize: 11 }}>{s.effect} · wage {fmtCr(s.wage)}/event{s.rallyOnly ? ' (rally only)' : ''}</div></div>
              {has ? <button className="btn sm ghost" onClick={() => act((x) => fireStaff(x, s.id), { ok: `${s.name} let go.` })}>Release</button> : <button className="btn sm" disabled={st.credits < s.hire} title={st.credits < s.hire ? `You need ${fmtCr(s.hire - st.credits)} more.` : undefined} onClick={() => ask({ title: `Hire ${s.name}`, price: s.hire, balance: st.credits, detail: `${s.effect}. Wage ${fmtCr(s.wage)} per event.`, cta: 'Hire', onConfirm: () => act((x) => hireStaff(x, s.id), { celebrate: { kind: 'purchase', title: s.name, sub: s.role } }) })}>Hire · {fmtCr(s.hire)}</button>}
            </div>
          )
        })}
      </Card>
    </div>
  )
}
