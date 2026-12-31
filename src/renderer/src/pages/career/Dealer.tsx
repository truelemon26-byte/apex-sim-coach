import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ExternalLink, Link2 } from 'lucide-react'
import { useState } from 'react'
import {
  GRADE_LABEL, CIRCUIT_ONLY_LABEL, RESTRICTED_LABEL, restrictedClassOf, buyCar, carBayCheck, flaggedFor, fmtCr, mappingRows, seriesGate,
  type CareerCar, type MapStatus
} from '@shared/career'
import { Card, swap } from '../../components/ui'
import { BrandHero, BRAND_HERO_GRID } from '../../components/career/BrandHero'
import { carBrand, carsForBrand, carsWithoutBrand, dealerHeroes } from '@shared/career'
import { sellBlocker, sellCar, sellValue, STAGE_LABEL } from '@shared/career'
import { CardHead } from '../../components/ui'
import { CarPhoto } from '../../components/career/media'
import { CarBioPanel } from '../../components/career/CarBio'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { useCtx } from './ctx'
import { TryoutLock } from './Tryout'
import { tryoutPending } from '@shared/career'
import { CLASS_LABEL } from '@shared/cars'

const STATUS: Record<MapStatus, { label: string; tone: string }> = {
  installed: { label: 'Installed', tone: 'green' }, 'linked-mod': { label: 'Linked', tone: 'green' }, 'stock-not-scanned': { label: 'Stock · not scanned', tone: 'cyan' },
  'stock-missing': { label: 'Not found in scan', tone: 'amber' }, 'dlc-missing': { label: 'Paid DLC · not found', tone: 'amber' }, 'other-sim': { label: 'Other sim', tone: '' }, 'needs-mod': { label: 'Needs mod', tone: 'red' }
}

function dealerCar(car: CareerCar, links: Record<string, { sim: string; carId: string }>, scanned: { id: string; brand?: string }[]) {
  const link = links[car.id]
  const linked = link?.sim === 'ac' ? scanned.find((row) => row.id.toLowerCase() === link.carId.toLowerCase()) : undefined
  const folders = car.sims.flatMap((sim) => sim.sim === 'ac' ? sim.ids : []).map((id) => id.toLowerCase())
  const stock = scanned.find((row) => folders.includes(row.id.toLowerCase()))
  return { ...car, brand: linked?.brand || stock?.brand || car.brand || car.credit?.brand }
}

export function Dealer() {
  const { st, act, cars, save } = useCareer()
  const { ask, go } = useCtx()
  const { carLibrary } = useApp()
  const [openBrand, setOpenBrand] = useState<string | null>(null)
  const [linking, setLinking] = useState<string | null>(null)
  const all = cars().map((car) => dealerCar(car, st.links, carLibrary.cars))
  const unassigned = openBrand === 'unassigned'
  const brandDef = openBrand && !unassigned ? dealerHeroes(all).find((b) => b.id === openBrand) : undefined
  const list = unassigned
    ? [...carsWithoutBrand(all)].sort((a, b) => a.tier - b.tier || a.price - b.price)
    : brandDef ? [...carsForBrand(all, brandDef.brand)].sort((a, b) => a.tier - b.tier || a.price - b.price) : []
  const listingTitle = unassigned ? 'No manufacturer in the car data' : brandDef?.title
  const listingColour = unassigned ? '#94a3b8' : brandDef?.colour
  const ownedSims = ['ac' as const]
  const acScanned = carLibrary.cars.filter((c) => c.sim === 'ac' && c.source === 'scanned')
  const bay = carBayCheck(st)
  const slotsFree = bay.cap?.free ?? 0

  const buy = (c: CareerCar) => ask({ title: c.name, price: c.price, balance: st.credits,
    detail: <>{c.grade ? `${GRADE_LABEL[c.grade]} · ` : `Tier ${c.tier} · `}{c.era}.{c.grade ? ' S-class cars only race other S-class cars.' : ''} {c.rec?.stock === false || (!c.sims.length && !c.rec) ? 'Remember: this car needs a mod installed in Assetto Corsa to race it.' : ''} Takes one of your {slotsFree} free bay{slotsFree === 1 ? '' : 's'}.</>,
    onConfirm: () => { if (act((s) => buyCar(s, c), { celebrate: { kind: 'car', title: c.name, sub: 'Delivered to your garage', carId: c.id }, say: `The ${c.name} is in the garage. Nice choice.` })) setTimeout(() => go('garage'), 1500) } })

  return (
    <div data-testid="dealer-page">
      {tryoutPending(st) && <div style={{ marginBottom: 14 }}><TryoutLock what="The dealership is" /></div>}
      {!brandDef && !unassigned && <>
        <div data-testid="dealer-brand-heroes" style={BRAND_HERO_GRID}>
        {dealerHeroes(all).map((b, i) => {
          const count = carsForBrand(all, b.brand).length
          return <BrandHero key={b.id} id={b.id} brand={b.brand} title={b.title} line={`${count} car${count === 1 ? '' : 's'}`} colour={b.colour} locked={false} selected={false} tall={false} glass delay={i * 0.02} testid={'dealer-brand-' + b.id} onClick={() => setOpenBrand(b.id)} />
        })}
        </div>
        {carsWithoutBrand(all).length > 0 && <button className="btn sm" data-testid="dealer-unassigned" style={{ marginTop: 16 }} onClick={() => setOpenBrand('unassigned')}>Cars with no manufacturer in their data · {carsWithoutBrand(all).length}</button>}
        <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="dealer-sell">
          <CardHead title="Sell a car" right={<span className="dim" style={{ fontSize: 11 }}>The dealer pays 50% of the purchase price (and 50% of upgrades)</span>} />
          {!st.cars.length && <div className="dim" style={{ fontSize: 12.5 }}>You don't own a car yet.</div>}
          {st.cars.map((o) => {
            const d = all.find((c) => c.id === o.carId)
            if (!d) return null
            const q = sellValue(o, d)
            const why = sellBlocker(st, o.uid)
            const last = st.cars.length === 1
            return (
              <div key={o.uid} className="row spread" style={{ fontSize: 13, padding: '8px 0', borderTop: '1px solid var(--line)' }}>
                <div><b>{d.name}</b> <span className="chip" style={{ fontSize: 10 }}>{STAGE_LABEL[o.stage]}</span>
                  <div className="dim" style={{ fontSize: 11.5 }}>Paid {fmtCr(q.purchasePrice)}{q.upgradesSpent ? ` + ${fmtCr(q.upgradesSpent)} upgrades` : ''} · dealer offer <b className="mono">{fmtCr(q.total)}</b>{why ? ` · ${why}` : ''}</div></div>
                <button className="btn sm" data-testid={`dealer-sell-${o.uid}`} disabled={!!why} title={why ?? ''} onClick={() => ask({ title: `Sell ${d.name}`, price: -q.total, balance: st.credits, cta: 'Sell', detail: <>The dealer pays <b>{fmtCr(q.total)}</b>: 50% of the {fmtCr(q.purchasePrice)} purchase price ({fmtCr(q.carValue)}){q.upgradeValue ? <> + 50% of {fmtCr(q.upgradesSpent)} upgrades ({fmtCr(q.upgradeValue)})</> : null}. The car leaves your garage{o.uid === st.activeCar && !last ? ' and your next car becomes the active one' : ''}.{last ? ' It is your only car: you will need to buy another before your next event.' : ''}</>, onConfirm: () => act((s) => sellCar(s, o.uid, d), { ok: `Sold the ${d.name} for ${fmtCr(q.total)}.` }) })}>Sell · {fmtCr(q.total)}</button>
              </div>
            )
          })}
        </Card>
      </>}
      {(brandDef || unassigned) && <>
        <div className="row" style={{ gap: 10, marginBottom: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn sm" data-testid="dealer-back" onClick={() => setOpenBrand(null)}>Back to brands</button>
          <h2 style={{ margin: 0, fontSize: 24, color: listingColour }}>{listingTitle}</h2>
          <span className="dim" style={{ fontSize: 13 }}>{list.length} car{list.length === 1 ? '' : 's'}</span>
        </div>
        {!st.garage && <div className="chip red" style={{ marginBottom: 10 }}>Buy a garage first — dealers won't sell to you without a bay.</div>}
        <AnimatePresence mode="wait">
          <motion.div key={openBrand} variants={swap} initial="hidden" animate="show" exit="exit" className="grid" data-testid="series-cars" data-count={list.length} style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))', gap: 14 }}>
            {!list.length && <div data-testid="series-cars-empty" className="dim" style={{ fontSize: 13 }}>No cars are listed for {listingTitle}.</div>}
            {list.map((c) => {
              const rows = mappingRows(c, carLibrary.cars, ownedSims as never, st.links[c.id]).filter((r) => r.sim === 'ac')
              const flagged = c.grade ? [] : flaggedFor(c)
              const owned = st.cars.filter((o) => o.carId === c.id).length
              const afford = st.credits >= c.price
              const rc = restrictedClassOf({ name: c.name, id: c.id, class: c.class, series: c.series })
              const maker = carBrand(c)
              return (
                <Card key={c.id} style={{ padding: 16 }} data-testid="series-car" data-car={c.id} data-narrate={`${c.name}, ${fmtCr(c.price)}`}>
                  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
                    <CarPhoto car={c} link={st.links[c.id]} width="100%" height={188} fit="contain" />
                  </div>
                  <div className="row spread" style={{ alignItems: 'flex-start', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 800, fontSize: 16 }}>{c.name}</div>
                      <div className="dim" style={{ fontSize: 12, marginTop: 3 }}>{maker ?? 'Manufacturer not named'} · {c.era}</div>
                    </div>
                    <div className="mono" style={{ fontWeight: 900, fontSize: 16, flex: 'none' }}>{fmtCr(c.price)}</div>
                  </div>
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 8, fontSize: 12 }}>
                    {c.specs && <span className="chip" data-testid="car-specs">{c.specs.bhp} bhp</span>}
                    {c.drivetrain && <span className="chip">{c.drivetrain}</span>}
                    <span className="chip">{c.grade ? GRADE_LABEL[c.grade] : CLASS_LABEL[c.class] ?? c.class}</span>
                  </div>
                  <CarBioPanel car={c} link={st.links[c.id]} />
                  <div style={{ display: 'grid', gap: 5, marginTop: 8 }}>
                    {rc && <div className="row" style={{ gap: 6, fontSize: 11.5 }}><span className="chip violet" data-testid="circuit-only" style={{ fontSize: 10 }} title="Races and challenges for this class only use recognised race circuits, including championship street circuits such as Monaco (karts: kart circuits only). Public roads, point-to-point, touge, drift, freeroam and rally maps are never used.">{CIRCUIT_ONLY_LABEL}</span><span className="dim">{RESTRICTED_LABEL[rc]}</span></div>}
                    {rows.map((r, i) => (
                      <div key={i} className="row" style={{ gap: 6, fontSize: 11.5, flexWrap: 'wrap' }}>
                        <span className={`chip ${STATUS[r.status].tone}`} style={{ fontSize: 10 }}>{r.label}: {STATUS[r.status].label}</span>
                        <span className="dim">{r.ownership ?? ''}{r.ids.length ? ` · ${r.ids[0]}` : ''}</span>
                      </div>
                    ))}
                    {c.rec && (
                      <div className="row" style={{ gap: 6, fontSize: 11.5, flexWrap: 'wrap' }}>
                        {c.rec.csp && <span className="chip violet" style={{ fontSize: 10 }}>Needs CSP</span>}
                        {c.rec.needsDlc && <span className="chip amber" style={{ fontSize: 10 }}>Needs Kunos DLC: {c.rec.needsDlc}</span>}
                        {!c.rec.stock && /assettoworld\.com\/(car|track)\//i.test(c.rec.url) && <a href={c.rec.url} target="_blank" rel="noreferrer" className="chip cyan" style={{ fontSize: 10 }}><ExternalLink size={10} /> Assetto World</a>}
                      </div>
                    )}
                    {flagged.map((f) => <div key={f.url} className="row" style={{ gap: 6, fontSize: 11, color: 'var(--amber)' }}><AlertTriangle size={12} /> Not recommended: “{f.name}” — {f.reason}</div>)}
                  </div>
                  {linking === c.id && (
                    <select className="input" style={{ marginTop: 8 }} defaultValue="" onChange={(e) => { const x = acScanned.find((k) => k.id === e.target.value); if (x) save({ ...st, links: { ...st.links, [c.id]: { sim: 'ac', carId: x.id, name: x.name, source: 'manual' } } }); setLinking(null) }}>
                      <option value="" disabled>Pick the installed AC car to use…</option>
                      {acScanned.map((k) => <option key={k.id} value={k.id}>{k.name} ({k.id}){k.isMod ? ' · mod' : ''}</option>)}
                    </select>
                  )}
                  {(() => {
                    const carGate = seriesGate(st, c.series)
                    return (
                      <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                        <button className="btn primary sm" data-testid={`dealer-view-${c.id}`} onClick={() => { (window as unknown as Record<string, unknown>).__apexShowroomCar = c.id; go('garage'); setTimeout(() => window.dispatchEvent(new CustomEvent('apex:open-showroom', { detail: { carId: c.id } })), 200) }} style={{ background: 'linear-gradient(90deg,#ff6041,#de4c24)', borderColor: '#ff6041' }}>View in dealership</button>
                        <button className="btn sm" onClick={() => setLinking(linking === c.id ? null : c.id)} disabled={!acScanned.length} title={acScanned.length ? '' : 'Scan your AC cars first (Cars page)'}><Link2 size={13} /> {st.links[c.id] ? 'Relink' : 'Link car'}</button>
                        {owned > 0 && <span className="chip green" style={{ fontSize: 10 }}>Owned ×{owned}</span>}
                        <button className="btn primary sm" data-testid={`dealer-buy-${c.id}`} disabled={!st.garage || !afford || tryoutPending(st) || slotsFree < 1} onClick={() => buy(c)}>{!afford ? 'Not enough credits' : 'Buy'}</button>
                        {!carGate.open && <span className="chip amber" style={{ fontSize: 10 }}>Race entry: {carGate.reason ?? 'not eligible yet'}</span>}
                      </div>
                    )
                  })()}
                </Card>
              )
            })}
          </motion.div>
        </AnimatePresence>
      </>}
    </div>
  )
}
