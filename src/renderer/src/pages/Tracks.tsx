import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, FolderPlus, HardDrive, List, Loader2, Map as MapIcon, PackagePlus, Puzzle, RefreshCw, Route as RouteIcon, Search, XCircle } from 'lucide-react'
import { TrackPackInstaller } from '../components/tracks/TrackPackInstaller'
import { useMemo, useState } from 'react'
import type { SimId } from '@shared/types'
import type { TrackEntry } from '@shared/tracklib/library'
import { bestLap } from '@shared/analysis/laps'
import { Card, CardHead, Page, PageHeader, swap, Toggle } from '../components/ui'
import { Flag } from '../components/profile'
import { MiniLine } from '../components/RacingLine'
import { useApp } from '../lib/store'
import { useAllSessions } from '../lib/useSession'
import { api } from '../lib/api'
import { formatLapTime, simName } from '../lib/format'

const SCANNABLE: SimId[] = ['ac', 'rf2', 'lmu', 'ams2', 'beamng', 'iracing']
const ISO2 = (c?: string) => (c && /^[A-Z]{2}$/i.test(c) ? c.toUpperCase() : COUNTRY_TO_ISO[c?.toLowerCase() ?? ''])
const COUNTRY_TO_ISO: Record<string, string> = { 'united kingdom': 'GB', uk: 'GB', england: 'GB', scotland: 'GB', wales: 'GB', italy: 'IT', belgium: 'BE', germany: 'DE', spain: 'ES', france: 'FR', netherlands: 'NL', austria: 'AT', usa: 'US', 'united states': 'US', japan: 'JP', australia: 'AU', portugal: 'PT', hungary: 'HU', brazil: 'BR', 'south africa': 'ZA', canada: 'CA', mexico: 'MX', china: 'CN', monaco: 'MC', finland: 'FI', sweden: 'SE', norway: 'NO', denmark: 'DK', poland: 'PL', 'czech republic': 'CZ', czechia: 'CZ', argentina: 'AR', 'new zealand': 'NZ', russia: 'RU', ireland: 'IE', switzerland: 'CH' }
export { ISO2 }

export default function Tracks() {
  const { library, refreshLibrary, scanning, sessions, openTrack, settings, saveSettings } = useApp()
  const all = useAllSessions()
  const [q, setQ] = useState('')
  const [sim, setSim] = useState<string>('all')
  const [modsOnly, setModsOnly] = useState(false)
  const [drivenOnly, setDrivenOnly] = useState(false)
  const [addSim, setAddSim] = useState<SimId>('ac')
  const [packsOpen, setPacksOpen] = useState(false)

  const driven = useMemo(() => {
    const m = new Map<string, { n: number; best: number | null; trace?: { x: number[]; y: number[] } }>()
    for (const s of sessions) {
      if (!s.trackKey) continue
      const cur = m.get(s.trackKey) ?? { n: 0, best: null }
      cur.n++
      if (s.bestLap && (cur.best === null || s.bestLap < cur.best)) cur.best = s.bestLap
      m.set(s.trackKey, cur)
    }
    for (const s of all) {
      if (!s.trackKey) continue
      const b = bestLap(s)
      const cur = m.get(s.trackKey)
      if (b && cur && !cur.trace && b.trace.x.some((v) => v !== 0)) cur.trace = { x: b.trace.x, y: b.trace.y }
    }
    return m
  }, [sessions, all])

  const sims = useMemo(() => ['all', ...Array.from(new Set(library.entries.map((e) => e.sim)))], [library])
  const list = useMemo(() => {
    const qq = q.trim().toLowerCase()
    return library.entries.filter((e) => (sim === 'all' || e.sim === sim) && (!modsOnly || e.isMod) && (!drivenOnly || driven.has(e.key)) && (!qq || `${e.name} ${e.layoutName ?? ''} ${e.folder ?? ''} ${e.country ?? ''}`.toLowerCase().includes(qq)))
      .sort((a, b) => (driven.get(b.key)?.n ?? 0) - (driven.get(a.key)?.n ?? 0) || a.name.localeCompare(b.name))
  }, [library, q, sim, modsOnly, drivenOnly, driven])

  const totals = { all: library.entries.length, mods: library.entries.filter((e) => e.isMod).length, ai: library.entries.filter((e) => e.aiLine).length, driven: driven.size }
  const addFolder = async () => { const s = await api.tracks.pickFolder(addSim); if (s) { await saveSettings(s as typeof settings); await refreshLibrary(true) } }

  return (
    <Page>
      <TrackPackInstaller open={packsOpen} onClose={() => setPacksOpen(false)} />
      <PageHeader eyebrow="Track library" title="Your" accent="circuits"
        subtitle={<>Every track Apex found on this PC — including mods — plus built-in lists for sims that can’t be scanned. Pick one for a full breakdown: line, speeds, gears, brake points and a plan to go faster.</>}
        right={<>
          <select className="input" style={{ width: 150 }} value={addSim} onChange={(e) => setAddSim(e.target.value as SimId)}>{SCANNABLE.map((s) => <option key={s} value={s}>{simName[s]}</option>)}</select>
          <button className="btn" onClick={addFolder} data-narrate="Add a track folder"><FolderPlus size={15} /> Add folder</button>
          <button className="btn" onClick={() => setPacksOpen(true)} data-narrate="Install track packs" data-testid="tracks-install-packs"><PackagePlus size={15} /> Install track packs</button>
          <button className="btn primary" onClick={() => refreshLibrary(true)} disabled={scanning} data-narrate="Rescan tracks">{scanning ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />} {scanning ? 'Scanning…' : 'Rescan'}</button>
        </>} />

      <div className="grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
        {[[MapIcon, 'Tracks & layouts', totals.all], [Puzzle, 'Mod tracks', totals.mods], [RouteIcon, 'With AI racing line', totals.ai], [CheckCircle2, 'Driven by you', totals.driven]].map(([Icon, l, v]) => {
          const I = Icon as typeof MapIcon
          return <Card key={l as string} style={{ padding: 16 }}><div className="stat-label row" style={{ gap: 6 }}><I size={13} />{l as string}</div><div className="stat-value">{v as number}</div></Card>
        })}
      </div>

      <Card style={{ marginTop: 18 }}>
        <CardHead icon={<HardDrive size={16} />} title="Sim installs" right={<span className="dim" style={{ fontSize: 11.5 }}>{library.scannedAt ? `Scanned ${new Date(library.scannedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Not scanned yet'}</span>} />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(5, minmax(0,1fr))', gap: 10 }}>
          {library.reports.map((r) => (
            <div key={r.sim} title={[r.roots.join('\n'), r.note].filter(Boolean).join('\n\n')} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
              <div className="spread"><span style={{ fontWeight: 700, fontSize: 12.5 }}>{r.label}</span>
                {r.method === 'scanned' ? <CheckCircle2 size={14} color="var(--green)" /> : r.method === 'list' ? <List size={14} color="var(--cyan)" /> : <XCircle size={14} color="var(--text-3)" />}</div>
              <div className="dim" style={{ fontSize: 11, marginTop: 4 }}>{r.method === 'scanned' ? `Scanned · ${r.found} found${r.mods ? ` · ${r.mods} mods` : ''}` : r.method === 'list' ? `Built-in list · ${r.found}` : 'Not installed / not found'}</div>
            </div>
          ))}
          {!library.reports.length && <div className="dim">Press Rescan to look for your sims.</div>}
        </div>
        {settings.trackFolders.length > 0 && <div className="dim" style={{ fontSize: 11.5, marginTop: 10 }}>Extra folders: {settings.trackFolders.map((f) => `${simName[f.sim]} → ${f.path}`).join(' · ')}</div>}
      </Card>

      <div className="row" style={{ marginTop: 18, gap: 12, flexWrap: 'wrap' }}>
        <div className="row" style={{ position: 'relative', flex: '1 1 260px' }}>
          <Search size={15} style={{ position: 'absolute', left: 12, color: 'var(--text-3)' }} />
          <input className="input" style={{ paddingLeft: 36 }} placeholder="Search tracks, layouts, countries…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="tabs" style={{ flexWrap: 'wrap' }}>
          {sims.map((s) => (
            <button key={s} className={`tab ${sim === s ? 'active' : ''}`} onClick={() => setSim(s)}>
              {sim === s && <motion.span layoutId="tab-tracksim" className="tab-bg" />}{s === 'all' ? 'All' : simName[s] ?? s}
            </button>
          ))}
        </div>
        <span className="row" style={{ gap: 14, fontSize: 12.5, whiteSpace: 'nowrap' }}>
          <span className="row" style={{ gap: 8 }}><Toggle on={modsOnly} onChange={setModsOnly} label="Mods only" /> Mods</span>
          <span className="row" style={{ gap: 8 }}><Toggle on={drivenOnly} onChange={setDrivenOnly} label="Driven only" /> Driven</span>
        </span>
      </div>

      <AnimatePresence mode="popLayout">
        <motion.div key={`${sim}-${modsOnly}-${drivenOnly}`} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', marginTop: 16, gap: 14 }} variants={swap} initial="hidden" animate="show" exit="exit">
          {list.slice(0, 240).map((e) => <TrackTile key={e.key} e={e} stats={driven.get(e.key)} onOpen={() => openTrack(e.key)} />)}
        </motion.div>
      </AnimatePresence>
      {list.length > 240 && <div className="dim" style={{ marginTop: 12 }}>Showing 240 of {list.length} — refine the search to see more.</div>}
      {!list.length && <div className="empty">No tracks match. {library.entries.length ? 'Try clearing the filters.' : 'Press Rescan.'}</div>}
    </Page>
  )
}

function TrackTile({ e, stats, onOpen }: { e: TrackEntry; stats?: { n: number; best: number | null; trace?: { x: number[]; y: number[] } }; onOpen: () => void }) {
  const iso = ISO2(e.country)
  return (
    <motion.button className="track-tile" variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }} whileHover={{ y: -4 }} onClick={onOpen} data-narrate={`${e.name}${e.layoutName ? ', ' + e.layoutName : ''}`}>
      <div className="spread" style={{ alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 7 }}>{iso && <Flag code={iso} height={11} />}<span className="dim" style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{simName[e.sim] ?? e.sim}</span></div>
          <div style={{ fontFamily: 'var(--display)', fontWeight: 800, fontStyle: 'italic', fontSize: 21, textTransform: 'uppercase', lineHeight: 1, marginTop: 6, overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.name}</div>
          {e.layoutName && <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{e.layoutName}</div>}
        </div>
        {stats?.trace && <MiniLine x={stats.trace.x} y={stats.trace.y} width={74} height={50} />}
      </div>
      <div className="row" style={{ gap: 6, marginTop: 12, flexWrap: 'wrap' }}>
        {e.lengthM ? <span className="chip">{(e.lengthM / 1000).toFixed(2)} km</span> : null}
        {e.isMod && <span className="chip violet">Mod</span>}
        {e.aiLine && <span className="chip cyan">AI line</span>}
        {e.builtinId && <span className="chip amber">Circuit model</span>}
        {e.source === 'list' && e.sim !== 'demo' && <span className="chip">List</span>}
        {e.source === 'auto' && <span className="chip">Auto-added</span>}
        {e.pakFile && <span className="chip green" title={e.pakFile}>On disk</span>}
        {stats && <span className="chip green">{stats.n} session{stats.n > 1 ? 's' : ''}{stats.best ? ` · ${formatLapTime(stats.best)}` : ''}</span>}
      </div>
    </motion.button>
  )
}
