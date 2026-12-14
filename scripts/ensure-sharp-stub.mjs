// transformers.js lists sharp for image work. Apex only uses it for TTS, so the native
// module is replaced by stubs/sharp. npm's file: override resolves relative to the
// dependent package and leaves a dangling link. Put the stub where that link points.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const stub = join(root, 'stubs/sharp')
const dest = join(root, 'node_modules/@huggingface/transformers/stubs/sharp')
if (!existsSync(join(stub, 'package.json'))) {
  console.error('[sharp-stub] stubs/sharp is missing')
  process.exit(1)
}
rmSync(dest, { recursive: true, force: true })
mkdirSync(join(dest, '..'), { recursive: true })
cpSync(stub, dest, { recursive: true })
console.log('[sharp-stub] installed stubs/sharp into transformers stubs')
