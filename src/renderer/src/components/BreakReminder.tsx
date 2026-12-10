// v1.4.3 healthy practice: after Settings → Break reminders minutes of continuous connected driving, a
// dismissible card suggests a short break. Disconnecting for 10+ minutes counts as a break and resets it.
import { AnimatePresence, motion } from 'framer-motion'
import { Coffee, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useApp } from '../lib/store'
import { speak } from '../lib/voice'
import { breakState } from '@shared/coach/health'

export function BreakReminder() {
  const statuses = useApp((s) => s.statuses)
  const every = useApp((s) => s.settings.breakReminderMin ?? 60)
  const st = useRef({ start: null as number | null, lastSeen: null as number | null, shown: 0 })
  const [show, setShow] = useState<number | null>(null)
  const connected = statuses.some((s) => s.state === 'connected')
  useEffect(() => {
    const tick = () => {
      const r = breakState(st.current, connected, Date.now(), every)
      st.current = r.state
      if (r.remind) { setShow(r.minutes); speak(`You've been driving for ${r.minutes} minutes. Time for a short break.`, { priority: 'coach' }) }
    }
    tick()
    const t = setInterval(tick, 15000)
    return () => clearInterval(t)
  }, [connected, every])
  return (
    <AnimatePresence>
      {show !== null && (
        <motion.div key="break" role="status" data-testid="break-reminder" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
          className="card" style={{ position: 'fixed', right: 24, bottom: 24, zIndex: 120, maxWidth: 380, padding: 16, borderLeft: '3px solid var(--green)' }}>
          <div className="spread"><div className="stat-label row" style={{ gap: 6, color: 'var(--green)' }}><Coffee size={14} /> Break time · {show} min driving</div>
            <button className="btn ghost sm" aria-label="Dismiss break reminder" onClick={() => setShow(null)}><X size={14} /></button></div>
          <div style={{ fontSize: 13.5, lineHeight: 1.55, marginTop: 6 }}>Pull into the pits for 5–10 minutes: stand up, stretch your wrists, forearms, shoulders and back, drink some water and rest your eyes by looking at something far away. You’ll come back sharper — tired laps build bad habits.</div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
