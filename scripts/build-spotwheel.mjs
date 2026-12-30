import { copyFileSync, mkdirSync } from 'fs'
import { execFileSync } from 'child_process'
import { join } from 'path'

const root = join(import.meta.dirname, '..')
const outDir = join(root, 'release-artifacts', 'spotwheel')
mkdirSync(outDir, { recursive: true })
const exe = join(outDir, 'SpotWheel.exe')
execFileSync('x86_64-w64-mingw32-g++', [
  '-O2', '-municode', '-mwindows', '-static', '-static-libgcc', '-static-libstdc++',
  join(root, 'spotwheel', 'SpotWheel.cpp'),
  '-ldinput8', '-ldxguid', '-lole32', '-luuid', '-lshell32', '-luser32',
  '-o', exe
], { stdio: 'inherit' })
copyFileSync(join(root, 'resources', 'spotify-watch.ps1'), join(outDir, 'spotify-watch.ps1'))
const nsi = join(outDir, 'spotwheel.nsi')
const { writeFileSync } = await import('fs')
writeFileSync(nsi, `Name "SpotWheel"
OutFile "${join(outDir, 'SpotWheel-Setup.exe')}"
InstallDir "$PROGRAMFILES64\\SpotWheel"
RequestExecutionLevel user
Page directory
Page instfiles
Section
  SetOutPath "$INSTDIR"
  File "${exe}"
  File "${join(outDir, 'spotify-watch.ps1')}"
  CreateShortCut "$SMPROGRAMS\\SpotWheel.lnk" "$INSTDIR\\SpotWheel.exe"
SectionEnd
`)
execFileSync('makensis', [nsi], { stdio: 'inherit' })
console.log('SpotWheel built', exe)
