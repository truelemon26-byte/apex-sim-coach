// v1.4.2 Rivals: challenge inbox + roster with rating bands and head-to-head.
import { Mail, Swords, Info } from 'lucide-react'
import { StepGuide } from '../../components/career/guide'
import { useCtx } from './ctx'
import { CHALLENGE_BAND, REP_ACCEPT, REP_DECLINE, REP_EXPIRE, REP_WIN } from '@shared/career/rivals'
import { Card, CardHead } from '../../components/ui'
import { ChallengeCard, RivalRoster } from '../../components/career/rivals'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { RivalFaceOff } from '../../components/career/ceremonies'

export function Rivals() {
  const { st } = useCareer()
  const { go } = useCtx()
  const live = st.challenges.filter((c) => c.status === 'open' || c.status === 'accepted')
  const past = st.challenges.filter((c) => !(c.status === 'open' || c.status === 'accepted')).slice(-8).reverse()
  const name = useApp((x) => x.profile?.name) || 'You'
  const top = live[0]
  const foe = top ? st.rivalRoster.find((p) => p.id === top.rivalId) : undefined
  return (
    <div>
      {top && <Card hover={false} style={{ padding: 18, marginBottom: 16 }} data-testid="rivals-faceoff"><CardHead icon={<Swords size={16} />} title="Showdown" right={<span className="dim" style={{ fontSize: 11 }}>{top.track.name}</span>} />
        <RivalFaceOff key={top.id} soundKey={top.id} me={{ name, colour: '#ffffff', sub: 'Reputation ' + st.reputation }} rival={{ name: top.rivalName, colour: '#ff2d55', ...(foe ? { rivalry: foe.rivalry } : {}) }} line={top.rivalName + ' has thrown down the gauntlet at ' + top.track.name + '.'} /></Card>}
      <Card hover={false} style={{ padding: 18 }}>
        <CardHead icon={<Mail size={16} />} title="Challenges" right={<span className="dim" style={{ fontSize: 11 }}>Reputation {st.reputation} · declined or expired challenges cost 1 · a FIXTURE result never pays</span>} />
        <div style={{ display: 'grid', gap: 8 }}>{live.map((c) => <ChallengeCard key={c.id} c={c} />)}</div>
        {!live.length && <div className="dim" style={{ fontSize: 13 }}>No open challenges. Rivals near your level send them as your career goes on — more often as rivalries build.</div>}
        {past.length > 0 && <><div className="eyebrow" style={{ marginTop: 14 }}>Past challenges</div><div style={{ display: 'grid', gap: 8, marginTop: 6 }}>{past.map((c) => <ChallengeCard key={c.id} c={c} />)}</div></>}
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
        <CardHead icon={<Swords size={16} />} title="Rival roster" />
        <RivalRoster />
        {!st.rivalRoster.length && <button className="btn primary sm" style={{ marginTop: 10 }} onClick={() => go('season')}>Start a season</button>}
      </Card>
      <div style={{ marginTop: 16 }}>
        <StepGuide testid="rivals-guide" icon={<Info size={16} />} title="How rivals work"
          steps={[
            <>Every season fills the grid with named AI drivers from your car’s class. Each one keeps their own pace band (front-runner, midfield or backmarker) and aggression, so they don’t all fight for pole.</>,
            <>Racing close to someone builds a rivalry. The rivals you meet most and finish nearest to challenge you more often.</>,
            <>Only rivals within ±{CHALLENGE_BAND} AI points of your measured level can challenge you. Your level comes from your real AC race pace once you have races, and from the career’s suggestion before that.</>,
            <>A challenge names the track, the format and which car from your garage you must use. It launches in AC like any other event. Accepting earns +{REP_ACCEPT} reputation, declining costs {Math.abs(REP_DECLINE)} and letting it expire costs {Math.abs(REP_EXPIRE)}. A win adds +{REP_WIN} plus any stake.</>,
            <>Credit stakes are held when you accept and paid back double if you win. If an accepted challenge expires unraced, the stake comes back. A FIXTURE or demo result never pays.</>
          ]} />
      </div>
    </div>
  )
}
