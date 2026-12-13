import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import cors from 'cors'
import { config as loadEnv } from 'dotenv'
import express from 'express'
import { initializeUserDatabase } from './config/db.js'
import { saveCompletedMatch } from './matches/persistence.js'
import { authRouter } from './routes/authRoutes.js'
import { roomPreviewRouter } from './routes/roomPreviewRoutes.js'
import { attachGameSockets, removeGameAccount, updateGameAvatar } from './realtime/index.js'
import { createSocketAccess } from './realtime/socket-access.js'
import { registerFriendsSockets } from './realtime/friends.js'

loadEnv({ path: fileURLToPath(new URL('.env', import.meta.url)), quiet: true })

const app = express()
const port = Number(process.env.PORT || 3000)

if (process.env.RENDER === 'true') app.set('trust proxy', 1)

function configuredUiOrigin(value) {
  if (!value?.trim()) return null
  const url = new URL(value.trim())
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password
      || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('AUTH_ORIGIN must be an HTTP or HTTPS origin without a path.')
  }
  return url.origin
}

try {
  const uiOrigin = configuredUiOrigin(process.env.AUTH_ORIGIN)
  app.locals.authOrigin = uiOrigin
  const socketAccess = createSocketAccess()
  app.locals.socketAccess = socketAccess
  app.use('/api', cors({
    origin: uiOrigin ? [uiOrigin] : false,
    credentials: true,
    methods: ['GET', 'HEAD', 'POST'],
    allowedHeaders: ['Content-Type'],
  }))
  app.use('/api/auth', authRouter)
  app.use('/api/rooms', roomPreviewRouter)
  app.get('/', (_req, res) => {
    res.type('text/plain').send('Hello World!')
  })

  await initializeUserDatabase()
  const server = createServer(app)
  const io = attachGameSockets(server, { uiOrigin, resolveIdentity: socketAccess.resolveIdentity, saveMatch: saveCompletedMatch })
  app.locals.friendsRealtime = registerFriendsSockets(io.of('/friends'), socketAccess.resolveIdentity)
  app.locals.removeGameAccount = (userId) => removeGameAccount(io, userId, saveCompletedMatch)
  app.locals.updateGameAvatar = (userId, avatarId) => updateGameAvatar(io, userId, avatarId)
  server.listen(port, () => {
    console.log(`Server listening on port ${server.address().port}`)
  })
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
