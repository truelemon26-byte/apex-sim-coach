// v1.5.45–v1.5.46 Career Progression Branches card:
// Shows all three independent branches (Hot Hatch → Supercar/Hypercar/GT, Karting → F3 → F2 → F1, and Rally → Touring Car → Endurance),
// with National / European / International P1 win ticks and Team Offer status.
import { Check, Flag, Lock, Mail, Trophy } from 'lucide-react'
import { acceptBranchOffer, branchSummary, declineBranchOffer, levelLabel, reopenBranchOffer } from '@shared/career'
import { Card, CardHead } from '../ui'
import { useCareer } from '../../lib/career'

export function CareerLadderCard() {
  const { st, act } = useCareer()
  const home = st.ladder?.home ?? 'british'
  const branches = branchSummary(st)
  return (
    <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="career-branches-ladder">
      <CardHead icon={<Trophy size={16} />} title="Career progression branches" right={<span className="dim" style={{ fontSize: 11 }}>Win P1 at National, European & International + accept Team Offer to step up</span>} />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 12, marginTop: 8 }}>
        {branches.map((b) => (
          <div key={b.id} data-testid={'branch-' + b.id} style={{ padding: 14, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
            <div className="row spread" style={{ gap: 8 }}>
              <b style={{ fontSize: 14 }}>{b.title}</b>
              <span className="chip" style={{ fontSize: 10 }}>Independent path</span>
            </div>
            <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>{b.subtitle}</div>
            <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
              {b.steps.map((step) => {
                const stt = step.status
                const badgeCls = stt === 'accepted' ? 'green' : stt === 'pending' ? 'amber' : ''
                const badgeTxt = stt === 'accepted' ? 'Unlocked ✓' : stt === 'pending' ? 'Team Offer in inbox' : stt === 'declined' ? 'Offer declined' : 'Locked (' + step.winsCount + '/3)'
                return (
                  <div key={step.offer.id} data-testid={'branch-step-' + step.offer.id} data-status={stt} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--line)', background: stt === 'accepted' ? 'rgba(53,242,154,0.05)' : stt === 'pending' ? 'rgba(255,176,32,0.07)' : 'transparent' }}>
                    <div className="row spread" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <b style={{ fontSize: 12.5 }}>{step.sourceSeriesName} → {step.offer.title}</b>
                      <span className={'chip ' + badgeCls} style={{ fontSize: 10 }}>{stt === 'locked' && <Lock size={10} />}{stt === 'pending' && <Mail size={10} />}{stt === 'accepted' && <Check size={10} />} {badgeTxt}</span>
                    </div>
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                      {(['national', 'european', 'international'] as const).map((lv) => {
                        const ok = step.wins[lv]
                        return (
                          <span key={lv} data-testid={'branch-win-' + step.offer.id + '-' + lv} data-won={ok ? '1' : '0'} className={'chip ' + (ok ? 'green' : '')} style={{ fontSize: 10.5, opacity: ok ? 1 : 0.65 }}>
                            {ok ? '✓' : '✗'} {levelLabel(lv, home)}
                          </span>
                        )
                      })}
                    </div>
                    <div className="dim" style={{ fontSize: 11, marginTop: 5 }}>Unlocks: {step.offer.unlockSummary}</div>
                    {stt === 'pending' && (
                      <div className="row" style={{ gap: 6, marginTop: 8 }}>
                        <button className="btn primary sm" data-testid={'accept-branch-' + step.offer.id} onClick={() => act((s) => acceptBranchOffer(s, step.offer.id), { ok: 'Team offer accepted! New series unlocked.', say: 'Offer signed. Welcome to the next tier.' })}>
                          <Flag size={11} /> Accept {step.offer.teamName} Offer
                        </button>
                        <button className="btn ghost sm" onClick={() => act((s) => declineBranchOffer(s, step.offer.id), { ok: 'Offer declined.' })}>Decline</button>
                      </div>
                    )}
                    {stt === 'declined' && (
                      <div className="row" style={{ gap: 6, marginTop: 8 }}>
                        <button className="btn sm" onClick={() => act((s) => acceptBranchOffer(reopenBranchOffer(s, step.offer.id), step.offer.id), { ok: 'Team offer accepted! New series unlocked.' })}>
                          Re-open & Accept Offer
                        </button>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}
