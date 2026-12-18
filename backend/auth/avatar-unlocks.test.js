import assert from 'node:assert/strict'
import test from 'node:test'
import mongoose from 'mongoose'
import { achievementAvatar as avatar } from '../../shared/avatars.mjs'
import CompletedMatch from '../models/CompletedMatch.js'
import User from '../models/User.js'
import { awardMatchAvatars } from './avatar-unlocks.js'

const midew = new mongoose.Types.ObjectId('6b1a3e9f2dda6112d569d514')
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
      includeVale: false, unlocks: otherUnlocks, matchPlayers: players,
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
