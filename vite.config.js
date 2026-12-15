import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173,
    strictPort: true, // Electron loads exactly :5173; never fall back to another port

  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
