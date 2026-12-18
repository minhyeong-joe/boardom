import { achievementAvatar as avatar } from '../../../shared/avatars.mjs'
import type { AchievementAvatarId } from '../../../shared/avatars.mjs'
import type { Language } from './translations'

type AvatarText = { requirement: string; earned: string }

export const avatarText: Record<Language, Record<AchievementAvatarId, AvatarText>> = {
  en: {
    [avatar.miduck]: { requirement: 'Miduck · defeat midew 1v1 in any game', earned: 'Miduck · defeat midew 1v1 in any game' },
    [avatar.sleeplendor]: { requirement: 'Sleeplendor · Defeat sleepisgood 1v1 in Fast Splendor.', earned: 'Sleeplendor · Defeated sleepisgood 1v1 in Fast Splendor' },
    [avatar.lux]: { requirement: 'Final Spark · Defeat yaa 1v1 in Vale of Eternity.', earned: 'Final Spark · Defeated yaa 1v1 in Vale of Eternity' },
    [avatar.ttubi]: { requirement: 'Ttubie · Execute ttubie in Secret Hitler.', earned: 'Ttubie · Executed ttubie in Secret Hitler' },
    [avatar.chikorita]: { requirement: 'Chikorita', earned: 'Chikorita' },
    [avatar.defeatedChikorita]: { requirement: 'Prep Chikorita · Finish ahead of Chikorita in any game.', earned: 'Prep Chikorita · Finished ahead of Chikorita' },
    [avatar.play10]: { requirement: 'Finish 10 matches across any Boardom games.', earned: 'Finished 10 Boardom matches' },
    [avatar.play100]: { requirement: 'Finish 100 matches across any Boardom games.', earned: 'Finished 100 Boardom matches' },
    [avatar.createRoom]: { requirement: 'Create a game room in Boardom.', earned: 'Created a Boardom game room' },
    [avatar.have10Friends]: { requirement: 'Have 10 accepted Boardom friends at the same time.', earned: 'Reached 10 Boardom friends' },
    [avatar.valePlay10]: { requirement: 'Finish 10 Vale of Eternity matches.', earned: 'Finished 10 Vale of Eternity matches' },
    [avatar.valeWin5]: { requirement: 'Place first in 5 Vale of Eternity matches.', earned: 'Won 5 Vale of Eternity matches' },
    [avatar.valeScore70]: { requirement: 'Reach at least 70 points in a Vale of Eternity match.', earned: 'Scored 70 or more in Vale of Eternity' },
    [avatar.valeSummonAllFamilies]: {
      requirement: 'Summon a card from each of the five families in one Vale of Eternity match: Fire, Water, Earth, Wind, and Dragon.',
      earned: 'Summoned all five families in one Vale of Eternity match',
    },
    [avatar.splendor2Nobles]: { requirement: 'Invite at least 2 nobles in one Splendor game.', earned: 'Invited 2 nobles in one Splendor game' },
    [avatar.splendor5Wins]: { requirement: 'Place 1st in 5 Splendor games.', earned: 'Placed 1st in 5 Splendor games' },
    [avatar.splendor20Points]: { requirement: 'Reach 20 or more prestige points in a 15-prestige Splendor game.', earned: 'Reached 20 prestige in a 15-prestige Splendor game' },
    [avatar.splendorThanos]: { requirement: 'Thanos · Buy at least one development card of each of the five bonus colors in a single game.', earned: 'Thanos · Bought development cards of all five bonus colors in one game' },
  },
  ko: {
    [avatar.miduck]: { requirement: '미덕 · midew와 1대1 이기기', earned: '미덕 · midew와 1대1 이기기' },
    [avatar.sleeplendor]: { requirement: '슬리플랜더 · 스플렌더 스겜모드에서 sleepisgood 1대1 이기기', earned: '슬리플랜더 · 스플렌더 스겜모드에서 sleepisgood 1대1 승리' },
    [avatar.lux]: { requirement: '최후의 섬광 · 베일 오브 이터니티에서 yaa 1대1 이기기', earned: '최후의 섬광 · 베일 오브 이터니티에서 yaa 1대1 승리' },
    [avatar.ttubi]: { requirement: '뚜비 · 시크릿 히틀러에서 ttubie 처형하기', earned: '뚜비 · 시크릿 히틀러에서 ttubie 처형' },
    [avatar.chikorita]: { requirement: '치코리타', earned: '치코리타' },
    [avatar.defeatedChikorita]: { requirement: '치코리타 손질 · 아무 게임에서 Chikorita보다 높은 순위로 마치기', earned: '치코리타 손질 · Chikorita보다 높은 순위 달성' },
    [avatar.play10]: { requirement: '게임 종류에 관계없이 10판을 끝까지 플레이하세요.', earned: '게임 10판 완료' },
    [avatar.play100]: { requirement: '게임 종류에 관계없이 100판을 끝까지 플레이하세요.', earned: '게임 100판 완료' },
    [avatar.createRoom]: { requirement: '게임 방을 직접 만드세요.', earned: '게임 방 만들기 완료' },
    [avatar.have10Friends]: { requirement: '친구 추가가 완료된 보드옴 친구를 동시에 10명 보유하세요.', earned: '친구 10명 달성' },
    [avatar.valePlay10]: { requirement: '베일 오브 이터니티 10판을 끝까지 플레이하세요.', earned: '베일 오브 이터니티 10판 완료' },
    [avatar.valeWin5]: { requirement: '베일 오브 이터니티에서 5판을 1위로 마치세요.', earned: '베일 오브 이터니티 5승 달성' },
    [avatar.valeScore70]: { requirement: '베일 오브 이터니티 한 판에서 70점 이상을 달성하세요.', earned: '베일 오브 이터니티에서 70점 이상 달성' },
    [avatar.valeSummonAllFamilies]: {
      requirement: '베일 오브 이터니티 한 판에서 불, 물, 땅, 바람, 용 다섯 속성의 카드를 각각 한 장 이상 소환하세요.',
      earned: '베일 오브 이터니티 한 판에서 다섯 속성 모두 소환',
    },
    [avatar.splendor2Nobles]: { requirement: '스플렌더 한 판에서 귀족을 2명 이상 초대하세요.', earned: '스플렌더 한 판에서 귀족 2명 초대' },
    [avatar.splendor5Wins]: { requirement: '스플렌더에서 5판을 1위로 마치세요.', earned: '스플렌더 5판에서 1위 달성' },
    [avatar.splendor20Points]: { requirement: '스플렌더 15점 모드에서 20점 이상을 달성하세요.', earned: '스플렌더 15점 모드에서 20점 달성' },
    [avatar.splendorThanos]: { requirement: '타노스 · 한 게임에서 다섯 가지 보너스 색상의 개발 카드를 각각 한 장 이상 구매하세요.', earned: '타노스 · 한 게임에서 다섯 가지 보너스 색상의 개발 카드 구매' },
  },
}
