#!/usr/bin/env node
// v1.5.34: merge the narrator variant library (src/shared/voice/narratorLines.ts) into lines.json as group "narrator".
// Idempotent: earlier narrator entries are replaced, every other line is left exactly as it is (build-lines.mjs and the
// dialogue-segment lines are untouched). Prints the line count and the character total so the ElevenLabs cost is known BEFORE
// recording. Record only these lines with:
//   node tools/voiceover/generate.mjs --dry-run --only "$(node tools/voiceover/narrator-lines.mjs --ids)"
// Needs Node 22.18+ / 24 (imports the .ts file with Node's built-in type stripping).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const { narratorScript } = await import('../../src/shared/voice/narratorLines.ts')
const file = fileURLToPath(new URL('./lines.json', import.meta.url))
const script = narratorScript()
if (process.argv.includes('--ids')) { process.stdout.write(script.map((l) => l.id).join(',')); process.exit(0) }
const doc = JSON.parse(readFileSync(file, 'utf8'))
const kept = doc.lines.filter((l) => l.group !== 'narrator' && !String(l.id).startsWith('nar.'))
const clash = script.filter((l) => kept.some((k) => k.id === l.id))
if (clash.length) { console.error('Narrator ids clash with existing lines: ' + clash.map((c) => c.id).join(', ')); process.exit(1) }
doc.lines = [...kept, ...script.map((l) => ({ id: l.id, kind: 'tts', group: 'narrator', text: l.text }))]
writeFileSync(file, JSON.stringify(doc, null, 2) + '\n')
console.log('narrator: ' + script.length + ' lines, ' + script.reduce((n, l) => n + l.text.length, 0) + ' characters; lines.json now ' + doc.lines.length + ' lines')
