import { SECRET_HITLER_GAME_ID } from '../../../shared/secret-hitler-room.mjs'
import { partyOf } from './game.js'

export function persistSecretHitlerResult(game, saveMatch) {
  const winner = game.result?.winner
  if (!saveMatch || !winner || game.seats.some(({ isBot }) => isBot)) return

  const players = game.seats.map((seat) => {
    const { userId, displayName, avatarId, role } = seat
    return { userId, displayName, avatarId, rank: partyOf(seat) === winner ? 1 : 2, details: { role } }
  })
  const match = { _id: game.matchId, gameId: SECRET_HITLER_GAME_ID, completedAt: new Date(), resultVersion: 1, players }
  return Promise.resolve().then(() => saveMatch(match)).catch((error) => {
    console.error(JSON.stringify({
      event: 'match.historySaveFailed', matchId: game.matchId, gameId: SECRET_HITLER_GAME_ID, errorType: error?.name,
    }))
  })
}

function countWins(roles) {
  return { $sum: { $cond: [{
    $and: [{ $eq: ['$players.rank', 1] }, { $in: ['$players.details.role', roles] }],
  }, 1, 0] } }
}

export const secretHitlerHistoryStats = {
  winsAsLiberal: countWins(['liberal']),
  winsAsFascist: countWins(['fascist', 'hitler']),
}
