// Super Car Cup UI: invitation card and hub strip, styled like the Clubman Cup card.
import { motion } from 'framer-motion'
import { useEffect } from 'react'
import { announceCupInvite, claimCupInviteAnnouncement } from '../../lib/careerNarration'
import { ChevronRight, Flag, X } from 'lucide-react'
import {
  CUP_ENTRY, CUP_MIN_ROUNDS, CUP_RACE_LAPS, CUP_ROUNDS, SERIES, SPRINT_LAPS, activeSuperCup, allCareerCars, chooseSuperCupCar, fmtCr, interleavePlan, nextCupRound,
  superCupBrand, superCupChampionBonus, superCupInvite, superCupPrizeTable
} from '@shared/career'
import { useApp } from '../../lib/store'
import { useCareer } from '../../lib/career'
import { cupOptionsNow } from '../../lib/cup'
import { installedAcCars } from '../../lib/acCareer'
import { useCtx } from '../../pages/career/ctx'
import { acceptSuperCup, declineSuperCup } from '@shared/career'

const COLOUR = SERIES.find((x) => x.id === 'supercar')?.colour ?? '#f97316'

export function superCupCarNow() {
  const st = useCareer.getState().st
  return chooseSuperCupCar(st, { cars: allCareerCars(st.modList), installed: installedAcCars() })
}

export function SuperCupInviteCard() {
  const { st } = useCareer()
  const { go } = useCtx()
  const act = useCareer((s) => s.act)
  const setToast = useCareer((s) => s.setToast)
  const level = useApp((s) => s.profile.level)
  const inv = superCupInvite(st, cupOptionsNow())
  const inviteKey = inv.state === 'pending' && inv.season && inv.level ? `supercup:${inv.level}:${inv.season.id}` : null
  useEffect(() => { if (inviteKey && claimCupInviteAnnouncement(inviteKey)) announceCupInvite() }, [inviteKey])
  if (inv.state !== 'pending' || !inv.season || !inv.level || activeSuperCup(st)) return null
  const pick = superCupCarNow()
  const remaining = inv.season.rounds.filter((r) => r.status !== 'done').map((r) => r.index)
  const rounds = interleavePlan(remaining, CUP_ROUNDS[level]).length
  const carLine = pick.ok ? `${pick.choice.name} · ${pick.loan ? 'loaned by the Cup' : 'your own car'}` : null
  const stat = (k: string, v: string) => <div key={k}><div className="stat-label">{k}</div><div className="mono" style={{ fontSize: 18, fontWeight: 900 }}>{v}</div></div>
  const accept = () => {
    const app = useApp.getState()
    const p = superCupCarNow()
    if (!p.ok) { setToast(p.reason, 'err'); return }
    act((s) => acceptSuperCup(s, { car: p.choice, tracks: superCupTracks(), level: app.profile.level, skins: cupOptionsNow().skins ?? 'varied' }), { ok: 'Invitation accepted. See the Cup tab for the briefing.' })
  }
  return (
    <motion.div initial={{ opacity: 0, x: -70 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} data-testid="super-cup-invite" role="region" aria-label={`${superCupBrand(inv.level)} invitation`}
      style={{ position: 'relative', overflow: 'hidden', borderRadius: 16, marginTop: 16, border: `1px solid ${COLOUR}88`, background: `linear-gradient(105deg, #090b12 0%, #131726 55%, ${COLOUR}2b 100%)` }}>
      <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 8, background: COLOUR }} />
      <div style={{ padding: '18px 24px 18px 30px', position: 'relative' }}>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <span className="chip" style={{ borderColor: COLOUR, color: COLOUR }}><Flag size={11} /> Invitation</span>
          <span className="chip">{superCupBrand(inv.level)}</span>
          <span className="chip">Season {inv.season.number}</span>
        </div>
        <div style={{ fontSize: 22, fontWeight: 900, marginTop: 8 }}>{superCupBrand(inv.level)}</div>
        <div style={{ fontSize: 14, marginTop: 8, maxWidth: 780 }} className="dim">
          A one-make supercar cup that runs alongside Season {inv.season.number}: every driver in the identical supercar. Your career-ladder position is held while you race it and restored when it ends.
        </div>
        <div className="row" style={{ gap: 28, marginTop: 14, flexWrap: 'wrap' }}>
          {stat('Rounds', String(rounds))}{stat('Race', `~${CUP_RACE_LAPS} laps · road sprint ${SPRINT_LAPS} lap`)}{stat('Entry', fmtCr(CUP_ENTRY))}{stat('Win', fmtCr(superCupPrizeTable(inv.level)[0]))}{stat('Champion bonus', fmtCr(superCupChampionBonus(inv.level)[0]))}
        </div>
        <div style={{ fontSize: 13, marginTop: 12 }}>
          {carLine ? <><b>Car:</b> {carLine}</> : <span data-testid="super-cup-invite-missing"><b>Car needed:</b> {pick.ok ? '' : pick.reason}</span>}
        </div>
        <div className="dim" style={{ fontSize: 12, marginTop: 6 }}>Needs at least {CUP_MIN_ROUNDS} rounds left. Declining is fine: the invitation comes round again next season.</div>
        <div className="row" style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          <button className="btn primary" data-testid="super-cup-accept" disabled={!pick.ok} onClick={accept}><Flag size={14} /> Accept invitation</button>
          <button className="btn" data-testid="super-cup-decline" onClick={() => act((s) => declineSuperCup(s), { ok: 'Declined. The invitation comes round again next season.' })}><X size={14} /> Decline</button>
          {!pick.ok && <button className="btn" onClick={() => go('dealer')}>Open dealership</button>}
          <button className="btn sm" onClick={() => go('cup')}>Read the full briefing <ChevronRight size={12} /></button>
        </div>
      </div>
    </motion.div>
  )
}

export function SuperCupHubStrip() {
  const { st } = useCareer()
  const { go } = useCtx()
  const cup = activeSuperCup(st)
  if (!cup) return null
  const next = nextCupRound(cup)
  return (
    <div data-testid="super-cup-hub-strip" className="row spread" style={{ marginTop: 16, padding: '12px 18px', borderRadius: 14, border: `1px solid ${COLOUR}66`, borderLeft: `6px solid ${COLOUR}`, background: 'rgba(255,255,255,0.03)', gap: 12, flexWrap: 'wrap' }}>
      <div>
        <div className="row" style={{ gap: 8 }}><span className="chip" style={{ borderColor: COLOUR, color: COLOUR, fontSize: 10 }}>Super Car Cup</span><b>{cup.name}</b></div>
        <div className="dim" style={{ fontSize: 12.5, marginTop: 4 }}>{next ? `Next: Cup round ${next.index} at ${next.track.name}, after Season ${cup.seasonNumber} round ${next.afterMain}.` : 'All cup rounds done.'} {cup.points} points. Career ladder held.</div>
      </div>
      <button className="btn sm primary" onClick={() => go('cup')}>Open the Cup <ChevronRight size={12} /></button>
    </div>
  )
}

import { buildPool, installedState } from '@shared/career'
function superCupTracks() {
  const app = useApp.getState(), st = useCareer.getState().st
  return buildPool(app.library.entries, st.trackTypes, st.lengthOverrides ?? {}).filter((t) => t.sim === 'ac' && installedState(t, app.library.entries) === 'installed')
}

/** Cup tab status when no Super Car Cup invitation is showing: locked progress, declined, or not yet. */
export function SuperCupStatus() {
  const { st } = useCareer()
  const inv = superCupInvite(st, cupOptionsNow())
  if (inv.state === 'pending' || activeSuperCup(st)) return null
  const w = inv.clubmanWins
  return (
    <div data-testid="super-cup-status" style={{ marginTop: 16, padding: '12px 18px', borderRadius: 14, border: `1px solid ${COLOUR}55`, borderLeft: `6px solid ${COLOUR}`, fontSize: 13 }}>
      <div className="row" style={{ gap: 8 }}><span className="chip" style={{ borderColor: COLOUR, color: COLOUR, fontSize: 10 }}>Super Car Cup</span><b>{inv.level ? superCupBrand(inv.level) : 'Invite only'}</b></div>
      <div className="dim" style={{ marginTop: 4 }}>{inv.reason}</div>
      {!inv.level && <div className="row" style={{ gap: 6, marginTop: 6 }}>{(['national', 'european', 'international'] as const).map((lv) => <span key={lv} className={`chip ${w[lv] ? 'green' : ''}`} style={{ fontSize: 10.5 }}>Clubman Cup {lv[0].toUpperCase() + lv.slice(1)}: {w[lv] ? 'won' : 'not yet'}</span>)}</div>}
    </div>
  )
}
