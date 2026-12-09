// Offline conversational coach: answers questions using only the analytical engine's findings,
// the session metrics and the tips library. No network, no API key.
import type { SessionReport, Finding } from '@shared/coach/engine'
import type { Session } from '@shared/types'
import { TIPS } from '@shared/programme/tips'
import { formatLapTime } from '@shared/analysis/laps'
import { TRACKS } from '@shared/tracks'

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

export function offlineAnswer(q: string, r: SessionReport, s: Session): string {
  const lower = q.toLowerCase()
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
    return `Priorities for your next session, in order of lap time:\n${r.findings.slice(0, 3).map((f, i) => `${i + 1}. ${f.title} (≈${f.gain.toFixed(2)}s) — ${f.advice}`).join('\n')}\n\nOne at a time: pick #1, do 10 laps focusing only on it, then re-check this debrief.`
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

export function systemPrompt(r: SessionReport, s: Session): string {
  return [
    'You are an expert, encouraging sim racing coach talking to a beginner from the UK. Use British English. Be concrete and brief.',
    'Ground every answer ONLY in the telemetry analysis below. If the data does not cover the question, say so and give general best practice.',
    `Session: ${s.track}, ${s.car}, ${s.laps.length} laps. Best ${formatLapTime(r.bestLap)}, theoretical ${formatLapTime(r.theoretical)}, potential ${r.potential.toFixed(2)}s.`,
    `Skills (0-100): ${Object.entries(r.skills).map(([k, v]) => `${k} ${Math.round(v)}`).join(', ')}.`,
    'Findings (sorted by time gain):',
    ...r.findings.slice(0, 12).map((f) => `- [${f.category}] ${f.corner ?? 'General'}: ${f.title} (~${f.gain.toFixed(2)}s). ${f.advice} Evidence: ${f.evidence.map((e) => `${e.label} yours ${e.yours} vs ${e.target}`).join('; ')}`),
    'Corner summary:',
    ...r.corners.map((c) => `- T${c.zone.index + 1} ${c.zone.name}: median loses ${c.timeLost.toFixed(2)}s vs own best; best min ${Math.round(c.best.minSpeed * 3.6)} km/h${c.benchmark ? `, reference min ${Math.round(c.benchmark.minSpeed * 3.6)} km/h` : ''}.`)
  ].join('\n')
}
