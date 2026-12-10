// v1.4.2 one-click "Launch in Assetto Corsa" for Challenge ladder stages and programme tests: the
// stage's track (from its Legends card's AC folder/layout, only if installed) in a car of the stage's
// class that's installed, as a solo hotlap session. The existing per-lap challenge validation still
// judges the laps (from telemetry), exactly as before.
import { Rocket } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { Challenge } from '@shared/challenges'
import { LEGENDS } from '@shared/legends'
import { specForHotlap, type PoolTrack } from '@shared/career'
import { api } from '../../lib/api'
import { acEnv } from '../../lib/acCareer'
import { useApp } from '../../lib/store'

export function acTrackForChallenge(c: Challenge, entries: { sim: string; folder?: string; layout?: string; name: string; key: string }[]): PoolTrack | null {
  const card = LEGENDS.cards.find((x) => x.id === c.track.card)
  const ac = card?.sims.find((s) => s.sim === 'ac')
  for (const id of ac?.ids ?? []) {
    const [folder, layout] = id.split('/')
    const hit = entries.find((e) => e.sim === 'ac' && e.folder?.toLowerCase() === folder.toLowerCase() && (!layout || (e.layout ?? '').toLowerCase() === layout.toLowerCase()))
    if (hit) return { key: hit.key, sim: 'ac', name: card ? `${card.venueName} — ${card.layoutName}` : hit.name, type: 'club', origin: 'stock', folder, layout }
  }
  return null
}

export function ChallengeAcLaunch({ c }: { c: Challenge }) {
  const { library, carLibrary, profile } = useApp()
  const track = useMemo(() => acTrackForChallenge(c, library.entries), [c.id, library.entries])
  const cars = useMemo(() => carLibrary.cars.filter((x) => x.sim === 'ac' && c.car.classes.includes(x.class)), [c.id, carLibrary.cars])
  const [car, setCar] = useState<string>('')
  const [msg, setMsg] = useState<string | null>(null)
  const pick = car || cars[0]?.id || ''
  const launch = async () => {
    if (!track || !pick) return
    const env = await acEnv(true)
    if (env.method === 'unavailable') { setMsg(env.notes.join(' ')); return }
    try {
      const spec = specForHotlap({ id: c.id, label: c.title, kind: c.kind === 'gate' ? 'programme' : 'challenge', model: pick, skin: null, track, driverName: profile.name || 'Driver', weathers: env.weathers, durationMin: Math.max(15, (c.endurance?.minDurationMin ?? 0) + 10) })
      const r = await api.ac.launch(spec)
      setMsg(r.ok ? `Launched ${r.method === 'cm' ? 'through Content Manager' : 'directly (race.ini backed up and restored after)'} — laps are judged live from telemetry.` : `Couldn't launch: ${r.error}`)
    } catch (e) { setMsg((e as Error).message) }
  }
  return (
    <div className="card" style={{ padding: 14, marginTop: 12 }} data-testid="challenge-ac-launch">
      <div className="row spread" style={{ gap: 10, flexWrap: 'wrap' }}>
        <div><b>Assetto Corsa</b> <span className="dim" style={{ fontSize: 12 }}>{track ? track.name : 'This stage’s track isn’t installed in AC (or has no AC version)'}</span></div>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', minWidth: 0 }}>
          {track && cars.length > 0 && <select className="input" style={{ padding: '4px 8px', fontSize: 12, maxWidth: 240 }} value={pick} onChange={(e) => setCar(e.target.value)} aria-label="Car">{cars.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
          <button className="btn sm primary" style={{ whiteSpace: 'nowrap', flexShrink: 0 }} disabled={!track || !pick} onClick={launch}><Rocket size={12} /> Launch in Assetto Corsa</button>
        </div>
      </div>
      {track && !cars.length && <div className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>No installed AC car of the class ({c.car.label}) found — scan your cars.</div>}
      {msg && <div className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>{msg}</div>}
    </div>
  )
}
