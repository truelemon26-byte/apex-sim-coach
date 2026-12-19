// v1.5.11 Career Calendar: month grid + chronological agenda of every race weekend, major email and paddock news story, with time
// simulation (+1 day, +1 week, to the next major event, to the next race, or to any future day you click).
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarDays, ChevronLeft, ChevronRight, FastForward, Flag, Mail, Newspaper, Play, SkipForward, StepForward } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { EMAIL_CAT_LABEL, NEWS_CAT_LABEL, SEASON_LABEL, addDays, calendarDate, calendarEntries, calendarOf, fmtDay, monthGrid, seasonFor, upcomingAgenda, type CalendarEntry, type EmailCat, type NewsCat, type SimMode } from '@shared/career'
import { Card, CardHead, swap } from '../../components/ui'
import { TimeBadge, TodIcon } from '../../components/career/conditions'
import { acEnv } from '../../lib/acCareer'
import { useCareer } from '../../lib/career'
import { useCtx } from './ctx'

const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const kindIcon = (e: Pick<CalendarEntry, 'kind'>, size = 12) => e.kind === 'race' ? <Flag size={size} /> : e.kind === 'email' ? <Mail size={size} /> : <Newspaper size={size} />
const catLabel = (e: CalendarEntry) => e.kind === 'race' ? (e.session === 'practice' ? 'Practice · Friday' : e.session === 'qualifying' ? 'Qualifying · Saturday' : 'Race · Sunday') : e.kind === 'email' ? EMAIL_CAT_LABEL[e.cat as EmailCat] : NEWS_CAT_LABEL[e.cat as NewsCat]
const raceColour = (e: CalendarEntry) => e.timeOfDay === 'night' ? '#818cf8' : e.timeOfDay === 'dusk' ? '#fb923c' : 'var(--accent)'

function EntryRow({ e, onOpen }: { e: CalendarEntry; onOpen?: () => void }) {
  return (
    <div className="row" data-testid={'agenda-' + e.kind} data-major={e.major ? '1' : '0'} style={{ gap: 10, alignItems: 'flex-start', padding: '8px 10px', borderRadius: 10, background: e.kind === 'race' ? (e.timeOfDay === 'night' ? 'rgba(99,102,241,0.10)' : e.timeOfDay === 'dusk' ? 'rgba(251,146,60,0.08)' : 'rgba(255,45,85,0.07)') : 'rgba(255,255,255,0.02)', border: '1px solid var(--line)', marginBottom: 6 }}>
      <div style={{ width: 58, flex: 'none', textAlign: 'center' }}>
        <div className="dim" style={{ fontSize: 10.5, textTransform: 'uppercase' }}>{fmtDay(e.date, { weekday: 'short' })}</div>
        <div style={{ fontWeight: 900, fontSize: 18, lineHeight: 1 }}>{fmtDay(e.date, { day: 'numeric' })}</div>
        <div className="dim" style={{ fontSize: 10.5 }}>{fmtDay(e.date, { month: 'short' })}</div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap', fontSize: 13 }}>
          <span style={{ color: e.kind === 'race' ? raceColour(e) : e.major ? 'var(--amber)' : 'var(--text-2)' }}>{kindIcon(e, 13)}</span>
          <b>{e.title}</b>
          {e.major && e.kind !== 'race' && <span className="chip amber" style={{ fontSize: 9.5, padding: '1px 6px' }}>Major</span>}
          {e.status === 'entered' && <span className="chip red" style={{ fontSize: 9.5, padding: '1px 6px' }}>Entered</span>}
          {e.status === 'today' && <span className="chip green" style={{ fontSize: 9.5, padding: '1px 6px' }}>Today</span>}
        </div>
        <div className="dim" style={{ fontSize: 11.5, marginTop: 2 }}>{catLabel(e)} · {e.detail}</div>
        {e.kind === 'race' && (
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
            {e.timeOfDay && <TimeBadge tod={e.timeOfDay} startMin={e.startMin} compact />}
            {e.forecast && <span className="chip cyan" style={{ fontSize: 9.5, padding: '1px 6px' }} data-testid="agenda-forecast">Pure forecast · {e.forecast}</span>}
          </div>
        )}
      </div>
      {onOpen && <button className="btn sm" onClick={onOpen}>Open</button>}
    </div>
  )
}

export function CalendarPage() {
  const { st, simulateTime } = useCareer()
  const { go } = useCtx()
  const today = calendarDate(st)
  const cal = calendarOf(st)
  const [weathers, setWeathers] = useState<string[]>([])
  useEffect(() => { let live = true; acEnv(false).then((e) => { if (live) setWeathers(e.weathers) }).catch(() => {}); return () => { live = false } }, [])
  const [view, setView] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) }))
  useEffect(() => { setView({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) }) }, [today])
  const [sel, setSel] = useState<string | null>(null)
  const [pause, setPause] = useState(true)
  const grid = useMemo(() => monthGrid(view.y, view.m), [view.y, view.m])
  const first = grid.flat().find(Boolean)!, last = [...grid.flat()].reverse().find(Boolean)!
  const monthEntries = useMemo(() => calendarEntries(st, first, last, { weathers }), [st, first, last, weathers])
  const byDay = useMemo(() => { const m = new Map<string, CalendarEntry[]>(); for (const e of monthEntries) m.set(e.date, [...(m.get(e.date) ?? []), e]); return m }, [monthEntries])
  const agenda = useMemo(() => upcomingAgenda(st, 24, { weathers }), [st, weathers])
  const report = cal.reports[0] ?? null
  const nextRace = agenda.find((e) => e.kind === 'race')
  const homeSeason = seasonFor(today, nextRace?.conditions?.hemisphere ?? 'north')
  const run = (mode: SimMode) => { simulateTime(mode, { pauseOnMajor: pause }); setSel(null) }
  const shift = (d: number) => setView((v) => { const m = v.m + d; return { y: v.y + Math.floor((m - 1) / 12), m: ((m - 1 + 120) % 12) + 1 } })
  const selEntries = sel ? calendarEntries(st, sel, sel, { weathers }) : []
  const open = (e: CalendarEntry) => e.kind === 'race' ? go('weekend', e.roundId) : e.kind === 'email' ? go('hub') : go('feed')
  return (
    <div data-testid="calendar-page">
      <Card hover={false} style={{ padding: 20, background: 'linear-gradient(120deg, rgba(255,45,85,0.12), rgba(10,12,20,0.6))' }}>
        <div className="row spread" style={{ gap: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <div>
            <div className="eyebrow">Career calendar · in-game date</div>
            <div data-testid="calendar-date" style={{ fontSize: 38, fontWeight: 900, letterSpacing: '-0.03em', lineHeight: 1.05, marginTop: 4 }}>{fmtDay(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
            <div className="row" style={{ gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
              <span className="chip cyan" data-testid="calendar-season">{SEASON_LABEL[homeSeason]} · Pure seasonal weather</span>
              <span className="chip green" data-testid="calendar-live-off">Live weather off · seasons follow this calendar</span>
              {nextRace && <span className="chip" data-testid="calendar-next-race">Next race in {Math.max(0, Math.round((Date.parse(nextRace.date) - Date.parse(today)) / 86400000))} day(s): {nextRace.track}</span>}
            </div>
          </div>
          <div style={{ display: 'grid', gap: 8, justifyItems: 'end' }}>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button className="btn sm" data-testid="sim-day" onClick={() => run({ kind: 'day' })}><StepForward size={13} /> +1 day</button>
              <button className="btn sm" data-testid="sim-week" onClick={() => run({ kind: 'week' })}><SkipForward size={13} /> +1 week</button>
              <button className="btn sm" data-testid="sim-next-race" onClick={() => run({ kind: 'nextRace' })}><Flag size={13} /> Simulate to next race</button>
              <button className="btn sm primary" data-testid="sim-next-major" onClick={() => run({ kind: 'nextMajor' })}><FastForward size={13} /> Simulate to next major event</button>
            </div>
            <label className="row dim" style={{ gap: 6, fontSize: 11.5, cursor: 'pointer' }}><input type="checkbox" checked={pause} onChange={(e) => setPause(e.target.checked)} data-testid="sim-pause" /> Pause +1 week / Simulate to date on major emails &amp; news (race days always stop the clock)</label>
          </div>
        </div>
      </Card>

      <AnimatePresence>
        {report && (
          <motion.div key={report.id} variants={swap} initial="hidden" animate="show" exit="exit">
            <Card hover={false} style={{ padding: 16, marginTop: 16, borderColor: report.reason === 'race' ? 'var(--accent)' : report.reason === 'email' || report.reason === 'news' ? 'var(--amber)' : undefined }} data-testid="sim-report" data-reason={report.reason}>
              <CardHead icon={<Play size={15} />} title="What happened" right={<span className="dim" style={{ fontSize: 11 }}>{fmtDay(report.from, { day: 'numeric', month: 'short' })} → {fmtDay(report.to, { day: 'numeric', month: 'short', year: 'numeric' })}</span>} />
              <div style={{ fontSize: 13.5, fontWeight: 700 }} data-testid="sim-report-message">{report.message}</div>
              {report.stoppedOn && <div style={{ marginTop: 10 }}><EntryRow e={report.stoppedOn} onOpen={() => open(report.stoppedOn!)} /></div>}
              {report.arrived.length > 0 && (
                <div style={{ marginTop: 8 }} data-testid="sim-report-arrived">
                  <div className="dim" style={{ fontSize: 11.5, marginBottom: 4 }}>Arrived along the way ({report.arrived.length})</div>
                  {report.arrived.map((a) => <div key={a.id} className="row" style={{ gap: 8, fontSize: 12.5, padding: '3px 0' }}>{a.kind === 'email' ? <Mail size={12} color={a.major ? 'var(--amber)' : undefined} /> : <Newspaper size={12} color={a.major ? 'var(--amber)' : undefined} />}<span className="mono dim" style={{ fontSize: 11 }}>{fmtDay(a.date, { day: 'numeric', month: 'short' })}</span><span>{a.title}</span>{a.major && <span className="chip amber" style={{ fontSize: 9, padding: '0 5px' }}>Major</span>}<span className="chip" style={{ fontSize: 9, padding: '0 5px' }}>{a.kind === 'email' ? 'Inbox · unread' : 'Paddock Feed · new'}</span></div>)}
                </div>
              )}
              <div className="row" style={{ gap: 8, marginTop: 10 }}>
                <button className="btn sm" onClick={() => go('hub')}><Mail size={12} /> Inbox</button>
                <button className="btn sm" onClick={() => go('feed')}><Newspaper size={12} /> Paddock Feed</button>
                {report.reason === 'race' && report.stoppedOn?.roundId && <button className="btn sm primary" onClick={() => go('weekend', report.stoppedOn!.roundId)}><Flag size={12} /> Race weekend</button>}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)', gap: 16, marginTop: 16, alignItems: 'start' }}>
        <Card hover={false} style={{ padding: 16 }} data-testid="calendar-month">
          <CardHead icon={<CalendarDays size={16} />} title={new Date(Date.UTC(view.y, view.m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
            right={<span className="row" style={{ gap: 4 }}><button className="btn sm ghost" aria-label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={14} /></button><button className="btn sm ghost" onClick={() => setView({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) })}>Today</button><button className="btn sm ghost" aria-label="Next month" data-testid="month-next" onClick={() => shift(1)}><ChevronRight size={14} /></button></span>} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 4 }}>
            {WD.map((d) => <div key={d} className="dim" style={{ fontSize: 10.5, textAlign: 'center', textTransform: 'uppercase', padding: '2px 0' }}>{d}</div>)}
            {grid.flat().map((d, i) => {
              if (!d) return <div key={'x' + i} />
              const es = byDay.get(d) ?? []
              const past = d < today, isToday = d === today, chosen = d === sel
              const race = es.find((e) => e.kind === 'race')
              const mails = es.filter((e) => e.kind === 'email'), stories = es.filter((e) => e.kind === 'news')
              return (
                <button key={d} data-testid={'day-' + d} data-today={isToday ? '1' : undefined} onClick={() => setSel(d)} title={es.map((e) => e.title).join('\n')}
                  style={{ minHeight: 64, textAlign: 'left', padding: 5, borderRadius: 8, cursor: 'pointer', color: 'inherit', opacity: past ? 0.45 : 1,
                    background: race ? (race.timeOfDay === 'night' ? 'rgba(99,102,241,0.22)' : race.timeOfDay === 'dusk' ? 'rgba(251,146,60,0.18)' : 'rgba(255,45,85,0.16)') : 'rgba(255,255,255,0.025)',
                    border: chosen ? '2px solid #fff' : isToday ? '2px solid var(--green)' : '1px solid var(--line)' }}>
                  <div className="row spread" style={{ fontSize: 11.5, fontWeight: isToday ? 900 : 600 }}><span>{Number(d.slice(8))}</span>{race && <span style={{ color: raceColour(race) }}>{race.timeOfDay ? <TodIcon tod={race.timeOfDay} size={11} /> : <Flag size={11} />}</span>}</div>
                  {race && <div style={{ fontSize: 9.5, fontWeight: 800, lineHeight: 1.15, marginTop: 2, color: raceColour(race), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{race.track}</div>}
                  <div className="row" style={{ gap: 3, marginTop: 3, flexWrap: 'wrap' }}>
                    {mails.length > 0 && <span className="row" style={{ gap: 2, fontSize: 9.5, color: mails.some((m) => m.major) ? 'var(--amber)' : 'var(--text-2)' }}><Mail size={9} />{mails.length}</span>}
                    {stories.length > 0 && <span className="row" style={{ gap: 2, fontSize: 9.5, color: stories.some((m) => m.major) ? 'var(--amber)' : 'var(--text-2)' }}><Newspaper size={9} />{stories.length}</span>}
                  </div>
                </button>
              )
            })}
          </div>
          <div className="row dim" style={{ gap: 12, fontSize: 11, marginTop: 8, flexWrap: 'wrap' }}>
            <span className="row" style={{ gap: 4 }}><Flag size={11} color="var(--accent)" /> Day race</span><span className="row" style={{ gap: 4, color: '#fdba74' }}><TodIcon tod="dusk" /> Dusk-to-Night</span><span className="row" style={{ gap: 4, color: '#a5b4fc' }}><TodIcon tod="night" /> Night race</span><span className="row" style={{ gap: 4 }}><Mail size={11} /> Email</span><span className="row" style={{ gap: 4 }}><Newspaper size={11} /> News</span><span style={{ color: 'var(--amber)' }}>Amber = major</span>
          </div>
          {sel && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--line)' }} data-testid="day-panel">
              <div className="row spread" style={{ marginBottom: 6 }}>
                <b>{fmtDay(sel, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b>
                {sel > today ? <button className="btn sm primary" data-testid="sim-to-date" onClick={() => run({ kind: 'toDate', date: sel })}><FastForward size={12} /> Simulate to this date</button> : <span className="dim" style={{ fontSize: 11.5 }}>{sel === today ? 'Today' : 'In the past'}</span>}
              </div>
              {selEntries.length ? selEntries.map((e) => <EntryRow key={e.id} e={e} onOpen={e.kind === 'race' || e.status === 'arrived' ? () => open(e) : undefined} />) : <div className="dim" style={{ fontSize: 12 }}>Nothing scheduled.{sel > today ? ' Simulating here stops early if a race or major event lands first' + (pause ? '' : ' (pausing on major events is off: everything on the way is reported)') + '.' : ''}</div>}
            </div>
          )}
        </Card>
        <Card hover={false} style={{ padding: 16 }} data-testid="calendar-agenda">
          <CardHead icon={<CalendarDays size={16} />} title="Upcoming" right={<span className="dim" style={{ fontSize: 11 }}>Races · major emails · paddock news</span>} />
          {agenda.length ? agenda.map((e) => <EntryRow key={e.id} e={e} onOpen={e.kind === 'race' ? () => open(e) : undefined} />) : <div className="dim" style={{ fontSize: 12.5 }}>Nothing scheduled yet. Start a season in Season planner &amp; logistics and its race weekends, team notices and paddock stories appear here.</div>}
          <div className="dim" style={{ fontSize: 11, marginTop: 6 }}>Until {fmtDay(addDays(today, 400), { month: 'short', year: 'numeric' })}. Emails land unread in the Inbox and stories appear in the Paddock Feed when the calendar reaches their date.</div>
        </Card>
      </div>
    </div>
  )
}
