import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Build-ul aterizează direct în wwwroot-ul API-ului: un singur artefact de deployat.
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: '../Burp.Api/wwwroot',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    // În dev, Vite servește UI-ul și trimite API-ul/SignalR către Kestrel — deci fără CORS.
    proxy: {
      '/api': { target: 'http://localhost:5199', changeOrigin: true },
      '/hub': { target: 'http://localhost:5199', changeOrigin: true, ws: true },
      '/health': { target: 'http://localhost:5199', changeOrigin: true },
    },
  },
})
