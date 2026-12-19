// Phase 3 (C5): modal dialog accessibility. Moves focus into the dialog, keeps Tab / Shift+Tab inside it, closes on
// Escape and gives focus back to whatever opened it. Used by every new modal (keyboard help, setup wizard, retire).
import { useEffect, useRef } from 'react'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.hasAttribute('hidden') && el.getAttribute('aria-hidden') !== 'true')
}

/** Pure key handler (exported for tests): returns true when it handled the key. */
export function trapKey(e: Pick<KeyboardEvent, 'key' | 'shiftKey' | 'preventDefault'>, root: HTMLElement, active: Element | null, onClose: () => void): boolean {
  if (e.key === 'Escape') { e.preventDefault(); onClose(); return true }
  if (e.key !== 'Tab') return false
  const list = focusables(root)
  if (!list.length) { e.preventDefault(); root.focus(); return true }
  const first = list[0], last = list[list.length - 1]
  const inside = !!active && root.contains(active)
  if (e.shiftKey && (active === first || !inside)) { e.preventDefault(); last.focus(); return true }
  if (!e.shiftKey && (active === last || !inside)) { e.preventDefault(); first.focus(); return true }
  return false
}

export function useDialogA11y<T extends HTMLElement>(onClose: () => void) {
  const ref = useRef<T>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const opener = document.activeElement as HTMLElement | null
    if (!root.hasAttribute('tabindex')) root.setAttribute('tabindex', '-1')
    ;(focusables(root)[0] ?? root).focus()
    const onKey = (e: KeyboardEvent) => { trapKey(e, root, document.activeElement, () => close.current()) }
    root.addEventListener('keydown', onKey)
    return () => { root.removeEventListener('keydown', onKey); if (opener && document.contains(opener)) opener.focus() }
  }, [])
  return ref
}
