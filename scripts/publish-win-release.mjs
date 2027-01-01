// Publish the Windows installer to a GitHub release.
// GitHub rejects a release asset of 2 GiB or more. Earlier Drive releases split the installer
// into 1900 MiB parts and attached the full-file SHA-256 plus a parts checksum file.
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { basename, join } from 'node:path'
import { pipeline } from 'node:stream/promises'

const LIMIT = 2 * 1024 * 1024 * 1024
const PART = 1900 * 1024 * 1024
const outDir = 'release-artifacts'
const stageDir = join(outDir, 'release-upload')

async function sha256File(path) {
  const hash = createHash('sha256')
  const stream = createReadStream(path)
  for await (const chunk of stream) hash.update(chunk)
  return hash.digest('hex')
}

function run(command, args) {
  // Do not use a shell. Windows would split the release title on spaces, and the notes contain backticks.
  const result = spawnSync(command, args, { stdio: 'inherit', shell: false })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

const exeName = readdirSync(outDir).find((name) => name.endsWith('-Setup.exe'))
if (!exeName) {
  console.error('[release] no *-Setup.exe in release-artifacts')
  process.exit(1)
}
const exePath = join(outDir, exeName)
const size = statSync(exePath).size
const digest = await sha256File(exePath)
mkdirSync(stageDir, { recursive: true })
writeFileSync(join(stageDir, `${exeName}.sha256`), `${digest}  ${exeName}\n`)

const uploads = [join(stageDir, `${exeName}.sha256`)]
if (size < LIMIT) {
  uploads.unshift(exePath)
  console.log(`[release] ${exeName} is ${size} bytes, under the 2 GiB asset limit`)
} else {
  const partLines = []
  let offset = 0
  let index = 0
  while (offset < size) {
    const length = Math.min(PART, size - offset)
    const partName = `${exeName}.part${String(index).padStart(2, '0')}`
    const partPath = join(stageDir, partName)
    await pipeline(
      createReadStream(exePath, { start: offset, end: offset + length - 1 }),
      createWriteStream(partPath),
    )
    if (statSync(partPath).size >= LIMIT) {
      console.error(`[release] ${partName} is not under 2 GiB`)
      process.exit(1)
    }
    partLines.push(`${await sha256File(partPath)}  ${partName}`)
    uploads.push(partPath)
    offset += length
    index += 1
  }
  writeFileSync(join(stageDir, `${exeName}.parts.sha256`), `${partLines.join('\n')}\n`)
  uploads.push(join(stageDir, `${exeName}.parts.sha256`))
  console.log(`[release] ${exeName} is ${size} bytes, split into ${index} parts of at most ${PART} bytes`)
}

const tag = process.env.RELEASE_TAG || ''
const publish = process.env.PUBLISH_RELEASE === '1'
writeFileSync(
  join(stageDir, 'release-manifest.json'),
  JSON.stringify({ exeName, size, digest, uploads: uploads.map((path) => basename(path)), tag, publish }, null, 2),
)

if (!publish) {
  console.log('[release] publish skipped; staged files are in ' + stageDir)
  process.exit(0)
}
if (!/^v/.test(tag)) {
  console.error('[release] RELEASE_TAG must be a v* tag')
  process.exit(1)
}

const version = JSON.parse(readFileSync('package.json', 'utf8')).version
const expected = `Apex-Career-Sim-Drive-${version}-drive-22-Setup.exe`
if (exeName !== expected) {
  console.error(`[release] installer is ${exeName}, expected ${expected}`)
  process.exit(1)
}
if (tag !== `v${version}-drive-22`) {
  console.error(`[release] tag ${tag} does not match installer ${exeName}`)
  process.exit(1)
}

const partNames = uploads.filter((path) => path.includes('.part') && !path.endsWith('.parts.sha256')).map((path) => basename(path)).sort()
const joinLines = size >= LIMIT
  ? [
      `The installer is ${size} bytes, which is over GitHub's 2 GiB release-asset limit, so it is published as parts. Join them before running:`,
      '',
      '```',
      `cat ${partNames.join(' ')} > ${exeName}`,
      '```',
      '',
      'On Windows:',
      '',
      '```',
      `cmd /c copy /b ${partNames.join('+')} ${exeName}`,
      '```',
      '',
    ]
  : [`Installer: ${exeName}`, '']

const notes = [
  `Drive-22 Windows installer for ${version}.`,
  '',
  ...joinLines,
  `Installer: ${exeName}`,
  `Size: ${size} bytes`,
  `SHA-256: ${digest}`,
  `Built from: ${process.env.GITHUB_SHA || 'unknown'}`,
  '',
  'The build is unsigned unless a signing key is configured on the runner.',
].join('\n')

const notesPath = join(stageDir, 'release-notes.md')
writeFileSync(notesPath, notes)
const existing = spawnSync('gh', ['release', 'view', tag], { stdio: 'ignore', shell: false })
if (existing.status === 0) {
  run('gh', ['release', 'upload', tag, ...uploads, '--clobber'])
} else {
  run('gh', ['release', 'create', tag, ...uploads, '--title', `Apex Career Sim ${tag}`, '--notes-file', notesPath])
}
