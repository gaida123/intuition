import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The browser calls /api/*; Vite forwards it to the Express server in server/index.ts.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    port: 5000,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        xfwd: true,
      },
    },
  },
})
