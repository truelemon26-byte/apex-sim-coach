// v1.5.38: the menu soundtrack, the narrator greeting and screen narration wait until the cold-start intro has
// handed over to the dashboard. The main process opens the hidden dashboard with ?intro=1 while the intro plays and
// sends 'startup:revealed' when it shows the window. A tray reopen (?reopen=tray) or a normal start is never gated.
import { useSyncExternalStore } from 'react'
import { RENDERER_GATE_TIMEOUT_MS } from '@shared/startup'

export interface StartupBridge { onRevealed(cb: (p: unknown) => void): () => void; state(): Promise<{ revealed: boolean } | null | undefined> }

const heldByUrl = (search: string | undefined) => /[?&]intro=1(&|$)/.test(search ?? '') && !/[?&]reopen=tray(&|$)/.test(search ?? '')
let revealed = !(typeof location !== 'undefined' && heldByUrl(location.search))
const subs = new Set<() => void>()

export const startupRevealed = () => revealed
export function markStartupRevealed() {
  if (revealed) return
  revealed = true
  for (const f of [...subs]) f()
}
export function onStartupRevealed(cb: () => void): () => void {
  if (revealed) { cb(); return () => {} }
  subs.add(cb)
  return () => { subs.delete(cb) }
}
const subscribe = (cb: () => void) => { subs.add(cb); return () => { subs.delete(cb) } }
/** React hook: false while the intro is still playing, true once the dashboard has been revealed. */
export function useStartupRevealed(): boolean { return useSyncExternalStore(subscribe, startupRevealed, startupRevealed) }

/** Listen for the reveal; also asks once (the event may have fired before this ran) and gives up after a safety timeout. */
export function installStartupGate(bridge: StartupBridge | undefined, timeoutMs = RENDERER_GATE_TIMEOUT_MS): () => void {
  if (revealed) return () => {}
  if (!bridge) { markStartupRevealed(); return () => {} }
  const off = bridge.onRevealed(() => markStartupRevealed())
  bridge.state().then((s) => { if (s?.revealed) markStartupRevealed() }).catch(() => {})
  const t = setTimeout(markStartupRevealed, timeoutMs)
  return () => { off(); clearTimeout(t) }
}

/** Test hook. */
export function _resetStartupGate(opts: { search?: string } = {}) { revealed = !heldByUrl(opts.search); subs.clear() }
