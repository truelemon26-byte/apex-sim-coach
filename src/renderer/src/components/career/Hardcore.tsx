// v1.4.4 Hardcore UI: "crash, not a restart" prompt and the career-mode badge.
import { motion } from 'framer-motion'
import { AlertOctagon, Skull } from 'lucide-react'
import { appealsLeft, careerModeLabel, findRound } from '@shared/career'
import { Card, CardHead } from '../ui'
import { useCareer } from '../../lib/career'

export function CrashPrompt() {
  const st = useCareer((s) => s.st)
  const appeal = useCareer((s) => s.appeal)
  const acceptDnf = useCareer((s) => s.acceptDnf)
  const p = st.pendingCrash
  if (!p) return null
  const f = findRound(st, p.roundId)
  if (!f) return null
  const left = appealsLeft(st, f.season.number)
  const what = p.kind === 'qualifying' ? 'your qualifying time is forfeited (start from the back)' : p.kind === 'practice' ? 'nothing is lost' : 'the race counts as a DNF (0 points, no prize)'
  return (
    <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} style={{ marginBottom: 16 }} data-testid="crash-prompt">
      <Card hover={false} style={{ padding: 16, borderColor: 'rgba(255,45,85,0.6)' }}>
        <CardHead icon={<AlertOctagon size={16} color="#ff2d55" />} title="Assetto Corsa closed before the session finished" />
        <div style={{ fontSize: 13, lineHeight: 1.55 }}>
          R{f.round.index} {f.round.track.name}, {p.kind}. AC didn’t write a result (race_out.json), which happens when it crashes or is closed early.
          {p.crashHint ? <> AC’s log shows: <span className="mono" style={{ fontSize: 12 }}>“{p.crashHint}”</span>.</> : ' Apex found no crash message in AC’s log.'}
        </div>
        <div className="dim" style={{ fontSize: 12.5, marginTop: 6, lineHeight: 1.5 }}>
          Hardcore rules: closing AC early counts like a restart, so {what}. If it was a crash, not a restart or quit, you can appeal: the session is re-run with no penalty. You get <b>one appeal per season</b>{left ? ' and it’s unused for Season ' + f.season.number : `, and Season ${f.season.number}’s is already used`}.
        </div>
        <div className="row" style={{ gap: 8, marginTop: 12 }}>
          <button className="btn sm primary" disabled={!left} onClick={appeal} data-testid="crash-appeal" title={left ? undefined : 'Appeal already used this season'}>It was a crash, not a restart (appeal)</button>
          <button className="btn sm" onClick={acceptDnf}>Accept {p.kind === 'qualifying' ? 'the forfeit' : p.kind === 'practice' ? 'and continue' : 'the DNF'}</button>
        </div>
      </Card>
    </motion.div>
  )
}

export function CareerModeBadge({ compact }: { compact?: boolean }) {
  const st = useCareer((s) => s.st)
  if (!st.started) return null
  const m = careerModeLabel(st)
  return <span className={`chip ${m.tone === 'red' ? 'red' : m.tone === 'amber' ? 'amber' : ''}`} title={m.detail} data-testid="career-mode-badge" style={{ fontSize: compact ? 10 : 11 }}>{m.tone === 'red' && <Skull size={11} />} {m.label}</span>
}
