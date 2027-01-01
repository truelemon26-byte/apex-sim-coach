// Realistic FIA/ACO-grounded Career Progression Ladder card:
// Shows all three independent branches (Hot Hatch → Touring → GT4 → GT3 → Endurance Hypercar,
// Karting → F4/FR → F3 → F2 → F1 with FIA Super Licence meter + F3 → GT3 crossover,
// and FIA Rally Pyramid up to WRC Rally1), with regional progression ticks and Team Offer status.
import { Award, Check, Flag, Lock, Mail, Trophy } from 'lucide-react'
import { acceptBranchOffer, branchSummary, declineBranchOffer, levelLabel, reopenBranchOffer } from '@shared/career'
import { Card, CardHead } from '../ui'
import { useCareer } from '../../lib/career'

export function CareerLadderCard() {
  const { st, act } = useCareer()
  const home = st.ladder?.home ?? 'british'
  const branches = branchSummary(st)
  return (
    <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="career-branches-ladder">
      <CardHead icon={<Trophy size={16} />} title="Career progression ladders" right={<span className="dim" style={{ fontSize: 11 }}>Top 3 promotes National → European → International · Win International (or 40 SL pts for F1) + accept Team Offer</span>} />
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 12, marginTop: 8 }}>
        {branches.map((b) => (
          <div key={b.id} data-testid={'branch-' + b.id} style={{ padding: 14, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
            <div className="row spread" style={{ gap: 8, flexWrap: 'wrap' }}>
              <b style={{ fontSize: 14 }}>{b.title}</b>
              <span className="chip" style={{ fontSize: 10 }}><Award size={10} /> {b.pinnacleLabel}</span>
            </div>
            <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>{b.subtitle}</div>
            {b.superLicence && (
              <div data-testid="fia-super-licence-meter" className="row spread" style={{ marginTop: 8, padding: '6px 10px', borderRadius: 8, border: '1px solid var(--line)', background: b.superLicence.qualified ? 'rgba(53,242,154,0.08)' : 'rgba(255,255,255,0.03)', fontSize: 11.5 }}>
                <span>FIA Super Licence (last 3 seasons)</span>
                <b style={{ color: b.superLicence.qualified ? 'var(--green)' : undefined }}>{b.superLicence.points} / {b.superLicence.required} pts{b.superLicence.qualified ? ' ✓' : ''}</b>
              </div>
            )}
            <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
              {b.steps.map((step) => {
                const stt = step.status
                const badgeCls = stt === 'accepted' ? 'green' : stt === 'pending' ? 'amber' : ''
                const badgeTxt = stt === 'accepted'
                  ? 'Unlocked ✓'
                  : stt === 'pending'
                    ? 'Team Offer in inbox'
                    : stt === 'declined'
                      ? 'Offer declined'
                      : step.superLicence
                        ? `SL ${step.superLicence.points}/${step.superLicence.required} pts`
                        : 'Locked (' + step.winsCount + '/3)'
                return (
                  <div key={step.offer.id} data-testid={'branch-step-' + step.offer.id} data-status={stt} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--line)', background: stt === 'accepted' ? 'rgba(53,242,154,0.05)' : stt === 'pending' ? 'rgba(255,176,32,0.07)' : 'transparent' }}>
                    <div className="row spread" style={{ gap: 6, flexWrap: 'wrap' }}>
                      <b style={{ fontSize: 12.5 }}>
                        {step.sourceSeriesName} → {step.offer.title}
                        {step.offer.pinnacle && <span className="chip amber" style={{ fontSize: 9.5, marginLeft: 6 }}>Pinnacle</span>}
                        {step.offer.crossover && <span className="chip" style={{ fontSize: 9.5, marginLeft: 6 }}>Crossover</span>}
                      </b>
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
                      <span className="chip" style={{ fontSize: 10, opacity: 0.8 }}>{step.offer.fiaGrade}</span>
                    </div>
                    <div className="dim" style={{ fontSize: 11, marginTop: 5 }}>Unlocks: {step.offer.unlockSummary}</div>
                    {stt === 'pending' && (
                      <div className="row" style={{ gap: 6, marginTop: 8 }}>
                        <button className="btn primary" data-testid={'accept-branch-' + step.offer.id} onClick={() => act((s) => acceptBranchOffer(s, step.offer.id), { ok: 'Accepted ' + step.offer.teamName + ' offer (' + step.offer.title + ')!' })}>
                          <Flag size={13} /> Accept {step.offer.teamName} offer
                        </button>
                        <button className="btn" data-testid={'decline-branch-' + step.offer.id} onClick={() => act((s) => declineBranchOffer(s, step.offer.id), { ok: 'Offer declined — you can reopen it any time.' })}>Decline</button>
                      </div>
                    )}
                    {stt === 'declined' && (
                      <div className="row" style={{ gap: 6, marginTop: 8 }}>
                        <button className="btn" data-testid={'reopen-branch-' + step.offer.id} onClick={() => act((s) => reopenBranchOffer(s, step.offer.id), { ok: 'Offer reopened.' })}>Reopen offer</button>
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
