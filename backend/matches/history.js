import { findActiveSession } from '../auth/sessions.js'
import { sendAuthError } from '../auth/logging.js'
import { findAcceptedFriend } from '../auth/friends.js'
import { COUP_GAME_ID } from '../../shared/coup-room.mjs'
import { EXPLODING_KITTENS_GAME_ID } from '../../shared/exploding-kittens-room.mjs'
import { CODENAMES_GAME_ID } from '../../shared/codenames-room.mjs'
import { SECRET_HITLER_GAME_ID } from '../../shared/secret-hitler-room.mjs'
import { SPLENDOR_DEFAULT_MAX_SCORE, SPLENDOR_MAX_SCORES } from '../../shared/splendor-room.mjs'
import { codenamesHistoryStats } from '../games/codenames/results.js'
import { secretHitlerHistoryStats } from '../games/secret-hitler/results.js'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'
import { valeHistoryStats } from '../games/vale-of-eternity/results.js'
import { restoreLegacySplendorArtwork, SPLENDOR_GAME_ID, splendorHistoryStats } from '../games/splendor/results.js'
import CompletedMatch from '../models/CompletedMatch.js'
import { findRoomPeer } from '../realtime/room-profile.js'
import { publicMatchOutcome, publicStandings } from './standings.js'

const historyLimit = 20
const matchIdPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const gameStats = new Map([
  [COUP_GAME_ID, {
    averageBluffs: { $avg: '$players.details.bluffs' },
    averageSuccessfulBluffs: { $avg: '$players.details.successfulBluffs' },
    averageChallenges: { $avg: '$players.details.challenges' },
    averageSuccessfulChallenges: { $avg: '$players.details.successfulChallenges' },
  }],
  [VALE_GAME_ID, valeHistoryStats],
  [SPLENDOR_GAME_ID, splendorHistoryStats],
  [CODENAMES_GAME_ID, codenamesHistoryStats],
  [SECRET_HITLER_GAME_ID, secretHitlerHistoryStats],
])
const averageRank = { $avg: { $cond: [{ $eq: ['$players.status', 'forfeited'] }, '$playerCount', '$players.rank'] } }

async function findHistoryPlayer(viewerId, player) {
  return findRoomPeer(viewerId, player) ?? findAcceptedFriend(viewerId, player)
}

async function summarizeHistory(filter, userId, game) {
  const rankedGame = game === VALE_GAME_ID || game === SPLENDOR_GAME_ID ||
    game === COUP_GAME_ID || game === EXPLODING_KITTENS_GAME_ID
  const playedMatches = [
    { $match: filter },
    ...(rankedGame ? [{ $set: { playerCount: { $size: '$players' } } }] : []),
    { $unwind: '$players' },
    { $match: { 'players.userId': userId, 'players.status': { $ne: 'abandoned' } } },
  ]

  if (!game) {
    const [stats] = await CompletedMatch.aggregate([
      ...playedMatches,
      { $group: { _id: '$gameId', gamesPlayed: { $sum: 1 } } },
      { $sort: { gamesPlayed: -1, _id: 1 } },
      { $group: {
        _id: null, gamesPlayed: { $sum: '$gamesPlayed' },
        topGames: { $push: { gameId: '$_id', gamesPlayed: '$gamesPlayed' } },
      } },
      { $project: { _id: 0, gamesPlayed: 1, topGames: { $slice: ['$topGames', 10] } } },
    ])
    return stats ?? { gamesPlayed: 0, topGames: [] }
  }

  const totals = [
    { $group: { _id: null, gamesPlayed: { $sum: 1 }, ...(rankedGame && { averageRank }), ...gameStats.get(game) } },
    { $project: { _id: 0 } },
  ]
  if (rankedGame) {
    const [stats] = await CompletedMatch.aggregate([
      ...playedMatches,
      { $facet: {
        totals,
        ranks: [
          { $match: { 'players.rank': { $gt: 0 } } },
          { $group: { _id: '$players.rank', gamesPlayed: { $sum: 1 } } },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, rank: '$_id', gamesPlayed: 1 } },
        ],
      } },
    ])
    return { ...(stats?.totals[0] ?? { gamesPlayed: 0 }), ranks: stats?.ranks ?? [] }
  }

  const [stats] = await CompletedMatch.aggregate([...playedMatches, ...totals])
  return stats ?? {
    gamesPlayed: 0,
    ...(game === CODENAMES_GAME_ID && { winsAsSpymaster: 0, winsAsOperative: 0 }),
    ...(game === SECRET_HITLER_GAME_ID && { winsAsLiberal: 0, winsAsFascist: 0 }),
  }
}

export async function listMatchHistory(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')

  const { game, player, maxScore } = req.query
  if (game !== undefined && (typeof game !== 'string' || !/^[a-z0-9-]{1,60}$/.test(game))) {
    return sendAuthError(res, 400, 'invalidHistoryFilter')
  }
  const target = SPLENDOR_MAX_SCORES.find((score) => String(score) === maxScore)
  if (maxScore !== undefined && (game !== SPLENDOR_GAME_ID || target === undefined)) {
    return sendAuthError(res, 400, 'invalidHistoryFilter')
  }
  const peer = player === undefined ? null : await findHistoryPlayer(session.userId, player)
  if (player !== undefined && !peer) return sendAuthError(res, 404, 'playerNotFound')

  const userId = peer?.userId ?? session.userId
  const filter = { 'players.userId': userId, ...(game && { gameId: game }) }
  if (target === SPLENDOR_DEFAULT_MAX_SCORE) filter.$or = [{ maxScore: target }, { maxScore: null }]
  else if (target !== undefined) filter.maxScore = target
  const [matches, stats] = await Promise.all([
    CompletedMatch.find(filter, { gameId: 1, completedAt: 1, maxScore: 1, players: { $elemMatch: { userId } } })
      .sort({ completedAt: -1, _id: -1 }).limit(historyLimit).lean(),
    summarizeHistory(filter, userId, game),
  ])
  if (peer && !await findHistoryPlayer(session.userId, player)) return sendAuthError(res, 404, 'playerNotFound')

  res.json({
    matches: matches.map(({ _id, gameId, completedAt, maxScore, players: [player] }) => ({
      id: _id, gameId, completedAt, ...publicMatchOutcome(player),
      ...(gameId === CODENAMES_GAME_ID && { endReason: player.details?.endReason }),
      ...(gameId === SPLENDOR_GAME_ID && { maxScore: maxScore ?? SPLENDOR_DEFAULT_MAX_SCORE }),
    })),
    stats,
    ...(peer && { player: peer.identity }),
  })
}

export async function getMatchHistoryDetail(req, res) {
  const session = await findActiveSession(req)
  if (!session) return sendAuthError(res, 401, 'sessionUnavailable')
  const { matchId } = req.params
  if (!matchIdPattern.test(matchId)) return sendAuthError(res, 404, 'matchNotFound')

  const { player } = req.query
  const peer = player === undefined ? null : await findHistoryPlayer(session.userId, player)
  if (player !== undefined && !peer) return sendAuthError(res, 404, 'matchNotFound')
  const historyUserId = peer?.userId ?? session.userId
  const match = await CompletedMatch.findOne({ _id: matchId, 'players.userId': historyUserId }).lean()
  if (!match || (peer && !await findHistoryPlayer(session.userId, player))) return sendAuthError(res, 404, 'matchNotFound')
  const players = match.gameId === SPLENDOR_GAME_ID && match.resultVersion === 1
    ? restoreLegacySplendorArtwork(match.players)
    : match.players
  res.json({ gameId: match.gameId, resultVersion: match.resultVersion, players: publicStandings(players, historyUserId) })
}
