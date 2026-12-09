// "Feedback" for a Legends card: how to close the gap to the legend's lap, built only from Liam's own
// telemetry on that layout (best lap vs his best sectors and corners) plus the track breakdown.
// Nothing here pretends to know the legend's telemetry — the record is a reference point only.
import type { Session } from '../types'
import type { TrackBreakdown } from '../tracklib/breakdown'
import { analyseSession, type Finding } from '../coach/engine'
import { bestLap, formatLapTime, validLaps } from '../analysis/laps'
import type { LegendCard } from './types'
import type { MyTimes } from './index'

export interface FeedbackSection { heading: string; lines: string[] }
export interface LegendFeedback { title: string; sections: FeedbackSection[]; speech: string }

const s1 = (x: number) => (Math.round(x * 10) / 10).toFixed(1)
const sectorName = (i: number) => `sector ${i + 1}`

export function sectorLosses(sessions: Session[]): { index: number; loss: number; best: number; inBestLap: number }[] {
  const laps = sessions.flatMap((s) => validLaps(s)).filter((l) => l.sectors?.length >= 2)
  if (!laps.length) return []
  const best = laps.reduce((a, b) => (b.time < a.time ? b : a))
  const nSec = best.sectors.length
  const out: { index: number; loss: number; best: number; inBestLap: number }[] = []
  for (let i = 0; i < nSec; i++) {
    const vals = laps.map((l) => l.sectors[i]).filter((x) => x > 0)
    if (!vals.length) continue
    const b = Math.min(...vals)
    out.push({ index: i, best: b, inBestLap: best.sectors[i], loss: best.sectors[i] - b })
  }
  return out.sort((a, b) => b.loss - a.loss)
}

/** Findings often already start with the corner name ("Clark Curve: …"); strip it so it isn't repeated. */
const stripCorner = (text: string, corner?: string | null) => {
  if (!corner) return text
  let t = text
  while (t.toLowerCase().startsWith(corner.toLowerCase() + ':')) t = t.slice(corner.length + 1).trimStart()
  return t !== text ? t.charAt(0).toUpperCase() + t.slice(1) : t
}
export function findingLine(f: Finding): string {
  const ev = f.evidence[0]
  const title = stripCorner(f.title, f.corner).replace(/\.$/, '')
  const advice = stripCorner(f.advice, f.corner)
  return `${f.corner ? f.corner + ': ' : ''}${title}. ${advice}${ev ? ` (${ev.label}: you ${ev.yours}, aim ${ev.target})` : ''}`
}

export function legendFeedback(card: LegendCard, mine: MyTimes, sessions: Session[], breakdown: TrackBreakdown | null): LegendFeedback {
  const sections: FeedbackSection[] = []
  const speech: string[] = []
  const best = mine.best
  const where = `${card.venueName}${card.layoutName && !/^main/i.test(card.layoutName) ? ' ' + card.layoutName : ''}`
  if (!best) return { title: where, sections: [{ heading: 'No laps yet', lines: ['Drive a few clean laps here and Feedback will appear.'] }], speech: '' }

  // 1) The gap
  const gapLines: string[] = []
  if (card.record) {
    const gap = best.time - card.record.seconds
    gapLines.push(`Your best: ${formatLapTime(best.time)} in the ${best.car}. ${card.record.driver}'s race lap record: ${card.record.time} (${card.record.car}, ${card.record.year}${card.record.class ? `, ${card.record.class}` : ''}).`)
    gapLines.push(gap > 0 ? `Gap: +${gap.toFixed(3)} s.` : `You're ${Math.abs(gap).toFixed(3)} s under the race lap record time — remember the record was set in race conditions.`)
    gapLines.push(`The record car is a ${card.record.class || 'different'} machine, so most of that gap is car and conditions, not you. The part you can close is the gap between your best lap and the laps you've already shown you can do.`)
    speech.push(gap > 0
      ? `Here's how to close the gap at ${where}. Your best is ${formatLapTime(best.time, 1)}, about ${s1(gap)} seconds off ${card.record.driver}'s record in the ${card.record.car}. Much of that is the car, so let's go after the time that's already in you.`
      : `At ${where} you're under the record time, nice work. Let's still tidy up the lap.`)
  }
  const allLoss = sectorLosses(sessions)
  const stitched = allLoss.length ? allLoss.reduce((a, x) => a + x.best, 0) : null
  if (stitched && stitched < best.time - 0.05) {
    gapLines.push(`Your best sectors stitched together make ${formatLapTime(stitched)} — ${(best.time - stitched).toFixed(2)} s you've already driven, just not in one lap.`)
    speech.push(`Your own best sectors add up to about ${s1(best.time - stitched)} seconds quicker than your best lap.`)
  }
  if (mine.perCar.length > 1) gapLines.push(`Best per car: ${mine.perCar.map((p) => `${p.car} ${formatLapTime(p.time)}`).join(' · ')}.`)
  sections.push({ heading: 'The gap', lines: gapLines })

  // 2) Weakest sectors
  if (allLoss.length) {
    const worst = allLoss.filter((x) => x.loss > 0.03)
    if (worst.length) {
      sections.push({ heading: 'Weakest sectors', lines: worst.slice(0, 3).map((x) => `${sectorName(x.index)[0].toUpperCase() + sectorName(x.index).slice(1)}: ${x.inBestLap.toFixed(3)} s on your best lap vs ${x.best.toFixed(3)} s best — ${x.loss.toFixed(2)} s to find.`) })
      speech.push(`The biggest chunk is ${sectorName(worst[0].index)}, about ${s1(worst[0].loss)} seconds.`)
    } else sections.push({ heading: 'Weakest sectors', lines: ['Your best lap already has your best sectors in it — the next step is finding new speed in the corners below.'] })
  }

  // 3) Corners, braking, minimum speeds and gears from the session with the best lap
  const bestSession = sessions.find((s) => s.id === best.sessionId) ?? sessions.find((s) => bestLap(s))
  if (bestSession && validLaps(bestSession).length >= 2) {
    const report = analyseSession(bestSession)
    const findings = [...report.findings].filter((f) => f.category !== 'session').sort((a, b) => b.gain - a.gain)
    const corners = findings.filter((f) => f.corner).slice(0, 3)
    if (corners.length) {
      sections.push({ heading: 'Corners to work on', lines: corners.map(findingLine) })
      speech.push(...corners.slice(0, 2).map((f) => `At ${f.corner}, ${stripCorner(f.title, f.corner).replace(/\.$/, '').toLowerCase()}. ${stripCorner(f.advice, f.corner)}`))
    }
    const gears = findings.filter((f) => f.category === 'gear').slice(0, 2)
    const lockups = findings.filter((f) => f.category === 'lockup').slice(0, 2)
    const extra = [...gears, ...lockups].filter((f) => !corners.includes(f)).map(findingLine)
    if (extra.length) sections.push({ heading: 'Gears and braking', lines: extra })
  } else if (bestSession) {
    sections.push({ heading: 'Corners to work on', lines: ['Only one valid lap in that session — do a run of 5+ laps so I can compare your corners lap to lap.'] })
  }
  if (breakdown) {
    const measured = breakdown.corners.filter((c) => c.gearSource === 'measured' && !c.flat)
    if (measured.length) {
      const g = measured.slice(0, 6).map((c) => `${c.name} ${c.gear}${['th', 'st', 'nd', 'rd'][c.gear] ?? 'th'}`).join(', ')
      const sec = sections.find((x) => x.heading === 'Gears and braking') ?? (sections.push({ heading: 'Gears and braking', lines: [] }), sections[sections.length - 1])
      sec.lines.push(`Your gears at the apex (measured): ${g}.`)
    }
  }

  // 4) Circuit-specific advice from the track breakdown
  if (breakdown) {
    const track = breakdown.strategy.filter((st) => st.kind === 'track').slice(0, 3)
    if (track.length) {
      sections.push({ heading: `${card.venueName} — circuit advice`, lines: track.map((st) => `${st.title}. ${st.detail}`) })
      speech.push(`${track[0].title}. ${track[0].detail}`)
    }
  }

  // 5) Target
  const target = stitched && stitched < best.time ? Math.max(stitched, best.time * 0.995) : best.time * 0.997
  sections.push({ heading: 'Next target', lines: [`Aim for ${formatLapTime(target)} next session. Once that sticks, take the next step — chip away rather than chase the whole gap at once.`] })
  speech.push(`Next session, aim for ${formatLapTime(target, 1)}.`)

  return { title: `How to close the gap — ${where}`, sections, speech: speech.join(' ') }
}
