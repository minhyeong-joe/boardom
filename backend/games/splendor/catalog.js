import { SPLENDOR_NOBLES } from '../../../shared/splendor-room.mjs'

// Rows follow the numbered art assets within each bonus color and tier.
const cards = {
  onyx: {
    1: [
      [0, { emerald: 3 }],
      [1, { sapphire: 4 }],
      [0, { emerald: 2, ruby: 1 }],
      [0, { diamond: 2, emerald: 2 }],
      [0, { emerald: 1, ruby: 3, onyx: 1 }],
      [0, { diamond: 2, sapphire: 2, ruby: 1 }],
      [0, { diamond: 1, sapphire: 1, emerald: 1, ruby: 1 }],
      [0, { diamond: 1, sapphire: 2, emerald: 1, ruby: 1 }],
    ],
    2: [
      [2, { diamond: 5 }],
      [3, { onyx: 6 }],
      [2, { emerald: 5, ruby: 3 }],
      [2, { sapphire: 1, emerald: 4, ruby: 2 }],
      [1, { diamond: 3, sapphire: 2, emerald: 2 }],
      [1, { diamond: 3, emerald: 3, onyx: 2 }],
    ],
    3: [
      [4, { ruby: 7 }],
      [4, { emerald: 3, ruby: 6, onyx: 3 }],
      [3, { diamond: 3, sapphire: 3, emerald: 5, ruby: 3 }],
      [5, { ruby: 7, onyx: 3 }],
    ],
  },
  sapphire: {
    1: [
      [0, { onyx: 3 }],
      [1, { ruby: 4 }],
      [0, { diamond: 1, onyx: 2 }],
      [0, { emerald: 2, onyx: 2 }],
      [0, { sapphire: 1, emerald: 3, ruby: 1 }],
      [0, { diamond: 1, emerald: 2, ruby: 2 }],
      [0, { diamond: 1, emerald: 1, ruby: 1, onyx: 1 }],
      [0, { diamond: 1, emerald: 1, ruby: 2, onyx: 1 }],
    ],
    2: [
      [2, { sapphire: 5 }],
      [3, { sapphire: 6 }],
      [2, { diamond: 5, sapphire: 3 }],
      [2, { diamond: 2, ruby: 1, onyx: 4 }],
      [1, { sapphire: 2, emerald: 2, ruby: 3 }],
      [1, { sapphire: 2, emerald: 3, onyx: 3 }],
    ],
    3: [
      [4, { diamond: 7 }],
      [4, { diamond: 6, sapphire: 3, onyx: 3 }],
      [3, { diamond: 3, emerald: 3, ruby: 3, onyx: 5 }],
      [5, { diamond: 7, sapphire: 3 }],
    ],
  },
  emerald: {
    1: [
      [0, { ruby: 3 }],
      [1, { onyx: 4 }],
      [0, { diamond: 2, sapphire: 1 }],
      [0, { sapphire: 2, ruby: 2 }],
      [0, { diamond: 1, sapphire: 3, emerald: 1 }],
      [0, { sapphire: 1, ruby: 2, onyx: 2 }],
      [0, { diamond: 1, sapphire: 1, ruby: 1, onyx: 1 }],
      [0, { diamond: 1, sapphire: 1, ruby: 1, onyx: 2 }],
    ],
    2: [
      [2, { emerald: 5 }],
      [3, { emerald: 6 }],
      [2, { sapphire: 5, emerald: 3 }],
      [2, { diamond: 4, sapphire: 2, onyx: 1 }],
      [1, { diamond: 2, sapphire: 3, onyx: 2 }],
      [1, { diamond: 3, emerald: 2, ruby: 3 }],
    ],
    3: [
      [4, { sapphire: 7 }],
      [4, { diamond: 3, sapphire: 6, emerald: 3 }],
      [3, { diamond: 5, sapphire: 3, ruby: 3, onyx: 3 }],
      [5, { sapphire: 7, emerald: 3 }],
    ],
  },
  ruby: {
    1: [
      [0, { diamond: 3 }],
      [1, { diamond: 4 }],
      [0, { sapphire: 2, emerald: 1 }],
      [0, { diamond: 2, ruby: 2 }],
      [0, { diamond: 1, ruby: 1, onyx: 3 }],
      [0, { diamond: 2, emerald: 1, onyx: 2 }],
      [0, { diamond: 1, sapphire: 1, emerald: 1, onyx: 1 }],
      [0, { diamond: 2, sapphire: 1, emerald: 1, onyx: 1 }],
    ],
    2: [
      [2, { onyx: 5 }],
      [3, { ruby: 6 }],
      [2, { diamond: 3, onyx: 5 }],
      [2, { diamond: 1, sapphire: 4, emerald: 2 }],
      [1, { diamond: 2, ruby: 2, onyx: 3 }],
      [1, { sapphire: 3, ruby: 2, onyx: 3 }],
    ],
    3: [
      [4, { emerald: 7 }],
      [4, { sapphire: 3, emerald: 6, ruby: 3 }],
      [3, { diamond: 3, sapphire: 5, emerald: 3, onyx: 3 }],
      [5, { emerald: 7, ruby: 3 }],
    ],
  },
  diamond: {
    1: [
      [0, { sapphire: 3 }],
      [1, { emerald: 4 }],
      [0, { ruby: 2, onyx: 1 }],
      [0, { sapphire: 2, onyx: 2 }],
      [0, { diamond: 3, sapphire: 1, onyx: 1 }],
      [0, { sapphire: 2, emerald: 2, onyx: 1 }],
      [0, { sapphire: 1, emerald: 1, ruby: 1, onyx: 1 }],
      [0, { sapphire: 1, emerald: 2, ruby: 1, onyx: 1 }],
    ],
    2: [
      [2, { ruby: 5 }],
      [3, { diamond: 6 }],
      [2, { ruby: 5, onyx: 3 }],
      [2, { emerald: 1, ruby: 4, onyx: 2 }],
      [1, { emerald: 3, ruby: 2, onyx: 2 }],
      [1, { diamond: 2, sapphire: 3, ruby: 3 }],
    ],
    3: [
      [4, { onyx: 7 }],
      [4, { diamond: 3, ruby: 3, onyx: 6 }],
      [3, { sapphire: 3, emerald: 3, ruby: 5, onyx: 3 }],
      [5, { diamond: 3, onyx: 7 }],
    ],
  },
}

export function developmentCards(tier) {
  return Object.entries(cards).flatMap(([bonus, tiers]) =>
    tiers[tier].map(([prestigePoints, cost], index) => {
      const number = index + 1
      return { id: `L${tier}-${bonus}-${number}`, tier, bonus, number, prestigePoints, cost: { ...cost } }
    }),
  )
}

const requirements = {
  catherine: { emerald: 3, sapphire: 3, ruby: 3 },
  elisabeth: { onyx: 3, sapphire: 3, diamond: 3 },
  isabella: { onyx: 4, diamond: 4 },
  machiavelli: { sapphire: 4, diamond: 4 },
  suleiman: { sapphire: 4, emerald: 4 },
  anne: { emerald: 3, sapphire: 3, diamond: 3 },
  charles: { onyx: 3, ruby: 3, diamond: 3 },
  francis: { onyx: 3, ruby: 3, emerald: 3 },
  henry: { onyx: 4, ruby: 4 },
  mary: { ruby: 4, emerald: 4 },
}

export const nobles = SPLENDOR_NOBLES.map((id) => ({ id, prestigePoints: 3, requirements: requirements[id] }))
