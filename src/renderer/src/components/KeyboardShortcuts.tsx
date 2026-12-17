// Phase 3 (C5): global keyboard shortcuts and the "?" help dialog (focus trapped, Escape closes, focus returns).
import { useEffect, useRef, useState } from 'react'
import { Keyboard, X } from 'lucide-react'
import { useApp } from '../lib/store'
import { useDialogA11y } from '../lib/a11yDialog'
import { ALT_SHORTCUTS, G_CHORDS, shortcutFor } from '@shared/a11y/shortcuts'

export function KeyboardShortcuts() {
  const [help, setHelp] = useState(false)
  const chord = useRef<number | null>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const st = useApp.getState()
      if (!st.ready || st.onboarding) return
      // another dialog is open: leave its keys alone (it traps focus and handles Escape itself)
      if (document.querySelector('[aria-modal="true"]')) return
      const a = shortcutFor(e, chord.current, Date.now())
      if (!a) { chord.current = null; return }
      if (a.kind === 'chord') { chord.current = Date.now(); return }
      chord.current = null
      e.preventDefault()
      if (a.kind === 'help') setHelp(true)
      else { st.go(a.route); requestAnimationFrame(() => document.getElementById('main-content')?.focus({ preventScroll: true })) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return help ? <ShortcutHelp onClose={() => setHelp(false)} /> : null
}

export function ShortcutHelp({ onClose }: { onClose: () => void }) {
  const ref = useDialogA11y<HTMLDivElement>(onClose)
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'grid', placeItems: 'center', zIndex: 95 }} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="kbd-title" className="card" style={{ width: 'min(560px, 92vw)', padding: 22 }} data-testid="shortcut-help">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 id="kbd-title" style={{ margin: 0, display: 'flex', gap: 8, alignItems: 'center' }}><Keyboard size={18} /> Keyboard shortcuts</h2>
          <button className="btn ghost sm" onClick={onClose} aria-label="Close keyboard shortcuts"><X size={14} /></button>
        </div>
        <table className="data" style={{ marginTop: 12 }}>
          <caption className="sr-only">Shortcuts and the screen each one opens</caption>
          <thead><tr><th scope="col">Keys</th><th scope="col">Opens</th></tr></thead>
          <tbody>
            {ALT_SHORTCUTS.map((s) => <tr key={s.keys}><td><kbd>{s.keys}</kbd></td><td>{s.label}</td></tr>)}
            {Object.values(G_CHORDS).map((s) => <tr key={s.keys}><td><kbd>{s.keys}</kbd></td><td>{s.label}</td></tr>)}
            <tr><td><kbd>?</kbd></td><td>This list</td></tr>
            <tr><td><kbd>Tab</kbd> / <kbd>Shift+Tab</kbd></td><td>Move between controls (the first Tab offers “Skip to content”)</td></tr>
            <tr><td><kbd>Esc</kbd></td><td>Close a dialog</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
