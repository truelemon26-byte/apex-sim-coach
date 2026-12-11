// Command-line installer for the full-detail trophy models (same code as the app's "Install trophy models").
//   node install-trophies.cjs --src "C:\Users\me\Desktop\Asseto\trophy" [--src <more>] [--dest <dir>] [--only a,b] [--verify] [--report file.json]
// Never opens anything that isn't a known Meshy trophy/award/figure download.
import { promises as fs } from 'fs'
import { join } from 'path'
import { convertFbxToGlb } from './fbxToGlb'
import { installTrophyModels, scanTrophyFolders, trophyFolderCandidates, trophyStatus, verifyInstalled, readManifest } from './installer'

async function main() {
  const a = process.argv.slice(2)
  const get = (k: string) => a.flatMap((x, i) => (x === k && a[i + 1] ? [a[i + 1]!] : []))
  const appData = process.env.APPDATA ?? join(process.env.HOME ?? '.', '.config')
  const dest = get('--dest')[0] ?? join(appData, 'Apex Sim Coach', 'trophies')
  const desktop = join(process.env.USERPROFILE ?? process.env.HOME ?? '.', 'Desktop')
  const folders = get('--src').length ? get('--src') : trophyFolderCandidates(desktop)
  const only = get('--only')[0]?.split(',')
  if (a.includes('--verify')) {
    const v = await verifyInstalled(dest, { onProgress: (p) => console.log(p.message) })
    console.log(v.ok ? `Verified ${v.checked} models by SHA-256: all match.` : `Problems: ${JSON.stringify(v.problems, null, 1)}`)
    process.exit(v.ok ? 0 : 1)
  }
  const scan = await scanTrophyFolders(folders, dest)
  console.log(`Folders read: ${scan.folders.join(' ; ') || '(none found)'}`)
  console.log(`Found ${scan.items.length} model downloads (${(scan.totalBytes / 1e9).toFixed(2)} GB); skipped duplicates: ${scan.duplicatesSkipped.join(', ') || 'none'}; no download for: ${scan.missing.join(', ') || 'none'}`)
  const items = scan.items.filter((i) => (only ? only.includes(i.file) : true) && (a.includes('--force') || i.state !== 'installed'))
  console.log(`Installing ${items.length} into ${dest}`)
  const res = await installTrophyModels(items, { destDir: dest, convert: (i, step) => convertFbxToGlb(i, step), onProgress: (p) => { if (p.phase !== 'scan') console.log(`[${p.index}/${p.total}] ${p.message}`) } })
  const m = await readManifest(dest)
  const st = await trophyStatus(dest)
  console.log(`Installed: ${res.installed.length}; errors: ${res.errors.length}; models on disk: ${Object.keys(st.installed).length}`)
  for (const e of res.errors) console.log(`  ERROR ${e.file}: ${e.message}`)
  const rep = a.indexOf('--report'); if (rep >= 0) await fs.writeFile(a[rep + 1]!, JSON.stringify({ dest, result: res, models: m.models }, null, 1))
  process.exit(res.errors.length ? 1 : 0)
}
main().catch((e) => { console.error(e); process.exit(1) })
