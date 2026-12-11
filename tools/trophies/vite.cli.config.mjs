// Bundles a Node-only entry (the trophy installer CLI, or a test script) into one self-contained .cjs file.
// ENTRY=src/main/trophies/cli.ts OUT=out/trophy-cli NAME=install-trophies.cjs npx vite build -c tools/trophies/vite.cli.config.mjs
import { resolve } from 'path'
import { defineConfig } from 'vite'
const root = resolve(import.meta.dirname, '..', '..')
export default defineConfig({
  root,
  resolve: { alias: { '@shared': resolve(root, 'src/shared') } },
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: resolve(root, process.env.ENTRY ?? 'src/main/trophies/cli.ts'),
    outDir: resolve(root, process.env.OUT ?? 'out/trophy-cli'), emptyOutDir: true, minify: false, target: 'node22',
    rollupOptions: { output: { format: 'cjs', entryFileNames: process.env.NAME ?? 'install-trophies.cjs', inlineDynamicImports: true } }
  }
})
