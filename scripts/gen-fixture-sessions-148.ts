// v1.4.8: writes FIXTURE sessions (physics-simulated by the app's own generator, relabelled as non-demo AC / iRacing records) into <dir>/sessions + index.json.
// Used only by scripts/screenshots-1.4.8.mjs. Nothing here was driven by a person.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { generateSession } from '../src/shared/sim/synth'
import { summarise } from '../src/shared/analysis/laps'
import type { SimId } from '../src/shared/types'

const dir = process.argv[2]
mkdirSync(join(dir, 'sessions'), { recursive: true })
const day = 86400000
const plan: { sim: SimId; track: string; daysAgo: number; skill: number }[] = [
  { sim: 'ac', track: 'monza', daysAgo: 13, skill: 0.34 }, { sim: 'ac', track: 'monza', daysAgo: 10, skill: 0.42 }, { sim: 'ac', track: 'monza', daysAgo: 7, skill: 0.52 },
  { sim: 'ac', track: 'monza', daysAgo: 3, skill: 0.62 }, { sim: 'ac', track: 'monza', daysAgo: 1, skill: 0.7 }, { sim: 'iracing', track: 'brands-indy', daysAgo: 4, skill: 0.5 }
]
const idx = []
plan.forEach((p, i) => {
  const base = generateSession({ id: `fixture-${p.sim}-${i}`, trackId: p.track, profile: { name: 'FIXTURE', skill: p.skill, inconsistency: 0.25 - p.skill * 0.15, seed: 11 + i * 5 }, laps: 8, date: new Date(Date.now() - p.daysAgo * day) })
  const s = { ...base, sim: p.sim, demo: false, car: p.sim === 'ac' ? 'FIXTURE GT3' : 'FIXTURE GT3 (iRacing)' }
  writeFileSync(join(dir, 'sessions', `${s.id}.json`), JSON.stringify(s))
  idx.push(summarise(s))
})
writeFileSync(join(dir, 'index.json'), JSON.stringify(idx))
console.log('fixture sessions written:', idx.length)
