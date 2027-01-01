// Tracks tab (2027-01-01): hero page of country flags for the installed Assetto Corsa career tracks; clicking a flag opens
// that country's track information page (installed tracks with their ui_track.json details, and known tracks that
// are not installed, with their download link). Hover only changes colours, never size or position, so nothing jitters.
import { ArrowLeft, CheckCircle2, Download, ExternalLink } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import * as FLAGS from 'country-flag-icons/string/3x2'
import { buildTracksTab, type InstalledTrackInfo, type MissingTrackInfo } from '@shared/career/trackCountries'
import type { PoolTrack } from '@shared/career'
import { TrackPhoto } from '../../components/career/media'
import { useApp } from '../../lib/store'
import { useCareer } from '../../lib/career'
import type { TracksCareer } from '@shared/career/careerTrackUsage'

const FLAG_SVGS = FLAGS as unknown as Record<string, string>
const flagCache = new Map<string, string>()
/** Bundled country-flag-icons SVG (MIT) as a data URL: nothing is loaded from the network. */
export function flagDataUrl(code: string): string | null {
  const svg = FLAG_SVGS[code.toUpperCase()]
  if (!svg) return null
  let v = flagCache.get(svg)
  if (!v) { v = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`; flagCache.set(svg, v) }
  return v
}

const km = (m?: number) => (m ? `${(m / 1000).toFixed(2)} km` : undefined)

function InstalledTrackCard({ t }: { t: InstalledTrackInfo }) {
  const first = t.layouts[0]
  const photoTrack = { key: first?.key ?? t.folder, sim: 'ac', name: t.name, folder: t.folder, layout: first?.layout, type: 'club', origin: t.isMod ? 'mod' : 'stock' } as PoolTrack
  const cities = [...new Set(t.layouts.map((l) => l.city).filter(Boolean))]
  const authors = [...new Set(t.layouts.map((l) => l.author).filter(Boolean))]
  return (
    <div className="card tracks-country-card" data-testid="tracks-installed" data-folder={t.folder} style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
      <TrackPhoto track={photoTrack} height={120} label={false} />
      <div className="spread" style={{ gap: 8, alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontFamily: 'var(--display)', fontWeight: 800, fontStyle: 'italic', fontSize: 19, textTransform: 'uppercase', lineHeight: 1.05, overflowWrap: 'anywhere' }}>{t.name}</div>
          <div className="dim" style={{ fontSize: 11, marginTop: 3, overflowWrap: 'anywhere' }}>Folder: {t.folder}</div>
        </div>
        <span className="chip green" style={{ flex: 'none', fontSize: 10.5 }}><CheckCircle2 size={11} /> Installed</span>
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <span className="chip">{t.layouts.length} layout{t.layouts.length === 1 ? '' : 's'}</span>
        {t.isMod ? <span className="chip violet">Mod</span> : <span className="chip">Stock</span>}
        {cities.map((c) => <span key={c} className="chip">{c}</span>)}
        {authors.map((a) => <span key={a} className="chip">By {a}</span>)}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {t.layouts.map((l) => (
          <div key={l.key} data-testid="tracks-layout" style={{ borderTop: '1px solid var(--line)', paddingTop: 6, fontSize: 12 }}>
            <div style={{ fontWeight: 700 }}>{l.layoutName ?? l.layout ?? l.name}</div>
            <div className="muted" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 11.5, marginTop: 2 }}>
              {l.layout && <span>Layout id: {l.layout}</span>}
              {(km(l.lengthM) ?? l.lengthRaw) && <span>Length: {km(l.lengthM) ?? l.lengthRaw}{l.lengthSuspect ? ' (as written, not verified)' : ''}</span>}
              {l.pitboxes ? <span>Pit boxes: {l.pitboxes}</span> : null}
              {l.run && <span>Run: {l.run}</span>}
            </div>
            {l.tags && l.tags.length > 0 && <div className="row" style={{ gap: 4, flexWrap: 'wrap', marginTop: 4 }}>{l.tags.map((tag) => <span key={tag} className="chip" style={{ fontSize: 10 }}>{tag}</span>)}</div>}
            {l.description && <div className="dim" style={{ fontSize: 11.5, marginTop: 4, lineHeight: 1.45 }}>{l.description}</div>}
          </div>
        ))}
      </div>
    </div>
  )
}

function MissingTrackRow({ m }: { m: MissingTrackInfo }) {
  return (
    <div className="card tracks-country-card" data-testid="tracks-missing" style={{ padding: '10px 12px', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', minWidth: 0 }}>
      <div style={{ flex: '1 1 200px', minWidth: 0 }}>
        <div style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{m.name}</div>
        <div className="dim" style={{ fontSize: 11, marginTop: 2 }}>{m.stock ? 'Stock Kunos track' : 'Listed in: ' + m.sources.join(', ')}</div>
      </div>
      <span className="chip amber" style={{ fontSize: 10.5 }}>Not installed</span>
      {m.url
        ? <a href={m.url} target="_blank" rel="noreferrer" className="btn sm" data-testid="tracks-install-link" style={{ fontSize: 11.5 }}><Download size={12} /> Install <ExternalLink size={11} /></a>
        : <span className="dim" style={{ fontSize: 11 }}>{m.stock ? 'Included with Assetto Corsa' : 'No download link in the app'}</span>}
    </div>
  )
}

export function TracksTab() {
  const entries = useApp((s) => s.library.entries)
  const st = useCareer((s) => s.st) as TracksCareer
  const { seasons, cup, vintage, transit, offroad4x4, trackTypes, lengthOverrides, blockedTracks, freeRoam, gridSize, sponsorTrackDays } = st
  // Career credits and news change often; rebuild only when something that decides the career tracks changes.
  const signature = useMemo(() => JSON.stringify([
    [seasons, cup?.seasons, vintage?.seasons, transit?.seasons, offroad4x4?.seasons].map((list) => (list ?? []).map((s) => s.rounds.map((r) => r.track))),
    sponsorTrackDays?.events?.map((e) => e.track), trackTypes, lengthOverrides, blockedTracks, freeRoam?.marks, gridSize
  ]), [seasons, cup, vintage, transit, offroad4x4, sponsorTrackDays, trackTypes, lengthOverrides, blockedTracks, freeRoam, gridSize])
  const cache = useRef<{ entries: typeof entries; signature: string; data: ReturnType<typeof buildTracksTab> } | null>(null)
  if (!cache.current || cache.current.entries !== entries || cache.current.signature !== signature) {
    cache.current = { entries, signature, data: buildTracksTab(entries, st) }
  }
  const data = cache.current.data
  const [open, setOpen] = useState<string | null>(null)
  const country = open ? data.countries.find((c) => c.code === open && flagDataUrl(c.code)) ?? null : null
  const flags = data.countries.filter((c) => flagDataUrl(c.code))

  if (country) {
    const flag = flagDataUrl(country.code)!
    return (
      <div data-testid="tracks-country-page" data-country={country.code}>
        <style>{CSS}</style>
        <div className="row" style={{ gap: 12, alignItems: 'center', flexWrap: 'wrap', marginBottom: 14 }}>
          <button type="button" className="btn sm" data-testid="tracks-back" onClick={() => setOpen(null)}><ArrowLeft size={13} /> Back to flags</button>
          <img src={flag} alt="" style={{ height: 28, width: 42, borderRadius: 4, objectFit: 'cover', boxShadow: '0 0 0 1px rgba(255,255,255,0.15)' }} />
          <h2 style={{ margin: 0, fontFamily: 'var(--display)', fontStyle: 'italic', textTransform: 'uppercase', fontSize: 26 }}>{country.name}</h2>
          <span className="chip green">{country.installed.length} installed</span>
          <span className="chip amber">{country.missing.length} not installed</span>
        </div>
        <div className="tracks-country-grid">
          {country.installed.map((t) => <InstalledTrackCard key={t.folder} t={t} />)}
        </div>
        <h3 style={{ fontFamily: 'var(--display)', textTransform: 'uppercase', letterSpacing: '0.06em', fontSize: 16, margin: '20px 0 10px' }}>Not installed</h3>
        {country.missing.length === 0
          ? <div className="dim" data-testid="tracks-missing-none" style={{ fontSize: 12.5 }}>Every career track the app knows in {country.name} is installed.</div>
          : <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{country.missing.map((m) => <MissingTrackRow key={m.id} m={m} />)}</div>}
      </div>
    )
  }

  return (
    <div data-testid="tracks-hero-page">
      <style>{CSS}</style>
      {flags.length === 0
        ? <div className="dim" data-testid="tracks-empty" style={{ fontSize: 13 }}>No installed Assetto Corsa career tracks with a known country were found. Use Rescan after installing tracks.</div>
        : (
          <div className="tracks-flag-grid" role="list">
            {flags.map((c) => (
              <button key={c.code} type="button" role="listitem" className="tracks-flag-hero" data-testid="tracks-flag" data-country={c.code}
                aria-label={`${c.name}: ${c.installed.length} installed track${c.installed.length === 1 ? '' : 's'}`} title={c.name} onClick={() => setOpen(c.code)}>
                <img src={flagDataUrl(c.code)!} alt={c.name} draggable={false} />
              </button>
            ))}
          </div>
        )}
    </div>
  )
}

const CSS = `
.tracks-flag-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 14px; }
.tracks-flag-hero { display: block; padding: 0; border: 1px solid var(--line); border-radius: 14px; overflow: hidden; background: var(--panel); cursor: pointer; aspect-ratio: 3 / 2; transition: border-color 0.2s, box-shadow 0.2s; }
.tracks-flag-hero img { display: block; width: 100%; height: 100%; object-fit: cover; }
.tracks-flag-hero:hover, .tracks-flag-hero:focus-visible { border-color: var(--accent); box-shadow: 0 0 0 2px rgba(255,45,85,0.35); outline: none; }
.tracks-country-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; }
@media (max-width: 860px) {
  .tracks-flag-grid { grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 10px; }
  .tracks-country-grid { grid-template-columns: 1fr; }
}
`
