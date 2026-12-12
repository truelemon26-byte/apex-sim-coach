import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ExternalLink, Link2, Lock, Pencil, RefreshCw, ShoppingCart, Upload } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  sellBlocker, sellCar, sellValue, STAGE_LABEL,
  SERIES, GRADE_LABEL, CIRCUIT_ONLY_LABEL, RESTRICTED_LABEL, restrictedClassOf, buildPool, buyCar, flaggedFor, fmtCr, licenceById, mappingRows, recTracksFor, validateModList,
  type CareerCar, type MapStatus, type SeriesId
} from '@shared/career'
import { Card, CardHead, swap } from '../../components/ui'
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
  const [editing, setEditing] = useState(false)
  const [linking, setLinking] = useState<string | null>(null)
  const [importText, setImportText] = useState<string | null>(null)
  const all = cars()
  const list = all.filter((c) => c.series === series).sort((a, b) => a.tier - b.tier || a.price - b.price)
  const sDef = SERIES.find((s) => s.id === series)!
  const name = st.seriesNames[series] ?? sDef.name
  // v1.4.2: career mode is Assetto Corsa only — AMS2 and other mappings are hidden here
  const ownedSims = ['ac' as const]
  const acScanned = carLibrary.cars.filter((c) => c.sim === 'ac' && c.source === 'scanned')
  const pool = useMemo(() => buildPool(library.entries, st.trackTypes, st.lengthOverrides ?? {}, st.freeRoam?.marks), [library.entries, st.trackTypes, st.lengthOverrides])
  const recTracks = useMemo(() => recTracksFor(series, pool), [series, pool])
  const slotsFree = st.garage ? st.garage.slots - st.cars.length : 0
  const locked = sDef.minLicence && !st.licences.includes(sDef.minLicence)

  const buy = (c: CareerCar) => ask({ title: c.name, price: c.price, balance: st.credits,
    detail: <>{c.grade ? `${GRADE_LABEL[c.grade]} · ` : `Tier ${c.tier} · `}{c.era}.{c.grade ? ' S-class cars only race other S-class cars.' : ''} {c.rec?.stock === false || (!c.sims.length && !c.rec) ? 'Remember: this car needs a mod installed in Assetto Corsa to race it.' : ''} Takes one of your {slotsFree} free bay{slotsFree === 1 ? '' : 's'}.</>,
    onConfirm: () => { if (act((s) => buyCar(s, c), { celebrate: { kind: 'car', title: c.name, sub: 'Delivered to your garage' }, say: `The ${c.name} is in the garage. Nice choice.` })) setTimeout(() => go('garage'), 1500) } })

  return (
    <div>
      {tryoutPending(st) && <div style={{ marginBottom: 14 }}><TryoutLock what="The dealership is" /></div>}
      <Card hover={false} style={{ padding: 18 }}>
        <div className="row spread">
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {SERIES.map((s) => {
              const lock = s.minLicence && !st.licences.includes(s.minLicence)
              return (
                <motion.button key={s.id} className="btn sm" whileTap={{ scale: 0.95 }} onClick={() => setSeries(s.id)} data-narrate={st.seriesNames[s.id] ?? s.name}
                  style={{ borderColor: series === s.id ? s.colour : undefined, background: series === s.id ? `${s.colour}22` : undefined }}>
                  {lock && <Lock size={11} />}{s.short}
                </motion.button>
              )
            })}
          </div>
          <Credits value={st.credits} />
        </div>
        <div className="row" style={{ gap: 10, marginTop: 14, alignItems: 'center' }}>
          {editing ? (
            <input className="input" style={{ maxWidth: 380 }} autoFocus defaultValue={name} onBlur={(e) => { save({ ...st, seriesNames: { ...st.seriesNames, [series]: e.target.value.trim() || sDef.name } }); setEditing(false) }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
          ) : <h2 style={{ margin: 0, fontSize: 24, color: sDef.colour }}>{name}</h2>}
          <button className="btn ghost sm" onClick={() => setEditing(true)} aria-label="Rename series"><Pencil size={13} /> Rename</button>
          {locked && <span className="chip amber"><Lock size={11} /> Needs {licenceById(sDef.minLicence!).name} to race</span>}
        </div>
        <div className="dim" style={{ fontSize: 13, marginTop: 6 }}>{sDef.blurb} Series names are fictional fan names you can edit.</div>
        {!st.garage && <div className="chip red" style={{ marginTop: 10 }}>Buy a garage first — dealers won't sell to you without a bay.</div>}
      </Card>

      <AnimatePresence mode="wait">
        <motion.div key={series} variants={swap} initial="hidden" animate="show" exit="exit" className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 14, marginTop: 14 }}>
          {list.map((c) => {
            const rows = mappingRows(c, carLibrary.cars, ownedSims as never, st.links[c.id]).filter((r) => r.sim === 'ac')
            const flagged = c.grade ? [] : flaggedFor(c) // S-class cars are Liam's own installed mods: the loose name match would flag unrelated cars (GR GT3, AMG GT4)
            const owned = st.cars.filter((o) => o.carId === c.id).length
            const afford = st.credits >= c.price
            const newIds = new Set((st.contentNotice?.newCars ?? []).map((x) => x.id))
            const isNew = newIds.size > 0 && (rows.some((r) => r.ids.some((id) => newIds.has(id))) || (!!st.links[c.id] && newIds.has(st.links[c.id].carId)))
            const rc = restrictedClassOf({ name: c.name, id: c.id, class: c.class, series: c.series })
            return (
              <Card key={c.id} style={{ padding: 16 }} data-narrate={`${c.name}, ${fmtCr(c.price)}`}>
                <div className="row spread" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 15 }}>{c.name}{isNew && <span className="chip cyan" data-testid="dealer-new" style={{ fontSize: 9.5, marginLeft: 6 }}>New</span>}</div>
                    <div className="dim" style={{ fontSize: 11.5 }}>{c.grade ? <span className="chip amber" data-testid="s-class-chip" style={{ fontSize: 10, marginRight: 6 }}>{GRADE_LABEL[c.grade]}</span> : `Tier ${c.tier}`}{c.rec ? ` · ${c.rec.tierLabel}` : ''} · {c.era}{c.drivetrain ? ` · ${c.drivetrain}` : ''}</div>
                  </div>
                  <div className="mono" style={{ fontWeight: 900, fontSize: 16 }}>{fmtCr(c.price)}</div>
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
                      {c.credit.trademark && <span className="chip" style={{ fontSize: 9.5 }} title={`${c.credit.brand} is a trademark of its owner. Shown for personal use only.`}>{c.credit.brand} · personal use only</span>}
                    </div>
                  )}
                  {rc && <div className="row" style={{ gap: 6, fontSize: 11.5 }}><span className="chip violet" data-testid="circuit-only" style={{ fontSize: 10 }} title="Races and challenges for this class only use recognised race circuits, including championship street circuits such as Monaco (karts: kart circuits only). Public roads, point-to-point, touge, drift, freeroam and rally maps are never used.">{CIRCUIT_ONLY_LABEL}</span><span className="dim">{RESTRICTED_LABEL[rc]}: recognised race circuits only{rc === 'kart' ? ' (kart circuits)' : ', including championship street circuits such as Monaco'}</span></div>}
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
                      {!c.rec.stock && <a href={c.rec.url} target="_blank" rel="noreferrer" className="chip cyan" style={{ fontSize: 10 }}><ExternalLink size={10} /> Assetto World</a>}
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
                <div className="row" style={{ gap: 8, marginTop: 12 }}>
                  <button className="btn primary sm" disabled={!st.garage || slotsFree <= 0 || !afford} onClick={() => buy(c)}><ShoppingCart size={13} /> {!st.garage ? 'Need a garage' : slotsFree <= 0 ? 'No free bay' : !afford ? 'Not enough' : 'Buy'}</button>
                  <button className="btn sm" onClick={() => setLinking(linking === c.id ? null : c.id)} disabled={!acScanned.length} title={acScanned.length ? '' : 'Scan your AC cars first (Cars page)'}><Link2 size={13} /> {st.links[c.id] ? 'Relink' : 'Link car'}</button>
                  {owned > 0 && <span className="chip green" style={{ fontSize: 10 }}>Owned ×{owned}</span>}
                </div>
              </Card>
            )
          })}
        </motion.div>
      </AnimatePresence>

      <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
        <CardHead title={`Recommended tracks · ${sDef.short}`} right={<span className="dim" style={{ fontSize: 11 }}>From Apex's researched list (Assetto World + stock Kunos), checked 9 Dec 2026</span>} />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 8 }}>
          {recTracks.map((t, i) => (
            <motion.div key={t.rec.url + t.rec.name} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.05 }} whileHover={{ y: -3 }} style={{ fontSize: 12.5, padding: 8, borderRadius: 12, background: i < 2 && series === 'hothatch' ? 'rgba(255,45,85,0.08)' : 'rgba(255,255,255,0.02)', border: '1px solid var(--line)' }}>
              {t.matches[0] ? <TrackPhoto track={t.matches[0]} height={96} /> : <div style={{ height: 96, borderRadius: 12, overflow: 'hidden' }}><NoImageTile name={t.rec.name.replace(/\s*\(stock\)$/i, '')} url={t.rec.stock ? undefined : t.rec.url} compact /></div>}
              <div className="row" style={{ gap: 8, alignItems: 'flex-start', marginTop: 8 }}>
              <span className={`chip ${t.matches.length ? 'green' : t.rec.stock ? 'amber' : ''}`} style={{ fontSize: 10, flex: 'none' }}>{t.matches.length ? (t.how === 'stock' ? 'Stock' : 'Installed') : t.rec.stock ? 'Stock · not in table' : 'Not installed'}</span>
              <div>
                <div style={{ fontWeight: 700 }}>{t.rec.name.replace(/\s*\(stock\)$/i, '')}{t.rec.csp ? ' · needs CSP' : ''}{t.rec.needsDlc ? ` · needs ${t.rec.needsDlc}` : ''}{!t.rec.free ? ' · paid DLC' : ''}</div>
                <div className="dim" style={{ fontSize: 11 }}>{t.matches.length ? `Uses: ${t.matches.map((m) => m.name).join(', ')}.` : t.rec.stock ? 'Kunos content Apex has no folder id for yet.' : 'Install it, then rescan tracks.'}{t.layoutNote ? ` ${t.layoutNote}` : ''}</div>
              </div>
              {!t.rec.stock && <a href={t.rec.url} target="_blank" rel="noreferrer" style={{ marginLeft: 'auto' }} aria-label="Open on Assetto World"><ExternalLink size={13} /></a>}
              </div>
            </motion.div>
          ))}
        </div>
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
