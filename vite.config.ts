import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The browser calls /api/*; Vite forwards it to the Express server in server/index.ts.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
})
