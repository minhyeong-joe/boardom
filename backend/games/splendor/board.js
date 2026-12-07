import { randomInt } from 'node:crypto'
import { SPLENDOR_GEMS, SPLENDOR_MARKET_SIZE, SPLENDOR_NOBLES, SPLENDOR_TIERS } from '../../../shared/splendor-room.mjs'

const games = new WeakMap()
const cardsPerGem = { 1: 8, 2: 6, 3: 4 }
const gems = SPLENDOR_GEMS.filter((gem) => gem !== 'gold')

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
  const firstSeat = firstPlayerMode === 'randomized'
    ? randomInt(players.length)
    : ((room.lastStartingSeat ?? -1) + 1) % players.length
  if (firstPlayerMode !== 'randomized') room.lastStartingSeat = firstSeat
  const firstPlayer = players[firstSeat]
  const decks = {}
  const market = {}
  for (const tier of SPLENDOR_TIERS) {
    decks[tier] = shuffle(gems.flatMap((bonus) => Array.from(
      { length: cardsPerGem[tier] }, (_, index) => ({ tier, bonus, number: index + 1 }),
    )))
    market[tier] = decks[tier].splice(0, SPLENDOR_MARKET_SIZE)
  }

  const tokensPerGem = { 2: 4, 3: 5, 4: 7 }[players.length]
  games.set(room, {
    decks,
    market,
    startedAt: Date.now(),
    firstPlayerId: firstPlayer.userId,
    firstPlayerName: firstPlayer.username,
    nobles: shuffle(SPLENDOR_NOBLES).slice(0, players.length + 1),
    supply: Object.fromEntries(SPLENDOR_GEMS.map((gem) => [gem, gem === 'gold' ? 5 : tokensPerGem])),
  })
}

export function roomBoard(room) {
  const game = games.get(room)
  if (!game) return null
  const { decks, ...publicBoard } = game
  return {
    ...publicBoard,
    remaining: Object.fromEntries(SPLENDOR_TIERS.map((tier) => [tier, decks[tier].length])),
  }
}

export function clearBoard(room) {
  if (!games.delete(room)) return
  room.status = 'waiting'
  for (const player of room.players) player.isReady = player.userId === room.hostUserId
}
