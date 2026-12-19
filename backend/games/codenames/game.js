import { randomUUID } from 'node:crypto'
import { isValidClue } from '../../../shared/codenames-game.mjs'
import { CODENAMES_TEAMS } from '../../../shared/codenames-room.mjs'
import { words } from './words.js'
import { koreanWords } from './words.ko.js'

const otherTeam = (team) => team === 'red' ? 'blue' : 'red'
const pick = (items, random) => items[Math.floor(random() * items.length)]

function shuffle(items, random) {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1))
    const item = shuffled[index]
    shuffled[index] = shuffled[swap]
    shuffled[swap] = item
  }
  return shuffled
}

export function createCodenamesGame({ roomId, players, firstPlayerMode, automatedTeam, wordLanguage = 'en', pace = 'chill' }, random = Math.random) {
  const startingTeam = firstPlayerMode === 'red-first' ? 'red'
    : firstPlayerMode === 'blue-first' ? 'blue' : pick(CODENAMES_TEAMS, random)
  const assignments = CODENAMES_TEAMS.flatMap((team) => {
    const members = players.filter((player) => player.team === team)
    if (!members.length) return []
    const volunteers = members.filter((player) => player.wantsSpymaster)
    const spymaster = pick(volunteers.length ? volunteers : members, random)
    return members.map(({ userId, displayName, avatarId }) => ({
      userId, displayName, avatarId, team, role: userId === spymaster.userId ? 'spymaster' : 'operative',
    }))
  })
  const remainingAgents = { red: startingTeam === 'red' ? 9 : 8, blue: startingTeam === 'blue' ? 9 : 8 }
  const identities = shuffle([
    ...Array(remainingAgents.red).fill('red'),
    ...Array(remainingAgents.blue).fill('blue'),
    ...Array(7).fill('bystander'),
    'assassin',
  ], random)
  const deck = wordLanguage === 'ko' ? koreanWords : words
  const tiles = shuffle(deck, random).slice(0, 25).map((word, index) => ({
    id: String(index + 1), word, identity: identities[index], revealed: false,
  }))
  const game = {
    roomId, matchId: randomUUID(), revision: 0, players: assignments, tiles, wordLanguage, pace,
    startingTeam, currentTeam: startingTeam, automatedTeam, turnNumber: 1, remainingAgents,
    phase: pace === 'timed' ? 'preparation' : startingTeam === automatedTeam ? 'automated-turn' : 'clue-giving',
    clue: null, guessesRemaining: 0, guessesMadeThisTurn: 0, roundId: null, votes: [], pendingTileId: null,
    winner: null, endReason: null, pendingResult: null, history: [],
  }
  record(game, { type: 'turn', team: startingTeam })
  return game
}

const record = (game, event) => game.history.push({ turnNumber: game.turnNumber, ...event })

function beginVoting(game) {
  game.phase = 'voting'
  game.roundId = randomUUID()
  game.votes = game.players
    .filter((player) => player.team === game.currentTeam && player.role === 'operative')
    .map(({ userId }) => ({ userId, choice: null, confirmed: false }))
}

function giveClue(game, userId, word, number) {
  delete game.clueDraft
  game.clue = { word: word.normalize('NFC'), number, userId }
  game.guessesRemaining = number + 1
  record(game, { type: 'clue', clue: game.clue })
  beginVoting(game)
}

function validClueNumber(game, number) {
  return Number.isInteger(number) && number >= 1 && number <= game.remainingAgents[game.currentTeam]
}

function switchTeam(game) {
  game.currentTeam = otherTeam(game.currentTeam)
  game.turnNumber++
  game.phase = game.currentTeam === game.automatedTeam ? 'automated-turn' : 'clue-giving'
  game.clue = null
  game.guessesRemaining = 0
  game.guessesMadeThisTurn = 0
  game.roundId = null
  game.votes = []
  record(game, { type: 'turn', team: game.currentTeam })
}

export function finishCodenamesGame(game, winner, reason) {
  if (game.phase === 'game-over') return
  game.phase = 'game-over'
  game.winner = winner
  game.endReason = reason
  game.pendingResult = null
  game.roundId = null
  game.votes = []
  game.pendingTileId = null
  delete game.clueDraft
  delete game.timer
  record(game, { type: 'end', winner, reason })
}

function reveal(game, tile, automated) {
  game.pendingTileId = null
  tile.revealed = true
  game.guessesMadeThisTurn += 1
  game.guessesRemaining = Math.max(0, game.guessesRemaining - 1)
  game.roundId = null
  game.votes = []
  record(game, { type: 'reveal', tileId: tile.id, identity: tile.identity, automated })
  game.phase = 'revealing'
  if (tile.identity === 'assassin') {
    game.pendingResult = { winner: otherTeam(game.currentTeam), reason: 'assassin' }
  } else if (CODENAMES_TEAMS.includes(tile.identity) && --game.remainingAgents[tile.identity] === 0) {
    game.pendingResult = { winner: tile.identity, reason: 'all-agents' }
  }
  game.canGuessAgain = !game.pendingResult && !automated && tile.identity === game.currentTeam && game.guessesRemaining > 0
}

export function advanceCodenamesGame(game, random = Math.random) {
  if (game.phase === 'resolving') {
    reveal(game, game.tiles.find((tile) => tile.id === game.pendingTileId), false)
    return true
  }
  if (game.phase === 'automated-turn') {
    const agents = game.tiles.filter((tile) => !tile.revealed && tile.identity === game.automatedTeam)
    reveal(game, pick(agents, random), true)
    return true
  }
  if (game.phase !== 'revealing') return false
  if (game.pendingResult) finishCodenamesGame(game, game.pendingResult.winner, game.pendingResult.reason)
  else if (game.canGuessAgain) beginVoting(game)
  else switchTeam(game)
  return true
}

export function applyCodenamesAction(game, userId, action, random = Math.random) {
  if (!action || typeof action !== 'object') return 'INVALID_PAYLOAD'
  const player = game.players.find((member) => member.userId === userId)
  if (!player || player.team !== game.currentTeam) return 'NOT_ACTIVE_PLAYER'
  if (game.phase === 'game-over') return 'GAME_OVER'

  if (action.type === 'clue' || action.type === 'clue-draft') {
    if (game.phase !== 'clue-giving' || player.role !== 'spymaster') return 'CLUE_UNAVAILABLE'
    if (action.turnNumber !== game.turnNumber) return 'STALE_TURN'
    const { word, number } = action
    if (action.type === 'clue-draft') {
      if (game.pace !== 'timed' || typeof word !== 'string' || !validClueNumber(game, number)) return 'INVALID_CLUE'
      game.clueDraft = { word: word.slice(0, 128), number }
      return
    }
    if (!isValidClue(word) || !validClueNumber(game, number)) return 'INVALID_CLUE'
    giveClue(game, userId, word, number)
    return
  }
  if (action.type !== 'select' && action.type !== 'confirm') return 'INVALID_PAYLOAD'
  if (game.phase !== 'voting' || action.roundId !== game.roundId) return 'STALE_ROUND'
  const vote = game.votes.find((entry) => entry.userId === userId)
  if (!vote) return 'VOTE_UNAVAILABLE'
  if (vote.confirmed) return 'VOTE_LOCKED'
  if (action.type === 'select') {
    const choice = action.choice
    if (choice?.type === 'tile' && game.tiles.some((tile) => tile.id === choice.tileId && !tile.revealed)) {
      vote.choice = { type: 'tile', tileId: choice.tileId }
    } else if (choice?.type === 'end-turn' && game.guessesMadeThisTurn > 0) {
      vote.choice = { type: 'end-turn' }
    } else {
      return 'INVALID_CHOICE'
    }
    return
  }

  if (!vote.choice) return 'CHOOSE_BEFORE_CONFIRMING'
  vote.confirmed = true
  if (game.votes.some((entry) => !entry.confirmed)) return
  resolveVotes(game, random)
}

function resolveVotes(game, random) {
  const counts = new Map()
  for (const { choice } of game.votes) {
    if (!choice) continue
    const key = choice.type === 'tile' ? `tile:${choice.tileId}` : choice.type
    const tally = counts.get(key)
    if (tally) tally.count++
    else counts.set(key, { choice, count: 1 })
  }
  const options = [...counts.values()]
  const mostVotes = Math.max(...options.map(({ count }) => count))
  const fallbackTile = game.guessesMadeThisTurn === 0 && game.tiles.find(({ revealed }) => !revealed)
  const choice = options.length ? pick(options.filter(({ count }) => count === mostVotes), random).choice
    : fallbackTile ? { type: 'tile', tileId: fallbackTile.id } : { type: 'end-turn' }
  record(game, { type: 'vote', roundId: game.roundId, votes: game.votes, choice })
  if (choice.type === 'end-turn') switchTeam(game)
  else {
    game.phase = 'resolving'
    game.pendingTileId = choice.tileId
    game.roundId = null
  }
}

export function codenamesClockOwners(game) {
  if (game.phase === 'voting') return game.votes.filter(({ confirmed }) => !confirmed).map(({ userId }) => userId)
  return game.players.filter(({ role, team }) => role === 'spymaster' &&
    (game.phase === 'preparation' || (game.phase === 'clue-giving' && team === game.currentTeam))).map(({ userId }) => userId)
}

export function resolveCodenamesTimeout(game, random = Math.random) {
  if (game.phase === 'preparation') {
    game.phase = game.currentTeam === game.automatedTeam ? 'automated-turn' : 'clue-giving'
  } else if (game.phase === 'clue-giving') {
    const [userId] = codenamesClockOwners(game)
    const { word, number } = game.clueDraft ?? {}
    giveClue(game, userId, isValidClue(word) ? word : '', validClueNumber(game, number) ? number : 1)
  } else if (game.phase === 'voting') {
    for (const vote of game.votes) vote.confirmed = vote.choice !== null
    resolveVotes(game, random)
  }
}

export function codenamesGameView(game, userId, { revealKey = false } = {}) {
  if (!game) return null
  const { canGuessAgain, pendingResult, tiles, timer, clueDraft, ...view } = game
  const spymaster = game.players.find((player) => player.userId === userId && player.role === 'spymaster')
  const seeKey = game.phase === 'game-over' || !!spymaster || revealKey
  return {
    ...view,
    ...(timer && { timer: { endsAt: timer.endsAt, durationMs: timer.durationMs, remainingMs: Math.max(0, timer.endsAt - Date.now()) } }),
    ...(clueDraft && game.phase === 'clue-giving' && spymaster?.team === game.currentTeam && { clueDraft }),
    terminalReveal: pendingResult !== null,
    tiles: tiles.map(({ identity, ...tile }) => seeKey || tile.revealed ? { ...tile, identity } : tile),
  }
}
