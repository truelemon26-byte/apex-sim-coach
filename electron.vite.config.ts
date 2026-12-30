import { cpSync, mkdirSync } from 'fs'
import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

const alias = { '@shared': resolve(__dirname, 'src/shared') }

export default defineConfig({
  main: {
    resolve: { alias },
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/main/index.ts'), kokoroWorker: resolve(__dirname, 'src/main/tts/kokoroWorker.ts'), convertWorker: resolve(__dirname, 'src/main/trophies/convertWorker.ts') } } },
    plugins: [{
      name: 'copy-alloy-kn5',
      closeBundle() {
        const from = resolve(__dirname, 'src/main/assets/alloys-kn5')
        const to = resolve(__dirname, 'out/main/assets/alloys-kn5')
        mkdirSync(to, { recursive: true })
        cpSync(from, to, { recursive: true })
      }
    }]
  },
  // v1.5.38: the cold-start intro splash has its own small preload and page
  preload: { resolve: { alias }, build: { rollupOptions: { input: { index: resolve(__dirname, 'src/preload/index.ts'), splash: resolve(__dirname, 'src/preload/splash.ts') } } } },
  renderer: {
    resolve: { alias: { ...alias, '@': resolve(__dirname, 'src/renderer/src') } },
    plugins: [react()],
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/renderer/index.html'), splash: resolve(__dirname, 'src/renderer/splash.html') } } }
  }
})
