export const DEFAULT_AVATAR_ID: 'avatar_1'
export const AVATARS_UNLOCKED_EVENT: 'avatars:unlocked'
export const AVATAR_SEEN_EVENT: 'avatars:seen'
export const starterAvatarIds: readonly string[]
export const achievementAvatar: {
  readonly play10: 'global_play_10_games'
  readonly play100: 'global_play_100_games'
  readonly createRoom: 'global_host_a_game'
  readonly have10Friends: 'global_have_10_friends'
  readonly valePlay10: 'voe_play_10_games'
  readonly valeWin5: 'voe_5_wins'
  readonly valeScore70: 'voe_70_plus_score'
  readonly valeSummonAllFamilies: 'voe_summon_all_families'
  readonly splendor2Nobles: 'splendor_2_nobles'
  readonly splendor5Wins: 'splendor_5_wins'
  readonly splendor20Points: 'splendor_20_points'
  readonly splendorThanos: 'splendor_thanos'
  readonly miduck: 'miduck'
  readonly sleeplendor: 'sleeplendor'
  readonly lux: 'lux'
  readonly ttubi: 'ttubi'
  readonly chikorita: 'chikorita'
  readonly defeatedChikorita: 'defeated_chikorita'
}
export const achievementAvatarIds: readonly AchievementAvatarId[]
export type AchievementAvatarId = (typeof achievementAvatar)[keyof typeof achievementAvatar]
export type AvatarUnlockNotice = { ids: AchievementAvatarId[]; matchId?: string }
