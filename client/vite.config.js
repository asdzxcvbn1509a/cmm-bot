import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // ส่งต่อ request /api/* ไปยัง Express server (server/index.js)
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
