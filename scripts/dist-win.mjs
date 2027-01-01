// Builds the Windows NSIS installer on Windows or Linux.
// The payload is over 2 GiB, so NSISBI is required. ELECTRON_BUILDER_NSIS_DIR must be the NSISBI bundle root.
import { spawnSync } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'

function run(command, args, env = {}) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    env: { ...process.env, ...env },
    shell: process.platform === 'win32',
  })
  if (result.status !== 0) process.exit(result.status ?? 1)
}

run(process.execPath, ['scripts/check-narration.mjs'])
run(process.execPath, ['scripts/ensure-sharp-stub.mjs'])
run(process.execPath, ['scripts/ensure-win-natives.mjs'])
run(process.execPath, ['scripts/ensure-nsisbi.mjs'])
run(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['electron-vite', 'build'])
const nsisDir = join(homedir(), '.cache', 'apex-nsisbi', 'bundle')
run(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['electron-builder', '--win', 'nsis', '--x64', '--publish', 'never'], {
  ELECTRON_BUILDER_NSIS_DIR: nsisDir,
})
run(process.execPath, ['scripts/verify-win-build.mjs'])
