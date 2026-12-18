import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose from 'mongoose'
import { achievementAvatar as avatar } from '../../shared/avatars.mjs'
import { CODENAMES_GAME_ID } from '../../shared/codenames-room.mjs'
import { SPLENDOR_GAME_ID } from '../games/splendor/results.js'
import { VALE_GAME_ID } from '../games/vale-of-eternity/socket/game-id.js'
import CompletedMatch from '../models/CompletedMatch.js'
import User from '../models/User.js'
import { awardMatchAvatars, canSelectAvatar } from './avatar-unlocks.js'

const midew = new mongoose.Types.ObjectId('6b1a3e9f2dda6112d569d514')
const chikorita = new mongoose.Types.ObjectId('6b1a6f8d84f75b880ca4f1ea')
const challenger = new mongoose.Types.ObjectId()
const other = new mongoose.Types.ObjectId()
const otherUnlocks = [avatar.play10, avatar.play100]

test('Miduck requires a win against the designated account in a two-player match', async (t) => {
  const award = t.mock.method(User, 'findOneAndUpdate', ({ _id }, { $addToSet }) => ({
    lean: async () => {
      assert.equal(String(_id), String(challenger))
      assert.deepEqual($addToSet.avatarUnlocks.$each, [avatar.miduck])
      return { avatarUnlocks: otherUnlocks }
    },
  }))
  const player = (userId, rank) => ({ userId, rank })
  const cases = [
    { players: [player(challenger, 1), player(midew, 2)], earned: [avatar.miduck] },
    { players: [player(challenger, 1), player(other, 1), player(midew, 2)], earned: [] },
    { players: [player(challenger, 1), player(midew, 2), { status: 'forfeited' }], earned: [] },
    { players: [player(challenger, 1), player(midew, 1)], earned: [] },
    { players: [player(other, 1), player(challenger, 2), player(midew, 3)], earned: [] },
    { players: [player(challenger, 1), { ...player(other, 2), displayName: 'midew' }], earned: [] },
    { players: [player(challenger, 1), { userId: midew, status: 'forfeited' }], earned: [] },
  ]
  for (const { players, earned } of cases) {
    assert.deepEqual(await awardMatchAvatars(String(challenger), {
      unlocks: otherUnlocks, match: { gameId: 'test-game', players },
    }), earned)
  }
  assert.equal(award.mock.callCount(), 1)
})

test('refreshing avatar unlocks skips Miduck even when there is an earlier win', async (t) => {
  const previousWin = t.mock.method(CompletedMatch, 'exists', () => ({ setOptions: async () => ({ _id: 'previous-win' }) }))
  const award = t.mock.method(User, 'findOneAndUpdate', () => ({ lean: async () => ({ avatarUnlocks: otherUnlocks }) }))
  const unlocks = [...otherUnlocks, avatar.valePlay10, avatar.valeWin5, avatar.valeScore70, avatar.valeSummonAllFamilies]

  assert.deepEqual(await awardMatchAvatars(challenger, { unlocks }), [])
  assert.equal(previousWin.mock.callCount(), 0)
  assert.equal(award.mock.callCount(), 0)
})

test('Sleeplendor and Final Spark require wins against the designated opponent in the specified game and pace', async (t) => {
  const writes = []
  const unlocks = [...otherUnlocks, avatar.valePlay10, avatar.valeWin5]
  t.mock.method(User, 'findOneAndUpdate', (_filter, { $addToSet }) => ({
    lean: async () => {
      writes.push(...$addToSet.avatarUnlocks.$each)
      return { avatarUnlocks: unlocks }
    },
  }))
  const sleeper = { userId: '6b1b69359a1a78f059c69f31', rank: 2 }
  const spark = { userId: '6b18ec566f186b46db4fc7d8', rank: 2 }
  const winner = { userId: challenger, rank: 1 }
  const splendor = { gameId: SPLENDOR_GAME_ID, pace: 'fast', players: [winner, sleeper] }
  const vale = { gameId: VALE_GAME_ID, players: [winner, spark] }
  const check = (match) => awardMatchAvatars(challenger, { match, unlocks })

  assert.deepEqual(await check(splendor), [avatar.sleeplendor])
  assert.deepEqual(await check(vale), [avatar.lux])
  assert.deepEqual(await check({ ...splendor, pace: 'slow' }), [])
  assert.deepEqual(await check({ ...splendor, players: [...splendor.players, { userId: other, rank: 3 }] }), [])
  assert.deepEqual(await check({ ...vale, players: [winner, sleeper] }), [])
  assert.deepEqual(await check({ ...splendor, players: [winner, spark] }), [])
  assert.deepEqual(await check({ ...vale, players: [winner, { ...spark, rank: 1 }] }), [])
  assert.deepEqual(await check({ ...vale, players: [winner, { userId: other, rank: 2, displayName: '규귤' }] }), [])
  assert.deepEqual(writes, [avatar.sleeplendor, avatar.lux])
})

test('the Chikorita owner and challenge avatars have mutually exclusive eligibility', () => {
  assert.equal(canSelectAvatar(avatar.chikorita, [], chikorita), true)
  assert.equal(canSelectAvatar(avatar.chikorita, [avatar.chikorita], challenger), false)
  assert.equal(canSelectAvatar(avatar.defeatedChikorita, [avatar.defeatedChikorita], chikorita), false)
  assert.equal(canSelectAvatar(avatar.defeatedChikorita, [], challenger), false)
  assert.equal(canSelectAvatar(avatar.defeatedChikorita, [avatar.defeatedChikorita], challenger), true)
})

test('Prep Chikorita is earned by players who finish ahead of Chikorita', async (t) => {
  const award = t.mock.method(User, 'findOneAndUpdate', (_filter, { $addToSet }) => ({
    lean: async () => {
      assert.deepEqual($addToSet.avatarUnlocks.$each, [avatar.defeatedChikorita])
      return { avatarUnlocks: otherUnlocks }
    },
  }))
  const winner = { userId: challenger, rank: 1 }
  const loser = { userId: chikorita, displayName: 'Renamed player', rank: 2 }
  const check = (gameId, players, unlocks = otherUnlocks, userId = challenger) => awardMatchAvatars(userId, {
    match: { gameId, players }, unlocks,
  })

  assert.deepEqual(await check(SPLENDOR_GAME_ID, [winner, loser]), [avatar.defeatedChikorita])
  const fourth = new mongoose.Types.ObjectId()
  const standings = [winner, { userId: other, rank: 2 }, { ...loser, rank: 3 }, { userId: fourth, rank: 4 }]
  assert.deepEqual(await check('future-game', standings), [avatar.defeatedChikorita])
  assert.deepEqual(await check('future-game', standings, otherUnlocks, other), [avatar.defeatedChikorita])
  assert.deepEqual(await check('future-game', standings, otherUnlocks, fourth), [])
  assert.deepEqual(await check(CODENAMES_GAME_ID, [winner, { userId: other, rank: 1 }, loser]), [avatar.defeatedChikorita])
  assert.deepEqual(await check(CODENAMES_GAME_ID, [winner, { ...loser, rank: 1 }, { userId: other, rank: 2 }]), [])
  assert.deepEqual(await check(SPLENDOR_GAME_ID, [{ ...winner, rank: 2 }, { userId: other, rank: 1 }, loser]), [])
  assert.deepEqual(await check(SPLENDOR_GAME_ID, [winner, { userId: other, displayName: 'Chikorita', rank: 2 }]), [])
  assert.deepEqual(await check(SPLENDOR_GAME_ID, [winner, { userId: chikorita, status: 'forfeited' }]), [])
  assert.deepEqual(await check(SPLENDOR_GAME_ID, [winner, loser], [...otherUnlocks, avatar.defeatedChikorita]), [])
  assert.equal(award.mock.callCount(), 4)
})

test('Splendor win avatar counts only new first-place results and awards on the fifth win', async (t) => {
  let trackedWins = 4
  const count = t.mock.method(CompletedMatch, 'countDocuments', (filter) => {
    assert.deepEqual(filter, {
      gameId: SPLENDOR_GAME_ID, tracksSplendorWins: true,
      players: { $elemMatch: { userId: challenger, rank: 1 } },
    })
    return { limit: (limit) => ({ setOptions: async () => Math.min(limit, trackedWins) }) }
  })
  const award = t.mock.method(User, 'findOneAndUpdate', (_filter, { $addToSet }) => ({
    lean: async () => {
      assert.deepEqual($addToSet.avatarUnlocks.$each, [avatar.splendor5Wins])
      return { avatarUnlocks: otherUnlocks }
    },
  }))
  const match = { gameId: SPLENDOR_GAME_ID, players: [{ userId: challenger, rank: 1 }] }
  const check = (result) => awardMatchAvatars(challenger, { unlocks: otherUnlocks, match: result })

  assert.deepEqual(await check(match), [])
  assert.deepEqual(await check({ ...match, tracksSplendorWins: true, players: [{ userId: challenger, rank: 2 }] }), [])
  assert.equal(count.mock.callCount(), 0)

  const currentMatch = { ...match, tracksSplendorWins: true }
  assert.deepEqual(await check(currentMatch), [])
  trackedWins += 1
  assert.deepEqual(await check(currentMatch), [avatar.splendor5Wins])
  assert.equal(award.mock.callCount(), 1)
})
