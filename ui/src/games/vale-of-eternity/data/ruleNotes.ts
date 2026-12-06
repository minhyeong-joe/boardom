export const ruleNoteLabels = {
  important: { en: 'IMPORTANT:', ko: '중요:' },
  reminder: { en: 'TIP:', ko: '팁:' },
} as const

export const ruleNotes = {
  instantRequired: {
    text: {
      en: 'You can summon a card with an Instant effect only if you can resolve every part of that effect immediately.',
      ko: '즉발 효과의 모든 부분을 즉시 처리할 수 있을 때만 그 카드를 소환할 수 있습니다.',
    },
  },
  choosePlayer: {
    text: {
      en: 'When an effect asks you to choose a player, you may choose yourself if you meet its requirements.',
      ko: '효과로 플레이어를 선택해야 할 때, 조건을 충족한다면 자기 자신도 선택할 수 있습니다.',
    },
  },
  activeRequired: {
    text: {
      en: 'On your Resolution turn, you must resolve every available Active effect, even if you would rather skip it. Skip an effect only if you cannot resolve it.',
      ko: '환기 단계의 내 차례에는 원치 않는 효과라도 발동 가능하다면 반드시 처리해야 합니다. 처리할 수 없는 효과만 건너뜁니다.',
    },
  },
} as const

export const cardRuleNotes = {
  choosePlayer: {
    en: 'You may choose yourself to take action',
    ko: '행동할 플레이어로 자신을 선택할 수 있습니다',
  },
} as const

export type CardRuleNote = keyof typeof cardRuleNotes
