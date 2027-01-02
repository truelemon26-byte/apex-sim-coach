// v1.5.3 Career → Free Roam: pick one of your own cars and an open map, set the time of day, weather and traffic, and
// drive with no opponents and no clock. Only miles driven are counted (real AC telemetry); nothing here pays credits.
import { motion } from 'framer-motion'
import { Award, Briefcase, Car, CloudSun, Compass, Flag, Gauge, HardHat, Map as MapIcon, Play, Route, ShieldCheck, Timer, Trophy, Wrench, Zap } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  CAR_MILESTONES, DEFAULT_FREE_ROAM, FREE_ROAM_CR_PER_MILE, FREE_ROAM_DAILY_CAP, HELMET_LIVERIES, HRL_ADDON, KM_PER_MILE, MILESTONES, RACEWEAR, STAGE_LABEL, TRAFFIC_LEVELS, acceptFreeRoamJob, acceptLocalHeroInvite, acceptRivalRoadRun, allCareerCars, completeLocalHeroInvite, declineLocalHeroInvite, declineRivalRoadRun, driveToTrackBonusForRound, ensureDailyJobs, ensureRivalRoadRuns, fmtCr, fmtKm, fmtMiles, freeRoamCareerOf, freeRoamMaps, freeRoamOf, groupFreeRoamMaps, isNightTime, isWetWeather, mapExplorationPct, mapId, mapMetres, mapMilestones, nextMapMilestone,
  nextMilestone, planFreeRoam, upcomingRoundFor, type FreeRoamMap, type FreeRoamOptions, type PoolTrack, type TrafficLevel, type TwoRealStatus, NO_TWO_REAL
} from '@shared/career'
import { Card, CardHead, Tabs } from '../../components/ui'
import { CarPhoto, TrackPhoto } from '../../components/career/media'
import { CarBioPanel } from '../../components/career/CarBio'
import { acEnv, twoRealEnabled, twoRealStatus, type AcEnvInfo } from '../../lib/acCareer'
import { api } from '../../lib/api'
import { useCareer } from '../../lib/career'
import { announceFreeRoamStart } from '../../lib/careerNarration'
import { useApp } from '../../lib/store'
import { useCtx } from './ctx'

const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
const PRESETS = [{ label: 'Dawn', m: 6 * 60 + 30 }, { label: 'Midday', m: 12 * 60 }, { label: 'Golden hour', m: 17 * 60 + 30 }, { label: 'Night', m: 22 * 60 }]
const poolOf = (m: FreeRoamMap): PoolTrack => ({ key: m.key, sim: 'ac', name: m.name, type: 'street', origin: 'mod', folder: m.folder, layout: m.layout })
/** "Singapore Project v1.2 | Alexandra Rd" → "Alexandra Rd"; falls back to the layout folder name. */
const layoutLabel = (m: FreeRoamMap) => {
  const part = m.name.split('|').map((x) => x.trim()).filter((x) => x && !/horizon life|project v\d|^v?\d+(\.\d+)*$/i.test(x))
  const tail = part.length ? part[part.length - 1] : ''
  return tail && tail.toLowerCase() !== m.title.toLowerCase() ? tail : (m.layout ?? m.name).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}
const prettyWeather = (w: string) => w.replace(/^\d+_/, '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

export function FreeRoam() {
  const { st, act, save, cars, launchFreeRoam, acLaunch, freeRoamLive } = useCareer()
  const { go } = useCtx()
  const library = useApp((s) => s.library)
  const settings = useApp((s) => s.settings)
  const fr = freeRoamOf(st)
  const frCareer = freeRoamCareerOf(st)
  const maps = useMemo(() => freeRoamMaps(library.entries, fr.marks), [library.entries, fr.marks])
  useEffect(() => {
    if (!st.started || !maps.length) return
    const today = new Date().toISOString().slice(0, 10)
    const needJobs = frCareer.jobs.date !== today || frCareer.jobs.items.length === 0
    const needRivals = frCareer.rivalRuns.filter((r) => r.status === 'open' || r.status === 'accepted').length < 2
    if (needJobs || needRivals) {
      let nextSt = st
      if (needJobs) nextSt = ensureDailyJobs(nextSt, maps)
      if (needRivals) nextSt = ensureRivalRoadRuns(nextSt, maps)
      if (nextSt !== st) save(nextSt)
    }
  }, [st.started, maps.length])
  const groups = useMemo(() => groupFreeRoamMaps(maps), [maps])
  const catalog = cars()
  const last = fr.last ?? {}
  const [carPick, setCarUid] = useState<string>(last.carUid && st.cars.some((c) => c.uid === last.carUid) ? last.carUid : st.activeCar ?? st.cars[0]?.uid ?? '')
  const [mapKey, setMapKey] = useState<string>(last.mapKey && maps.some((m) => m.key === last.mapKey) ? last.mapKey : maps[0]?.key ?? '')
  const [timeMin, setTimeMin] = useState<number>(last.timeMin ?? DEFAULT_FREE_ROAM.timeMin)
  const [weather, setWeather] = useState<string | null>(last.weather ?? null)
  const [traffic, setTraffic] = useState<TrafficLevel>(last.traffic ?? DEFAULT_FREE_ROAM.traffic)
  const [timeMult, setTimeMult] = useState<1 | 5 | 10>(last.timeMult ?? 1)
  const [env, setEnv] = useState<AcEnvInfo | null>(null)
  const [tr, setTr] = useState<TwoRealStatus>(NO_TWO_REAL)
  const [hrl, setHrl] = useState<{ installed: boolean; version: string | null } | null>(null)
  const [busy, setBusy] = useState(false)
  const carUid = st.cars.some((c) => c.uid === carPick) ? carPick : st.activeCar && st.cars.some((c) => c.uid === st.activeCar) ? st.activeCar : st.cars[0]?.uid ?? ''
  const map = maps.find((m) => m.key === mapKey) ?? maps[0]
  const group = groups.find((g) => g.folder.toLowerCase() === map?.folder.toLowerCase())
  const pickGroup = (folder: string) => {
    const g = groups.find((x) => x.folder === folder); if (!g) return
    // reopen the layout you drove most on this map, else the first
    const best = [...g.layouts].sort((a, b) => (fr.stats.perMap[b.key]?.metres ?? 0) - (fr.stats.perMap[a.key]?.metres ?? 0))[0]
    setMapKey(best.key)
  }
  useEffect(() => { if (!mapKey && maps[0]) setMapKey(maps[0].key) }, [maps.length])
  useEffect(() => { acEnv().then(setEnv).catch(() => {}) }, [])
  useEffect(() => { api?.ac?.hrlApp?.().then(setHrl).catch(() => setHrl(null)) }, [])
  useEffect(() => { if (map) twoRealStatus({ folder: map.folder, layout: map.layout }).then(setTr).catch(() => setTr(NO_TWO_REAL)) }, [map?.key])
  const weathers = env?.weathers ?? []
  const wx = weather && weathers.includes(weather) ? weather : null

  const own = st.cars.find((c) => c.uid === carUid)
  const def = own ? catalog.find((c) => c.id === own.carId) : undefined
  const opts: FreeRoamOptions = { carUid, mapKey: map?.key ?? '', timeMin, weather: wx, traffic, timeMult }
  const plan = useMemo(() => planFreeRoam(st, library.entries, { ...opts, driverName: 'Driver', weathers: weathers.length ? weathers : ['3_clear'], id: 'preview', twoReal: { enabled: twoRealEnabled() && settings?.freeRoamTraffic !== false, status: tr } }), [st, library.entries, carUid, map?.key, timeMin, wx, traffic, timeMult, tr, weathers.length, settings?.freeRoamTraffic, settings?.twoRealEnabled])
  const live = !!acLaunch?.freeroam
  const next = nextMilestone(fr.stats.metres)
  const helmet = HELMET_LIVERIES.find((h) => h.id === st.helmets.equipped)
  const wear = (id: string) => RACEWEAR.find((w) => w.id === id)?.name
  const go2 = async () => { setBusy(true); announceFreeRoamStart(); await launchFreeRoam(opts); setBusy(false) }

  // ── no dead ends: every empty state says what to do and gives the button
  if (!st.cars.length) return <Empty title="Free Roam needs a car of yours" text="Free Roam uses the cars you own in your career, with their upgrades. Buy one in the Dealership and it appears here." action="Open the Dealership" onGo={() => go('dealer')} />
  if (!maps.length) return (
    <div>
      <Empty title="No open maps installed yet" text="Free Roam lists big open maps with no race route, like Horizon Life’s Nevada Roads. Install one with the track pack installer (Season setup or Settings); it appears here by itself after the next scan. Maps that do have a race route go into your series instead." action="Install track packs" onGo={() => go('season')} />

      <Credits />
    </div>
  )

  return (
    <div data-testid="free-roam">
      <Card hover={false} style={{ padding: 0, overflow: 'hidden' }}>
        {map && (
          <TrackPhoto track={poolOf(map)} height={300} fly rounded={0} label>
            <div style={{ position: 'absolute', left: 22, bottom: 18, right: 22 }}>
              <div className="eyebrow" style={{ color: '#fff', opacity: 0.85 }}>Free Roam · {map.region} · {map.country ?? 'Country not stated'}</div>
              <div style={{ fontSize: 38, fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1.05 }} data-testid="fr-map-name">{map.name}</div>
              <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                <span className="chip">Open map · no race route</span>
                {map.nominalLengthM ? <span className="chip" title="The author’s figure for the map; an open map has no lap">{fmtKm(map.nominalLengthM)} (author’s figure)</span> : map.lengthText ? <span className="chip" title="The author’s own figure; an open map has no lap">{map.lengthText} (author’s figure)</span> : null}
                {map.pitboxes ? <span className="chip">{map.pitboxes} spawn points</span> : null}
                <span className={`chip ${map.trafficRoute ? 'green' : ''}`}>{map.trafficRoute ? 'Traffic route ✓' : 'No traffic route'}</span>
              </div>
            </div>
          </TrackPhoto>
        )}
        <div style={{ padding: '10px 18px' }} className="dim"><span style={{ fontSize: 11.5 }} data-testid="fr-verdict">Why this is Free Roam: {map?.verdict.reason}</span></div>
      </Card>

      {live && (
        <Card hover={false} style={{ padding: 14, marginTop: 14, borderColor: 'var(--accent)' }} data-testid="fr-live">
          <div className="row spread"><div style={{ fontWeight: 800 }}><Route size={14} style={{ verticalAlign: -2 }} /> Drive in progress · {acLaunch!.label}</div><div className="mono" style={{ fontSize: 18 }}>{fmtMiles(freeRoamLive)} so far</div></div>
          <div className="dim" style={{ fontSize: 12, marginTop: 4 }}>Quit to the AC menu when you’re done. Your miles are recorded then.</div>
        </Card>
      )}

      <div className="grid" style={{ gridTemplateColumns: '1.1fr 1fr', gap: 16, marginTop: 16 }}>
        <Card hover={false} style={{ padding: 18 }}>
          <CardHead icon={<Car size={16} />} title="Your car" right={<span className="dim" style={{ fontSize: 11 }}>{st.cars.length} in your garage</span>} />
          {st.cars.length > 1 && (
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {st.cars.map((c) => {
                const d = catalog.find((x) => x.id === c.carId)
                if (!d) return null
                const sel = c.uid === carUid
                return <button key={c.uid} className="chip" data-testid="fr-car" data-selected={sel} onClick={() => setCarUid(c.uid)} aria-pressed={sel} style={{ cursor: 'pointer', borderColor: sel ? 'var(--text)' : undefined }}>{d.name}</button>
              })}
            </div>
          )}
          {def && (
            <div data-testid="fr-car-hero" style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <CarPhoto car={def} link={st.links[def.id]} width={296} />
              </div>
              <CarBioPanel car={def} link={st.links[def.id]} />
            </div>
          )}
          {def && <div className="dim" style={{ fontSize: 11.5, marginTop: 10 }}>{plan.ok && plan.model ? <>Launches <span className="mono">{plan.model}</span> at your <b>{STAGE_LABEL[own!.stage]}</b> upgrade{own!.activeSkin ? <>, skin <span className="mono">{own!.activeSkin}</span></> : ''}. Change upgrades in the Garage.</> : 'Upgrades come from the Garage.'}</div>}
          <div className="row" style={{ gap: 10, marginTop: 12, alignItems: 'center' }} data-testid="fr-kit">
            <HardHat size={16} />
            <div style={{ fontSize: 12.5 }}>Kit: {helmet ? <b>{helmet.name}</b> : 'no helmet equipped'} · {wear(st.avatar.suit) ?? 'club overalls'} · {wear(st.avatar.gloves) ?? 'driving gloves'}</div>
            <button className="btn sm" onClick={() => go('driver')}>Change kit</button>
          </div>
          <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Your helmet and suit show on your driver in Apex. Assetto Corsa draws its own driver model unless you’ve set a driver-model mod in Content Manager.</div>
        </Card>

        <Card hover={false} style={{ padding: 18 }}>
          <CardHead icon={<MapIcon size={16} />} title="Map" right={<span className="dim" style={{ fontSize: 11 }}>{groups.length} open map{groups.length === 1 ? '' : 's'} · {maps.length} layout{maps.length === 1 ? '' : 's'}</span>} />
          <div style={{ display: 'grid', gap: 8 }} data-testid="fr-maps">
            {groups.map((g) => {
              const sel = g.folder.toLowerCase() === group?.folder.toLowerCase()
              const metres = mapMetres(fr.stats, g.folder)
              return (
                <button key={g.folder} className="btn" data-testid="fr-map" data-folder={g.folder} data-selected={sel} aria-pressed={sel} onClick={() => pickGroup(g.folder)}
                  style={{ textAlign: 'left', padding: 10, borderColor: sel ? 'var(--accent)' : undefined, background: sel ? 'rgba(255,45,85,0.10)' : undefined }}>
                  <div style={{ fontWeight: 800, fontSize: 13 }}>{g.title}</div>
                  <div className="dim" style={{ fontSize: 11 }}>{g.layouts.length} layout{g.layouts.length === 1 ? '' : 's'} · {g.region}{g.country ? ` · ${g.country}` : ''} · {g.trafficRoute ? 'traffic route' : 'no traffic route'} · {metres ? `${fmtMiles(metres)} driven` : 'not driven yet'}</div>
                </button>
              )
            })}
          </div>
          {group && group.layouts.length > 1 && (
            <div style={{ marginTop: 12 }} data-testid="fr-layouts">
              <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>Where you start · {group.layouts.length} layouts</div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap', maxHeight: 132, overflowY: 'auto' }}>
                {group.layouts.map((m) => (
                  <button key={m.key} className="btn sm" data-testid="fr-layout" data-selected={m.key === map?.key} aria-pressed={m.key === map?.key} onClick={() => setMapKey(m.key)}
                    title={`${m.name}${m.pitboxes ? ` · ${m.pitboxes} spawn points` : ''}`} style={{ borderColor: m.key === map?.key ? 'var(--accent)' : undefined, background: m.key === map?.key ? 'rgba(255,45,85,0.10)' : undefined }}>
                    {layoutLabel(m)}
                  </button>
                ))}
              </div>
              <div className="dim" style={{ fontSize: 11, marginTop: 4 }}>Every layout is the same map; they differ in where you spawn.</div>
            </div>
          )}
          {map && (
            <div className="dim" style={{ fontSize: 11.5, lineHeight: 1.55, marginTop: 10 }}>
              {map.description ? <div style={{ marginBottom: 6 }}>{map.description}</div> : null}
              <div data-testid="fr-credit"><b>Credit:</b> {map.credit}. {map.licence}</div>
            </div>
          )}
        </Card>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginTop: 16 }}>
        <Card hover={false} style={{ padding: 18 }}>
          <CardHead icon={<CloudSun size={16} />} title="Time, weather and traffic" />
          <div style={{ fontSize: 12.5, fontWeight: 700 }}>Time of day · <span className="mono">{clock(timeMin)}</span></div>
          <input type="range" min={0} max={1425} step={15} value={timeMin} onChange={(e) => setTimeMin(+e.target.value)} aria-label="Time of day" style={{ width: '100%' }} data-testid="fr-time" />
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', margin: '6px 0 12px' }}>{PRESETS.map((p) => <button key={p.label} className="btn sm" onClick={() => setTimeMin(p.m)}>{p.label}</button>)}</div>
          <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>Weather</div>
          <select className="input" style={{ width: '100%' }} value={wx ?? ''} onChange={(e) => setWeather(e.target.value || null)} aria-label="Weather" data-testid="fr-weather">
            <option value="">Automatic (clear if installed)</option>
            {weathers.map((w) => <option key={w} value={w}>{prettyWeather(w)}</option>)}
          </select>
          {!weathers.length && <div className="dim" style={{ fontSize: 11, marginTop: 4 }}>Weather presets appear once Apex can see your AC folder.</div>}
          <div style={{ fontSize: 12.5, fontWeight: 700, margin: '12px 0 4px' }}>Time speed</div>
          <Tabs id="fr-speed" value={String(timeMult) as '1' | '5' | '10'} options={[{ value: '1', label: 'Real time' }, { value: '5', label: '5×' }, { value: '10', label: '10×' }]} onChange={(v) => setTimeMult(+v as 1 | 5 | 10)} />
          <div style={{ fontSize: 12.5, fontWeight: 700, margin: '12px 0 4px' }}>2REAL traffic</div>
          <Tabs id="fr-traffic" value={traffic} options={TRAFFIC_LEVELS.map((l) => ({ value: l.id, label: l.label }))} onChange={setTraffic} />
        </Card>

        <Card hover={false} style={{ padding: 18 }} data-testid="fr-brief">
          <CardHead icon={<Gauge size={16} />} title="This drive" right={<span className={`chip ${plan.twoReal?.active ? 'green' : ''}`}>{plan.twoReal?.active ? '2REAL on' : 'No traffic'}</span>} />
          <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.6 }}>
            <li>Practice session from the pits: <b>no opponents, no timing, no end</b> (set to 10 hours).</li>
            <li>{clock(timeMin)}{timeMult > 1 ? `, running ${timeMult}× faster` : ''}, {wx ? prettyWeather(wx) : 'automatic weather'}. Assists stay as you set them in AC.</li>
            <li data-testid="fr-traffic-plan">{plan.twoReal?.active ? <>{plan.twoReal.headline}. {plan.twoReal.applied.filter((a) => ['RENDER_DST', 'ENABLE_CRASH_PHYSICS'].includes(a.key)).map((a) => `${a.label}: ${a.value}`).join(' · ')}.</> : plan.twoReal?.headline ?? 'Traffic unavailable.'}</li>
          </ul>
          {plan.twoReal && !plan.twoReal.active && plan.twoReal.reasons.length > 0 && <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>{plan.twoReal.reasons.join(' ')}</div>}
          {map?.hrlApp && (
            <div style={{ marginTop: 10, fontSize: 12, lineHeight: 1.5 }} data-testid="fr-hrl">
              <b><Wrench size={12} style={{ verticalAlign: -1 }} /> {HRL_ADDON.name}</b> {hrl?.installed ? <span className="chip green">Installed{hrl.version ? ` · v${hrl.version}` : ''}</span> : <span className="chip">Not installed</span>}
              <div className="dim" style={{ marginTop: 3 }}>{map.needsHrlApp
                ? (hrl?.installed ? 'This map uses it for LODs and Patreon activation. Open its window inside AC if the map asks.' : `This map uses it for LODs and Patreon activation. Free Roam still launches without it, but the map may run at its default LODs or ask for activation. Install ${HRL_ADDON.id} into ${HRL_ADDON.lua}.`)
                : 'This map has no hrl_lods.lua, so it doesn’t need the app. Free Roam launches fine without it.'}</div>
            </div>
          )}
          <div className="row" style={{ gap: 8, marginTop: 14, alignItems: 'center', flexWrap: 'wrap' }}>
            <motion.button className="btn primary" data-testid="fr-launch" whileTap={{ scale: 0.97 }} disabled={!plan.ok || busy || live} onClick={go2}><Play size={14} /> Launch Free Roam in AC</motion.button>
            {!plan.ok && plan.blocker && <><span style={{ fontSize: 12.5 }} data-testid="fr-blocker">{plan.blocker.text}</span><button className="btn sm" onClick={() => go(plan.blocker!.go === 'tracks' ? 'season' : plan.blocker!.go)}>{plan.blocker.go === 'dealer' ? 'Open the Dealership' : plan.blocker.go === 'garage' ? 'Open the Garage' : 'Install track packs'}</button></>}
            {(() => {
              const up = upcomingRoundFor(st)
              const gotDtt = driveToTrackBonusForRound(st, up?.id)
              return up ? (
                <button className="btn sm" data-testid="fr-drive-to-track" disabled={!plan.ok || busy || live} onClick={async () => {
                  if (!plan.ok || busy || live) return; setBusy(true); announceFreeRoamStart()
                  try { await launchFreeRoam({ carUid, mapKey: map!.key, timeMin, weather: wx, traffic, timeMult, driveToTrackRound: { id: up.id, trackName: up.trackName } }) } finally { setBusy(false) }
                }}><Flag size={13} /> {gotDtt ? `Drive-to-Track ready (${up.trackName})` : `Drive to ${up.trackName}`}</button>
              ) : null
            })()}
            {live && <span className="dim" style={{ fontSize: 12 }}>A drive is running.</span>}
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 10 }} data-testid="fr-rate-preview">
            <span className="chip">{FREE_ROAM_CR_PER_MILE} Cr/mi base</span>
            {isNightTime(timeMin) && <span className="chip cyan">Night +30%</span>}
            {isWetWeather(wx) && <span className="chip cyan">Wet +25%</span>}
            {traffic === 'busy' && <span className="chip amber">Busy traffic +20%</span>}
            <span className="chip green"><ShieldCheck size={11} /> Clean drive +25%</span>
          </div>
        </Card>
      </div>

      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="fr-stats">
        <CardHead icon={<Trophy size={16} />} title="Miles driven & career milestones" right={<span className="chip green" style={{ fontSize: 11 }}>{fmtCr(frCareer.dailyCredits.date === new Date().toISOString().slice(0, 10) ? frCareer.dailyCredits.earned : 0)} / {fmtCr(FREE_ROAM_DAILY_CAP)} daily cap</span>} />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          <Stat label="Total" value={fmtMiles(fr.stats.metres)} sub={fmtKm(fr.stats.metres)} />
          <Stat label="Drives" value={String(fr.stats.sessions)} sub="Free Roam sessions" />
          <Stat label="Next milestone" value={next ? `${next.miles} mi` : 'All done'} sub={next ? `${fmtMiles(Math.max(0, next.miles * KM_PER_MILE * 1000 - fr.stats.metres))} to go` : 'Every milestone earned'} />
        </div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 12 }}>
          {MILESTONES.map((m) => <span key={m.id} className={`chip ${fr.stats.awarded.includes(m.id) ? 'green' : ''}`}>{fr.stats.awarded.includes(m.id) ? '✓ ' : ''}{m.miles} mi</span>)}
        </div>
        <div style={{ marginTop: 14 }} data-testid="fr-per-map">
          <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 6 }}>By map</div>
          <div style={{ display: 'grid', gap: 6 }}>
            {groups.map((g) => {
              const metres = mapMetres(fr.stats, g.folder)
              const nm = nextMapMilestone(metres, g.folder)
              return (
                <div key={g.folder} className="row spread" style={{ gap: 10, flexWrap: 'wrap', fontSize: 12 }} data-testid="fr-map-miles">
                  <div><b>{g.title}</b> <span className="dim">· {metres ? fmtMiles(metres) : 'not driven yet'}{nm ? ` · next trophy at ${nm.miles} mi (${fmtMiles(Math.max(0, nm.miles * KM_PER_MILE * 1000 - metres))} to go)` : ' · every trophy earned'}</span></div>
                  <div className="row" style={{ gap: 4 }}>{mapMilestones(g.folder).map((m) => <span key={m.id} className={`chip ${fr.stats.awarded.includes(m.id) ? 'green' : ''}`}>{fr.stats.awarded.includes(m.id) ? '✓ ' : ''}{m.miles} mi</span>)}</div>
                </div>
              )
            })}
          </div>
        </div>
        <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>Cruising pays {FREE_ROAM_CR_PER_MILE} Cr/mi (capped at {fmtCr(FREE_ROAM_DAILY_CAP)}/day) with bonuses for night (+30%), rain (+25%), busy traffic (+20%) and clean drives (+25% no-contact bonus). Per-car 100 / 500 / 1,000 mi milestones unlock liveries, helmets and Trophy Room plaques.</div>
      </Card>
      {/* Per-Car Mileage Milestones (100 / 500 / 1,000 mi) */}
      {carUid && (() => {
        const carMetres = fr.stats.perCar[carUid] ?? 0
        const carMiles = carMetres / 1000 / KM_PER_MILE
        const doneMs = frCareer.carMilestones[carUid] ?? []
        return (
          <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="fr-car-milestones">
            <CardHead icon={<Award size={16} />} title="Car mileage milestones" right={<span className="mono" style={{ fontSize: 12 }}>{carMiles.toFixed(1)} mi on selected car</span>} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
              {CAR_MILESTONES.map((m) => {
                const earned = doneMs.includes(m.miles)
                const pct = Math.min(100, Math.round((carMiles / m.miles) * 100))
                return (
                  <div key={m.id} style={{ padding: 12, borderRadius: 10, border: `1px solid ${earned ? 'var(--green)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)' }}>
                    <div className="row spread" style={{ fontSize: 12.5, fontWeight: 700 }}>
                      <span>{m.miles.toLocaleString()} mi</span>
                      <span className={`chip ${earned ? 'green' : ''}`} style={{ fontSize: 10 }}>{earned ? 'Unlocked' : `${pct}%`}</span>
                    </div>
                    <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>{m.rewardLabel}</div>
                    <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.08)', marginTop: 8, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: earned ? 'var(--green)' : 'var(--accent)' }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        )
      })()}

      {/* Stage 2: Daily Sponsor Jobs + Map Exploration & Local Hero Invites */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginTop: 16 }}>
        <Card hover={false} style={{ padding: 18 }} data-testid="fr-jobs">
          <CardHead icon={<Briefcase size={16} />} title="Today’s sponsor jobs" right={<span className="dim" style={{ fontSize: 11 }}>{frCareer.jobs.items.filter((j) => j.status === 'done').length} / {frCareer.jobs.items.length} done</span>} />
          {!frCareer.jobs.items.length && <div className="dim" style={{ fontSize: 12 }}>Install a Free Roam map to receive daily sponsor shoots and delivery runs.</div>}
          <div style={{ display: 'grid', gap: 8 }}>
            {frCareer.jobs.items.map((j) => (
              <div key={j.id} data-testid={`fr-job-${j.kind}`} style={{ padding: 10, borderRadius: 10, border: `1px solid ${j.status === 'done' ? 'var(--green)' : j.status === 'accepted' ? 'var(--accent)' : 'var(--line)'}` }}>
                <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ fontWeight: 700, fontSize: 12.5 }}>{j.title}</div>
                  <span className={`chip ${j.status === 'done' ? 'green' : j.status === 'accepted' ? 'cyan' : ''}`} style={{ fontSize: 10 }}>
                    {j.status === 'done' ? 'Completed' : `+${fmtCr(j.rewardCr)} · +${j.rewardRep} rep`}
                  </span>
                </div>
                <div className="dim" style={{ fontSize: 11.5, marginTop: 3 }}>{j.sponsorName} · {j.detail}</div>
                {j.status === 'open' && (
                  <button className="btn sm" style={{ marginTop: 6 }} onClick={() => act((s) => acceptFreeRoamJob(s, j.id), { ok: `Tracking job: ${j.title}` })}>Track job</button>
                )}
              </div>
            ))}
          </div>
        </Card>

        <Card hover={false} style={{ padding: 18 }} data-testid="fr-exploration">
          <CardHead icon={<MapIcon size={16} />} title="Map exploration & Local Hero" right={<span className="dim" style={{ fontSize: 11 }}>500 m sectors via ApexFreeRoam</span>} />
          <div style={{ display: 'grid', gap: 8 }}>
            {groups.map((g) => {
              const f = mapId(g.folder)
              const exp = frCareer.exploration[f]
              const pct = exp ? mapExplorationPct(exp) : 0
              const secs = exp?.sectors.length ?? 0
              const tgt = exp?.targetSectors ?? 16
              return (
                <div key={g.folder} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--line)' }}>
                  <div className="row spread" style={{ fontSize: 12.5 }}>
                    <b>{g.title}</b>
                    <span className="mono dim" style={{ fontSize: 11 }}>{secs}/{tgt} sectors · {pct}%</span>
                  </div>
                  <div style={{ height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.08)', marginTop: 6, overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${pct}%`, background: pct >= 100 ? 'var(--green)' : '#38bdf8' }} />
                  </div>
                </div>
              )
            })}
          </div>
          {frCareer.localHeroInvites.length > 0 && (
            <div style={{ marginTop: 12, display: 'grid', gap: 8 }} data-testid="fr-local-hero">
              <div className="eyebrow">Local Hero Race Invites</div>
              {frCareer.localHeroInvites.map((inv) => (
                <div key={inv.id} className="row spread" style={{ padding: 10, borderRadius: 10, border: '1px solid var(--accent)', gap: 8, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 12.5 }}>{inv.trackName} · {fmtCr(inv.purse)}</div>
                    <div className="dim" style={{ fontSize: 11 }}>Unlocked by 100% exploration on {inv.mapTitle} ({inv.region})</div>
                  </div>
                  {inv.status === 'open' && (
                    <div className="row" style={{ gap: 6 }}>
                      <button className="btn primary sm" onClick={() => act((s) => acceptLocalHeroInvite(s, inv.id), { ok: `Accepted Local Hero invite at ${inv.trackName}.` })}>Accept</button>
                      <button className="btn sm" onClick={() => act((s) => declineLocalHeroInvite(s, inv.id))}>Decline</button>
                    </div>
                  )}
                  {inv.status === 'accepted' && (
                    <button className="btn primary sm" onClick={() => act((s) => completeLocalHeroInvite(s, inv.id), { ok: `Local Hero race completed at ${inv.trackName}!` })}>Claim race finish</button>
                  )}
                  {inv.status === 'completed' && <span className="chip green">Won</span>}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Stage 3: CSP Speed Traps / Timed Runs & Rival Road Runs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, marginTop: 16 }}>
        <Card hover={false} style={{ padding: 18 }} data-testid="fr-zones">
          <CardHead icon={<Timer size={16} />} title="Speed traps & timed runs (CSP)" right={<span className="chip" style={{ fontSize: 10 }}>ApexFreeRoam app</span>} />
          <div className="dim" style={{ fontSize: 11.5, lineHeight: 1.5, marginBottom: 10 }}>
            Open the <b>Apex Free Roam</b> app inside Assetto Corsa to drop Speed Trap gates, Average-Speed Zones and Point-to-Point runs at your real car position — or just drive for automatic 1 km &amp; 3 km rolling sprints. New PBs pay +120 / +180 / +250 Cr.
          </div>
          <div className="row" style={{ gap: 12, flexWrap: 'wrap', fontSize: 12, marginBottom: 8 }}>
            <span>Peak speed: <b className="mono">{frCareer.records.peakKmh ? `${frCareer.records.peakKmh} km/h` : '—'}</b></span>
            <span>Best 1 km: <b className="mono">{frCareer.records.best1kmSec ? `${frCareer.records.best1kmSec.toFixed(1)} s` : '—'}</b></span>
            <span>Best 3 km: <b className="mono">{frCareer.records.best3kmSec ? `${frCareer.records.best3kmSec.toFixed(1)} s` : '—'}</b></span>
          </div>
          {(() => {
            const curMapZones = map ? Object.values(frCareer.zones[mapId(map.folder)] ?? {}) : []
            if (!curMapZones.length) return <div className="dim" style={{ fontSize: 11.5 }}>No custom gates recorded on {map?.title ?? 'this map'} yet.</div>
            return (
              <div style={{ display: 'grid', gap: 6 }}>
                {curMapZones.map((z) => (
                  <div key={z.id} className="row spread" style={{ fontSize: 12, padding: '6px 8px', borderRadius: 8, border: '1px solid var(--line)' }}>
                    <span><b>{z.name}</b> <span className="dim">({z.kind === 'speedtrap' ? 'Speed Trap' : z.kind === 'avgspeed' ? 'Avg Speed' : 'Point-to-Point'})</span></span>
                    <span className="mono">{z.kind === 'p2p' ? `${z.best.toFixed(2)} s` : `${Math.round(z.best)} km/h`}</span>
                  </div>
                ))}
              </div>
            )
          })()}
        </Card>

        <Card hover={false} style={{ padding: 18 }} data-testid="fr-rivals">
          <CardHead icon={<Zap size={16} />} title="Rival road runs" right={<span className="dim" style={{ fontSize: 11 }}>Time-based · no AI line needed</span>} />
          {!frCareer.rivalRuns.filter((r) => r.status !== 'declined').length && (
            <div className="dim" style={{ fontSize: 12 }}>No active road run callouts yet.</div>
          )}
          <div style={{ display: 'grid', gap: 8 }}>
            {frCareer.rivalRuns.filter((r) => r.status !== 'declined').slice(0, 4).map((r) => (
              <div key={r.id} data-testid={`fr-rival-${r.id}`} style={{ padding: 10, borderRadius: 10, border: `1px solid ${r.status === 'won' ? 'var(--green)' : r.status === 'accepted' ? 'var(--accent)' : 'var(--line)'}` }}>
                <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ fontWeight: 700, fontSize: 12.5 }}>{r.rivalName} · {r.mapTitle}</div>
                  <span className={`chip ${r.status === 'won' ? 'green' : 'amber'}`} style={{ fontSize: 10 }}>
                    {r.status === 'won' ? 'Beaten' : `Target ${r.targetSec.toFixed(1)} s / ${(r.distanceM / 1000).toFixed(0)} km`}
                  </span>
                </div>
                <div className="dim" style={{ fontSize: 11.5, marginTop: 3 }}>Purse: {fmtCr(r.rewardCr)} + {r.rewardRep} rep{r.playerBestSec ? ` · Your best: ${r.playerBestSec.toFixed(1)} s` : ''}</div>
                {r.status === 'open' && (
                  <div className="row" style={{ gap: 6, marginTop: 6 }}>
                    <button className="btn primary sm" onClick={() => act((s) => acceptRivalRoadRun(s, r.id), { ok: `Accepted road run vs ${r.rivalName}!` })}>Accept</button>
                    <button className="btn sm" onClick={() => act((s) => declineRivalRoadRun(s, r.id))}>Decline</button>
                  </div>
                )}
                {r.status === 'accepted' && (
                  <button className="btn primary sm" style={{ marginTop: 6 }} disabled={!plan.ok || busy || live} onClick={async () => {
                    if (!plan.ok || busy || live) return; setBusy(true); announceFreeRoamStart()
                    try { await launchFreeRoam({ carUid, mapKey: map!.key, timeMin, weather: wx, traffic, timeMult, rivalTargetSec: r.targetSec, rivalDistanceM: r.distanceM }) } finally { setBusy(false) }
                  }}><Play size={12} /> Launch Road Run</button>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
      <Credits />
    </div>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub: string }) {
  return <div><div className="eyebrow">{label}</div><div style={{ fontSize: 26, fontWeight: 900, letterSpacing: '-0.02em' }} className="mono">{value}</div><div className="dim" style={{ fontSize: 11 }}>{sub}</div></div>
}

function Empty({ title, text, action, onGo }: { title: string; text: string; action: string; onGo: () => void }) {
  return (
    <Card hover={false} style={{ padding: 22 }} data-testid="fr-empty">
      <CardHead icon={<Compass size={16} />} title={title} />
      <div className="muted" style={{ fontSize: 13.5, lineHeight: 1.6, maxWidth: 640 }}>{text}</div>
      <button className="btn primary" style={{ marginTop: 12 }} onClick={onGo}>{action}</button>
    </Card>
  )
}

function Credits() {
  return (
    <Card hover={false} style={{ padding: 14, marginTop: 16 }} data-testid="fr-credits">
      <div className="dim" style={{ fontSize: 11.5, lineHeight: 1.6 }}>
        Maps are third-party content from your own Assetto Corsa install and are credited to their authors on each map (for example Horizon Life, patreon.com/Horizon_Life). Apex Sim Coach does not bundle, edit or share any map. Traffic is 2REAL Traffic (not bundled); see About &amp; credits. Preview pictures are the maps’ own ui/preview.png and outline.png.
      </div>
    </Card>
  )
}
