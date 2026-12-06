import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiTarget = process.env.BOARDOM_API_TARGET || 'http://localhost:3000'
const proxy = {
  '/api/auth': {
    target: apiTarget,
    changeOrigin: false,
  },
  '/socket.io': {
    target: apiTarget,
    changeOrigin: false,
    ws: true,
  },
}

export default defineConfig({
  plugins: [tailwindcss(), react()],
  server: { proxy },
  preview: { proxy },
})
