import { COUP_FIRST_PLAYER_MODES } from '../../../../shared/coup-room.mjs'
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

export const coupRoomText = {
  en: {
    firstPlayerMode: 'First player',
    firstPlayerModeHelp: 'How the first player is chosen',
    firstPlayer: {
      rotating: { label: 'Rotating', description: 'The starting seat advances by one each game.' },
      randomized: { label: 'Random', description: 'A player is picked at random to go first each game.' },
    },
    paceHelp: {
      label: 'Time limits by pace',
      descriptions: {
        slow: '45 seconds to choose an action, 12 to respond, and 20 to make a private choice.',
        fast: '25 seconds to choose an action, 7 to respond, and 10 to make a private choice.',
      },
    },
    placeholder: 'Match play is coming soon.',
    errors: {
      INVALID_PAYLOAD: 'Check the room settings and try again.',
      WRONG_PASSWORD: 'The room password is incorrect.',
      ROOM_NOT_FOUND: 'This room is no longer available.',
      ROOM_FULL: 'The room is full.',
      SPECTATING_DISABLED: 'This room does not allow spectators.',
      default: 'Could not complete the room request. Please try again.',
    },
  },
  ko: {
    firstPlayerMode: '선 플레이어',
    firstPlayerModeHelp: '선 플레이어를 정하는 방식',
    firstPlayer: {
      rotating: { label: '순환', description: '새 게임마다 시작 자리가 한 칸씩 이동합니다.' },
      randomized: { label: '무작위', description: '새 게임마다 시작할 플레이어를 무작위로 정합니다.' },
    },
    paceHelp: {
      label: '진행 속도별 제한 시간',
      descriptions: {
        slow: '행동 선택 45초, 응답 12초, 비공개 선택 20초입니다.',
        fast: '행동 선택 25초, 응답 7초, 비공개 선택 10초입니다.',
      },
    },
    placeholder: '게임 플레이는 준비 중입니다.',
    errors: {
      INVALID_PAYLOAD: '방 설정을 확인하고 다시 시도해 주세요.',
      WRONG_PASSWORD: '방 비밀번호가 올바르지 않습니다.',
      ROOM_NOT_FOUND: '더 이상 이용할 수 없는 방입니다.',
      ROOM_FULL: '방이 가득 찼습니다.',
      SPECTATING_DISABLED: '이 방에서는 관전할 수 없습니다.',
      default: '방 요청을 완료할 수 없습니다. 다시 시도해 주세요.',
    },
  },
}

export function coupFirstPlayerOptions(language: Language) {
  return COUP_FIRST_PLAYER_MODES.map(value => ({ value, ...coupRoomText[language].firstPlayer[value] }))
}

export function coupRoomError(language: Language, code: string) {
  const errors: Record<string, string> = coupRoomText[language].errors
  return (Object.hasOwn(errors, code) ? errors[code] : undefined) ?? errors.default
}

export const coupRulesText = {
  en: {
    reference: 'Reference Card',
    intro: 'Bluff, challenge, and block your way to becoming the last player with influence.',
    topics: { setup: 'Setup', turn: 'Taking a turn', challenge: 'Challenges', block: 'Blocks', winning: 'Winning' },
    setup: [
      'Shuffle the 15 character cards and deal 2 face down to each of 2–6 players. The remaining cards form the Court deck. Look at your own cards and keep them private.',
      'Everyone starts with 2 public coins. In a two-player game, the first player starts with 1. Room settings determine turn order.',
    ],
    turn: [
      'Choose one action. When you choose Coup, Assassinate, or Steal, say who you’re targeting. If you start the turn with 10 or more coins, you must Coup.',
      'You can take Income, Foreign Aid, or Coup without claiming a character. For a character action, you can bluff even if you don’t have that card. Income and Coup happen right away. Other players can block Foreign Aid.',
    ],
    challenge: [
      'Any other player still in the game can challenge a character claim. If someone challenges an action, settle the challenge before anyone can block. You can challenge a block too.',
      'To prove a claim, reveal a matching face-down card. Shuffle it back into the Court and privately draw a replacement. The challenger loses one influence. If you cannot or choose not to prove the claim, you lose one influence and the claim fails.',
    ],
    block: [
      'Any opponent may claim Duke to block Foreign Aid. Only the target can claim Contessa to block Assassinate, or Captain or Ambassador to block Steal.',
      'A successful block stops the action. If a Contessa blocks your assassination, you still spend 3 coins. If someone challenges your Assassin claim and wins, you get those coins back.',
      'In Boardom, look for Challenge or Block in your action panel when you can respond. Choose Pass to skip that response.',
    ],
    doubleLoss: {
      title: 'Example of losing two influence cards',
      detail: 'You challenge an Assassin claim and the attacker proves it. You lose one influence. If the assassination then succeeds, you lose another. The same can happen if someone successfully challenges your Contessa block.',
    },
    winning: [
      'When you lose influence, choose one of your face-down cards and leave it revealed in front of you. If you lose your last card, return your remaining coins to the Treasury and sit out the rest of the match.',
      'The last player with at least one face-down card wins.',
    ],
    chooseOne: 'Choose one action. At 10 or more coins, you must Coup.',
    columns: ['Character', 'Action', 'Effect', 'Counteraction'],
    none: 'None',
    effects: {
      income: 'Gain 1 coin.',
      'foreign-aid': 'Gain 2 coins.',
      coup: 'Pay 7 coins. Your target loses one influence.',
      tax: 'Gain 3 coins.',
      assassinate: 'Pay 3 coins. If it succeeds, your target loses one influence.',
      exchange: 'Draw 2 Court cards. Keep as many as you started with and return 2.',
      steal: 'Take up to 2 coins from another player who has coins.',
    },
    blocksAction: (action: string) => `Blocks ${action}`,
    example: {
      title: 'Try a response',
      opponent: 'Mint',
      yourself: 'Your hand',
      claim: 'Mint claims Captain and tries to steal from you. Challenge the claim, or choose Pass to see your block options.',
      proved: 'Mint proves Captain and draws a replacement. In this example you reveal Contessa. You can still block Steal.',
      block: 'Choose a role to block Steal, or pass. In this example Mint challenges either block.',
      ambassador: 'You prove Ambassador and draw a replacement. Mint loses an influence and the block stops Steal.',
      captain: 'You cannot prove Captain. You lose an influence and the block fails. Mint takes 2 coins.',
      passed: 'Mint takes 2 of your coins.',
      reset: 'Try again',
    },
  },
  ko: {
    reference: '요약 카드',
    intro: '블러핑과 도전, 차단을 활용해 마지막까지 영향력을 지키세요.',
    topics: { setup: '준비', turn: '차례 진행', challenge: '도전', block: '차단', winning: '승리' },
    setup: [
      '캐릭터 카드 15장을 섞고 2~6명의 플레이어에게 2장씩 뒷면으로 나눠 줍니다. 남은 카드는 궁정 덱이 됩니다. 내 카드만 확인하고 다른 플레이어에게는 숨깁니다.',
      '각자 동전 2개로 시작하며 동전 수는 공개합니다. 2인 게임에서 먼저 시작하는 플레이어는 동전 1개로 시작합니다. 차례 순서는 방 설정에 따라 정해집니다.',
    ],
    turn: [
      '행동을 하나 선택합니다. 쿠데타, 암살, 강탈을 선택할 때는 대상을 함께 지정합니다. 내 차례를 시작할 때 동전이 10개 이상이면 반드시 쿠데타를 해야 합니다.',
      '수입, 해외 원조, 쿠데타는 캐릭터를 주장하지 않고 할 수 있습니다. 캐릭터 행동은 해당 카드가 없어도 블러핑할 수 있습니다. 수입과 쿠데타는 즉시 효과가 적용되고, 다른 플레이어는 해외 원조를 차단할 수 있습니다.',
    ],
    challenge: [
      '탈락하지 않은 다른 플레이어라면 누구나 캐릭터 주장에 도전할 수 있습니다. 행동에 대한 도전이 있으면 그 결과를 확인한 뒤 차단할 수 있습니다. 차단 주장에도 도전할 수 있습니다.',
      '주장을 증명하려면 해당 뒷면 카드를 공개합니다. 그 카드를 궁정 덱에 섞어 넣고 새 카드 1장을 비공개로 뽑습니다. 도전자는 영향력 1개를 잃습니다. 증명할 수 없거나 증명하지 않으면 주장한 사람이 영향력을 잃고 그 주장은 실패합니다.',
    ],
    block: [
      '누구나 공작을 주장해 상대의 해외 원조를 차단할 수 있습니다. 암살 대상만 백작부인으로 차단할 수 있고, 강탈 대상만 사령관이나 대사로 차단할 수 있습니다.',
      '차단이 성공하면 원래 행동이 취소됩니다. 백작부인이 암살을 막아도 동전 3개는 돌려받지 못합니다. 처음 암살자 주장에 대한 도전이 성공하면 암살은 실패하고 비용을 돌려받습니다.',
      'Boardom에서 도전하거나 차단할 수 있을 때는 내 행동 패널에 해당 버튼이 표시됩니다. 응답하지 않으려면 넘기기를 선택하세요.',
    ],
    doubleLoss: {
      title: '영향력 카드 2장을 잃는 예시',
      detail: '내가 암살자 주장에 도전했는데 상대가 암살자를 증명하면 영향력 1개를 잃습니다. 이어서 암살이 성공하면 영향력 1개를 더 잃습니다. 내 백작부인 차단에 대한 도전이 성공해도 같은 일이 일어날 수 있습니다.',
    },
    winning: [
      '영향력을 잃으면 내 뒷면 카드 중 1장을 골라 앞면으로 공개한 채 둡니다. 마지막 카드를 잃으면 남은 동전을 국고에 반납하고 탈락합니다.',
      '뒷면 카드를 가진 마지막 플레이어가 승리합니다.',
    ],
    chooseOne: '행동을 하나 선택하세요. 동전이 10개 이상이면 쿠데타를 해야 합니다.',
    columns: ['캐릭터', '행동', '효과', '차단 효과'],
    none: '없음',
    effects: {
      income: '동전 1개를 받습니다.',
      'foreign-aid': '동전 2개를 받습니다.',
      coup: '동전 7개를 내고 대상의 영향력 1개를 제거합니다.',
      tax: '동전 3개를 받습니다.',
      assassinate: '동전 3개를 내고, 성공하면 대상의 영향력 1개를 제거합니다.',
      exchange: '궁정 덱에서 2장을 뽑고 기존과 같은 수만큼 가진 뒤 2장을 돌려줍니다.',
      steal: '동전을 가진 상대에게서 최대 2개를 가져옵니다.',
    },
    blocksAction: (action: string) => `${action} 차단`,
    example: {
      title: '응답 연습',
      opponent: '민트',
      yourself: '내 카드',
      claim: '민트가 사령관을 주장하며 강탈하려고 합니다. 도전하거나, 차단할 수 있는 캐릭터를 보려면 넘기기를 선택하세요.',
      proved: '민트가 사령관을 증명하고 새 카드를 뽑았습니다. 이 예시에서는 백작부인을 공개합니다. 여전히 강탈을 차단할 수 있습니다.',
      block: '캐릭터를 선택해 강탈을 차단하거나 넘기세요. 이 예시에서는 민트가 모든 차단 주장에 도전합니다.',
      ambassador: '대사를 증명하고 새 카드를 뽑았습니다. 민트가 영향력 1개를 잃고 강탈은 차단됩니다.',
      captain: '사령관을 증명하지 못했습니다. 영향력 1개를 잃고 차단은 실패합니다. 민트가 동전 2개를 가져갑니다.',
      passed: '강탈이 성공해 민트가 내 동전 2개를 가져갑니다.',
      reset: '다시 시도',
    },
  },
} satisfies Record<Language, {
  reference: string
  intro: string
  topics: Record<'setup' | 'turn' | 'challenge' | 'block' | 'winning', string>
  setup: readonly string[]
  turn: readonly string[]
  challenge: readonly string[]
  block: readonly string[]
  doubleLoss: { title: string; detail: string }
  winning: readonly string[]
  chooseOne: string
  columns: readonly [string, string, string, string]
  none: string
  effects: Record<CoupTurnAction, string>
  blocksAction: (action: string) => string
  example: Record<'title' | 'opponent' | 'yourself' | 'claim' | 'proved' | 'block' | 'ambassador' | 'captain' | 'passed' | 'reset', string>
}>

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
