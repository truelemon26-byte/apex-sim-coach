// v1.5.36 Apex Motorsport Academy UI: module header with objectives and an interactive teaching diagram, the pre-drive
// cockpit checklist, the authored week quiz with explanations, the 10-question Module Exam (counts as a programme test in
// the Career licence centre), the Graduation Certificate and the Skill Radar. Every animation has a static fallback when
// reduced motion is on (OS setting or Settings → Reduce motion); the diagrams keep their labels in both modes.
import { motion } from 'framer-motion'
import { Award, CheckCircle2, ClipboardCheck, GraduationCap, HelpCircle, RotateCcw, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { MODULE_EXAM_PASS, academyModule, academyOf, academyWeek, graduationStatus, moduleExam, recordExam, skillRadar, toggleChecklist, weekQuiz, type DiagramKind, type RadarAxis } from '@shared/programme/academy'
import type { Week } from '@shared/programme/curriculum'
import { useApp } from '../../lib/store'
import { useCalm } from '../../lib/motion'
import { grantProgrammeCoins } from '../../lib/programmeCoins'
import { playSfxEvent } from '../../lib/voiceover'
import { say } from '../../lib/voice'

// ───────────────────────────── diagrams

const DIAGRAM_CAPTION: Record<DiagramKind, string> = {
  vision: 'Look ahead: braking marker → apex → exit, never at the bonnet.',
  line: 'Outside → late apex → outside: the widest arc lets you carry speed and open the throttle early.',
  threshold: 'Threshold braking: hit peak pressure fast, then hold just under lock-up as speed falls.',
  weight: 'Trail braking: release the brake as steering goes in, keeping weight on the front tyres.',
  throttle: 'Exit: throttle rises as the steering unwinds; never more throttle than the grip allows.',
  tyre: 'Grip lives in the temperature window: too cold or too hot and the tyre slides.',
  racecraft: 'Overtaking: earn the inside line before the braking zone; a car alongside gets racing room.',
  telemetry: 'Overlay two laps: where the traces split is where the time is lost or found.',
  stint: 'Stint management: lap time drifts as tyres wear; the pit window sits before the cliff.',
  wet: 'In the wet, drive off the rubbered racing line, where there is more grip.',
  quali: 'Qualifying: out lap to build temperature, one committed push lap, then cool down.',
  radar: 'Graduation: every skill axis comes from your own quizzes, exams and telemetry drills.'
}

/** Main teaching path + labelled points for each diagram (viewBox 0 0 320 180). */
function diagramParts(kind: DiagramKind): { path: string; extra?: string; labels: [number, number, string][]; axes?: [string, string] } {
  switch (kind) {
    case 'vision': return { path: 'M30 160 C 40 90, 90 40, 170 40 S 290 70, 300 150', extra: 'M60 150 L150 46 M60 150 L230 52 M60 150 L290 120', labels: [[40, 172, 'You'], [140, 30, 'Braking marker'], [225, 42, 'Apex'], [270, 112, 'Exit']] }
    case 'line': return { path: 'M40 20 C 40 120, 120 160, 220 160 S 300 150, 300 150', extra: 'M20 20 C 20 140, 120 175, 300 175 M70 20 C 70 105, 130 135, 300 135', labels: [[48, 32, 'Turn-in'], [180, 150, 'Late apex'], [262, 145, 'Exit wide']] }
    case 'threshold': return { path: 'M20 150 L60 150 L75 30 L140 38 L200 60 L240 100 L270 150 L300 150', extra: 'M20 30 C 120 40, 200 100, 300 150', labels: [[70, 22, 'Peak pressure'], [150, 70, 'Hold under lock-up'], [235, 92, 'Speed falling']], axes: ['time', 'brake %'] }
    case 'weight': return { path: 'M20 30 L80 30 C 140 30, 180 100, 240 150 L300 150', extra: 'M20 150 L90 150 C 140 150, 180 60, 240 40 L300 40', labels: [[40, 22, 'Brake'], [170, 92, 'Trail off'], [250, 34, 'Steering']], axes: ['distance', 'input %'] }
    case 'throttle': return { path: 'M20 150 L100 150 C 160 150, 200 60, 300 30', extra: 'M20 40 L100 40 C 160 40, 200 130, 300 150', labels: [[30, 34, 'Steering'], [190, 96, 'Unwind as you feed in'], [250, 26, 'Full throttle']], axes: ['distance', 'input %'] }
    case 'tyre': return { path: 'M20 150 C 100 150, 120 40, 160 40 S 220 150, 300 150', extra: 'M120 20 L120 165 M200 20 L200 165', labels: [[30, 140, 'Cold'], [138, 32, 'Window'], [260, 140, 'Overheated']], axes: ['tyre temp', 'grip'] }
    case 'racecraft': return { path: 'M40 170 C 60 110, 90 70, 160 50 S 280 40, 300 30', extra: 'M70 170 C 100 100, 140 80, 200 70 S 290 60, 300 60', labels: [[34, 160, 'Inside line'], [150, 42, 'Alongside at turn-in'], [230, 82, 'Defender leaves room']] }
    case 'telemetry': return { path: 'M20 140 L70 40 L110 120 L160 50 L200 130 L250 45 L300 140', extra: 'M20 140 L72 42 L118 132 L162 54 L210 138 L252 48 L300 140', labels: [[100, 150, 'Braked too early'], [205, 152, 'Lost speed'], [240, 34, 'Matched']], axes: ['distance', 'speed'] }
    case 'stint': return { path: 'M20 120 L60 100 L100 104 L140 108 L180 112 L220 118 L250 135 L280 160', extra: 'M190 20 L190 165 M235 20 L235 165', labels: [[40, 90, 'Fresh tyres'], [196, 30, 'Pit window'], [252, 156, 'Cliff']], axes: ['lap', 'lap time'] }
    case 'wet': return { path: 'M40 20 C 40 120, 120 160, 220 160 S 300 150, 300 150', extra: 'M20 20 C 15 150, 120 178, 300 178', labels: [[50, 32, 'Dry line: rubber = slippery'], [120, 176, 'Wet line'], [250, 140, 'Fresh tarmac grips']] }
    case 'quali': return { path: 'M20 150 C 80 150, 110 80, 150 60 L230 30 L300 120', extra: 'M150 20 L150 165 M230 20 L230 165', labels: [[30, 140, 'Out lap'], [165, 40, 'Push lap'], [250, 110, 'Cool down']], axes: ['lap distance', 'tyre temp'] }
    default: return { path: 'M160 20 L290 90 L240 165 L80 165 L30 90 Z', labels: [[160, 14, 'Braking'], [290, 84, 'Racecraft'], [30, 84, 'Line']] }
  }
}

export function AcademyDiagram({ kind, colour = '#22d3ee', calm }: { kind: DiagramKind; colour?: string; calm?: boolean }) {
  const sys = useCalm()
  const c = calm ?? sys
  const d = diagramParts(kind)
  const [step, setStep] = useState(-1) // interactive: tap a label to highlight it
  return (
    <figure data-testid={'academy-diagram-' + kind} data-calm={c} style={{ margin: 0 }}>
      <svg viewBox="0 0 320 185" width="100%" role="group" aria-labelledby={'dg-' + kind} style={{ display: 'block', background: 'rgba(255,255,255,0.02)', borderRadius: 12, border: '1px solid var(--line)' }}>
        <title id={'dg-' + kind}>{DIAGRAM_CAPTION[kind]}</title>
        {d.axes && <g stroke="var(--line-hi, #444)" strokeWidth="1"><line x1="16" y1="166" x2="306" y2="166" /><line x1="16" y1="14" x2="16" y2="166" /></g>}
        {d.axes && <g fill="var(--text-3, #888)" fontSize="8"><text x="300" y="178" textAnchor="end">{d.axes[0]}</text><text x="20" y="12">{d.axes[1]}</text></g>}
        {d.extra && <path d={d.extra} fill="none" stroke="var(--text-3, #777)" strokeWidth="1.5" strokeDasharray="4 4" />}
        {c ? <path data-testid="diagram-path" d={d.path} fill="none" stroke={colour} strokeWidth="3" strokeLinecap="round" />
          : <motion.path data-testid="diagram-path" d={d.path} fill="none" stroke={colour} strokeWidth="3" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, ease: 'easeInOut' }} />}
        {d.labels.map(([x, y, t], i) => (
          <g key={t} onClick={() => setStep(i === step ? -1 : i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setStep(i === step ? -1 : i) } }} role="button" tabIndex={0} aria-pressed={step === i} aria-label={'Highlight ' + t} style={{ cursor: 'pointer' }} data-testid={'diagram-label-' + i}>
            <circle cx={x} cy={y - 3} r={step === i ? 5 : 3} fill={step === i ? colour : 'var(--text-2, #bbb)'} />
            <text x={x + 7} y={y} fontSize="9" fill={step === i ? colour : 'var(--text-2, #ccc)'} fontWeight={step === i ? 700 : 400}>{t}</text>
          </g>
        ))}
      </svg>
      <figcaption className="dim" style={{ fontSize: 11.5, marginTop: 6 }}>{DIAGRAM_CAPTION[kind]} <span style={{ opacity: 0.7 }}>(tap a label to highlight it)</span></figcaption>
    </figure>
  )
}

// ───────────────────────────── module header

export function AcademyModuleCard({ month }: { month: number }) {
  const { progress } = useApp()
  const mod = academyModule(month)
  const exam = academyOf(progress).exams[String(month)]
  return (
    <div data-testid={'academy-module-' + month}>
      <div className="row spread"><span className="eyebrow" style={{ color: mod.colour }}>Apex Motorsport Academy · {mod.code}</span>{exam?.passed ? <span className="chip green">Exam passed {exam.score}/{exam.total}</span> : <span className="chip">Exam not passed</span>}</div>
      <b style={{ display: 'block', fontSize: 16, marginTop: 4 }}>{mod.title}</b>
      <div className="dim" style={{ fontSize: 12, margin: '4px 0 10px' }}>{mod.theme}</div>
      <AcademyDiagram kind={mod.diagram} colour={mod.colour} />
      <div className="eyebrow" style={{ marginTop: 12 }}>Learning objectives</div>
      <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 12.5, lineHeight: 1.55 }}>{mod.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
    </div>
  )
}

// ───────────────────────────── pre-drive checklist

export function PreDriveChecklist({ week }: { week: Week }) {
  const { progress, saveProgress } = useApp()
  const w = academyWeek(week.id)
  if (!w) return null
  const ticked = new Set(academyOf(progress).checklists[week.id] ?? [])
  return (
    <div data-testid="predrive-checklist" style={{ marginBottom: 12 }}>
      <div className="stat-label row" style={{ gap: 6, marginBottom: 6 }}><ClipboardCheck size={13} /> Pre-drive checklist · {ticked.size}/{w.checklist.length}</div>
      <div style={{ display: 'grid', gap: 4 }}>{w.checklist.map((item, i) => (
        <label key={i} className="row" style={{ gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
          <input type="checkbox" data-testid={'check-' + i} checked={ticked.has(String(i))} onChange={() => saveProgress(toggleChecklist(progress, week.id, i))} />{item}
        </label>
      ))}</div>
    </div>
  )
}

// ───────────────────────────── authored week quiz

export function AcademyQuiz({ week }: { week: Week }) {
  const { progress, saveProgress } = useApp()
  const calm = useCalm()
  const quiz = useMemo(() => weekQuiz(week), [week])
  const [picked, setPicked] = useState<Record<string, number>>({})
  const choose = (qid: string, i: number, correct: number) => {
    if (picked[qid] !== undefined) return
    setPicked((p) => ({ ...p, [qid]: i }))
    const ok = i === correct
    say(ok ? 'quiz.right' : 'quiz.wrong')
    saveProgress(grantProgrammeCoins({ ...progress, quizzes: { ...(progress.quizzes ?? {}), [qid]: ok } }))
  }
  const score = quiz.filter((q) => progress.quizzes?.[q.id]).length
  if (!quiz.length) return null
  return (
    <div data-testid="academy-quiz">
      <div className="spread" style={{ marginBottom: 10 }}>
        <div className="stat-label row" style={{ gap: 6 }}><HelpCircle size={13} /> Lesson check · authored questions with explanations</div>
        <span className="row" style={{ gap: 8 }}><span className={'chip ' + (score === quiz.length ? 'green' : 'amber')}>{score}/{quiz.length}</span>{Object.keys(picked).length > 0 && <button className="btn ghost sm" onClick={() => setPicked({})}><RotateCcw size={12} /> Retry</button>}</span>
      </div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 12 }}>
        {quiz.map((q, qi) => {
          const sel = picked[q.id]
          return (
            <motion.div key={q.id} data-testid={'quiz-' + q.id} initial={calm ? false : { opacity: 0, y: 8 }} animate={calm ? undefined : { opacity: 1, y: 0 }} transition={{ delay: qi * 0.08 }} style={{ padding: 12, borderRadius: 12, border: '1px solid var(--line)', background: 'rgba(255,255,255,0.02)' }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8 }}>{q.prompt}</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {q.options.map((o, i) => {
                  const state = sel === undefined ? '' : i === q.correct ? 'right' : i === sel ? 'wrong' : 'dim'
                  return (
                    <button key={o} data-testid={'opt-' + q.id + '-' + i} onClick={() => choose(q.id, i, q.correct)} style={{ textAlign: 'left', padding: '8px 10px', borderRadius: 9, fontSize: 12, cursor: sel !== undefined ? 'default' : 'pointer', color: 'inherit', lineHeight: 1.35,
                      border: '1px solid ' + (state === 'right' ? 'rgba(53,242,154,0.5)' : state === 'wrong' ? 'rgba(255,45,85,0.5)' : 'var(--line-hi)'), background: state === 'right' ? 'rgba(53,242,154,0.1)' : state === 'wrong' ? 'rgba(255,45,85,0.1)' : 'rgba(255,255,255,0.03)', opacity: state === 'dim' ? 0.5 : 1 }}>
                      <span className="row" style={{ gap: 7 }}>{state === 'right' && <CheckCircle2 size={13} color="var(--green)" />}{state === 'wrong' && <XCircle size={13} color="var(--accent)" />}{o}</span>
                    </button>
                  )
                })}
              </div>
              {sel !== undefined && <div data-testid={'explain-' + q.id} className="dim" style={{ fontSize: 11.5, marginTop: 8, lineHeight: 1.45 }}><b>{sel === q.correct ? 'Correct.' : 'Not quite.'}</b> {q.explanation}</div>}
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

// ───────────────────────────── module exam

export function ModuleExam({ month }: { month: number }) {
  const { progress, saveProgress } = useApp()
  const qs = useMemo(() => moduleExam(month), [month])
  const [open, setOpen] = useState(false)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [result, setResult] = useState<{ score: number; total: number; passed: boolean } | null>(null)
  const best = academyOf(progress).exams[String(month)]
  const submit = () => {
    const before = academyOf(progress).exams[String(month)]?.passed
    const next = recordExam(progress, month, answers)
    const r = { score: qs.filter((q) => answers[q.id] === q.correct).length, total: qs.length, passed: false }
    r.passed = r.score >= MODULE_EXAM_PASS
    setResult(r)
    saveProgress(grantProgrammeCoins(next))
    if (r.passed) { playSfxEvent('academy.exam'); if (!before) say('drill.pass', { drill: 'Module ' + month + ' exam' }) }
  }
  return (
    <div data-testid={'module-exam-' + month}>
      <div className="spread"><span className="stat-label row" style={{ gap: 6 }}><Award size={13} /> Module exam · {qs.length} questions · pass mark {MODULE_EXAM_PASS}/{qs.length}</span>
        {best && <span className={'chip ' + (best.passed ? 'green' : 'amber')} data-testid="exam-best">Best {best.score}/{best.total}</span>}</div>
      <div className="dim" style={{ fontSize: 12, margin: '4px 0 8px' }}>Passing counts as this month's programme test in the Career licence centre.</div>
      {!open ? <button className="btn sm primary" data-testid="exam-start" onClick={() => { setOpen(true); setAnswers({}); setResult(null) }}>{best?.passed ? 'Retake the exam' : 'Start the exam'}</button> : (
        <div style={{ display: 'grid', gap: 10 }}>
          {qs.map((q, n) => (
            <div key={q.id} style={{ padding: 10, borderRadius: 10, border: '1px solid var(--line)' }}>
              <div style={{ fontSize: 12.5, fontWeight: 600 }}>{n + 1}. {q.prompt}</div>
              <div style={{ display: 'grid', gap: 4, marginTop: 6 }}>{q.options.map((o, i) => (
                <label key={o} className="row" style={{ gap: 8, fontSize: 12 }}><input type="radio" name={q.id} data-testid={'exam-' + q.id + '-' + i} disabled={!!result} checked={answers[q.id] === i} onChange={() => setAnswers((a) => ({ ...a, [q.id]: i }))} />{o}
                  {result && i === q.correct && <CheckCircle2 size={12} color="var(--green)" />}</label>
              ))}</div>
              {result && <div className="dim" style={{ fontSize: 11.5, marginTop: 4 }}>{answers[q.id] === q.correct ? '✓ ' : '✗ '}{q.explanation}</div>}
            </div>
          ))}
          {!result ? <button className="btn primary sm" data-testid="exam-submit" disabled={Object.keys(answers).length < qs.length} onClick={submit}>Submit ({Object.keys(answers).length}/{qs.length} answered)</button>
            : <div data-testid="exam-result" className={'chip ' + (result.passed ? 'green' : 'red')}>{result.passed ? 'Passed' : 'Not passed'} · {result.score}/{result.total}</div>}
          {result && <button className="btn sm" onClick={() => setOpen(false)}>Close</button>}
        </div>
      )}
    </div>
  )
}

// ───────────────────────────── skill radar and graduation

export function SkillRadar({ axes, colour = '#35f29a', size = 240, calm }: { axes: RadarAxis[]; colour?: string; size?: number; calm?: boolean }) {
  const sys = useCalm()
  const c = calm ?? sys
  const cx = size / 2, cy = size / 2, r = size / 2 - 34
  const pt = (i: number, v: number) => { const a = -Math.PI / 2 + (i / axes.length) * Math.PI * 2; return [cx + Math.cos(a) * r * v, cy + Math.sin(a) * r * v] as const }
  const poly = axes.map((x, i) => pt(i, Math.max(0.02, x.value)).join(',')).join(' ')
  return (
    <svg data-testid="skill-radar" data-calm={c} viewBox={'0 0 ' + size + ' ' + size} width={size} height={size} role="img" aria-label={'Skill radar: ' + axes.map((a) => a.label + ' ' + Math.round(a.value * 100) + '%').join(', ')}>
      {[0.25, 0.5, 0.75, 1].map((k) => <polygon key={k} points={axes.map((_, i) => pt(i, k).join(',')).join(' ')} fill="none" stroke="var(--line, #333)" />)}
      {axes.map((a, i) => { const [x, y] = pt(i, 1.18); return <text key={a.id} x={x} y={y} fontSize="8.5" textAnchor="middle" fill="var(--text-2, #ccc)">{a.label}</text> })}
      {c ? <polygon points={poly} fill={colour + '44'} stroke={colour} strokeWidth="2" />
        : <motion.polygon points={poly} fill={colour + '44'} stroke={colour} strokeWidth="2" initial={{ opacity: 0, scale: 0.2 }} animate={{ opacity: 1, scale: 1 }} style={{ transformOrigin: cx + 'px ' + cy + 'px' }} transition={{ duration: 0.9, ease: 'easeOut' }} />}
    </svg>
  )
}

export function GraduationPanel() {
  const { progress, profile } = useApp()
  const calm = useCalm()
  const g = graduationStatus(progress)
  const axes = skillRadar(progress)
  const at = academyOf(progress).graduatedAt
  return (
    <div data-testid="graduation-panel" className="grid" style={{ gridTemplateColumns: 'auto 1fr', gap: 18, alignItems: 'center' }}>
      <SkillRadar axes={axes} />
      {g.graduated ? (
        <motion.div data-testid="graduation-certificate" initial={calm ? false : { opacity: 0, rotate: -2, scale: 0.95 }} animate={calm ? undefined : { opacity: 1, rotate: 0, scale: 1 }}
          style={{ padding: 20, borderRadius: 10, background: '#f6f1e4', color: '#2a2a2a', border: '6px double #b8860b', textAlign: 'center' }}>
          <GraduationCap size={30} color="#b8860b" />
          <div style={{ fontSize: 10, letterSpacing: '0.25em', textTransform: 'uppercase', fontWeight: 800 }}>Apex Motorsport Academy</div>
          <div style={{ fontFamily: 'Georgia, serif', fontSize: 24, fontWeight: 700, margin: '6px 0' }}>Certificate of Graduation</div>
          <div style={{ fontSize: 13 }}>Awarded to <b>{profile?.name || 'our driver'}</b> for passing all 12 module exams and the final assessment on real telemetry.</div>
          <div style={{ fontSize: 11, marginTop: 8 }}>{at ? new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''} · {g.drillsVerified} drills verified from telemetry</div>
        </motion.div>
      ) : (
        <div>
          <b style={{ fontSize: 15 }}>Graduation</b>
          <div className="dim" style={{ fontSize: 12.5, marginTop: 4 }}>Module exams passed: <b>{g.exams}/12</b> · final drill {g.finalDrill ? 'passed' : 'not passed yet'} · {g.drillsVerified} drills verified on telemetry.</div>
          <div className="dim" style={{ fontSize: 12.5, marginTop: 4 }}>Still to do: {g.missing.join(' and ')}.</div>
          <div className="dim" style={{ fontSize: 11, marginTop: 8 }}>The radar grows from your own answers, exam scores and drills passed on real telemetry.</div>
        </div>
      )}
    </div>
  )
}
