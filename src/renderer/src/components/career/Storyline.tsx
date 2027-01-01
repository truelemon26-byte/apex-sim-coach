// Career Chronicle (Storyline): pure career progress, wins, podiums, titles, promotions, contracts & key moments.
import { BookOpen, Flag, Trophy } from 'lucide-react'
import { useEffect, useMemo, useRef } from 'react'
import { SPONSORS, dismissStoryBeat, driverAge, fiaDriverCategory, storySummary, type CareerState } from '@shared/career'
import { Card, CardHead } from '../ui'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { playSfxEvent } from '../../lib/voiceover'
import { BeatBackdrop, StoryBeatCard, useCeremonyCalm } from './ceremonies'

const sponsorNameOf = (st: CareerState) => SPONSORS.find((s) => s.id === st.sponsors[0]?.id)?.name

export function useStory() {
  const st = useCareer((s) => s.st)
  return useMemo(() => storySummary(st, sponsorNameOf(st)), [st])
}

export function StoryHubCard({ onOpen }: { onOpen: () => void }) {
  const sum = useStory()
  const latest = sum.seen.at(-1)
  return (
    <Card hover style={{ padding: 18, cursor: 'pointer' }} onClick={onOpen} data-testid="story-hub-card">
      <CardHead icon={<BookOpen size={15} />} title="Career Chronicle" right={<span className="chip" style={{ borderColor: sum.act.colour }}>Stage {sum.act.act} · {sum.act.title}</span>} />
      <div style={{ fontSize: 13, marginTop: 6 }}>{latest ? <><b>{latest.title}</b> — <span className="dim">{latest.line}</span></> : <span className="dim">{sum.act.strap}</span>}</div>
      <div className="row dim" style={{ gap: 14, fontSize: 11.5, marginTop: 10 }}>
        <span>Races: <b>{sum.facts.races}</b></span>
        <span>Podiums: <b>{sum.facts.podiums}</b></span>
        <span>Wins: <b>{sum.facts.wins}</b></span>
        <span>Titles: <b>{sum.facts.titles}</b></span>
      </div>
    </Card>
  )
}

export function StoryBeatLayer() {
  const { st, act } = useCareer()
  const calm = useCeremonyCalm()
  const sfx = useApp((s) => s.settings.sfx)
  const sum = useStory()
  const next = sum.pending[0]
  const played = useRef<string | null>(null)
  useEffect(() => {
    if (next && played.current !== next.id) {
      played.current = next.id
      if (sfx !== false) playSfxEvent('sfx.invite')
    }
  }, [next?.id, sfx])
  if (!next || !st.started) return null
  return (
    <BeatBackdrop calm={calm} onDismiss={() => act((s) => dismissStoryBeat(s, next.id))}>
      <StoryBeatCard beat={next} calm={calm} onDismiss={() => act((s) => dismissStoryBeat(s, next.id))} />
    </BeatBackdrop>
  )
}

export function Storyline() {
  const st = useCareer((s) => s.st)
  const sum = useStory()
  const age = driverAge(st)
  const cat = fiaDriverCategory(st)
  return (
    <div style={{ display: 'grid', gap: 16 }} data-testid="storyline-page">
      <Card hover={false} style={{ padding: 22, background: 'linear-gradient(120deg, rgba(34,211,238,0.08), rgba(10,12,20,0.6) 65%)' }}>
        <div className="eyebrow">Career Chronicle · Stage {sum.act.act} of 5</div>
        <div style={{ fontSize: 34, fontWeight: 900, letterSpacing: '-0.03em' }}>{sum.act.title}</div>
        <div className="dim" style={{ marginTop: 6, fontSize: 13.5 }}>{sum.act.strap}</div>
        <div className="row" style={{ gap: 16, flexWrap: 'wrap', marginTop: 14, fontSize: 12.5 }}>
          <span>Age: <b>{age}</b></span>
          <span>FIA Category: <b>{cat.category}</b></span>
          <span>Starts: <b>{sum.facts.races}</b></span>
          <span>Podiums: <b>{sum.facts.podiums}</b></span>
          <span>Wins: <b>{sum.facts.wins}</b></span>
          <span>Titles: <b>{sum.facts.titles}</b></span>
          <span>Licences: <b>{sum.facts.licences}</b></span>
        </div>
      </Card>

      <Card hover={false} style={{ padding: 18 }}>
        <CardHead icon={<Flag size={15} />} title="Career Progression Stages" />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 10, marginTop: 10 }}>
          {sum.acts.map((a) => {
            const done = a.act < sum.act.act
            const cur = a.act === sum.act.act
            return (
              <div key={a.act} style={{ padding: 12, borderRadius: 10, border: `1px solid ${cur ? a.colour : 'var(--line)'}`, opacity: a.act > sum.act.act ? 0.5 : 1 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: a.colour }}>Stage {a.act}{done ? ' · Complete' : cur ? ' · Current' : ''}</div>
                <div style={{ fontWeight: 700, fontSize: 13, marginTop: 3 }}>{a.title}</div>
                <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>{a.strap}</div>
              </div>
            )
          })}
        </div>
      </Card>

      <Card hover={false} style={{ padding: 18 }}>
        <CardHead icon={<Trophy size={15} />} title={`Key Career Moments (${sum.seen.length})`} />
        {sum.seen.length === 0 ? (
          <div className="dim" style={{ fontSize: 13, marginTop: 8 }}>Complete your first race to begin recording career milestones.</div>
        ) : (
          <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
            {[...sum.seen].reverse().map((b) => (
              <div key={b.id} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
                <div className="row spread" style={{ fontSize: 12 }}>
                  <b>{b.title}</b>
                  <span className="dim">Stage {b.act}{b.seenAt ? ` · ${b.seenAt.slice(0, 10)}` : ''}</span>
                </div>
                <div className="dim" style={{ fontSize: 12.5, marginTop: 4 }}>{b.line}</div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
