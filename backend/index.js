import { fileURLToPath } from 'node:url'
import { config as loadEnv } from 'dotenv'
import express from 'express'
import { initializeUserDatabase } from './config/db.js'
import { authRouter } from './routes/authRoutes.js'

loadEnv({ path: fileURLToPath(new URL('.env', import.meta.url)), quiet: true })

const app = express()
const port = Number(process.env.PORT || 3000)

app.use('/api/auth', authRouter)

app.get('/', (_req, res) => {
  res.type('text/plain').send('Hello World!')
})

try {
  await initializeUserDatabase()
  const server = app.listen(port)
  server.once('listening', () => {
    console.log(`Server listening on port ${server.address().port}`)
  })
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
