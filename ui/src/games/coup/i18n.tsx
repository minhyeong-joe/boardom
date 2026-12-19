import type { Language } from '../../i18n/translations'
import type { CoupRole, CoupTurnAction } from './pieces'

type CoupText = {
  roles: Record<CoupRole, string>
  abilities: Record<CoupRole, string>
  actions: Record<CoupTurnAction, string>
  generalActionHelp: Record<'income' | 'foreign-aid' | 'coup', string>
  actionPanel: string
  table: string
  otherPlayers: string
  faceDown: string
  revealedRole: (role: string) => string
  coins: (count: number) => string
  court: string
  courtCards: (count: number) => string
  treasury: string
  you: string
  turn: string
  target: string
  responding: string
  eliminated: string
  challenge: string
  block: string
  blockAs: (role: string) => string
  pass: string
  waiting: string
  stealAmount: string
}

export const coupText = {
  en: {
    roles: { duke: 'Duke', assassin: 'Assassin', captain: 'Captain', ambassador: 'Ambassador', contessa: 'Contessa' },
    abilities: {
      duke: 'Take 3 coins as Tax. Can block Foreign Aid.',
      assassin: 'Pay 3 coins to attempt to make another player lose 1 influence.',
      captain: 'Steal up to 2 coins from another player. Can block Steal against you.',
      ambassador: 'Draw 2 Court cards and return 2 after choosing what to keep. Can block Steal against you.',
      contessa: 'Can block Assassinate against you.',
    },
    actions: {
      income: 'Income', 'foreign-aid': 'Foreign Aid', coup: 'Coup', tax: 'Tax',
      assassinate: 'Assassinate', steal: 'Steal', exchange: 'Exchange',
    },
    generalActionHelp: {
      income: 'Take 1 coin from the Treasury.',
      'foreign-aid': 'Take 2 coins from the Treasury. A Duke can block it.',
      coup: 'Pay 7 coins to make another player lose 1 influence.',
    },
    actionPanel: 'Actions',
    table: 'Coup table',
    otherPlayers: 'Other players',
    faceDown: 'Face-down influence',
    revealedRole: (role) => `${role}, revealed influence`,
    coins: (count) => `${count} ${count === 1 ? 'coin' : 'coins'}`,
    court: 'Court deck',
    courtCards: (count) => `${count} ${count === 1 ? 'card' : 'cards'}`,
    treasury: 'Treasury',
    you: 'You',
    turn: 'Current turn',
    target: 'Target',
    responding: 'Responding',
    eliminated: 'Eliminated',
    challenge: 'Challenge',
    block: 'Block',
    blockAs: (role) => `Block as ${role}`,
    pass: 'Pass',
    waiting: 'Waiting for other players',
    stealAmount: 'Up to +2',
  },
  ko: {
    roles: { duke: '공작', assassin: '암살자', captain: '사령관', ambassador: '대사', contessa: '백작부인' },
    abilities: {
      duke: '세금 징수로 동전 3개를 받습니다. 해외 원조를 차단할 수 있습니다.',
      assassin: '동전 3개를 내고 다른 플레이어의 영향력 1개를 제거하려고 시도합니다.',
      captain: '다른 플레이어의 동전을 최대 2개 가져옵니다. 자신을 대상으로 한 강탈을 차단할 수 있습니다.',
      ambassador: '궁정 덱에서 카드 2장을 뽑고, 보유할 카드를 정한 뒤 2장을 돌려줍니다. 자신을 대상으로 한 강탈을 차단할 수 있습니다.',
      contessa: '자신을 대상으로 한 암살을 차단할 수 있습니다.',
    },
    actions: {
      income: '수입', 'foreign-aid': '해외 원조', coup: '쿠데타', tax: '세금 징수',
      assassinate: '암살', steal: '강탈', exchange: '교환',
    },
    generalActionHelp: {
      income: '국고에서 동전 1개를 받습니다.',
      'foreign-aid': '국고에서 동전 2개를 받습니다. 공작이 차단할 수 있습니다.',
      coup: '동전 7개를 내고 다른 플레이어의 영향력 1개를 제거합니다.',
    },
    actionPanel: '행동',
    table: '쿠 게임판',
    otherPlayers: '다른 플레이어',
    faceDown: '뒤집힌 영향력 카드',
    revealedRole: (role) => `${role}, 공개된 영향력 카드`,
    coins: (count) => `동전 ${count}개`,
    court: '궁정 덱',
    courtCards: (count) => `카드 ${count}장`,
    treasury: '국고',
    you: '나',
    turn: '현재 차례',
    target: '대상',
    responding: '응답 중',
    eliminated: '탈락',
    challenge: '도전',
    block: '차단',
    blockAs: (role) => `차단 · ${role}`,
    pass: '넘기기',
    waiting: '다른 플레이어를 기다리는 중',
    stealAmount: '최대 +2',
  },
} satisfies Record<Language, CoupText>

export const coupPreviewText = {
  en: {
    title: 'Component preview',
    scenario: 'Scenario',
    scenarios: { turn: 'Choose action', challenge: 'Challenge window', block: 'Block window', waiting: 'Waiting' },
    claims: {
      turn: 'Choose an action for your turn.',
      challenge: 'Mint claims Captain and tries to steal from you.',
      block: 'Mint’s Steal is ready to resolve. You may block it.',
      waiting: 'Mint’s turn is in progress.',
    },
    influence: 'Influence cards',
    coupCost: 'Requires 7 coins',
    choice: (label: string) => `Selected: ${label}`,
    reset: 'Reset choice',
    restartTimer: 'Restart timer',
    names: ['Mint', 'Sky', 'Luna', 'Robin', 'Jay'],
  },
  ko: {
    title: '컴포넌트 미리보기',
    scenario: '상황',
    scenarios: { turn: '행동 선택', challenge: '도전 기회', block: '차단 기회', waiting: '대기 중' },
    claims: {
      turn: '내 차례에 할 행동을 선택하세요.',
      challenge: '민트가 사령관을 주장하며 내 동전을 강탈하려고 합니다.',
      block: '민트의 강탈을 차단할 수 있습니다.',
      waiting: '민트의 차례입니다.',
    },
    influence: '영향력 카드',
    coupCost: '동전 7개 필요',
    choice: (label: string) => `선택: ${label}`,
    reset: '선택 초기화',
    restartTimer: '타이머 다시 시작',
    names: ['민트', '하늘', '루나', '로빈', '제이'],
  },
} satisfies Record<Language, {
  title: string
  scenario: string
  scenarios: Record<'turn' | 'challenge' | 'block' | 'waiting', string>
  claims: Record<'turn' | 'challenge' | 'block' | 'waiting', string>
  influence: string
  coupCost: string
  choice: (label: string) => string
  reset: string
  restartTimer: string
  names: readonly string[]
}>
