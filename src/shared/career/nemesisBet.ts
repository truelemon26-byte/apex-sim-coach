// Phase 2 · B3 the nemesis "private bet" (story email d5-wager) is settled for real.
//
// Taking the bet ("You are on") records who the nemesis is at that moment. The bet is decided at the next REAL race
// (never a FIXTURE result) that both of you finish in the results: the player's finishing position against the
// nemesis' position in that round's results. A DNF counts as losing. If the season the bet was made in ends without the
// two of you meeting, the bet is called off. Settlement is one-off and idempotent:
//   · won  → the nemesis pays for the paddock dinner (credits by event tier, through the ledger), reputation +2,
//            press reputation +5, rivalry +10, story flag nemesisBetWon
//   · lost → the player pays (never more than they have), reputation −1, press reputation −5, rivalry +5, flag nemesisBetLost
//   · off  → nothing paid, rivalry −5, flag nemesisBetOff
// The outcome is stored in CareerState.story.bet and the inbox shows it as a story email from the nemesis.
import { tx, type CareerState, type Round, type Season } from './engine'
import { storyFacts, storyOf, type StoryState } from './storyline'

export const BET_DILEMMA = 'd5-wager'
/** what the paddock dinner costs, by event tier */
export const BET_STAKE: Record<1 | 2 | 3 | 4, number> = { 1: 400, 2: 800, 3: 1500, 4: 2500 }
export type BetOutcome = 'won' | 'lost' | 'off'
export interface NemesisBet {
  rivalId: string
  rivalName: string
  acceptedAt: string
  /** real races already run when the bet was accepted (only later races decide it) */
  racesAt: number
  seasonId: string | null
  outcome?: BetOutcome
  settledAt?: string
  roundId?: string
  track?: string
  myPos?: number
  rivalPos?: number
  amount?: number
  dnf?: boolean
}

const realDone = (r: Round) => r.status === 'done' && !!r.result && !r.result.fixture
const stakeFor = (tier: number) => BET_STAKE[(Math.max(1, Math.min(4, Math.round(tier))) as 1 | 2 | 3 | 4)]

/** The rival's position in a settled round, matched by name (season rival ids are per season). */
function rivalPosIn(season: Season, round: Round, name: string): number | null {
  const rv = season.rivals.find((x) => x.name === name)
  if (!rv) return null
  const rr = round.rivalResults?.find((x) => x.id === rv.id)
  return rr ? rr.position : null
}

/** Record the bet when it is accepted, then settle it from the first qualifying real race. Same object back when nothing changed. */
export function settleNemesisBet(st: CareerState, at = new Date().toISOString()): CareerState {
  if (!st.started) return st
  const s0 = storyOf(st)
  const rec = s0.dilemmas[BET_DILEMMA]
  if (!rec || rec.choice !== 'accept') return st
  let bet = s0.bet
  if (bet?.outcome) return st
  let out: CareerState = st
  if (!bet) {
    const f = storyFacts(st)
    if (!f.nemesis) return st
    bet = { rivalId: f.nemesis.id, rivalName: f.nemesis.name, acceptedAt: rec.resolvedAt ?? at, racesAt: rec.racesAt ?? f.races, seasonId: f.season?.id ?? null }
    out = { ...out, story: { ...s0, bet } }
  }
  // walk the real races in order; the ones after the bet was accepted can decide it
  let n = 0
  for (const season of out.seasons) for (const r of [...season.rounds].sort((a, b) => a.index - b.index)) {
    if (!realDone(r)) continue
    n++
    if (n <= bet.racesAt) continue
    const rivalPos = rivalPosIn(season, r, bet.rivalName)
    if (rivalPos == null) continue
    const myPos = r.result!.position
    const won = !r.result!.dnf && myPos < rivalPos
    return finish(out, bet, won ? 'won' : 'lost', at, { season, round: r, myPos, rivalPos })
  }
  // the bet's season finished without a meeting: called off
  const betSeason = bet.seasonId ? out.seasons.find((x) => x.id === bet!.seasonId) : null
  if (betSeason?.done) return finish(out, bet, 'off', at)
  return out
}

function finish(st: CareerState, bet: NemesisBet, outcome: BetOutcome, at: string, m?: { season: Season; round: Round; myPos: number; rivalPos: number }): CareerState {
  const s0 = storyOf(st)
  const stake = m ? stakeFor(m.season.tier) : 0
  const amount = outcome === 'won' ? stake : outcome === 'lost' ? Math.min(stake, Math.max(0, st.credits)) : 0
  const settled: NemesisBet = { ...bet, outcome, settledAt: at, ...(m ? { roundId: m.round.id, track: m.round.track.name, myPos: m.myPos, rivalPos: m.rivalPos, dnf: !!m.round.result?.dnf } : {}), amount }
  const d = outcome === 'won' ? { rep: 2, press: 5, rivalry: 10 } : outcome === 'lost' ? { rep: -1, press: -5, rivalry: 5 } : { rep: 0, press: 0, rivalry: -5 }
  const clamp = (x: number) => Math.max(0, Math.min(100, Math.round(x)))
  const flag = outcome === 'won' ? 'nemesisBetWon' : outcome === 'lost' ? 'nemesisBetLost' : 'nemesisBetOff'
  const story: StoryState = { ...s0, bet: settled, flags: { ...s0.flags, [flag]: true }, meters: { ...s0.meters, pressRep: clamp(s0.meters.pressRep + d.press), rivalIntensity: clamp(s0.meters.rivalIntensity + d.rivalry) } }
  let out: CareerState = { ...st, story, reputation: Math.max(0, (st.reputation ?? 0) + d.rep), rivalRoster: (st.rivalRoster ?? []).map((p) => (p.id === bet.rivalId || p.name === bet.rivalName ? { ...p, rivalry: clamp(p.rivalry + d.rivalry) } : p)) }
  if (amount) out = tx(out, outcome === 'won' ? amount : -amount, 'bonus', `Private bet with ${bet.rivalName}: ${outcome === 'won' ? 'they buy the paddock dinner' : 'you buy the paddock dinner'}`, `story:bet:${bet.rivalId}`, at)
  return out
}

export function betHeadline(b: NemesisBet): string {
  if (b.outcome === 'won') return `Private bet won: P${b.myPos} ahead of ${b.rivalName} (P${b.rivalPos}) at ${b.track}. ${b.rivalName} buys the paddock dinner.`
  if (b.outcome === 'lost') return `Private bet lost: ${b.rivalName} (P${b.rivalPos}) beat you (P${b.myPos}${b.dnf ? ', DNF' : ''}) at ${b.track}. You buy the paddock dinner.`
  if (b.outcome === 'off') return `Private bet called off: you and ${b.rivalName} never met on track before the season ended.`
  return `Private bet with ${b.rivalName}: decided at the next race you both start (a DNF counts as a loss).`
}

/** Status line for the Storyline tab. */
export function betStatus(st: Pick<CareerState, 'story'>): { state: 'none' | 'open' | BetOutcome; text: string } {
  const s = storyOf(st)
  const rec = s.dilemmas[BET_DILEMMA]
  if (!rec || rec.choice !== 'accept') return { state: 'none', text: '' }
  if (!s.bet) return { state: 'open', text: 'Private bet accepted: it is decided at the next race you and your nemesis both start (a DNF counts as a loss).' }
  return { state: s.bet.outcome ?? 'open', text: betHeadline(s.bet) }
}
