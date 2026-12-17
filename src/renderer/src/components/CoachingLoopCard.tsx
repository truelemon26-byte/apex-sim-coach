// Phase 2 (B4): the coaching loop. Debrief → weakest area → the Academy drill that trains it, one click away.
import { GraduationCap } from 'lucide-react'
import type { Session } from '@shared/types'
import { WEAKNESS_DRILL, coachingRecommendation } from '@shared/coach/coachingLoop'
import { Card, CardHead } from './ui'
import { useApp } from '../lib/store'

export function CoachingLoopCard({ session }: { session: Session | null | undefined }) {
  const rec = coachingRecommendation(session)
  const openAcademy = useApp((x) => x.openAcademy)
  return (
    <Card hover={false} style={{ marginTop: 18 }} data-testid="coaching-loop">
      <CardHead icon={<GraduationCap size={16} />} title="Your next drill" right={rec.ok && rec.kind ? <span className="chip amber">{WEAKNESS_DRILL[rec.kind].label}</span> : undefined} />
      {!rec.ok && <p className="dim" style={{ margin: 0 }}>{rec.message}</p>}
      {rec.ok && (
        <>
          <p style={{ marginTop: 0 }}>{rec.corner ? <>Weakest corner: <strong>{rec.corner}</strong>. </> : null}{rec.basis === 'corners' ? 'Measured from your corner traces against your best lap.' : 'Measured from your lap times this session.'}</p>
          {rec.evidence.length > 0 && <ul style={{ margin: '0 0 12px', paddingLeft: 18, fontSize: 13 }}>{rec.evidence.map((e) => <li key={e}>{e}</li>)}</ul>}
          {rec.month != null && rec.weekId && (
            <button className="btn" onClick={() => openAcademy(rec.month!, rec.weekId!)} data-testid="coaching-loop-open">
              Open {rec.moduleCode ? `${rec.moduleCode} · ` : ''}{rec.weekTitle ?? rec.moduleTitle}{rec.drillTitle ? ` (drill: ${rec.drillTitle})` : ''}
            </button>
          )}
        </>
      )}
    </Card>
  )
}
