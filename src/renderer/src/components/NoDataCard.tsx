import { Gauge, LayoutDashboard, Play } from 'lucide-react'
import { Card } from './ui'
import { useApp } from '../lib/store'
import { EMPTY_MESSAGE } from '@shared/profile/simOverview'

/** v1.4.8 shared "nothing recorded yet" panel: never a dead end (always offers Live telemetry and the Dashboard). */
export function NoDataCard({ line, compact = false }: { line: string; compact?: boolean }) {
  const go = useApp((s) => s.go)
  return (
    <Card hover={false} data-testid="no-data-card" style={{ textAlign: 'center', padding: compact ? '22px 18px' : '34px 24px' }}>
      <div aria-hidden style={{ width: 44, height: 44, borderRadius: 44, margin: '0 auto 10px', display: 'grid', placeItems: 'center', background: 'rgba(255,45,85,0.12)', border: '1px solid rgba(255,45,85,0.4)' }}><Gauge size={20} /></div>
      <div style={{ fontFamily: 'var(--display)', fontSize: 22, fontWeight: 800, fontStyle: 'italic', textTransform: 'uppercase', letterSpacing: '0.02em' }} data-testid="no-data-heading">{EMPTY_MESSAGE.heading}</div>
      <p className="muted" style={{ maxWidth: 460, margin: '8px auto 0', fontSize: 13.5, lineHeight: 1.55 }}>{line}</p>
      <div className="row" style={{ gap: 8, justifyContent: 'center', marginTop: 14, flexWrap: 'wrap' }}>
        <button className="btn primary" onClick={() => go('dashboard')} data-testid="no-data-dashboard"><LayoutDashboard size={14} /> Launch a sim from the Dashboard</button>
        <button className="btn" onClick={() => go('live')} data-testid="no-data-live"><Play size={14} /> Live telemetry</button>
      </div>
    </Card>
  )
}
