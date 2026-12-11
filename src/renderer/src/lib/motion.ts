import { useReducedMotion } from 'framer-motion'
import { useApp } from './store'

/** True when the OS asks for reduced motion OR the app's own "Reduce motion" setting is on. Everything animated checks this. */
export function useCalm(): boolean {
  const os = useReducedMotion()
  const app = useApp((s) => s.settings?.reducedMotion ?? false)
  return !!os || app
}
