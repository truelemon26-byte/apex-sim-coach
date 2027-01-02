import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ExternalLink, Link2, RefreshCw, Upload } from 'lucide-react'
import { useState } from 'react'
import {
  sellBlocker, sellCar, sellValue, STAGE_LABEL, seriesGate,
  GRADE_LABEL, CIRCUIT_ONLY_LABEL, RESTRICTED_LABEL, restrictedClassOf, buyCar, freeRoamDiscountFor, carBayCheck, flaggedFor, fmtCr, mappingRows, validateModList, stockCarClass, RACING_CLASS_META, carPerfIndex, nonProClassFromPi,
  type CareerCar, type MapStatus } from '@shared/career'
import { Card, CardHead, swap } from '../../components/ui'
import { BrandHero, BRAND_HERO_GRID, DealerBrandHeading } from '../../components/career/BrandHero'
import { DEALER_BRANDS, carsForBrand, eraBandOf, DEALER_CATEGORY_LABEL } from '@shared/career'
import { CarPhoto } from '../../components/career/media'
import { gmcSierraDealer } from '@shared/career/gmcSierra'
import { CarBioPanel } from '../../components/career/CarBio'
import { Credits } from '../../components/career/parts'
import { useCareer } from '../../lib/career'
import { kartGoverningBody } from '@shared/career/kartGoverningBody'
import { useApp } from '../../lib/store'
import { useCtx } from './ctx'
import { TryoutLock } from './Tryout'
import { tryoutPending } from '@shared/career'

const STATUS: Record<MapStatus, { label: string; tone: string }> = {
  installed: { label: 'Installed', tone: 'green' }, 'linked-mod': { label: 'Linked', tone: 'green' }, 'stock-not-scanned': { label: 'Stock · not scanned', tone: 'cyan' },
  'stock-missing': { label: 'Not found in scan', tone: 'amber' }, 'dlc-missing': { label: 'Paid DLC · not found', tone: 'amber' }, 'other-sim': { label: 'Other sim', tone: '' }, 'needs-mod': { label: 'Needs mod', tone: 'red' }
}

type ScannedAcCar = ReturnType<typeof useApp.getState>['carLibrary']['cars'][number]

/** Manual "Link car" picker: a search box on top filters the installed AC cars by name, brand or folder id as you type. */
export function filterLinkCars<T extends { id: string; name: string; brand?: string }>(cars: T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return cars
  return cars.filter((k) => { const hay = `${k.name} ${k.brand ?? ''} ${k.id}`.toLowerCase(); return words.every((w) => hay.includes(w)) })
}

function LinkCarPicker({ cars, onPick, onClose }: { cars: ScannedAcCar[]; onPick: (car: ScannedAcCar) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const shown = filterLinkCars(cars, query)
  const current = Math.min(active, Math.max(0, shown.length - 1))
  return (
    <div style={{ marginTop: 8 }} data-testid="dealer-link-picker">
      <input className="input" data-testid="dealer-link-search" placeholder="Type to filter installed cars…" aria-label="Filter installed AC cars" autoFocus value={query}
        onChange={(e) => { setQuery(e.target.value); setActive(0) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(Math.min(current + 1, shown.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(Math.max(current - 1, 0)) }
          else if (e.key === 'Enter') { e.preventDefault(); if (shown[current]) onPick(shown[current]) }
          else if (e.key === 'Escape') { e.preventDefault(); onClose() }
        }} />
      <div role="listbox" aria-label="Installed AC cars" style={{ maxHeight: 220, overflowY: 'auto', marginTop: 4, border: '1px solid var(--border, #2a2f3a)', borderRadius: 6 }}>
        {shown.map((k, i) => (
          <div key={k.id} role="option" aria-selected={i === current} data-testid="dealer-link-option" onMouseEnter={() => setActive(i)} onClick={() => onPick(k)}
            style={{ padding: '6px 10px', cursor: 'pointer', fontSize: 12.5, background: i === current ? 'rgba(255,255,255,0.08)' : undefined }}>
            {k.name} ({k.id}){k.isMod ? ' · mod' : ''}
          </div>
        ))}
        {!shown.length && <div className="dim" style={{ padding: '6px 10px', fontSize: 12.5 }}>No installed car matches “{query}”.</div>}
      </div>
    </div>
  )
}

export function Dealer() {
  const { st, act, cars, save, launchTestDrive } = useCareer()
  const { ask, go } = useCtx()
  const { carLibrary, refreshCars, carScanning } = useApp()
  const [manufacturer, setManufacturer] = useState('all')
  const [linking, setLinking] = useState<string | null>(null)
  const [importText, setImportText] = useState<string | null>(null)
  const all = cars()
  // v1.4.2: career mode is Assetto Corsa only — AMS2 and other mappings are hidden here
  const ownedSims = ['ac' as const]
  const acScanned = carLibrary.cars.filter((c) => c.sim === 'ac' && c.source === 'scanned')
  const brandDef = manufacturer === 'all' ? undefined : DEALER_BRANDS.find((b) => b.brand === manufacturer)
  const [category, setCategory] = useState<string>('all')
  const [era, setEra] = useState<string>('all')
  const [sort, setSort] = useState<'price' | 'era' | 'name' | 'class'>('price')
  const shop = all.filter((c) => !c.dealerHidden)
  const scoped = manufacturer === 'all' ? shop : carsForBrand(shop, manufacturer)
  const categories = [...new Set(scoped.map((c) => c.category).filter(Boolean))] as string[]
  const eras = [...new Set(scoped.map((c) => c.eraBand || eraBandOf(c)))]
  const ERA_ORDER = ['1950s', '1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s', 'Era not stated']
  const racingClass = (c: CareerCar) => (c.category === 'road' || c.category === 'luxury' ? nonProClassFromPi(carPerfIndex(c, null)) : stockCarClass(c, null))
  const filtered = scoped.filter((c) => (category === 'all' || c.category === category) && (era === 'all' || (c.eraBand || eraBandOf(c)) === era))
  const list = [...filtered].sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name)
    : sort === 'era' ? ERA_ORDER.indexOf(a.eraBand || eraBandOf(a)) - ERA_ORDER.indexOf(b.eraBand || eraBandOf(b)) || a.price - b.price
    : sort === 'class' ? racingClass(a).localeCompare(racingClass(b)) || a.price - b.price
    : a.price - b.price || a.name.localeCompare(b.name))
  // v1.5.34: the same bay check buyCar() runs (garageCapacity.ts), so a bought extra bay is usable here immediately
  const bay = carBayCheck(st)
  const slotsFree = bay.cap?.free ?? 0

  const buy = (c: CareerCar) => ask({ title: c.name, price: c.price, balance: st.credits,
    detail: <>{RACING_CLASS_META[stockCarClass(c, null)].label} · {c.grade ? `${GRADE_LABEL[c.grade]} · ` : `Tier ${c.tier} · `}{c.era}.{c.grade ? ' S-class cars only race other S-class cars.' : ''} {c.rec?.stock === false || (!c.sims.length && !c.rec) ? 'Remember: this car needs a mod installed in Assetto Corsa to race it.' : ''} Takes one of your {slotsFree} free bay{slotsFree === 1 ? '' : 's'}.</>,
    onConfirm: () => { if (act((s) => buyCar(s, c), { celebrate: { kind: 'car', title: c.name, sub: 'Delivered to your garage', carId: c.id }, say: `The ${c.name} is in the garage. Nice choice.` })) setTimeout(() => go('garage'), 1500) } })

  return (
    <div>
      {tryoutPending(st) && <div style={{ marginBottom: 14 }}><TryoutLock what="The dealership is" /></div>}
      <Card hover={false} style={{ padding: 18 }}>
        {manufacturer !== 'all' && <button type="button" className="btn sm" data-testid="dealer-back" onClick={() => { setManufacturer('all'); setCategory('all'); setEra('all') }} style={{ marginBottom: 14 }}>← Back to all brands</button>}
        <div className="row spread" style={{ gap: 12, alignItems: 'center' }}>
          <div>
            <div className="eyebrow">Dealership</div>
            <DealerBrandHeading label={manufacturer === 'all' ? 'Cars for sale' : manufacturer} brandId={brandDef?.id} career={st} />
          </div>
          <Credits value={st.credits} />
        </div>
        {manufacturer === "all" && <>
        <div data-testid="dealer-brand-heroes" style={{ ...BRAND_HERO_GRID, marginTop: 14 }}>
          {DEALER_BRANDS.map((b, i) => {
            const count = carsForBrand(all.filter((c) => !c.dealerHidden), b.brand).length
            return <BrandHero key={b.id} id={b.id} career={b.id === 'brand-go-karts' ? st : undefined} brand={b.brand} title={b.title} line={`${count} car${count === 1 ? '' : 's'}`} colour={b.colour} locked={false} selected={manufacturer === b.brand} tall={false} delay={i * 0.02} testid={'dealer-brand-' + b.id} onClick={() => { setManufacturer(b.brand); setCategory('all'); setEra('all') }} />
          })}
        </div>
        </>}
        {manufacturer !== 'all' && <>
        <div className="dealer-filters" data-testid="dealer-filters">
          <label>Manufacturer
            <select className="input" data-testid="dealer-manufacturer" value={manufacturer} onChange={(e) => { setManufacturer(e.target.value); setCategory('all'); setEra('all') }}>
              <option value="all">All</option>
              {DEALER_BRANDS.map((b) => <option key={b.id} value={b.brand}>{b.brand}</option>)}
            </select>
          </label>
          <label>Category / class
            <select className="input" data-testid="dealer-category" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">All</option>
              {categories.map((cat) => <option key={cat} value={cat}>{(DEALER_CATEGORY_LABEL as Record<string, string>)[cat] ?? cat}</option>)}
            </select>
          </label>
          <label>Era
            <select className="input" data-testid="dealer-era" value={era} onChange={(e) => setEra(e.target.value)}>
              <option value="all">All</option>
              {eras.sort((a, b) => ERA_ORDER.indexOf(a) - ERA_ORDER.indexOf(b)).map((band) => <option key={band} value={band}>{band}</option>)}
            </select>
          </label>
          <label>Sort
            <select className="input" data-testid="dealer-sort" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
              <option value="price">Price</option>
              <option value="era">Era</option>
              <option value="name">Name</option>
              <option value="class">Class</option>
            </select>
          </label>
        </div>
        {brandDef?.brand === 'Go Karts' && <div className="dim" data-testid="kart-governing-body" style={{ fontSize: 12, marginTop: 10 }}>Governing body: {kartGoverningBody(st).name}.</div>}
        {!st.garage && <div className="dealer-bays" data-testid="dealer-garage-needed">Buy a garage first. The dealer will not sell a car until you have a bay.</div>}
        {bay.cap && <div className="dealer-bays" data-testid="dealer-bays">{bay.cap.name}: {bay.cap.used} of {bay.cap.capacity} bays used. {bay.cap.free ? `${bay.cap.free} free bay${bay.cap.free === 1 ? '' : 's'} ready for a car.` : bay.cap.canAddBay ? 'No free bay. Buy an extra bay in the Garage.' : 'No free bay. Move up a garage tier in the Garage.'}</div>}
        </>}
      </Card>

        {manufacturer !== 'all' && <>
      <AnimatePresence mode="wait">
        <motion.div key={manufacturer + category + era + sort} variants={swap} initial="hidden" animate="show" exit="exit" className="grid" data-testid="series-cars" data-count={list.length} style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 14, marginTop: 14 }}>
          {!list.length && <div data-testid="series-cars-empty" className="dim" style={{ fontSize: 13 }}>No cars match these filters.</div>}
          {list.map((c) => {
            const rows = mappingRows(c, carLibrary.cars, ownedSims as never, st.links[c.id]).filter((r) => r.sim === 'ac')
            const flagged = c.grade ? [] : flaggedFor(c) // S-class cars are Liam's own installed mods: the loose name match would flag unrelated cars (GR GT3, AMG GT4)
            const owned = st.cars.filter((o) => o.carId === c.id).length
            const afford = st.credits >= c.price
            const newIds = new Set((st.contentNotice?.newCars ?? []).map((x) => x.id))
            const isNew = newIds.size > 0 && (rows.some((r) => r.ids.some((id) => newIds.has(id))) || (!!st.links[c.id] && newIds.has(st.links[c.id].carId)))
            const rc = restrictedClassOf({ name: c.name, id: c.id, class: c.class, series: c.series })
            return (
              <Card key={c.id} style={{ padding: 16 }} data-testid="series-car" data-car={c.id} data-narrate={`${c.name}, ${fmtCr(c.price)}`}>
                <div className="row spread" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15 }}>{c.name}{isNew && <span className="chip cyan" data-testid="dealer-new" style={{ fontSize: 9.5, marginLeft: 6 }}>New</span>}</div>
                    <div className="dim" style={{ fontSize: 11.5 }}><span className="chip" data-testid="dealer-car-class" style={{ fontSize: 10, marginRight: 6 }}>{RACING_CLASS_META[racingClass(c)].label}</span>{c.grade ? <span className="chip amber" data-testid="s-class-chip" style={{ fontSize: 10, marginRight: 6 }}>{(GRADE_LABEL as Record<string, string>)[c.grade]}</span> : `Tier ${c.tier}`} · {c.eraBand || eraBandOf(c)}{c.drivetrain ? ` · ${c.drivetrain}` : ''}</div>
                    {gmcSierraDealer(c.id) && <div style={{ marginTop: 6 }}><span className="chip cyan" data-testid="dealer-drivetrain" style={{ fontSize: 12, fontWeight: 800 }}>{gmcSierraDealer(c.id)!.drivetrainLabel}</span></div>}
                  </div>
                  {(() => { const disc = freeRoamDiscountFor(st, c); return <div style={{ textAlign: 'right' }}><div className="mono" style={{ fontWeight: 900, fontSize: 16 }} data-testid="dealer-price">{fmtCr(disc ? disc.finalPrice : c.price)}</div>{disc && <div className="chip green" data-testid={`dealer-discount-${c.id}`} style={{ fontSize: 10, marginTop: 3 }}>-{disc.pct}% test drive (-{fmtCr(disc.amount)})</div>}</div> })()}
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0' }}><CarPhoto car={c} link={st.links[c.id]} width={296} skin={gmcSierraDealer(c.id)?.skin} /></div>
                <CarBioPanel car={c} link={st.links[c.id]} />
                <div style={{ display: 'grid', gap: 5 }}>
                  {c.specs && (
                    <div data-testid="car-specs" className="mono" style={{ fontSize: 11.5, display: 'flex', gap: 10, flexWrap: 'wrap' }} title={`From the car's own ui_car.json: ${c.specs.raw.bhp}, ${c.specs.raw.torque}, ${c.specs.raw.weight}, ${c.specs.raw.pwratio}`}>
                      <span>{c.specs.bhp} bhp</span><span>{c.specs.torqueNm} Nm</span><span>{c.specs.weightKg} kg</span><span>{c.specs.kgPerBhp} kg/bhp</span>
                    </div>
                  )}
                  {c.credit && (
                    <div data-testid="car-credit" className="row" style={{ gap: 6, fontSize: 11, flexWrap: 'wrap' }}>
                      <span className="dim">Mod by {c.credit.author}{c.credit.version ? ` · v${c.credit.version}` : ''}</span>
                      {c.credit.trademark && <span className="chip" style={{ fontSize: 9.5 }} title={`${c.credit.brand} is a trademark of its owner.`}>{c.credit.brand}</span>}
                    </div>
                  )}
                  {rc && <div className="row" style={{ gap: 6, fontSize: 11.5 }}><span className="chip violet" data-testid="circuit-only" style={{ fontSize: 10 }} title="Races and challenges for this class only use recognised race circuits, including championship street circuits such as Monaco (karts: kart circuits only). Public roads, point-to-point, touge, drift, freeroam and rally maps are never used.">{CIRCUIT_ONLY_LABEL}</span><span className="dim">{RESTRICTED_LABEL[rc]}: recognised race circuits only{rc === 'kart' ? ' (kart circuits)' : ', including championship street circuits such as Monaco'}</span></div>}
                  {rows.map((r, i) => (
                    <div key={i} className="row" style={{ gap: 6, fontSize: 11.5, flexWrap: 'wrap' }}>
                      <span className={`chip ${STATUS[r.status].tone}`} style={{ fontSize: 10 }}>{r.label}: {STATUS[r.status].label}</span>
                      <span className="dim">{r.ownership ?? ''}{r.ids.length ? ` · ${r.ids[0]}` : ''}</span>
                    </div>
                  ))}
                  {c.downloadUrl && <div className="row" style={{ gap: 6, fontSize: 11.5 }}><a href={c.downloadUrl} target="_blank" rel="noreferrer" className="chip cyan" style={{ fontSize: 10 }}><ExternalLink size={10} /> Download</a></div>}
                  {c.rec && (
                    <div className="row" style={{ gap: 6, fontSize: 11.5, flexWrap: 'wrap' }}>
                      {c.rec.csp && <span className="chip violet" style={{ fontSize: 10 }}>Needs CSP</span>}
                      {c.rec.needsDlc && <span className="chip amber" style={{ fontSize: 10 }}>Needs Kunos DLC: {c.rec.needsDlc}</span>}
                      {!c.rec.stock && /assettoworld\.com\/(car|track)\//i.test(c.rec.url) && <a href={c.rec.url} target="_blank" rel="noreferrer" className="chip cyan" style={{ fontSize: 10 }}><ExternalLink size={10} /> Assetto World</a>}
                      {c.rec.author && <span className="dim">by {c.rec.author}</span>}
                    </div>
                  )}
                  {!c.sims.length && !c.rec && <div className="dim" style={{ fontSize: 11.5 }}>{c.modNote}</div>}
                  {flagged.map((f) => <div key={f.url} className="row" style={{ gap: 6, fontSize: 11, color: 'var(--amber)' }}><AlertTriangle size={12} /> Not recommended: “{f.name}” — {f.reason}</div>)}
                </div>
                {linking === c.id && (
                  <LinkCarPicker cars={acScanned} onPick={(x) => { save({ ...st, links: { ...st.links, [c.id]: { sim: 'ac', carId: x.id, name: x.name, source: 'manual' } } }); setLinking(null) }} onClose={() => setLinking(null)} />
                )}
                {(() => {
                  const carGate = seriesGate(st, c.series)
                  const lockedGate = !carGate.open ? carGate : null
                  return (
                <div className="dealer-actions" data-testid="dealer-actions">
                  <button className="btn primary sm" data-testid={`dealer-view-${c.id}`} onClick={() => { (window as unknown as Record<string, unknown>).__apexShowroomCar = c.id; go('garage'); setTimeout(() => window.dispatchEvent(new CustomEvent('apex:open-showroom', { detail: { carId: c.id } })), 200) }} style={{ background: 'linear-gradient(90deg,#ff6041,#de4c24)', borderColor: '#ff6041' }}>View in dealership</button>
                  <button className="btn sm" onClick={() => setLinking(linking === c.id ? null : c.id)} disabled={!acScanned.length} title={acScanned.length ? '' : 'Scan your AC cars first (Cars page)'}><Link2 size={13} /> {st.links[c.id] ? 'Relink' : 'Link car'}</button>
                  {owned > 0 && <span className="chip green" style={{ fontSize: 10 }}>Owned ×{owned}</span>}
                  {!['formula', 'f3', 'f2', 'f1'].includes(c.series) && !owned && <button className="btn sm" data-testid={`dealer-testdrive-${c.id}`} onClick={() => launchTestDrive(c)} title="Test drive on a Free Roam map (3+ clean miles earns 7% off)">Test drive</button>}
                  <button className="btn primary sm" data-testid={`dealer-buy-${c.id}`} disabled={!st.garage || !afford || tryoutPending(st) || slotsFree < 1} onClick={() => buy(c)}>{!afford ? 'Not enough credits' : 'Buy'}</button>
                  {lockedGate && <span className="chip amber dealer-entry" style={{ fontSize: 10 }}>Race entry: {lockedGate.reason ?? 'not eligible yet'}</span>}
                  {(c.needsInstall || (rows.length > 0 && rows.every((r) => r.status !== 'installed' && r.status !== 'linked-mod'))) && <span className="chip amber" style={{ fontSize: 10 }}>Needs install before it can race</span>}
                </div>
                  )
                })()}
              </Card>
            )
          })}
        </motion.div>
      </AnimatePresence>
        </>}

      {/* v1.5.5 sell your cars back to the dealer for 50% of the price */}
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

      <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
        <CardHead title="Mod links & extra lists" />
        <div className="dim" style={{ fontSize: 12.5, lineHeight: 1.55 }}>
          Installed mods are linked automatically when the scanner finds a close name match (or the exact folder the list gives — only 1 entry has one). Anything it can't match stays <i>unknown</i>: use <b>Link car</b> to pick it yourself.
          {' '}{Object.values(st.links).filter((l) => l.auto).length} auto-linked · {Object.values(st.links).filter((l) => !l.auto).length} linked by you · {acScanned.length} AC cars scanned.
        </div>
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <button className="btn sm" onClick={() => refreshCars(true)} disabled={carScanning}><RefreshCw size={13} className={carScanning ? 'spin' : ''} /> Rescan cars</button>
          <button className="btn sm" onClick={() => setImportText(importText == null ? '' : null)}><Upload size={13} /> Import an extra car list (JSON)</button>
        </div>
        {importText != null && (
          <div style={{ marginTop: 10 }}>
            <textarea className="input" rows={5} placeholder='[{"series":"hothatch","tier":1,"carName":"…","acFolderGuess":null,"url":"https://…"}]' value={importText} onChange={(e) => setImportText(e.target.value)} />
            <button className="btn sm primary" style={{ marginTop: 8 }} onClick={() => {
              try { const { entries, errors } = validateModList(JSON.parse(importText)); save({ ...st, modList: [...st.modList, ...entries] }); useCareer.getState().setToast(`Imported ${entries.length} car${entries.length === 1 ? '' : 's'}${errors.length ? ` · ${errors.length} skipped (${errors[0]})` : ''}`, errors.length ? 'info' : 'ok'); setImportText(null); useCareer.getState().relink() }
              catch (e) { useCareer.getState().setToast(`Not valid JSON: ${(e as Error).message}`, 'err') }
            }}>Import</button>
          </div>
        )}
      </Card>
    </div>
  )
}
