// v1.4.2 Rivals: challenge inbox + roster with rating bands and head-to-head.
import { Mail, Swords } from 'lucide-react'
import { Card, CardHead } from '../../components/ui'
import { ChallengeCard, RivalRoster } from '../../components/career/rivals'
import { useCareer } from '../../lib/career'

export function Rivals() {
  const { st } = useCareer()
  const live = st.challenges.filter((c) => c.status === 'open' || c.status === 'accepted')
  const past = st.challenges.filter((c) => !(c.status === 'open' || c.status === 'accepted')).slice(-8).reverse()
  return (
    <div>
      <Card hover={false} style={{ padding: 18 }}>
        <CardHead icon={<Mail size={16} />} title="Challenges" right={<span className="dim" style={{ fontSize: 11 }}>Reputation {st.reputation} · declined or expired challenges cost 1 · a FIXTURE result never pays</span>} />
        <div style={{ display: 'grid', gap: 8 }}>{live.map((c) => <ChallengeCard key={c.id} c={c} />)}</div>
        {!live.length && <div className="dim" style={{ fontSize: 13 }}>No open challenges. Rivals near your level send them as your career goes on — more often as rivalries build.</div>}
        {past.length > 0 && <><div className="eyebrow" style={{ marginTop: 14 }}>Past challenges</div><div style={{ display: 'grid', gap: 8, marginTop: 6 }}>{past.map((c) => <ChallengeCard key={c.id} c={c} />)}</div></>}
      </Card>
      <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
        <CardHead icon={<Swords size={16} />} title="Rival roster" />
        <RivalRoster />
      </Card>
    </div>
  )
}
