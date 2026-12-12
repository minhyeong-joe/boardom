export const SecretHitlerGameEvents = Object.freeze({
  START: 'secret-hitler:start',
  REQUEST_STATE: 'secret-hitler:requestState',
  ACTION: 'secret-hitler:action',
  STATE: 'secret-hitler:state',
})

export const SECRET_HITLER_STARTING_POLICIES = Object.freeze({ liberal: 6, fascist: 11 })

export const SECRET_HITLER_EXECUTIVE_FEEDBACK_MS = Object.freeze({
  'policy-peek': 1400,
  'investigate-loyalty': 2650,
  'special-election': 1400,
  execution: 1650,
})

export const SECRET_HITLER_ROUND_FEEDBACK_MS = Object.freeze({
  election: 1200,
  'policy-handoff': 750,
  policy: 1050,
  'veto-request': 700,
  'veto-response': 1000,
})

export function secretHitlerBoardForPlayerCount(count) {
  return count <= 6 ? '5-6' : count <= 8 ? '7-8' : '9-10'
}

export function secretHitlerRoleCounts(playerCount) {
  const fascist = Math.floor((playerCount - 3) / 2)
  return { liberal: playerCount - fascist - 1, fascist, hitler: 1 }
}

export const SECRET_HITLER_FASCIST_TRACKS = Object.freeze({
  '5-6': Object.freeze(['none', 'none', 'policy-peek', 'execution', 'execution-and-veto', 'victory']),
  '7-8': Object.freeze(['none', 'investigate-loyalty', 'special-election', 'execution', 'execution-and-veto', 'victory']),
  '9-10': Object.freeze(['investigate-loyalty', 'investigate-loyalty', 'special-election', 'execution', 'execution-and-veto', 'victory']),
})
