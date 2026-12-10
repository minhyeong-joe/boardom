import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceCodenamesGame, applyCodenamesAction, codenamesGameView, createCodenamesGame } from './game.js'

test('weighted voting can pick a minority choice and a correct guess keeps the clue', () => {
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
    assert.equal(select(userId, { type: 'tile', tileId: wrong.id }), undefined)
  }
  assert.equal(confirm('a'), undefined)
  assert.equal(select('a', { type: 'tile', tileId: correct.id }), 'VOTE_LOCKED')
  assert.equal(confirm('b'), undefined)
  assert.equal(select('c', { type: 'tile', tileId: correct.id }), undefined)
  assert.equal(confirm('c'), undefined)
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
    assert.equal(select(userId, { type: 'end-turn' }), undefined)
    assert.equal(confirm(userId), undefined)
  }
  assert.equal(game.phase, 'clue-giving')
  assert.equal(game.currentTeam, 'blue')
  assert.equal(game.clue, null)
})
