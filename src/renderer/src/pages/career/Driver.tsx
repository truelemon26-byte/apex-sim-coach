import { motion } from 'framer-motion'
import { Activity, Box, Check, Layers, Lock, Play, Shirt, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { RACEWEAR, TRAINING_PER_ATTR, withCleanBaseSuit, HELMET_LIVERIES, attireFor, attireShopRows, buyHelmet, equipHelmet, wearRow, attrValue, buyWear, buyEmote, equip, fmtCr, EMOTES, BASE_PACK, IDLE_CLIPS, DRIVER_CLIPS, RENAULT_LEGEND_CARD, trainingBonus, trainingMultiplier, trainingXp, type Attr, type WearSlot } from '@shared/career'
import { Card, CardHead, Bar } from '../../components/ui'
import { DriverCard, KitPhoto } from '../../components/career/photos'
import { api } from '../../lib/api'
import { useApp } from '../../lib/store'
import { Credits } from '../../components/career/parts'
import { useCareer } from '../../lib/career'
import { useProfileData } from '../../lib/profileData'
import { useCtx } from './ctx'
import { HelmetImage } from '../../components/career/helmet'
import { DriverPicker, DriverStage, LegendLink, lookFor, useDriverModels, useKitUnlocked } from '../../components/career/drivers'
import { CarPhoto } from '../../components/career/media'
import { ATTIRE_FILES } from '../../components/career/DriverViewer'
import { activeDriverModel, driverModelById, parseAttireFile, type DriverMoment } from '@shared/career'

const SLOTS: { id: WearSlot | 'helmet' | 'emotes'; label: string }[] = [{ id: 'helmet', label: 'Helmets' }, { id: 'suit', label: 'Overalls' }, { id: 'gloves', label: 'Gloves' }, { id: 'boots', label: 'Boots' }, { id: 'emotes', label: 'Emotes' }]

/** Driver attributes from real telemetry (Driver Score components + lap conditions), plus a small training bonus. */
export function useAttributes() {
  const { driver, sessions } = useProfileData()
  const st = useCareer((s) => s.st)
  return useMemo(() => {
    const laps = sessions.filter((s) => !s.demo).flatMap((s) => s.laps)
    const wet = laps.filter((l) => (l.conditions?.wetMax ?? 0) >= 0.3 || (l.conditions?.rainMax ?? 0) >= 0.2)
    const longest = Math.max(0, ...sessions.filter((s) => !s.demo).map((s) => s.laps.reduce((a, l) => a + (l.time || 0), 0) / 60))
    const c = driver.components
    const has = driver.sessionsUsed > 0
    const base: Record<Attr, { v: number | null; basis: string }> = {
      pace: { v: has ? c.pace : null, basis: 'Driver Score pace component (your laps vs references)' },
      consistency: { v: has ? c.consistency : null, basis: 'Lap-time spread across your sessions' },
      racecraft: { v: has ? c.racecraft : null, basis: 'Driver Score racecraft component' },
      wet: { v: wet.length >= 3 ? Math.round(50 * (wet.filter((l) => l.valid).length / wet.length) + 0.5 * c.consistency) : null, basis: wet.length >= 3 ? `${wet.length} laps in wet conditions published by the sim` : 'No wet laps recorded yet (only ACC, AMS2 and rF2/LMU publish weather)' },
      fitness: { v: longest > 0 ? Math.min(100, Math.round((longest / 60) * 100)) : null, basis: longest > 0 ? `Longest stint ${Math.round(longest)} min (60 min = 100)` : 'No sessions yet' }
    }
    const bonus = trainingBonus(st)
    return (Object.keys(base) as Attr[]).map((k) => ({ id: k, ...base[k], bonus: bonus[k], total: attrValue(base[k].v, bonus[k]) }))
  }, [driver, sessions, st])
}

export function Driver() {
  const { st, act, save, cars } = useCareer()
  const { ask, go } = useCtx()
  const [slot, setSlot] = useState<WearSlot | 'helmet' | 'emotes'>('helmet')
  const [tryOn, setTryOn] = useState<string | null>(null)
  const attrs = useAttributes()
  const xp = trainingXp(st)
  const preview = tryOn ? { ...st.avatar, [RACEWEAR.find((w) => w.id === tryOn)!.slot]: tryOn } : st.avatar
  const driverName = useApp((x) => x.profile.name) || 'Driver'
  // v1.4.9 3D driver
  const rows = useDriverModels()
  const active = activeDriverModel(st.driverModel, (d) => !!rows.find((r) => r.def.id === d.id)?.status.unlocked)
  const [previewId, setPreviewId] = useState<string>(active.id)
  const previewRow = rows.find((r) => r.def.id === previewId) ?? rows[0]!
  const previewDef = driverModelById(previewId) ?? active
  const driverUnlocked = useKitUnlocked()
  const unseen = (id: string) => { const r = rows.find((x) => x.def.id === id); return !!r && r.status.unlocked && r.def.unlock.kind !== 'default' && !(st.driverModelsSeen ?? []).includes(id) }
  const [initial] = useState<DriverMoment>(() => unseen(active.id) ? 'celebrate' : st.stats.wins > (st.driverVictorySeen ?? 0) ? 'victory' : 'greet')
  useEffect(() => { if (st.stats.wins > (st.driverVictorySeen ?? 0)) save({ ...st, driverVictorySeen: st.stats.wins }) }, [])
  const [attire, setAttire] = useState<Partial<Record<WearSlot, string>>>({})
  const attireFiles = Object.keys(ATTIRE_FILES).map((f) => ({ file: f, ...parseAttireFile(f)! })).filter((a) => a.slot)
  const attireLocked = (file: string) => { const w = RACEWEAR.find((x) => x.model === file); return !!w?.driver && !driverUnlocked(w.driver) }
  const kitNow = { suit: preview.suit, gloves: preview.gloves, boots: preview.boots }
  // the equipped (or hovered) racewear item's own 3D piece is worn; a try-on choice below overrides it ('' = the driver's own kit)
  const look = lookFor(st, previewDef, kitNow, withCleanBaseSuit(attireFor(kitNow, attire)))
  const useDriver = (id: string) => { save({ ...st, driverModel: id, driverModelsSeen: [...new Set([...(st.driverModelsSeen ?? []), id])] }); setPreviewId(id) }
  const pick = async () => { const p = await api?.career?.pickDriverPhoto?.(); if (p) save({ ...st, driverPhoto: p }) }
  return (
    <div className="grid" data-tour="driver" style={{ gridTemplateColumns: '330px 1fr', gap: 16 }}>
      <Card hover={false} style={{ padding: 20, textAlign: 'center' }}>
        <div className="eyebrow">Your driver</div>
        <div style={{ margin: '10px 0' }} data-testid="driver-stage">
          <DriverStage key={previewDef.id} look={look} initial={previewDef.id === active.id ? initial : unseen(previewDef.id) ? 'celebrate' : 'greet'} locked={!previewRow.status.unlocked} wins={st.stats.wins} emotes={st.emotes ?? []} helmetOn={!st.helmetOff} onHelmetToggle={(on) => save({ ...st, helmetOff: !on })} />
          {!previewRow.status.unlocked && <div className="chip amber" style={{ marginTop: 6 }} data-testid="driver-preview-locked"><Lock size={11} /> Preview — locked</div>}
        </div>
        <DriverPicker st={st} rows={rows} previewId={previewId} onPreview={setPreviewId} onUse={useDriver} />
        <div style={{ display: 'flex', justifyContent: 'center', margin: '14px 0 10px' }}><DriverCard name={driverName} photo={st.driverPhoto} kit={{ suit: preview.suit, gloves: preview.gloves, boots: preview.boots }} size={110} helmet={st.helmets.equipped} /></div>
        <div className="row" style={{ gap: 6, justifyContent: 'center' }}>
          <button className="btn sm" onClick={pick} data-narrate="Choose a driver photo">{st.driverPhoto ? 'Change driver photo' : 'Add a driver photo'}</button>
          {st.driverPhoto && <button className="btn sm ghost" onClick={() => save({ ...st, driverPhoto: null })}>Remove photo</button>}
        </div>
        <button className="btn sm" style={{ marginTop: 8 }} onClick={() => go('helmets')} data-testid="open-helmet-shop">Helmet liveries</button>
        {(() => { const own = st.cars.find((c) => c.uid === st.activeCar) ?? st.cars[0]; const def = own ? cars().find((c) => c.id === own.carId) : undefined; return def ? <div style={{ marginTop: 14 }} data-testid="driver-car"><div className="eyebrow" style={{ marginBottom: 8 }}>Your car</div><CarPhoto car={def} link={st.links[def.id]} width={260} /></div> : null })()}
        <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Optional. A photo from your computer, kept only in the app's data folder. Without one, just your name and initials are shown. Kit photos: Wikimedia Commons (see Credits).</div>
        <label className="field" style={{ marginTop: 12, textAlign: 'left' }}>Race number
          <input className="input" type="number" min={1} max={99} value={st.avatar.number} onChange={(e) => save({ ...st, avatar: { ...st.avatar, number: Math.max(1, Math.min(99, Number(e.target.value) || 1)) } })} />
        </label>
        <div style={{ marginTop: 14 }}><Credits value={st.credits} /></div>
      </Card>
      <div>
        <Card hover={false} style={{ padding: 18 }}>
          <CardHead icon={<Shirt size={16} />} title="Racewear shop" right={<div className="row" style={{ gap: 6 }}>{SLOTS.map((s) => <button key={s.id} className="btn sm" style={{ borderColor: slot === s.id ? 'var(--accent)' : undefined }} onClick={() => setSlot(s.id)}>{s.label}</button>)}</div>} />
          {slot === 'emotes' ? (
            <div data-testid="racewear-emotes">
              <div className="dim" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 10 }}>Emotes for your 3D driver, bought once with Apex Credits and playable straight away under the viewer. Free with every career: the {BASE_PACK.length}-animation base pack ({DRIVER_CLIPS.filter((c) => c.kind === 'base').map((c) => c.name).join(', ')}) and all {IDLE_CLIPS.length} idle animations, which take turns on their own while your driver stands idle.</div>
              <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
                {EMOTES.map((e) => {
                  const owned = (st.emotes ?? []).includes(e.clip)
                  return (
                    <div key={e.clip} data-testid={'shop-emote-' + e.clip} data-state={owned ? 'owned' : 'buy'} style={{ padding: 12, borderRadius: 12, border: '1px solid ' + (owned ? 'var(--accent)' : 'var(--line)'), background: 'rgba(255,255,255,0.02)' }} data-narrate={e.name + ', ' + (owned ? 'owned' : fmtCr(e.price))}>
                      <div className="row" style={{ gap: 6 }}><Sparkles size={13} /><b style={{ fontSize: 12.5 }}>{e.name}</b></div>
                      <div className="dim" style={{ fontSize: 11, marginTop: 4 }}>{e.seconds.toFixed(1)} s · 60 fps{e.inPlace ? ' · on the spot' : ''}</div>
                      <div className="dim mono" style={{ fontSize: 11, marginTop: 2 }}>{owned ? <><Check size={11} /> Owned</> : fmtCr(e.price)}</div>
                      <div className="row" style={{ gap: 6, marginTop: 6 }}>
                        {owned ? <span className="chip cyan" style={{ fontSize: 9.5 }}><Play size={9} /> In your animations</span>
                          : <button className="btn sm primary" data-testid={'shop-emote-buy-' + e.clip} onClick={() => ask({ title: 'Emote · ' + e.name, price: e.price, balance: st.credits, detail: 'An animation for your 3D driver. Cosmetic; plays from the buttons under the viewer and returns smoothly to the idle loop.', onConfirm: () => act((x) => buyEmote(x, e.clip), { celebrate: { kind: 'purchase', title: e.name, sub: 'New emote' } }) })}>Buy</button>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : slot === 'helmet' ? (
            <div data-testid="racewear-helmets">
              <div className="dim" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 10 }}>All {HELMET_LIVERIES.length} helmets: six original liveries plus Liam’s Meshy helmets. The equipped one is worn by your 3D driver. Same shop and save as the Helmets tab, where you can rotate each one in 3D.</div>
              <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10 }}>
                {attireShopRows(st, 'helmet').map((r) => {
                  const h = HELMET_LIVERIES.find((x) => x.id === r.id)!
                  return (
                    <div key={r.id} data-testid={`shop-helmet-${r.id}`} data-state={r.state} style={{ padding: 12, borderRadius: 12, border: `1px ${r.state === 'locked' ? 'dashed' : 'solid'} ${r.state === 'equipped' ? 'var(--accent)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)' }} data-narrate={`${r.name}, ${r.state === 'locked' ? `locked. ${r.reason}` : r.state}`}>
                      <HelmetImage id={h.id} width="100%" locked={r.state === 'locked'} />
                      <div style={{ fontWeight: 700, fontSize: 12.5, marginTop: 8 }}>{r.name}</div>
                      <div className="dim" style={{ fontSize: 11 }}>{r.state === 'locked' ? <><Lock size={10} /> {r.reason} · {fmtCr(r.price)}</> : r.state === 'equipped' ? <><Check size={11} /> Wearing</> : r.state === 'owned' ? 'Owned' : r.price ? fmtCr(r.price) : 'Free'}</div>
                      {r.personalUse && <span className="chip" style={{ fontSize: 9.5, marginTop: 4 }} title={h.credit}>Personal use only</span>}
                      <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                        {r.state === 'buy' && <button className="btn sm primary" data-testid={`shop-helmet-buy-${r.id}`} onClick={() => ask({ title: `${h.name} · ${h.tier} helmet`, price: h.price, balance: st.credits, detail: 'A helmet livery for your driver. Cosmetic; it doesn’t change your pace.', onConfirm: () => act((x) => buyHelmet(x, h.id), { celebrate: { kind: 'purchase', title: h.name, sub: `${h.tier} helmet livery`, colour: h.accent } }) })}>Buy</button>}
                        {r.state === 'owned' && <button className="btn sm primary" onClick={() => act((x) => equipHelmet(x, h.id), { ok: `${h.name} fitted.` })}>Equip</button>}
                        {r.state === 'locked' && <button className="btn sm ghost" onClick={() => go('licences')}>Open Licences</button>}
                        <button className="btn sm ghost" onClick={() => go('helmets', h.id)}>View in 3D</button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
          <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10, alignItems: 'stretch' }} data-testid={`racewear-${slot}`}>
            {RACEWEAR.filter((w) => w.slot === slot).map((w) => {
              const row = wearRow(st, w, driverUnlocked)
              const own = row.state === 'owned' || row.state === 'equipped'
              const on = row.state === 'equipped'
              if (row.state === 'locked') {
                const licenceGate = !w.unlock && !w.driver
                return (
                  <div key={w.id} data-testid={`wear-locked-${w.id}`} style={{ padding: 12, borderRadius: 12, border: '1px dashed var(--line)', background: 'rgba(255,255,255,0.01)' }} data-narrate={`${w.name}, locked. ${row.reason}`}>
                    <div style={{ filter: 'grayscale(0.35) brightness(0.86)' }}><KitPhoto wearId={w.id} width="100%" /></div>
                    <div style={{ fontWeight: 700, fontSize: 12.5, marginTop: 8 }}>{w.name}</div>
                    <div className="dim" style={{ fontSize: 11 }}><Lock size={10} /> {w.unlock ? `Locked · ${row.reason}` : row.reason}</div>
                    {licenceGate && <button className="btn sm ghost" style={{ marginTop: 6 }} onClick={() => go('licences')} data-testid={`wear-licence-link-${w.id}`}>Open Licences</button>}
                    {w.unlock && <button className="btn sm ghost" style={{ marginTop: 6 }} onClick={() => go('trophies')}>How to earn it</button>}
                    {w.driver && <div className="row" style={{ gap: 6, marginTop: 6, flexWrap: 'wrap', minWidth: 0 }} data-testid={`wear-driver-link-${w.id}`}><LegendLink cardId={RENAULT_LEGEND_CARD} label="Legends challenge" /></div>}
                  </div>
                )
              }
              return (
                <motion.button key={w.id} data-testid={`wear-${w.id}`} whileHover={{ y: -3 }} onMouseEnter={() => setTryOn(w.id)} onMouseLeave={() => setTryOn(null)} data-narrate={`${w.name}, ${w.price ? fmtCr(w.price) : 'free'}`}
                  onClick={() => own ? act((s) => equip(s.wardrobe.includes(w.id) ? s : { ...s, wardrobe: [...s.wardrobe, w.id] }, slot, w.id), { ok: `${w.name} on.` }) : ask({ title: w.name, price: w.price, balance: st.credits, detail: (w.blurb ?? w.name) + ' A 3D piece fitted to your driver; mix and match it with any helmet, overalls, gloves and boots. ' + (w.credit ?? ''), onConfirm: () => act((s) => buyWear(s, w.id, { driverUnlocked }), { celebrate: { kind: 'purchase', title: w.name, sub: 'Looking sharp' } }) })}
                  style={{ padding: 12, borderRadius: 12, border: `1px solid ${on ? 'var(--accent)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)', color: 'inherit', cursor: 'pointer', textAlign: 'left', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch', alignSelf: 'stretch' }}>
                  <KitPhoto wearId={w.id} width="100%" />
                  <div style={{ fontWeight: 700, fontSize: 12.5, marginTop: 8 }}>{w.name}</div>
                  <div className="dim" style={{ fontSize: 11 }}>{on ? <><Check size={11} /> Wearing</> : own ? (w.unlock ? 'Earned' : 'Owned') : fmtCr(w.price)}</div>
                  {w.credit?.includes('personal use') && <span className="chip" style={{ fontSize: 9.5, marginTop: 4, display: 'inline-block', alignSelf: 'flex-start' }} title={w.credit}>Personal use only</span>}
                </motion.button>
              )
            })}
          </div>)}
        </Card>
        <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="attire-prototype">
          <CardHead icon={<Layers size={16} />} title="Mix & match attire" right={<span className="dim" style={{ fontSize: 11 }}>Try-on only · not saved</span>} />
          <div className="dim" style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 10 }}>Every helmet, set of overalls, pair of gloves and pair of boots is its own 3D piece fitted in Blender to the same finger-rigged skeleton, so any piece goes with any other. Try any combination here; buy and equip in the shop above.</div>
          {(['suit', 'gloves', 'boots'] as WearSlot[]).map((s) => (
            <div key={s} className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
              <b style={{ width: 60, fontSize: 12, textTransform: 'capitalize' }}>{s}</b>
              <button className="btn sm" data-testid={`attire-${s}-equipped`} style={{ borderColor: attire[s] === undefined ? 'var(--accent)' : undefined }} onClick={() => setAttire((a) => ({ ...a, [s]: undefined }))}>Equipped</button>
              <button className="btn sm" data-testid={`attire-${s}-own`} style={{ borderColor: attire[s] === '' ? 'var(--accent)' : undefined }} onClick={() => setAttire((a) => ({ ...a, [s]: '' }))}>None</button>
              {attireFiles.filter((a) => a.slot === s).map((a) => {
                const lk = attireLocked(a.file)
                return <button key={a.file} className="btn sm" data-testid={`attire-${a.file}`} disabled={lk} title={lk ? 'Unlocks with the matching driver model' : undefined} style={{ borderColor: attire[s] === a.file ? 'var(--accent)' : undefined }}
                  onClick={() => setAttire((x) => ({ ...x, [s]: a.file }))}>{lk && <Lock size={11} />} {RACEWEAR.find((w) => w.model === a.file)?.name ?? a.name}</button>
              })}
            </div>
          ))}
        </Card>
        <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
          <CardHead icon={<Activity size={16} />} title="Attributes" right={<span className="dim" style={{ fontSize: 11 }}>From your real telemetry · training adds up to +5 · XP ×{trainingMultiplier(st).toFixed(2)}</span>} />
          {attrs.map((a, i) => (
            <div key={a.id} style={{ padding: '8px 0', borderTop: i ? '1px solid var(--line)' : undefined }}>
              <div className="row spread" style={{ fontSize: 13 }}>
                <b style={{ textTransform: 'capitalize' }}>{a.id}</b>
                <span className="mono">{a.total == null ? '—' : a.total}{a.bonus ? <span style={{ color: 'var(--green)' }}> (+{a.bonus})</span> : null}</span>
              </div>
              <div style={{ margin: '5px 0' }}><Bar value={a.total ?? 0} delay={i * 0.05} /></div>
              <div className="dim" style={{ fontSize: 11 }}>{a.basis} · training XP {xp[a.id]} ({TRAINING_PER_ATTR} per +1)</div>
            </div>
          ))}
          <div className="dim" style={{ fontSize: 11, marginTop: 8 }}>Training XP comes from programme lessons and drills (racecraft/consistency), challenges (pace; wet/endurance ones train wet/fitness) and career practice sessions (fitness). A sim & data room and a trainer boost XP.</div>
        </Card>
      </div>
    </div>
  )
}
