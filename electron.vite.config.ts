import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'

const alias = { '@shared': resolve(__dirname, 'src/shared') }

export default defineConfig({
  main: {
    resolve: { alias },
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/main/index.ts'), kokoroWorker: resolve(__dirname, 'src/main/tts/kokoroWorker.ts'), convertWorker: resolve(__dirname, 'src/main/trophies/convertWorker.ts') } } }
  },
  // v1.5.38: the cold-start intro splash has its own small preload and page
  preload: { resolve: { alias }, build: { rollupOptions: { input: { index: resolve(__dirname, 'src/preload/index.ts'), splash: resolve(__dirname, 'src/preload/splash.ts') } } } },
  renderer: {
    resolve: { alias: { ...alias, '@': resolve(__dirname, 'src/renderer/src') } },
    plugins: [react()],
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/renderer/index.html'), splash: resolve(__dirname, 'src/renderer/splash.html') } } }
  }
})
