// v1.5.2 Clubman Cup tab: invitation, briefing (with the fair-grid guarantee), interleaved calendar, standings, history.
import { motion } from 'framer-motion'
import { CalendarDays, Flag, Lock, Rocket, Trophy, Users } from 'lucide-react'
import { useEffect } from 'react'
import {
  CUP_BRAND, CUP_CHAMPION_BONUS, CUP_ENTRY, CUP_INVITE_AFTER_RACES, CUP_PRIZE, CUP_RACE_LAPS, SPRINT_LAPS, SERIES, activeCup, allCareerCars, cupAvailability, cupBriefing, cupCosts, cupInvite, cupLoanFee, cupOf,
  cupRoundBlock, cupStandings, fmtCr, mergedCalendar, nextCupRound, costTotal, careerCarById, type CupSeason
} from '@shared/career'
import { Card, CardHead, stagger } from '../../components/ui'
import { FairGrid, CupInviteCard } from '../../components/career/cup'
import { CarPhoto } from '../../components/career/media'
import { FixtureBadge } from '../../components/career/parts'
import { useCareer } from '../../lib/career'
import { cupOptionsNow, useCup } from '../../lib/cup'
import { installedAcCars } from '../../lib/acCareer'
import { useApp } from '../../lib/store'
import { useCtx } from './ctx'
import { openCareerSettings } from '../../lib/careerSettingsNav'
import { SuperCupInviteCard, SuperCupStatus } from '../../components/career/superCup'
import { activeSuperCup, superCupOf } from '@shared/career'

const colourOf = (s: string) => SERIES.find((x) => x.id === s)?.colour ?? '#ff2d55'
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })

function SettingsLink() {
  return <div className="dim" style={{ fontSize: 11.5, marginTop: 10 }}>Cup options (invitations, skins) are in <button className="btn sm" style={{ padding: '1px 8px', fontSize: 11 }} data-testid="cup-settings-link" onClick={() => openCareerSettings('cup')}>Settings → Career · Clubman Cup</button></div>
}

export function CupPage({ embedded = false }: { embedded?: boolean }) {
  const { st } = useCareer()
  const sync = useCup((s) => s.sync)
  useEffect(() => { sync() }, [])
  const inv = cupInvite(st, cupOptionsNow())
  const superCup = activeSuperCup(st)
  const cup = superCup ?? activeCup(st)
  const finished = [...cupOf(st).seasons, ...superCupOf(st).seasons].filter((c) => c.done)
  return (
    <motion.div variants={stagger} initial="hidden" animate="show" data-testid="cup-page">
      {inv.state === 'pending' && !cup && <CupInviteCard />}
      {!cup && <SuperCupInviteCard />}
      <SuperCupStatus />
      {cup ? <Running cup={cup} /> : <div style={{ marginTop: inv.state === 'pending' ? 16 : 0 }}><NoCup inv={inv} embedded={embedded} /></div>}
      {finished.length > 0 && (
        <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="cup-history">
          <CardHead icon={<Trophy size={16} />} title="Past cup seasons" />
          {finished.map((c) => (
            <div key={c.id} className="row spread" style={{ padding: '8px 4px', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
              <span><b>{c.name}</b> <span className="dim">Season {c.seasonNumber} · {c.rounds.filter((r) => r.status === 'done').length}/{c.rounds.length} rounds{c.closedBy === 'season-ended' ? ' · closed with the normal season' : ''}</span></span>
              <span className="row" style={{ gap: 8 }}><span className="mono">P{c.finalPosition} · {c.points} pts</span>{c.awardId && <span className="chip amber" style={{ fontSize: 10 }} data-testid="cup-award-id">{c.awardId}</span>}</span>
            </div>
          ))}
        </Card>
      )}
      <SettingsLink />
    </motion.div>
  )
}

function NoCup({ inv, embedded = false }: { inv: ReturnType<typeof cupInvite>; embedded?: boolean }) {
  const { st, cars } = useCareer()
  const { go } = useCtx()
  const avail = cupAvailability(st, { cars: cars(), installed: installedAcCars() })
  const pct = Math.min(100, Math.round((inv.racesDone / CUP_INVITE_AFTER_RACES) * 100))
  return (
    <Card hover={false} style={{ padding: 20 }} data-testid="cup-explainer">
      <CardHead icon={<Flag size={16} />} title={CUP_BRAND} right={<span className="chip">{inv.state === 'off' ? 'Invitations off' : inv.state === 'declined' ? 'Declined this season' : inv.state === 'late' ? 'Too late this season' : inv.state === 'pending' ? 'Invited' : 'Invite only'}</span>} />
      <div style={{ fontSize: 14, maxWidth: 820, lineHeight: 1.5 }}>
        An invite-only, one-make cup for the Clubman series. Everyone, AI included, drives the <b>identical car</b> (the VW Club Golf Cup races identical Golfs). It runs between your normal rounds and never replaces them, with its own standings, prizes and a cup trophy.
      </div>
      <div style={{ marginTop: 12 }} data-testid="cup-progress">
        <div className="row spread" style={{ fontSize: 12.5 }}><b>{inv.state === 'accepted' ? 'This season’s Cup is complete. The invitation comes round again next season, once 3 normal races are done.' : inv.reason}</b>{inv.state !== 'accepted' && <span className="mono">{Math.min(inv.racesDone, CUP_INVITE_AFTER_RACES)}/{CUP_INVITE_AFTER_RACES} races</span>}</div>
        {inv.state !== 'accepted' && <div style={{ height: 6, borderRadius: 4, background: 'var(--line)', marginTop: 6 }}><div style={{ width: `${pct}%`, height: '100%', borderRadius: 4, background: 'var(--grad)' }} /></div>}
      </div>
      <div className="row" style={{ gap: 8, marginTop: 12 }}>
        {!st.seasons.some((s) => !s.done) && <button className="btn sm primary" onClick={() => go('season')}>Plan a Clubman season</button>}
        {inv.state === 'none' && st.seasons.some((s) => !s.done) && <button className="btn sm primary" onClick={() => go('weekend')}>Go to the race weekend</button>}
      </div>
      {!embedded && <>
      <b style={{ fontSize: 13, display: 'block', marginTop: 16 }}>The three cups and the car each would use</b>
      <div style={{ display: 'grid', gap: 6, marginTop: 8 }} data-testid="cup-availability">
        {avail.map((a) => {
          const result = a.result
          const def = result.ok ? cars().find((c) => c.id === result.choice.carId) : undefined
          return (
          <div key={a.series} className="row" style={{ gap: 10, fontSize: 13, padding: '8px 10px', borderRadius: 10, border: '1px solid var(--line)', borderLeft: `5px solid ${colourOf(a.series)}` }} data-testid={`cup-avail-${a.series}`}>
            <b style={{ width: 90 }}>{a.label} Cup</b>
            {result.ok ? <span className="row" style={{ gap: 8, alignItems: 'center' }}>{def && <CarPhoto car={def} link={st.links[def.id]} width={160} />}<span>{result.choice.name} <span className="dim">· {result.loan ? 'loaned by the Cup' : 'your own car'}</span></span></span> : <span className="dim"><Lock size={11} /> {result.reason}</span>}
          </div>
          )
        })}
      </div>
      </>}
    </Card>
  )
}

function Running({ cup }: { cup: CupSeason }) {
  const { st, cars } = useCareer()
  const { go } = useCtx()
  const enterAndLaunch = useCup((s) => s.enterAndLaunch), waiting = useCup((s) => s.launch)
  const parent = st.seasons.find((s) => s.id === cup.seasonId)!
  const next = nextCupRound(cup)
  const car = cars().find((c) => c.id === cup.car.carId) ?? careerCarById(cup.car.carId)
  const b = cupBriefing(st, cup, next, installedAcCars(), car?.price)
  const table = cupStandings(cup)
  const mine = table.findIndex((x) => x.id === 'me') + 1
  const colour = colourOf(cup.series)
  const cal = mergedCalendar(parent, cup)
  return (
    <>
      <Card hover={false} style={{ padding: 0, overflow: 'hidden' }} data-testid="cup-header">
        <div style={{ borderLeft: `8px solid ${colour}`, padding: '18px 22px', background: `linear-gradient(100deg, #0a0c13, ${colour}22)` }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span className="chip" style={{ borderColor: colour, color: colour }}>{cup.superLevel ? 'Super Car Cup' : CUP_BRAND}</span><span className="chip">Season {cup.seasonNumber}</span>
            <span className="chip cyan">{cup.loan ? 'Loaned cup car' : 'Your own car'}</span><span className="chip amber">{cup.rounds.filter((r) => r.status === 'done').length}/{cup.rounds.length} rounds</span>
          </div>
          <div style={{ fontSize: 34, fontWeight: 900, letterSpacing: '-0.035em', marginTop: 8 }}>{cup.name}</div>
          <div className="dim" style={{ fontSize: 13, marginTop: 4 }}>P{mine} · {cup.points} points · identical {cup.car.name} for all {cup.rivals.length + 1} entries</div>
          {car && <div style={{ marginTop: 12, display: 'flex' }}><CarPhoto car={car} link={st.links[car.id]} width={296} /></div>}
        </div>
      </Card>

      <div className="grid" style={{ gridTemplateColumns: '1.2fr 1fr', gap: 16, marginTop: 16 }}>
        <Card hover={false} style={{ padding: 18 }} data-testid="cup-briefing">
          <CardHead icon={<Flag size={16} />} title={`Briefing${next ? ` · Cup round ${next.index} · ${next.track.name}` : ''}`} />
          <FairGrid fairness={b.fairness} />
          <div className="kv" style={{ fontSize: 12.5, marginTop: 12 }}>
            <span>Car</span><span>{b.car}</span>
            <span>Race</span><span>about {CUP_RACE_LAPS} laps on a short circuit, up to 5 fewer on a long one; a {SPRINT_LAPS}-lap full-layout sprint on street and rally roads; no practice or qualifying; the grid slot is drawn</span>
            <span>Field</span><span>{b.field} independent entries (Clubman grid size), limited to the track’s pit boxes</span>
            <span>Money</span><span>Entry {fmtCr(CUP_ENTRY)} · win {fmtCr(cup.superLevel ? b.winPrize : CUP_PRIZE[0])} · champion bonus {fmtCr(cup.superLevel ? b.championBonus : CUP_CHAMPION_BONUS[0])}</span>
          </div>
          <div className="dim" style={{ fontSize: 12, marginTop: 8 }} data-testid="cup-upgrade-note">{b.upgradeNote}</div>
          <div className="dim" style={{ fontSize: 12, marginTop: 6 }} data-testid="cup-loan-rules">
            {cup.loan
              ? `Loan car rules: free to drive, hire ${fmtCr(cupLoanFee({ price: car?.price ?? 6400 }))} a round covers servicing and any damage; it stays with the Cup (never added to your garage) and goes back at the end of the cup season.`
              : 'Your own car: maintenance and repairs are billed as in the normal season, and the round counts towards its event total.'}
          </div>
        </Card>
        <Card hover={false} style={{ padding: 18 }} data-testid="cup-standings">
          <CardHead icon={<Users size={16} />} title="Cup standings" right={<span className="dim" style={{ fontSize: 11 }}>independents</span>} />
          {table.slice(0, 10).map((r, i) => (
            <div key={r.id} className="row spread" style={{ padding: '5px 4px', fontSize: 13.5, fontWeight: r.id === 'me' ? 900 : 500, color: r.id === 'me' ? 'var(--text)' : 'var(--text-2)' }}>
              <span><span className="mono" style={{ display: 'inline-block', width: 28, fontWeight: 900 }}>{i + 1}</span><span style={{ display: 'inline-block', width: 4, height: 13, borderRadius: 2, background: r.colour, margin: '0 8px -2px 0' }} />{r.name}</span>
              <span className="mono">{r.points}</span>
            </div>
          ))}
        </Card>
      </div>

      <Card hover={false} style={{ padding: 20, marginTop: 16 }} data-testid="cup-calendar">
        <CardHead icon={<CalendarDays size={16} />} title={`Season ${parent.number} and the Cup on one calendar`} />
        <div className="dim" style={{ fontSize: 11.5, margin: '-4px 0 8px' }}>Each cup round follows the normal round before it. It opens once that round is done.</div>
        {cal.map((it) => {
          const isCup = it.kind === 'cup'
          const r = it.round
          const block = isCup && car ? cupRoundBlock(st, cup, r as never) : null
          const lines = isCup && car ? cupCosts(st, cup, r as never, car) : []
          return (
            <div key={`${it.kind}-${r.id}`} className="row spread" data-testid={isCup ? `cup-round-${r.index}` : undefined} style={{ padding: '8px 10px', margin: '4px 0', borderRadius: 10, border: `1px solid ${isCup ? colour + '88' : 'var(--line)'}`, background: isCup ? `${colour}12` : 'rgba(255,255,255,0.02)', opacity: !isCup && r.status === 'done' ? 0.7 : 1, gap: 10 }}>
              <div className="row" style={{ gap: 10, minWidth: 0 }}>
                <span className="chip" style={{ fontSize: 10, flex: 'none', ...(isCup ? { borderColor: colour, color: colour } : {}) }}>{isCup ? `CUP R${r.index}` : `S${parent.number} R${r.index}`}</span>
                <span style={{ fontSize: 13.5, fontWeight: isCup ? 800 : 500 }}>{r.track.name}</span>
                <span className="dim" style={{ fontSize: 11.5 }}>{fmtDate(r.date)} · {r.track.origin === 'mod' ? 'mod' : 'stock'}</span>
              </div>
              <div className="row" style={{ gap: 8, flex: 'none' }}>
                {r.result && <span className="mono" style={{ fontSize: 12 }}>P{r.result.position}{r.result.points ? ` · ${r.result.points} pts` : ''}{r.result.prize ? ` · +${fmtCr(r.result.prize)}` : ''}{r.result.dnf ? ' · DNF' : ''}</span>}
                {r.result?.fixture && <FixtureBadge />}
                {isCup && r.status !== 'done' && (block
                  ? <span className="dim" style={{ fontSize: 11.5 }} data-testid="cup-round-blocked"><Lock size={11} /> {block}</span>
                  : <button className="btn sm primary" data-testid="cup-launch" onClick={() => enterAndLaunch(r.id)}><Rocket size={12} /> {waiting?.roundId === r.id ? 'Waiting for AC…' : r.status === 'entered' ? 'Launch in Assetto Corsa' : `Enter (${fmtCr(costTotal(lines))}) and launch`}</button>)}
                {isCup && r.status === 'done' && !r.result && <span className="chip green">Done</span>}
              </div>
            </div>
          )
        })}
      </Card>
      <div className="row" style={{ gap: 8, marginTop: 12 }}>{!next && <button className="btn sm" onClick={() => go('trophies')}>See the trophies</button>}</div>
    </>
  )
}
