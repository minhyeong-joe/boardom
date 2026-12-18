export const DEFAULT_AVATAR_ID = 'avatar_1'
export const AVATARS_UNLOCKED_EVENT = 'avatars:unlocked'
export const AVATAR_SEEN_EVENT = 'avatars:seen'
export const starterAvatarIds = Array.from({ length: 7 }, (_, index) => `avatar_${index + 1}`)

export const achievementAvatar = {
  play10: 'global_play_10_games',
  play100: 'global_play_100_games',
  createRoom: 'global_host_a_game',
  have10Friends: 'global_have_10_friends',
  valePlay10: 'voe_play_10_games',
  valeWin5: 'voe_5_wins',
  valeScore70: 'voe_70_plus_score',
  valeSummonAllFamilies: 'voe_summon_all_families',
  splendor2Nobles: 'splendor_2_nobles',
  splendor5Wins: 'splendor_5_wins',
  splendor20Points: 'splendor_20_points',
  splendorThanos: 'splendor_thanos',
  miduck: 'miduck',
  sleeplendor: 'sleeplendor',
  lux: 'lux',
  ttubi: 'ttubi',
  chikorita: 'chikorita',
  defeatedChikorita: 'defeated_chikorita',
}

export const achievementAvatarIds = Object.values(achievementAvatar)
