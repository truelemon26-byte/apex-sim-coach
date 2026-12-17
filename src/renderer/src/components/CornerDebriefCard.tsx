// v1.5.33 corner-by-corner debrief card (Coach page and the post-race debrief).
import { Flag } from 'lucide-react'
import type { Session } from '@shared/types'
import { cornerDebrief } from '@shared/coach/cornerDebrief'
import { Card, CardHead } from './ui'

const signed = (v: number | null, unit: string) => (v == null ? '—' : (v > 0 ? '+' : '') + v.toFixed(unit === ' m' ? 0 : 1) + unit)

export function CornerDebriefCard({ session }: { session: Session | null | undefined }) {
  const d = cornerDebrief(session)
  return (
    <Card hover={false} style={{ marginTop: 18 }} data-testid="corner-debrief">
      <CardHead icon={<Flag size={16} />} title="Corner by corner" right={d.ok ? <span className="chip green">{d.totalGain > 0 ? '≈ ' + d.totalGain.toFixed(2) + 's per lap' : 'No gap'}</span> : undefined} />
      {!d.ok && <p className="dim" style={{ margin: 0 }}>{d.message}</p>}
      {d.ok && (
        <>
          <p className="dim" style={{ marginTop: 0, fontSize: 13 }}>Lap {d.bestLap} (your best) against lap{d.lapsCompared.length === 1 ? '' : 's'} {d.lapsCompared.join(', ')}. Time available is what your other laps lost in each corner.</p>
          {d.message && <p style={{ margin: '0 0 10px' }}>{d.message}</p>}
          {d.rows.length > 0 && (
            <table className="data">
              <thead><tr><th>Corner</th><th>Available</th><th>Braking</th><th>Apex speed</th><th>Throttle</th><th>What to do</th></tr></thead>
              <tbody>{d.rows.map((r) => (
                <tr key={r.index}>
                  <td>{r.name} <span className="dim">({r.direction})</span></td>
                  <td className="mono up">{r.gain.toFixed(2)}s</td>
                  <td className="mono" title="Negative: you braked earlier than on your best lap">{signed(r.brakeDelta, ' m')}</td>
                  <td className="mono" title="Apex speed your best lap carried over your other laps">{signed(r.apexSpeedLoss, ' km/h')}</td>
                  <td className="mono" title="Positive: you picked up the throttle later than on your best lap">{signed(r.pickupDelta, ' m')}</td>
                  <td style={{ fontSize: 13 }}>{r.advice.length ? r.advice.join(' ') : 'Close to your best lap.'}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
          {d.carNotes.length > 0 && <ul style={{ margin: '12px 0 0', paddingLeft: 18, fontSize: 13 }}>{d.carNotes.map((n) => <li key={n}>{n}</li>)}</ul>}
        </>
      )}
    </Card>
  )
}
