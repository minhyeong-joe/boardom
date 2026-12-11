export const CodenamesGameEvents = {
  REQUEST_STATE: 'codenames:requestState',
  ACTION: 'codenames:action',
  STATE: 'codenames:state',
}

export const CodenamesSpymasterChatEvents = {
  HISTORY: 'codenames:spymaster-chat:history',
  SEND: 'codenames:spymaster-chat:send',
  ENTRY: 'codenames:spymaster-chat:entry',
}

const CLUE_REGEX = /^(?:[a-zA-Z]{1,20}|[가-힣]{1,8})$/u

export function isValidClue(clue) {
  return typeof clue === 'string' && CLUE_REGEX.test(clue.normalize('NFC'))
}
