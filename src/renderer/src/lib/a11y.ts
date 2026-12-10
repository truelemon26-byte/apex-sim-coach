// v1.4.3 accessibility: icon-only buttons get an accessible name from their narration label (data-narrate)
// or tooltip, so screen readers and keyboard users know what they do.
export function labelIconButtons(root: ParentNode = document) {
  root.querySelectorAll('button, [role="button"]').forEach((b) => {
    if (b.getAttribute('aria-label') || (b.textContent ?? '').trim()) return
    const name = b.getAttribute('data-narrate') || b.getAttribute('title')
    if (name) b.setAttribute('aria-label', name)
  })
}
export function installA11y(): () => void {
  let t: ReturnType<typeof setTimeout> | null = null
  const run = () => { t = null; labelIconButtons() }
  const mo = new MutationObserver(() => { if (!t) t = setTimeout(run, 250) })
  mo.observe(document.body, { childList: true, subtree: true })
  run()
  return () => { mo.disconnect(); if (t) clearTimeout(t) }
}
