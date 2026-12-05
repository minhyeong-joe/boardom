import express from 'express'

const app = express()
const port = Number(process.env.PORT || 3000)

app.get('/', (_req, res) => {
  res.type('text/plain').send('Hello World!')
})

const server = app.listen(port, () => {
  console.log(`Server listening on port ${server.address().port}`)
})
