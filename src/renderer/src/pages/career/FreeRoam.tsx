// v1.5.3 Career → Free Roam: pick one of your own cars and an open map, set the time of day, weather and traffic, and
// drive with no opponents and no clock. Only miles driven are counted (real AC telemetry); nothing here pays credits.
import { motion } from 'framer-motion'
import { Car, CloudSun, Compass, Gauge, HardHat, Map as MapIcon, Play, Route, Trophy, Wrench } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  DEFAULT_FREE_ROAM, HELMET_LIVERIES, HRL_ADDON, KM_PER_MILE, MILESTONES, RACEWEAR, STAGE_LABEL, TRAFFIC_LEVELS, allCareerCars, fmtKm, fmtMiles, freeRoamMaps, freeRoamOf, groupFreeRoamMaps, mapMetres, mapMilestones, nextMapMilestone,
  nextMilestone, planFreeRoam, type FreeRoamMap, type FreeRoamOptions, type PoolTrack, type TrafficLevel, type TwoRealStatus, NO_TWO_REAL
} from '@shared/career'
import { Card, CardHead, Tabs } from '../../components/ui'
import { CarPhoto, TrackPhoto } from '../../components/career/media'
import { acEnv, twoRealEnabled, twoRealStatus, type AcEnvInfo } from '../../lib/acCareer'
import { api } from '../../lib/api'
import { useCareer } from '../../lib/career'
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
  const { st, cars, launchFreeRoam, acLaunch, freeRoamLive } = useCareer()
  const { go } = useCtx()
  const library = useApp((s) => s.library)
  const settings = useApp((s) => s.settings)
  const fr = freeRoamOf(st)
  const maps = useMemo(() => freeRoamMaps(library.entries, fr.marks), [library.entries, fr.marks])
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
  const go2 = async () => { setBusy(true); await launchFreeRoam(opts); setBusy(false) }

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
          {def && (
            <div data-testid="fr-car-hero" style={{ marginBottom: 12, display: 'flex', justifyContent: 'center' }}>
              {/* Same Content Manager picture as the Dealership: CarPhoto with the car and its link, no upgrade stage and no skin. */}
              <CarPhoto car={def} link={st.links[def.id]} width={296} />
            </div>
          )}
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
            {st.cars.map((c) => {
              const d = catalog.find((x) => x.id === c.carId)
              if (!d) return null
              const sel = c.uid === carUid
              const metres = fr.stats.perCar[c.uid] ?? 0
              return (
                <button key={c.uid} className="btn" data-testid="fr-car" data-selected={sel} onClick={() => setCarUid(c.uid)} aria-pressed={sel}
                  style={{ padding: 6, textAlign: 'left', borderColor: sel ? 'var(--accent)' : undefined, background: sel ? 'rgba(255,45,85,0.10)' : undefined }}>
                  <CarPhoto car={d} link={st.links[d.id]} width="100%" height={84} label={false} />
                  <div style={{ fontWeight: 800, fontSize: 12.5, marginTop: 6 }}>{d.name}</div>
                  <div className="dim" style={{ fontSize: 10.5 }}>{STAGE_LABEL[c.stage]} · {metres ? fmtMiles(metres) : 'not driven yet'}</div>
                </button>
              )
            })}
          </div>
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
              <div data-testid="fr-credit"><b>Credit:</b> {map.credit}. {map.licence} <b>Personal use only.</b></div>
            </div>
          )}
        </Card>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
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
            {live && <span className="dim" style={{ fontSize: 12 }}>A drive is running.</span>}
          </div>
        </Card>
      </div>

      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="fr-stats">
        <CardHead icon={<Trophy size={16} />} title="Miles driven" right={<span className="dim" style={{ fontSize: 11 }}>Counted from AC’s own speed · pays no credits</span>} />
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
        <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>Milestones, overall and for each map, add a trophy to your cabinet (Trophies &amp; unlocks). There is deliberately no money in it: no credits, no prize, nothing to repeat for profit. Switch counting off in Settings → Career → Free Roam.</div>
      </Card>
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
        Maps are third-party content from your own Assetto Corsa install and are credited to their authors on each map (for example Horizon Life, patreon.com/Horizon_Life). Personal use only. Apex Sim Coach does not bundle, edit or share any map. Traffic is 2REAL Traffic (not bundled); see About &amp; credits. Preview pictures are the maps’ own ui/preview.png and outline.png.
      </div>
    </Card>
  )
}
