// Dynamic career story. Beats come from real results: wins, podiums, battles with a named rival,
// league moves and slumps. There is no fixed act count, and the story never reports itself complete.
import { EVENT_TIERS } from './catalog'
import type { CareerState, Round, Season } from './engine'

export interface StoryBeat {
  id: string
  kind: 'win' | 'podium' | 'battle' | 'promotion' | 'slump' | 'league'
  title: string
  line: string
  at: string
  rival?: string
}
export interface StoryState {
  v: 2
  seen: { id: string; at: string }[]
  pending: string[]
  /** Set when an older save that used fixed acts was rewritten. */
  migratedFromActs?: boolean
}

const leagueName = (tier: number) => EVENT_TIERS.find((t) => t.tier === tier)?.name ?? `Tier ${tier}`
const realDone = (r: Round) => r.status === 'done' && !!r.result && !r.result.fixture
const settledAt = (r: Round) => r.race?.at ?? r.date

function rivalName(season: Season, id: string): string {
  return season.rivals.find((r) => r.id === id)?.name ?? id
}

/** Beats implied by the save's real results, oldest first. */
export function storyBeats(st: CareerState): StoryBeat[] {
  const out: StoryBeat[] = []
  let prevTier = 0
  for (const season of st.seasons) {
    if (season.tier !== prevTier) {
      out.push({
        id: `league:${season.id}`,
        kind: prevTier && season.tier > prevTier ? 'promotion' : 'league',
        title: prevTier && season.tier > prevTier ? `Promoted to ${leagueName(season.tier)}` : `${leagueName(season.tier)} season`,
        line: prevTier && season.tier > prevTier
          ? `The ${leagueName(prevTier)} chapter is behind you. ${leagueName(season.tier)} is a different field, and the story carries on from here.`
          : `Season ${season.number} opens in ${leagueName(season.tier)}. What happens next depends on the results, not a fixed script.`,
        at: season.startDate
      })
      prevTier = season.tier
    }
    const done = season.rounds.filter(realDone)
    done.forEach((r, i) => {
      const res = r.result!
      const at = settledAt(r)
      if (!res.dnf && res.position === 1) out.push({ id: `win:${season.id}:${r.id}`, kind: 'win', title: `Win at ${r.track.name}`, line: `P1 at ${r.track.name} in ${leagueName(season.tier)}. The paddock will remember this one.`, at })
      else if (!res.dnf && res.position <= 3) out.push({ id: `podium:${season.id}:${r.id}`, kind: 'podium', title: `Podium at ${r.track.name}`, line: `P${res.position} at ${r.track.name}. Close enough to the win to matter, and the next round is still open.`, at })
      const me = res.dnf ? 99 : res.position
      const battle = (r.rivalResults ?? []).map((x) => ({ x, name: rivalName(season, x.id) })).sort((a, b) => Math.abs(a.x.position - me) - Math.abs(b.x.position - me))[0]
      if (battle && Math.abs(battle.x.position - me) <= 1) {
        const ahead = battle.x.position < me
        out.push({ id: `battle:${season.id}:${r.id}:${battle.x.id}`, kind: 'battle', title: `Battle with ${battle.name}`, line: ahead ? `${battle.name} finished just ahead at ${r.track.name}. That fight is not settled.` : `You kept ${battle.name} behind at ${r.track.name}. Expect them again.`, at, rival: battle.name })
      }
      const recent = done.slice(Math.max(0, i - 2), i + 1)
      if (recent.length === 3 && recent.every((x) => x.result!.dnf || x.result!.position >= 6)) {
        out.push({ id: `slump:${season.id}:${r.id}`, kind: 'slump', title: 'A hard run of results', line: `Three difficult rounds in ${leagueName(season.tier)}, the latest at ${r.track.name}. The next result can still turn it.`, at })
      }
    })
  }
  return out
}

export function storyOf(st: Pick<CareerState, 'story'>): StoryState {
  const s = st.story as (Partial<StoryState> & { act?: number }) | undefined
  if (!s || typeof s !== 'object') return { v: 2, seen: [], pending: [] }
  return {
    v: 2,
    seen: Array.isArray(s.seen) ? s.seen.filter((x) => x && typeof x.id === 'string') : [],
    pending: Array.isArray(s.pending) ? s.pending.filter((x) => typeof x === 'string') : [],
    ...(s.migratedFromActs || typeof s.act === 'number' ? { migratedFromActs: true } : {})
  }
}

/** Record beats from the current results. Older act saves are rewritten; only the latest new beat is queued on first catch-up. */
export function advanceStory(st: CareerState, at = new Date().toISOString()): CareerState {
  if (!st.started) return st
  const before = storyOf(st)
  const fresh = !st.story || before.migratedFromActs
  const beats = storyBeats(st)
  const known = new Set(before.migratedFromActs ? [] : before.seen.map((x) => x.id))
  const seen = before.migratedFromActs ? [] : [...before.seen]
  const added: string[] = []
  for (const b of beats) {
    if (known.has(b.id)) continue
    seen.push({ id: b.id, at: b.at || at })
    known.add(b.id)
    added.push(b.id)
  }
  const pending = fresh ? added.slice(-1) : [...(before.migratedFromActs ? [] : before.pending.filter((id) => known.has(id))), ...added].slice(-6)
  const next: StoryState = { v: 2, seen, pending, ...(before.migratedFromActs ? { migratedFromActs: true } : {}) }
  if (st.story && JSON.stringify(storyOf(st)) === JSON.stringify(next) && !before.migratedFromActs) return st
  if (st.story && (st.story as StoryState).v === 2 && JSON.stringify(st.story) === JSON.stringify(next)) return st
  return { ...st, story: next }
}

export function dismissStoryBeat(st: CareerState, id: string): CareerState {
  const s = storyOf(st)
  if (!s.pending.includes(id)) return st
  return { ...st, story: { ...s, pending: s.pending.filter((x) => x !== id) } }
}

export interface StorySummary {
  league: string
  headline: string
  nextHint: string
  complete: false
  recent: StoryBeat[]
  pending: StoryBeat[]
}

export function storySummary(st: CareerState): StorySummary {
  const beats = storyBeats(st)
  const byId = new Map(beats.map((b) => [b.id, b]))
  const s = storyOf(st)
  const season = st.seasons.find((x) => !x.done) ?? st.seasons.at(-1)
  const league = season ? leagueName(season.tier) : 'Clubman'
  const last = beats.at(-1)
  return {
    league,
    headline: last ? last.title : `${league} story`,
    nextHint: `The story follows your results in ${league} and beyond. It does not finish at a fixed chapter.`,
    complete: false,
    recent: [...s.seen].reverse().map((x) => byId.get(x.id)).filter((x): x is StoryBeat => !!x).slice(0, 8),
    pending: s.pending.map((id) => byId.get(id)).filter((x): x is StoryBeat => !!x)
  }
}
