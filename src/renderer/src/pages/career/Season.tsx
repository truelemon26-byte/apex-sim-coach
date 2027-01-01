import { motion } from 'framer-motion'
import { CalendarDays, Check, ExternalLink, Flag, Lock, MapPin, Package, PackagePlus, Ruler, Trophy, Truck, Users } from 'lucide-react'
import { SeriesDepBadge } from '../../components/career/DepBadge'
import { TrackPackInstaller } from '../../components/tracks/TrackPackInstaller'
import { useMemo, useState } from 'react'
import {
  EVENT_TIERS, SERIES, STAFF, TRACK_TYPE_LABEL, TRANSPORT, EVENT_FORMAT_LABEL, eventFormatFor, buildPool, buyTransport, buyTyres, championshipPrize, costTotal, drivable, endSeason, eventCosts, fireStaff, fmtCr, hireStaff, standings,
  CIRCUIT_ONLY_LABEL, RESTRICTED_LABEL, roundBadges, restrictionFor, trackSuitable, installedState, REGIONS, regionStatus, regionsDone, regionById, inRegion, suitableForSeries, seriesTypeFits, missingRecTracksForRegion, countryLabel,
  SERIES_GROUP, MAKER_CLUBS, VW_CLUB_PRIZE_CAR, clubsForCar, eligibleCarsFor, isMakerClub, clubProgress, inboxOf, type CareerCar, CLASS_GROUP_LABEL, CLASS_GROUP_RULE, fmtLen, type RegionId, type PoolTrack, licenceById, maxEventTier, newSeason, seasonPool, travelBand, tyreCapacity, tyreSetPrice, type SeriesId, type TrackType,
  seriesGate, ladderRegionForSeries, reachedRegionsForSeries, isRallySeries, calendarDate, calendarOf, fmtDay, plannerNextRound, seasonFor, SEASON_LABEL, type SimMode
} from '@shared/career'
import { Card, CardHead } from '../../components/ui'
import { TrackPhoto } from '../../components/career/media'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { useCtx } from './ctx'
import { roundsFor } from '@shared/career/seasonLength'
import { roundConditions, seasonStartDay } from '@shared/career'
import { SeasonChip, TimeBadge } from '../../components/career/conditions'
import { TierLadderCard } from '../../components/career/TierProfileCard'
import { CareerLadderCard } from '../../components/career/CareerLadderCard'

const TYPES = Object.keys(TRACK_TYPE_LABEL) as TrackType[]

function PlannerClock() {
  const { st, simulateTime } = useCareer()
  const { go } = useCtx()
  const today = calendarDate(st)
  const next = plannerNextRound(st)
  const report = calendarOf(st).reports.find((r) => r.to === today) ?? null
  const season = seasonFor(today, 'north')
  const run = (mode: SimMode) => simulateTime(mode, { pauseOnMajor: true })
  return (
    <Card hover={false} style={{ padding: 18, marginBottom: 14 }} data-testid="planner-clock">
      <div className="row spread" style={{ gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <div className="eyebrow">Season planner · in-game date</div>
          <div data-testid="planner-date" style={{ fontSize: 28, fontWeight: 900, marginTop: 4 }}>{fmtDay(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
          <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
            <span className="chip cyan" data-testid="planner-season">{SEASON_LABEL[season]} · Pure seasonal weather</span>
            {next && <span className="chip" data-testid="planner-next-race">Next race: R{next.index} {next.track.name} · {fmtDay(next.date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>}
          </div>
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <button className="btn sm" data-testid="sim-day" onClick={() => run({ kind: 'day' })}>+1 day</button>
          <button className="btn sm" data-testid="sim-week" onClick={() => run({ kind: 'week' })}>+1 week</button>
          <button className="btn sm" data-testid="sim-next-race" onClick={() => run({ kind: 'nextRace' })}>Simulate to next race</button>
          <button className="btn sm primary" data-testid="sim-next-major" onClick={() => run({ kind: 'nextMajor' })}>Simulate to next major event</button>
          {next && <button className="btn sm" data-testid="planner-race-weekend" onClick={() => go('weekend', next.id)}>Race weekend</button>}
        </div>
      </div>
      {report && <div data-testid="sim-report" style={{ marginTop: 12, fontSize: 13 }}>
        <b>What happened</b>
        <div data-testid="sim-report-message" style={{ marginTop: 4 }}>{report.message}</div>
      </div>}
    </Card>
  )
}

export function Season() {
  const { st } = useCareer()
  const season = st.seasons.find((s) => !s.done)
  return (
    <div data-tour="season">
      <PlannerClock />
      {season ? <Calendar /> : <SeasonSetup />}
      <SeasonHistory />
      <CareerLadderCard />
      <TierLadderCard series={season?.series} />
      <Logistics />
    </div>
  )
}

function SeasonSetup() {
  const { st, act, cars, save } = useCareer()
  const { sel } = useCtx()
  const { profile, library, carLibrary } = useApp()
  const catalog = cars()
  const hinted = sel && SERIES.some((s) => s.id === sel) ? sel : null
  const [carUid, setCarUid] = useState(() => {
    if (!hinted) return st.cars[0]?.uid ?? ''
    const ids = new Set(eligibleCarsFor(hinted as SeriesId, catalog).map((c) => c.id))
    return st.cars.find((o) => ids.has(o.carId))?.uid ?? st.cars[0]?.uid ?? ''
  })
  const own = st.cars.find((c) => c.uid === carUid)
  const def = own ? catalog.find((c) => c.id === own.carId) : undefined
  // v1.5.9: a car can also enter its brand's manufacturer club (Porsche Club, Ford Club, …) — pick the series here
  const [seriesPick, setSeriesPick] = useState<string | null>(hinted)
  const seriesChoices = def ? [def.series as string, ...clubsForCar(def.id).map((c) => c.id as string)] : []
  const series = def ? SERIES.find((s) => s.id === (seriesPick && seriesChoices.includes(seriesPick) ? seriesPick : def.series))! : SERIES[0]
  const max = own ? maxEventTier(st, own.uid, series.id) : 1
  const [tier, setTier] = useState<number>(1)
  // v1.4.2: career mode is Assetto Corsa only (the rest of the app stays multi-sim)
  const ownedSims = ['ac' as const]
  const d = def ? drivable(def, carLibrary.cars, ownedSims as never, st.links[def.id]) : null
  const pool = useMemo(() => {
    const blocked = new Set(st.blockedTracks ?? [])
    return buildPool(library.entries, st.trackTypes, st.lengthOverrides ?? {}, st.freeRoam?.marks).filter((t) => t.sim === 'ac' && !blocked.has(t.key) && installedState(t, library.entries) !== 'not-found')
  }, [library.entries, st.trackTypes, st.lengthOverrides, st.blockedTracks, st.freeRoam?.marks])
  // v1.5 regional series: British → European → International; Far East / Africa / Oceania open when their tracks are installed
  const installedPool = useMemo(() => pool.filter((t) => installedState(t, library.entries) === 'installed'), [pool, library.entries])
  const seriesLadder = useMemo(() => (st.ladder ? { home: st.ladder.home, region: ladderRegionForSeries(st, series.id as SeriesId), reached: reachedRegionsForSeries(st, series.id as SeriesId) } : undefined), [st, series.id])
  const regions = useMemo(() => regionStatus(regionsDone(st), installedPool, seriesLadder), [st.seasons, installedPool, seriesLadder])
  const [regionPick, setRegion] = useState<RegionId>(seriesLadder?.region ?? 'british')
  const region: RegionId = regions.find((r) => r.region.id === regionPick)?.unlocked ? regionPick : (seriesLadder?.region ?? 'british')
  const [packsOpen, setPacksOpen] = useState(false)
  const [showAllRecs, setShowAllRecs] = useState(false)
  const sp = useMemo(() => seasonPool(series.id as SeriesId, pool, ownedSims as never, st.trackTypes, region), [series.id, pool, d?.sims.join(), st.trackTypes, region])
  const group = SERIES_GROUP[series.id as SeriesId]
  // tracks in this region whose type fits the series but that the class / length / AI rules leave out (shown with the reason)
  const ruledOut = useMemo(() => installedPool.filter((t) => inRegion(t, region) && seriesTypeFits(t, series) && !suitableForSeries(t, series.id as SeriesId).ok), [installedPool, region, series.id])
  // mods whose author-written length is missing or not believable: the driver can set the real length
  const needLength = useMemo(() => installedPool.filter((t) => t.origin === 'mod' && inRegion(t, region) && (t.lengthSuspect || t.lengthOverridden || (!t.lengthM && seriesTypeFits(t, series)))), [installedPool, region, series.id])
  const setLength = (t: PoolTrack, m: number | null) => { const next = { ...(st.lengthOverrides ?? {}) }; if (m && m > 0) next[t.key] = Math.round(m); else delete next[t.key]; save({ ...st, lengthOverrides: next }) }
  // Only tracks the scan actually found can be launched in AC; stock recommendations that aren't installed are listed separately.
  const scannedAc = library.entries.some((e) => e.sim === 'ac' && (e.source === 'scanned' || e.source === 'mod'))
  // v1.4.4: circuit-only classes (GT, F1–F3, juniors, karts, Le Mans) never get streets, roads, touge, drift, freeroam or rally maps
  const restriction = restrictionFor(series.id as SeriesId, def ?? null)
  const raceable = useMemo(() => sp.tracks.filter((t) => installedState(t, library.entries) === 'installed' && trackSuitable(t, restriction).ok && suitableForSeries(t, series.id as SeriesId).ok), [sp.tracks, library.entries, restriction, series.id])
  const mix = { stock: raceable.filter((t) => t.origin === 'stock').length, mod: raceable.filter((t) => t.origin === 'mod').length }
  const restrictedOut = useMemo(() => restriction ? pool.filter((t) => installedState(t, library.entries) === 'installed' && [...series.trackTypes, ...series.fallbackTypes].includes(t.type) && !trackSuitable(t, restriction).ok) : [], [pool, restriction, series.id])
  const notInstalled = sp.tracks.filter((t) => !raceable.includes(t))
  const n = roundsFor(series.id, Math.min(tier, max), profile.level) // v1.5: by tier and discipline
  const locked = series.minLicence && !st.licences.includes(series.minLicence)
  const gate = seriesGate(st, series.id as SeriesId)
  const missingSplit = useMemo(() => missingRecTracksForRegion(sp.recommended, region), [sp.recommended, region])
  const missingRecs = showAllRecs ? missingSplit.all : (missingSplit.inRegion.length ? missingSplit.inRegion : missingSplit.all).slice(0, 6)
  if (!st.cars.length) return <Card style={{ padding: 22 }}><div className="dim">Buy a car first.</div></Card>
  return (
    <Card hover={false} style={{ padding: 20 }}>
      <CardHead icon={<CalendarDays size={16} />} title="Plan a season" />
      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
        <label className="field">Car<select className="input" value={carUid} onChange={(e) => setCarUid(e.target.value)}>{st.cars.map((c) => <option key={c.uid} value={c.uid}>{catalog.find((x) => x.id === c.carId)?.name ?? c.carId}</option>)}</select></label>
        <label className="field">Series<select className="input" data-testid="season-series" value={series.id} onChange={(e) => setSeriesPick(e.target.value)} disabled={seriesChoices.length < 2}>{(seriesChoices.length ? seriesChoices : [series.id]).map((id) => { const x = SERIES.find((s) => s.id === id)!; return <option key={id} value={id}>{st.seriesNames[id as SeriesId] ?? x.name}{isMakerClub(id) ? ' (manufacturer club)' : ''}</option> })}</select></label>
        <div className="field" style={{ alignSelf: 'end' }} aria-label="Mods installed for this series"><span className="dim" style={{ fontSize: 11 }}>AC mods</span> <SeriesDepBadge series={series.id} /></div>
        <label className="field">Event tier (max {max})<select className="input" value={Math.min(tier, max)} onChange={(e) => setTier(Number(e.target.value))}>{EVENT_TIERS.filter((t) => t.tier <= max).map((t) => <option key={t.tier} value={t.tier}>{t.name} · entry {fmtCr(t.entry)} · win {fmtCr(t.prize[0])}</option>)}</select></label>
      </div>
      <div className="dim" style={{ fontSize: 12.5, marginTop: 10 }} data-testid="season-length-note">
        {n} {isRallySeries(series.id) ? 'rally events, each a set of stages' : 'rounds'}. Race as many weekends as you like — the {profile.level === 'semipro' ? 'Semi-Pro' : profile.level} plan only sets a weekly minimum before your score drops. {d && (d.ok ? `Drivable in: ${d.why}.` : `Not drivable yet: ${d.why}`)}
        <div style={{ fontSize: 11, marginTop: 3 }} data-testid="season-length-why">Season length grows with the tier: Clubman runs 12–16 rounds, Intermediate 14–16, Expert (National) 16–20 and Masters (International) 20–24 (endurance two fewer; rally 10–16 stage events). Seasons you've already started keep their length.</div>
      </div>
      {locked && <div className="chip amber" style={{ marginTop: 8 }}>Needs the {licenceById(series.minLicence!).name}</div>}
      {!gate.open && <div className="chip amber" data-testid="season-branch-lock" style={{ marginTop: 8 }}><Lock size={11} /> {gate.reason}</div>}
      <MakerClubs catalog={catalog} current={series.id} onEnter={(uid, id) => { setCarUid(uid); setSeriesPick(id) }} />
      <TrackPackInstaller open={packsOpen} onClose={() => setPacksOpen(false)} />
      <div style={{ marginTop: 14 }} data-testid="season-regions">
        <b style={{ fontSize: 13 }} className="row" ><MapPin size={13} /> Championship region</b>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
          {REGIONS.map((r) => {
            const stt = regions.find((x) => x.region.id === r.id)!
            const on = region === r.id
            return (
              <button key={r.id} className={`btn${on ? ' primary' : ''}`} disabled={!stt.unlocked} aria-pressed={on} onClick={() => setRegion(r.id)} title={stt.reason} data-testid={`region-${r.id}`} data-locked={!stt.unlocked || undefined}
                style={{ fontSize: 12, padding: '6px 12px', opacity: stt.unlocked ? 1 : 0.55 }}>
                {!stt.unlocked && <Lock size={11} />} {r.short}
              </button>
            )
          })}
        </div>
        <div className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>{regionById(region)!.blurb}{st.ladder ? ` You are in the ${regionById(st.ladder.region)?.short} league${st.ladder.region === 'international' ? '. Win it for the next class. You can stay in any league you\'ve reached in this series.' : '. Top 3 invites you up a league. You can stay in any league you\'ve reached in this series.'}` : ''}</div>
        {regions.filter((r) => !r.unlocked).map((r) => (
          <div key={r.region.id} className="dim row" style={{ fontSize: 11.5, marginTop: 3, gap: 6 }} data-testid={`region-lock-${r.region.id}`}>
            <Lock size={10} /> <b style={{ color: 'var(--text-2)' }}>{r.region.short}:</b> {r.reason}
            {r.region.contentGated && <button className="btn sm" style={{ fontSize: 11, padding: '2px 8px' }} onClick={() => setPacksOpen(true)}><PackagePlus size={11} /> Install track packs</button>}
          </div>
        ))}
      </div>
      <div style={{ marginTop: 14 }}>
        <div className="row spread"><b style={{ fontSize: 13 }}>Track pool · {regionById(region)!.short} · {series.trackTypes.map((t) => TRACK_TYPE_LABEL[t]).join(' / ')}</b>{sp.usingFallback && <span className="chip amber">Fallback: no {sp.preferredMissing.map((t) => TRACK_TYPE_LABEL[t].toLowerCase()).join('/')} tracks installed — using {series.fallbackTypes.map((t) => TRACK_TYPE_LABEL[t].toLowerCase()).join('/')}</span>}</div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 6, fontSize: 11.5 }} data-testid="season-class-rule">
          <span className="chip cyan" style={{ fontSize: 10 }}>{CLASS_GROUP_LABEL[group]}</span><span className="dim">{CLASS_GROUP_RULE[group]}{group !== 'rally' ? ' Tracks without an AI line are for rally stages and time trials only.' : ''}</span>
          <span className="chip" style={{ fontSize: 10 }} data-testid="season-mix">{mix.stock} stock · {mix.mod} mod — calendars mix both</span>
          <button className="btn sm" style={{ fontSize: 11, padding: '2px 8px' }} onClick={() => setPacksOpen(true)} data-testid="season-install-packs"><PackagePlus size={11} /> Install track packs</button>
        </div>
        <div style={{ display: 'grid', gap: 4, marginTop: 8, maxHeight: 260, overflow: 'auto' }}>
          {raceable.map((t) => (
            <div key={t.key} className="row spread" style={{ fontSize: 12.5, padding: '5px 8px', borderRadius: 8, background: 'rgba(255,255,255,0.02)' }}>
              <span>{t.name} <span className="dim" style={{ fontSize: 11 }}>· {t.origin === 'stock' ? 'stock' : 'mod'}{t.lengthM ? ` · ${fmtLen(t.lengthM)}${t.lengthOverridden ? ' (yours)' : ''}` : ''}{t.note ? ` · ${t.note}` : ''}</span></span>
              <select className="input" style={{ width: 170, padding: '4px 8px', fontSize: 11.5 }} value={t.type} onChange={(e) => save({ ...st, trackTypes: { ...st.trackTypes, [t.key]: e.target.value } })} aria-label="Track type">
                {TYPES.map((ty) => <option key={ty} value={ty}>{TRACK_TYPE_LABEL[ty]}{t.overridden && t.type === ty ? ' (yours)' : ''}</option>)}
              </select>
            </div>
          ))}
          {!raceable.length && <div className="dim" style={{ fontSize: 12.5 }}>{scannedAc ? `No installed Assetto Corsa track in the ${regionById(region)!.short} region fits this series yet — pick another region or install track packs.` : 'Scan your Assetto Corsa tracks (Track Library) first — career rounds only use installed tracks.'}</div>}
          {restriction && restrictedOut.length > 0 && <div style={{ fontSize: 11.5, padding: '4px 8px' }} data-testid="season-circuit-only"><span className="chip violet" style={{ fontSize: 10, marginRight: 6 }}>{CIRCUIT_ONLY_LABEL}</span><span className="dim">{RESTRICTED_LABEL[restriction]} only race at recognised circuits{restriction === 'kart' ? '' : ' (including championship street circuits such as Monaco)'}. Left out: {restrictedOut.slice(0, 6).map((t) => `${t.name} (${trackSuitable(t, restriction).reason.replace(/^Circuit-only class[^.]*\. /, '')})`).join('; ')}{restrictedOut.length > 6 ? ` and ${restrictedOut.length - 6} more` : ''}</span></div>}
          {ruledOut.length > 0 && <details style={{ fontSize: 11.5, padding: '4px 8px' }} data-testid="season-ruled-out"><summary className="dim" style={{ cursor: 'pointer' }}>{ruledOut.length} installed track{ruledOut.length === 1 ? '' : 's'} in this region left out by the {CLASS_GROUP_LABEL[group]} rules</summary>
            {ruledOut.slice(0, 40).map((t) => <div key={t.key} className="dim" style={{ marginTop: 3 }}>{suitableForSeries(t, series.id as SeriesId).reason}</div>)}</details>}
          {notInstalled.length > 0 && <div className="dim" style={{ fontSize: 11.5, padding: '4px 8px' }} data-testid="season-not-installed">Not installed, left out of the calendar: {notInstalled.map((t) => t.name).join(', ')}. Install them in Content Manager to race them.</div>}
        </div>
        {missingSplit.all.length > 0 && (
          <div style={{ marginTop: 10, fontSize: 12 }} data-testid="season-missing-recs">
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="dim">Recommended circuits on Assetto World ({missingSplit.inRegion.length ? `${missingSplit.inRegion.length} in ${regionById(region)!.short}` : `${missingSplit.all.length} available`}):</span>
              {missingRecs.map((r) => (
                <a key={r.rec.url} href={r.rec.url} target="_blank" rel="noreferrer" className="chip cyan" style={{ fontSize: 10.5 }} title={r.rec.country ? `${countryLabel(r.rec.country)} · Open on Assetto World` : 'Open on Assetto World'}>
                  <ExternalLink size={10} /> {r.rec.country ? `[${r.rec.country}] ` : ''}{r.rec.name}{r.rec.csp ? ' (CSP)' : ''}
                </a>
              ))}
              {missingSplit.all.length > missingRecs.length && (
                <button type="button" className="btn sm" style={{ fontSize: 10.5, padding: '2px 8px' }} onClick={() => setShowAllRecs(true)}>
                  +{missingSplit.all.length - missingRecs.length} more circuits
                </button>
              )}
              {showAllRecs && missingSplit.all.length > 6 && (
                <button type="button" className="btn sm" style={{ fontSize: 10.5, padding: '2px 8px' }} onClick={() => setShowAllRecs(false)}>
                  Show fewer
                </button>
              )}
            </div>
          </div>
        )}
        {needLength.length > 0 && (
          <div style={{ marginTop: 10 }} data-testid="season-lengths">
            <b className="row" style={{ fontSize: 12.5, gap: 6 }}><Ruler size={12} /> Track lengths</b>
            <div className="dim" style={{ fontSize: 11, margin: '3px 0 6px' }}>Lengths decide which classes race a circuit (karts ≤ 2,700 m, high power ≥ 3,800 m). These mods give no length or one no real venue has — set the real length in metres.</div>
            {needLength.map((t) => (
              <div key={t.key} className="row spread" style={{ fontSize: 12, padding: '4px 8px', borderRadius: 8, background: 'rgba(255,255,255,0.02)' }}>
                <span>{t.name} <span className="dim" style={{ fontSize: 11 }}>{t.lengthOverridden ? `· yours: ${fmtLen(t.lengthM!)}` : t.lengthSuspect ? `· ${t.lengthSuspect}` : '· no length in ui_track.json'}</span></span>
                <span className="row" style={{ gap: 6 }}>
                  <input className="input" type="number" min={150} max={75000} step={1} defaultValue={t.lengthOverridden ? t.lengthM : ''} placeholder="metres" aria-label={`Length of ${t.name} in metres`} style={{ width: 110, padding: '4px 8px', fontSize: 11.5 }}
                    onBlur={(e) => { const v = Number(e.target.value); if (e.target.value === '') { if (t.lengthOverridden) setLength(t, null) } else if (v >= 150 && v <= 75000) setLength(t, v) }} />
                  {t.lengthOverridden && <button className="btn sm" style={{ fontSize: 11, padding: '2px 8px' }} onClick={() => setLength(t, null)}>Reset</button>}
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Change a track's type to move it into or out of a series. Installed recommended tracks are typed for the series automatically; anything not matched by name stays unknown.</div>
      </div>
      <button className="btn primary" style={{ marginTop: 14 }} disabled={!def || !d?.ok || !!locked || !gate.open || !raceable.length}
        title={!def ? 'Choose a car from your garage first.' : locked ? 'This event tier needs a higher licence (Licence centre).' : !gate.open ? (gate.reason ?? 'Locked by career progression branch.') : !raceable.length ? 'No installed AC tracks match this series yet — scan your AC folder in Settings or see the Dealership for free mods.' : !d?.ok ? 'This car isn’t ready to race (see the notes above).' : undefined}
        onClick={() => def && own && act((s) => newSeason(s, { series: series.id, car: def, carUid: own.uid, tier: Math.min(tier, max) as 1, tracks: raceable, fallback: sp.usingFallback, level: profile.level, startDate: seasonStartDay(s), region }), { ok: `${regionById(region)!.short} season calendar published.`, say: `Calendar's out. ${n} rounds. Let's get the first one entered.` })}>
        <Flag size={14} /> Start season
      </button>
    </Card>
  )
}

/** v1.5.9 manufacturer clubs (and the VW Club): who can enter (you must own one of the brand's eligible cars) and the flagship prize. */
function MakerClubs({ catalog, current, onEnter }: { catalog: CareerCar[]; current: string; onEnter: (carUid: string, series: string) => void }) {
  const { st } = useCareer()
  const name = (id: string) => catalog.find((c) => c.id === id)?.name ?? id
  const rows = [{ id: 'vwclub', brand: 'Volkswagen', name: st.seriesNames.vwclub ?? SERIES.find((s) => s.id === 'vwclub')!.name, colour: SERIES.find((s) => s.id === 'vwclub')!.colour, cars: catalog.filter((c) => c.series === 'vwclub').map((c) => c.id), prizeCar: VW_CLUB_PRIZE_CAR },
    ...MAKER_CLUBS.map((c) => ({ id: c.id as string, brand: c.brand, name: st.seriesNames[c.id] ?? c.name, colour: c.colour, cars: [...c.cars], prizeCar: c.prizeCar }))]
  return (
    <details style={{ marginTop: 14 }} data-testid="maker-clubs" open={isMakerClub(current) || current === 'vwclub'}>
      <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 13 }}><Trophy size={13} /> Manufacturer clubs · {rows.length} one-make series · win the brand's flagship</summary>
      <div className="dim" style={{ fontSize: 11.5, margin: '6px 0 8px' }}>Invitation only. Earn the wins in that make and the invite arrives in your inbox. Accept it to enter. Decline and it returns in 14 in-game days, but only if you still qualify.</div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 8 }}>
        {rows.map((r) => {
          const owned = st.cars.filter((o) => r.cars.includes(o.carId))
          const prog = clubProgress(st, r.id, r.cars)
          const accepted = inboxOf(st).offers[`invite:${r.id}`]?.status === 'accepted'
          const prize = catalog.find((c) => c.id === r.prizeCar)
          return (
            <div key={r.id} data-testid={`club-${r.id}`} data-eligible={accepted ? '1' : '0'} style={{ padding: 10, borderRadius: 10, border: `1px solid ${current === r.id ? r.colour : 'var(--line)'}`, background: `${r.colour}10` }}>
              <div className="row" style={{ gap: 6 }}><span style={{ width: 8, height: 8, borderRadius: 4, background: r.colour }} /><b style={{ fontSize: 12.5 }}>{r.name}</b><SeriesDepBadge series={r.id} /></div>
              <div className="dim" style={{ fontSize: 11, marginTop: 4 }} data-testid={`club-req-${r.id}`}>{accepted ? <><Check size={10} /> Invitation accepted</> : <><Lock size={10} /> {prog.text}</>}</div>
              <div style={{ fontSize: 11, marginTop: 4 }} data-testid={`club-prize-${r.id}`}><Trophy size={10} /> Champion's prize: <b>{prize?.name ?? name(r.prizeCar)}</b>{prize ? <span className="dim mono"> · {fmtCr(prize.price)}</span> : null}</div>
              {accepted && owned.length > 0 && current !== r.id && <button className="btn sm" style={{ marginTop: 6 }} onClick={() => onEnter(owned[0].uid, r.id)} data-testid={`club-enter-${r.id}`}>Plan with my {name(owned[0].carId)}</button>}
              {current === r.id && <span className="chip cyan" style={{ fontSize: 10, marginTop: 6 }}>Selected</span>}
            </div>
          )
        })}
      </div>
    </details>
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
      <CardHead icon={<CalendarDays size={16} />} title={`Season ${season.number} · ${sName} · ${EVENT_TIERS[season.tier - 1].name}`} right={<span className="row" style={{ gap: 6 }}>{season.region && <span className="chip cyan" style={{ fontSize: 10 }} data-testid="calendar-region"><MapPin size={10} /> {regionById(season.region)?.short}</span>}{restrictionFor(season.series, def ?? null) && <span className="chip violet" style={{ fontSize: 10 }} data-testid="calendar-circuit-only" title="This class only races at recognised race circuits (and recognised championship street circuits such as Monaco, except karts)">{CIRCUIT_ONLY_LABEL}</span>}<span className="dim" style={{ fontSize: 12 }}>{def?.name}</span></span>} />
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
                  <b>R{r.index} · {r.track.name}</b> <span className="chip" style={{ fontSize: 10 }}>{TRACK_TYPE_LABEL[r.track.type]}</span>{eventFormatFor(season.series, r.track) !== 'race' && <span className="chip violet" style={{ fontSize: 10, marginLeft: 4 }} data-testid="round-format">{EVENT_FORMAT_LABEL[eventFormatFor(season.series, r.track)]}</span>}{r.fallback && <span className="chip amber" style={{ fontSize: 10, marginLeft: 4 }}>Fallback</span>}{roundBadges(r).map((b) => <span key={b} className={`chip ${b === 'DNF' ? 'red' : 'amber'}`} style={{ fontSize: 10, marginLeft: 4 }}>{b}</span>)}
                  {(() => { const c = roundConditions(season, r); return <div className="row" style={{ gap: 4, flexWrap: 'wrap', margin: '3px 0' }} data-testid="planner-conditions">{c.eventName && <span className="chip violet" style={{ fontSize: 9.5, padding: '1px 6px' }} data-testid="planner-event-name">{c.eventName}</span>}<TimeBadge tod={c.timeOfDay} startMin={c.startMin} compact testid="planner-time-badge" /><SeasonChip c={c} compact /></div> })()}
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
        <button className={`btn sm ${allDone ? 'primary' : ''}`} title={allDone ? undefined : 'Closing early forfeits the championship win, bonus, trophy, prize car and progression.'} onClick={() => {
          const pos = standings(season).findIndex((x) => x.id === 'me') + 1
          const prize = allDone ? championshipPrize(season.series, season.tier, pos) : 0
          act((s) => endSeason(s, season.id), { celebrate: allDone ? { kind: 'season', title: pos === 1 ? `Season ${season.number} champion` : `Season ${season.number} complete`, sub: prize ? `Championship P${pos} prize ${fmtCr(prize)}` : `Championship P${pos}`, amount: prize || undefined } : undefined, ok: allDone ? undefined : 'Season closed early (championship rewards forfeited).' })
        }}>{allDone ? 'Finish season' : 'Close season early'}</button>
      </div>
    </Card>
  )
}

function SeasonHistory() {
  const { st } = useCareer()
  const done = st.seasons.filter((s) => s.done)
  if (!done.length) return null
  return (
    <div style={{ marginTop: 16 }} data-testid="season-history">
      <div className="eyebrow">Season history</div>
      {done.map((s) => (
        <div key={s.id} className="row spread" style={{ fontSize: 12.5, padding: '6px 0', borderTop: '1px solid var(--line)' }}>
          <span>Season {s.number} · {SERIES.find((x) => x.id === s.series)?.short ?? s.series} · {EVENT_TIERS[s.tier - 1].name} · P{s.finalPosition ?? '—'}</span>
          <span className="mono">{s.championshipPrize ? fmtCr(s.championshipPrize.amount) : 'No championship prize recorded'}</span>
        </div>
      ))}
    </div>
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
