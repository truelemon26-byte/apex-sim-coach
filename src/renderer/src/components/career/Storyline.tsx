// Dynamic storyline: chapters come from real wins, podiums, rival battles, promotions and slumps.
import { BookOpen } from 'lucide-react'
import { useMemo } from 'react'
import { advanceStory, dismissStoryBeat, storySummary } from '@shared/career'
import { Card, CardHead } from '../ui'
import { useCareer } from '../../lib/career'

export function StoryHubCard({ onOpen }: { onOpen?: () => void }) {
  const st = useCareer((s) => s.st)
  const s = useMemo(() => storySummary(st), [st])
  if (!st.started) return null
  return (
    <Card style={{ padding: 16, marginBottom: 16 }} data-testid="story-hub-card">
      <CardHead icon={<BookOpen size={16} />} title={s.headline} right={onOpen && <button className="btn sm" data-testid="story-open" onClick={onOpen}>Storyline</button>} />
      <div className="dim" style={{ fontSize: 12.5 }}>{s.league}. {s.nextHint}</div>
    </Card>
  )
}

export function Storyline() {
  const st = useCareer((s) => s.st)
  const { act } = useCareer()
  const s = useMemo(() => storySummary(advanceStory(st)), [st])
  return (
    <div data-testid="storyline">
      <div className="card" style={{ padding: '22px 26px', marginBottom: 16 }}>
        <div className="eyebrow">Storyline · {s.league}</div>
        <div style={{ fontSize: 36, fontWeight: 900, letterSpacing: '-0.03em' }} data-testid="story-headline">{s.headline}</div>
        <div className="dim" style={{ fontSize: 13, marginTop: 6 }} data-testid="story-next">{s.nextHint}</div>
      </div>
      {s.pending[0] && (
        <div className="card" style={{ padding: 16, marginBottom: 12 }} data-testid="story-beat-card">
          <b>{s.pending[0].title}</b>
          <div className="dim" style={{ fontSize: 13, marginTop: 4 }}>{s.pending[0].line}</div>
          <button className="btn sm" style={{ marginTop: 10 }} data-testid="story-beat-continue" onClick={() => act((x) => dismissStoryBeat(x, s.pending[0].id))}>Continue</button>
        </div>
      )}
      <div className="eyebrow">Chapters so far</div>
      <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
        {s.recent.length === 0 && <div className="dim" style={{ fontSize: 13 }}>No chapters yet. The first real result starts the story.</div>}
        {s.recent.map((b) => (
          <div key={b.id} className="card" style={{ padding: 12 }} data-testid={'beat-' + b.id}>
            <div className="eyebrow">{b.kind}</div>
            <b>{b.title}</b>
            <div className="dim" style={{ fontSize: 12.5, marginTop: 4 }}>{b.line}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
