// Fails the build when a narration key the app plays has no bundled recording and no recorded fallback.
// Does not call ElevenLabs. Lists keys that still need a dedicated recording.
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const VOICE = 'WrjxnKxK0m1uiaH0uteU'
const dir = join(ROOT, 'resources/voiceover', VOICE)
const files = new Set(readdirSync(dir).filter((f) => f.endsWith('.mp3')).map((f) => f.slice(0, -4)))
const lines = JSON.parse(readFileSync(join(ROOT, 'tools/voiceover/lines.json'), 'utf8')).lines
const names = JSON.parse(readFileSync(join(ROOT, 'tools/voiceover/names.json'), 'utf8')).lines
const manifest = JSON.parse(readFileSync(join(ROOT, 'resources/voiceover/manifest.json'), 'utf8'))

const fallbackSrc = readFileSync(join(ROOT, 'src/shared/voice/voiceover.ts'), 'utf8')
const fallback = {}
for (const m of fallbackSrc.matchAll(/'(career\.tab\.[a-z]+)':\s*'([^']+)'/g)) fallback[m[1]] = m[2]

const missing = []
const check = (id, label) => {
  if (files.has(id)) return
  const fb = fallback[id]
  if (fb && files.has(fb)) return
  missing.push(`${label}: ${id}`)
}

for (const line of lines) check(line.id, 'script')
for (const line of names) check(line.id, 'name')
for (const [rel, clip] of Object.entries(manifest.clips ?? {})) {
  if (!existsSync(join(ROOT, 'resources/voiceover', rel))) missing.push(`manifest file missing: ${rel}`)
  if (clip?.id && !files.has(clip.id) && !rel.startsWith('sfx/')) missing.push(`manifest id missing: ${clip.id}`)
}

const tabs = ['hub', 'story', 'dealer', 'garage', 'driver', 'helmets', 'licences', 'calendar', 'season', 'weekend', 'freeroam', 'rivals', 'feed', 'press', 'cup', 'trophyroom', 'collectibles', 'trophies', 'team', 'ledger', 'mods', 'halloffame', 'saves', 'tryout', 'about']
for (const tab of tabs) check(`career.tab.${tab}`, 'career tab')
for (const id of ['career.entry', 'career.start', 'weekend.prerace', 'tryout.intro']) check(id, 'career screen')

const narrator = readFileSync(join(ROOT, 'src/shared/voice/narratorLines.ts'), 'utf8')
const moments = [...narrator.matchAll(/^\s+'([a-z0-9.]+)':\s*\[/gm)].map((m) => m[1])
for (const moment of moments) {
  const block = narrator.split(`'${moment}':`)[1]?.split(/\n  '/)[0] ?? ''
  const count = [...block.matchAll(/^\s+'/gm)].length
  for (let i = 1; i <= count; i++) check(`nar.${moment}.${String(i).padStart(2, '0')}`, 'narrator')
}

if (missing.length) {
  console.error('[narration] missing recordings:\n' + missing.join('\n'))
  process.exit(1)
}

const unrecorded = Object.keys(fallback).filter((id) => !files.has(id))
console.log(`[narration] ${files.size} clips on disk. Script, names, narrator and career screens resolve to a recording.`)
if (unrecorded.length) console.log('[narration] dedicated recordings still to make:\n' + unrecorded.map((id) => `  ${id} -> ${fallback[id]}`).join('\n'))
