// Career tutorial: the guided tour's steps and the small rules around them (pure, so they can be tested without a DOM).
// Every fact below is read from the career rules in src/shared/career (catalog.ts, engine.ts, driver3d.ts) — keep them in step.
import { AUTOSAVE_KEEP, EVENTS_PER_WEEK, EVENT_TIERS, ROOKIE_LOAN, SLOT_COUNT, SPONSOR_BAILOUT, TRYOUT, TRYOUT_SPONSOR_TIERS, fmtCr } from '@shared/career'
import type { Settings } from '@shared/types'
import type { Route } from '../../lib/store'
import type { CareerTab } from '../../pages/career/ctx'

export type TutorialOutcome = 'completed' | 'skipped'

export interface TutorialStep {
  id: string
  title: string
  /** Paragraphs of the coach-mark. */
  body: string[]
  /** App route the step lives on (career unless stated). */
  route: Route
  /** Career tab to open for this step. */
  tab?: CareerTab
  /** CSS selectors for the element(s) to spotlight, tried in order. None found → a centred card (never a dead end). */
  targets: string[]
  /** Interactive: clicking the spotlighted element itself moves on to the next step. */
  clickTargetAdvances?: boolean
  /** Shown under the text when the step is interactive. */
  action?: string
}

const pct = (x: number) => `${Math.round(x * 100)}%`

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'hub', title: 'Welcome to your racing career', route: 'career', tab: 'hub',
    targets: ['[data-tour="hub-hero"]', '[data-tour="career-tabs"]'],
    body: [
      'The Hub is your base. The banner shows your next round, or invites you to plan a season or find a car, and its buttons take you straight to the Race weekend, the Calendar or the Dealership.',
      'The tabs above open every part of the career: the Dealership and Garage for cars, Driver & kit and Helmets for your look, the Licence centre, the Calendar (simulate time to the next race, email or news story), Season planner & logistics and Race weekend for racing, plus Rivals, Trophies & unlocks, Sponsors & teams and the Ledger. Your Apex Credits (AC¢, fictional) are at the top right.',
      'Use Next and Back to move through this tour, or Skip (or Esc) to leave it at any time.'
    ]
  },
  {
    id: 'money', title: 'Money, the rookie loan and bailouts', route: 'career', tab: 'hub',
    targets: ['[data-tour="hub-money"]'],
    clickTargetAdvances: true,
    action: 'Tip: click the highlighted Money card to continue.',
    body: [
      `Short of cash? On the Hub, in the Money card, press “Rookie loan · ${fmtCr(ROOKIE_LOAN.amount)}” to take out a loan of ${fmtCr(ROOKIE_LOAN.amount)}. It is paid in straight away, and ${pct(ROOKIE_LOAN.repayRate)} of each prize you win then goes to repay it until it is cleared.`,
      `You can take one rookie loan per season, and only once your current loan is repaid. The button is hidden while you have a loan, and the card shows what is still outstanding.`,
      `Sponsor bailout: if you drop below ${fmtCr(SPONSOR_BAILOUT.threshold)}, a “Sponsor bailout” button appears in the same card and gives you ${fmtCr(SPONSOR_BAILOUT.amount)}, once per season. The Ledger button opens every transaction: loans and repayments, bailouts, entry fees, prizes and purchases, each with a running balance and an integrity check.`
    ]
  },
  {
    id: 'ledger', title: 'The Ledger', route: 'career', tab: 'ledger',
    targets: ['[data-tour="ledger-summary"]'],
    body: [
      'The Ledger lists every credit in and out: loans and repayments, bailouts, entry fees, travel, prizes, sponsors and purchases. Each entry shows its running balance, and the Integrity panel checks that the ledger balances.',
      'Filter by category on the left to see, for example, only your loan repayments.'
    ]
  },
  {
    id: 'weekend', title: 'Race weekends and what they cost', route: 'career', tab: 'season',
    targets: ['[data-tour="season"]'],
    body: [
      'Start a season in Season planner & logistics with a car from your garage. Then enter each round from the calendar or the Race weekend tab, and launch practice, qualifying and the race in Assetto Corsa.',
      `Entering a round costs the entry fee (Clubman ${fmtCr(EVENT_TIERS[0].entry)}, up to ${fmtCr(EVENT_TIERS[3].entry)} for Masters), travel, a set of tyres, fuel and maintenance, plus staff wages if you have staff. Some teams cover the entry fee.`,
      `If you can't cover the weekend, the game says so and points you to a rookie loan, a sponsor bailout or selling something. Your learning level also limits how many weekends you can enter per week: ${EVENTS_PER_WEEK.casual} on Casual, ${EVENTS_PER_WEEK.semipro} on Semi-Pro and ${EVENTS_PER_WEEK.pro} on Pro.`
    ]
  },
  {
    id: 'garage', title: 'Garage and cars', route: 'career', tab: 'garage',
    targets: ['[data-tour="garage"]', '[data-tour="career-tabs"]'],
    body: [
      'Your Garage holds your cars, one per bay. Pick a car to see its upgrades, setup advice, liveries and in-sim Assetto Corsa skins, or to sell it.',
      'Buy more bays or move to a bigger garage under Garage upgrades. New cars come from the Dealership.'
    ]
  },
  {
    id: 'licences', title: 'Licences', route: 'career', tab: 'licences',
    targets: ['[data-tour="licences"]'],
    body: [
      'Licences decide which event tiers and series you can enter. The Novice Permit is free with your first garage; higher licences cost credits and need programme tests, Challenge ladder stages and clean races (rally stages for the rally path).',
      'Touring and Formula need the Club licence, GT3 and GT4 need National, and Endurance needs International. Each licence shows exactly what is still needed.'
    ]
  },
  {
    id: 'sponsors', title: 'Sponsors and teams', route: 'career', tab: 'team',
    targets: ['[data-tour="sponsors"]'],
    body: [
      'Your first sponsor comes from the try-out. Sign up to two sponsors at once. Each pays a retainer for every round you enter, plus bonuses when you meet its objectives. Some sponsors ask for a minimum licence grade.',
      'Teams offer contracts after four real race results, if your licence grade and recent finishing average are good enough. A team pays a salary each round, and some cover entry fees.'
    ]
  },
  {
    id: 'tryout', title: 'The sponsor try-out', route: 'career', tab: 'tryout',
    targets: ['[data-tour="tryout"]'],
    body: [
      `A new career starts with a sponsor try-out: ${TRYOUT.laps} laps of ${TRYOUT.track.name} in a loaned ${TRYOUT.carName}, launched in Assetto Corsa through Content Manager. The garage and the dealership stay locked until it is done. All ${TRYOUT.laps} laps must be completed or the attempt doesn’t count, and you can retry.`,
      'Your best lap, average lap, consistency and off-track laps are compared with a published reference for that car at that track. The result sets the AI difficulty (AC’s AI level and aggression) for the whole career, and it adapts from your real race results afterwards.',
      `Better result, better first sponsor: ${Object.values(TRYOUT_SPONSOR_TIERS).filter((t) => t.bonus).map((t) => `${t.label} ${fmtCr(t.bonus)} signing bonus`).join(', ')}. The try-out also benchmarks your PC and can recommend AC graphics settings, applied only when you click Apply. Re-assess any time from Settings.`
    ]
  },
  {
    id: 'driver', title: 'Racewear, helmets and your 3D driver', route: 'career', tab: 'driver',
    targets: ['[data-tour="driver"]', '[data-tour="career-tabs"]'],
    body: [
      'Driver & kit shows your 3D driver: drag to rotate and scroll to zoom. Buy suits, gloves and boots in the Racewear shop and they recolour his kit. Helmets has the seven 3D helmets, and the one you equip goes on his head.',
      'The driver picker lets you choose your model. The default is the White Suit; the Blue Renault racer unlocks by completing a Legends challenge.'
    ]
  },
  {
    id: 'legends', title: 'Legends challenges', route: 'legends',
    targets: ['[data-tour="legends"]', '[data-narrate-key="menu.legends"]'],
    body: [
      'Legends Challenge (in the side menu) sets lap-time targets against verified real-world records at famous layouts.',
      'A Legends challenge counts as complete when you record a lap within 107% of that layout’s verified record. Demo and FIXTURE laps never count. Completing the Oulton Park Island challenge unlocks the Blue Renault driver.'
    ]
  },
  {
    id: 'saves', title: 'Save slots and autosave', route: 'career', tab: 'saves',
    targets: ['[data-tour="saves"]'],
    body: [
      `Career mode has ${SLOT_COUNT} save slots. Each one is a whole career: Save, Save as, Load, Rename and Delete are on the Saves tab, and loading a slot switches everything over.`,
      `Autosave runs after every race result, purchase or sale, and when you quit, keeping the last ${AUTOSAVE_KEEP} autosaves. Turn it off in Settings. Deleted saves go to a deleted-saves folder, so you can restore them.`
    ]
  },
  {
    id: 'trophies', title: 'Trophies and unlocks', route: 'career', tab: 'trophies',
    targets: ['[data-tour="trophies"]'],
    body: [
      'Trophies & unlocks shows your trophy cabinet and the unlockables: liveries, racewear, garage décor, badges, titles and themes.',
      'Unlockables are never sold. They are earned from wins, podiums, clean races, titles, licences and milestones, and each locked one shows its progress.',
      'That’s the tour. Replay it any time with the Tutorial button at the top of Career mode.'
    ]
  }
]

/** Auto-start only on a first visit to a career that has begun (the Hub exists), when the tour was never finished or skipped. */
export function shouldAutoStart(o: { route: Route; careerReady: boolean; settings: Pick<Settings, 'careerTutorial'> | undefined; alreadyRan: boolean }): boolean {
  return o.route === 'career' && o.careerReady && !o.alreadyRan && !o.settings?.careerTutorial
}

export const clampStep = (i: number, n = TUTORIAL_STEPS.length) => Math.max(0, Math.min(n - 1, i))

export interface Rect { left: number; top: number; width: number; height: number }

/** Place the callout beside the spotlight: right, left, below, above — first that fits — otherwise centred. */
export function placeCallout(t: Rect | null, vw: number, vh: number, cw: number, ch: number, gap = 16): { left: number; top: number; side: 'right' | 'left' | 'below' | 'above' | 'top' | 'bottom' | 'centre' } {
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  if (!t) return { left: Math.round((vw - cw) / 2), top: Math.round((vh - ch) / 2), side: 'centre' }
  const midY = clamp(t.top + t.height / 2 - ch / 2, gap, vh - ch - gap)
  const midX = clamp(t.left + t.width / 2 - cw / 2, gap, vw - cw - gap)
  if (t.left + t.width + gap + cw <= vw - gap) return { left: t.left + t.width + gap, top: midY, side: 'right' }
  if (t.left - gap - cw >= gap) return { left: t.left - gap - cw, top: midY, side: 'left' }
  if (t.top + t.height + gap + ch <= vh - gap) return { left: midX, top: t.top + t.height + gap, side: 'below' }
  if (t.top - gap - ch >= gap) return { left: midX, top: t.top - gap - ch, side: 'above' }
  // Nothing fits beside it (a big target): dock the card to the window edge furthest from the target's middle, so it covers as little as possible.
  // a target that fills most of the window: tuck the card into the right-hand corner instead of the middle
  const big = t.width > vw * 0.6 && t.height > vh * 0.6
  const cx = big ? vw - cw - gap * 2 : Math.round((vw - cw) / 2)
  return t.top + t.height / 2 > vh / 2 ? { left: cx, top: gap, side: 'top' } : { left: cx, top: Math.max(gap, vh - ch - gap), side: 'bottom' }
}
