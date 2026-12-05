import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const proxy = {
  '/api/auth': {
    target: process.env.BOARDOM_API_TARGET || 'http://localhost:3000',
    changeOrigin: false,
  },
}

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
})
