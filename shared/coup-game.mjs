export const CoupGameEvents = Object.freeze({
  START: 'coup:start',
  REQUEST_STATE: 'coup:requestState',
  ACTION: 'coup:action',
  STATE: 'coup:state',
})

export const COUP_ROLES = Object.freeze(['duke', 'assassin', 'captain', 'ambassador', 'contessa'])
export const COUP_FEEDBACK_MS = 1400

export const COUP_ACTIONS = Object.freeze({
  income: Object.freeze({ gain: 1 }),
  'foreign-aid': Object.freeze({ gain: 2, blocks: Object.freeze(['duke']) }),
  coup: Object.freeze({ cost: 7, targeted: true }),
  tax: Object.freeze({ gain: 3, role: 'duke' }),
  assassinate: Object.freeze({ cost: 3, targeted: true, role: 'assassin', blocks: Object.freeze(['contessa']) }),
  exchange: Object.freeze({ role: 'ambassador' }),
  steal: Object.freeze({ targeted: true, role: 'captain', blocks: Object.freeze(['captain', 'ambassador']) }),
})

export const COUP_TIME_SECONDS = Object.freeze({
  slow: Object.freeze({ turn: 45, response: 12, private: 20 }),
  fast: Object.freeze({ turn: 25, response: 7, private: 10 }),
})
