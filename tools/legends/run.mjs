// Bundles the TypeScript build steps with rolldown (ships with Vite) and runs them under Node.
import { build } from 'rolldown'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join } from 'node:path'
const here = dirname(fileURLToPath(import.meta.url))
const step = process.argv[2] || 'all'
const out = join(here, 'run-bundle.cjs')
await build({ input: join(here, 'main.ts'), platform: 'node', logLevel: 'silent', transform: { define: { __dirname: JSON.stringify(here) } }, output: { file: out, format: 'cjs' } })
const m = await import(pathToFileURL(out).href)
await (m.default?.main ?? m.main)(step, process.argv.slice(3))
