import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    // FiveM's Release channel ships CEF 103.
    target: 'chrome103',
    outDir: '../build',
    emptyOutDir: true,
    assetsInlineLimit: 0,
  },
})
