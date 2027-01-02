import { motion } from 'framer-motion'
import { CalendarDays, Car, Flag, Compass, HandCoins, Mail, ShieldCheck, Swords, Trophy, Users } from 'lucide-react'
import { CAREER_CARS, EVENT_TIERS, ROOKIE_LOAN, SERIES, bailout, canBailout, garageCapacity, acceptFreeRoamJob, collectRentalIncome, currentSeasonNo, fmtCr, freeRoamHubSummary, garageById, licenceById, licenceGrade, seriesById, standings, takeLoan, TEAMS } from '@shared/career'
import { Card, CardHead, stagger } from '../../components/ui'
import { Credits } from '../../components/career/parts'
import { TrackPhoto } from '../../components/career/media'
import { DriverPhoto, GaragePhoto, TrophyPhoto } from '../../components/career/photos'
import { TrophyStill } from '../../components/career/trophies'
import { trophyModelFor } from '@shared/career'
import { GarageCollection } from '../../components/career/garage'
import { GarageDressing } from '../../components/career/GarageDressing'
import { Inbox, PersonaChips, RivalRoster } from '../../components/career/rivals'
import { PressRoom } from '../../components/career/PressRoom'
import { CupHubStrip, CupInviteCard } from '../../components/career/cup'
import { useApp } from '../../lib/store'
import { UNLOCKS, careerFacts, isUnlocked, unlockById, unlockDone } from '@shared/career'
import { useCareer } from '../../lib/career'
import { useCtx } from './ctx'
import { StoryHubCard } from '../../components/career/Storyline'
import { StandingsJump } from '../../components/career/ceremonies'
import { standingsJumps } from '@shared/career'
import { LegendLink, lookFor, useDriverModels } from '../../components/career/drivers'
import { DriverViewer } from '../../components/career/DriverViewer'
import { activeDriverModel, attireFor, calendarDate, fmtDay, nightPlanFor, TIME_OF_DAY_LABEL, withCleanBaseSuit } from '@shared/career'

export function Hub() {
  const { st, act, cars } = useCareer()
  const cap = garageCapacity(st)
  const { go } = useCtx()
  const catalog = cars()
  const season = st.seasons.find((s) => !s.done)
  const next = season?.rounds.find((r) => r.status !== 'done')
  const grade = licenceGrade(st)
  const topLicence = [...st.licences].map(licenceById).sort((a, b) => b.grade - a.grade)[0]
  const team = st.team ? TEAMS.find((t) => t.id === st.team!.id) : null
  const driverName = useApp((x) => x.profile.name) || 'Driver'
  const driverRows = useDriverModels()
  const driver3d = activeDriverModel(st.driverModel, (d) => !!driverRows.find((r) => r.def.id === d.id)?.status.unlocked)
  const hubLook = lookFor(st, driver3d, { suit: st.avatar.suit, gloves: st.avatar.gloves, boots: st.avatar.boots }, withCleanBaseSuit(attireFor({ suit: st.avatar.suit, gloves: st.avatar.gloves, boots: st.avatar.boots })))
  const lockedDrivers = driverRows.filter((r) => !r.status.unlocked)
  const seriesName = (id: string) => st.seriesNames[id as keyof typeof st.seriesNames] ?? seriesById(id)?.name ?? id
  const jumps = standingsJumps(season)
  return (
    <motion.div variants={stagger} initial="hidden" animate="show">
      <StoryHubCard onOpen={() => go('story')} />
      {jumps && <Card hover={false} style={{ padding: 16, marginBottom: 16 }} data-testid="hub-standings-jump"><CardHead icon={<Trophy size={16} />} title="Championship after the last round" /><StandingsJump rows={jumps} limit={6} soundKey={season ? season.id + ':' + season.rounds.filter((r) => r.status === 'done' && r.result).length : undefined} /></Card>}
      {/* full-bleed hero: the next event's real AC track preview (or the real pit-garage photo) */}
      <Card hover={false} style={{ padding: 0, overflow: 'hidden' }} data-tour="hub-hero">
        {(() => {
          const overlay = (
            <>
              <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(5,6,10,0.92) 0%, rgba(5,6,10,0.55) 45%, rgba(5,6,10,0.15) 100%)' }} />
              <div style={{ position: 'absolute', left: 28, top: 24, right: 300 }}>
                <motion.div className="eyebrow" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} style={{ color: '#fff', opacity: 0.8 }}>{season ? `${seriesName(season.series)} · Season ${season.number} · ${EVENT_TIERS[season.tier - 1].name}` : 'Career'}</motion.div>
                <motion.div initial={{ opacity: 0, y: 16, filter: 'blur(8px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ delay: 0.1, duration: 0.6 }} style={{ fontSize: 56, fontWeight: 900, letterSpacing: '-0.04em', lineHeight: 0.95, marginTop: 8 }}>
                  {next ? <>Round {next.index}<br />{next.track.name}</> : st.cars.length ? <>Plan your<br />next season</> : <>Find your<br />first car</>}
                </motion.div>
                {next && <div style={{ fontSize: 14, marginTop: 10 }}>{new Date(next.date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })} · {next.status === 'entered' ? 'Entered' : 'Not entered yet'}</div>}
                <div className="row" style={{ gap: 8, marginTop: 16 }}>
                  {next ? <button className="btn primary" onClick={() => go('weekend', next.id)}><Flag size={14} /> Race weekend</button> : <button className="btn primary" onClick={() => go(st.cars.length ? 'season' : 'dealer')}>{st.cars.length ? 'Plan a season' : 'Dealership'}</button>}
                  <button className="btn" data-testid="hub-calendar" onClick={() => go('season')}><CalendarDays size={14} /> Season planner</button>
                </div>
              </div>
              <div style={{ position: 'absolute', right: 18, top: 18, textAlign: 'right', padding: 12, borderRadius: 14, background: 'rgba(5,6,10,0.6)', backdropFilter: 'blur(6px)' }}>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, alignItems: 'flex-end' }}><button data-testid="hub-driver-3d" onClick={() => go('driver')} title={`${driver3d.name} — open Driver & kit`} style={{ width: 82, height: 124, padding: 0, border: '1px solid rgba(255,255,255,0.15)', borderRadius: 12, background: 'radial-gradient(ellipse at 50% 70%, #5c2a14 0%, #1a0c07 100%)', overflow: 'hidden', cursor: 'pointer', position: 'relative', zIndex: 3 }}><DriverViewer look={hubLook} moment="idle" aspect="82 / 124" helmetOn={!st.helmetOff} preview /></button><DriverPhoto name={driverName} photo={st.driverPhoto} size={110} title={team ? `${team.name} driver` : `Privateer · #${st.avatar.number}`} /></div>
                {st.cosmetics.title && <div style={{ fontWeight: 900, color: unlockById(st.cosmetics.title)?.colour, marginTop: 4 }}>{unlockById(st.cosmetics.title)?.name}</div>}
                <div style={{ marginTop: 16, position: 'relative' }}><Credits value={st.credits} big /></div>
              </div>
            </>
          )
          return next ? <TrackPhoto track={next.track} height={360} fly rounded={0} label={false}>{overlay}</TrackPhoto> : <GaragePhoto height={360} tier={st.garage?.tier}><GarageDressing st={st} />{overlay}</GaragePhoto>
        })()}
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', padding: '10px 18px' }}>
          <span className="chip cyan"><ShieldCheck size={12} /> {topLicence?.name ?? 'No licence'}</span>
          {cap && <span className="chip amber" data-testid="hub-bays">{cap.name} · {cap.used}/{cap.capacity} bays</span>}
          <span className="chip">{st.stats.races} races · {st.stats.podiums} podiums · {st.stats.wins} wins</span>
          <span className="chip violet">Reputation {st.reputation}</span>
          <button className="chip cyan" data-testid="hub-calendar-date" onClick={() => go('season')} style={{ cursor: 'pointer' }}><CalendarDays size={12} /> {fmtDay(calendarDate(st), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}{next && season ? ` · R${next.index} ${TIME_OF_DAY_LABEL[nightPlanFor(season, next).timeOfDay]}` : ''}</button>
          <button className="chip" data-testid="hub-driver-chip" onClick={() => go('driver')} style={{ cursor: 'pointer' }}>3D driver: {driver3d.name}</button>
          {lockedDrivers.map((r) => <span key={r.def.id} className="row" style={{ gap: 6 }} data-testid={`hub-locked-driver-${r.def.id}`}><span className="chip amber">Locked driver: {r.def.name} · {r.status.hint.split(':')[0]}</span><LegendLink cardId={r.status.cardId} label="Go to challenge" /></span>)}
        </div>
      </Card>

      <CupInviteCard />
      <CupHubStrip />

      <div className="grid" style={{ gridTemplateColumns: '1fr 1.25fr', gap: 16, marginTop: 16 }}>
        <Card style={{ padding: 18 }}>
          <CardHead icon={<Trophy size={16} />} title="Standings" right={<button className="btn sm" onClick={() => go('season')}>Full table</button>} />
          {season ? standings(season).slice(0, 8).map((r, i) => (
            <motion.div key={r.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }} className="row spread" style={{ padding: '6px 4px', fontSize: 14, fontWeight: r.id === 'me' ? 900 : 500, color: r.id === 'me' ? 'var(--accent)' : undefined, borderBottom: '1px solid var(--line)' }}>
              <span><span className="mono" style={{ display: 'inline-block', width: 30, fontWeight: 900 }}>{i + 1}</span><span style={{ display: 'inline-block', width: 4, height: 14, borderRadius: 2, background: r.colour, margin: '0 8px -2px 0' }} />{r.id === 'me' ? driverName : r.name}{r.team && <span className="dim" style={{ fontSize: 11.5, fontWeight: 500, marginLeft: 6 }}>{r.team}</span>}{r.id !== 'me' && <span style={{ marginLeft: 6 }}><PersonaChips name={r.name} compact /></span>}</span><span className="mono">{r.points}{r.penalty ? ` (${r.penalty > 0 ? '+' : ''}${r.penalty})` : ''}</span>
            </motion.div>
          )) : <div className="dim" style={{ fontSize: 13 }}>Standings appear once a season starts.</div>}
        </Card>
        <Card style={{ padding: 18 }}>
          <CardHead icon={<Mail size={16} />} title="Inbox" right={<span className="dim" style={{ fontSize: 11 }}>Team, sponsors and rivals</span>} />
          <Inbox limit={6} />
        </Card>
        <Card hover={false} style={{ padding: 18 }}><PressRoom /></Card>
      </div>

      {st.garage && (
        <Card hover={false} style={{ padding: 14, marginTop: 16 }}>
          <CardHead icon={<Car size={16} />} title="Garage" right={<span className="row" style={{ gap: 6 }}>{cap && cap.tier !== 'compound' && <button className="btn sm" data-testid="hub-upgrade-garage" onClick={() => go('garage')}>Upgrade garage</button>}<button className="btn sm" onClick={() => go('garage')}>Open garage</button></span>} />
          <GarageCollection compact slots={cap?.capacity ?? st.garage.slots} cars={st.cars} catalog={catalog.length ? catalog : CAREER_CARS} links={st.links} onSelect={(uid: string) => go('garage', uid)} />
        </Card>
      )}

      <Card hover={false} style={{ padding: 18, marginTop: 16 }}>
        <CardHead icon={<Swords size={16} />} title="Rivals" />
        <RivalRoster />
      </Card>

      <Card style={{ padding: 18, marginTop: 16 }}>
        <CardHead icon={<Trophy size={16} />} title="Trophy cabinet" right={<span className="row" style={{ gap: 6 }}><button className="btn sm primary" data-testid="hub-trophy-room" onClick={() => go('trophyroom')}>Trophy Room</button><button className="btn sm" data-testid="hub-collectibles-room" onClick={() => go('collectibles')}>Collectibles Room</button><button className="btn sm" onClick={() => go('trophies')}>Unlocks</button></span>} />
        <div className="row" style={{ gap: 14, alignItems: 'flex-end', overflowX: 'auto' }}>
          {UNLOCKS.filter((u) => u.kind === 'trophy').slice(0, 10).map((u, i) => {
            const got = isUnlocked(st, u.id)
            return (
              <motion.div key={u.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }} whileHover={{ y: -5 }} title={`${u.name}: ${got ? u.detail : u.hint}`} style={{ textAlign: 'center', minWidth: 74 }}>
                {trophyModelFor(u.id) ? <TrophyStill still={trophyModelFor(u.id)!.still} alt={u.name} size={56} locked={!got} /> : <div style={got ? undefined : { filter: 'grayscale(1) brightness(0.45)' }}><TrophyPhoto tier={u.tier!} seed={u.id} size={64} /></div>}
                <div style={{ fontSize: 10.5, fontWeight: 700, marginTop: 2, opacity: got ? 1 : 0.5 }}>{got ? u.name : '???'}</div>
              </motion.div>
            )
          })}
        </div>
        <div className="dim" style={{ fontSize: 11.5, marginTop: 8 }}>{st.unlocked.length} of {UNLOCKS.length} unlocked · next: {(() => { const f = careerFacts(st); const n = UNLOCKS.filter((u) => !isUnlocked(st, u.id)).map((u) => ({ u, p: u.progress(f) })).filter((x) => !unlockDone(x.p)).sort((a, b) => b.p.have / b.p.need - a.p.have / a.p.need)[0]; return n ? `${n.u.name} — ${n.u.hint} (${n.p.have}/${n.p.need})` : 'all done' })()}</div>
      </Card>


      {/* Free Roam daily jobs, cap, rentals & pre-weekend bonus */}
      {(() => {
        const frHub = freeRoamHubSummary(st)
        const capPct = Math.min(100, Math.round((frHub.earnedToday / frHub.dailyCap) * 100))
        return (
          <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="hub-freeroam">
            <CardHead icon={<Compass size={16} />} title="Free Roam — today’s jobs & earnings" right={<button className="btn sm" onClick={() => go('freeroam')}>Open Free Roam</button>} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
              <div>
                <div className="eyebrow">Daily cruise cap</div>
                <div className="mono" style={{ fontSize: 18, fontWeight: 900 }}>{fmtCr(frHub.earnedToday)} <span className="dim" style={{ fontSize: 12 }}>/ {fmtCr(frHub.dailyCap)}</span></div>
                <div style={{ height: 5, borderRadius: 3, background: 'rgba(255,255,255,0.08)', marginTop: 6, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${capPct}%`, background: 'var(--green)' }} />
                </div>
              </div>
              <div>
                <div className="eyebrow">Car rentals</div>
                <div className="mono" style={{ fontSize: 18, fontWeight: 900 }}>{frHub.rentedCount} listed</div>
                {frHub.pendingRentalCr > 0 ? (
                  <button className="btn primary sm" style={{ marginTop: 6 }} data-testid="hub-collect-rentals" onClick={() => act((s) => collectRentalIncome(s).state, { ok: `Collected ${fmtCr(frHub.pendingRentalCr)} rental income.` })}>Collect {fmtCr(frHub.pendingRentalCr)}</button>
                ) : (
                  <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>{frHub.rentedCount ? 'Accrues daily in the Garage' : 'Rent spare cars in the Garage'}</div>
                )}
              </div>
              <div>
                <div className="eyebrow">Exploration &amp; bonuses</div>
                <div className="dim" style={{ fontSize: 12, marginTop: 2 }}>{frHub.totalSectors} map sectors explored · {frHub.activeRivals.length} rival road run{frHub.activeRivals.length === 1 ? '' : 's'}</div>
                {frHub.driveToTrackBonus && <span className="chip green" style={{ fontSize: 10, marginTop: 6, display: 'inline-flex' }}>Drive-to-Track bonus ready ({frHub.driveToTrackBonus.roundTrackName})</span>}
                {frHub.openInvites.length > 0 && <span className="chip amber" style={{ fontSize: 10, marginTop: 6, marginLeft: 4, display: 'inline-flex' }}>{frHub.openInvites.length} Local Hero invite</span>}
              </div>
            </div>
            {frHub.jobs.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 8, marginTop: 12 }}>
                {frHub.jobs.map((j) => (
                  <div key={j.id} style={{ padding: 10, borderRadius: 10, border: `1px solid ${j.status === 'done' ? 'var(--green)' : 'var(--line)'}`, fontSize: 12 }}>
                    <div style={{ fontWeight: 700 }}>{j.title}</div>
                    <div className="dim" style={{ fontSize: 11, marginTop: 2 }}>{j.sponsorName} · +{fmtCr(j.rewardCr)}</div>
                    {j.status === 'open' ? (
                      <button className="btn sm" style={{ marginTop: 6 }} onClick={() => act((s) => acceptFreeRoamJob(s, j.id), { ok: `Tracking job: ${j.title}` })}>Track</button>
                    ) : (
                      <span className={`chip ${j.status === 'done' ? 'green' : 'cyan'}`} style={{ fontSize: 10, marginTop: 6, display: 'inline-flex' }}>{j.status === 'done' ? 'Done' : 'Tracking'}</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        )
      })()}

      <div className="grid" style={{ gridTemplateColumns: '1fr', gap: 16, marginTop: 16 }}>
        <Card style={{ padding: 18 }} data-tour="hub-money">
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
