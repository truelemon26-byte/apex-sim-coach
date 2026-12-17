// v1.5.2 pre-recorded ElevenLabs narration + sound effects: the script, the generator's cache/budget rules, the
// recorded bundle, and the event mapping. Nothing here calls ElevenLabs.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { NAME_DB, nameClipIds } from '../src/shared/voice/names'
import { CUE_TO_SFX, type SfxId, DEFAULT_VOICE_ID, DEFAULT_VOICEOVER, careerScreenClip, celebrationAnnouncement, enqueueAnnouncement, positionClips, simBusy, sponsorIdFromTitle, toastClip, tryoutResultClip, voiceoverSettings } from '../src/shared/voice/voiceover'
import { TUTORIAL_STEPS } from '../src/renderer/src/components/career/tutorialSteps'
import { SPONSORS, TRYOUT_SPONSOR_TIERS } from '../src/shared/career'
// @ts-expect-error plain ESM build script
import { hashOf, parseArgs, pending, plan, withinBudget } from '../tools/voiceover/generate.mjs'

const ROOT = join(__dirname, '..')
const lines = JSON.parse(readFileSync(join(ROOT, 'tools/voiceover/lines.json'), 'utf8'))
const manifest = JSON.parse(readFileSync(join(ROOT, 'resources/voiceover/manifest.json'), 'utf8'))
const ids = new Set<string>(lines.lines.map((l: { id: string }) => l.id))
const src = (p: string) => readFileSync(join(ROOT, p), 'utf8')
const CAREER_TABS = ['hub', 'dealer', 'garage', 'driver', 'helmets', 'licences', 'season', 'weekend', 'rivals', 'trophies', 'team', 'ledger', 'saves', 'tryout', 'about']

describe('narration script', () => {
  it('stays well inside the budget and is written in British English', () => {
    // v1.5.34: the narrator variants are a separate budget (≤ 28,000 characters); the rest stays under the original 60,000
    const len = (g: boolean) => lines.lines.filter((l: { group?: string }) => (l.group === 'narrator') === g).reduce((n: number, l: { text: string }) => n + l.text.length, 0)
    expect(len(false)).toBeLessThan(60000)
    expect(len(true)).toBeGreaterThan(0)
    expect(len(true)).toBeLessThanOrEqual(28000)
    const all = lines.lines.map((l: { text: string }) => l.text).join(' ')
    for (const us of [/\bcolor\b/i, /\bfavorite\b/i, /\bcheckered\b/i, /\btire\b/i, /\bcenter\b/i]) expect(all).not.toMatch(us)
    expect(all).toMatch(/Chequered/)
  })
  it('defaults to the requested voice and a v2 multilingual model at 44.1 kHz / 128 kbps', () => {
    expect(lines.defaults.voice).toBe('WrjxnKxK0m1uiaH0uteU')
    expect(DEFAULT_VOICE_ID).toBe('WrjxnKxK0m1uiaH0uteU')
    expect(lines.defaults.model).toBe('eleven_multilingual_v2')
    expect(lines.defaults.output_format).toBe('mp3_44100_128')
    expect(lines.defaults.settings.stability).toBeGreaterThanOrEqual(0.5)
  })
  it('covers every career tab, tutorial step, try-out band, sponsor and P1–P20', () => {
    for (const t of CAREER_TABS) expect(ids.has(`career.tab.${t}`), t).toBe(true)
    for (const s of TUTORIAL_STEPS) expect(ids.has(`tutorial.${s.id}`), s.id).toBe(true)
    for (const b of Object.keys(TRYOUT_SPONSOR_TIERS)) expect(ids.has(tryoutResultClip(b)), b).toBe(true)
    // v1.5.36: the original four sponsors have their own recorded line; newer sponsors use the recorded generic "sponsor.signed" clip (no new recordings)
    for (const sp of SPONSORS) for (const c of celebrationAnnouncement({ kind: 'sponsor', title: sp.name, sponsorId: sp.id }).clips) expect(ids.has(c), sp.id).toBe(true)
    for (const id of ['gridlock', 'brakeline', 'kerbside', 'dustdevil']) expect(ids.has(`sponsor.${id}`), id).toBe(true)
    for (let i = 1; i <= 20; i++) expect(ids.has(`pos.${i}`)).toBe(true)
    for (const r of ['dashboard', 'profile', 'live', 'sessions', 'analysis', 'coach', 'programme', 'tracks', 'tips', 'garage', 'goals', 'legends', 'career', 'challenges', 'mechanics', 'settings']) expect(ids.has(`nav.${r}`), r).toBe(true)
  })
  it('only names sponsors that exist in the catalogue', () => {
    expect(lines.lines.find((l: { id: string }) => l.id === 'sponsor.gridlock').text).toContain('Gridlock Insurance')
    expect(lines.lines.find((l: { id: string }) => l.id === 'sponsor.brakeline').text).toContain('Brakeline Pads')
    expect(lines.lines.find((l: { id: string }) => l.id === 'sponsor.kerbside').text).toContain('Kerbside Coffee')
  })
  it('never generates sound effects: no effect entries or prompts in the script or generator', () => {
    expect(lines.sfx).toBeUndefined()
    expect(lines.defaults.sfx).toBeUndefined()
    expect(src('tools/voiceover/generate.mjs')).not.toMatch(/sound-generation/)
    expect(src('tools/voiceover/build-lines.mjs')).not.toMatch(/sound-generation/)
    const sfxDir = join(ROOT, 'resources/voiceover/sfx')
    const gen = existsSync(sfxDir) ? readdirSync(sfxDir).filter((f) => /\.(mp3|wav|ogg)$/.test(f)) : []
    for (const f of gen) expect(Object.values(manifest.clips).some((c: any) => c.kind === 'sfx'), `${f} must not be a generated clip`).toBe(false)
  })
})

describe('generator (cache, dry run, budget)', () => {
  const m = { defaults: lines.defaults, lines: [{ id: 'a', text: 'Hello.' }, { id: 'b', text: 'World, again.' }] }
  it('hashes text + voice + model + settings, so only changes re-record', () => {
    const [a] = plan(m)
    expect(plan({ ...m, lines: [{ id: 'a', text: 'Hello.' }] })[0].hash).toBe(a.hash)
    expect(plan({ ...m, lines: [{ id: 'a', text: 'Hello!' }] })[0].hash).not.toBe(a.hash)
    expect(plan(m, { voice: 'other' })[0].hash).not.toBe(a.hash)
    expect(plan({ ...m, lines: [{ id: 'a', text: 'Hello.', settings: { stability: 0.2 } }] })[0].hash).not.toBe(a.hash)
    expect(plan(m, { voice: 'other' })[0].rel).toBe('other/a.mp3')
    expect(hashOf({ x: 1, y: 2 })).toBe(hashOf({ y: 2, x: 1 }))
  })
  it('skips clips whose hash matches and whose file exists', () => {
    const jobs = plan(lines)
    const recorded = jobs.filter((j: { rel: string }) => manifest.clips[j.rel])
    expect(pending(recorded, manifest, join(ROOT, 'resources/voiceover'))).toEqual([])
    expect(pending(jobs, { clips: {} }, join(ROOT, 'resources/voiceover')).length).toBe(jobs.length)
  })
  it('stops at the budget and plans voice lines only', () => {
    const jobs = plan(m)
    expect(jobs.map((j: { cost: number }) => j.cost)).toEqual([6, 13])
    expect(withinBudget(jobs, 13)).toMatchObject({ total: 6, skipped: 1 })
    expect(parseArgs(['--dry-run', '--budget', '100'])).toMatchObject({ dryRun: true, budget: 100, hardCap: 90000 })
  })
})

describe('name clips', () => {
  const dir = join(ROOT, 'resources/voiceover')
  const names = JSON.parse(readFileSync(join(ROOT, 'tools/voiceover/names.json'), 'utf8'))
  it('dry-run of the full script, including every database name, has nothing left to record', () => {
    const combined = { ...lines, lines: [...lines.lines, ...names.lines] }
    const jobs = plan(combined)
    const todo = pending(jobs, manifest, dir)
    expect(names.lines).toHaveLength(NAME_DB.length)
    expect(todo.some((j: { id: string }) => j.id.startsWith('name.'))).toBe(false)
    expect(jobs.filter((j: { id: string }) => j.id.startsWith('name.')).length).toBe(NAME_DB.length)
  })
  it('plays a name clip for the written name and the spoken form before Kokoro', () => {
    const voice = src('src/renderer/src/lib/voice.ts')
    const synth = voice.slice(voice.indexOf('function synth'), voice.indexOf('function next'))
    expect(synth.indexOf('recordedNameUrl')).toBeGreaterThan(-1)
    expect(synth.indexOf('recordedNameUrl')).toBeLessThan(synth.indexOf("engine: 'kokoro'"))
    const ids = nameClipIds()
    const bySay = new Map<string, string>()
    for (const e of NAME_DB) {
      const id = ids.get(e.name)
      expect(id, e.name).toBeTruthy()
      const rel = `${DEFAULT_VOICE_ID}/${id}.mp3`
      expect(manifest.clips[rel]?.text, e.name).toBe(e.say)
      const file = join(dir, rel)
      expect(existsSync(file), rel).toBe(true)
      const buf = readFileSync(file)
      expect(buf.length, rel).toBeGreaterThan(1000)
      expect(buf[0] === 0x49 || buf[0] === 0xff, rel).toBe(true)
      bySay.set(e.say.toLowerCase(), rel)
    }
    // The runtime looks the clip up by the written name or the spoken form, then by voiceId/id.mp3.
    const liam = NAME_DB.find((e) => e.name === 'Liam')!
    expect(bySay.get(liam.say.toLowerCase())).toBe(`${DEFAULT_VOICE_ID}/${ids.get('Liam')}.mp3`)
    expect(ids.get('Siân')).not.toBe(ids.get('Sian'))
    expect(existsSync(join(dir, `${DEFAULT_VOICE_ID}/${ids.get('Siân')}.mp3`))).toBe(true)
    expect(existsSync(join(dir, `${DEFAULT_VOICE_ID}/${ids.get('Sian')}.mp3`))).toBe(true)
  })
})

describe('recorded bundle', () => {
  const dir = join(ROOT, 'resources/voiceover')
  it('every scripted line and effect is recorded, current, and on disk', () => {
    const jobs = plan(lines)
    const todo = new Set(pending(jobs, manifest, dir).map((j: { id: string }) => j.id))
    for (const j of jobs) {
      if (!manifest.clips[j.rel]) { expect(todo.has(j.id), j.id).toBe(true); continue }
      expect(manifest.clips[j.rel]?.hash, j.rel).toBe(j.hash)
      expect(existsSync(join(dir, j.rel)), j.rel).toBe(true)
      expect(statSync(join(dir, j.rel)).size).toBeGreaterThan(1000)
    }
    expect(manifest.credit).toMatch(/ElevenLabs/)
  })
  it('never contains an API key', () => {
    const files = [join(dir, 'manifest.json'), join(ROOT, 'tools/voiceover/lines.json'), join(ROOT, 'tools/voiceover/generate.mjs'), join(ROOT, 'docs/VOICEOVER.md')]
    for (const f of files) if (existsSync(f)) expect(readFileSync(f, 'utf8')).not.toMatch(/sk_[0-9a-f]{20,}/)
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]))
    for (const f of walk(join(ROOT, 'src'))) if (/\.(ts|tsx|json)$/.test(f)) expect(readFileSync(f, 'utf8'), f).not.toMatch(/sk_[0-9a-f]{20,}|api\.elevenlabs\.io/)
  })
})

describe('settings placement', () => {
  it('audio options live in Settings only, never on career screens', () => {
    expect(src('src/renderer/src/pages/Settings.tsx')).toContain('<VoiceoverCard')
    const careerDir = join(ROOT, 'src/renderer/src/pages/career')
    for (const f of readdirSync(careerDir)) expect(readFileSync(join(careerDir, f), 'utf8'), f).not.toMatch(/VoiceoverCard|voiceover: \{/)
    expect(src('src/renderer/src/pages/Career.tsx')).not.toContain('VoiceoverCard')
  })
})

describe('event mapping', () => {
  it('settings default on with the requested voice; values are clamped', () => {
    expect(voiceoverSettings({})).toEqual(DEFAULT_VOICEOVER)
    expect(voiceoverSettings({ voiceover: { volume: 3, sfxVolume: -1, voiceId: '  ' } })).toMatchObject({ volume: 1, sfxVolume: 0, voiceId: DEFAULT_VOICE_ID })
    expect(DEFAULT_VOICEOVER).toMatchObject({ enabled: true, sfx: true, subtitles: true })
  })
  it('screens: entry, start, try-out gate, tabs, pre-race', () => {
    expect(careerScreenClip({ entry: true, gated: false, tryoutPending: false, tab: 'hub' })).toBe('career.entry')
    expect(careerScreenClip({ entry: false, gated: true, tryoutPending: false, tab: 'hub' })).toBe('career.start')
    expect(careerScreenClip({ entry: false, gated: true, tryoutPending: true, tab: 'hub' })).toBe('tryout.intro')
    expect(careerScreenClip({ entry: false, gated: false, tryoutPending: false, tab: 'weekend', activeRound: true })).toBe('weekend.prerace')
    expect(careerScreenClip({ entry: false, gated: false, tryoutPending: false, tab: 'ledger' })).toBe('career.tab.ledger')
    for (const t of CAREER_TABS) expect(ids.has(careerScreenClip({ entry: false, gated: false, tryoutPending: false, tab: t }))).toBe(true)
  })
  it('results use the position fragments; a win gets the fanfare', () => {
    expect(positionClips('frag.finished', 7)).toEqual(['frag.finished', 'pos.7'])
    expect(positionClips('frag.finished', 24)).toEqual([])
    expect(celebrationAnnouncement({ kind: 'podium', position: 1 })).toEqual({ clips: ['frag.finished', 'pos.1', 'race.win'], sfx: 'sfx.win' })
    expect(celebrationAnnouncement({ kind: 'podium', position: 3 }).sfx).toBe('sfx.podium')
    expect(celebrationAnnouncement({ kind: 'result', position: 6 }, { grid: 9 }).sfx).toBe('sfx.posgain')
    expect(celebrationAnnouncement({ kind: 'result', position: 12 }, { grid: 9 })).toEqual({ clips: ['frag.finished', 'pos.12', 'race.result'], sfx: 'sfx.poslose' })
    expect(celebrationAnnouncement({ kind: 'sponsor', title: 'Brakeline Pads signed' }).clips).toEqual(['sponsor.brakeline'])
    expect(celebrationAnnouncement({ kind: 'licence', title: 'x' }).sfx).toBe('sfx.levelup')
    expect(sponsorIdFromTitle('Gridlock Insurance signed')).toBe('gridlock')
    for (const k of ['podium', 'result', 'season', 'garage', 'car', 'purchase', 'livery', 'licence', 'sponsor']) for (const c of celebrationAnnouncement({ kind: k, position: 2 }).clips) expect(ids.has(c), c).toBe(true)
    for (const v of Object.values(CUE_TO_SFX)) if (v) expect(v).toMatch(/^sfx\./)
  })
  it('toast wording the mapping relies on is still what the app shows', () => {
    expect(src('src/renderer/src/lib/slots.ts')).toMatch(/`Saved to slot \$\{m\.index\}/)
    expect(src('src/renderer/src/lib/slots.ts')).toContain("'Save loaded.'")
    expect(src('src/renderer/src/lib/slots.ts')).toContain("'Save deleted.")
    expect(src('src/renderer/src/pages/career/Hub.tsx')).toContain('`Rookie loan of ')
    expect(src('src/renderer/src/pages/career/Hub.tsx')).toContain("'Sponsor bailout received.'")
    expect(src('src/renderer/src/lib/career.ts')).toContain("'Entered — costs paid. Check the briefing.'")
    expect(src('src/renderer/src/lib/career.ts')).toContain("'Benchmark recorded. See the results")
    expect(toastClip('Saved to slot 2: Liam')).toBe('save.done')
    expect(toastClip('Rookie loan of 5,000 AC¢ paid in.')).toBe('event.loan')
    expect(toastClip('AC closed but no benchmark was recorded.')).toBe('bench.none')
    expect(toastClip('Something else')).toBeNull()
  })
  it('stays quiet while AC runs and keeps the queue short and unique', () => {
    expect(simBusy({ acLaunch: { tagId: 'x' }, lastFrameAt: 0, now: 1 })).toBe(true)
    expect(simBusy({ acLaunch: null, lastFrameAt: 10_000, now: 12_000 })).toBe(true)
    expect(simBusy({ acLaunch: null, lastFrameAt: 10_000, now: 20_000 })).toBe(false)
    let q: { key: string }[] = []
    for (const k of ['a', 'b', 'a', 'c', 'd', 'e', 'f', 'g', 'h']) q = enqueueAnnouncement(q, { key: k })
    expect(q.map((x) => x.key)).toEqual(['c', 'd', 'e', 'f', 'g', 'h'])
  })
})

describe('sound-effect slots (Liam supplies the files)', () => {
  const SLOTS: SfxId[] = ['sfx.win', 'sfx.podium', 'sfx.trophy', 'sfx.championship', 'sfx.sponsor', 'sfx.purchase', 'sfx.levelup', 'sfx.posgain', 'sfx.poslose', 'sfx.tryout', 'sfx.invite', 'sfx.confirm', 'sfx.back', 'sfx.lightsout']
  it('documents every slot id and lets it fall back silently', () => {
    const doc = src('docs/VOICEOVER.md')
    for (const s of SLOTS) expect(doc, s).toContain(`\`${s}\``)
    expect(doc).toMatch(/any audio format/i)
    expect(doc).not.toMatch(/sound effects generated with ElevenLabs|sound-effects API/i)
  })
})
