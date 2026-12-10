export const CodenamesGameEvents = {
  REQUEST_STATE: 'codenames:requestState',
  ACTION: 'codenames:action',
  STATE: 'codenames:state',
}

const CLUE_REGEX = /^(?:[a-zA-Z]{1,20}|[가-힣]{1,8})$/u

export function isValidClue(clue) {
  return typeof clue === 'string' && CLUE_REGEX.test(clue.normalize('NFC'))
}
