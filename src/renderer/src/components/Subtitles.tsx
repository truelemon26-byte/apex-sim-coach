// Subtitle strip for the pre-recorded narration (Settings → Voice-over → Subtitles). Broadcast lower-third style.
// Reduced motion: appears and disappears without the fade/slide.
import { AnimatePresence, motion } from 'framer-motion'
import { useSubtitle } from '../lib/voiceover'
import { useCalm } from '../lib/motion'

export function Subtitles() {
  const text = useSubtitle((s) => s.text)
  const calm = useCalm()
  const box: React.CSSProperties = { position: 'fixed', left: '50%', bottom: 28, transform: 'translateX(-50%)', zIndex: 120, maxWidth: 'min(760px, 80vw)', pointerEvents: 'none' }
  const inner = text ? (
    <div data-testid="vo-subtitle" role="status" aria-live="polite" style={{ background: 'rgba(5,6,10,0.86)', borderLeft: '3px solid var(--accent, #ff2d55)', borderRadius: 6, padding: '10px 16px', color: '#fff', fontSize: 16, lineHeight: 1.45, fontWeight: 500, boxShadow: '0 8px 30px rgba(0,0,0,0.45)', textAlign: 'center' }}>{text}</div>
  ) : null
  if (calm) return <div style={box}>{inner}</div>
  return (
    <div style={box}>
      <AnimatePresence>{inner && <motion.div key={text} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>{inner}</motion.div>}</AnimatePresence>
    </div>
  )
}
