// v1.5.7 Press Room: driver interviews from the real career. Answers carry no hints; the reaction and the credits come after.
import { AnimatePresence, motion } from 'framer-motion'
import { Mic } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { answerInterview, fmtCr, pendingInterviews, scoreAnswer, type Interview } from '@shared/career'
import { useCareer } from '../../lib/career'
import { useApp } from '../../lib/store'
import { announcePressRoom } from '../../lib/careerNarration'
import { playSfxEvent } from '../../lib/voiceover'

export function usePendingInterviews() { const { st } = useCareer(); return useMemo(() => pendingInterviews(st), [st]) }

function Session({ iv, onDone }: { iv: Interview; onDone: () => void }) {
  const { st, act } = useCareer()
  const name = useApp((s) => s.profile?.name) || 'Our driver'
  const [qi, setQi] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const q = iv.questions[qi]
  const result = st.interviews?.done[iv.id]
  if (result) return (
    <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} data-testid="interview-result" style={{ display: 'grid', gap: 10 }}>
      <div className="eyebrow">Tomorrow's headline</div>
      <h3 style={{ margin: 0, fontSize: 22, fontFamily: 'Georgia, serif' }}>"{result.headline}"</h3>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{result.breakdown.map((b) => <span key={b.label} className="chip" style={{ color: 'var(--green)' }}>{b.label} +{fmtCr(b.amount)}</span>)}{result.fine ? <span className="chip" style={{ color: 'var(--red, #ff5d5d)' }}>Media fine −{fmtCr(result.fine)}</span> : null}{!result.credits && !result.fine && <span className="chip">No media bonus</span>}<span className="chip">Reputation {result.rep >= 0 ? '+' : ''}{result.rep}</span></div>
      <motion.div className="mono" initial={{ scale: 0.6 }} animate={{ scale: 1 }} style={{ fontSize: 28, fontWeight: 900, color: result.credits ? 'var(--green)' : 'var(--dim)' }}>+{fmtCr(result.credits)}</motion.div>
      <button className="btn sm" onClick={onDone}>Back to the press room</button>
    </motion.div>
  )
  const chosen = answers[q.id]
  const ans = q.answers.find((a) => a.id === chosen)
  const sc = ans ? scoreAnswer(ans.tone, q.context, iv.facts) : null
  const last = qi === iv.questions.length - 1
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="row spread"><span className="chip">{q.tag}</span><span className="dim" style={{ fontSize: 12 }}>Question {qi + 1} of {iv.questions.length}</span></div>
      <div className="row" style={{ gap: 10 }}><div style={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', background: 'linear-gradient(135deg, var(--accent), #7c2d12)', fontWeight: 800 }}>{q.journalist.split(' ').map((w) => w[0]).join('')}</div><div><b>{q.journalist}</b><div className="dim" style={{ fontSize: 12 }}>{q.outlet}</div></div></div>
      <AnimatePresence mode="wait"><motion.p key={q.id} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} style={{ fontSize: 15.5, lineHeight: 1.55, margin: 0, fontStyle: 'italic' }}>"{q.text}"</motion.p></AnimatePresence>
      <div style={{ display: 'grid', gap: 8 }}>
        {q.answers.map((a, i) => {
          const sel = chosen === a.id, lock = !!revealed[q.id]
          return <motion.button key={a.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: lock && !sel ? 0.45 : 1, y: 0 }} transition={{ delay: i * 0.05 }} disabled={lock} onClick={() => setAnswers((x) => ({ ...x, [q.id]: a.id }))} data-testid={`answer-${i}`}
            style={{ textAlign: 'left', padding: 12, borderRadius: 12, border: `1px solid ${sel ? 'var(--accent)' : 'var(--line)'}`, background: sel ? 'rgba(255,120,40,0.08)' : 'rgba(255,255,255,0.02)', color: 'inherit', fontSize: 13.5, lineHeight: 1.5, cursor: lock ? 'default' : 'pointer' }}>"{a.text}"</motion.button>
        })}
      </div>
      {revealed[q.id] && sc && <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} style={{ padding: 12, borderRadius: 12, border: `1px solid ${sc.points >= 2 ? 'var(--green)' : sc.points < 0 ? 'var(--red, #ff5d5d)' : 'var(--line)'}`, fontSize: 13 }}>
        <b>{sc.points >= 2 ? 'Landed' : sc.points >= 0 ? 'Mixed reaction' : 'Backfired'}</b> · {sc.reaction}{sc.credits + sc.sponsorBonus + sc.fanBonus ? <span style={{ color: 'var(--green)' }}> (+{fmtCr(sc.credits + sc.sponsorBonus + sc.fanBonus)})</span> : null}</motion.div>}
      <div className="row" style={{ gap: 8 }}>
        {!revealed[q.id] ? <button className="btn primary sm" disabled={!chosen} onClick={() => { playSfxEvent('press.answer'); setRevealed((x) => ({ ...x, [q.id]: true })) }}>Give this answer</button>
          : !last ? <button className="btn primary sm" onClick={() => setQi(qi + 1)}>Next question</button>
          : <button className="btn primary sm" onClick={() => act((s) => answerInterview(s, iv.id, answers, name), { say: 'Interview done. Let us see what the papers make of that.' })} data-testid="interview-finish">Finish interview</button>}
      </div>
    </div>
  )
}

export function PressRoom() {
  const pending = usePendingInterviews()
  const { st } = useCareer()
  const [open, setOpen] = useState<string | null>(null)
  // v1.5.34 a pre-recorded press-room intro (non-repeating variant) when a session with journalists waiting opens
  useEffect(() => { if (open && pending.some((x) => x.id === open)) { playSfxEvent('press.open'); announcePressRoom() } }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const iv = pending.find((x) => x.id === open) ?? (open ? Object.keys(st.interviews?.done ?? {}).includes(open) ? { id: open } as Interview : null : null)
  const history = Object.entries(st.interviews?.done ?? {}).sort((a, b) => b[1].at.localeCompare(a[1].at)).slice(0, 6)
  return (
    <div data-testid="press-room" style={{ display: 'grid', gap: 14 }}>
      <div className="row" style={{ gap: 8 }}><Mic size={16} /><b style={{ fontSize: 16 }}>Press Room</b>{pending.length > 0 && <motion.span className="chip" animate={{ scale: [1, 1.08, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} style={{ color: 'var(--accent)' }}>{pending.length} waiting</motion.span>}</div>
      {open && iv && 'questions' in iv ? <div style={{ padding: 16, borderRadius: 16, border: '1px solid var(--line)' }}><Session iv={iv} onDone={() => setOpen(null)} /></div> : open && st.interviews?.done[open] ? <div style={{ padding: 16, borderRadius: 16, border: '1px solid var(--line)' }}><Session iv={{ id: open, at: '', title: '', tag: '', facts: { track: '', series: '', car: '', round: 0, damagePct: 0, fault: 'none' }, questions: [{ id: 'x', context: 'paddock', journalist: '', outlet: '', tag: '', text: '', answers: [] }] }} onDone={() => setOpen(null)} /></div> : (
        <div style={{ display: 'grid', gap: 8 }}>
          {pending.map((p) => <motion.button key={p.id} whileHover={{ y: -2 }} onClick={() => setOpen(p.id)} data-testid={`interview-${p.id}`} style={{ textAlign: 'left', padding: 14, borderRadius: 14, border: '1px solid var(--accent)', background: 'rgba(255,120,40,0.05)', color: 'inherit', cursor: 'pointer' }}>
            <div className="row spread"><b>{p.title}</b><span className="chip">{p.tag}</span></div><div className="dim" style={{ fontSize: 12, marginTop: 4 }}>{p.questions.length} questions · {p.questions.map((q) => q.outlet).join(', ')} · media bonus up to 650 cr</div></motion.button>)}
          {!pending.length && <div className="dim" style={{ fontSize: 13 }}>No journalists waiting. Finish a real race and the media pen opens.</div>}
          {history.length > 0 && <div className="eyebrow" style={{ marginTop: 8 }}>Recent headlines</div>}
          {history.map(([id, r]) => <div key={id} style={{ padding: 10, borderRadius: 12, border: '1px solid var(--line)', fontSize: 13 }}><b style={{ fontFamily: 'Georgia, serif' }}>"{r.headline}"</b><div className="dim" style={{ fontSize: 11.5 }}>{r.title} · +{fmtCr(r.credits)}{r.fine ? ` · fined ${fmtCr(r.fine)}` : ''}</div></div>)}
          {Object.entries(st.interviews?.missed ?? {}).sort((a, b) => b[1].at.localeCompare(a[1].at)).slice(0, 6).map(([id, m]) => <div key={id} data-testid="interview-missed" style={{ padding: 10, borderRadius: 12, border: '1px solid var(--line)', fontSize: 13 }}><b>Missed</b><div className="dim" style={{ fontSize: 11.5 }}>{m.title} · expired with no penalty</div></div>)}
        </div>
      )}
    </div>
  )
}
