// v1.5.36 tier identity card: the season's tier profile (GT4 / GT3 / Endurance / Formula / Touring / Clubman) with its
// signature calendar, weekend format, prize and reputation scaling and flavour. All values come from tierProfiles.ts.
import { Flag } from 'lucide-react'
import { LATER_TIERS, TIER_PROFILES, tierProfileFor, type TierProfile } from '@shared/career'
import { Card, CardHead } from '../ui'

export function TierProfileCard({ profile, compact }: { profile: TierProfile; compact?: boolean }) {
  return (
    <div data-testid={'tier-profile-' + profile.key} style={{ padding: compact ? 10 : 0 }}>
      <div className="row spread"><b style={{ fontSize: compact ? 13.5 : 16 }}>{profile.label}</b><span className="chip">Prize ×{profile.prizeScale.toFixed(2)} · +{profile.repPerPodium} rep per podium</span></div>
      <div className="dim" style={{ fontSize: 12, marginTop: 4 }}>{profile.identity}</div>
      <div style={{ fontSize: 12, marginTop: 6 }}><b>{profile.weekend.name}:</b> {profile.weekend.sessions.join(' → ')} · {profile.weekend.qualifying}{profile.weekend.pitWindow ? ' · Pit window: ' + profile.weekend.pitWindow : ''}</div>
      {!compact && profile.weekend.notes.length > 0 && <ul style={{ margin: '4px 0 0', paddingLeft: 18, fontSize: 12 }}>{profile.weekend.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
      <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>Signature venues: {profile.signatureVenues.join(', ')}</div>
      {!compact && <div className="dim" style={{ fontSize: 11.5, marginTop: 4, fontStyle: 'italic' }}>{profile.teamFlavour}</div>}
    </div>
  )
}

/** Season planner card: the running season's profile plus the four later tiers to aim for. */
export function TierLadderCard({ series }: { series?: string }) {
  const current = series ? tierProfileFor(series) : null
  return (
    <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="tier-ladder">
      <CardHead icon={<Flag size={16} />} title="Tier identity" right={<span className="dim" style={{ fontSize: 11 }}>Prize money and reputation scale with the tier</span>} />
      {current && <div style={{ marginBottom: 12 }}><div className="eyebrow">This season</div><TierProfileCard profile={current} /></div>}
      <div className="eyebrow">Later tiers</div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10, marginTop: 6 }}>
        {LATER_TIERS.map((k) => <div key={k} style={{ border: '1px solid var(--line)', borderRadius: 12 }}><TierProfileCard profile={TIER_PROFILES[k]} compact /></div>)}
      </div>
    </Card>
  )
}
