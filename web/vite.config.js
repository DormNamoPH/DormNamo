import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // In development the page runs on Vite (5173) and the API on Hono (8787).
    // The proxy sends /api requests to Hono, so the page can fetch("/api/listings")
    // exactly as it will in production, when Hono serves both.
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
})
