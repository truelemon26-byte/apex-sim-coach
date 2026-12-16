// v1.5.4 post-practice performance breakdown (request: "After a practice session give me a breakdown of my performance, how
// to improve, what I did good and what I did bad, in the briefing section").
//
// Everything here is computed from the practice session that was actually recorded: the laps (AC's official times and
// cut counts from race_out.json, or telemetry laps for a manual session), AC's sector splits when the result file has
// them, the round's reference lap (unless practice itself set it), the practice standings (fastest AI, from AC) and the
// damage recorded in the session. Nothing is invented: a point is only made when the data for it exists.
import type { Reference } from './weekend'
import type { SessionResult } from './engine'
import type { SessionStandings } from './standings'
import { DAMAGE_ZONES, ZONE_LABEL, hasDamage, type Zones } from './damage'

export interface SectorStat { index: number; best: number; onBestLap: number | null; avg: number; spread: number; lostOnBestLap: number }
export interface PracticeStats {
  laps: number; valid: number; invalid: number; cuts: number; cleanPct: number
  best: number | null; median: number | null; bestToMedian: number | null; stdev: number | null
  theoretical: number | null; theoreticalGain: number | null
  sectors: SectorStat[]
  trend: number | null
  ref: number | null; refSource: Reference['source'] | null; refPct: number | null
  rival: { name: string; best: number; gap: number } | null
  damage: Zones | null
}
export interface PracticeBreakdown { stats: PracticeStats; headline: string; good: string[]; bad: string[]; improve: string[]; speech: string }

const fmt = (s: number) => { const m = Math.floor(s / 60); const r = s - m * 60; return m ? `${m}:${r.toFixed(3).padStart(6, '0')}` : r.toFixed(3) }
const sec = (s: number) => `${s.toFixed(s < 10 ? 2 : 1)} s`
const median = (xs: number[]) => { const a = [...xs].sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : null }
const stdev = (xs: number[]) => { if (xs.length < 2) return null; const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1)) }

export function practiceStats(p: SessionResult, o: { ref?: Reference | null; standings?: SessionStandings | null; damage?: Zones | null } = {}): PracticeStats {
  const counted = p.laps.filter((l) => l.timing !== 'unreliable')
  const valid = counted.filter((l) => l.valid && l.time > 0)
  const times = valid.map((l) => l.time)
  const best = times.length ? Math.min(...times) : null
  // laps slower than 107% of the best are traffic, spins or cool-down laps: left out of the consistency numbers
  const racing = best ? times.filter((t) => t <= best * 1.07) : []
  const med = median(racing)
  const sd = stdev(racing)
  // sectors: only laps with the same number of AC sector splits
  const withS = valid.filter((l) => l.sectors && l.sectors.length >= 2 && l.time <= (best ?? Infinity) * 1.07)
  const n = withS.length ? withS[0].sectors!.length : 0
  const sl = withS.filter((l) => l.sectors!.length === n)
  const bestLap = best != null ? valid.find((l) => l.time === best) : undefined
  const sectors: SectorStat[] = sl.length >= 1 ? Array.from({ length: n }, (_, i) => {
    const xs = sl.map((l) => l.sectors![i])
    const b = Math.min(...xs)
    const on = bestLap?.sectors?.length === n ? bestLap.sectors[i] : null
    return { index: i + 1, best: b, onBestLap: on, avg: xs.reduce((a, c) => a + c, 0) / xs.length, spread: Math.max(...xs) - b, lostOnBestLap: on != null ? on - b : 0 }
  }) : []
  const theoretical = sectors.length && sl.length >= 2 ? sectors.reduce((a, s) => a + s.best, 0) : null
  const half = Math.floor(racing.length / 2)
  const ordered = valid.filter((l) => best && l.time <= best * 1.07).map((l) => l.time)
  const trend = ordered.length >= 4 ? (median(ordered.slice(0, half)) ?? 0) - (median(ordered.slice(half)) ?? 0) : null
  const ref = o.ref && o.ref.source !== 'practice' ? o.ref.lap : null
  const rivalRow = o.standings?.rows.filter((r) => !r.me && r.best != null).sort((a, b) => a.best! - b.best!)[0]
  return {
    laps: counted.length, valid: valid.length, invalid: counted.length - valid.length, cuts: counted.reduce((a, l) => a + (l.cuts ?? (l.valid ? 0 : 1)), 0),
    cleanPct: counted.length ? Math.round((valid.length / counted.length) * 100) : 0,
    best, median: med, bestToMedian: best != null && med != null ? med - best : null, stdev: sd,
    theoretical, theoreticalGain: theoretical != null && best != null ? Math.max(0, best - theoretical) : null,
    sectors, trend,
    ref, refSource: o.ref?.source ?? null, refPct: ref && best ? (best / ref - 1) * 100 : null,
    rival: rivalRow && best != null ? { name: rivalRow.name, best: rivalRow.best!, gap: best - rivalRow.best! } : null,
    damage: o.damage ?? null
  }
}

export function practiceBreakdown(p: SessionResult, o: { ref?: Reference | null; standings?: SessionStandings | null; damage?: Zones | null; carName?: string } = {}): PracticeBreakdown {
  const s = practiceStats(p, o)
  const good: string[] = [], bad: string[] = [], improve: string[] = []
  if (!s.laps) {
    const headline = 'No timed laps were recorded in practice, so there is nothing to analyse yet.'
    return { stats: s, headline, good, bad: ['No timed laps recorded.'], improve: ['Run practice again and complete at least 5 timed laps so the breakdown has data.'], speech: headline }
  }
  // what went well
  if (s.valid >= 3 && s.cleanPct >= 80) good.push(`Clean driving: ${s.valid} of ${s.laps} laps valid (${s.cleanPct}%).`)
  if (s.stdev != null && s.valid >= 3 && s.stdev <= 0.5) good.push(`Consistent: your racing laps were within σ ${s.stdev.toFixed(2)} s of each other.`)
  if (s.refPct != null && s.refPct <= 1) good.push(s.refPct <= 0 ? `On target pace: best ${fmt(s.best!)} is ${sec(-s.refPct * s.ref! / 100)} under the ${fmt(s.ref!)} reference.` : `Close to target: best ${fmt(s.best!)} is within ${s.refPct.toFixed(1)}% of the ${fmt(s.ref!)} reference.`)
  if (s.rival && s.rival.gap <= 0.3) good.push(s.rival.gap <= 0 ? `Fastest in practice: ${sec(-s.rival.gap)} quicker than ${s.rival.name} (${fmt(s.rival.best)}).` : `On the pace of the fastest AI: only ${sec(s.rival.gap)} behind ${s.rival.name}.`)
  if (s.trend != null && s.trend >= 0.3) good.push(`You got faster through the session: second-half median ${sec(s.trend)} quicker than the first.`)
  const strong = s.sectors.length >= 2 ? [...s.sectors].sort((a, b) => a.spread - b.spread)[0] : null
  if (strong && s.sectors.length >= 2 && strong.spread <= 0.25) good.push(`Sector ${strong.index} is your strongest: every lap within ${sec(strong.spread)} of your best there (${strong.best.toFixed(3)} s).`)
  if (s.damage && !hasDamage(s.damage)) good.push('No damage: the car came back in one piece.')
  if (!good.length && s.best != null) good.push(`You set a best of ${fmt(s.best)} over ${s.laps} laps: a baseline to build on.`)
  // what went badly
  if (s.invalid) bad.push(`${s.invalid} lap${s.invalid > 1 ? 's' : ''} invalidated for track limits / cuts (${s.cleanPct}% clean).`)
  if (s.stdev != null && s.stdev > 1.0) bad.push(`Inconsistent: lap-to-lap spread σ ${s.stdev.toFixed(2)} s.`)
  if (s.bestToMedian != null && s.bestToMedian > 1.0) bad.push(`Your typical lap (${fmt(s.median!)}) is ${sec(s.bestToMedian)} off your best: the best lap was a one-off.`)
  if (s.refPct != null && s.refPct > 2) bad.push(`Off the pace: ${s.refPct.toFixed(1)}% (${sec(s.best! - s.ref!)}) slower than the ${fmt(s.ref!)} reference.`)
  if (s.rival && s.rival.gap > 0.5) bad.push(`${sec(s.rival.gap)} behind the fastest AI, ${s.rival.name} (${fmt(s.rival.best)}).`)
  const weak = s.sectors.length >= 2 ? [...s.sectors].sort((a, b) => (b.avg - b.best) - (a.avg - a.best))[0] : null
  if (weak && weak.avg - weak.best > 0.3) bad.push(`Sector ${weak.index} costs you most: on average ${sec(weak.avg - weak.best)} slower than your best there.`)
  if (s.trend != null && s.trend <= -0.3) bad.push(`You slowed down through the session (second half ${sec(-s.trend)} slower): tyres overheating or concentration dropping.`)
  if (s.damage && hasDamage(s.damage)) bad.push(`Damage picked up: ${DAMAGE_ZONES.filter((k) => s.damage![k] >= 0.5).map((k) => `${ZONE_LABEL[k].toLowerCase()} ${Math.round(s.damage![k])}%`).join(', ')}.`)
  if (s.valid < 3) bad.push(`Only ${s.valid} valid lap${s.valid === 1 ? '' : 's'}: not enough to find a rhythm.`)
  // how to improve: one action per problem, specific to the numbers above
  if (s.invalid) improve.push(`Track limits: ${s.invalid} lap${s.invalid > 1 ? 's' : ''} lost. Keep two wheels inside the white line at every exit; a lap that counts beats a fast one that doesn't. Give up 0.1 s on the exit kerbs that caught you.`)
  if (s.theoreticalGain != null && s.theoreticalGain >= 0.15) {
    const lossy = [...s.sectors].filter((x) => x.lostOnBestLap > 0.05).sort((a, b) => b.lostOnBestLap - a.lostOnBestLap)
    improve.push(`Your theoretical best (best sectors added up) is ${fmt(s.theoretical!)}, ${sec(s.theoreticalGain)} quicker than your best lap.${lossy.length ? ` On the best lap you left ${lossy.map((x) => `${sec(x.lostOnBestLap)} in S${x.index}`).join(', ')}.` : ''} String your best sectors together.`)
  }
  if (weak && weak.avg - weak.best > 0.3) improve.push(`Sector ${weak.index}: fix one corner at a time. Same brake marker every lap, release the brake smoothly to the apex, and only throttle when the wheel is unwinding. Target: average within 0.2 s of your ${weak.best.toFixed(3)} s best there.`)
  if (s.stdev != null && s.stdev > 0.5) improve.push(`Consistency first: run 5 laps in a row within 0.5 s of each other (you're at σ ${s.stdev.toFixed(2)} s) before chasing lap time. Pick fixed brake boards and turn-in points.`)
  if (s.refPct != null && s.refPct > 0) improve.push(`To hit the ${fmt(s.ref!)} target you need ${sec(s.best! - s.ref!)}${s.sectors.length ? `, about ${sec((s.best! - s.ref!) / s.sectors.length)} per sector` : ''}. Brake a little later and carry more minimum speed rather than over-driving the entry.`)
  if (s.rival && s.rival.gap > 0.3) improve.push(`${s.rival.name} is the benchmark at ${fmt(s.rival.best)}: you need ${sec(s.rival.gap)} to match them before qualifying.`)
  if (s.trend != null && s.trend <= -0.3) improve.push('Manage the tyres: back off for a cool-down lap when the times climb, then push again.')
  if (s.damage && hasDamage(s.damage)) improve.push('Repair the damage in the Garage before qualifying: unrepaired damage carries over and costs top speed, grip and braking stability.')
  if (s.valid < 3) improve.push('Do more laps next time: at least 5 clean timed laps give a reliable read.')
  if (!improve.length) improve.push(`Good session. In qualifying, take your ${fmt(s.best!)} rhythm and push only where you're most comfortable${strong ? ` (sector ${strong.index})` : ''}.`)
  const headline = `Practice: ${s.laps} laps, best ${s.best != null ? fmt(s.best) : 'no valid lap'}${s.median != null ? `, typical ${fmt(s.median)}` : ''}, ${s.cleanPct}% clean.`
  const speech = [headline, good.length ? `What went well. ${good.slice(0, 2).join(' ')}` : '', bad.length ? `What to work on. ${bad.slice(0, 2).join(' ')}` : '', `How to improve. ${improve.slice(0, 3).join(' ')}`].filter(Boolean).join(' ')
  return { stats: s, headline, good, bad, improve, speech }
}
