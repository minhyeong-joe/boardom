import { Router } from 'express'
import { getInviteRoomName } from '../realtime/index.js'

export const roomPreviewRouter = Router()

roomPreviewRouter.get('/:gameId/:roomId/preview', (request, response) => {
  const { gameId, roomId } = request.params
  const name = getInviteRoomName(gameId, roomId)
  response.set('Cache-Control', 'no-store')
  if (name === undefined) return response.sendStatus(404)
  return response.json({ name })
})
