export const config = {
  git: { deploymentEnabled: { master: false } },
  routes: [
    { src: '^/.*$', headers: { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' }, continue: true },
    { src: '^/invite/([a-z-]+)/([0-9a-f-]+)/?$', dest: '/api/invite-preview?gameId=$1&roomId=$2' },
    { handle: 'filesystem' },
    // Vercel substitutes API_BASE_URL when it handles the request.
    { src: '^/api(?:/(.*))?$', dest: '$API_BASE_URL/api/$1', env: ['API_BASE_URL'] },
    { src: '^/.*$', dest: '/index.html' },
  ],
}
