// Build a delta update between two unpacked Windows app directories.
// Usage:
//   node scripts/build-delta-update.mjs --from <dir> --to <dir> --from-version 1.0.56 --to-version 1.0.57 --out <dir>
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync, copyFileSync, openSync, readSync, closeSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { spawnSync } from 'node:child_process'

function arg(name, fallback = '') {
  const index = process.argv.indexOf(name)
  return index >= 0 ? process.argv[index + 1] : fallback
}

const fromDir = arg('--from')
const toDir = arg('--to')
const fromVersion = arg('--from-version')
const toVersion = arg('--to-version')
const outDir = arg('--out', 'release-artifacts/delta')
const stockAsar = arg('--stock-asar')
const patchAsar = arg('--patch-asar')
const releaseAsar = arg('--release-asar')
const freeroamAsar = arg('--freeroam-asar')
if (!fromDir || !toDir || !fromVersion || !toVersion) {
  console.error('Usage: node scripts/build-delta-update.mjs --from <dir> --to <dir> --from-version <ver> --to-version <ver> --out <dir> [--allow-asar <asar>]')
  process.exit(1)
}

function walk(root, dir = root, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    const stat = statSync(path)
    if (stat.isDirectory()) walk(root, path, out)
    else out.push(relative(root, path).replaceAll('\\', '/'))
  }
  return out
}

async function sha256File(path) {
  const hash = createHash('sha256')
  const stream = createReadStream(path)
  for await (const chunk of stream) hash.update(chunk)
  return hash.digest('hex')
}

function readAsar(path) {
  const fd = openSync(path, 'r')
  const sizeBuf = Buffer.alloc(8)
  readSync(fd, sizeBuf, 0, 8, 0)
  const headerSize = sizeBuf.readUInt32LE(4)
  const headerBuf = Buffer.alloc(headerSize)
  readSync(fd, headerBuf, 0, headerSize, 8)
  closeSync(fd)
  const strSize = headerBuf.readUInt32LE(4)
  const header = JSON.parse(headerBuf.subarray(8, 8 + strSize).toString('utf8'))
  const headerBytes = Buffer.concat([sizeBuf, headerBuf])
  const base = headerBytes.length
  const files = new Map()
  const walkHeader = (node, prefix) => {
    for (const [name, child] of Object.entries(node.files || {})) {
      const rel = prefix ? `${prefix}/${name}` : name
      if (child.files) walkHeader(child, rel)
      else files.set(rel, child)
    }
  }
  walkHeader(header, '')
  return { path, header, headerBytes, base, files }
}

function asarFileBytes(archive, info) {
  if (info.unpacked) return null
  const fd = openSync(archive.path, 'r')
  const bytes = Buffer.alloc(Number(info.size))
  readSync(fd, bytes, 0, bytes.length, archive.base + Number(info.offset))
  closeSync(fd)
  return bytes
}

const fromFiles = new Set(walk(fromDir))
const toFiles = walk(toDir)
const changed = []
for (const file of toFiles) {
  const next = join(toDir, file)
  const prev = join(fromDir, file)
  const nextHash = await sha256File(next)
  if (file === 'resources/app.asar' && existsSync(prev)) {
    const after = readAsar(next)
    const stock = stockAsar && existsSync(stockAsar) ? readAsar(stockAsar) : readAsar(prev)
    const patch = patchAsar && existsSync(patchAsar) ? readAsar(patchAsar) : readAsar(prev)
    const release = releaseAsar && existsSync(releaseAsar) ? readAsar(releaseAsar) : after
    const freeroam = freeroamAsar && existsSync(freeroamAsar) ? readAsar(freeroamAsar) : null
    const hashOf = (archive, rel) => {
      const info = archive.files.get(rel)
      if (!info || info.unpacked) return null
      return createHash('sha256').update(asarFileBytes(archive, info)).digest('hex')
    }
    const allowedFor = (rel) => {
      const hashes = new Set()
      for (const archive of [stock, patch]) {
        const hash = hashOf(archive, rel)
        if (hash) hashes.add(hash)
      }
      return { allowedCurrent: [...hashes], allowAbsent: !hashOf(stock, rel) && !hashOf(patch, rel) }
    }
    const entries = []
    const removals = []
    const releasePaths = new Set([...stock.files.keys(), ...release.files.keys()])
    for (const rel of releasePaths) {
      const stockHash = hashOf(stock, rel)
      const releaseHash = hashOf(release, rel)
      if (stockHash === releaseHash) continue
      if (!releaseHash) {
        removals.push({ path: rel, mode: 'remove', ...allowedFor(rel) })
        continue
      }
      const info = after.files.get(rel) || release.files.get(rel)
      if (!info || info.unpacked) continue
      const source = after.files.has(rel) ? after : release
      const bytes = asarFileBytes(source, source.files.get(rel))
      entries.push({
        path: rel,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        bytes: bytes.length,
        mode: 'replace',
        ...allowedFor(rel),
      })
    }
    if (freeroam) {
      for (const [rel, info] of freeroam.files) {
        if (info.unpacked || stock.files.has(rel) || patch.files.has(rel)) continue
        if (entries.some((entry) => entry.path === rel)) continue
        const source = after.files.has(rel) ? after : freeroam
        const bytes = asarFileBytes(source, source.files.get(rel))
        entries.push({
          path: rel,
          sha256: createHash('sha256').update(bytes).digest('hex'),
          bytes: bytes.length,
          mode: 'addIfAbsent',
          allowedCurrent: [],
          allowAbsent: true,
        })
      }
    }
    if (entries.length || removals.length || (await sha256File(prev)) !== nextHash) {
      changed.push({
        path: file,
        sha256: nextHash,
        bytes: statSync(next).size,
        asarPatch: true,
        headerSha256: createHash('sha256').update(after.headerBytes).digest('hex'),
        entries,
        removals,
      })
    }
    continue
  }
  if (!fromFiles.has(file) || !existsSync(prev) || (await sha256File(prev)) !== nextHash) {
    const row = { path: file, sha256: nextHash, bytes: statSync(next).size }
    if (file === 'Apex Career Sim.exe' && existsSync(prev)) {
      row.allowedCurrent = [...new Set([
        (await sha256File(prev)),
        '576dcf4134c8a331f6a8699533f7029768ae19aee34acfd28f78d484e10a0fcc',
      ])]
    }
    changed.push(row)
  }
}

mkdirSync(outDir, { recursive: true })
const stage = join(outDir, 'stage')
mkdirSync(join(stage, 'payload'), { recursive: true })
for (const file of changed) {
  if (file.asarPatch) {
    const archive = readAsar(join(toDir, file.path))
    const headerDest = join(stage, 'payload', 'resources', 'app.asar.header')
    mkdirSync(dirname(headerDest), { recursive: true })
    writeFileSync(headerDest, archive.headerBytes)
    for (const entry of file.entries) {
      const dest = join(stage, 'payload', 'resources', 'app.asar.d', entry.path)
      mkdirSync(dirname(dest), { recursive: true })
      const source = archive.files.has(entry.path) ? archive : readAsar(freeroamAsar || releaseAsar)
      writeFileSync(dest, asarFileBytes(source, source.files.get(entry.path)))
    }
    continue
  }
  const dest = join(stage, 'payload', file.path)
  mkdirSync(dirname(dest), { recursive: true })
  copyFileSync(join(toDir, file.path), dest)
}
const manifest = {
  fromVersion,
  toVersion,
  fileCount: changed.length,
  files: changed,
}
writeFileSync(join(stage, 'manifest.json'), JSON.stringify(manifest, null, 2))
const zipName = `Apex-Career-Sim-Update-${fromVersion}-to-${toVersion}.zip`
const zipPath = join(outDir, zipName)
// Compress-Archive fails once a payload passes about 2 GB. Windows tar writes a zip Expand-Archive can open.
const packed = process.platform === 'win32'
  ? spawnSync('tar.exe', ['-a', '-c', '-f', zipPath, '-C', stage, 'manifest.json', 'payload'], { stdio: 'inherit' })
  : spawnSync('zip', ['-qr', zipPath, 'manifest.json', 'payload'], { cwd: stage, stdio: 'inherit' })
if (packed.status !== 0 || !existsSync(zipPath)) {
  console.error('Could not write the delta zip.')
  process.exit(packed.status ?? 1)
}
const digest = await sha256File(zipPath)
writeFileSync(join(outDir, `${zipName}.sha256`), `${digest}  ${zipName}\n`)
copyFileSync('scripts/Apply-ApexCareerSimUpdate.ps1', join(outDir, 'Apply-ApexCareerSimUpdate.ps1'))
const updaterHash = await sha256File(join(outDir, 'Apply-ApexCareerSimUpdate.ps1'))
writeFileSync(join(outDir, 'Apply-ApexCareerSimUpdate.ps1.sha256'), `${updaterHash}  Apply-ApexCareerSimUpdate.ps1\n`)
writeFileSync(join(outDir, 'delta-manifest.json'), JSON.stringify({ zipName, digest, updaterHash, fileCount: changed.length, bytes: changed.reduce((n, f) => n + f.bytes, 0) }, null, 2))
const packedBytes = changed.reduce((n, file) => n + (file.asarPatch ? file.entries.reduce((m, entry) => m + entry.bytes, 0) : file.bytes), 0)
console.log(`[delta] ${changed.length} changed files, payload ${packedBytes} bytes, package ${zipName}`)
for (const file of changed) {
  if (file.asarPatch) console.log(`[delta] resources/app.asar patch ${file.entries.length} entries, result ${file.bytes} bytes`)
  else console.log(`[delta] ${file.path} ${file.bytes} bytes`)
}
console.log(`[delta] sha256 ${digest}`)
console.log(`[delta] zip ${statSync(zipPath).size} bytes`)
