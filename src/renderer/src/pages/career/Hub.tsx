import { motion } from 'framer-motion'
import { CalendarDays, Car, Flag, HandCoins, Newspaper, ShieldCheck, Trophy, Users } from 'lucide-react'
import { CAREER_CARS, EVENT_TIERS, ROOKIE_LOAN, SERIES, bailout, canBailout, currentSeasonNo, fmtCr, garageById, licenceById, licenceGrade, seriesById, standings, takeLoan, TEAMS } from '@shared/career'
import { Card, CardHead, stagger } from '../../components/ui'
import { DriverAvatar, GarageScene } from '../../components/career/art'
import { Credits } from '../../components/career/parts'
import { TrackImage } from '../../components/career/media'
import { TrophyArt } from '../../components/career/fx'
import { UNLOCKS, careerFacts, isUnlocked, unlockById, unlockDone } from '@shared/career'
import { useCareer } from '../../lib/career'
import { useCtx } from './ctx'

export function Hub() {
  const { st, act, cars } = useCareer()
  const { go } = useCtx()
  const catalog = cars()
  const season = st.seasons.find((s) => !s.done)
  const next = season?.rounds.find((r) => r.status !== 'done')
  const grade = licenceGrade(st)
  const topLicence = [...st.licences].map(licenceById).sort((a, b) => b.grade - a.grade)[0]
  const team = st.team ? TEAMS.find((t) => t.id === st.team!.id) : null
  const seriesName = (id: string) => st.seriesNames[id as keyof typeof st.seriesNames] ?? seriesById(id)?.name ?? id
  return (
    <motion.div variants={stagger} initial="hidden" animate="show">
      <Card hover={false} style={{ padding: 22 }}><div style={{ display: 'grid', gridTemplateColumns: '150px 1fr auto', gap: 22, alignItems: 'center' }}>
        <DriverAvatar avatar={st.avatar} size={190} id="hub" />
        <div>
          <div className="eyebrow">Driver #{st.avatar.number}</div>
          <h2 style={{ margin: '4px 0 8px', fontSize: 28 }}>{team ? `${team.name} driver` : 'Privateer'}</h2>
          {st.cosmetics.title && <motion.div initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} style={{ fontWeight: 900, color: unlockById(st.cosmetics.title)?.colour, marginBottom: 6 }}>{unlockById(st.cosmetics.title)?.name}</motion.div>}
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <span className="chip cyan"><ShieldCheck size={12} /> {topLicence?.name ?? 'No licence'}</span>
            {st.garage && <span className="chip amber">{garageById(st.garage.tier).name} · {st.cars.length}/{st.garage.slots} bays</span>}
            {season && <span className="chip violet">Season {season.number} · {seriesName(season.series)} · {EVENT_TIERS[season.tier - 1].name}</span>}
            <span className="chip">{st.stats.races} races · {st.stats.podiums} podiums · {st.stats.wins} wins</span>
          </div>
        </div>
        <Credits value={st.credits} big />
      </div></Card>

      <div className="grid" style={{ gridTemplateColumns: '1.3fr 1fr', gap: 16, marginTop: 16 }}>
        <Card style={{ padding: 18 }}>
          <CardHead icon={<CalendarDays size={16} />} title="Next up" right={<button className="btn sm" onClick={() => go('season')}>Calendar</button>} />
          {next && season ? (
            <>
            <TrackImage track={next.track} height={130} fly id="hub-next" />
            <div className="row spread" style={{ marginTop: 8 }}>
              <div>
                <div style={{ fontSize: 20, fontWeight: 800 }}>Round {next.index}: {next.track.name}</div>
                <div className="dim" style={{ fontSize: 12.5 }}>{new Date(next.date).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · {next.status === 'entered' ? 'Entered — go racing' : 'Not entered yet'}{next.fallback ? ' · fallback track' : ''}</div>
              </div>
              <button className="btn primary" onClick={() => go('weekend', next.id)}><Flag size={14} /> Race weekend</button>
            </div>
            </>
          ) : (
            <div className="row spread" style={{ marginTop: 8 }}>
              <div className="dim" style={{ fontSize: 13 }}>{st.cars.length ? 'No season running. Pick a series and enter your car.' : 'Buy a car to enter a championship.'}</div>
              <button className="btn primary" onClick={() => go(st.cars.length ? 'season' : 'dealer')}>{st.cars.length ? 'Plan a season' : 'Dealership'}</button>
            </div>
          )}
        </Card>
        <Card style={{ padding: 18 }}>
          <CardHead icon={<Trophy size={16} />} title="Championship" />
          {season ? standings(season).slice(0, 5).map((r, i) => (
            <div key={r.id} className="row spread" style={{ padding: '5px 0', fontSize: 13, fontWeight: r.id === 'me' ? 800 : 500, color: r.id === 'me' ? 'var(--accent)' : undefined }}>
              <span>P{i + 1} <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: r.colour, margin: '0 6px' }} />{r.name}</span><span className="mono">{r.points}</span>
            </div>
          )) : <div className="dim" style={{ fontSize: 13 }}>Standings appear once a season starts. Results are vs pace targets and fictional rivals.</div>}
        </Card>
      </div>

      <Card style={{ padding: 18, marginTop: 16 }}>
        <CardHead icon={<Trophy size={16} />} title="Trophy cabinet" right={<button className="btn sm" onClick={() => go('trophies')}>Open cabinet</button>} />
        <div className="row" style={{ gap: 14, alignItems: 'flex-end', overflowX: 'auto' }}>
          {UNLOCKS.filter((u) => u.kind === 'trophy').slice(0, 10).map((u, i) => {
            const got = isUnlocked(st, u.id)
            return (
              <motion.div key={u.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }} whileHover={{ y: -5 }} title={`${u.name}: ${got ? u.detail : u.hint}`} style={{ textAlign: 'center', minWidth: 74 }}>
                <div style={got ? undefined : { filter: 'brightness(0)', opacity: 0.45 }}><TrophyArt tier={u.tier!} size={52} id={`hub-${u.id}`} /></div>
                <div style={{ fontSize: 10.5, fontWeight: 700, marginTop: 2, opacity: got ? 1 : 0.5 }}>{got ? u.name : '???'}</div>
              </motion.div>
            )
          })}
        </div>
        <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>{st.unlocked.length} of {UNLOCKS.length} unlocked · next: {(() => { const f = careerFacts(st); const n = UNLOCKS.filter((u) => !isUnlocked(st, u.id)).map((u) => ({ u, p: u.progress(f) })).filter((x) => !unlockDone(x.p)).sort((a, b) => b.p.have / b.p.need - a.p.have / a.p.need)[0]; return n ? `${n.u.name} — ${n.u.hint} (${n.p.have}/${n.p.need})` : 'all done' })()}</div>
      </Card>

      {st.garage && (
        <Card hover={false} style={{ padding: 14, marginTop: 16 }}>
          <CardHead icon={<Car size={16} />} title="Your garage" right={<button className="btn sm" onClick={() => go('garage')}>Open garage</button>} />
          <GarageScene tier={st.garage.tier} slots={st.garage.slots} cars={st.cars} catalog={catalog.length ? catalog : CAREER_CARS} facilities={st.garage.facilities} onSelect={(uid) => go('garage', uid)} theme={st.cosmetics.theme} decor={st.cosmetics.decor} badge={st.cosmetics.badge} />
        </Card>
      )}

      <div className="grid" style={{ gridTemplateColumns: '1.3fr 1fr', gap: 16, marginTop: 16 }}>
        <Card style={{ padding: 18 }}>
          <CardHead icon={<Newspaper size={16} />} title="Paddock news" />
          {st.news.slice(0, 7).map((n, i) => (
            <motion.div key={n.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} style={{ padding: '7px 0', borderBottom: '1px solid var(--line)', fontSize: 13 }}>
              <span className="dim mono" style={{ fontSize: 11, marginRight: 8 }}>{new Date(n.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>{n.text}
            </motion.div>
          ))}
          {!st.news.length && <div className="dim" style={{ fontSize: 13 }}>Nothing yet.</div>}
        </Card>
        <Card style={{ padding: 18 }}>
          <CardHead icon={<HandCoins size={16} />} title="Money" right={<button className="btn sm" onClick={() => go('ledger')}>Ledger</button>} />
          <div className="kv" style={{ fontSize: 12.5 }}>
            <span>Licence grade</span><span>{grade}</span>
            <span>Loan</span><span>{st.loan ? `${fmtCr(st.loan.balance)} outstanding (15% of each prize repays it)` : 'None'}</span>
            <span>Sponsors</span><span>{st.sponsors.length || 'None'}</span>
            <span>Team</span><span>{team?.name ?? 'Privateer'}</span>
          </div>
          <div className="row" style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            {!st.loan && <button className="btn sm" onClick={() => act((s) => takeLoan(s), { ok: `Rookie loan of ${fmtCr(ROOKIE_LOAN.amount)} paid in.` })}>Rookie loan · {fmtCr(ROOKIE_LOAN.amount)}</button>}
            {canBailout(st) && <button className="btn sm primary" onClick={() => act((s) => bailout(s), { ok: 'Sponsor bailout received.' })}>Sponsor bailout</button>}
            <button className="btn sm" onClick={() => go('team')}><Users size={13} /> Sponsors & teams</button>
          </div>
          <div className="dim" style={{ fontSize: 11, marginTop: 10 }}>Season {currentSeasonNo(st) || '—'} · {SERIES.length} series in the game</div>
        </Card>
      </div>
    </motion.div>
  )
}
