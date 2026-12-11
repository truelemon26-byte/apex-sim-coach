// v1.4.8 "Launch Assetto Corsa" for the Dashboard empty state: the same launch flow Career/Challenges use (Content Manager first,
// race.ini fallback), as a plain solo hot-lap in an installed car at an installed track. Laps are then recorded from telemetry.
import { Rocket, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { specForHotlap, type PoolTrack } from '@shared/career'
import { api } from '../lib/api'
import { acEnv } from '../lib/acCareer'
import { useApp } from '../lib/store'

export function AcQuickLaunch() {
  const { library, carLibrary, profile, scanning, carScanning, refreshLibrary, refreshCars } = useApp()
  const tracks = useMemo(() => library.entries.filter((e) => e.sim === 'ac' && e.folder && e.source !== 'list').sort((a, b) => a.name.localeCompare(b.name)), [library.entries])
  const cars = useMemo(() => carLibrary.cars.filter((c) => c.sim === 'ac' && c.source === 'scanned').sort((a, b) => a.name.localeCompare(b.name)), [carLibrary.cars])
  const [carId, setCarId] = useState('')
  const [trackKey, setTrackKey] = useState('')
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const car = cars.find((c) => c.id === carId) ?? cars[0]
  const track = tracks.find((t) => t.key === trackKey) ?? tracks[0]
  const rescan = async () => { setMsg(null); await Promise.all([refreshLibrary(true), refreshCars(true)]); setMsg({ text: 'Content rescanned.', ok: true }) }
  const launch = async () => {
    if (!car || !track) return
    setBusy(true); setMsg(null)
    try {
      const env = await acEnv(true)
      if (env.method === 'unavailable') { setMsg({ text: env.notes.join(' ') || 'Assetto Corsa was not found on this PC.', ok: false }); return }
      const pt: PoolTrack = { key: track.key, sim: 'ac', name: track.layoutName ? `${track.name} (${track.layoutName})` : track.name, type: 'club', origin: 'stock', folder: track.folder!, layout: track.layout }
      const spec = specForHotlap({ id: `dashboard-${Date.now().toString(36)}`, label: 'Free hot lap', kind: 'hotlap', model: car.id, skin: null, track: pt, driverName: profile.name || 'Driver', weathers: env.weathers, durationMin: 20 })
      const r = await api.ac.launch(spec)
      setMsg(r.ok ? { text: `Launching ${car.name} at ${pt.name} ${r.method === 'cm' ? 'through Content Manager' : 'directly (race.ini, original backed up and restored)'}. Drive a few laps: they are recorded from telemetry.`, ok: true } : { text: `Couldn't launch: ${r.error}`, ok: false })
    } catch (e) { setMsg({ text: (e as Error).message, ok: false }) } finally { setBusy(false) }
  }
  return (
    <div data-testid="ac-quick-launch" style={{ marginTop: 14 }}>
      {cars.length > 0 && tracks.length > 0 ? (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <select className="input" style={{ maxWidth: 230, fontSize: 12.5 }} value={car?.id ?? ''} onChange={(e) => setCarId(e.target.value)} aria-label="Car">{cars.map((c) => <option key={c.key} value={c.id}>{c.name}</option>)}</select>
          <select className="input" style={{ maxWidth: 260, fontSize: 12.5 }} value={track?.key ?? ''} onChange={(e) => setTrackKey(e.target.value)} aria-label="Track">{tracks.map((t) => <option key={t.key} value={t.key}>{t.layoutName ? `${t.name} (${t.layoutName})` : t.name}</option>)}</select>
          <button className="btn primary" onClick={launch} disabled={busy} data-testid="ac-launch-button" data-narrate="Launch Assetto Corsa"><Rocket size={15} /> {busy ? 'Launching…' : 'Launch Assetto Corsa'}</button>
        </div>
      ) : (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          <span className="dim" style={{ fontSize: 12.5 }}>No Assetto Corsa cars or tracks found yet. Add your AC folder in Garage → Sim connections, then rescan.</span>
          <button className="btn" onClick={rescan} disabled={scanning || carScanning} data-testid="ac-rescan"><RefreshCw size={14} /> {scanning || carScanning ? 'Scanning…' : 'Rescan content'}</button>
        </div>
      )}
      {msg && <div role="status" style={{ fontSize: 12, marginTop: 10, color: msg.ok ? 'var(--text-2)' : 'var(--amber, #ffb020)' }}>{msg.text}</div>}
    </div>
  )
}
