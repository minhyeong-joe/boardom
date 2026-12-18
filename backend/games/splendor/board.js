import crypto, { randomInt, randomUUID } from 'node:crypto'
import { SPLENDOR_DEFAULT_MAX_SCORE, SPLENDOR_GEMS, SPLENDOR_MARKET_SIZE, SPLENDOR_PACES, SPLENDOR_TIERS } from '../../../shared/splendor-room.mjs'
import { matchSeats, nextStartingSeat } from '../../realtime/rooms/seats.js'
import { developmentCards, nobles } from './catalog.js'
import { createTurnPlayer } from './turns.js'
import { stopSplendorClock } from './timing.js'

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
  const { players, firstPlayerMode = 'rotating' } = room
  const rotating = firstPlayerMode === 'rotating'
  const loserFirst = firstPlayerMode === 'loser-first'
  const previousIndex = loserFirst ? room.lastLoserFirstIndex : room.lastStartingSeat
  const nextIndex = nextStartingSeat(previousIndex, players.length)
  let starterIndex = firstPlayerMode === 'randomized' ? crypto.randomInt(players.length) : nextIndex
  if (loserFirst) {
    for (let offset = 1; offset < players.length; offset++) {
      const index = (nextIndex + offset) % players.length
      if ((players[index].lastSplendorRank ?? 0) > (players[starterIndex].lastSplendorRank ?? 0)) starterIndex = index
    }
  }
  const seats = matchSeats(players, room.seatOrder)
  const firstSeat = rotating ? starterIndex : seats.indexOf(players[starterIndex])
  const firstPlayer = seats[firstSeat]
  const decks = {}
  const market = {}
  for (const tier of SPLENDOR_TIERS) {
    decks[tier] = shuffle(developmentCards(tier))
    market[tier] = decks[tier].splice(0, SPLENDOR_MARKET_SIZE)
  }

  const tokensPerGem = { 2: 4, 3: 5, 4: 7 }[seats.length]
  games.set(room, {
    matchId: randomUUID(),
    decks,
    market,
    startedAt: Date.now(),
    maxScore: room.maxScore ?? SPLENDOR_DEFAULT_MAX_SCORE,
    pace: room.pace ?? SPLENDOR_PACES[0],
    firstPlayerId: firstPlayer.userId,
    firstPlayerName: firstPlayer.username,
    players: [...seats.slice(firstSeat), ...seats.slice(0, firstSeat)].map(createTurnPlayer),
    seatUserIds: seats.map(({ userId }) => userId),
    turnNumber: 1,
    revision: 0,
    history: [],
    phase: 'action',
    finalRound: null,
    nobles: shuffle(nobles).slice(0, seats.length + 1),
    supply: Object.fromEntries(SPLENDOR_GEMS.map((gem) => [gem, gem === 'gold' ? 5 : tokensPerGem])),
  })
  if (rotating) room.lastStartingSeat = firstSeat
  if (loserFirst) room.lastLoserFirstIndex = starterIndex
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
  stopSplendorClock(game)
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
