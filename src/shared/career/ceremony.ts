// v1.5.36 Animation Pack helpers (pure): the standings position jumps after the latest settled round. Built only from
// real season data (the player's round result and each rival's real per-round points); nothing invented.
import type { Season } from './engine'

export interface StandingsJumpRow { id: string; name: string; colour: string; points: number; gained: number; pos: number; prev: number; delta: number; me: boolean }

const rank = <T extends { id: string; points: number }>(rows: T[]) => {
  const order = [...rows].map((r, i) => ({ r, i })).sort((a, b) => b.r.points - a.r.points || a.i - b.i)
  const out = new Map<string, number>()
  order.forEach((x, k) => out.set(x.r.id, k + 1))
  return out
}

/** Championship order now vs before the most recent settled round (delta > 0 = places gained). Null until a round with a result. */
export function standingsJumps(season: Season | null | undefined): StandingsJumpRow[] | null {
  if (!season) return null
  const last = [...season.rounds].filter((r) => r.status === 'done' && r.result).sort((a, b) => b.index - a.index)[0]
  if (!last?.result) return null
  const rows = [
    { id: 'me', name: 'You', colour: '#ffffff', points: season.points, gained: last.result.points, me: true },
    ...season.rivals.map((r) => ({ id: r.id, name: r.name, colour: r.colour, points: r.points, gained: last.rivalResults?.find((x) => x.id === r.id)?.points ?? 0, me: false }))
  ]
  const now = rank(rows)
  const before = rank(rows.map((r) => ({ id: r.id, points: r.points - r.gained })))
  return rows.map((r) => { const pos = now.get(r.id)!, prev = before.get(r.id)!; return { ...r, pos, prev, delta: prev - pos } }).sort((a, b) => a.pos - b.pos)
}

/** The player's own move: 'up' / 'down' / 'same' (drives the posgain / poslose SFX). */
export function myJump(rows: StandingsJumpRow[] | null): 'up' | 'down' | 'same' {
  const me = rows?.find((r) => r.me)
  return !me || me.delta === 0 ? 'same' : me.delta > 0 ? 'up' : 'down'
}

export const deltaBadge = (delta: number) => (delta > 0 ? '▲' + delta : delta < 0 ? '▼' + -delta : '–')
