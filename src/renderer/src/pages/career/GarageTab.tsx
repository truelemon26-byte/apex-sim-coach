import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpCircle, Brush, Check, Gauge, Paintbrush, Plus, Wrench } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  AI_LEVEL_FOR, FACILITIES, GARAGES, LIVERIES, SKIN_UNLOCK_PRICE, STAGES, STAGE_EVENT_TIER, STAGE_LABEL, STAGE_RIVAL_PACE, STAGE_SETUP_FOCUS,
  applyLivery, buyFacility, buyGarage, buyLivery, buySlot, fmtCr, garageById, idForStage, liveryPrice, sellCar, setSkin, unlockSkin, upgradeCar, upgradeCost,
  type CareerCar, type OwnedCar
} from '@shared/career'
import { Card, CardHead, Tabs, swap } from '../../components/ui'
import { CarArt, GarageScene, liveryOf } from '../../components/career/art'
import { Credits, Effect } from '../../components/career/parts'
import { useCareer } from '../../lib/career'
import { CarShowcase, imgUrl, useCarMedia } from '../../components/career/media'
import { InstallProgress, Sparkles as Sparks } from '../../components/career/fx'
import { UNLOCKS } from '@shared/career'
import { useApp } from '../../lib/store'
import { api } from '../../lib/api'
import { stageSetup, useCtx } from './ctx'

export function GarageTab() {
  const { st, act, cars } = useCareer()
  const { ask, sel, go } = useCtx()
  const catalog = cars()
  const [selected, setSelected] = useState<string | null>(sel ?? st.cars[0]?.uid ?? null)
  useEffect(() => { if (sel) setSelected(sel) }, [sel])
  if (!st.garage) return <Card style={{ padding: 22 }}><div className="dim">No garage yet.</div><button className="btn primary" style={{ marginTop: 10 }} onClick={() => go('hub')}>Buy a garage</button></Card>
  const g = garageById(st.garage.tier)
  const nextG = GARAGES[GARAGES.indexOf(g) + 1]
  const own = st.cars.find((c) => c.uid === selected)
  const def = own ? catalog.find((c) => c.id === own.carId) : undefined
  return (
    <div>
      <Card hover={false} style={{ padding: 14 }}>
        <div className="row spread" style={{ marginBottom: 10 }}>
          <div><div className="eyebrow">{g.name}</div><div style={{ fontSize: 20, fontWeight: 800 }}>{st.cars.length}/{st.garage.slots} bays used</div></div>
          <Credits value={st.credits} />
        </div>
        <GarageScene tier={st.garage.tier} slots={st.garage.slots} cars={st.cars} catalog={catalog} facilities={st.garage.facilities} selected={selected} onSelect={setSelected} theme={st.cosmetics.theme} decor={st.cosmetics.decor} badge={st.cosmetics.badge} />
      </Card>

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
        <Card style={{ padding: 18 }}>
          <CardHead icon={<Plus size={16} />} title="Garage upgrades" />
          <div className="row spread" style={{ fontSize: 13, padding: '6px 0' }}>
            <span>Extra bay ({st.garage.slots}/{g.maxSlots})</span>
            <button className="btn sm" disabled={st.garage.slots >= g.maxSlots || st.credits < g.slotPrice} onClick={() => ask({ title: 'Extra car bay', price: g.slotPrice, balance: st.credits, onConfirm: () => act((s) => buySlot(s), { ok: 'New bay marked out.' }) })}>{fmtCr(g.slotPrice)}</button>
          </div>
          {nextG && (
            <div className="row spread" style={{ fontSize: 13, padding: '6px 0' }}>
              <span>Move to a {nextG.name} ({nextG.slots} bays, up to {nextG.maxSlots})</span>
              <button className="btn sm" disabled={st.credits < nextG.price - g.price * 0.5} onClick={() => ask({ title: nextG.name, price: nextG.price - Math.round(g.price * 0.5), balance: st.credits, detail: `Price after ${fmtCr(Math.round(g.price * 0.5))} trade-in on your ${g.name}.`, onConfirm: () => act((s) => buyGarage(s, nextG.id), { celebrate: { kind: 'garage', title: nextG.name, sub: 'Bigger premises' } }) })}>{fmtCr(nextG.price - Math.round(g.price * 0.5))}</button>
            </div>
          )}
          <div style={{ marginTop: 8 }}>
            {FACILITIES.map((f) => {
              const has = st.garage!.facilities.includes(f.id)
              const ok = GARAGES.findIndex((x) => x.id === st.garage!.tier) >= GARAGES.findIndex((x) => x.id === f.minGarage)
              return (
                <div key={f.id} className="row spread" style={{ fontSize: 12.5, padding: '6px 0', borderTop: '1px solid var(--line)' }}>
                  <div><b>{f.name}</b><div className="dim" style={{ fontSize: 11.5 }}>{f.effect}{!ok ? ` · needs a ${garageById(f.minGarage).name}` : ''}</div></div>
                  {has ? <span className="chip green"><Check size={11} /> Built</span> : <button className="btn sm" disabled={!ok || st.credits < f.price} onClick={() => ask({ title: f.name, price: f.price, balance: st.credits, detail: f.effect, onConfirm: () => act((s) => buyFacility(s, f.id), { celebrate: { kind: 'purchase', title: f.name } }) })}>{fmtCr(f.price)}</button>}
                </div>
              )
            })}
          </div>
        </Card>
        <Card style={{ padding: 18 }}>
          <CardHead icon={<Wrench size={16} />} title="Your cars" />
          {st.cars.map((c) => {
            const d = catalog.find((x) => x.id === c.carId)
            return (
              <motion.button key={c.uid} onClick={() => setSelected(c.uid)} whileHover={{ x: 3 }} className="row spread" style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: `1px solid ${selected === c.uid ? 'var(--accent)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)', marginBottom: 6, color: 'inherit', cursor: 'pointer' }}>
                <span className="row" style={{ gap: 10 }}>{d && <CarArt body={d.body} livery={liveryOf(c.livery)} width={80} id={`l-${c.uid}`} />}<span style={{ textAlign: 'left' }}><b>{d?.name ?? c.carId}</b><br /><span className="dim" style={{ fontSize: 11 }}>{STAGE_LABEL[c.stage]} · {c.events} events</span></span></span>
                <span className="chip">{STAGE_LABEL[c.stage]}</span>
              </motion.button>
            )
          })}
          {!st.cars.length && <div className="dim" style={{ fontSize: 13 }}>No cars yet. <button className="btn sm" onClick={() => go('dealer')}>Dealership</button></div>}
        </Card>
      </div>
      {own && def && <CarDetail own={own} def={def} />}
    </div>
  )
}

function CarDetail({ own, def }: { own: OwnedCar; def: CareerCar }) {
  const [tab, setTab] = useState<'upgrades' | 'livery'>('upgrades')
  return (
    <Card hover={false} style={{ padding: 20, marginTop: 16 }}>
      <div className="row spread">
        <div className="row" style={{ gap: 16 }}>
          <CarShowcase car={def} link={useCareer.getState().st.links[def.id]} stage={own.stage} skin={own.activeSkin} livery={liveryOf(own.livery)} width={300} number={27} id="detail" />
          <div><div className="eyebrow">{STAGE_LABEL[own.stage]} spec</div><h2 style={{ margin: '4px 0', fontSize: 24 }}>{def.name}</h2><div className="dim" style={{ fontSize: 12 }}>Spent {fmtCr(own.spent)} · {own.events} events</div></div>
        </div>
        <Tabs id="cardetail" value={tab} onChange={setTab} options={[{ value: 'upgrades', label: 'Upgrades' }, { value: 'livery', label: 'Livery' }]} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} variants={swap} initial="hidden" animate="show" exit="exit" style={{ marginTop: 16 }}>
          {tab === 'upgrades' ? <Upgrades own={own} def={def} /> : <Livery own={own} def={def} />}
        </motion.div>
      </AnimatePresence>
    </Card>
  )
}

function Upgrades({ own, def }: { own: OwnedCar; def: CareerCar }) {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const { profile, library } = useApp()
  const idx = STAGES.indexOf(own.stage)
  const rally = def.series === 'rally'
  const ac = def.sims.find((m) => m.sim === 'ac')
  const setup = stageSetup(def, own.stage, null, library.entries, profile.level === 'casual')
  const season = st.seasons.find((s) => !s.done && s.carUid === own.uid)
  const [installing, setInstalling] = useState<string | null>(null)
  return (
    <div>
      {installing && <div style={{ marginBottom: 12 }}><InstallProgress label={`Fitting ${installing} kit to the ${def.name}`} onDone={() => { const s = installing; setInstalling(null); act((x) => upgradeCar(x, own.uid, def), { celebrate: { kind: 'purchase', title: `${s} upgrade`, sub: def.name }, say: `${s} kit fitted. The grid will be quicker now, so expect to work for it.` }) }} /></div>}
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        {STAGES.map((s, i) => {
          const done = i <= idx
          const next = i === idx + 1
          const cost = upgradeCost(def, s)
          const variant = ac?.variants?.[s]
          return (
            <motion.div key={s} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
              style={{ padding: 14, borderRadius: 14, border: `1px solid ${done ? 'var(--green)' : next ? 'var(--accent)' : 'var(--line)'}`, background: done ? 'rgba(53,242,154,0.06)' : 'rgba(255,255,255,0.02)' }}>
              <div className="row spread"><b>{STAGE_LABEL[s]}</b>{done ? <Check size={15} color="var(--green)" /> : <span className="mono" style={{ fontSize: 12 }}>{fmtCr(cost)}</span>}</div>
              <div style={{ display: 'grid', gap: 6, marginTop: 10 }}>
                <Effect real={false}>Enters tier {STAGE_EVENT_TIER[s]} events</Effect>
                <Effect real={false}>Rival pace {(STAGE_RIVAL_PACE[s] * 100).toFixed(1)}% of reference</Effect>
                <Effect real>AI strength {AI_LEVEL_FOR(s, profile.level)}% (set it in AC/CM or AMS2 when racing offline)</Effect>
                {variant ? <Effect real>Drive the stock {variant} variant</Effect> : null}
                <Effect real>Setup: {rally ? STAGE_SETUP_FOCUS[s].rally : STAGE_SETUP_FOCUS[s].circuit}</Effect>
              </div>
              {next && <button className="btn primary sm" style={{ marginTop: 12, width: '100%', justifyContent: 'center' }} onClick={() => ask({ title: `${def.name} → ${STAGE_LABEL[s]}`, price: cost, balance: st.credits, detail: 'Unlocks higher event tiers and more setup advice. Rivals get faster too — upgrades never edit car physics.', onConfirm: () => setInstalling(STAGE_LABEL[s]) })} disabled={st.credits < cost || !!installing}><ArrowUpCircle size={13} /> Upgrade</button>}
            </motion.div>
          )
        })}
      </div>
      <div className="dim" style={{ fontSize: 11.5, marginTop: 10 }}>Upgrades are career progression. Apex never modifies car physics files: “In-sim” items are things you set or drive in the sim; “Career” items change Apex's events and rivals.</div>
      <div style={{ marginTop: 16 }}>
        <CardHead icon={<Gauge size={16} />} title={`Setup advice unlocked at ${STAGE_LABEL[own.stage]}`} right={<span className="dim" style={{ fontSize: 11 }}>{setup.locked} more item{setup.locked === 1 ? '' : 's'} unlock with upgrades</span>} />
        {setup.items.map((r) => <div key={r.system + r.title} style={{ padding: '6px 0', borderTop: '1px solid var(--line)', fontSize: 13 }}><b>{r.title}</b> — {r.direction}<div className="dim" style={{ fontSize: 11.5 }}>{r.reason}</div></div>)}
        {!setup.items.length && <div className="dim" style={{ fontSize: 12.5 }}>Stock setup at this stage.</div>}
        <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>{setup.caveat}</div>
      </div>
      {ac && <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>AC car to drive at this stage: <span className="mono">{idForStage(ac, own.stage)}</span></div>}
      <div className="row" style={{ marginTop: 14, gap: 8 }}>
        <button className="btn sm" disabled={!!season} title={season ? 'Entered in the current season' : ''} onClick={() => useCtxSell(own, def, st.credits, ask, act)}>Sell car</button>
      </div>
    </div>
  )
}

function useCtxSell(own: OwnedCar, def: CareerCar, credits: number, ask: ReturnType<typeof useCtx>['ask'], act: ReturnType<typeof useCareer.getState>['act']) {
  const value = Math.round(def.price * 0.7 + Math.max(0, own.spent - def.price) * 0.5)
  ask({ title: `Sell ${def.name}`, price: -value, balance: credits, cta: 'Sell', detail: `Resale: 70% of the car price plus 50% of upgrades.`, onConfirm: () => act((s) => sellCar(s, own.uid, def), { ok: `Sold for ${fmtCr(value)}.` }) })
}

function Livery({ own, def }: { own: OwnedCar; def: CareerCar }) {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const [preview, setPreview] = useState<string | null>(own.livery)
  const [painting, setPainting] = useState<string | null>(null)
  const media = useCarMedia(acIdOf(st, def, own), null)
  const paint = (id: string, f: (s: typeof st) => typeof st, title: string) => { setPainting(id); setPreview(id); setTimeout(() => { setPainting(null); act(f, { ok: `${title} applied.` }) }, (window as unknown as { __apexHold?: boolean }).__apexHold ? 600000 : 1700) }
  const [skins, setSkins] = useState<{ id: string; name: string; number?: string }[] | null>(null)
  const acId = st.links[def.id]?.sim === 'ac' ? st.links[def.id].carId : def.sims.find((m) => m.sim === 'ac') ? idForStage(def.sims.find((m) => m.sim === 'ac')!, own.stage) : null
  useEffect(() => { if (acId) api.career.skins(acId).then(setSkins).catch(() => setSkins([])); else setSkins([]) }, [acId])
  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 18 }}>
      <div>
        <CardHead icon={<Paintbrush size={16} />} title="Apex colour schemes" right={<span className="dim" style={{ fontSize: 11 }}>Shown in Apex; not written to the sim</span>} />
        <div style={{ position: 'relative', display: 'flex', justifyContent: 'center', padding: 10, overflow: 'hidden', borderRadius: 14 }}>
          <CarArt body={def.body} livery={liveryOf(painting ? own.livery : preview)} width={300} number={st.avatar.number} id="lv-prev" drive={!painting} />
          {painting && (
            // paint booth: the new scheme sweeps across the old one, with spray particles
            <>
              <motion.div initial={{ clipPath: 'inset(0 100% 0 0)' }} animate={{ clipPath: 'inset(0 0% 0 0)' }} transition={{ duration: 1.5, ease: 'easeInOut' }} style={{ position: 'absolute', inset: 10, display: 'flex', justifyContent: 'center' }}>
                <CarArt body={def.body} livery={liveryOf(painting)} width={300} number={st.avatar.number} id="lv-paint" />
              </motion.div>
              <motion.div initial={{ left: '0%' }} animate={{ left: '100%' }} transition={{ duration: 1.5, ease: 'easeInOut' }} style={{ position: 'absolute', top: 0, bottom: 0, width: 0 }}>
                <div style={{ position: 'absolute', top: '45%', width: 6, height: 6 }}><Sparks n={26} colours={[liveryOf(painting)?.base ?? '#fff', liveryOf(painting)?.stripe ?? '#fff']} spread={60} duration={0.9} /></div>
                <div style={{ position: 'absolute', top: 0, bottom: 0, left: -2, width: 4, background: 'linear-gradient(180deg, transparent, rgba(255,255,255,0.8), transparent)' }} />
              </motion.div>
              <span className="chip amber" style={{ position: 'absolute', left: 10, top: 10, fontSize: 10 }}>Paint booth…</span>
            </>
          )}
        </div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {LIVERIES.map((l) => {
            const ownIt = st.liveries.includes(l.id)
            const price = liveryPrice(st, l.id)
            if (l.unlock && !ownIt) {
              const u = UNLOCKS.find((x) => x.grants === l.id)
              return (
                <div key={l.id} style={{ padding: 8, borderRadius: 10, border: '1px dashed var(--line)', background: 'rgba(255,255,255,0.01)' }} data-narrate={`${l.name}, locked. ${u?.hint ?? ''}`}>
                  <div style={{ height: 22, borderRadius: 6, background: '#1a1d27', display: 'grid', placeItems: 'center', fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>?</div>
                  <div style={{ fontSize: 11, marginTop: 5, fontWeight: 700 }}>{l.name}</div>
                  <div className="dim" style={{ fontSize: 10 }}>🔒 {u?.hint ?? 'Career unlock'}</div>
                </div>
              )
            }
            return (
              <motion.button key={l.id} whileHover={{ y: -3 }} onMouseEnter={() => setPreview(l.id)} onMouseLeave={() => setPreview(own.livery)} onClick={() => painting ? undefined : ownIt ? paint(l.id, (s) => applyLivery(s, own.uid, l.id), l.name) : ask({ title: `${l.name} livery`, price, balance: st.credits, detail: 'Apex colour scheme, usable on every car you own.', onConfirm: () => act((s) => applyLivery(buyLivery(s, l.id), own.uid, l.id), { celebrate: { kind: 'purchase', title: l.name, sub: 'Fresh paint' } }) })}
                style={{ padding: 8, borderRadius: 10, border: `1px solid ${own.livery === l.id ? 'var(--accent)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)', color: 'inherit', cursor: 'pointer' }} data-narrate={l.name}>
                <div style={{ height: 22, borderRadius: 6, background: `linear-gradient(90deg, ${l.base} 55%, ${l.stripe} 55% 80%, ${l.accent} 80%)` }} />
                <div style={{ fontSize: 11, marginTop: 5, fontWeight: 700 }}>{l.name}</div>
                <div className="dim mono" style={{ fontSize: 10 }}>{ownIt ? (own.livery === l.id ? 'On car' : l.unlock ? 'Earned' : 'Owned') : fmtCr(price)}</div>
              </motion.button>
            )
          })}
        </div>
      </div>
      <div>
        <CardHead icon={<Brush size={16} />} title="In-sim skins (Assetto Corsa)" right={<span className="chip green" style={{ fontSize: 10 }}>In-sim</span>} />
        <div className="dim" style={{ fontSize: 12, marginBottom: 8 }}>Read from content/cars/{acId ?? '<car>'}/skins. Unlocking ({fmtCr(SKIN_UNLOCK_PRICE)}) makes it your event skin: the briefing tells you to pick it in AC/CM.</div>
        {skins == null ? <div className="dim">Reading skins…</div> : !skins.length ? <div className="dim" style={{ fontSize: 12.5 }}>{acId ? 'No skins found — scan your AC cars, or this car is not installed.' : 'Not an AC car (or not linked yet).'}</div> : (
          <div style={{ display: 'grid', gap: 6, maxHeight: 330, overflow: 'auto' }}>
            {skins.map((s) => {
              const unlocked = own.skins.includes(s.id)
              return (
                <div key={s.id} className="row spread" style={{ fontSize: 12.5, padding: '6px 8px', borderRadius: 8, background: own.activeSkin === s.id ? 'rgba(53,242,154,0.08)' : 'rgba(255,255,255,0.02)' }}>
                  <span className="row" style={{ gap: 8 }}>{media.skins.find((m) => m.id === s.id) && <motion.img initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} src={imgUrl(media.skins.find((m) => m.id === s.id)!.preview)} alt={`${s.name} preview`} style={{ width: 84, height: 47, objectFit: 'cover', borderRadius: 6 }} />}<span>{s.name}{s.number ? ` #${s.number}` : ''} <span className="dim mono" style={{ fontSize: 10 }}>{s.id}</span></span></span>
                  {unlocked ? (own.activeSkin === s.id ? <span className="chip green" style={{ fontSize: 10 }}>Event skin</span> : <button className="btn sm" onClick={() => act((x) => setSkin(x, own.uid, s.id), { ok: `Event skin: ${s.name}` })}>Use</button>)
                    : <button className="btn sm" disabled={st.credits < SKIN_UNLOCK_PRICE} onClick={() => act((x) => setSkin(unlockSkin(x, own.uid, s.id), own.uid, s.id), { ok: `Unlocked ${s.name}` })}>Unlock · {fmtCr(SKIN_UNLOCK_PRICE)}</button>}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

function acIdOf(st: { links: Record<string, { sim: string; carId: string }> }, def: CareerCar, own: OwnedCar) {
  return st.links[def.id]?.sim === 'ac' ? st.links[def.id].carId : def.sims.find((m) => m.sim === 'ac') ? idForStage(def.sims.find((m) => m.sim === 'ac')!, own.stage) : null
}
