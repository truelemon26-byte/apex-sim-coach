// v1.5.44 complete circuits only (Smokey: "make sure unless timed or rally stages only complete circuits are used for races").
//
// A race (a circuit race, a Clubman sprint against the AI, a Clubman Cup round, a sprint / best-of-3 / small-grid rival
// challenge) needs a COMPLETE CIRCUIT: a closed loop that starts and finishes on the same line, so a field can run laps.
// Timed events (rally stages, hotlap duels, stage time-offs, time attack) are solo runs against the clock and keep using
// point-to-point roads, hillclimbs and stages exactly as before.
//
// Kept: GP / club / oval / kart circuits, closed street circuits (Adelaide, Long Beach, Tamworth) and closed road loops
// (Nordschleife full / Endurance, Isle of Man, West Yorkshire Loop, High Force).
// Not complete circuits: point-to-point / A2B / one-way layouts (ui_track.json "run", the A2B tag, Street2Sim roads),
// hillclimbs (Trento-Bondone), Nordschleife Touristenfahrten / BTG / tourist layouts, Horizon Life and other open-world,
// highway and traffic maps (including the six Paris highway layouts), rally stages, drag strips, drift layouts and pads,
// skidpads and test pads.
//
// "drift" and "free roam" are read from the folder, name and layout only: every Kunos GP circuit carries a generic
// "drift" tag, and several closed loops carry "#freeroam", so those tags alone never reject a circuit.
import { isParisRaceRoute } from '../tracklib/retired'

export interface CircuitShape {
  key?: string
  name?: string
  folder?: string
  layout?: string
  type?: string
  tags?: string[]
  description?: string
  /** ui_track.json "run" as the author wrote it ("clockwise", "counter-clockwise", "point-to-point"...). */
  run?: string
}
export interface CompleteCircuitVerdict { complete: boolean; reason: string }

const norm = (s: string): string => ' ' + s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[_\-./\\#|]+/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' '

/** ui_track.json "run" values that mean the layout does not loop back to its start. */
export const POINT_TO_POINT_RUN = /\b(point ?to ?point|p2p|a ?(2|to)? ?b|one ?way|sprint stage|hill ?climb)\b/
/** Tags that mean "one-way road" or "not a lap". */
const P2P_TAG = /\b(a2b|a 2 b|a to b|point to point|p2p|one way|hill ?climb|rally|special stage|drag|skid ?pad|traffic|highway|motorway|horizon life|shutoko|wangan|touristenfahrten|tourist|btg)\b/
/** Folder / name / layout words that mean the layout is not a complete circuit. */
const IDENTITY = /\b(a2b|point to point|p2p|one way|hill ?climb|bondone|bergrennen|pikes peak|touge|rally|rallye|special stage|ss \d+|touristenfahrten|tourist|btg|bridge to gantry|drag|drag ?strip|drift|drifting|skid ?pad|gymkhana|test pad|test track|free ?roam|open world|open map|horizon life|traffic|highway|motorway|shutoko|wangan|srp|la canyons|pacific coast)\b/
const DESCRIPTION = /\b(point to point|one way|hill ?climb|highway map|motorway map|open world|free ?roam map|traffic map|drift (map|pad|track)|drag strip|skid ?pad|test pad)\b/

/**
 * Is this layout a complete, closed circuit a field can race laps on? A mod with no one-way signal counts as complete:
 * whether a layout can host a race at all (AI line, pit boxes, length, class) is still decided by suitability.ts.
 */
export function isCompleteCircuit(t: CircuitShape): CompleteCircuitVerdict {
  const name = t.name ?? t.folder ?? 'This track'
  const run = norm(t.run ?? '')
  if (run.trim() && POINT_TO_POINT_RUN.test(run)) return { complete: false, reason: name + ' runs point to point (ui_track.json run: "' + (t.run ?? '').trim() + '"), so it is used for timed stages only.' }
  if (t.type === 'hillclimb') return { complete: false, reason: name + ' is a hillclimb (point to point), so it is used for timed stages only.' }
  if (t.type === 'rally') return { complete: false, reason: name + ' is a rally stage, so it is used for timed stages only.' }
  if (isParisRaceRoute(t)) return { complete: false, reason: name + ' is a Horizon Life Paris highway layout, not a closed circuit, so it is used for timed stages only.' }
  const idHit = norm([t.folder, t.name, t.layout].filter(Boolean).join(' ')).match(IDENTITY)
  if (idHit) return { complete: false, reason: name + ' is not a complete circuit ("' + idHit[1].trim() + '"), so it is used for timed stages only.' }
  const tagHit = norm((t.tags ?? []).join(' ')).match(P2P_TAG)
  if (tagHit) return { complete: false, reason: name + ' is tagged "' + tagHit[1].trim() + '", not a complete circuit, so it is used for timed stages only.' }
  const descHit = norm(t.description ?? '').match(DESCRIPTION)
  if (descHit) return { complete: false, reason: name + ': its description says "' + descHit[1].trim() + '", so it is not a complete circuit and is used for timed stages only.' }
  return { complete: true, reason: '' }
}

export const completeCircuitOnly = <T extends CircuitShape>(tracks: T[]): T[] => tracks.filter((t) => isCompleteCircuit(t).complete)
