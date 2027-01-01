import { motion } from 'framer-motion'
import { Award, Briefcase, Handshake, Trophy } from 'lucide-react'
import { SPONSORS, SPONSOR_ARCHETYPE_LABEL, SPONSOR_TIER_LABEL, TEAMS, acceptBranchOffer, acceptSeat, contractLabel, contractRemaining, contractSalary, declineBranchOffer, declineSeat, dropSponsor, fmtCr, hasStoryFlag, licenceGrade, moraleRetainerBonus, negotiateSeat, negotiationChance, pendingBranchOffers, seatOffers, signSponsor, signTeam, sponsorArchetype, sponsorSlotCount, sponsorTier, sponsorUnlockText, teamObjectives, teamOffers, teammateView } from '@shared/career'
import { Users, Target, FileSignature } from 'lucide-react'
import { Card, CardHead } from '../../components/ui'
import { DriverPhoto } from '../../components/career/photos'
import { RaceTrophyModel } from '../../components/career/RaceTrophyModel'
import { useApp } from '../../lib/store'
import { useCareer } from '../../lib/career'
import { brandLogo } from '../../lib/brandLogos'
import { buildContractDocument } from '@shared/career'
import { OfficialContractDocument } from '../../components/career/OfficialDocument'

export function Team() {
  const { st, act } = useCareer()
  const driverName = useApp((x) => x.profile.name) || 'Driver'
  const offers = teamOffers(st)
  const branchOffers = pendingBranchOffers(st)
  const team = st.team ? TEAMS.find((t) => t.id === st.team!.id) : null
  const activeTeamName = st.team ? (TEAMS.find((t) => t.id === st.team!.id)?.name ?? st.team.id) : st.funding?.reserveRole?.teamName ?? null
  const activeContractDoc = activeTeamName ? buildContractDocument({
    teamName: activeTeamName,
    driverName,
    series: st.funding?.reserveRole?.series ?? st.seasons.find((s) => s.id === st.currentSeason)?.series ?? 'touring',
    seatType: st.funding?.reserveRole ? 'reserve' : st.funding?.payDriverSeatActive ? 'pay' : 'merit',
    lengthSeasons: 2,
    optionYear: true,
    salaryPerRound: st.funding?.reserveRole?.retainerPerRound ?? contractSalary(st),
    seasonContribution: st.funding?.payDriverSeatActive?.seasonFeePaid,
    releaseClauseFee: 6000,
    issueDate: st.calendar?.date ?? '2026-03-01',
    career: st
  }) : null
  return (
    <div>
      {activeContractDoc && <OfficialContractDocument doc={activeContractDoc} />}
      {branchOffers.length > 0 && (
        <Card hover={false} style={{ padding: 18, marginBottom: 16 }} data-testid="team-branch-offers">
          <CardHead icon={<Award size={16} />} title="Career Step-Up Team Offers" right={<span className="chip amber" style={{ fontSize: 10.5 }}>Earned by winning National, European & International</span>} />
          <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
            {branchOffers.map((bo) => (
              <div key={bo.id} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--accent)', background: 'rgba(255,45,85,0.06)' }}>
                <div className="row spread"><b>{bo.teamName} · {bo.title}</b><span className="chip green" style={{ fontSize: 10 }}>3/3 Championships Won</span></div>
                <div className="dim" style={{ fontSize: 12, marginTop: 4 }}>Unlocks: {bo.unlockSummary}</div>
                <div className="row" style={{ gap: 8, marginTop: 8 }}>
                  <button className="btn primary sm" onClick={() => act((s) => acceptBranchOffer(s, bo.id), { ok: 'Team offer accepted! New series unlocked.', say: 'Signed! The next tier is open.' })}>Accept Team Offer</button>
                  <button className="btn ghost sm" onClick={() => act((s) => declineBranchOffer(s, bo.id), { ok: 'Offer declined.' })}>Decline</button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
      <div className="grid" data-tour="sponsors" style={{ gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <Card hover={false} style={{ padding: 18 }}>
          <CardHead icon={<Handshake size={16} />} title="Sponsors" right={<span className="dim" style={{ fontSize: 11 }}>{st.sponsors.length}/{sponsorSlotCount(st)} slots · retainer paid per round entered</span>} />
          {([1, 2, 3, 4] as const).map((tier) => (
            <div key={tier} data-testid={`sponsor-tier-${tier}`} style={{ marginTop: 10 }}>
              <div className="eyebrow">{SPONSOR_TIER_LABEL[tier]} tier · {SPONSORS.filter((s) => sponsorTier(s) === tier).length} sponsors</div>
              {SPONSORS.filter((s) => sponsorTier(s) === tier).map((s) => {
                const on = st.sponsors.find((x) => x.id === s.id)
                const locked = licenceGrade(st) < s.minLicenceGrade ? `Needs a grade ${s.minLicenceGrade} licence` : !hasStoryFlag(st, s.requiresFlag) ? 'Storyline deal: unlocked by a story choice' : null
                return (
                  <div key={s.id} data-testid={`sponsor-${s.id}`} data-locked={!!locked} style={{ padding: 12, borderRadius: 12, marginTop: 8, border: `1px solid ${on ? s.colour : 'var(--line)'}`, background: on ? `${s.colour}14` : 'rgba(255,255,255,0.02)', opacity: locked && !on ? 0.6 : 1 }}>
                    <div className="row spread"><b style={{ color: s.colour, display: 'flex', alignItems: 'center', gap: 8 }}>{brandLogo(s.logo) && <img src={brandLogo(s.logo)!} alt="" width={22} height={22} style={{ objectFit: 'contain' }} />}{s.name}</b><span className="mono" style={{ fontSize: 12 }}>{fmtCr(on?.retainer ?? s.retainer)}/round{on && moraleRetainerBonus(st, on.retainer ?? s.retainer) ? ` +${fmtCr(moraleRetainerBonus(st, on.retainer ?? s.retainer))} morale` : ''}</span></div>
                    {on && <div className="dim" data-testid={`sponsor-length-${s.id}`} style={{ fontSize: 12, marginTop: 4 }}>{contractLabel(on)} · {contractRemaining(on)}</div>}
                    <div className="row" style={{ gap: 6, marginTop: 4, flexWrap: 'wrap' }}><span className="chip" style={{ fontSize: 10.5 }}>{SPONSOR_ARCHETYPE_LABEL[sponsorArchetype(s)]}</span>{locked && <span className="chip amber" style={{ fontSize: 10.5 }}>{locked}</span>}</div>
                    {s.pitch && <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>{s.pitch}</div>}
                    <div className="dim" style={{ fontSize: 10.5, marginTop: 2 }}>{sponsorUnlockText(s)}</div>
                    {s.objectives.map((o) => <div key={o.id} className="row spread" style={{ fontSize: 12, marginTop: 4 }}><span>{on?.met.includes(o.id) ? '✓ ' : ''}{o.label}</span><span className="mono dim">+{fmtCr(o.pay)}</span></div>)}
                    <button className="btn sm" style={{ marginTop: 8 }} data-testid={`sponsor-btn-${s.id}`} disabled={!on && !!locked} title={!on && locked ? locked : undefined} onClick={() => act((x) => (on ? dropSponsor(x, s.id) : signSponsor(x, s.id)), { ok: on ? `${s.name} dropped.` : undefined, celebrate: on ? undefined : { kind: 'sponsor', who: s.name, colour: s.colour, title: `${s.name} signed`, sub: `${fmtCr(s.retainer)} per round entered + objective bonuses` }, say: on ? undefined : `${s.name} are on board. Hit their objectives and they pay out.` })}>{on ? 'Drop' : 'Sign'}</button>
                  </div>
                )
              })}
            </div>
          ))}
        </Card>
        <Card hover={false} style={{ padding: 18 }}>
          <CardHead icon={<Briefcase size={16} />} title="Teams & contracts" right={<span className="dim" style={{ fontSize: 11 }}>Licence grade {licenceGrade(st)}</span>} />
          {team && (
            <div className="row" style={{ gap: 14, padding: 12, borderRadius: 12, background: `${team.colour}14`, border: `1px solid ${team.colour}` }}>
              <DriverPhoto name={driverName} photo={st.driverPhoto} size={90} />
              <div><div className="eyebrow">Under contract</div><b style={{ fontSize: 17 }}>{team.name}</b><div className="dim" style={{ fontSize: 12 }}>{fmtCr(contractSalary(st))}/round{st.contract?.teamId === team.id ? ` + ${fmtCr(st.contract.podiumBonus)} per podium` : ''}{team.coversEntry ? ' · entry fees covered' : ''}<br />Clause: {team.clause}</div></div>
            </div>
          )}
          {TEAMS.map((t) => {
            const offered = offers.some((o) => o.id === t.id)
            return (
              <motion.div key={t.id} whileHover={{ x: 3 }} style={{ padding: 12, borderRadius: 12, marginTop: 8, border: '1px solid var(--line)', opacity: offered || st.team?.id === t.id ? 1 : 0.55 }}>
                <div className="row spread"><b style={{ color: t.colour, display: 'flex', alignItems: 'center', gap: 8 }}>{brandLogo(t.logo) && <img src={brandLogo(t.logo)!} alt="" width={22} height={22} style={{ objectFit: 'contain' }} />}{t.name}</b><span className="mono" style={{ fontSize: 12 }}>{fmtCr(t.salary)}/round</span></div>
                <div className="dim" style={{ fontSize: 11.5 }}>Car: {t.series.join(', ')} · {fmtCr(t.salary)}/round · podium {fmtCr(Math.round(t.salary * 0.5))} · target: {t.clause}</div>
                <div className="dim" style={{ fontSize: 11.5 }}>Needs licence grade {t.minGrade}</div>
                {st.team?.id !== t.id && <button className="btn sm" style={{ marginTop: 6 }} disabled={!offered} title={offered ? undefined : `Offers come after 4 real (non-FIXTURE) race results, with licence grade ${t.minGrade}+ and an average finish of P${t.minGrade >= 3 ? 4 : 7} or better over your last 8 races.`} onClick={() => act((x) => signTeam(x, t.id), { celebrate: { kind: 'sponsor', who: t.name, colour: t.colour, title: `Signed for ${t.name}`, sub: t.clause }, say: `Contract signed with ${t.name}.` })}>{offered ? 'Sign contract' : 'No offer yet'}</button>}
              </motion.div>
            )
          })}
        </Card>
      </div>
      <TeamLife />
      <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
        <CardHead icon={<Trophy size={16} />} title="Trophy room" />
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 10 }}>
          {st.trophies.map((t, i) => (
            <motion.div key={t.id} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: i * 0.05 }} style={{ padding: 14, borderRadius: 14, textAlign: 'center', background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)' }}>
              <div style={{ display: 'flex', justifyContent: 'center' }}><RaceTrophyModel trophy={t} size={80} /></div>
              <div style={{ fontWeight: 800, fontSize: 13, marginTop: 6 }}>{t.title}</div>
              <div className="dim" style={{ fontSize: 11 }}>{t.detail}</div>
            </motion.div>
          ))}
          {!st.trophies.length && <div className="dim" style={{ fontSize: 13 }}>Empty shelves — podiums and championships land here.</div>}
        </div>
      </Card>
    </div>
  )
}

/** v1.5.36 team life: team-mate with real points and head-to-head, team objectives, end-of-season seat offers and negotiation. */
function TeamLife() {
  const { st, act } = useCareer()
  const mate = teammateView(st)
  const objectives = teamObjectives(st)
  const offers = seatOffers(st)
  if (!mate && !objectives.length && !offers.length) return null
  return (
    <div className="grid" style={{ gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 16 }} data-testid="team-life">
      <Card hover={false} style={{ padding: 18 }}>
        <CardHead icon={<Users size={16} />} title="Team-mate" right={mate?.teamName && <span className="dim" style={{ fontSize: 11 }}>{mate.teamName}</span>} />
        {mate ? (
          <div data-testid="teammate-card">
            <b style={{ fontSize: 17 }}>{mate.name}</b><div className="dim" style={{ fontSize: 12 }}>{mate.bio}</div>
            {mate.source === 'league' && mate.points != null ? (
              <div className="row" style={{ gap: 18, marginTop: 10 }}>
                <span><span className="dim" style={{ fontSize: 11 }}>Points</span><br /><b className="mono" data-testid="teammate-points">{mate.myPoints} – {mate.points}</b></span>
                {mate.h2h && <span><span className="dim" style={{ fontSize: 11 }}>Head-to-head ({mate.rounds} real rounds)</span><br /><b className="mono" data-testid="teammate-h2h">{mate.h2h.me} – {mate.h2h.them}</b></span>}
              </div>
            ) : <div className="dim" style={{ fontSize: 12, marginTop: 8 }}>Points and head-to-head appear once you race a team league season together.</div>}
          </div>
        ) : <div className="dim" style={{ fontSize: 13 }}>Sign for a team to get a team-mate.</div>}
        {objectives.length > 0 && <><div className="eyebrow" style={{ marginTop: 14 }}><Target size={11} /> Team objectives</div>
          {objectives.map((o) => <div key={o.id} className="row spread" data-testid={`objective-${o.id}`} style={{ fontSize: 12.5, marginTop: 6 }}><span>{o.ok === true ? '✓ ' : o.ok === false ? '✗ ' : '○ '}{o.label}</span><span className="mono dim">{o.status}</span></div>)}</>}
      </Card>
      <Card hover={false} style={{ padding: 18 }}>
        <CardHead icon={<FileSignature size={16} />} title="Seat offers" right={<span className="dim" style={{ fontSize: 11 }}>End of season</span>} />
        {!offers.length && <div className="dim" style={{ fontSize: 13 }}>Offers arrive when a season ends: a renewal from your team and bids from teams that rate your results.</div>}
        {offers.map((o) => (
          <div key={o.id} data-testid={`seat-${o.teamId}`} data-status={o.status} style={{ padding: 12, borderRadius: 12, marginTop: 8, border: `1px solid ${o.colour}` }}>
            <div className="row spread"><b style={{ color: o.colour }}>{o.teamName}</b><span className="chip">{o.kind === 'renewal' ? 'Renewal' : 'New team'}</span></div>
            <div className="mono" style={{ fontSize: 12, marginTop: 4 }}>{fmtCr(o.salary)}/round + {fmtCr(o.podiumBonus)} per podium</div>
            <div className="dim" style={{ fontSize: 11 }}>Status: {o.status}{o.status === 'open' ? ` · negotiation chance ${Math.round(negotiationChance(st, o) * 100)}%` : ''}</div>
            {o.status !== 'accepted' && o.status !== 'declined' && (
              <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                <button className="btn sm primary" data-testid={`seat-accept-${o.teamId}`} onClick={() => act((x) => acceptSeat(x, o.teamId), { celebrate: { kind: 'sponsor', who: o.teamName, colour: o.colour, title: o.kind === 'renewal' ? `Renewed with ${o.teamName}` : `Signed for ${o.teamName}`, sub: `${fmtCr(o.salary)} a round + ${fmtCr(o.podiumBonus)} per podium` } })}>Accept</button>
                {o.status === 'open' && <button className="btn sm" data-testid={`seat-salary-${o.teamId}`} onClick={() => { let ok = false; if (act((x) => { const r = negotiateSeat(x, o.teamId, 'salary'); ok = r.success; return r.state })) useCareer.setState({ toast: { text: ok ? `${o.teamName} agreed a higher salary.` : `${o.teamName} will not move on salary.`, tone: ok ? 'ok' : 'info' } }) }}>Ask +15% salary</button>}
                {o.status === 'open' && <button className="btn sm" data-testid={`seat-bonus-${o.teamId}`} onClick={() => { let ok = false; if (act((x) => { const r = negotiateSeat(x, o.teamId, 'bonus'); ok = r.success; return r.state })) useCareer.setState({ toast: { text: ok ? `${o.teamName} raised the podium bonus.` : `${o.teamName} will not move on the bonus.`, tone: ok ? 'ok' : 'info' } }) }}>Ask +50% podium bonus</button>}
                <button className="btn sm ghost" data-testid={`seat-decline-${o.teamId}`} onClick={() => act((x) => declineSeat(x, o.teamId), { ok: `Declined ${o.teamName}.` })}>Decline</button>
              </div>
            )}
          </div>
        ))}
      </Card>
    </div>
  )
}
