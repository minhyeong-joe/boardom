import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseSecretHitlerBotAction, nextSecretHitlerBotAction } from './bots.js'
import { advanceSecretHitlerExecutiveFeedback, advanceSecretHitlerRoundFeedback, applySecretHitlerAction, createSecretHitlerGame } from './game.js'

test('bots use their authorized team knowledge to pursue immediate wins and favorable policies', () => {
  const view = {
    round: 4,
    policies: { liberal: 3, fascist: 3 },
    private: { party: 'fascist', role: 'fascist', knownRoles: [{ userId: 'hitler', role: 'hitler' }], history: [] },
  }
  const choose = (decision) => chooseSecretHitlerBotAction({ ...view, private: { ...view.private, decision } }, 'bot')
  assert.deepEqual(choose({ type: 'nominate', targetUserIds: ['other', 'hitler'] }), { type: 'nominate', targetUserId: 'hitler' })
  assert.deepEqual(choose({ type: 'use-power', power: 'execution', targetUserIds: ['hitler', 'other'] }), { type: 'use-power', targetUserId: 'other' })
  const policies = [{ id: 'l', party: 'liberal' }, { id: 'f', party: 'fascist' }]
  assert.deepEqual(choose({ type: 'discard', policies }), { type: 'discard', policyId: 'l' })
  assert.deepEqual(choose({ type: 'enact', policies, canRequestVeto: true }), { type: 'enact', policyId: 'f' })
  assert.deepEqual(choose({ type: 'enact', policies: [policies[0], { ...policies[0], id: 'l2' }], canRequestVeto: true }), { type: 'request-veto' })
})

test('bot turns form complete legal matches across all supported table sizes', () => {
  for (let count = 5; count <= 10; count++) {
    const players = Array.from({ length: count }, (_, index) => ({ userId: `bot-${index}`, isBot: true }))
    let seed = count
    const pickIndex = (limit) => {
      seed = (Math.imul(1_664_525, seed) + 1_013_904_223) >>> 0
      return seed % limit
    }
    const game = createSecretHitlerGame({ roomId: 'bot-test', players, pickIndex })
    for (let step = 0; !game.result && step < 500; step++) {
      if (advanceSecretHitlerExecutiveFeedback(game) || advanceSecretHitlerRoundFeedback(game)) continue
      const move = nextSecretHitlerBotAction(game)
      assert.ok(move, `Expected a legal bot turn from ${game.phase}`)
      assert.equal(applySecretHitlerAction(game, move.userId, game.decisionId, move.action), undefined)
    }
    assert.ok(game.result?.winner)
  }
})
