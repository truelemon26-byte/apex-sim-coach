// Offline conversational coach: answers questions using only the analytical engine's findings,
// the session metrics and the tips library. No network, no API key.
import type { SessionReport, Finding } from '@shared/coach/engine'
import type { Session } from '@shared/types'
import { TIPS } from '@shared/programme/tips'
import { formatLapTime } from '@shared/analysis/laps'
import { TRACKS } from '@shared/tracks'
import type { TrackBreakdown } from '@shared/tracklib/breakdown'
import { isEstimate } from '@shared/tracklib/breakdown'
import type { DriverScore, AcademyScore } from '@shared/profile/scores'
import type { LevelDef, WeekAttendance } from '@shared/profile/levels'
import type { DriverProfile } from '@shared/types'

/** Everything the coach knows about the driver beyond this one session. */
export interface CoachContext {
  profile: DriverProfile
  level: LevelDef
  week?: WeekAttendance
  nudge: { kind: string; remaining: number; daysLeft: number }
  driver: DriverScore
  academy: AcademyScore
  breakdown?: TrackBreakdown | null
}
const kmh = (v: number) => `${Math.round(v * 3.6)} km/h`
const tag = (b: TrackBreakdown) => (isEstimate(b.provenance) ? ' (estimated — drive more laps here for measured numbers)' : '')

function levelAnswer(c: CoachContext): string {
  const w = c.week
  const done = w?.attended ?? 0
  const st = c.nudge.kind === 'met' ? `You've hit this week's target already — anything more is a bonus.`
    : c.nudge.kind === 'at-risk' ? `You need ${c.nudge.remaining} more day${c.nudge.remaining === 1 ? '' : 's'} but there ${c.nudge.daysLeft === 1 ? 'is' : 'are'} only ${c.nudge.daysLeft} left — this week's target is at risk, which costs Academy Score and your weekly streak.`
    : `${c.nudge.remaining} more day${c.nudge.remaining === 1 ? '' : 's'} to go, ${c.nudge.daysLeft} day${c.nudge.daysLeft === 1 ? '' : 's'} left.`
  return `You're on **${c.level.name}**: ${c.level.daysPerWeek} days a week, sessions of at least ${c.level.minSessionMin} minutes to count as practice. This week: ${done}/${c.level.daysPerWeek} days${w ? `, ${Math.round(w.seatMin)} min seat time` : ''}. ${st}

You can change level any time in Settings → Learning level; drills scale with it (lap counts ×${c.level.drillLapFactor}).`
}
function scoreAnswer(c: CoachContext): string {
  const d = c.driver, a = c.academy
  const comps = Object.entries(d.components).sort((x, y) => x[1] - y[1])
  const weakest = comps.slice(0, 2).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')
  return `**Driver Score ${Math.round(d.score)}/100**, rating ${Math.round(d.rating)} (${d.ratingClass}), from ${d.sessionsUsed} session${d.sessionsUsed === 1 ? '' : 's'}${d.confidence === 'low' ? ' — still settling, it gets more reliable with more sessions' : ''}. Weakest areas: ${weakest}. Lift those and the score follows.

**Academy Score ${Math.round(a.score)}/100** — ${a.lessonsDone}/${a.lessonsDue} lessons due, ${a.drillsPassed}/${a.drillsDue} drills passed${a.quizAccuracy != null ? `, quizzes ${Math.round(a.quizAccuracy * 100)}%` : ''}. Attendance is 30% of it, so hitting your ${c.level.daysPerWeek} days matters.`
}
function trackAnswer(q: string, b: TrackBreakdown): string | null {
  if (/strateg|plan|track guide|how do i get faster here|improve.*(track|here)/i.test(q)) {
    return `**${b.name} plan**${tag(b)}:
${b.strategy.slice(0, 5).map((x, i) => `${i + 1}. ${x.title}${x.gain ? ` (≈${x.gain.toFixed(2)}s)` : ''} — ${x.detail}`).join('\n')}`
  }
  if (/gear|brake board|brake point|where.*brake|marker/i.test(q)) {
    const cs = b.corners.filter((c) => !c.flat).slice(0, 8)
    return `**${b.name} — gears and braking**${tag(b)}:
${cs.map((c) => `• ${c.name}: gear ${c.gear}${c.gearSource === 'estimated' ? ' (est.)' : ''}, apex ${kmh(c.apexSpeed)}${c.brakeBoard ? `, brake around the ${c.brakeBoard} m board` : c.brakeBeforeApex ? `, brake ~${Math.round(c.brakeBeforeApex)} m before the apex` : ', no braking'}`).join('\n')}`
  }
  if (/top speed|average speed|avg speed/i.test(q) && b.stats) {
    return `${b.name}: average ${kmh(b.stats.avgSpeed)}, top ${kmh(b.stats.topSpeed)}, slowest point ${kmh(b.stats.minSpeed)}; ${Math.round(b.stats.fullThrottlePct)}% of the lap is flat out${tag(b)}.`
  }
  return null
}

export function contextAnswer(q: string, c?: CoachContext): string | null {
  if (!c) return null
  if (/level|attendance|how many (days|times)|this week|streak|log ?in|target/i.test(q) && !/target.*(speed|brake)/i.test(q)) return levelAnswer(c)
  if (/score|rating|academy|irating|class/i.test(q)) return scoreAnswer(c)
  if (c.breakdown) return trackAnswer(q, c.breakdown)
  return null
}

const STOP = new Set(['variante', 'curva', 'della', 'delle', 'bend', 'curve', 'corner', 'turn', 'hill', 'exit'])
const keyWords = (name: string) => name.toLowerCase().replace(/[()]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w))
const mentions = (q: string, name: string) => { const l = q.toLowerCase(); return l.includes(name.toLowerCase()) || keyWords(name).some((w) => new RegExp(`\\b${w}\\b`).test(l)) }

const TOPICS: { re: RegExp; cats: Finding['category'][]; tip?: string }[] = [
  { re: /brak|stop|lock/i, cats: ['braking', 'lockup', 'trail-braking'], tip: 'Braking' },
  { re: /trail/i, cats: ['trail-braking'], tip: 'Braking' },
  { re: /throttle|power|exit|traction|spin/i, cats: ['throttle', 'exit', 'wheelspin'], tip: 'Throttle & Traction' },
  { re: /coast/i, cats: ['coasting'] },
  { re: /apex|line|turn.?in|min.*speed|corner speed/i, cats: ['apex', 'min-speed'], tip: 'Racing Line' },
  { re: /consisten|repeat|same/i, cats: ['consistency'], tip: 'Consistency' },
  { re: /gear|shift|downshift/i, cats: ['gear'] },
  { re: /spin|oversteer|understeer|control|slide/i, cats: ['car-control'], tip: 'Car Control' }
]

export function offlineAnswer(q: string, r: SessionReport, s: Session, ctx?: CoachContext): string {
  const ctxA = contextAnswer(q, ctx)
  if (ctxA) return ctxA
  const corner = r.zones.find((z) => mentions(q, z.name) || new RegExp(`\\b(t|turn ?)${z.index + 1}\\b`, 'i').test(q))
  if (!corner) {
    const other = TRACKS.filter((t) => t.id !== s.trackId).flatMap((t) => t.segments.filter((g) => g.name).map((g) => ({ track: t.name, name: g.group ?? g.name! }))).find((c) => mentions(q, c.name))
    if (other) return `${other.name} is at ${other.track}, but this session is at ${s.track}. Pick a ${other.track} session in the selector above and ask again — or ask me about ${r.corners.slice(0, 2).map((c) => c.zone.name).join(' or ')} here.`
  }
  if (corner) {
    const cr = r.corners.find((c) => c.zone.index === corner.index)
    if (!cr) return `${corner.name} is taken flat on the reference, so there's nothing to fix there — keep it pinned.`
    const f = cr.findings
    const kmh = (v: number) => `${Math.round(v * 3.6)} km/h`
    let out = `**${corner.name} (T${corner.index + 1})** — your median lap gives up ${cr.timeLost.toFixed(2)}s to your own best here${cr.benchLost != null ? `, and your best is ${cr.benchLost.toFixed(2)}s off the coach reference` : ''}.\n\n`
    out += `Best lap: min speed ${kmh(cr.best.minSpeed)}, exit ${kmh(cr.best.exitSpeed)}${cr.best.brakePoint != null ? `, braking at ${Math.round(cr.best.brakePoint)} m` : ''}.\n`
    if (cr.benchmark) out += `Reference: min speed ${kmh(cr.benchmark.minSpeed)}, exit ${kmh(cr.benchmark.exitSpeed)}${cr.benchmark.brakePoint != null ? `, braking at ${Math.round(cr.benchmark.brakePoint)} m` : ''}.\n`
    out += f.length ? `\n${f.map((x) => `• ${x.title}: ${x.advice}`).join('\n')}` : `\nNo specific problems detected here — it's one of your stronger corners.`
    return out
  }
  if (/best|fast|quick|lap time|potential|theoretical/i.test(q)) {
    return `Your best lap is ${formatLapTime(r.bestLap)}; stitching your best sectors gives ${formatLapTime(r.theoretical)}. The engine estimates about ${r.potential.toFixed(2)}s per lap is available. The biggest single gain: ${r.findings[0] ? `${r.findings[0].title} — ${r.findings[0].advice}` : 'none found'}`
  }
  if (/focus|work on|improve|next|priority|what should/i.test(q)) {
    const laps = ctx ? Math.round(10 * ctx.level.drillLapFactor) : 10
    const plan = ctx?.breakdown?.strategy.find((x) => x.kind === 'plan')
    return `Priorities for your next session, in order of lap time:\n${r.findings.slice(0, 3).map((f, i) => `${i + 1}. ${f.title} (≈${f.gain.toFixed(2)}s) — ${f.advice}`).join('\n')}\n\nOne at a time: pick #1, do ${laps} laps focusing only on it, then re-check this debrief.${plan ? `\n\n${plan.title}: ${plan.detail}` : ''}${ctx && ctx.nudge.kind !== 'met' ? `\n\nAttendance: ${ctx.nudge.remaining} more ${ctx.level.name} day${ctx.nudge.remaining === 1 ? '' : 's'} needed this week.` : ''}`
  }
  if (/good|strength|well/i.test(q)) return r.strengths.length ? `What you're doing well:\n${r.strengths.map((x) => `• ${x}`).join('\n')}` : 'Keep logging laps — strengths appear once the engine has enough consistent data.'
  for (const t of TOPICS) {
    if (t.re.test(q)) {
      const fs = r.findings.filter((f) => t.cats.includes(f.category))
      const tip = t.tip ? TIPS.find((x) => x.category === t.tip) : undefined
      if (fs.length) return `From this session (${s.track}):\n${fs.slice(0, 3).map((f) => `• ${f.corner ? `${f.corner}: ` : ''}${f.title} — ${f.advice}`).join('\n')}${tip ? `\n\nGeneral principle — ${tip.title}: ${tip.body}` : ''}`
      return `I didn't find a ${t.cats[0].replace('-', ' ')} problem in this session — nice.${tip ? ` Worth remembering anyway — ${tip.title}: ${tip.body}` : ''}`
    }
  }
  return `${r.headline}\n\n${r.summary}\n\nAsk me about a specific corner (e.g. "${r.corners[0]?.zone.name ?? 'Turn 1'}"), braking, throttle, consistency or what to focus on next.`
}

export function systemPrompt(r: SessionReport, s: Session, ctx?: CoachContext): string {
  const extra: string[] = []
  if (ctx) {
    const p = ctx.profile
    extra.push(`Driver: ${p.name || 'unnamed'} (${p.nationality}), disciplines ${p.disciplines.join('/') || 'unspecified'}, rig: ${p.rig.input}${p.rig.wheel ? ` (${p.rig.wheel})` : ''}, ${p.rig.screens} screen setup, sims ${p.sims.join('/')}. Goals: ${p.goals.join('; ') || 'none set'}.`)
    extra.push(`Learning level ${ctx.level.name}: target ${ctx.level.daysPerWeek} days/week, min ${ctx.level.minSessionMin} min sessions. This week ${ctx.week?.attended ?? 0}/${ctx.level.daysPerWeek} days (${ctx.nudge.kind}). Pitch the training load at this level.`)
    extra.push(`Driver Score ${Math.round(ctx.driver.score)}/100, rating ${Math.round(ctx.driver.rating)} (${ctx.driver.ratingClass}); components ${Object.entries(ctx.driver.components).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')}. Academy Score ${Math.round(ctx.academy.score)}/100.`)
    const b = ctx.breakdown
    if (b) {
      extra.push(`Track breakdown for ${b.name} (data: ${b.provenance}${isEstimate(b.provenance) ? ', ESTIMATED — say so if you use it' : ', measured'}):`)
      if (b.stats) extra.push(`- avg ${kmh(b.stats.avgSpeed)}, top ${kmh(b.stats.topSpeed)}, ${Math.round(b.stats.fullThrottlePct)}% full throttle.`)
      for (const c of b.corners.filter((c) => !c.flat).slice(0, 14)) extra.push(`- ${c.name}: ${c.type}, gear ${c.gear}${c.gearSource === 'estimated' ? ' (est.)' : ''}, entry/apex/exit ${kmh(c.entrySpeed)}/${kmh(c.apexSpeed)}/${kmh(c.exitSpeed)}${c.brakeBoard ? `, brake ~${c.brakeBoard} m board` : ''}${c.lossVsRef != null ? `, driver loses ${c.lossVsRef.toFixed(2)}s here` : ''}.`)
      extra.push(`Strategy: ${b.strategy.slice(0, 5).map((x) => x.title).join(' | ')}`)
    }
  }
  return [
    'You are an expert, encouraging sim racing coach talking to a beginner from the UK. Use British English. Be concrete and brief.',
    'Ground every answer ONLY in the telemetry analysis below. If the data does not cover the question, say so and give general best practice.',
    `Session: ${s.track}, ${s.car}, ${s.laps.length} laps. Best ${formatLapTime(r.bestLap)}, theoretical ${formatLapTime(r.theoretical)}, potential ${r.potential.toFixed(2)}s.`,
    `Skills (0-100): ${Object.entries(r.skills).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')}.`,
    'Findings (sorted by time gain):',
    ...r.findings.slice(0, 12).map((f) => `- [${f.category}] ${f.corner ?? 'General'}: ${f.title} (~${f.gain.toFixed(2)}s). ${f.advice} Evidence: ${f.evidence.map((e) => `${e.label} yours ${e.yours} vs ${e.target}`).join('; ')}`),
    'Corner summary:',
    ...r.corners.map((c) => `- T${c.zone.index + 1} ${c.zone.name}: median loses ${c.timeLost.toFixed(2)}s vs own best; best min ${Math.round(c.best.minSpeed * 3.6)} km/h${c.benchmark ? `, reference min ${Math.round(c.benchmark.minSpeed * 3.6)} km/h` : ''}.`),
    ...extra
  ].join('\n')
}
