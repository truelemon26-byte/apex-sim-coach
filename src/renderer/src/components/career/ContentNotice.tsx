// v1.4.4 "New content detected" notice + "Rescan content" button (Career page).
import { motion } from 'framer-motion'
import { CarFront, MapPin, PackagePlus, RefreshCw, Repeat, X } from 'lucide-react'
import { useState } from 'react'
import { Card, CardHead } from '../ui'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'

export function RescanButton() {
  const scan = useCareer((s) => s.scanContent)
  const busy = useApp((s) => s.scanning || s.carScanning)
  const [running, setRunning] = useState(false)
  return (
    <button className="btn sm" data-testid="rescan-content" disabled={busy || running} title="Rescan Assetto Corsa / Content Manager cars and tracks"
      onClick={async () => { setRunning(true); try { const n = await scan({ reason: 'manual rescan' }); if (!n) useCareer.getState().setToast('Rescan complete: no new cars or tracks.', 'ok') } finally { setRunning(false) } }}>
      <RefreshCw size={13} className={busy || running ? 'spin' : undefined} /> {busy || running ? 'Scanning…' : 'Rescan content'}
    </button>
  )
}

export function ContentNotice() {
  const n = useCareer((s) => s.st.contentNotice)
  const dismiss = useCareer((s) => s.dismissContent)
  if (!n || n.seen) return null
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 16 }} data-testid="content-notice">
      <Card hover={false} style={{ padding: 16, borderColor: 'rgba(90,200,250,0.45)' }}>
        <CardHead icon={<PackagePlus size={16} />} title="New content detected"
          right={<button className="btn sm ghost" onClick={dismiss} aria-label="Dismiss"><X size={13} /> Got it</button>} />
        <div className="dim" style={{ fontSize: 12, marginBottom: 8 }}>Found by the rescan at {new Date(n.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}.</div>
        {n.newTracks.map((t) => (
          <div key={t.key} className="row" style={{ gap: 8, fontSize: 13, padding: '3px 0' }}><MapPin size={13} /> <span>{t.line}</span></div>
        ))}
        {n.newCars.length > 0 && (
          <div className="row" style={{ gap: 8, fontSize: 13, padding: '3px 0', alignItems: 'flex-start' }}><CarFront size={13} style={{ marginTop: 2 }} />
            <span>New car{n.newCars.length > 1 ? 's' : ''} in your AC install: {n.newCars.map((c) => c.name).join(', ')}. Career cars that use {n.newCars.length > 1 ? 'them' : 'it'} are now drivable in the Dealership; other mods can be added there with “Import mod list”.</span></div>
        )}
        {n.swaps.map((s, i) => (
          <div key={i} className="row" style={{ gap: 8, fontSize: 13, padding: '3px 0', color: '#ffd166' }}><Repeat size={13} />
            <span>Season {s.seasonNo}, round {s.round}: {s.to ? <>moved from {s.from} to <b>{s.to}</b></> : <>{s.from} has no installed replacement</>}. {s.reason}</span></div>
        ))}
        {n.carMissing && <div className="row" style={{ gap: 8, fontSize: 13, padding: '3px 0', color: '#ff6f8a' }} data-testid="content-car-missing"><CarFront size={13} /><span>Your season car {n.carMissing} is no longer installed in AC. Reinstall it in Content Manager before the next round; the calendar is unchanged.</span></div>}
        {n.removed.length > 0 && <div className="dim" style={{ fontSize: 12, marginTop: 6 }}>{n.removed.length} track layout{n.removed.length > 1 ? 's' : ''} no longer installed.</div>}
      </Card>
    </motion.div>
  )
}
