
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/api/jarvis': 'http://127.0.0.1:8091',
      '/api': {
        target: 'http://127.0.0.1:8087', ws: true,
        changeOrigin: false,
      },
      '/healthz': {
        target: 'http://127.0.0.1:8087', ws: true,
        changeOrigin: false,
      },
    },
  },
})
