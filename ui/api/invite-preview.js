const gameNames = new Map([
  ['vale-of-eternity', 'The Vale of Eternity'],
  ['splendor', 'Splendor'],
  ['codenames', 'Codenames'],
  ['coup', 'Coup'],
])
const roomIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character])
}

async function roomName(gameId, roomId) {
  if (!process.env.API_BASE_URL) return undefined
  try {
    const url = new URL(`/api/rooms/${gameId}/${roomId}/preview`, process.env.API_BASE_URL)
    const response = await fetch(url, { signal: AbortSignal.timeout(2500) })
    if (!response.ok) return undefined
    const { name } = await response.json()
    return typeof name === 'string' ? name : undefined
  } catch {
    return undefined
  }
}

export default {
  async fetch(request) {
    const url = new URL(request.url)
    const invitePath = /^\/invite\/([a-z-]+)\/([0-9a-f-]+)\/?$/.exec(url.pathname)
    const gameId = invitePath?.[1] ?? url.searchParams.get('gameId')
    const roomId = invitePath?.[2] ?? url.searchParams.get('roomId')
    const gameName = gameNames.get(gameId)
    if (!gameName || !roomId || !roomIdPattern.test(roomId)) return Response.redirect(new URL('/', url), 302)

    const name = await roomName(gameId, roomId)
    const title = escapeHtml(name ? `Join ${name} – ${gameName}` : `Join a room – ${gameName}`)
    const productionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL
    const imageOrigin = productionHost ? `https://${productionHost}` : url.origin
    const image = escapeHtml(new URL('/opengraph.png', imageOrigin).href)
    const lobby = `/${gameId}/lobby`

    return new Response(`<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Boardom">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="Join a room on Boardom.">
  <meta property="og:image" content="${image}">
  <meta property="og:image:alt" content="Boardom">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:image" content="${image}">
</head>
<body>
  <a id="join-room" href="${lobby}" data-room="${roomId}">Continue to Boardom</a>
  <script>
    const link = document.getElementById('join-room')
    const invite = new URLSearchParams(window.location.hash.slice(1)).get('invite')
    if (invite) {
      const destination = new URL(link.href)
      destination.hash = new URLSearchParams({ room: link.dataset.room, invite }).toString()
      link.href = destination.href
      window.location.replace(destination.href)
    }
  </script>
</body>
</html>`, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      },
    })
  },
}
