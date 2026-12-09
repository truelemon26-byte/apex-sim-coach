// Screenshot fixture: a SYNTHETIC (physics-sim generated) AC session at Brands Hatch Indy, with an
// FFB channel derived from lateral G so the wheel refinement has data. Not real driving data.
// Usage: node tools/legends/rd.mjs scripts/fixtures/make-ac-brands.ts  (writes scripts/fixtures/fixture_ac_brands_indy.json)
import { writeFileSync } from 'node:fs'
import { generateSession } from '../../src/shared/sim/synth'
const s = generateSession({ trackId: 'brands-indy', profile: { seed: 7, skill: 0.45, inconsistency: 0.2 } as never, laps: 6, date: new Date('2026-12-08T19:30:00Z'), id: 'fixture_ac_brands_indy' })
s.sim = 'ac'; s.demo = false
s.track = 'ks_brands_hatch - indy'; (s as any).trackKey = 'ac:ks_brands_hatch/indy'
s.car = 'ks_porsche_911_gt3_r_2016'
s.laps.forEach((l, i) => {
  l.kind = i === 0 ? 'out' : 'timed'; l.timing = 'official'; l.valid = i > 0 && l.valid
  l.trace.ffb = (l.trace.latG ?? l.trace.steer).map((g) => Math.max(-1, Math.min(1, Math.round((g / 1.45) * 1000) / 1000)))
})
s.timingVersion = 2
writeFileSync(process.env.OUT ?? 'scripts/fixtures/fixture_ac_brands_indy.json', JSON.stringify(s))
console.log('laps', s.laps.map((l) => l.time))
