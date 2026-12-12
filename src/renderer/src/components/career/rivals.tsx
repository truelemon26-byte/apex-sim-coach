// v1.4.2 rival challenge inbox + rival roster. Challenges arrive as cards with a taunt; accept (stake
// held in escrow), decline (small reputation cost) or let them expire. Accepted ones launch in AC.
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, Mail, Rocket, Swords, X } from 'lucide-react'
import { BAND_LABEL, FORMAT_LABEL, acceptChallenge, declineChallenge, fmtCr, playerLevel, suggestedAiLevel, CHALLENGE_BAND, type RivalChallenge } from '@shared/career'
import { useCareer } from '../../lib/career'
import { CarPhoto, TrackPhoto } from './media'

const stakeText = (c: RivalChallenge) => (c.stake.kind === 'credits' ? `${fmtCr(c.stake.amount)} stake` : c.stake.kind === 'reputation' ? `Reputation ±${c.stake.amount}` : 'Winner takes the “Giant Killer” title')
const daysLeft = (c: RivalChallenge) => Math.max(0, Math.ceil((new Date(c.expiresAt).getTime() - Date.now()) / 86400000))

export function ChallengeCard({ c }: { c: RivalChallenge }) {
  const { st, act, launchChallenge, acLaunch, cars } = useCareer()
  const car = st.cars.find((x) => x.uid === c.carUid)
  const carName = car ? cars().find((d) => d.id === car.carId)?.name ?? car.carId : c.carModel
  const waiting = acLaunch?.challengeId === c.id
  return (
    <motion.div layout initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} data-testid="challenge-card"
      style={{ display: 'grid', gridTemplateColumns: '170px 1fr', gap: 12, padding: 10, borderRadius: 14, background: 'rgba(255,255,255,0.025)', border: `1px solid ${c.status === 'accepted' ? 'var(--amber)' : 'var(--line)'}` }}>
      <div>
        <TrackPhoto track={c.track} height={110} label={false} rounded={10} />
        {car && (() => { const def = cars().find((d) => d.id === car.carId); return def ? <div style={{ marginTop: 8 }}><CarPhoto car={def} link={st.links[def.id]} width={170} /></div> : null })()}
      </div>
      <div>
        <div className="row spread"><b style={{ fontSize: 14 }}><Swords size={13} /> {c.rivalName}</b><span className="chip" style={{ fontSize: 10 }}>{FORMAT_LABEL[c.format]}</span></div>
        <div style={{ fontSize: 13, fontStyle: 'italic', margin: '4px 0' }}>“{c.message}”</div>
        <div className="dim" style={{ fontSize: 11.5 }}>{c.track.name} · your {carName} vs their {c.rivalCar.model}{c.rivalCar.skin ? ` (${c.rivalCar.skin})` : ''} · {c.format === 'hotlap' || c.format === 'stage' ? '10 min' : `${c.format === 'bo3' ? '3 × 2' : c.laps} laps`} · {c.conditions.weather.replace(/_/g, ' ')} · {String(Math.floor(c.conditions.timeMin / 60)).padStart(2, '0')}:00 · AI {c.aiLevel}/{c.aggression}</div>
        <div className="row spread" style={{ marginTop: 6 }}>
          <span className="chip amber" style={{ fontSize: 10.5 }}>{stakeText(c)}{c.status === 'open' ? ` · ${daysLeft(c)} day${daysLeft(c) === 1 ? '' : 's'} left` : ''}{c.heats?.length ? ` · heats ${c.heats.map((h) => (h ? 'W' : 'L')).join(' ')}` : ''}</span>
          <div className="row" style={{ gap: 6 }}>
            {c.status === 'open' && <>
              <button className="btn sm primary" onClick={() => act((s) => acceptChallenge(s, c.id), { ok: `Challenge accepted.${c.stake.kind === 'credits' ? ` ${fmtCr(c.stake.amount)} held until it's settled.` : ''}`, say: `You're on. ${c.rivalName} will be waiting.` })}><Check size={12} /> Accept</button>
              <button className="btn sm" onClick={() => act((s) => declineChallenge(s, c.id), { ok: 'Declined (−1 reputation).' })}><X size={12} /> Decline</button>
            </>}
            {c.status === 'accepted' && <button className="btn sm primary" data-testid="launch-challenge" onClick={() => launchChallenge(c.id)}><Rocket size={12} /> {waiting ? 'Waiting for AC…' : 'Launch in Assetto Corsa'}</button>}
            {['won', 'lost', 'void', 'expired', 'declined'].includes(c.status) && <span className={`chip ${c.status === 'won' ? 'green' : c.status === 'lost' ? 'red' : ''}`} style={{ fontSize: 10.5 }}>{c.status}{c.result?.fixture ? ' · FIXTURE (not paid)' : ''}</span>}
          </div>
        </div>
        {c.result && <div className="dim" style={{ fontSize: 11, marginTop: 4 }}>{c.result.detail}</div>}
      </div>
    </motion.div>
  )
}

/** Inbox: rival challenges plus team / sponsor messages from the paddock news. */
export function Inbox({ limit = 6 }: { limit?: number }) {
  const { st } = useCareer()
  const live = st.challenges.filter((c) => c.status === 'open' || c.status === 'accepted')
  const news = st.news.slice(0, Math.max(0, limit - live.length))
  const from = (kind: string) => (kind === 'season' || kind === 'result' ? 'Team' : kind === 'sponsor' ? 'Sponsor' : 'Paddock')
  return (
    <div data-testid="career-inbox" style={{ display: 'grid', gap: 8 }}>
      <AnimatePresence>{live.map((c) => <ChallengeCard key={c.id} c={c} />)}</AnimatePresence>
      {news.map((n, i) => (
        <motion.div key={n.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="row" style={{ gap: 10, padding: '7px 4px', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
          <Mail size={13} style={{ flex: 'none', opacity: 0.6 }} /><span className="chip" style={{ fontSize: 9.5, flex: 'none' }}>{from(n.kind)}</span><span>{n.text}</span>
          <span className="dim mono" style={{ fontSize: 10.5, marginLeft: 'auto', flex: 'none' }}>{new Date(n.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
        </motion.div>
      ))}
      {!live.length && !news.length && <div className="dim" style={{ fontSize: 13 }}>Inbox empty. Rivals start sending challenges after your first real race.</div>}
    </div>
  )
}

/** Rival roster: rating bands, rivalry, head-to-head, and who's inside your challenge band. */
export function RivalRoster() {
  const { st } = useCareer()
  const reduce = useReducedMotion()
  const season = st.seasons.find((s) => !s.done) ?? st.seasons[st.seasons.length - 1]
  const series = season?.series
  const suggested = suggestedAiLevel(season?.tier ?? 1, st.cars.find((c) => c.uid === season?.carUid)?.stage ?? 'street')
  const lvl = playerLevel(st, suggested)
  const roster = st.rivalRoster.filter((p) => !series || p.series === series)
  return (
    <div data-testid="rival-roster">
      <div className="dim" style={{ fontSize: 11.5, marginBottom: 8 }}>Your level: <b className="mono">{lvl.level}</b> ({lvl.basis}). Only rivals within ±{CHALLENGE_BAND} AI points can challenge you; everyone still races in the grids.</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 6 }}>
        {roster.map((p, i) => {
          const rating = Math.round(suggested + p.delta + p.dev)
          const inBand = Math.abs(rating - lvl.level) <= CHALLENGE_BAND
          return (
            <motion.div key={p.id} initial={{ opacity: 0, y: reduce ? 0 : 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : i * 0.03 }} style={{ padding: '7px 9px', borderRadius: 8, background: 'rgba(255,255,255,0.02)', border: `1px solid ${inBand ? 'rgba(255,176,32,0.45)' : 'var(--line)'}` }}>
              <div className="row spread" style={{ fontSize: 13 }}><b>{p.name}</b><span className="mono">{rating}</span></div>
              <div className="dim" style={{ fontSize: 11 }}>{BAND_LABEL[p.band]} · aggression {p.aggression} · rivalry {p.rivalry} · H2H {p.h2h.won}–{p.h2h.lost}{inBand ? ' · can challenge you' : ''}</div>
            </motion.div>
          )
        })}
      </div>
      {!roster.length && <div className="dim" style={{ fontSize: 13 }}>Rivals appear when you start a season.</div>}
    </div>
  )
}
