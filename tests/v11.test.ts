import { describe, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseAiLine, writeAiLine } from '../src/shared/tracklib/aiLine'
import { decodeSimHub, parseGear, parseTimeSpan, simFromGame } from '../src/main/telemetry/decoders/simhub'
import { attendanceWeeks, dailyStreak, dayKey, LEVELS, scaleDrill, weeklyStreak } from '../src/shared/profile/levels'
import { computeAcademyScore, computeDriverScore, perfRating, RATING_START, attendanceNudge } from '../src/shared/profile/scores'
import { humanise, pick, PHRASES, sentenceChunks, spokenDebrief } from '../src/shared/voice/phrases'
import { autoEntry, builtinEntries, matchLive, parseLengthString, parseLibraryFolders, resolveTrack, type TrackEntry } from '../src/shared/tracklib/library'
import { buildBreakdown, isEstimate } from '../src/shared/tracklib/breakdown'
import { scanAcTracks } from '../src/main/tracks/scanner'
import { ALL_WEEKS } from '../src/shared/programme/curriculum'
import { analyseSession } from '../src/shared/coach/engine'
import { demoHistory } from '../src/shared/sim/synth'
import videos from '../src/shared/programme/videos.json'
import type { Progress, SessionSummary } from '../src/shared/types'

// ---------- fixtures
function oval(n = 400, extras = false) {
  // 2 straights of 600 m joined by 2 semicircles r=80 m (≈1703 m)
  const pts: { x: number; y: number; z: number }[] = []
  const L = 600, r = 80, per = 2 * L + 2 * Math.PI * r
  for (let i = 0; i < n; i++) {
    let s = (i / n) * per
    let x: number, z: number
    if (s < L) { x = s; z = 0 }
    else if ((s -= L) < Math.PI * r) { const a = s / r; x = L + r * Math.sin(a); z = r - r * Math.cos(a) }
    else if ((s -= Math.PI * r) < L) { x = L - s; z = 2 * r }
    else { s -= L; const a = s / r; x = -r * Math.sin(a); z = r + r * Math.cos(a) }
    pts.push({ x, y: 0, z })
  }
  const ex = extras ? pts.map((p) => { const bend = p.x > L || p.x < 0; return { speed: bend ? 30 : 60, gas: bend ? 0.4 : 1, brake: 0, radius: bend ? r : 0 } }) : undefined
  return { pts, ex, per }
}

/** Hand-built AC fast_lane.ai — written independently of writeAiLine to check the format reading. */
function rawAi(n: number, speedKmh: boolean) {
  const dv = new DataView(new ArrayBuffer(16 + n * 20 + 4 + n * 72))
  dv.setInt32(0, 7, true); dv.setInt32(4, n, true); dv.setInt32(8, 0, true); dv.setInt32(12, 0, true)
  for (let i = 0; i < n; i++) { const o = 16 + i * 20; dv.setFloat32(o, i * 10, true); dv.setFloat32(o + 4, 2, true); dv.setFloat32(o + 8, 0, true); dv.setFloat32(o + 12, i * 10, true); dv.setInt32(o + 16, i, true) }
  dv.setInt32(16 + n * 20, n, true)
  for (let i = 0; i < n; i++) { const o = 20 + n * 20 + i * 72; dv.setFloat32(o, speedKmh ? 180 : 50, true); dv.setFloat32(o + 4, 0.8, true); dv.setFloat32(o + 8, 0.1, true); dv.setFloat32(o + 16, 120, true); dv.setFloat32(o + 20, 6, true); dv.setFloat32(o + 24, 7, true) }
  return new Uint8Array(dv.buffer)
}

const emptyProgress = (): Progress => ({ completedLessons: [], drillResults: [], goals: [], achievements: [], plan: [], logins: [], quizzes: {} })

describe('AC fast_lane.ai parser', () => {
  it('reads an independently built file with extras (m/s)', () => {
    const a = parseAiLine(rawAi(50, false))
    expect(a.count).toBe(50)
    expect(a.x[3]).toBeCloseTo(30)
    expect(a.y[0]).toBeCloseTo(2)
    expect(a.d[49]).toBeCloseTo(490)
    expect(a.speedUnit).toBe('m/s')
    expect(a.speed![10]).toBeCloseTo(50)
    expect(a.radius![0]).toBeCloseTo(120)
    expect(a.sideLeft![0]).toBeCloseTo(6)
    expect(a.sideRight![0]).toBeCloseTo(7)
  })
  it('detects km/h speeds and converts to m/s', () => {
    const a = parseAiLine(rawAi(50, true))
    expect(a.speedUnit).toBe('km/h')
    expect(a.speed![0]).toBeCloseTo(50, 1)
  })
  it('round-trips writeAiLine without extras and rejects garbage', () => {
    const { pts, per } = oval()
    const a = parseAiLine(writeAiLine(pts))
    expect(a.speed).toBeUndefined()
    expect(a.length).toBeGreaterThan(per * 0.98)
    expect(a.length).toBeLessThan(per * 1.02)
    expect(() => parseAiLine(new Uint8Array(8))).toThrow()
    expect(() => parseAiLine(new Uint8Array(64))).toThrow()
  })
})

describe('SimHub decoder', () => {
  it('parses .NET TimeSpans and gears', () => {
    expect(parseTimeSpan('00:01:23.4560000')).toBeCloseTo(83.456)
    expect(parseTimeSpan('1.00:00:01')).toBeCloseTo(86401)
    expect(parseTimeSpan(83.4)).toBe(83.4)
    expect(parseTimeSpan({ TotalSeconds: 12.5 })).toBe(12.5)
    expect(parseTimeSpan(null)).toBeUndefined()
    expect(parseGear('R')).toBe(-1)
    expect(parseGear('N')).toBe(0)
    expect(parseGear('4')).toBe(4)
    expect(parseGear(3)).toBe(3)
  })
  it('maps game names to sims', () => {
    expect(simFromGame('IRacing')).toBe('iracing')
    expect(simFromGame('AssettoCorsaCompetizione')).toBe('acc')
    expect(simFromGame('AssettoCorsa')).toBe('ac')
    expect(simFromGame('LMU')).toBe('lmu')
    expect(simFromGame('Automobilista2')).toBe('ams2')
    expect(simFromGame('SomethingNew')).toBe('simhub')
  })
  it('normalises a getgamedata body', () => {
    const body = { GameRunning: true, GameName: 'AssettoCorsa', NewData: { SpeedKmh: 180, Rpms: 7000, MaxRpm: 8000, Gear: '5', Throttle: 100, Brake: 0, Clutch: 0, TrackLength: 3908, TrackPositionPercent: 0.5, CurrentLapTime: '00:00:45.1000000', LastLapTime: '00:01:29.9000000', BestLapTime: '00:00:00', TrackName: 'Brands Hatch', TrackConfig: 'Indy', CarModel: 'Porsche 911 GT3 R', CompletedLaps: 3, OrientationYaw: 90 } }
    const s = decodeSimHub(body, 10)
    expect(s.running).toBe(true)
    const f = s.frame!
    expect(f.sim).toBe('ac')
    expect(f.speed).toBeCloseTo(50)
    expect(f.throttle).toBe(1)
    expect(f.gear).toBe(5)
    expect(f.lapDist).toBeCloseTo(1954)
    expect(f.lapTime).toBeCloseTo(45.1)
    expect(f.lastLapTime).toBeCloseTo(89.9)
    expect(f.bestLapTime).toBeUndefined()
    expect(f.trackConfig).toBe('Indy')
    expect(f.yaw).toBeCloseTo(Math.PI / 2)
    expect(decodeSimHub({ GameRunning: false, NewData: null }, 0).frame).toBeNull()
  })
})

describe('learning levels and attendance', () => {
  const now = new Date(2026, 11, 10, 12) // Thursday
  const sess = (d: Date, min: number): SessionSummary => ({ id: d.toISOString(), sim: 'demo', track: 'x', car: 'y', type: 'practice', date: d.toISOString(), lapCount: 5, seatTime: min * 60, bestLap: 60, theoreticalBest: 59, consistency: 1 })
  it('counts attended and practice days against the level target', () => {
    // 7 Dec: 40 min connected (live telemetry); 8 Dec: real 35-min session; 9 Dec: real 15-min session; + demo sessions ignored
    const p = emptyProgress(); p.driving = { [dayKey(new Date(2026, 11, 7))]: 40 * 60 }
    const s = [sess(new Date(2026, 11, 8, 19), 35), sess(new Date(2026, 11, 9, 19), 15)].map((x) => ({ ...x, sim: 'ams2' as const }))
    const w = attendanceWeeks(s, p, 'semipro', 4, now)
    const cur = w[w.length - 1]
    expect(cur.attended).toBe(2) // 40-min and 35-min days; the 15-min day is under the 30-min Semi-Pro minimum
    expect(cur.days.find((d) => d.day === dayKey(new Date(2026, 11, 9)))!.drove).toBe(true)
    expect(cur.met).toBe(false)
    const onlyDemo = attendanceWeeks([sess(new Date(2026, 11, 8, 19), 90)], emptyProgress(), 'casual', 4, now).at(-1)!
    expect(onlyDemo.attended).toBe(0)
    expect(attendanceWeeks(s, p, 'casual', 4, now).at(-1)!.attended).toBe(2) // 15-min day is under Casual's 20-min minimum too
  })
  it('streaks and nudges', () => {
    const p = emptyProgress(); p.logins = ['2026-12-01', '2026-12-02'] // app opens no longer count
    p.driving = { '2026-12-08': 3600, '2026-12-09': 3000, '2026-12-10': 2700, '2026-12-05': 120 } // Pro minimum is 45 min
    expect(dailyStreak([], p, now)).toEqual({ current: 3, best: 3 })
    const w = attendanceWeeks([], p, 'pro', 3, now)
    expect(weeklyStreak(w).current).toBe(0)
    const n = attendanceNudge(w, 'pro', now)
    expect(n.remaining).toBeGreaterThan(0)
    expect(n.remaining).toBeLessThan(LEVELS.pro.weeklyMinutes)
    expect(['behind', 'at-risk', 'on-track']).toContain(n.kind)
  })
  it('scales drills per level', () => {
    const d = ALL_WEEKS.find((w) => w.drill.targets.some((t) => ['validLaps', 'consecutiveValid'].includes(t.metric)))!.drill
    const c = scaleDrill(d, 'casual'), p = scaleDrill(d, 'pro')
    expect(p.laps).toBeGreaterThan(c.laps)
    const i = d.targets.findIndex((t) => ['validLaps', 'consecutiveValid'].includes(t.metric))
    expect(p.targets[i].value).toBeGreaterThan(c.targets[i].value)
    expect(LEVELS.pro.daysPerWeek).toBe(6); expect(LEVELS.semipro.daysPerWeek).toBe(4); expect(LEVELS.casual.daysPerWeek).toBe(2)
  })
})

describe('scores', () => {
  it('driver score and rating rise with better driving', () => {
    const hist = demoHistory()
    const inputs = hist.map((s) => ({ session: s, report: analyseSession(s), reference: null }))
    const d = computeDriverScore(inputs)
    expect(d.score).toBeGreaterThan(0); expect(d.score).toBeLessThanOrEqual(100)
    expect(d.sessionsUsed).toBe(inputs.filter((x) => x.report.bestLap).length)
    expect(d.basis.pace).toMatch(/Estimated/)
    expect(perfRating(50)).toBe(RATING_START)
    expect(perfRating(65)).toBeCloseTo(RATING_START * 2)
    expect(computeDriverScore([]).confidence).toBe('none')
  })
  it('academy score rewards attendance and lessons', () => {
    const now = new Date(2026, 11, 10)
    const start = new Date(2026, 9, 1).toISOString()
    const p0 = emptyProgress()
    const a0 = computeAcademyScore(p0, attendanceWeeks([], p0, 'semipro', 12, now), start, now)
    const p1 = emptyProgress()
    p1.completedLessons = ALL_WEEKS.slice(0, 10).map((w) => w.lesson.id)
    p1.driving = {}
    for (let i = 0; i < 70; i++) { const d = new Date(now); d.setDate(d.getDate() - i); p1.driving[dayKey(d)] = 3600 }
    const a1 = computeAcademyScore(p1, attendanceWeeks([], p1, 'semipro', 12, now), start, now)
    expect(a1.score).toBeGreaterThan(a0.score + 30)
  })
})

describe('voice phrases', () => {
  it('varies lines without immediate repeats', () => {
    const seen = new Set<string>(); let prev = ''
    for (let i = 0; i < 30; i++) { const t = pick('quiz.right').text; expect(t).not.toBe(prev); prev = t; seen.add(t) }
    expect(seen.size).toBeGreaterThan(2)
    expect(pick('drill.pass', { drill: 'Ten clean laps' }).text).toContain('Ten clean laps')
    for (const [k, v] of Object.entries(PHRASES)) expect(v.length, k).toBeGreaterThan(0)
  })
  it('humanises text for speech', () => {
    const h = humanise('You are 1:23.456 at 120 km/h. Do not brake early.')
    expect(h).not.toMatch(/1:23/)
    expect(h).toMatch(/kilometres|k p h|kph/i)
    expect(h).toMatch(/You[’']re/); expect(h).toMatch(/Don[’']t/)
    expect(sentenceChunks('Short. Merged.')).toEqual(['Short. Merged.'])
    expect(sentenceChunks('You braked about ten metres too early into Paddock Hill on most laps. Try the hundred board next time and let the car roll to the apex.').length).toBe(2)
    const lines = spokenDebrief('Good session', [{ corner: 'Druids', advice: 'Brake later.' }, { advice: 'Smoother throttle.' }])
    expect(lines.length).toBe(4)
  })
})

describe('track library matching', () => {
  const lib: TrackEntry[] = [
    { key: 'ac:ks_brands_hatch/indy', sim: 'ac', name: 'Brands Hatch', layout: 'indy', layoutName: 'Indy', folder: 'ks_brands_hatch', source: 'scanned', lengthM: 1944, aliases: ['ks_brands_hatch'] },
    { key: 'ac:ks_brands_hatch/gp', sim: 'ac', name: 'Brands Hatch', layout: 'gp', layoutName: 'GP', folder: 'ks_brands_hatch', source: 'scanned', lengthM: 3908, aliases: ['ks_brands_hatch'] },
    { key: 'ac:rt_suzuka', sim: 'ac', name: 'Suzuka Circuit', folder: 'rt_suzuka', source: 'mod', isMod: true, aliases: ['rt_suzuka'] },
    ...builtinEntries('acc')
  ]
  it('matches folder ids, layouts and lengths', () => {
    expect(matchLive(lib, { sim: 'ac', track: 'ks_brands_hatch', layout: 'gp' })!.entry.key).toBe('ac:ks_brands_hatch/gp')
    expect(matchLive(lib, { sim: 'ac', track: 'ks_brands_hatch', length: 1944 })!.entry.key).toBe('ac:ks_brands_hatch/indy')
    expect(matchLive(lib, { sim: 'simhub', track: 'Suzuka Circuit' })!.entry.key).toBe('ac:rt_suzuka')
    expect(matchLive(lib, { sim: 'acc', track: 'monza' })!.entry.sim).toBe('acc')
  })
  it('creates auto entries for unknown tracks', () => {
    const r = resolveTrack(lib, { sim: 'ac', track: 'my_secret_kart_track', length: 812 })
    expect(r.created).toBe(true)
    expect(r.entry.source).toBe('auto')
    expect(r.entry.lengthM).toBe(812)
    expect(autoEntry({ sim: 'ac', track: 'spa' }).circuit).toBe('spa')
  })
  it('parses lengths and Steam library folders', () => {
    expect(parseLengthString('5793m')).toBe(5793)
    expect(parseLengthString('5.793 km')).toBeCloseTo(5793)
    expect(parseLengthString('3.6 mi')).toBeCloseTo(5793.6, 0)
    expect(parseLengthString('4,3 km')).toBeCloseTo(4300)
    const vdf = `"libraryfolders"\n{\n"0"\n{\n"path"\t\t"C:\\\\Program Files (x86)\\\\Steam"\n"apps"\n{\n"244210"\t\t"123"\n}\n}\n"1"\n{\n"path"\t\t"D:\\\\SteamLibrary"\n"apps"\n{\n"805550"\t\t"1"\n"266410"\t\t"2"\n}\n}\n}`
    const libs = parseLibraryFolders(vdf)
    expect(libs.map((l) => l.path)).toEqual(['C:\\Program Files (x86)\\Steam', 'D:\\SteamLibrary'])
    expect(libs[1].apps).toContain('805550')
  })
})

describe('AC track scanner', () => {
  it('reads ui_track.json layouts, mods and AI lines from a folder', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'actracks-'))
    const t = join(dir, 'rt_snetterton'); mkdirSync(join(t, 'ui', '300'), { recursive: true }); mkdirSync(join(t, '300', 'ai'), { recursive: true })
    writeFileSync(join(t, 'ui', '300', 'ui_track.json'), '{ "name": "Snetterton 300", "length": "4.78 km", "country": "Great Britain", "author": "Reboot Team", "tags": ["circuit", "UK"], }')
    writeFileSync(join(t, '300', 'ai', 'fast_lane.ai'), writeAiLine(oval().pts))
    const k = join(dir, 'ks_vallelunga'); mkdirSync(join(k, 'ui'), { recursive: true })
    writeFileSync(join(k, 'ui', 'ui_track.json'), JSON.stringify({ name: 'Vallelunga', length: '4085m', author: 'Kunos Simulazioni' }))
    const entries = await scanAcTracks(dir)
    const sn = entries.find((e) => e.folder === 'rt_snetterton')!
    expect(sn.layout).toBe('300'); expect(sn.isMod).toBe(true); expect(sn.lengthM).toBe(4780); expect(sn.aiLine).toMatch(/fast_lane\.ai$/)
    const vl = entries.find((e) => e.folder === 'ks_vallelunga')!
    expect(vl.isMod).toBeFalsy(); expect(vl.lengthM).toBe(4085)
  })
})

describe('track breakdown provenance', () => {
  it('labels estimates vs AI line vs measured', () => {
    const base: TrackEntry = { key: 'ac:oval', sim: 'ac', name: 'Test Oval', source: 'mod', aliases: [] }
    const geo = buildBreakdown({ entry: base, sessions: [], aiLine: parseAiLine(writeAiLine(oval().pts)), level: 'semipro' })
    expect(geo.provenance).toBe('geometry'); expect(isEstimate(geo.provenance)).toBe(true)
    expect(geo.corners.length).toBeGreaterThanOrEqual(2)
    expect(geo.corners.every((c) => c.gearSource === 'estimated')).toBe(true)
    const { pts, ex } = oval(400, true)
    const ai = buildBreakdown({ entry: base, sessions: [], aiLine: parseAiLine(writeAiLine(pts, ex)), level: 'semipro' })
    expect(ai.provenance).toBe('ai-line'); expect(isEstimate(ai.provenance)).toBe(false)
    expect(ai.stats!.topSpeed).toBeGreaterThan(55)
    const none = buildBreakdown({ entry: base, sessions: [], aiLine: null })
    expect(none.provenance).toBe('none')
    const hist = demoHistory().filter((s) => s.trackId === 'brands-indy')
    const meas = buildBreakdown({ entry: { key: 'demo:brands-indy', sim: 'demo', name: 'Brands Hatch Indy', source: 'scanned', builtinId: 'brands-indy', aliases: [] }, sessions: hist, aiLine: null })
    expect(meas.provenance).toBe('measured')
    expect(meas.you!.laps).toBeGreaterThan(0)
    expect(meas.strategy.length).toBeGreaterThan(2)
    const model = buildBreakdown({ entry: { key: 'acc:brands_hatch', sim: 'acc', name: 'Brands Hatch', source: 'list', builtinId: 'brands-indy', aliases: [] }, sessions: [], aiLine: null })
    expect(model.provenance).toBe('model')
  })
})

describe('videos', () => {
  it('only references real programme weeks and well-formed IDs', () => {
    const titles = new Set(ALL_WEEKS.map((w) => w.title))
    for (const k of Object.keys(videos.weeks)) expect(titles.has(k), k).toBe(true)
    const all = [...Object.values(videos.weeks), ...Object.values(videos.tips), ...Object.values(videos.tracks)].flat() as { id: string }[]
    for (const v of all) expect(v.id).toMatch(/^[A-Za-z0-9_-]{11}$/)
  })
})
