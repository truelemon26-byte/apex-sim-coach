import { useEffect, useState } from 'react'
import type { DriverEntry, EnduranceReportFile, HourReport } from '@shared/career/enduranceReports'
import { Card, CardHead } from '../ui'
import { api } from '../../lib/api'

const fmtLap = (t: number | null) => { if (t == null) return '–'; const m = Math.floor(t / 60); const s = t - m * 60; return m ? `${m}:${s.toFixed(3).padStart(6, '0')}` : s.toFixed(3) }
const fmtDur = (s: number) => `${Math.floor(s / 60)} min`
const pct = (w: [number, number, number, number] | null) => w ? w.map((x) => `${Math.round(x * 100)}%`).join(' / ') : '–'
const temps = (w: [number, number, number, number] | null) => w ? w.map((x) => `${x}°`).join(' / ') : '–'
const pos = (e: DriverEntry) => e.positionStart == null || e.positionEnd == null ? '–' : `P${e.positionStart} to P${e.positionEnd} (${e.positionChange! > 0 ? '+' : ''}${e.positionChange})`

const ROWS: [string, (e: DriverEntry) => string][] = [
  ['Time driving', (e) => fmtDur(e.timeS)],
  ['Laps', (e) => String(e.laps)],
  ['Best lap', (e) => fmtLap(e.bestLap)],
  ['Average lap', (e) => fmtLap(e.avgLap)],
  ['Consistency', (e) => e.consistency == null ? '–' : String(e.consistency)],
  ['Valid / invalid laps', (e) => `${e.validLaps} / ${e.invalidLaps}`],
  ['Fuel used', (e) => e.fuelUsed == null ? '–' : `${e.fuelUsed.toFixed(2)} L`],
  ['Tyre wear left (FL / FR / RL / RR)', pct0],
  ['Tyre temp avg (FL / FR / RL / RR)', (e) => temps(e.tyreTempAvg)],
  ['Off-track laps', (e) => String(e.offTracks)],
  ['Incidents (damage)', (e) => String(e.incidents)],
  ['Pit stops', (e) => String(e.pitStops)],
  ['Position', pos]
]
function pct0(e: DriverEntry) { return pct(e.tyreWearEnd) }

export function HourTable({ r, live }: { r: HourReport; live?: boolean }) {
  const title = `Hour ${r.hour}${r.partial ? (live ? ' (in progress)' : ' (partial)') : ''}`
  return (
    <div style={{ marginTop: 10 }} data-testid={`endurance-hour-${r.hour}`}>
      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{title} <span className="dim" style={{ fontWeight: 400 }}>· {fmtDur(r.coveredS)} of race time</span></div>
      <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
        <thead><tr><th style={{ textAlign: 'left' }}></th><th style={{ textAlign: 'right' }}>You</th><th style={{ textAlign: 'right' }}>AI teammate</th><th style={{ textAlign: 'right' }}>Team</th></tr></thead>
        <tbody>
          {ROWS.map(([label, fn]) => (
            <tr key={label}><td className="dim">{label}</td>{[r.player, r.ai, r.team].map((e, i) => <td key={i} className="mono" style={{ textAlign: 'right' }}>{fn(e)}</td>)}</tr>
          ))}
        </tbody>
      </table>
      {r.team.aiInvalidLaps > 0 && <div className="dim" style={{ fontSize: 11, marginTop: 4 }}>{r.team.aiInvalidLaps} lap{r.team.aiInvalidLaps === 1 ? '' : 's'} driven by the AI teammate {r.team.aiInvalidLaps === 1 ? 'was' : 'were'} flagged invalid by the sim (autopilot laps are marked invalid). They count for the AI teammate and the team only.</div>}
    </div>
  )
}

/** Endurance hourly telemetry reports: the latest hour live while the race runs, and every hour by hour afterwards. */
export function EnduranceReportsPanel({ roundId }: { roundId: string }) {
  const [data, setData] = useState<EnduranceReportFile | null>(null)
  useEffect(() => {
    let on = true
    const load = () => { (api.career as unknown as { enduranceReports: (id: string) => Promise<EnduranceReportFile | null> }).enduranceReports(roundId).then((d) => { if (on) setData(d) }).catch(() => {}) }
    load()
    const t = setInterval(load, 15000)
    return () => { on = false; clearInterval(t) }
  }, [roundId])
  if (!data || (!data.reports.length && !data.current)) return null
  const live = !data.finished && data.current
  return (
    <Card hover={false} style={{ padding: 18, marginTop: 16 }} data-testid="endurance-reports">
      <CardHead title="Endurance: hourly telemetry reports" right={<span className="dim" style={{ fontSize: 11 }}>Race time {fmtDur(data.raceTimeS)}</span>} />
      {live && data.reports.length > 0 && <HourTable r={data.reports[data.reports.length - 1]} />}
      {live && <HourTable r={data.current!} live />}
      {!live && data.reports.map((r) => <HourTable key={r.hour} r={r} />)}
      {live && data.reports.length === 0 && <div className="dim" style={{ fontSize: 12, marginTop: 6 }}>The first hourly report appears after one hour of race time.</div>}
    </Card>
  )
}
