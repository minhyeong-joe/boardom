import assert from 'node:assert/strict'
import test from 'node:test'
import { isValidClue } from '../../../shared/codenames-game.mjs'
import { advanceCodenamesGame, applyCodenamesAction, codenamesClockOwners, codenamesGameView, createCodenamesGame, resolveCodenamesTimeout } from './game.js'
import { words } from './words.js'
import { koreanWords } from './words.ko.js'

test('both word decks contain 400 unique entries and deal from the selected language', () => {
  assert.equal(new Set(words).size, 400)
  assert.equal(koreanWords.length, words.length)
  assert.equal(new Set(koreanWords).size, 400)
  assert.equal(koreanWords[words.indexOf('ICE CREAM')], '아이스크림')
  assert.equal(koreanWords[words.indexOf('SCUBA DIVER')], '잠수부')
  assert.ok(koreanWords.every((word) => /^[가-힣]+(?: [가-힣]+)*$/u.test(word)))

  const options = { roomId: 'test', players: [], firstPlayerMode: 'red-first', automatedTeam: null }
  for (const [wordLanguage, deck] of [['en', words], ['ko', koreanWords]]) {
    const game = createCodenamesGame({ ...options, wordLanguage })
    assert.equal(game.wordLanguage, wordLanguage)
    assert.equal(new Set(game.tiles.map(({ word }) => word)).size, 25)
    assert.ok(game.tiles.every(({ word }) => deck.includes(word)))
  }
})

test('clues accept only English or Korean letters within the normalized length limits', () => {
  for (const clue of ['A', 'a'.repeat(20), '한'.repeat(8), '한글'.normalize('NFD')]) {
    assert.equal(isValidClue(clue), true)
  }
  for (const clue of ['', 'a'.repeat(21), '한'.repeat(9), 'ABC한', '다람 쥐', 'sea-life', 'ocean2', 'café', '바다!', ' ocean']) {
    assert.equal(isValidClue(clue), false)
  }
})

function timedGame() {
  const players = ['master', 'a', 'b', 'c'].map((userId) => ({ userId, team: 'red', wantsSpymaster: userId === 'master' }))
  players.push({ userId: 'blue-master', team: 'blue', wantsSpymaster: true })
  return createCodenamesGame({ roomId: 'timed', players, firstPlayerMode: 'red-first', pace: 'timed' })
}

test('timed Codenames prepares both spymasters and keeps clue drafts private until expiry', () => {
  const game = timedGame()
  assert.equal(game.phase, 'preparation')
  assert.deepEqual(codenamesClockOwners(game), ['master', 'blue-master'])
  assert.ok(codenamesGameView(game, 'blue-master').tiles.every(({ identity }) => identity))
  assert.ok(codenamesGameView(game, 'a').tiles.every(({ identity }) => !identity))
  resolveCodenamesTimeout(game)
  assert.equal(game.phase, 'clue-giving')
  assert.deepEqual(codenamesClockOwners(game), ['master'])
  const draft = { type: 'clue-draft', turnNumber: 1, word: 'Forest', number: 2 }
  assert.equal(applyCodenamesAction(game, 'a', draft), 'CLUE_UNAVAILABLE')
  assert.equal(applyCodenamesAction(game, 'master', draft), undefined)
  assert.deepEqual(codenamesGameView(game, 'master').clueDraft, { word: 'Forest', number: 2 })
  for (const userId of ['a', 'blue-master', 'watcher']) assert.equal(codenamesGameView(game, userId).clueDraft, undefined)
  resolveCodenamesTimeout(game)
  assert.deepEqual(game.clue, { word: 'Forest', number: 2, userId: 'master' })
  assert.equal(game.guessesRemaining, 3)
  assert.equal(game.clueDraft, undefined)
})

test('empty timed clue words keep the selected number and the extra chance after a correct guess', () => {
  for (const [word, number] of [[null, 1], ['', 1], ['invalid clue', 4]]) {
    const game = timedGame()
    resolveCodenamesTimeout(game)
    if (word !== null) applyCodenamesAction(game, 'master', { type: 'clue-draft', turnNumber: 1, word, number })
    resolveCodenamesTimeout(game)
    assert.equal(game.phase, 'voting')
    assert.equal(game.clue.word, '')
    assert.equal(game.clue.number, number)
    assert.equal(game.guessesRemaining, number + 1)
    game.tiles[0].revealed = true
    game.tiles[1].identity = 'red'
    resolveCodenamesTimeout(game)
    assert.equal(game.phase, 'resolving')
    assert.equal(game.pendingTileId, game.tiles[1].id)
    advanceCodenamesGame(game)
    advanceCodenamesGame(game)
    assert.equal(game.phase, 'voting')
    assert.equal(game.guessesRemaining, number)
    assert.equal(game.clue.number, number)
  }
})

test('timed votes count unconfirmed selections and exclude abstentions', () => {
  const game = timedGame()
  resolveCodenamesTimeout(game)
  applyCodenamesAction(game, 'master', { type: 'clue', turnNumber: 1, word: 'Forest', number: 3 })
  const select = (userId, choice) => applyCodenamesAction(game, userId, { type: 'select', roundId: game.roundId, choice })
  const confirm = (userId) => applyCodenamesAction(game, userId, { type: 'confirm', roundId: game.roundId })
  const [hat, horse] = game.tiles.filter(({ identity }) => identity === 'red')
  assert.equal(select('c', { type: 'end-turn' }), 'INVALID_CHOICE')
  select('a', { type: 'tile', tileId: hat.id })
  select('b', { type: 'tile', tileId: horse.id })
  select('c', { type: 'tile', tileId: horse.id })
  confirm('a')
  confirm('b')
  assert.deepEqual(codenamesClockOwners(game), ['c'])
  resolveCodenamesTimeout(game, () => 0)
  assert.equal(game.pendingTileId, horse.id)
  assert.ok(game.history.at(-1).votes.every(({ confirmed }) => confirmed))

  advanceCodenamesGame(game)
  advanceCodenamesGame(game)
  select('a', { type: 'tile', tileId: hat.id })
  select('b', { type: 'end-turn' })
  resolveCodenamesTimeout(game, () => 0)
  assert.equal(game.pendingTileId, hat.id)
  assert.deepEqual(game.history.at(-1).votes.at(-1), { userId: 'c', choice: null, confirmed: false })

  advanceCodenamesGame(game)
  advanceCodenamesGame(game)
  resolveCodenamesTimeout(game)
  assert.equal(game.currentTeam, 'blue')
  assert.equal(game.phase, 'clue-giving')
  assert.deepEqual(game.history.at(-2).choice, { type: 'end-turn' })
})

test('the final agent is revealed before the server publishes the winning result', () => {
  const players = [
    { userId: 'master', team: 'red', wantsSpymaster: true },
    { userId: 'operative', team: 'red' },
  ]
  const game = createCodenamesGame({ roomId: 'test', players, firstPlayerMode: 'red-first', automatedTeam: 'blue' })
  const agents = game.tiles.filter(({ identity }) => identity === 'red')
  for (const tile of agents.slice(0, -1)) tile.revealed = true
  game.remainingAgents.red = 1
  const apply = (userId, action) => applyCodenamesAction(game, userId, { roundId: game.roundId, ...action })
  assert.equal(apply('master', { type: 'clue', word: 'Forest', number: 1, turnNumber: 1 }), undefined)
  assert.equal(apply('operative', { type: 'select', choice: { type: 'tile', tileId: agents.at(-1).id } }), undefined)
  assert.equal(apply('operative', { type: 'confirm' }), undefined)
  assert.equal(advanceCodenamesGame(game), true)
  const revealed = codenamesGameView(game, 'operative')
  assert.equal(revealed.phase, 'revealing')
  assert.equal(revealed.terminalReveal, true)
  assert.equal(revealed.remainingAgents.red, 0)
  assert.equal(revealed.winner, null)
  assert.equal(revealed.tiles.filter((tile) => 'identity' in tile).length, 9)
  assert.equal(advanceCodenamesGame(game), true)
  const ended = codenamesGameView(game, 'operative')
  assert.equal(ended.phase, 'game-over')
  assert.equal(ended.terminalReveal, false)
  assert.equal(ended.winner, 'red')
  assert.equal(ended.tiles.every((tile) => 'identity' in tile), true)
  assert.equal(advanceCodenamesGame(game), false)
})

test('the most votes win even when the random draw would favor a minority', () => {
  const players = ['master', 'a', 'b', 'c', 'blue-master', 'blue-operative'].map((userId, index) => ({
    userId, displayName: userId, team: index < 4 ? 'red' : 'blue',
    wantsSpymaster: userId.endsWith('master'),
  }))
  const game = createCodenamesGame({ roomId: 'test', players, firstPlayerMode: 'red-first', automatedTeam: null })
  assert.equal(new Set(game.tiles.map(({ word }) => word)).size, 25)
  for (const [identity, count] of Object.entries({ red: 9, blue: 8, bystander: 7, assassin: 1 })) {
    assert.equal(game.tiles.filter((tile) => tile.identity === identity).length, count)
  }
  assert.equal(codenamesGameView(game, 'blue-master').tiles.every((tile) => 'identity' in tile), true)
  assert.equal(codenamesGameView(game, 'blue-operative').tiles.some((tile) => 'identity' in tile), false)
  assert.equal(applyCodenamesAction(game, 'master', { type: 'clue', word: 'Ocean', number: 1, turnNumber: 1 }), undefined)
  const firstRound = game.roundId
  const wrong = game.tiles.find(({ identity }) => identity === 'bystander')
  const correct = game.tiles.find(({ identity }) => identity === 'red')
  const select = (userId, choice) => applyCodenamesAction(game, userId, { type: 'select', roundId: game.roundId, choice })
  const confirm = (userId) => applyCodenamesAction(game, userId, { type: 'confirm', roundId: game.roundId }, () => 0.99)
  assert.equal(select('a', { type: 'end-turn' }), 'INVALID_CHOICE')
  for (const userId of ['a', 'b', 'c']) {
    assert.equal(select(userId, { type: 'tile', tileId: correct.id }), undefined)
  }
  assert.equal(confirm('a'), undefined)
  assert.equal(select('a', { type: 'tile', tileId: wrong.id }), 'VOTE_LOCKED')
  assert.equal(confirm('b'), undefined)
  assert.equal(select('c', { type: 'tile', tileId: wrong.id }), undefined)
  assert.equal(confirm('c'), undefined)
  assert.equal(game.phase, 'resolving')
  assert.equal(game.pendingTileId, correct.id)
  assert.equal(correct.revealed, false)
  assert.equal(game.remainingAgents.red, 9)
  assert.equal(codenamesGameView(game, 'a').tiles.find(({ id }) => id === correct.id).identity, undefined)
  assert.equal(confirm('c'), 'STALE_ROUND')
  assert.equal(advanceCodenamesGame(game), true)
  assert.equal(game.phase, 'revealing')
  assert.equal(correct.revealed, true)
  assert.equal(wrong.revealed, false)
  assert.equal(game.remainingAgents.red, 8)

  assert.equal(advanceCodenamesGame(game), true)
  assert.equal(game.phase, 'voting')
  assert.equal(game.clue.word, 'Ocean')
  assert.equal(game.guessesRemaining, 1)
  assert.notEqual(game.roundId, firstRound)
  assert.equal(applyCodenamesAction(game, 'a', { type: 'confirm', roundId: firstRound }), 'STALE_ROUND')
  assert.equal(select('a', { type: 'tile', tileId: correct.id }), 'INVALID_CHOICE')
  for (const userId of ['a', 'b', 'c']) {
    assert.equal(select(userId, userId === 'c' ? { type: 'tile', tileId: wrong.id } : { type: 'end-turn' }), undefined)
    assert.equal(confirm(userId), undefined)
  }
  assert.equal(game.phase, 'clue-giving')
  assert.equal(game.currentTeam, 'blue')
  assert.equal(game.clue, null)
  assert.equal(wrong.revealed, false)
})

test('ties use a random pick in tile-only and mixed tile and End Turn votes', () => {
  const players = ['master', 'a', 'b'].map((userId) => ({
    userId, team: 'red', wantsSpymaster: userId === 'master',
  }))
  const game = createCodenamesGame({ roomId: 'test', players, firstPlayerMode: 'red-first', automatedTeam: 'blue' })
  const wrong = game.tiles.find(({ identity }) => identity === 'bystander')
  const correct = game.tiles.find(({ identity }) => identity === 'red')
  const act = (userId, action) => applyCodenamesAction(game, userId, { roundId: game.roundId, ...action }, () => 0.99)
  assert.equal(act('master', { type: 'clue', word: 'Forest', number: 1, turnNumber: 1 }), undefined)
  assert.equal(act('a', { type: 'select', choice: { type: 'tile', tileId: wrong.id } }), undefined)
  assert.equal(act('b', { type: 'select', choice: { type: 'tile', tileId: correct.id } }), undefined)
  assert.equal(act('a', { type: 'confirm' }), undefined)
  assert.equal(act('b', { type: 'confirm' }), undefined)
  assert.equal(advanceCodenamesGame(game), true)
  assert.equal(correct.revealed, true)
  assert.equal(wrong.revealed, false)
  advanceCodenamesGame(game)
  assert.equal(game.phase, 'voting')
  assert.equal(game.clue.word, 'Forest')
  assert.equal(game.guessesRemaining, 1)
  assert.equal(act('a', { type: 'select', choice: { type: 'tile', tileId: correct.id } }), 'INVALID_CHOICE')
  const next = game.tiles.find(({ identity, revealed }) => identity === 'red' && !revealed)
  assert.equal(act('a', { type: 'select', choice: { type: 'end-turn' } }), undefined)
  assert.equal(act('b', { type: 'select', choice: { type: 'tile', tileId: next.id } }), undefined)
  assert.equal(act('a', { type: 'confirm' }), undefined)
  assert.equal(act('b', { type: 'confirm' }), undefined)
  assert.equal(advanceCodenamesGame(game), true)
  assert.equal(game.phase, 'revealing')
  assert.equal(next.revealed, true)
  assert.equal(game.guessesRemaining, 0)
  advanceCodenamesGame(game)
  assert.equal(game.currentTeam, 'blue')
})
