// v1.5.34 pre-session damage warning: the launch code awaits askDamage(); DamageLaunchModal (mounted once in App) answers it.
import { create } from 'zustand'
import type { DamageChoice, DamageLaunchInfo } from '@shared/career'

interface Req { info: DamageLaunchInfo; answer: (c: DamageChoice) => void }
export const useDamagePrompt = create<{ req: Req | null }>(() => ({ req: null }))

/** Show the warning and wait for Repair & Launch / Launch Damaged / Cancel. A second request cancels the first. */
export function askDamage(info: DamageLaunchInfo): Promise<DamageChoice> {
  useDamagePrompt.getState().req?.answer('cancel')
  return new Promise((resolve) => {
    const answer = (c: DamageChoice) => { if (useDamagePrompt.getState().req?.answer === answer) useDamagePrompt.setState({ req: null }); resolve(c) }
    useDamagePrompt.setState({ req: { info, answer } })
  })
}
