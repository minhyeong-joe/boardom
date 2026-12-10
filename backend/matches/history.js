import { findActiveSession } from '../auth/sessions.js'
import { sendAuthError } from '../auth/logging.js'
import { CODENAMES_GAME_ID } from '../../shared/codenames-room.mjs'
import { codenamesHistoryStats } from '../games/codenames/results.js'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'
import { valeHistoryStats } from '../games/vale-of-eternity/results.js'
import { restoreLegacySplendorArtwork, SPLENDOR_GAME_ID, splendorHistoryStats } from '../games/splendor/results.js'
import CompletedMatch from '../models/CompletedMatch.js'
import { findRoomPeer } from '../realtime/room-profile.js'
import { publicMatchOutcome, publicStandings } from './standings.js'

const historyLimit = 20
const matchIdPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const gameStats = new Map([
  [VALE_GAME_ID, valeHistoryStats],
  [SPLENDOR_GAME_ID, splendorHistoryStats],
  [CODENAMES_GAME_ID, codenamesHistoryStats],
])
const averageRank = { $avg: { $cond: [{ $eq: ['$players.status', 'forfeited'] }, '$playerCount', '$players.rank'] } }

export async function listMatchHistory(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')

  const { game, player } = req.query
  if (game !== undefined && (typeof game !== 'string' || !/^[a-z0-9-]{1,60}$/.test(game))) {
    return sendAuthError(res, 400, 'invalidHistoryFilter')
  }
  const peer = player === undefined ? null : findRoomPeer(session.userId, player)
  if (player !== undefined && !peer) return sendAuthError(res, 404, 'playerNotFound')

  const userId = peer?.userId ?? session.userId
  const filter = { 'players.userId': userId, ...(game && { gameId: game }) }
  const customStats = gameStats.get(game)
  const rankedGame = game === VALE_GAME_ID || game === SPLENDOR_GAME_ID
  const [matches, stats] = await Promise.all([
    CompletedMatch.find(filter, { gameId: 1, completedAt: 1, players: { $elemMatch: { userId } } })
      .sort({ completedAt: -1, _id: -1 }).limit(historyLimit).lean(),
    game ? CompletedMatch.aggregate([
      { $match: filter },
      ...(rankedGame ? [{ $set: { playerCount: { $size: '$players' } } }] : []),
      { $unwind: '$players' },
      { $match: { 'players.userId': userId, 'players.status': { $ne: 'abandoned' } } },
      { $group: { _id: null, gamesPlayed: { $sum: 1 }, ...(rankedGame && { averageRank }), ...customStats } },
      { $project: { _id: 0 } },
    ]) : [],
  ])
  if (peer && !findRoomPeer(session.userId, player)) return sendAuthError(res, 404, 'playerNotFound')

  res.json({
    matches: matches.map(({ _id, gameId, completedAt, players: [player] }) => ({
      id: _id, gameId, completedAt, ...publicMatchOutcome(player),
      ...(gameId === CODENAMES_GAME_ID && { endReason: player.details?.endReason }),
    })),
    stats: stats[0] ?? (game ? {
      gamesPlayed: 0,
      ...(game === CODENAMES_GAME_ID && { winsAsSpymaster: 0, winsAsOperative: 0 }),
    } : null),
    ...(peer && { player: peer.identity }),
  })
}

export async function getMatchHistoryDetail(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')
  const { matchId } = req.params
  if (!matchIdPattern.test(matchId)) return sendAuthError(res, 404, 'matchNotFound')

  const { player } = req.query
  const peer = player === undefined ? null : findRoomPeer(session.userId, player)
  if (player !== undefined && !peer) return sendAuthError(res, 404, 'matchNotFound')
  const match = await CompletedMatch.findOne({ _id: matchId, 'players.userId': peer?.userId ?? session.userId }).lean()
  if (!match || (peer && !findRoomPeer(session.userId, player))) return sendAuthError(res, 404, 'matchNotFound')
  const players = match.gameId === SPLENDOR_GAME_ID && match.resultVersion === 1
    ? restoreLegacySplendorArtwork(match.players)
    : match.players
  res.json({ gameId: match.gameId, resultVersion: match.resultVersion, players: publicStandings(players) })
}
