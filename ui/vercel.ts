const apiBaseUrl = process.env.API_BASE_URL?.trim()
if (!apiBaseUrl) {
  throw new Error('API_BASE_URL is required for the Vercel API rewrite.')
}

const api = new URL(apiBaseUrl)
if (api.protocol !== 'https:' || api.username || api.password || api.pathname !== '/' || api.search || api.hash) {
  throw new Error('API_BASE_URL must be the HTTPS origin of the backend.')
}

export const config = {
  git: { deploymentEnabled: { master: false } },
  rewrites: [
    { source: '/api/:path*', destination: `${api.origin}/api/:path*` },
    { source: '/(.*)', destination: '/index.html' },
  ],
}
