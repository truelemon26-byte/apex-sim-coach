import { GarageSetup } from '../../components/career/GarageSetup'
import { ShowroomButton } from '../../components/showroom/ShowroomButton'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpCircle, Brush, Check, Gauge, Paintbrush, Plus, Wrench } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  FACILITIES, GARAGES, LIVERIES, SKIN_UNLOCK_PRICE, STAGES, STAGE_EVENT_TIER, STAGE_LABEL, STAGE_SETUP_FOCUS,
  applyLivery, buyFacility, buyGarage, buyLivery, buySlot, fmtCr, garageById, idForStage, liveryPrice, sellBlocker, sellCar, sellValue, setSkin, stagePower, stageSpecFor, unlockSkin, upgradeCar, upgradeCost, ownedCarClass, RACING_CLASS_META,
  type CareerCar, type OwnedCar, isRallySeries
} from '@shared/career'
import { Card, CardHead, Tabs, swap } from '../../components/ui'
import { GarageCollection } from '../../components/career/garage'
import { GarageDoorFace, GaragePhoto, garagePhotoFor, photoUrl } from '../../components/career/photos'
import { GarageDressing } from '../../components/career/GarageDressing'
import { garageLook } from '@shared/career'
import { Credits, Effect } from '../../components/career/parts'
import { useCareer } from '../../lib/career'
import { CarPhoto, imgUrl, useCarMedia } from '../../components/career/media'
import { CarBioPanel } from '../../components/career/CarBio'
import { InstallProgress } from '../../components/career/fx'
import { UNLOCKS } from '@shared/career'
import { useApp } from '../../lib/store'
import { api } from '../../lib/api'
import { stageSetup, useCtx } from './ctx'
import { CarDiagnostics } from '../../components/career/diagnostics'
import { EngineBay, PaddleConversion } from '../../components/career/EngineBay'
import { activeDoor, collectRentalIncome, damageOf, doorStyles, freeRoamCareerOf, garageCapacity, garageOffers, hasDamage, isCarRented, listCarForRental, moveSponsorCarToGarage, pendingRentalIncome, performanceImpact, recallRentedCar, rentalDailyRate, setGarageDoor } from '@shared/career'
import { playSfxEvent } from '../../lib/voiceover'

export function GarageTab() {
  const { st, act, cars } = useCareer()
  const { ask, sel, go } = useCtx()
  const catalog = cars()
  const [selected, setSelected] = useState<string | null>(sel ?? st.cars[0]?.uid ?? null)
  const [doorReplay, setDoorReplay] = useState(0)
  useEffect(() => { if (sel) setSelected(sel) }, [sel])
  const storedSponsorCars = st.sponsorStorage ?? []
  const sponsorStorageBlock = storedSponsorCars.length > 0 ? (
    <Card style={{ padding: 18, marginTop: 16 }} data-testid="sponsor-storage-card">
      <CardHead icon={<ArrowUpCircle size={16} />} title="Sponsor storage" />
      <div className="dim" style={{ fontSize: 12.5, marginBottom: 10 }}>
        Manufacturer-awarded cars held here are owned by you, but cannot be entered in races until moved into a free bay in your garage.
      </div>
      <div style={{ display: 'grid', gap: 8 }}>
        {storedSponsorCars.map((item) => {
          const cDef = catalog.find((c) => c.id === item.carId)
          const cCap = st.garage ? garageCapacity(st) : null
          const canMove = !!(st.garage && cCap && cCap.free > 0)
          const blockedReason = !st.garage
            ? 'No garage owned yet — buy a garage to move this car in for use.'
            : !cCap || cCap.free <= 0
              ? `No free bay in your ${cCap?.name ?? 'garage'} (${cCap?.used ?? 0}/${cCap?.capacity ?? 0} in use) — upgrade your garage or add a bay to move this car in.`
              : null
          return (
            <div key={item.uid} data-testid={`sponsor-stored-${item.uid}`} className="row spread" style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid var(--line)', gap: 10 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{cDef?.name ?? item.carId}</div>
                <div className="dim" style={{ fontSize: 11.5 }}>{item.sponsorName} · Stored {new Date(item.storedAt).toLocaleDateString('en-GB')}</div>
                {blockedReason && <div className="dim" data-testid={`sponsor-stored-reason-${item.uid}`} style={{ fontSize: 11.5, color: '#f59e0b', marginTop: 3 }}>{blockedReason}</div>}
              </div>
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                {isCarRented(st, item.uid) ? (
                  <button className="btn sm" data-testid={`recall-rental-${item.uid}`} onClick={() => act((s) => recallRentedCar(s, item.uid).state, { ok: `Recalled ${cDef?.name ?? item.carId} from rental.` })}>Recall rental</button>
                ) : cDef ? (
                  <button className="btn sm" data-testid={`rent-sponsor-${item.uid}`} onClick={() => act((s) => listCarForRental(s, item.uid, 'sponsor'), { ok: `Listed ${cDef.name} for rent (${fmtCr(rentalDailyRate(cDef.price))}/day).` })}>Rent ({fmtCr(rentalDailyRate(cDef.price))}/d)</button>
                ) : null}
                {canMove ? (
                  <button className="btn primary sm" data-testid={`move-sponsor-car-${item.uid}`} onClick={() => act((s) => moveSponsorCarToGarage(s, item.uid), { ok: `Moved ${cDef?.name ?? item.carId} to your garage.` })}>
                    Move to garage
                  </button>
                ) : (
                  <span className="chip">Stored</span>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </Card>
  ) : null
  if (!st.garage) return <div><Card style={{ padding: 22 }}><div className="dim">No garage yet.</div><button className="btn primary" style={{ marginTop: 10 }} onClick={() => go('hub')}>Buy a garage</button></Card>{sponsorStorageBlock}</div>
  // v1.5.34: every bay number on this screen comes from garageCapacity() (the same helper the Dealership and buyCar use)
  const cap = garageCapacity(st)!
  const g = garageById(cap.tier)
  const look = garageLook(st)
  const offers = garageOffers(st)
  const own = st.cars.find((c) => c.uid === selected)
  const def = own ? catalog.find((c) => c.id === own.carId) : undefined
  return (
    <div data-tour="garage">
      <Card hover={false} style={{ padding: 0, overflow: 'hidden', background: look.theme?.wall, boxShadow: look.theme ? `inset 0 0 0 2px ${look.theme.light}` : undefined }} data-testid="garage-themed" data-theme={look.theme?.id ?? 'default'}>
        <GaragePhoto key={`door-${doorReplay}-${activeDoor(st).id}`} height={300} tier={g.id} door={activeDoor(st)}>
          <GarageDressing st={st} />
          <div data-testid="garage-showroom-stage" style={{ position: 'absolute', left: '50%', top: '44%', transform: 'translate(-50%, -50%)', zIndex: 3, width: 'min(640px, calc(100% - 48px))', display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
            <ShowroomButton />
          </div>
          <div style={{ position: 'absolute', left: 22, bottom: 16, zIndex: 2 }}>
            <div className="eyebrow" style={{ color: '#fff', opacity: 0.85 }}>{g.name}</div>
            <div style={{ fontSize: 40, fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1 }}>Garage</div>
            <div style={{ fontSize: 13, marginTop: 4 }} data-testid="garage-bays">{cap.used}/{cap.capacity} bays used · {cap.free} free{st.garage.facilities.length ? ` · ${st.garage.facilities.length} facilit${st.garage.facilities.length > 1 ? 'ies' : 'y'}` : ''}</div>
          </div>
          <div style={{ position: 'absolute', right: 18, bottom: 16, zIndex: 2 }}><Credits value={st.credits} /></div>
        </GaragePhoto>
        <div style={{ padding: 14 }}><GarageCollection slots={cap.capacity} cars={st.cars} catalog={catalog} links={st.links} selected={selected} onSelect={setSelected} /></div>
      </Card>
      {sponsorStorageBlock}
      {(() => {
        const frC = freeRoamCareerOf(st)
        const rentedList = Object.values(frC.rentals)
        const pending = pendingRentalIncome(st)
        const spareCars = st.cars.filter((c) => c.uid !== st.activeCar)
        if (!spareCars.length && !rentedList.length) return null
        return (
          <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="garage-rentals">
            <CardHead icon={<Gauge size={16} />} title="Free Roam car rentals" right={pending.total > 0 ? <button className="btn primary sm" data-testid="garage-collect-rentals" onClick={() => act((s) => collectRentalIncome(s).state, { ok: `Collected ${fmtCr(pending.total)} rental income.` })}>Collect {fmtCr(pending.total)}</button> : <span className="dim" style={{ fontSize: 11 }}>Rent spare cars for passive daily credits</span>} />
            <div style={{ display: 'grid', gap: 8 }}>
              {spareCars.map((c) => {
                const d = catalog.find((x) => x.id === c.carId)
                if (!d) return null
                const rented = frC.rentals[c.uid]
                const rate = rentalDailyRate(d.price)
                return (
                  <div key={c.uid} className="row spread" style={{ padding: '8px 10px', borderRadius: 10, border: '1px solid var(--line)', gap: 8, flexWrap: 'wrap', fontSize: 12.5 }}>
                    <div>
                      <b>{d.name}</b> <span className="dim">· {fmtCr(rate)}/day</span>
                      {rented && <span className="chip green" style={{ fontSize: 10, marginLeft: 8 }}>Rented out · earned {fmtCr(rented.totalEarned)}</span>}
                    </div>
                    {rented ? (
                      <button className="btn sm" data-testid={`recall-rental-${c.uid}`} onClick={() => act((s) => recallRentedCar(s, c.uid).state, { ok: `Recalled ${d.name} from rental.` })}>Recall</button>
                    ) : (
                      <button className="btn sm" data-testid={`rent-garage-${c.uid}`} onClick={() => act((s) => listCarForRental(s, c.uid, 'garage'), { ok: `Listed ${d.name} for rent (${fmtCr(rate)}/day).` })}>List for rent</button>
                    )}
                  </div>
                )
              })}
            </div>
          </Card>
        )
      })()}

      <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }}>
        <Card style={{ padding: 18 }}>
          <CardHead icon={<Plus size={16} />} title="Garage upgrades" />
          <div className="row spread" style={{ fontSize: 13, padding: '6px 0' }} data-testid="garage-extra-bay">
            <span>Extra bay · {cap.capacity} of {cap.max} bays marked out{cap.purchased ? ` (${cap.purchased} bought)` : ''}</span>
            <button className="btn sm" disabled={!cap.canAddBay || st.credits < cap.bayPrice}
              title={!cap.canAddBay ? `The ${g.name} holds at most ${cap.max} bays. Move up a tier below for more.` : st.credits < cap.bayPrice ? `You need ${fmtCr(cap.bayPrice - st.credits)} more.` : undefined}
              onClick={() => ask({ title: 'Extra car bay', price: cap.bayPrice, balance: st.credits, detail: `Your ${g.name} goes from ${cap.capacity} to ${cap.capacity + 1} bays, so you can buy another car straight away.`, onConfirm: () => act((s) => buySlot(s), { ok: `New bay marked out: ${cap.capacity + 1} bays, ${cap.free + 1} free. The Dealership can sell you a car for it now.` }) })}>
              {!cap.canAddBay ? 'All bays built' : fmtCr(cap.bayPrice)}</button>
          </div>
          <div className="eyebrow" style={{ marginTop: 10 }}>Move to a bigger garage</div>
          <div data-testid="garage-tiers" style={{ display: 'grid', gap: 8, marginTop: 6 }}>
            {offers.map((o) => (
              <div key={o.def.id} data-testid={`garage-tier-${o.def.id}`} data-status={o.status} className="row spread" style={{ fontSize: 12.5, padding: '8px 10px', borderRadius: 10, border: `1px solid ${o.status === 'current' ? 'var(--accent)' : 'var(--line)'}`, opacity: o.status === 'below' ? 0.55 : 1, gap: 10 }}>
                <span className="row" style={{ gap: 10 }}>
                  {(() => { const c = garagePhotoFor(o.def.id); return c && c.use === o.def.id ? <img data-testid="garage-upgrade-photo" src={photoUrl(c)} alt={`${o.def.name} — photo: ${c.author}, ${c.licence}`} title={`Photo: ${c.author} · ${c.licence} · Wikimedia Commons`} style={{ width: 64, height: 40, objectFit: 'cover', borderRadius: 8, flex: 'none' }} /> : null })()}
                  <span><b>{o.def.name}</b>
                    <span className="dim" style={{ display: 'block', fontSize: 11.5 }}>{o.def.slots} bays (up to {o.def.maxSlots > 100 ? 'unlimited' : o.def.maxSlots}){o.repairDiscount ? ` · ${Math.round(o.repairDiscount * 100)}% off repairs` : ''} · {o.facilitiesAllowed.length} of {FACILITIES.length} facilities</span>
                    {o.status !== 'current' && o.status !== 'below' && <span className="dim" style={{ display: 'block', fontSize: 11.5 }}>You would have {o.baysAfter} bays{o.tradeIn ? ` · ${fmtCr(o.tradeIn)} trade-in on your ${g.name}` : ''}</span>}
                  </span>
                </span>
                {o.status === 'current' ? <span className="chip green"><Check size={11} /> Your garage</span>
                  : o.status === 'below' ? <span className="chip">Smaller</span>
                  : <button className="btn sm" data-testid={`garage-buy-${o.def.id}`} disabled={o.status === 'short'} title={o.status === 'short' ? `You need ${fmtCr(o.shortfall)} more.` : undefined}
                      onClick={() => ask({ title: o.def.name, price: o.cost, balance: st.credits, cta: 'Move', detail: `Price after the ${fmtCr(o.tradeIn)} trade-in on your ${g.name}. Your cars and facilities move with you, and you get ${o.baysAfter} bays.`, onConfirm: () => act((s) => buyGarage(s, o.def.id), { celebrate: { kind: 'garage', title: o.def.name, sub: `Bigger premises · ${o.baysAfter} bays` } }) })}>
                      <ArrowUpCircle size={13} /> {o.status === 'short' ? `Need ${fmtCr(o.shortfall)} more` : `Move · ${fmtCr(o.cost)}`}</button>}
              </div>
            ))}
          </div>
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
              <motion.div key={c.uid} role="button" tabIndex={0} onClick={() => setSelected(c.uid)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelected(c.uid) } }} whileHover={{ x: 3 }} className="row spread" style={{ width: '100%', padding: '8px 10px', borderRadius: 10, border: `1px solid ${selected === c.uid ? 'var(--accent)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)', marginBottom: 6, color: 'inherit', cursor: 'pointer' }}>
                <span className="row" style={{ gap: 10 }}>{d && <CarPhoto car={d} link={st.links[d.id]} skin={c.activeSkin} width={200} />}<span style={{ textAlign: 'left' }}><b>{d?.name ?? c.carId}</b><br /><span className="dim" style={{ fontSize: 11 }}>{STAGE_LABEL[c.stage]} · {c.events} events</span></span></span>
                <span className="row" style={{ gap: 6 }}>{hasDamage(damageOf(c)) && <span className="chip red" data-testid="car-damaged-chip">Damaged {Math.round(performanceImpact(damageOf(c)).conditionPct)}%</span>}<span className="chip">{STAGE_LABEL[c.stage]}</span></span>
              </motion.div>
            )
          })}
          {!st.cars.length && <div className="dim" style={{ fontSize: 13 }}>No cars yet. <button className="btn sm" onClick={() => go('dealer')}>Dealership</button></div>}
        </Card>
      </div>
      <GarageDoorPicker onReplay={() => setDoorReplay((n) => n + 1)} />
      {own && def && <CarDetail own={own} def={def} />}
    </div>
  )
}

function CarDetail({ own, def }: { own: OwnedCar; def: CareerCar }) {
  const damaged = hasDamage(damageOf(own))
  const [tab, setTab] = useState<'upgrades' | 'livery' | 'diagnostics' | 'engine'>(damaged ? 'diagnostics' : 'upgrades')
  return (
    <Card hover={false} style={{ padding: 20, marginTop: 16 }}>
      <div className="row spread">
        <div className="row" style={{ gap: 16 }}>
          <div><CarPhoto car={def} link={useCareer.getState().st.links[def.id]} skin={own.activeSkin} width={296} /><CarBioPanel car={def} link={useCareer.getState().st.links[def.id]} /></div>
          <div><div className="eyebrow">{STAGE_LABEL[own.stage]} spec</div><h2 style={{ margin: '4px 0', fontSize: 24 }}>{def.name}</h2><div className="dim" style={{ fontSize: 12 }}><span className="chip" data-testid="garage-car-class" style={{ fontSize: 10, marginRight: 6 }}>{RACING_CLASS_META[ownedCarClass(own, def, null)].label}</span>Spent {fmtCr(own.spent)} · {own.events} events</div></div>
        </div>
        <Tabs id="cardetail" value={tab} onChange={setTab} options={[{ value: 'diagnostics', label: damaged ? `Damage & repair (${Math.round(performanceImpact(damageOf(own)).conditionPct)}%)` : 'Damage & repair' }, { value: 'engine', label: 'Engine bay (3D)' }, { value: 'upgrades', label: 'R&D / upgrades' }, { value: 'livery', label: 'Skins & colourways' }]} />
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} variants={swap} initial="hidden" animate="show" exit="exit" style={{ marginTop: 16 }}>
          {tab === 'diagnostics' ? <CarDiagnostics own={own} def={def} /> : tab === 'engine' ? <EngineBay own={own} def={def} /> : tab === 'upgrades' ? <Upgrades own={own} def={def} /> : <Livery own={own} def={def} />}
        </motion.div>
      </AnimatePresence>
    </Card>
  )
}

function Upgrades({ own, def }: { own: OwnedCar; def: CareerCar }) {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const { profile, library, carLibrary } = useApp()
  const idx = STAGES.indexOf(own.stage)
  // v1.5.5: upgrades = power. Stock bhp from the scanned AC car (ui_car.json), the field-wide restrictor ladder from stageSpec.ts
  const acFolder = acIdOf(st, def, own)
  const stockBhp = carLibrary.cars.find((c) => c.sim === 'ac' && c.id.toLowerCase() === acFolder?.toLowerCase())?.bhp ?? null
  const rally = isRallySeries(def.series)
  const ac = def.sims.find((m) => m.sim === 'ac')
  const setup = stageSetup(def, own.stage, null, library.entries, profile.level === 'casual')
  const season = st.seasons.find((s) => !s.done && s.carUid === own.uid)
  const [installing, setInstalling] = useState<string | null>(null)
  return (
    <div>
      {installing && <div style={{ marginBottom: 12 }}><InstallProgress label={`Fitting ${installing} kit to the ${def.name}`} onDone={() => { const s = installing; setInstalling(null); act((x) => upgradeCar(x, own.uid, def), { celebrate: { kind: 'purchase', title: `${s} upgrade`, sub: def.name }, say: `${s} kit fitted. More power, and the AI field runs the same spec.` }) }} /></div>}
      <div className="eyebrow" style={{ marginBottom: 8 }}>R&D tree — Street → Stage 1 → Stage 2 → Race</div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        {STAGES.map((s, i) => {
          const done = i <= idx
          const next = i === idx + 1
          const cost = upgradeCost(def, s)
          const variant = ac?.variants?.[s]
          const ss = stageSpecFor(st, s, (ac ? idForStage(ac, s) : acFolder) ?? '')
          const pw = stagePower(stockBhp, s, { variantUsed: ss.variantUsed })
          return (
            <motion.div key={s} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
              style={{ padding: 14, borderRadius: 14, border: `1px solid ${done ? 'var(--green)' : next ? 'var(--accent)' : 'var(--line)'}`, background: done ? 'rgba(53,242,154,0.06)' : 'rgba(255,255,255,0.02)' }}>
              <div className="row spread"><b>{STAGE_LABEL[s]}</b>{done ? <Check size={15} color="var(--green)" /> : <span className="mono" style={{ fontSize: 12 }}>{fmtCr(cost)}</span>}</div>
              <div style={{ display: 'grid', gap: 6, marginTop: 10 }}>
                <Effect real={false}>Enters tier {STAGE_EVENT_TIER[s]} events</Effect>
                <Effect real>{ss.variantUsed ? 'Power from the stage car folder' : <>Power {pw.bhp ? <b data-testid={`stage-bhp-${s}`}>{pw.bhp} bhp</b> : 'stock'} · RESTRICTOR {pw.restrictorPct}%{i > 0 && pw.gainVsPrevPct > 0 ? ` (+${pw.gainVsPrevPct}%)` : ''}</>}</Effect>
                <Effect real>AI cars run the same spec (same restrictor{ss.variantUsed ? ' / stage folder' : ''}). AI strength unchanged</Effect>
                {variant ? <Effect real>Drive the stock {variant} variant</Effect> : null}
                <Effect real>Setup: {rally ? STAGE_SETUP_FOCUS[s].rally : STAGE_SETUP_FOCUS[s].circuit}</Effect>
              </div>
              {next && <button className="btn primary sm" style={{ marginTop: 12, width: '100%', justifyContent: 'center' }} onClick={() => ask({ title: `${def.name} → ${STAGE_LABEL[s]}`, price: cost, balance: st.credits, detail: `More power: ${stagePower(stockBhp, s).bhp ? `≈${stagePower(stockBhp, s).bhp} bhp` : `RESTRICTOR ${stagePower(stockBhp, s).restrictorPct}%`} in Assetto Corsa, higher event tiers and more setup advice. Every AI car runs the same spec; AI strength is not raised.`, onConfirm: () => setInstalling(STAGE_LABEL[s]) })} disabled={st.credits < cost || !!installing}><ArrowUpCircle size={13} /> Upgrade</button>}
            </motion.div>
          )
        })}
      </div>
      <PaddleConversion own={own} def={def} />
      <div className="dim" style={{ fontSize: 11.5, marginTop: 10 }}>Upgrades add power through Assetto Corsa's own RESTRICTOR in race.ini: Street 12% → Stage 1 8% → Stage 2 4% → Stage 3 0% (full engine). The same restrictor goes on every AI car, so the whole grid moves up together; AI skill never changes with upgrades. Car physics files are never edited.</div>
      <div style={{ marginTop: 16 }}>
        <CardHead icon={<Gauge size={16} />} title={`Setup advice unlocked at ${STAGE_LABEL[own.stage]}`} right={<span className="dim" style={{ fontSize: 11 }}>{setup.locked} more item{setup.locked === 1 ? '' : 's'} unlock with upgrades</span>} />
        {setup.items.map((r) => <div key={r.system + r.title} style={{ padding: '6px 0', borderTop: '1px solid var(--line)', fontSize: 13 }}><b>{r.title}</b> — {r.direction}<div className="dim" style={{ fontSize: 11.5 }}>{r.reason}</div></div>)}
        {!setup.items.length && <div className="dim" style={{ fontSize: 12.5 }}>Stock setup at this stage.</div>}
        <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>{setup.caveat}</div>
      </div>
      {ac && <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>AC car to drive at this stage: <span className="mono">{idForStage(ac, own.stage)}</span></div>}
      <div className="row" style={{ marginTop: 14, gap: 8 }}>
        <button className="btn sm" disabled={!!sellBlocker(st, own.uid)} title={sellBlocker(st, own.uid) ?? ''} onClick={() => useCtxSell(own, def, st.credits, ask, act)}>Sell car · {fmtCr(sellValue(own, def).total)}</button>
      </div>
    </div>
  )
}

function useCtxSell(own: OwnedCar, def: CareerCar, credits: number, ask: ReturnType<typeof useCtx>['ask'], act: ReturnType<typeof useCareer.getState>['act']) {
  const q = sellValue(own, def)
  ask({ title: `Sell ${def.name}`, price: -q.total, balance: credits, cta: 'Sell', detail: `You get ${fmtCr(q.total)}: 50% of the ${fmtCr(q.purchasePrice)} purchase price${q.upgradeValue ? ` + 50% of ${fmtCr(q.upgradesSpent)} upgrades` : ''}.`, onConfirm: () => act((s) => sellCar(s, own.uid, def), { ok: `Sold for ${fmtCr(q.total)}.` }) })
}

function Livery({ own, def }: { own: OwnedCar; def: CareerCar }) {
  const { st, act } = useCareer()
  const { ask } = useCtx()
  const [preview, setPreview] = useState<string | null>(own.livery)
  const [painting, setPainting] = useState<string | null>(null)
  const media = useCarMedia(acIdOf(st, def, own), null)
  const paint = (id: string, f: (s: typeof st) => typeof st, title: string) => { setPainting(id); setPreview(id); setTimeout(() => { setPainting(null); act(f, { ok: `Colourway ${title} set.` }) }, 300) }
  const [skins, setSkins] = useState<{ id: string; name: string; number?: string }[] | null>(null)
  const acId = st.links[def.id]?.sim === 'ac' ? st.links[def.id].carId : def.sims.find((m) => m.sim === 'ac') ? idForStage(def.sims.find((m) => m.sim === 'ac')!, own.stage) : null
  useEffect(() => { if (acId) api.career.skins(acId).then(setSkins).catch(() => setSkins([])); else setSkins([]) }, [acId])
  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 18 }}>
      <div>
        <CardHead icon={<Paintbrush size={16} />} title="Colourways (text only)" right={<span className="dim" style={{ fontSize: 11 }}>An Apex career label — not written to the sim</span>} />
        <div style={{ borderRadius: 14, overflow: 'hidden', marginBottom: 10 }}>
          <CarPhoto car={def} link={st.links[def.id]} skin={own.activeSkin} width={296} />
        </div>
        <div className="dim" style={{ fontSize: 11.5, marginBottom: 8 }}>The car you see and drive is always a real Assetto Corsa skin (right). A colourway is a named career scheme shown as text on your car card{(painting ?? preview) ? <> — <b style={{ color: 'var(--text)' }}>{LIVERIES.find((l) => l.id === (painting ?? preview))?.name}</b></> : null}.</div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {LIVERIES.map((l) => {
            const ownIt = st.liveries.includes(l.id)
            const price = liveryPrice(st, l.id)
            if (l.unlock && !ownIt) {
              const u = UNLOCKS.find((x) => x.grants === l.id)
              return (
                <div key={l.id} style={{ padding: 8, borderRadius: 10, border: '1px dashed var(--line)', background: 'rgba(255,255,255,0.01)' }} data-narrate={`${l.name}, locked. ${u?.hint ?? ''}`}>
                  <div className="dim" style={{ fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase' }}>Locked</div>
                  <div style={{ fontSize: 11, marginTop: 5, fontWeight: 700 }}>{l.name}</div>
                  <div className="dim" style={{ fontSize: 10 }}>Locked · {u?.hint ?? 'Career unlock'}</div>
                </div>
              )
            }
            return (
              <motion.button key={l.id} whileHover={{ y: -3 }} onMouseEnter={() => setPreview(l.id)} onMouseLeave={() => setPreview(own.livery)} onClick={() => painting ? undefined : ownIt ? paint(l.id, (s) => applyLivery(s, own.uid, l.id), l.name) : ask({ title: `${l.name} livery`, price, balance: st.credits, detail: 'Apex colourway (a text label on your car card), usable on every car you own. The car itself shows your real AC skin.', onConfirm: () => act((s) => applyLivery(buyLivery(s, l.id), own.uid, l.id), { celebrate: { kind: 'purchase', title: l.name, sub: 'Fresh paint' } }) })}
                style={{ padding: 8, borderRadius: 10, border: `1px solid ${own.livery === l.id ? 'var(--accent)' : 'var(--line)'}`, background: 'rgba(255,255,255,0.02)', color: 'inherit', cursor: 'pointer' }} data-narrate={l.name}>
                <div className="row" style={{ gap: 3 }}>{[l.base, l.stripe, l.accent].map((c, k) => <span key={k} style={{ width: 14, height: 14, borderRadius: 3, background: c, border: '1px solid rgba(255,255,255,0.2)' }} />)}</div>
                <div style={{ fontSize: 11, marginTop: 5, fontWeight: 700 }}>{l.name}</div>
                <div className="dim mono" style={{ fontSize: 10 }}>{ownIt ? (own.livery === l.id ? 'On car' : l.unlock ? 'Earned' : 'Owned') : fmtCr(price)}</div>
              </motion.button>
            )
          })}
        </div>
      </div>
      <div>
        <CardHead icon={<Brush size={16} />} title="In-sim skins (Assetto Corsa)" right={<span className="chip green" style={{ fontSize: 10 }}>In-sim</span>} />
        <div className="dim" style={{ fontSize: 12, marginBottom: 8 }}>Read from content/cars/{acId ?? '<car>'}/skins. Unlocking ({fmtCr(SKIN_UNLOCK_PRICE)}) makes it your event skin — Launch in AC puts you in it automatically.</div>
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

/** v1.5.34 garage door styles: pick the animated door, see what unlocks the rest, replay the shutter. */
function GarageDoorPicker({ onReplay }: { onReplay: () => void }) {
  const { st, act } = useCareer()
  const styles = doorStyles(st)
  return (
    <Card style={{ padding: 18, marginTop: 16 }} data-testid="garage-door-picker">
      <CardHead icon={<ArrowUpCircle size={16} />} title="Garage door" right={<button className="btn sm" data-testid="garage-door-replay" onClick={onReplay}>Replay door</button>} />
      <div className="dim" style={{ fontSize: 12.5, marginBottom: 10 }}>The door that rolls up on your garage and when you move premises. Win races, earn titles and move up a tier to unlock more.</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 10 }}>
        {styles.map((d) => (
          <div key={d.id} data-testid={`door-${d.id}`} data-locked={!d.unlocked} data-active={d.active} style={{ border: `1px solid ${d.active ? 'var(--accent)' : 'var(--line)'}`, borderRadius: 12, padding: 10, display: 'grid', gap: 6 }}>
            <div aria-hidden style={{ position: 'relative', height: 62, borderRadius: 8, overflow: 'hidden', background: d.face, filter: d.unlocked ? undefined : 'grayscale(1) brightness(0.5)' }}><GarageDoorFace door={d} rail={8} /></div>
            <b style={{ fontSize: 12.5 }}>{d.name}</b>
            <div className="dim" style={{ fontSize: 11 }}>{d.unlocked ? d.blurb : `Locked · ${d.hint}`}</div>
            {d.active ? <span className="chip green"><Check size={11} /> On your garage</span>
              : <button className="btn sm" disabled={!d.unlocked} title={d.unlocked ? undefined : d.hint} data-testid={`door-pick-${d.id}`} onClick={() => { if (act((s) => setGarageDoor(s, d.id), { ok: `${d.name} fitted to your garage.` })) { playSfxEvent('garage.door'); onReplay() } }}>{d.unlocked ? 'Fit this door' : 'Locked'}</button>}
          </div>
        ))}
      
      {(() => {
        const activeOwn = st.cars.find((c) => c.uid === st.activeCar) ?? st.cars[0]
        if (!activeOwn) return null
        return (
          <Card hover={false} style={{ padding: 18, marginTop: 14 }}>
            <details>
              <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13.5 }}>Car Setup Editor (writes apex_career.ini on launch)</summary>
              <div style={{ marginTop: 12 }}>
                <GarageSetup own={activeOwn} />
              </div>
            </details>
          </Card>
        )
      })()}
</div>
    </Card>
  )
}
