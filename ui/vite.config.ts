import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiTarget = process.env.BOARDOM_API_TARGET || 'http://localhost:3000'
const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
const productionOrigin = productionHost ? new URL(`https://${productionHost}`).origin : undefined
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
  plugins: [
    tailwindcss(),
    react(),
    {
      name: 'absolute-social-image-urls',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          if (!productionOrigin) return html
          // Vite resolves these image asset placeholders to root-relative URLs after this hook.
          return html.replace(/(<meta (?:property="og:image"|name="twitter:image") content=")/g, `$1${productionOrigin}`)
        },
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        assetFileNames: ({ names }) => names.includes('opengraph.png') ? 'opengraph.png' : 'assets/[name]-[hash][extname]',
      },
    },
  },
  server: { proxy },
  preview: { proxy },
})
