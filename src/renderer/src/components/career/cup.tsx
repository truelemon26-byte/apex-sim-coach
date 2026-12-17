// v1.5.2 Clubman Cup UI bits: the broadcast-style invitation card (hub), the fair-grid guarantee panel, the hub strip.
// Options for the cup live in Settings → Career; nothing here edits settings.
import { motion } from 'framer-motion'
import { useEffect } from 'react'
import { announceCupInvite, claimCupInviteAnnouncement } from '../../lib/careerNarration'
import { Check, ChevronRight, Flag, Mail, ShieldCheck, X } from 'lucide-react'
import {
  CUP_CHAMPION_BONUS, CUP_ENTRY, CUP_MIN_ROUNDS, CUP_PRIZE, CUP_RACE_LAPS, CUP_ROUNDS, SPRINT_LAPS, SERIES, activeCup, cupInvite, cupLoanFee, fmtCr, interleavePlan, nextCupRound, type CupFairness, type CupSeriesId
} from '@shared/career'
import { useApp } from '../../lib/store'
import { useCareer } from '../../lib/career'
import { cupCarNow, cupOptionsNow, useCup } from '../../lib/cup'
import { useCtx } from '../../pages/career/ctx'

const seriesColour = (s: string) => SERIES.find((x) => x.id === s)?.colour ?? '#ff2d55'

/** Everyone drives the identical car: the guarantee, row by row, verified from the race.ini the launch would write. */
export function FairGrid({ fairness, compact }: { fairness: CupFairness; compact?: boolean }) {
  return (
    <div data-testid="cup-fair-grid" style={{ display: 'grid', gap: compact ? 4 : 6 }}>
      <div className="row" style={{ gap: 8 }}>
        <span className={`chip ${fairness.ok ? 'green' : 'red'}`} style={{ fontSize: 10.5 }}><ShieldCheck size={12} /> {fairness.ok ? 'Fair grid verified' : 'Fair grid check failed'}</span>
        <span className="dim" style={{ fontSize: 11 }}>read back from the race.ini Apex writes for this launch</span>
      </div>
      {fairness.rows.map((r) => (
        <div key={r.label} className="row" style={{ gap: 10, fontSize: compact ? 12 : 13, alignItems: 'baseline' }} data-testid={`cup-fair-${r.label.toLowerCase().replace(/\s+/g, '-')}`}>
          <span style={{ width: 16, color: r.ok ? 'var(--green)' : '#ff6f8a', flex: 'none' }}>{r.ok ? <Check size={14} /> : <X size={14} />}</span>
          <b style={{ width: 112, flex: 'none' }}>{r.label}</b><span className="dim">{r.value}</span>
        </div>
      ))}
    </div>
  )
}

/** Broadcast-style invitation card. */
export function CupInviteCard() {
  const { st } = useCareer()
  const { go } = useCtx()
  const level = useApp((s) => s.profile.level)
  const accept = useCup((s) => s.accept), decline = useCup((s) => s.decline)
  const inv = cupInvite(st, cupOptionsNow())
  // release-demo: the recorded invite line + sfx.invite, once per invitation (not again on remounts, tab changes or tray reopen)
  const inviteKey = inv.state === 'pending' && inv.series && inv.season ? `${inv.series}:${inv.season.id}` : null
  useEffect(() => { if (inviteKey && claimCupInviteAnnouncement(inviteKey)) announceCupInvite() }, [inviteKey])
  if (inv.state !== 'pending' || !inv.series || !inv.season) return null
  const series: CupSeriesId = inv.series
  const colour = seriesColour(series)
  const pick = cupCarNow(series)
  const remaining = inv.season.rounds.filter((r) => r.status !== 'done').map((r) => r.index)
  const rounds = interleavePlan(remaining, CUP_ROUNDS[level]).length
  const meta = SERIES.find((s) => s.id === series)!
  const carLine = pick.ok ? `${pick.choice.name} · ${pick.loan ? `loaned by the Cup (hire ${fmtCr(cupLoanFee(pick.options[0].car))} a round)` : 'your own car'}` : null
  const stat = (k: string, v: string) => <div key={k}><div className="stat-label">{k}</div><div className="mono" style={{ fontSize: 18, fontWeight: 900 }}>{v}</div></div>
  return (
    <motion.div initial={{ opacity: 0, x: -70 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} data-testid="cup-invite" role="region" aria-label="Clubman Cup invitation"
      style={{ position: 'relative', overflow: 'hidden', borderRadius: 16, marginTop: 16, border: `1px solid ${colour}88`, background: `linear-gradient(105deg, #090b12 0%, #131726 55%, ${colour}2b 100%)` }}>
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 8, background: colour }} />
      <div style={{ position: 'absolute', right: -40, top: -30, fontSize: 150, fontWeight: 900, letterSpacing: '-0.06em', color: colour, opacity: 0.07, pointerEvents: 'none', whiteSpace: 'nowrap' }}>CUP</div>
      <div style={{ padding: '18px 24px 18px 30px', position: 'relative' }}>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <span className="chip red" style={{ fontWeight: 900, letterSpacing: '0.14em' }}><Mail size={12} /> INVITATION</span>
          <span className="chip" style={{ borderColor: colour, color: colour }}>Clubman Cup</span>
          <span className="chip">Invite only · {inv.racesDone} career races done</span>
        </div>
        <div style={{ fontSize: 38, fontWeight: 900, letterSpacing: '-0.035em', lineHeight: 1.02, marginTop: 10 }}>{pick.ok ? `${meta.short} ${pick.choice.name} Cup` : `${meta.short} Cup`}</div>
        <div style={{ fontSize: 14, marginTop: 8, maxWidth: 780 }} className="dim">
          The {meta.short} organisers want you on the grid. A one-make cup that runs alongside Season {inv.season.number}: every driver in the identical car, so it comes down to you.
        </div>
        <div className="row" style={{ gap: 28, marginTop: 14, flexWrap: 'wrap' }}>
          {stat('Rounds', String(rounds))}{stat('Race', `~${CUP_RACE_LAPS} laps · road sprint ${SPRINT_LAPS} lap`)}{stat('Entry', fmtCr(CUP_ENTRY))}{stat('Win', fmtCr(CUP_PRIZE[0]))}{stat('Champion bonus', fmtCr(CUP_CHAMPION_BONUS[0]))}
        </div>
        <div style={{ fontSize: 13, marginTop: 12 }}>
          {carLine ? <><b>Car:</b> {carLine}</> : <span data-testid="cup-invite-missing"><b>Car needed:</b> {pick.ok ? '' : pick.reason}</span>}
        </div>
        <div className="dim" style={{ fontSize: 12, marginTop: 6 }}>Same car, stock spec, default setup, ballast 0, restrictor 0 for every entry, shown on the briefing before each round. Rounds fit between your normal rounds; the normal season is untouched. Needs at least {CUP_MIN_ROUNDS} rounds left.</div>
        <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          <button className="btn primary" data-testid="cup-accept" disabled={!pick.ok} onClick={() => accept()}><Flag size={14} /> Accept invitation</button>
          <button className="btn" data-testid="cup-decline" onClick={() => decline()}><X size={14} /> Decline</button>
          {!pick.ok && <button className="btn" onClick={() => go('dealer')}>Open dealership</button>}
          <button className="btn sm" onClick={() => go('cup')}>Read the full briefing <ChevronRight size={12} /></button>
          <span className="dim" style={{ fontSize: 11.5 }}>Declining is fine: the invitation comes round again next season.</span>
        </div>
      </div>
    </motion.div>
  )
}

/** Hub strip while the cup is running. */
export function CupHubStrip() {
  const { st } = useCareer()
  const { go } = useCtx()
  const cup = activeCup(st)
  if (!cup) return null
  const next = nextCupRound(cup)
  const colour = seriesColour(cup.series)
  return (
    <div data-testid="cup-hub-strip" className="row spread" style={{ marginTop: 16, padding: '12px 18px', borderRadius: 14, border: `1px solid ${colour}66`, borderLeft: `6px solid ${colour}`, background: 'rgba(255,255,255,0.03)', gap: 12, flexWrap: 'wrap' }}>
      <div>
        <div className="row" style={{ gap: 8 }}><span className="chip" style={{ borderColor: colour, color: colour, fontSize: 10 }}>Clubman Cup</span><b>{cup.name}</b></div>
        <div className="dim" style={{ fontSize: 12.5, marginTop: 4 }}>{next ? `Next: Cup round ${next.index} at ${next.track.name}, after Season ${cup.seasonNumber} round ${next.afterMain}.` : 'All cup rounds done.'} {cup.points} points.</div>
      </div>
      <button className="btn sm primary" onClick={() => go('cup')}>Open the Cup <ChevronRight size={12} /></button>
    </div>
  )
}
