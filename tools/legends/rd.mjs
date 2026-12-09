import { build } from 'rolldown'
import { pathToFileURL } from 'node:url'
const [inp] = process.argv.slice(2)
await build({ input: inp, platform: 'node', logLevel: 'silent', output: { file: '/tmp/rd-out.cjs', format: 'cjs' } })
await import(pathToFileURL('/tmp/rd-out.cjs').href)
