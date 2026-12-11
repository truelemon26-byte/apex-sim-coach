import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

const alias = { '@shared': resolve(__dirname, 'src/shared') }

export default defineConfig({
  main: {
    resolve: { alias },
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/main/index.ts'), kokoroWorker: resolve(__dirname, 'src/main/tts/kokoroWorker.ts'), convertWorker: resolve(__dirname, 'src/main/trophies/convertWorker.ts') } } }
  },
  preload: { resolve: { alias } },
  renderer: {
    resolve: { alias: { ...alias, '@': resolve(__dirname, 'src/renderer/src') } },
    plugins: [react()]
  }
})
