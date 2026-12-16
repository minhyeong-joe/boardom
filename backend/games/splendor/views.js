import { SplendorGameEvents } from '../../../shared/splendor-game.mjs'
import { SPLENDOR_DEFAULT_MAX_SCORE, SPLENDOR_TIERS } from '../../../shared/splendor-room.mjs'
import { publicStandings } from '../../matches/standings.js'
import { roomMembers } from '../../realtime/rooms/store.js'
import { getBoard } from './board.js'
import { getPrestige } from './results.js'
import { splendorClockView } from './timing.js'
import { getActivePlayer, getAffordableCardIds, getBonuses, getRound, getTurnOptions } from './turns.js'

function publicState(room, game) {
  const { matchId, revision, startedAt, firstPlayerId, turnNumber, phase, finalRound, market, supply, nobles, history } = game
  return {
    roomId: room.id,
    matchId,
    revision,
    startedAt,
    firstPlayerId,
    activePlayerId: getActivePlayer(game)?.userId ?? null,
    turnNumber,
    round: getRound(game),
    maxScore: game.maxScore ?? SPLENDOR_DEFAULT_MAX_SCORE,
    phase,
    finalRound,
    timer: splendorClockView(game),
    market,
    remaining: Object.fromEntries(SPLENDOR_TIERS.map((tier) => [tier, game.decks[tier].length])),
    supply,
    nobles,
    seatUserIds: game.seatUserIds,
    players: game.players.map((player) => ({
      userId: player.userId,
      tokens: player.tokens,
      purchasedCards: player.purchasedCards,
      claimedNobles: player.claimedNobles,
      bonuses: getBonuses(player),
      prestigePoints: getPrestige(player),
      reservedCount: player.reservedCards.length,
      reservations: player.reservedCards.map((card) =>
        player.revealedReservations.has(card.id) ? { card } : { tier: card.tier },
      ),
    })),
    history,
    ...(game.result && { finalStandings: publicStandings(game.result.players) }),
  }
}

function playerState(state, game, userId) {
  const player = game.players.find((entry) => entry.userId === userId)
  if (!player) return { ...state, you: null }
  const reservedCards = player.reservedCards.map((card) => ({
    ...card,
    hidden: !player.revealedReservations.has(card.id),
  }))
  return {
    ...state,
    you: {
      userId,
      reservedCards,
      ...getAffordableCardIds(game, player),
      turnOptions: getTurnOptions(game, player),
    },
  }
}

export function gameView(room, userId) {
  const game = getBoard(room)
  return game ? playerState(publicState(room, game), game, userId) : null
}

export function sendGameState(socket, room) {
  const state = gameView(room, socket.data.userId)
  if (state) socket.emit(SplendorGameEvents.STATE, state)
}

export function broadcastGameState(io, room, game) {
  const state = publicState(room, game)
  for (const member of roomMembers(room)) {
    io.sockets.get(member.socketId)?.emit(SplendorGameEvents.STATE, playerState(state, game, member.userId))
  }
}
