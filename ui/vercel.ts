export const config = {
  git: { deploymentEnabled: { master: false } },
  routes: [
    // Vercel substitutes API_BASE_URL when it handles the request.
    { src: '^/api(?:/(.*))?$', dest: '$API_BASE_URL/api/$1', env: ['API_BASE_URL'] },
    { src: '^/.*$', headers: { 'Cross-Origin-Opener-Policy': 'same-origin-allow-popups' }, continue: true },
    { handle: 'filesystem' },
    { src: '^/.*$', dest: '/index.html' },
  ],
}
