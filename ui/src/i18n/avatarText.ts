import { achievementAvatar as avatar } from '../../../shared/avatars.mjs'
import type { AchievementAvatarId } from '../../../shared/avatars.mjs'
import type { Language } from './translations'

type AvatarText = { requirement: string; earned: string }

export const avatarText: Record<Language, Record<AchievementAvatarId, AvatarText>> = {
  en: {
    [avatar.miduck]: { requirement: 'defeat midew 1v1 in any game', earned: 'Miduck · defeat midew 1v1 in any game' },
    [avatar.play10]: { requirement: 'Finish 10 matches across any Boardom games.', earned: 'Finished 10 Boardom matches' },
    [avatar.play100]: { requirement: 'Finish 100 matches across any Boardom games.', earned: 'Finished 100 Boardom matches' },
    [avatar.createRoom]: { requirement: 'Create a game room in Boardom.', earned: 'Created a Boardom game room' },
    [avatar.have10Friends]: { requirement: 'Have 10 accepted Boardom friends at the same time.', earned: 'Reached 10 Boardom friends' },
    [avatar.valePlay10]: { requirement: 'Finish 10 Vale of Eternity matches.', earned: 'Finished 10 Vale of Eternity matches' },
    [avatar.valeWin5]: { requirement: 'Place first in 5 Vale of Eternity matches.', earned: 'Won 5 Vale of Eternity matches' },
    [avatar.valeScore70]: { requirement: 'Finish a Vale of Eternity match with at least 70 points.', earned: 'Scored 70 or more in Vale of Eternity' },
    [avatar.valeSummonAllFamilies]: {
      requirement: 'Finish a Vale of Eternity match in which you summoned a card from each of the five families: Fire, Water, Earth, Wind, and Dragon.',
      earned: 'Summoned all five families in one Vale of Eternity match',
    },
  },
  ko: {
    [avatar.miduck]: { requirement: 'midew와 1대1 이기기', earned: 'Miduck · midew와 1대1 이기기' },
    [avatar.play10]: { requirement: '게임 종류에 관계없이 10판을 끝까지 플레이하세요.', earned: '게임 10판 완료' },
    [avatar.play100]: { requirement: '게임 종류에 관계없이 100판을 끝까지 플레이하세요.', earned: '게임 100판 완료' },
    [avatar.createRoom]: { requirement: '게임 방을 직접 만드세요.', earned: '게임 방 만들기 완료' },
    [avatar.have10Friends]: { requirement: '친구 추가가 완료된 보드옴 친구를 동시에 10명 보유하세요.', earned: '친구 10명 달성' },
    [avatar.valePlay10]: { requirement: '베일 오브 이터니티 10판을 끝까지 플레이하세요.', earned: '베일 오브 이터니티 10판 완료' },
    [avatar.valeWin5]: { requirement: '베일 오브 이터니티에서 5판을 1위로 마치세요.', earned: '베일 오브 이터니티 5승 달성' },
    [avatar.valeScore70]: { requirement: '베일 오브 이터니티 한 판을 70점 이상으로 마치세요.', earned: '베일 오브 이터니티에서 70점 이상 달성' },
    [avatar.valeSummonAllFamilies]: {
      requirement: '베일 오브 이터니티 한 판에서 불, 물, 땅, 바람, 용 다섯 속성의 카드를 각각 한 장 이상 소환하고 게임을 마치세요.',
      earned: '베일 오브 이터니티 한 판에서 다섯 속성 모두 소환',
    },
  },
}
