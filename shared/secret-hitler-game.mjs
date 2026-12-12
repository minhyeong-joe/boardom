export const SecretHitlerGameEvents = Object.freeze({
  START: 'secret-hitler:start',
  REQUEST_STATE: 'secret-hitler:requestState',
  ACTION: 'secret-hitler:action',
  STATE: 'secret-hitler:state',
})

export const SECRET_HITLER_FASCIST_TRACKS = Object.freeze({
  '5-6': Object.freeze(['none', 'none', 'policy-peek', 'execution', 'execution-and-veto', 'victory']),
  '7-8': Object.freeze(['none', 'investigate-loyalty', 'special-election', 'execution', 'execution-and-veto', 'victory']),
  '9-10': Object.freeze(['investigate-loyalty', 'investigate-loyalty', 'special-election', 'execution', 'execution-and-veto', 'victory']),
})
