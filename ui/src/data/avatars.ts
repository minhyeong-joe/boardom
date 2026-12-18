import { achievementAvatar, achievementAvatarIds, starterAvatarIds } from '../../../shared/avatars.mjs'
import type { AchievementAvatarId } from '../../../shared/avatars.mjs'
import avatar1 from '../assets/avatar_1.png'
import avatar2 from '../assets/avatar_2.png'
import avatar3 from '../assets/avatar_3.png'
import avatar4 from '../assets/avatar_4.png'
import avatar5 from '../assets/avatar_5.png'
import avatar6 from '../assets/avatar_6.png'
import avatar7 from '../assets/avatar_7.png'
import play10 from '../assets/unlockable_avatars/global_play_10_games.png'
import play100 from '../assets/unlockable_avatars/global_play_100_games.png'
import createRoom from '../assets/unlockable_avatars/global_host_a_game.png'
import have10Friends from '../assets/unlockable_avatars/global_have_10_friends.png'
import valePlay10 from '../assets/unlockable_avatars/voe_play_10_games.png'
import valeWin5 from '../assets/unlockable_avatars/voe_5_wins.png'
import valeScore70 from '../assets/unlockable_avatars/voe_70+_scores.png'
import valeSummonAllFamilies from '../assets/unlockable_avatars/voe_summon_all_families.png'
import splendor2Nobles from '../assets/unlockable_avatars/splendor_2_nobles.png'
import splendor5Wins from '../assets/unlockable_avatars/splendor_5_wins.png'
import splendor20Points from '../assets/unlockable_avatars/splendor_20_points.png'
import splendorThanos from '../assets/unlockable_avatars/splendor_thanos.png'
import miduck from '../assets/unlockable_avatars/miduck.png'
import sleeplendor from '../assets/unlockable_avatars/Sleeplendor.png'
import lux from '../assets/unlockable_avatars/lux.png'
import ttubi from '../assets/unlockable_avatars/ttubi.png'
import chikorita from '../assets/unlockable_avatars/chikorita.png'
import defeatedChikorita from '../assets/unlockable_avatars/defeated_chikorita.png'

const starterArtwork = [avatar1, avatar2, avatar3, avatar4, avatar5, avatar6, avatar7]
const achievementArtwork: Record<AchievementAvatarId, string> = {
  [achievementAvatar.play10]: play10,
  [achievementAvatar.play100]: play100,
  [achievementAvatar.createRoom]: createRoom,
  [achievementAvatar.have10Friends]: have10Friends,
  [achievementAvatar.valePlay10]: valePlay10,
  [achievementAvatar.valeWin5]: valeWin5,
  [achievementAvatar.valeScore70]: valeScore70,
  [achievementAvatar.valeSummonAllFamilies]: valeSummonAllFamilies,
  [achievementAvatar.splendor2Nobles]: splendor2Nobles,
  [achievementAvatar.splendor5Wins]: splendor5Wins,
  [achievementAvatar.splendor20Points]: splendor20Points,
  [achievementAvatar.splendorThanos]: splendorThanos,
  [achievementAvatar.miduck]: miduck,
  [achievementAvatar.sleeplendor]: sleeplendor,
  [achievementAvatar.lux]: lux,
  [achievementAvatar.ttubi]: ttubi,
  [achievementAvatar.chikorita]: chikorita,
  [achievementAvatar.defeatedChikorita]: defeatedChikorita,
}

type Avatar = { id: string; image: string; achievement?: AchievementAvatarId }

export const avatars: Avatar[] = [
  ...starterAvatarIds.map((id, index) => ({ id, image: starterArtwork[index] })),
  ...achievementAvatarIds.map((id) => ({ id, image: achievementArtwork[id], achievement: id })),
]

export function getAvatar(id?: string) {
  return avatars.find((avatar) => avatar.id === id) ?? avatars[0]
}
