export const fascistBoardSizes = ['5-6', '7-8', '9-10'] as const
export type FascistBoardSize = typeof fascistBoardSizes[number]

export const fascistPolicyEffects = {
  '5-6': ['none', 'none', 'peek', 'execute', 'veto', 'victory'],
  '7-8': ['none', 'investigate', 'specialElection', 'execute', 'veto', 'victory'],
  '9-10': ['investigate', 'investigate', 'specialElection', 'execute', 'veto', 'victory'],
} as const
