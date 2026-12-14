import { randomInt, randomUUID } from 'node:crypto'
import { SPLENDOR_DEFAULT_MAX_SCORE, SPLENDOR_GEMS, SPLENDOR_MARKET_SIZE, SPLENDOR_TIERS } from '../../../shared/splendor-room.mjs'
import { matchSeats } from '../../realtime/rooms/seats.js'
import { developmentCards, nobles } from './catalog.js'
import { createTurnPlayer } from './turns.js'

const games = new WeakMap()

function shuffle(values) {
  const shuffled = [...values]
  for (let index = shuffled.length - 1; index > 0; index--) {
    const other = randomInt(index + 1)
    ;[shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]]
  }
  return shuffled
}

export function startBoard(room) {
  const { players, firstPlayerMode } = room
  const rotatingSeat = ((room.lastStartingSeat ?? -1) + 1) % players.length
  let firstSeat = firstPlayerMode === 'randomized'
    ? randomInt(players.length)
    : rotatingSeat
  if (firstPlayerMode === 'loser-first') {
    for (let offset = 1; offset < players.length; offset++) {
      const seat = (rotatingSeat + offset) % players.length
      if ((players[seat].lastSplendorRank ?? 0) > (players[firstSeat].lastSplendorRank ?? 0)) firstSeat = seat
    }
  }
  if (firstPlayerMode !== 'randomized') room.lastStartingSeat = firstSeat
  const firstPlayer = players[firstSeat]
  const seats = matchSeats(players, room.seatOrder)
  const turnStart = seats.indexOf(firstPlayer)
  const decks = {}
  const market = {}
  for (const tier of SPLENDOR_TIERS) {
    decks[tier] = shuffle(developmentCards(tier))
    market[tier] = decks[tier].splice(0, SPLENDOR_MARKET_SIZE)
  }

  const tokensPerGem = { 2: 4, 3: 5, 4: 7 }[players.length]
  games.set(room, {
    matchId: randomUUID(),
    decks,
    market,
    startedAt: Date.now(),
    maxScore: room.maxScore ?? SPLENDOR_DEFAULT_MAX_SCORE,
    firstPlayerId: firstPlayer.userId,
    firstPlayerName: firstPlayer.username,
    players: [...seats.slice(turnStart), ...seats.slice(0, turnStart)].map(createTurnPlayer),
    ...(room.seatOrder === 'random' && { seatUserIds: seats.map(({ userId }) => userId) }),
    turnNumber: 1,
    revision: 0,
    history: [],
    phase: 'action',
    finalRound: null,
    nobles: shuffle(nobles).slice(0, players.length + 1),
    supply: Object.fromEntries(SPLENDOR_GEMS.map((gem) => [gem, gem === 'gold' ? 5 : tokensPerGem])),
  })
}

export function getBoard(room) {
  return games.get(room)
}

export function roomBoard(room) {
  const game = getBoard(room)
  if (!game) return null
  const { decks, market, nobles, startedAt, firstPlayerId, firstPlayerName, supply } = game
  return {
    startedAt,
    firstPlayerId,
    firstPlayerName,
    nobles: nobles.map(({ id }) => id),
    market: Object.fromEntries(SPLENDOR_TIERS.map((tier) => [
      tier,
      market[tier].filter(Boolean).map(({ tier, bonus, number }) => ({ tier, bonus, number })),
    ])),
    remaining: Object.fromEntries(SPLENDOR_TIERS.map((tier) => [tier, decks[tier].length])),
    supply: { ...supply },
  }
}

export function clearBoard(room) {
  const game = getBoard(room)
  if (!game) return
  if (game.result) {
    for (const player of room.players) {
      player.lastSplendorRank = game.result.players.find(({ userId }) => userId === player.userId)?.rank
    }
    for (const spectator of room.spectators) delete spectator.lastSplendorRank
  }
  games.delete(room)
  room.status = 'waiting'
  for (const player of room.players) player.isReady = player.userId === room.hostUserId
}
