import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ExternalLink, Flag, Link2, Lock, Pencil, RefreshCw, ShoppingCart, Trophy, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  sellBlocker, sellCar, sellValue, STAGE_LABEL, standings,
  SERIES, GRADE_LABEL, CIRCUIT_ONLY_LABEL, RESTRICTED_LABEL, restrictedClassOf, buildPool, buyCar, carBayCheck, flaggedFor, fmtCr, licenceById, makerClubById, mappingRows, seriesBoard, seriesGate, validateModList, stockCarClass, RACING_CLASS_META,
  type CareerCar, type MapStatus, type SeriesId, AREA_LABEL, countryLabel, recTrackCountries, type Area } from '@shared/career'
import { Card, CardHead, swap } from '../../components/ui'
import { BrandHero, BRAND_HERO_GRID } from '../../components/career/BrandHero'
import { DEALER_BRANDS, carsForBrand, dealerBrandById, eraBandOf } from '@shared/career'
import { CarPhoto, NoImageTile, TrackPhoto } from '../../components/career/media'
import { CarBioPanel } from '../../components/career/CarBio'
import { Credits } from '../../components/career/parts'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { useCtx } from './ctx'
import { TryoutLock } from './Tryout'
import { tryoutPending } from '@shared/career'

const STATUS: Record<MapStatus, { label: string; tone: string }> = {
  installed: { label: 'Installed', tone: 'green' }, 'linked-mod': { label: 'Linked', tone: 'green' }, 'stock-not-scanned': { label: 'Stock · not scanned', tone: 'cyan' },
  'stock-missing': { label: 'Not found in scan', tone: 'amber' }, 'dlc-missing': { label: 'Paid DLC · not found', tone: 'amber' }, 'other-sim': { label: 'Other sim', tone: '' }, 'needs-mod': { label: 'Needs mod', tone: 'red' }
}

export function Dealer() {
  const { st, act, cars, save } = useCareer()
  const { ask, go } = useCtx()
  const { carLibrary, profile, library, refreshCars, carScanning } = useApp()
  const [series, setSeries] = useState<SeriesId>('hothatch')
  const [openBrand, setOpenBrand] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [linking, setLinking] = useState<string | null>(null)
  const [trackRegion, setTrackRegion] = useState<'all' | Area>('all')
  const [trackCountry, setTrackCountry] = useState<string>('all')
  const [importText, setImportText] = useState<string | null>(null)
  const all = cars()
  const sDef = SERIES.find((s) => s.id === series)!
  const name = st.seriesNames[series] ?? sDef.name
  // v1.4.2: career mode is Assetto Corsa only — AMS2 and other mappings are hidden here
  const ownedSims = ['ac' as const]
  const acScanned = carLibrary.cars.filter((c) => c.sim === 'ac' && c.source === 'scanned')
  const pool = useMemo(() => buildPool(library.entries, st.trackTypes, st.lengthOverrides ?? {}, st.freeRoam?.marks), [library.entries, st.trackTypes, st.lengthOverrides, st.freeRoam])
  const board = seriesBoard(series, pool, all)
  const brandDef = openBrand ? dealerBrandById(openBrand) : undefined
  const [category, setCategory] = useState<string>('all')
  const [era, setEra] = useState<string>('all')
  const [eraSort, setEraSort] = useState(false)
  const brandCars = brandDef ? carsForBrand(all.filter((c) => !c.dealerHidden), brandDef.brand) : []
  const categories = [...new Set(brandCars.map((c) => c.category).filter(Boolean))] as string[]
  const eras = [...new Set(brandCars.map((c) => c.eraBand || eraBandOf(c)))]
  const ERA_ORDER = ['1950s', '1960s', '1970s', '1980s', '1990s', '2000s', '2010s', '2020s', 'Era not stated']
  const filtered = brandCars.filter((c) => (category === 'all' || c.category === category) && (era === 'all' || (c.eraBand || eraBandOf(c)) === era))
  const list = [...filtered].sort((a, b) => eraSort
    ? ERA_ORDER.indexOf(a.eraBand || eraBandOf(a)) - ERA_ORDER.indexOf(b.eraBand || eraBandOf(b)) || a.price - b.price
    : a.tier - b.tier || a.price - b.price)
  const recTracks = board.tracks
  const trackAreas = useMemo(() => [...new Set(recTracks.map((t) => t.rec.region).filter((x): x is Area => Boolean(x)))], [recTracks])
  const trackCountryList = useMemo(() => recTrackCountries(trackRegion === 'all' ? recTracks : recTracks.filter((t) => t.rec.region === trackRegion)), [recTracks, trackRegion])
  const shownTracks = useMemo(() => recTracks.filter((t) => (trackRegion === 'all' || t.rec.region === trackRegion) && (trackCountry === 'all' || t.rec.country === trackCountry)), [recTracks, trackRegion, trackCountry])
  const club = makerClubById(series)
  const ownedEligible = st.cars.filter((o) => list.some((c) => c.id === o.carId))
  const seriesSeasons = st.seasons.filter((s) => s.series === series)
  const tableSeason = seriesSeasons.find((s) => !s.done) ?? seriesSeasons[seriesSeasons.length - 1]
  const openSeason = seriesSeasons.find((s) => !s.done)
  // v1.5.34: the same bay check buyCar() runs (garageCapacity.ts), so a bought extra bay is usable here immediately
  const bay = carBayCheck(st)
  const slotsFree = bay.cap?.free ?? 0
  const locked = sDef.minLicence && !st.licences.includes(sDef.minLicence)
  const gate = seriesGate(st, series)
  const entryWhy = !st.garage ? 'Buy a garage first. Dealers will not sell you a car, and a season needs a bay.'
    : !gate.open ? (gate.reason ?? 'Locked by career progression branch.')
    : locked ? `Needs the ${licenceById(sDef.minLicence!).name} before you can enter.`
    : !ownedEligible.length ? (club ? `Entry needs a ${club.brand} you own. Buy one of the cars below, then come back.` : 'Buy one of the cars below. You enter this series in a car from that list.')
    : null

  const buy = (c: CareerCar) => ask({ title: c.name, price: c.price, balance: st.credits,
    detail: <>{RACING_CLASS_META[stockCarClass(c, null)].label} · {c.grade ? `${GRADE_LABEL[c.grade]} · ` : `Tier ${c.tier} · `}{c.era}.{c.grade ? ' S-class cars only race other S-class cars.' : ''} {c.rec?.stock === false || (!c.sims.length && !c.rec) ? 'Remember: this car needs a mod installed in Assetto Corsa to race it.' : ''} Takes one of your {slotsFree} free bay{slotsFree === 1 ? '' : 's'}.</>,
    onConfirm: () => { if (act((s) => buyCar(s, c), { celebrate: { kind: 'car', title: c.name, sub: 'Delivered to your garage', carId: c.id }, say: `The ${c.name} is in the garage. Nice choice.` })) setTimeout(() => go('garage'), 1500) } })

  return (
    <div>
      {tryoutPending(st) && <div style={{ marginBottom: 14 }}><TryoutLock what="The dealership is" /></div>}
      <Card hover={false} style={{ padding: 18 }}>
        <div className="row spread">
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {SERIES.map((s) => {
              const lock = (s.minLicence && !st.licences.includes(s.minLicence)) || !seriesGate(st, s.id).open
              return (
                <motion.button key={s.id} className="btn sm" whileTap={{ scale: 0.95 }} onClick={() => { setSeries(s.id); setTrackRegion('all'); setTrackCountry('all') }} data-narrate={st.seriesNames[s.id] ?? s.name}
                  style={{ borderColor: series === s.id ? s.colour : undefined, background: series === s.id ? `${s.colour}22` : undefined }}>
                  {lock && <Lock size={11} />}{s.short}
                </motion.button>
              )
            })}
          </div>
          <Credits value={st.credits} />
        </div>
        {!brandDef && <div data-testid="dealer-brand-heroes" style={{ ...BRAND_HERO_GRID, marginTop: 14 }}>
          {DEALER_BRANDS.map((b, i) => {
            const count = carsForBrand(all, b.brand).length
            return <BrandHero key={b.id} id={b.id} brand={b.brand} title={b.title} line={`${count} car${count === 1 ? '' : 's'}`} colour={b.colour} locked={false} selected={false} tall={false} delay={i * 0.02} testid={'dealer-brand-' + b.id} onClick={() => setOpenBrand(b.id)} />
          })}
        </div>}
        {brandDef && <div className="row" style={{ gap: 10, marginTop: 14, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn sm" data-testid="dealer-back" onClick={() => { setOpenBrand(null); setCategory('all'); setEra('all'); setEraSort(false) }}>All manufacturers</button>
          <h2 style={{ margin: 0, fontSize: 24, color: brandDef.colour }}>{brandDef.title}</h2>
          {brandDef.brand === 'Go Karts' && <span className="dim" data-testid="kart-governing-body" style={{ fontSize: 12 }}>CIK-FIA, Commission Internationale de Karting. UK karting is governed by Motorsport UK. Official logos are not shown: FIA and Motorsport UK marks need prior written permission.</span>}
          {categories.map((cat) => <button key={cat} className="btn sm" data-testid={`dealer-category-${cat}`} onClick={() => setCategory(cat)} style={{ borderColor: category === cat ? brandDef.colour : undefined }}>{cat}</button>)}
          {categories.length > 0 && <button className="btn sm" onClick={() => setCategory('all')}>All categories</button>}
          {eras.sort((a, b) => ERA_ORDER.indexOf(a) - ERA_ORDER.indexOf(b)).map((band) => <button key={band} className="btn sm" data-testid={`dealer-era-${band}`} onClick={() => setEra(band)} style={{ borderColor: era === band ? brandDef.colour : undefined }}>{band}</button>)}
          {eras.length > 0 && <button className="btn sm" data-testid="dealer-era-all" onClick={() => setEra('all')}>All eras</button>}
          <button className="btn sm" data-testid="dealer-era-sort" onClick={() => setEraSort((v) => !v)} style={{ borderColor: eraSort ? brandDef.colour : undefined }}>{eraSort ? 'Sorted by era' : 'Sort by era'}</button>
        </div>}
        <div className="row" style={{ gap: 10, marginTop: 14, alignItems: 'center' }}>
          {editing ? (
            <input className="input" style={{ maxWidth: 380 }} autoFocus defaultValue={name} onBlur={(e) => { save({ ...st, seriesNames: { ...st.seriesNames, [series]: e.target.value.trim() || sDef.name } }); setEditing(false) }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
          ) : <h2 style={{ margin: 0, fontSize: 24, color: sDef.colour }}>{name}</h2>}
          <button className="btn ghost sm" onClick={() => setEditing(true)} aria-label="Rename series"><Pencil size={13} /> Rename</button>
          {locked && <span className="chip amber"><Lock size={11} /> Needs {licenceById(sDef.minLicence!).name} to race</span>}
          {!gate.open && <span className="chip amber" data-testid="dealer-branch-lock"><Lock size={11} /> {gate.reason}</span>}
        </div>
        <div className="dim" style={{ fontSize: 13, marginTop: 6 }}>{sDef.blurb} Series names are fictional fan names you can edit.</div>
        {!st.garage && <div className="chip red" style={{ marginTop: 10 }}>Buy a garage first — dealers won't sell to you without a bay.</div>}
        {bay.cap && <div className={`chip ${bay.cap.free ? 'green' : 'amber'}`} data-testid="dealer-bays" style={{ marginTop: 10 }}>{bay.cap.name}: {bay.cap.used}/{bay.cap.capacity} bays used · {bay.cap.free ? `${bay.cap.free} free bay${bay.cap.free === 1 ? '' : 's'} ready for a car` : bay.cap.canAddBay ? 'no free bay — buy an extra bay in the Garage' : 'no free bay — move up a garage tier in the Garage'}</div>}
      </Card>

      {brandDef && <AnimatePresence mode="wait">
        <motion.div key={openBrand ?? series} variants={swap} initial="hidden" animate="show" exit="exit" className="grid" data-testid="series-cars" data-count={list.length} style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 14, marginTop: 14 }}>
          {!list.length && <div data-testid="series-cars-empty" className="dim" style={{ fontSize: 13 }}>No eligible cars are listed for {sDef.short}. The researched list for this series has not been loaded.</div>}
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
                    <div className="dim" style={{ fontSize: 11.5 }}><span className="chip" data-testid="dealer-car-class" style={{ fontSize: 10, marginRight: 6 }}>{RACING_CLASS_META[stockCarClass(c, null)].label}</span>{c.grade ? <span className="chip amber" data-testid="s-class-chip" style={{ fontSize: 10, marginRight: 6 }}>{(GRADE_LABEL as Record<string, string>)[c.grade]}</span> : `Tier ${c.tier}`}{c.rec ? ` · ${c.rec.tierLabel}` : ''} · {c.era}{c.eraBand ? ` · ${c.eraBand}` : ''}{c.drivetrain ? ` · ${c.drivetrain}` : ''}</div>
                  </div>
                  <div className="mono" style={{ fontWeight: 900, fontSize: 16 }} data-testid="dealer-price-type">{fmtCr(c.price)}{c.priceTypeLabel ? ` · ${c.priceTypeLabel}` : c.priceEstimate ? ' · estimate' : ''}</div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0' }}><CarPhoto car={c} link={st.links[c.id]} width={296} /></div>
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
                  {c.downloadUrl && <div className="row" style={{ gap: 6, fontSize: 11.5 }}><a href={c.downloadUrl} target="_blank" rel="noreferrer" className="chip cyan" style={{ fontSize: 10 }}><ExternalLink size={10} /> Download</a>{c.priceNote && <span className="dim">{c.priceNote}</span>}</div>}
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
                  <select className="input" style={{ marginTop: 8 }} defaultValue="" onChange={(e) => { const x = acScanned.find((k) => k.id === e.target.value); if (x) save({ ...st, links: { ...st.links, [c.id]: { sim: 'ac', carId: x.id, name: x.name, source: 'manual' } } }); setLinking(null) }}>
                    <option value="" disabled>Pick the installed AC car to use…</option>
                    {acScanned.map((k) => <option key={k.id} value={k.id}>{k.name} ({k.id}){k.isMod ? ' · mod' : ''}</option>)}
                  </select>
                )}
                {(() => {
                  const carGate = seriesGate(st, c.series)
                  const lockedGate = !gate.open ? gate : !carGate.open ? carGate : null
                  return (
                <div className="row" style={{ gap: 8, marginTop: 12 }}>
                  <button className="btn primary sm" data-testid={`dealer-view-${c.id}`} onClick={() => { (window as unknown as Record<string, unknown>).__apexShowroomCar = c.id; go('garage'); setTimeout(() => window.dispatchEvent(new CustomEvent('apex:open-showroom', { detail: { carId: c.id } })), 200) }} style={{ background: 'linear-gradient(90deg,#ff6041,#de4c24)', borderColor: '#ff6041' }}>View in dealership</button>
                  <button className="btn sm" onClick={() => setLinking(linking === c.id ? null : c.id)} disabled={!acScanned.length} title={acScanned.length ? '' : 'Scan your AC cars first (Cars page)'}><Link2 size={13} /> {st.links[c.id] ? 'Relink' : 'Link car'}</button>
                  {owned > 0 && <span className="chip green" style={{ fontSize: 10 }}>Owned ×{owned}</span>}
                  <button className="btn primary sm" data-testid={`dealer-buy-${c.id}`} disabled={!st.garage || !afford || tryoutPending(st) || slotsFree < 1} onClick={() => buy(c)}>{!afford ? 'Not enough credits' : 'Buy'}</button>
                  {lockedGate && <span className="chip amber" style={{ fontSize: 10 }}>Race entry: {lockedGate.reason ?? 'not eligible yet'}</span>}
                  {(c.needsInstall || (rows.length > 0 && rows.every((r) => r.status !== 'installed' && r.status !== 'linked-mod'))) && <span className="chip amber" style={{ fontSize: 10 }}>Needs install before it can race</span>}
                </div>
                  )
                })()}
              </Card>
            )
          })}
        </motion.div>
      </AnimatePresence>}

      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="series-tracks" data-count={recTracks.length}>
        <CardHead title={`Recommended tracks · ${sDef.short}`} right={<span className="dim" style={{ fontSize: 11 }}>From Apex's researched list (Assetto World + stock Kunos), checked 17 Dec 2026{club ? ` · ${sDef.short} uses the ${SERIES.find((s) => s.id === club.parent)!.short} list` : ''}</span>} />
        {trackAreas.length > 1 && (
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 10, alignItems: 'center' }} data-testid="series-tracks-filter">
            <button type="button" className={`chip ${trackRegion === 'all' ? 'cyan' : ''}`} style={{ fontSize: 11, cursor: 'pointer' }} onClick={() => { setTrackRegion('all'); setTrackCountry('all') }}>All regions ({recTracks.length})</button>
            {trackAreas.map((a) => (
              <button key={a} type="button" className={`chip ${trackRegion === a ? 'cyan' : ''}`} style={{ fontSize: 11, cursor: 'pointer' }} onClick={() => { setTrackRegion(a); setTrackCountry('all') }}>{AREA_LABEL[a]} ({recTracks.filter((t) => t.rec.region === a).length})</button>
            ))}
            {trackCountryList.length > 1 && (
              <select className="input" aria-label="Filter circuits by country" style={{ fontSize: 11.5, padding: '3px 8px', width: 'auto', marginLeft: 'auto' }} value={trackCountry} onChange={(e) => setTrackCountry(e.target.value)}>
                <option value="all">All countries ({trackCountryList.length})</option>
                {trackCountryList.map((c) => <option key={c.code} value={c.code}>{c.name} ({c.count})</option>)}
              </select>
            )}
          </div>
        )}
        {!recTracks.length && <div data-testid="series-tracks-empty" className="dim" style={{ fontSize: 13 }}>No researched tracks are listed for {sDef.short}. The track list for this series did not load.</div>}
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 8 }}>
          {shownTracks.map((t, i) => (
            <motion.div key={t.rec.url + t.rec.name} data-testid="series-track" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.05 }} whileHover={{ y: -3 }} style={{ fontSize: 12.5, padding: 8, borderRadius: 12, background: i < 2 && series === 'hothatch' ? 'rgba(255,45,85,0.08)' : 'rgba(255,255,255,0.02)', border: '1px solid var(--line)' }}>
              {t.matches[0] ? <TrackPhoto track={t.matches[0]} height={96} /> : <div style={{ height: 96, borderRadius: 12, overflow: 'hidden' }}><NoImageTile name={t.rec.name.replace(/\s*\(stock\)$/i, '')} url={t.rec.stock ? undefined : t.rec.url} compact /></div>}
              <div className="row" style={{ gap: 8, alignItems: 'flex-start', marginTop: 8 }}>
              <span className={`chip ${t.matches.length ? 'green' : t.rec.stock ? 'amber' : ''}`} style={{ fontSize: 10, flex: 'none' }}>{t.matches.length ? (t.how === 'stock' ? 'Stock' : 'Installed') : t.rec.stock ? 'Stock · not in table' : 'Not installed'}</span>
              <div>
                <div style={{ fontWeight: 700 }}>{t.rec.name.replace(/\s*\(stock\)$/i, '')}{t.rec.csp ? ' · needs CSP' : ''}{t.rec.needsDlc ? ` · needs ${t.rec.needsDlc}` : ''}{!t.rec.free ? ' · paid DLC' : ''}</div>
                {t.rec.country && <div className="row" style={{ gap: 4, marginTop: 2 }}><span className="chip" style={{ fontSize: 9.5, padding: '1px 6px' }}>{t.rec.country} · {countryLabel(t.rec.country)}</span></div>}
                <div className="dim" style={{ fontSize: 11 }}>{t.matches.length ? `Uses: ${t.matches.map((m) => m.name).join(', ')}.` : t.rec.stock ? 'Kunos content Apex has no folder id for yet.' : 'Install it, then rescan tracks.'}{t.layoutNote ? ` ${t.layoutNote}` : ''}</div>
              </div>
              {!t.rec.stock && /assettoworld\.com\/(car|track)\//i.test(t.rec.url) && <a href={t.rec.url} target="_blank" rel="noreferrer" style={{ marginLeft: 'auto' }} aria-label="Open on Assetto World"><ExternalLink size={13} /></a>}
              </div>
            </motion.div>
          ))}
        </div>
      </Card>

      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="series-rounds" data-count={openSeason ? openSeason.rounds.length : board.rounds.length}>
        <CardHead title={openSeason ? `Season rounds · ${sDef.short}` : `Season rounds · ${sDef.short}`} right={<span className="dim" style={{ fontSize: 11 }}>{openSeason ? `Season ${openSeason.number} in progress` : `${sDef.roundsPerSeason.casual}–${sDef.roundsPerSeason.pro} rounds, drawn from the researched venues`}</span>} />
        {openSeason ? openSeason.rounds.map((r) => (
          <div key={r.id} data-testid="series-round" className="row spread" style={{ fontSize: 13, padding: '6px 0', borderTop: '1px solid var(--line)' }}>
            <span><b>R{r.index} · {r.track.name}</b> <span className="dim">{r.status}</span></span>
            <span className="dim" style={{ fontSize: 11.5 }}>{r.result ? (r.result.dnf ? 'DNF' : `P${r.result.position}`) : 'Not run'}</span>
          </div>
        )) : board.rounds.length ? board.rounds.map((r, i) => (
          <div key={r.name + i} data-testid="series-round" className="row spread" style={{ fontSize: 13, padding: '6px 0', borderTop: '1px solid var(--line)' }}>
            <span><b>Venue {i + 1} · {r.name}</b></span>
            <span className={`chip ${r.installed ? 'green' : ''}`} style={{ fontSize: 10 }}>{r.installed ? 'Installed' : 'Not installed'}</span>
          </div>
        )) : <div data-testid="series-rounds-empty" className="dim" style={{ fontSize: 13 }}>No season venues are listed for {sDef.short}.</div>}
      </Card>

      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="series-standings">
        <CardHead title={`Standings · ${sDef.short}`} right={<span className="dim" style={{ fontSize: 11 }}>{tableSeason ? `Season ${tableSeason.number}${tableSeason.done ? ' · finished' : ''}` : 'No season yet'}</span>} />
        {tableSeason ? standings(tableSeason).slice(0, 12).map((r, i) => (
          <div key={r.id} data-testid="series-standing" className="row spread" style={{ fontSize: 13, padding: '5px 0', borderTop: '1px solid var(--line)', fontWeight: r.id === 'me' ? 800 : 400 }}>
            <span>P{i + 1} · {r.name}</span><span className="mono">{r.points}{r.penalty ? ` (${r.penalty > 0 ? '+' : ''}${r.penalty})` : ''}</span>
          </div>
        )) : <div data-testid="series-standings-empty" className="dim" style={{ fontSize: 13 }}>No championship table yet. Enter a season and the points for {sDef.short} will show here, including your rivals.</div>}
      </Card>

      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="series-entry">
        <CardHead icon={<Flag size={16} />} title={`Enter · ${sDef.short}`} />
        {entryWhy
          ? <div data-testid="series-entry-why" className="dim" style={{ fontSize: 13 }}>{entryWhy}</div>
          : <div style={{ fontSize: 13 }}>You can enter in {ownedEligible.length === 1 ? 'your' : 'one of your'} {ownedEligible.map((o) => list.find((c) => c.id === o.carId)?.name ?? o.carId).join(', ')}.</div>}
        <button className="btn primary sm" style={{ marginTop: 10 }} data-testid="series-entry-cta" disabled={!!entryWhy} onClick={() => go('season', series)}><Flag size={13} /> Plan a {sDef.short} season</button>
      </Card>

      <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="series-prize">
        <CardHead icon={<Trophy size={16} />} title={`Prize · ${sDef.short}`} />
        {board.prizeCar
          ? <div data-testid="series-prize-car" style={{ fontSize: 13 }}><Trophy size={12} /> Champion's prize: <b>{board.prizeCar.name}</b> <span className="dim mono">· {fmtCr(board.prizeCar.price)}</span><div className="dim" style={{ fontSize: 12, marginTop: 4 }}>Awarded if you win the championship and the car is not already yours. A full garage pays the resale value instead.</div></div>
          : <div data-testid="series-prize-purse" className="dim" style={{ fontSize: 13 }}>This series pays prize money. There is no flagship car.</div>}
        <div style={{ fontSize: 13, marginTop: 8 }}>A race win pays <b className="mono">{fmtCr(board.purse.clubmanWin)}</b> at Clubman, up to <b className="mono">{fmtCr(board.purse.mastersWin)}</b> at Masters. The champion's bonus is double that tier's race win.</div>
      </Card>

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
