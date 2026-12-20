import type { Language } from '../i18n/translations'
import valeBanner from '../assets/vale-of-eternity/banner.jpg'
import valeCover from '../assets/vale-of-eternity/cover.jpg'
import splendorBanner from '../assets/splendor/banner.jpg'
import splendorCover from '../assets/splendor/cover.jpg'
import { splendorCatalogText } from '../games/splendor/i18n'
import codenamesBanner from '../assets/codenames/banner.jpg'
import codenamesCover from '../assets/codenames/cover.jpg'
import coupBanner from '../assets/coup/banner.png'
import coupCover from '../assets/coup/cover.jfif'
import explodingKittensBanner from '../assets/exploding-kittens/original2.webp'
import explodingKittensCover from '../assets/exploding-kittens/original2.webp'
import secretHitlerCover from '../assets/secret-hitler/cover.webp'
import { secretHitlerTitle } from '../games/secret-hitler/i18n'
import { SECRET_HITLER_GAME_ID, SECRET_HITLER_PLAYER_COUNTS } from '../../../shared/secret-hitler-room.mjs'

export const playTimeCategories = ['short', 'medium', 'long'] as const
export const complexityTiers = ['casual', 'intermediate', 'advanced'] as const

type LocalizedText = Record<Language, string>

export type Game = {
  id: string
  title: LocalizedText
  description: LocalizedText
  players: { min: number; max: number }
  playTime: { min: number; max: number; category: typeof playTimeCategories[number] }
  complexity: typeof complexityTiers[number]
  publishedAt: number
  publisher: string
  designer: string
  artist?: string
  developer?: string
  banner?: string
  cover?: string
  rulebook?: { url: string; phases?: LocalizedText[] }
  betaTest?: boolean
}

export const games: readonly Game[] = [
  {
    id: 'vale-of-eternity',
    title: { en: 'The Vale of Eternity', ko: '베일 오브 이터니티' },
    description: {
      en: 'Draft mythical creatures and combine their abilities. Trade cards for magic stones or spend your stones to summon creatures and score points.',
      ko: '신화 속 생물을 골라 능력을 조합하세요. 카드를 마법석으로 바꾸거나, 마법석을 써서 생물을 소환하고 점수를 얻을 수 있습니다.',
    },
    players: { min: 2, max: 4 },
    playTime: { min: 30, max: 45, category: 'medium' },
    complexity: 'intermediate',
    publishedAt: 2023,
    publisher: 'Mandoo Games',
    designer: 'Eric Hong',
    artist: 'Jiahui Eva Gao, Gautier Maïa, Stefano Martinuz, Erica Tormen, Jens Wiese',
    banner: valeBanner,
    cover: valeCover,
    rulebook: {
      url: 'https://renegadegamestudios.com/content/File%20Storage%20for%20site/Rulebooks/Vale%20of%20Eternity/VoE_Rulebook_WEB.pdf',
      phases: [
        {
          en: 'Hunting. Choose one creature in turn order, then choose a second in reverse order.',
          ko: '사냥 단계. 차례대로 생물을 한 장씩 고른 다음, 역순으로 한 장씩 더 고릅니다.',
        },
        {
          en: 'Action. Sell your chosen creatures for stones or take them into your hand. Spend stones to summon creatures from your hand.',
          ko: '행동 단계. 고른 생물을 팔아 마법석을 얻거나 손으로 가져옵니다. 마법석을 써서 손에 있는 생물을 소환합니다.',
        },
        {
          en: 'Resolution. Use your summoned creatures’ active abilities. After round ten, or any round that ends with a player on at least 60 points, the highest score wins. Break ties by counting summoned creatures.',
          ko: '해결 단계. 소환한 생물의 활성 효과를 사용합니다. 10라운드가 끝나거나 라운드 종료 시 60점 이상인 플레이어가 있으면, 가장 높은 점수를 얻은 플레이어가 승리합니다. 동점이면 소환한 생물이 더 많은 플레이어가 이깁니다.',
        },
      ],
    },
  },
  {
    id: 'splendor',
    ...splendorCatalogText,
    players: { min: 2, max: 4 },
    playTime: { min: 30, max: 30, category: 'medium' },
    complexity: 'casual',
    publishedAt: 2014,
    publisher: 'Space Cowboys',
    designer: 'Marc André',
    artist: 'Pascal Quidault',
    banner: splendorBanner,
    cover: splendorCover,
    rulebook: {
      url: 'https://cdn.svc.asmodee.net/production-spacecowboys/uploads/2025/10/SCSPL01EN_SPLENDOR_RULES_LIGHT.pdf',
    },
  },
  {
    id: 'codenames',
    title: { en: 'Codenames', ko: '코드네임' },
    description: {
      en: 'Use one-word clues to help your teammates pick out your agents from a grid of words. Avoid the other team’s agents and the assassin.',
      ko: '한 단어로 힌트를 주어 팀원이 단어 카드 사이에서 아군 요원을 찾도록 도우세요. 상대 팀 요원과 암살자는 피해야 합니다.',
    },
    players: { min: 4, max: 8 },
    playTime: { min: 15, max: 15, category: 'short' },
    complexity: 'casual',
    publishedAt: 2015,
    publisher: 'Czech Games Edition',
    designer: 'Vlaada Chvátil',
    artist: 'Tomáš Kučerovský, Filip Murmak',
    developer: 'Czech Games Edition',
    banner: codenamesBanner,
    cover: codenamesCover,
  },
  {
    id: SECRET_HITLER_GAME_ID,
    title: secretHitlerTitle,
    description: {
      en: 'In this social deduction game set in 1930s Germany, players vote on governments while hiding their allegiances. The liberals must work out whom to trust before the fascists can bring Hitler to power.',
      ko: '1930년대 독일을 배경으로 한 사회적 추리 게임입니다. 플레이어는 자신의 소속을 숨기고 새 정부를 뽑는 투표에 참여합니다. 자유주의자들은 파시스트가 히틀러를 권력에 앉히기 전에 누구를 믿을지 판단해야 합니다.',
    },
    players: { min: SECRET_HITLER_PLAYER_COUNTS[0], max: SECRET_HITLER_PLAYER_COUNTS[5] },
    playTime: { min: 45, max: 45, category: 'medium' },
    complexity: 'casual',
    publishedAt: 2016,
    publisher: 'Goat Wolf & Cabbage',
    designer: 'Mike Boxleiter, Tommy Maranges, Max Temkin',
    artist: 'Mackenzie Schubert',
    banner: secretHitlerCover,
    cover: secretHitlerCover,
  },
  {
    id: 'coup',
    title: { en: 'Coup', ko: '쿠' },
    description: {
      en: 'Claim secret roles to gain coins and influence. Decide when to challenge someone else’s claim as you try to be the last player with influence.',
      ko: '숨겨진 역할을 내세워 동전과 영향력을 얻으세요. 상대의 주장을 언제 의심할지 판단하며 끝까지 영향력을 지켜야 합니다.',
    },
    players: { min: 2, max: 6 },
    playTime: { min: 15, max: 15, category: 'short' },
    complexity: 'casual',
    publishedAt: 2012,
    publisher: 'La Mame Games',
    designer: 'Rikki Tahta',
    rulebook: { url: 'https://officialgamerules.org/wp-content/uploads/2025/02/Coup-Rulebook.pdf' },
    banner: coupBanner,
    cover: coupCover,
    betaTest: true,
  },
  {
    id: 'exploding-kittens',
    title: { en: 'Exploding Kittens: Party Pack', ko: '익스플로딩 키튼: 파티팩' },
    description: {
      en: 'Draw cards and use tricks to avoid an Exploding Kitten. Save a Defuse for when you need it and try to outlast everyone else.',
      ko: '카드를 뽑고 여러 효과를 이용해 폭발하는 고양이를 피하세요. 위기에 대비해 해체 카드를 아껴 두고 최후까지 살아남으세요.',
    },
    players: { min: 2, max: 10 },
    playTime: { min: 15, max: 15, category: 'short' },
    complexity: 'casual',
    publishedAt: 2017,
    publisher: 'Exploding Kittens',
    designer: 'Matthew Inman, Elan Lee, Shane Small',
    artist: 'Matthew Inman',
    rulebook: { url: 'https://dumekj556jp75.cloudfront.net/ek-party-pack/EK_Party_Pack-Rules_wAttack.pdf' },
    banner: explodingKittensBanner,
    cover: explodingKittensCover,
    betaTest: true,
  },
]
