import { motion } from 'framer-motion'
import { ExternalLink, Flag, Lock, Pencil, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  SERIES, buildPool, fmtCr, licenceById, makerClubById, seriesBoard, seriesGate, standings,
  type SeriesId, AREA_LABEL, countryLabel, recTrackCountries, type Area
} from '@shared/career'
import { Card, CardHead } from '../../components/ui'
import { NoImageTile, TrackPhoto } from '../../components/career/media'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { useCtx } from './ctx'

/** Series tracks, rounds, standings, entry and prize. These left the Dealership and stay on the season page. */
export function SeriesBoard() {
  const { st, save, cars } = useCareer()
  const { go } = useCtx()
  const { library } = useApp()
  const [series, setSeries] = useState<SeriesId>('hothatch')
  const [editing, setEditing] = useState(false)
  const [trackRegion, setTrackRegion] = useState<'all' | Area>('all')
  const [trackCountry, setTrackCountry] = useState<string>('all')
  const all = cars()
  const sDef = SERIES.find((s) => s.id === series)!
  const name = st.seriesNames[series] ?? sDef.name
  const pool = useMemo(() => buildPool(library.entries, st.trackTypes, st.lengthOverrides ?? {}, st.freeRoam?.marks), [library.entries, st.trackTypes, st.lengthOverrides, st.freeRoam])
  const board = seriesBoard(series, pool, all)
  const list = board.cars
  const recTracks = board.tracks
  const trackAreas = useMemo(() => [...new Set(recTracks.map((t) => t.rec.region).filter((x): x is Area => Boolean(x)))], [recTracks])
  const trackCountryList = useMemo(() => recTrackCountries(trackRegion === 'all' ? recTracks : recTracks.filter((t) => t.rec.region === trackRegion)), [recTracks, trackRegion])
  const shownTracks = useMemo(() => recTracks.filter((t) => (trackRegion === 'all' || t.rec.region === trackRegion) && (trackCountry === 'all' || t.rec.country === trackCountry)), [recTracks, trackRegion, trackCountry])
  const club = makerClubById(series)
  const ownedEligible = st.cars.filter((o) => list.some((c) => c.id === o.carId))
  const seriesSeasons = st.seasons.filter((s) => s.series === series)
  const tableSeason = seriesSeasons.find((s) => !s.done) ?? seriesSeasons[seriesSeasons.length - 1]
  const openSeason = seriesSeasons.find((s) => !s.done)
  const locked = sDef.minLicence && !st.licences.includes(sDef.minLicence)
  const gate = seriesGate(st, series)
  const entryWhy = !st.garage ? 'Buy a garage first. Dealers will not sell you a car, and a season needs a bay.'
    : !gate.open ? (gate.reason ?? 'Locked by career progression branch.')
    : locked ? `Needs the ${licenceById(sDef.minLicence!).name} before you can enter.`
    : !ownedEligible.length ? (club ? `Entry needs a ${club.brand} you own. Buy one from the Dealership, then come back.` : 'Buy one of the cars for this series in the Dealership. You enter in a car from that list.')
    : null

  return (
    <div data-testid="series-board">
      <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {SERIES.map((s) => {
            const lock = (s.minLicence && !st.licences.includes(s.minLicence)) || !seriesGate(st, s.id).open
            return (
              <motion.button key={s.id} className="btn sm" whileTap={{ scale: 0.95 }} onClick={() => { setSeries(s.id); setTrackRegion('all'); setTrackCountry('all') }}
                style={{ borderColor: series === s.id ? s.colour : undefined, background: series === s.id ? `${s.colour}22` : undefined }}>
                {lock && <Lock size={11} />}{s.short}
              </motion.button>
            )
          })}
        </div>
        <div className="row" style={{ gap: 10, marginTop: 14, alignItems: 'center' }}>
          {editing ? (
            <input className="input" style={{ maxWidth: 380 }} autoFocus defaultValue={name} onBlur={(e) => { save({ ...st, seriesNames: { ...st.seriesNames, [series]: e.target.value.trim() || sDef.name } }); setEditing(false) }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
          ) : <h2 style={{ margin: 0, fontSize: 24, color: sDef.colour }}>{name}</h2>}
          <button className="btn ghost sm" onClick={() => setEditing(true)} aria-label="Rename series"><Pencil size={13} /> Rename</button>
        </div>
        <div className="dim" style={{ fontSize: 13, marginTop: 6 }}>{sDef.blurb}</div>
      </Card>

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
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))', gap: 8 }}>
          {shownTracks.map((t, i) => (
            <motion.div key={t.rec.url + t.rec.name} data-testid="series-track" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 12) * 0.05 }} whileHover={{ y: -3 }} style={{ fontSize: 12.5, padding: 8, borderRadius: 12, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--line)' }}>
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
        <CardHead title={`Season rounds · ${sDef.short}`} right={<span className="dim" style={{ fontSize: 11 }}>{openSeason ? `Season ${openSeason.number} in progress` : `${sDef.roundsPerSeason.casual}–${sDef.roundsPerSeason.pro} rounds, drawn from the researched venues`}</span>} />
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
    </div>
  )
}
