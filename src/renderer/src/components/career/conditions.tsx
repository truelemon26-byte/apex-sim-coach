// v1.5.11 night races + Pure seasonal weather: badges and the briefing's Conditions card.
import { CloudSun, Lightbulb, Moon, Sun, Sunset, Thermometer, Wind } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { NO_PURE, SEASON_LABEL, TIME_OF_DAY_LABEL, fmtClock, fmtDay, type PureStatus, type RaceConditions, type TimeOfDay } from '@shared/career'
import { api } from '../../lib/api'
import { Card, CardHead } from '../ui'

const TOD_STYLE: Record<TimeOfDay, { bg: string; fg: string; border: string }> = {
  night: { bg: 'rgba(99,102,241,0.18)', fg: '#a5b4fc', border: 'rgba(129,140,248,0.55)' },
  dusk: { bg: 'rgba(251,146,60,0.16)', fg: '#fdba74', border: 'rgba(251,146,60,0.55)' },
  day: { bg: 'rgba(255,255,255,0.05)', fg: 'var(--text-2)', border: 'var(--line)' }
}
export function TodIcon({ tod, size = 11 }: { tod: TimeOfDay; size?: number }) {
  return tod === 'night' ? <Moon size={size} /> : tod === 'dusk' ? <Sunset size={size} /> : <Sun size={size} />
}
/** "Night · 21:30" / "Dusk-to-Night · 19:45" / "Day · 14:00" chip. */
export function TimeBadge({ tod, startMin, compact, testid }: { tod: TimeOfDay; startMin?: number; compact?: boolean; testid?: string }) {
  const s = TOD_STYLE[tod]
  return (
    <span className="chip" data-testid={testid ?? 'time-badge'} data-tod={tod} style={{ fontSize: compact ? 9.5 : 10.5, padding: compact ? '1px 6px' : undefined, background: s.bg, color: s.fg, border: '1px solid ' + s.border, gap: 4, display: 'inline-flex', alignItems: 'center' }}>
      <TodIcon tod={tod} size={compact ? 10 : 11} /> {TIME_OF_DAY_LABEL[tod]}{startMin != null ? ' · ' + fmtClock(startMin) + ' local' : ''}
    </span>
  )
}
export function SeasonChip({ c, compact }: { c: Pick<RaceConditions, 'season' | 'weather' | 'ambientC' | 'roadC' | 'hemisphere'>; compact?: boolean }) {
  return <span className="chip cyan" data-testid="season-chip" style={{ fontSize: compact ? 9.5 : 10.5, padding: compact ? '1px 6px' : undefined, gap: 4, display: 'inline-flex', alignItems: 'center' }}><CloudSun size={compact ? 10 : 11} /> {SEASON_LABEL[c.season]} · Pure: {c.weather.label} · {c.ambientC}°C / {c.roadC}°C</span>
}

export function usePureStatus(): PureStatus | null {
  const [s, setS] = useState<PureStatus | null>(null)
  useEffect(() => {
    let live = true
    const f = (api as unknown as { ac?: { pureStatus?: () => Promise<PureStatus | null> } })?.ac?.pureStatus
    if (!f) { setS(NO_PURE); return }
    f().then((x) => { if (live) setS(x ?? NO_PURE) }).catch(() => { if (live) setS(NO_PURE) })
    return () => { live = false }
  }, [])
  return s
}

/** Pre-race briefing: date, season, time of day and the Pure weather the launch will send to AC / CSP. */
export function ConditionsCard({ c, practice, qualifying, sessionLabel, pureOn }: { c: RaceConditions; practice?: RaceConditions; qualifying?: RaceConditions; sessionLabel: string; pureOn: boolean }) {
  const pure = usePureStatus()
  const night = c.timeOfDay !== 'day'
  return (
    <Card hover={false} style={{ padding: 18, marginTop: 16, ...(night ? { background: 'linear-gradient(135deg, rgba(30,27,75,0.75), rgba(10,12,20,0.85))', border: '1px solid rgba(129,140,248,0.35)' } : {}) }} data-testid="conditions-card" data-tod={c.timeOfDay}>
      <CardHead icon={night ? <Moon size={16} /> : <CloudSun size={16} />} title={'Conditions · Pure weather · ' + SEASON_LABEL[c.season]} right={<span className="row" style={{ gap: 6 }}><TimeBadge tod={c.timeOfDay} startMin={c.startMin} testid="briefing-time-badge" />{c.eventName && <span className="chip violet" style={{ fontSize: 10.5 }} data-testid="briefing-event-name">{c.eventName}</span>}</span>} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 8, marginBottom: 12 }} data-testid="conditions-tiles">
        <CondTile icon={night ? <Moon size={14} /> : <Sun size={14} />} label={sessionLabel} value={fmtClock(c.startMin)} sub={fmtDay(c.date, { weekday: 'short', day: 'numeric', month: 'short' })} testid="briefing-date" />
        <CondTile icon={<CloudSun size={14} />} label="Weather" value={c.weather.label} sub={pureOn ? 'Pure, calendar season' : 'Seasonal'} testid="briefing-weather" />
        <CondTile icon={<Thermometer size={14} />} label="Air / track" value={`${c.ambientC}° / ${c.roadC}°`} sub="Celsius" bar={Math.max(0, Math.min(1, (c.ambientC + 5) / 45))} />
        <CondTile icon={<Wind size={14} />} label="Wind" value={`${c.windKmh[0]}–${c.windKmh[1]}`} sub={`km/h · ${c.humidity}% humidity`} bar={Math.max(0, Math.min(1, c.windKmh[1] / 40))} />
      </div>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
        {practice && <span className="chip" data-testid="briefing-practice-day" style={{ fontSize: 10.5 }}>Practice · {fmtDay(practice.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {fmtClock(practice.startMin)}</span>}
        {qualifying && <span className="chip" data-testid="briefing-qualifying-day" style={{ fontSize: 10.5 }}>Qualifying · {fmtDay(qualifying.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {fmtClock(qualifying.startMin)}</span>}
        <span className="chip" data-testid="briefing-season" style={{ fontSize: 10.5 }}>{SEASON_LABEL[c.season]} · {c.geo.place}</span>
        <span className="chip" data-testid="briefing-start" style={{ fontSize: 10.5 }}>{sessionLabel} · {fmtClock(c.startMin)}{c.timeMult !== 1 ? ` · ${c.timeMult}×` : ''}</span>
        <span className="chip" style={{ fontSize: 10.5 }}>Sunset {c.sunset != null ? fmtClock(c.sunset) : '—'} · dark {c.nightfall != null ? fmtClock(c.nightfall) : '—'}</span>
        <span className="chip green" data-testid="briefing-live-weather" style={{ fontSize: 10.5 }}>Live weather off</span>
        <span className="chip mono" style={{ fontSize: 10.5 }}>{c.weather.preset ?? 'closest installed'} · CSP {c.weather.cspType}</span>
      </div>
      {night && <div className="row" style={{ gap: 8, marginTop: 10, fontSize: 12.5, padding: '8px 10px', borderRadius: 10, background: 'rgba(99,102,241,0.12)', border: '1px solid rgba(129,140,248,0.3)' }} data-testid="briefing-night-note"><Lightbulb size={14} color="#fde68a" /> {c.timeOfDay === 'night' ? (c.floodlit ? 'Floodlit night race.' : 'Night race.') : 'Dusk-to-night: lights out in the last daylight, the sun sets during the race.'} Headlights on (AC default key L / your wheel button); the AI switch theirs with the light. Night lighting needs Custom Shaders Patch (24-hour conditions).{c.note ? ' ' + c.note : ''}</div>}
      <div className="dim" style={{ fontSize: 11.5, marginTop: 8, lineHeight: 1.5 }} data-testid="briefing-pure-line">
        {pureOn ? <>Pure handles the weather: Apex selects Pure as the WeatherFX style and sends the calendar date, the season and CSP weather type {c.weather.cspType} with the launch. </> : <>Pure selection is off in Settings → Career; the seasonal conditions are still sent to CSP. </>}
        {pure ? pure.note : 'Checking Pure…'}
      </div>
    </Card>
  )
}

function CondTile({ icon, label, value, sub, bar, testid }: { icon: ReactNode; label: string; value: string; sub: string; bar?: number; testid?: string }) {
  return (
    <div data-testid={testid} style={{ padding: '10px 10px 8px', borderRadius: 12, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--line)' }}>
      <div className="row dim" style={{ gap: 5, fontSize: 11 }}>{icon}{label}</div>
      <div style={{ fontWeight: 900, fontSize: 16, marginTop: 3, lineHeight: 1.15 }}>{value}</div>
      <div className="dim" style={{ fontSize: 10.5, marginTop: 2 }}>{sub}</div>
      {bar != null && <div style={{ height: 4, borderRadius: 2, background: 'rgba(255,255,255,0.08)', marginTop: 6, overflow: 'hidden' }}><div style={{ width: `${bar * 100}%`, height: '100%', background: 'var(--grad)' }} /></div>}
    </div>
  )
}
