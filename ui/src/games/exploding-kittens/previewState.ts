import { cats, makeCards, type Card, type CardKind } from './cards'
import { motionBatchDuration, type CardLocation, type CardMotion } from './cardMotion'

export const scenarios = ['insert', 'retrieve', 'alter', 'nope', 'pair', 'triple', 'attack'] as const
export type Scenario = typeof scenarios[number]
export type Action = 'alter' | 'retrieve' | 'pair' | 'triple' | 'attack'

export type Play = {
  action: Action
  ids: string[]
  target?: number
  wanted?: CardKind
}

type Phase =
  | { type: 'turn' }
  | { type: 'insert'; kitten: Card; remaining: number }
  | { type: 'alter'; cards: Card[] }
  | { type: 'retrieve' }
  | { type: 'reaction'; play: Play; noCount: number; last: 'you' | 'opponent'; deadline: number; scripted: boolean }
  | { type: 'draws'; seat: number; remaining: number; attacked: boolean }
  | { type: 'finished' }

export type Note = {
  key: 'ready' | 'kitten' | 'defused' | 'placed' | 'order' | 'retrieved' | 'steal' | 'miss' |
    'played' | 'nope' | 'yup' | 'canceled' | 'attack' | 'drawn' | 'opponentDraw' | 'turn' | 'explode' | 'opponentExplode'
  card?: CardKind
  action?: Action
  seat?: number
  count?: number
}

export type PreviewState = {
  hand: Card[]
  seats: Card[][]
  eliminated: number[]
  deck: Card[]
  discard: Card[]
  phase: Phase
  history: Note[]
  motion: CardMotion[]
}

const handKinds: Record<Scenario, CardKind[]> = {
  insert: ['defuse', 'taco', 'rainbow', 'alter', 'nope', 'beard', 'feral', 'defuse'],
  retrieve: [...cats.slice(0, 4), 'feral', 'nope', 'defuse', 'alter'],
  alter: ['alter', 'defuse', 'nope', 'beard', 'taco', 'rainbow', 'feral', 'targeted'],
  nope: ['nope', 'nope', 'beard', 'alter', 'defuse', 'potato', 'taco', 'feral'],
  pair: ['taco', 'taco', 'cattermelon', 'defuse', 'alter', 'nope', 'beard', 'rainbow'],
  triple: ['beard', 'beard', 'feral', 'nope', 'alter', 'defuse', 'rainbow', 'taco'],
  attack: ['targeted', 'taco', 'taco', 'nope', 'alter', 'defuse', 'beard', 'feral'],
}
const fixtureKinds: CardKind[] = [...cats, 'feral', 'favor', 'defuse', 'skip', 'attack', 'shuffle', 'see', 'bottom', 'nope']

function repeatKinds(length: number) {
  return Array.from({ length }, (_, i) => fixtureKinds[i % fixtureKinds.length])
}

export function setupPreview(scenario: Scenario, playerCount: number): PreviewState {
  return {
    hand: makeCards('hand', handKinds[scenario]),
    eliminated: [],
    seats: Array.from({ length: playerCount - 1 }, (_, seat) => makeCards(`seat-${seat}`, [
      ...(seat === 0 ? ['defuse', 'nope', 'nope'] as const : ['skip', 'taco'] as const), ...repeatKinds(3 + seat % 3).filter(kind => kind !== 'defuse'),
    ])),
    deck: makeCards('deck', [
      ...(scenario === 'insert' ? ['kitten', 'skip', 'shuffle'] as const : ['skip', 'shuffle', 'defuse'] as const),
      ...repeatKinds(playerCount === 10 ? 37 : 23),
    ]),
    discard: makeCards('discard', [
      ...(scenario === 'retrieve' ? ['defuse', 'nope', 'kitten', ...repeatKinds(42)] as const : ['skip', 'shuffle'] as const),
    ]),
    phase: { type: 'turn' },
    history: [{ key: 'ready' }],
    motion: [],
  }
}

export function selectionAction(cards: Card[]): Action | undefined {
  if (cards.length === 1 && cards[0].kind === 'alter') return 'alter'
  if (cards.length === 1 && cards[0].kind === 'targeted') return 'attack'
  const named = cards.filter(card => card.kind !== 'feral').map(card => card.kind)
  if (named.some(kind => !cats.some(cat => cat === kind))) return
  const different = new Set(named).size
  if (different <= 1 && cards.length === 2) return 'pair'
  if (different <= 1 && cards.length === 3) return 'triple'
  if (cards.length === 5 && different === named.length && named.length >= 4) return 'retrieve'
}

type Command =
  | { type: 'play'; play: Play; now: number }
  | { type: 'start-reaction'; now: number }
  | { type: 'counter'; by: 'you' | 'opponent'; now: number; reaction: Phase; cardId?: string }
  | { type: 'resolve'; reaction: Phase; random: number }
  | { type: 'draw' }
  | { type: 'retrieve'; id: string }
  | { type: 'insert'; slot: number }
  | { type: 'reorder'; cards: Card[] }
  | { type: 'opponent-draw'; phase: Phase }

const reactionMs = 10_000
const turn = { type: 'turn' } as const

function note(state: PreviewState, next: Note, motion: CardMotion[] = []): PreviewState {
  return { ...state, history: [next, ...state.history], motion }
}

function takeCard(state: PreviewState, card: Card, from: CardLocation, remaining = 0): PreviewState {
  if (card.kind === 'kitten') {
    const defuse = state.hand.find(item => item.kind === 'defuse')
    const reveal: CardMotion = { from, to: 'reveal', card, cue: 'kitten' }
    const revealed = note(state, { key: 'kitten' })
    if (!defuse) return note({
      ...revealed, phase: { type: 'finished' }, hand: [], discard: [card, ...state.hand, ...state.discard],
    }, { key: 'explode' }, [reveal, { from: 'reveal', to: 'discard', card, cue: 'exploded' }])
    return note({
      ...revealed, hand: state.hand.filter(item => item !== defuse), discard: [defuse, ...state.discard],
      phase: { type: 'insert', kitten: card, remaining },
    }, { key: 'defused' }, [reveal, { from: 'hand', to: 'discard', card: defuse, cue: 'defused' }])
  }
  return { ...state, phase: turn, hand: [...state.hand, card], motion: [{ from, to: 'hand', card }] }
}

function continueClockwise(state: PreviewState, from: number): Phase {
  const seat = state.seats.findIndex((_, index) => index > from && !state.eliminated.includes(index))
  return seat === -1 ? turn : { type: 'draws', seat, remaining: 1, attacked: false }
}

function resolve(state: PreviewState, phase: Extract<Phase, { type: 'reaction' }>, random: number): PreviewState {
  const { action, target, wanted } = phase.play
  if (phase.noCount % 2) return note({ ...state, phase: turn }, { key: 'canceled', action })
  if (action === 'alter') return { ...state, phase: { type: 'alter', cards: state.deck.slice(0, 3) } }
  if (action === 'retrieve') return { ...state, phase: { type: 'retrieve' } }
  if (target === undefined || !state.seats[target] || state.eliminated.includes(target)) return { ...state, phase: turn }
  if (action === 'attack') {
    return note({ ...state, phase: { type: 'draws', seat: target, remaining: 2, attacked: true } }, { key: 'attack', seat: target })
  }
  const choices = state.seats[target].filter(card => action === 'pair' || card.kind === wanted)
  const stolen = choices[Math.floor(random * choices.length)]
  if (!stolen) return note({ ...state, phase: turn }, { key: 'miss', seat: target, card: wanted })
  const seats = state.seats.map((hand, index) => index === target ? hand.filter(card => card.id !== stolen.id) : hand)
  return note({ ...state, phase: turn, seats, hand: [...state.hand, stolen] }, { key: 'steal', seat: target, card: stolen.kind },
    [{ from: `seat-${target}`, to: 'hand', card: stolen }])
}

export function previewReducer(state: PreviewState, command: Command): PreviewState {
  const { phase } = state
  switch (command.type) {
    case 'play': {
      if (phase.type !== 'turn') return state
      if (command.play.action === 'triple' && (!command.play.wanted || command.play.wanted === 'kitten')) return state
      const played = state.hand.filter(card => command.play.ids.includes(card.id))
      if (selectionAction(played) !== command.play.action) return state
      const motion = played.map((card): CardMotion => ({ from: 'hand', to: 'discard', card }))
      return note({
        ...state, hand: state.hand.filter(card => !played.includes(card)), discard: [...played].reverse().concat(state.discard),
        phase: { type: 'reaction', play: command.play, last: 'you', noCount: 0,
          deadline: command.now + motionBatchDuration(motion) + reactionMs, scripted: false },
      }, { key: 'played', action: command.play.action }, motion)
    }
    case 'start-reaction': {
      if (phase.type !== 'turn') return state
      const [attack] = makeCards('opponent-attack', ['targeted'])
      const motion: CardMotion[] = [{ from: 'seat-0', to: 'discard', card: attack }]
      return note({
        ...state, discard: [attack, ...state.discard],
        phase: { type: 'reaction', play: { action: 'attack', ids: [] }, deadline: command.now + motionBatchDuration(motion) + reactionMs,
          noCount: 0, last: 'opponent', scripted: true },
      }, { key: 'played', action: 'attack', seat: 0 }, motion)
    }
    case 'counter': {
      if (phase !== command.reaction || phase.type !== 'reaction' || phase.last === command.by || command.now >= phase.deadline) return state
      const hand = command.by === 'you' ? state.hand : state.seats[0]
      const nope = hand?.find(card => card.kind === 'nope' && (!command.cardId || card.id === command.cardId))
      if (!nope) return state
      const remaining = hand.filter(card => card.id !== nope.id)
      const noCount = phase.noCount + 1
      const motion: CardMotion[] = [{ from: command.by === 'you' ? 'hand' : 'seat-0', to: 'discard', card: nope }]
      return note({
        ...state, hand: command.by === 'you' ? remaining : state.hand,
        seats: command.by === 'opponent' ? [remaining, ...state.seats.slice(1)] : state.seats,
        discard: [nope, ...state.discard],
        phase: { ...phase, noCount, last: command.by, deadline: command.now + motionBatchDuration(motion) + reactionMs },
      }, { key: noCount % 2 ? 'nope' : 'yup', seat: command.by === 'opponent' ? 0 : undefined }, motion)
    }
    case 'resolve':
      if (phase !== command.reaction || phase.type !== 'reaction') return state
      return phase.scripted && phase.noCount % 2 === 0
        ? note({ ...state, phase: { type: 'draws', seat: -1, remaining: 2, attacked: true } }, { key: 'attack' })
        : resolve(state, phase, command.random)
    case 'draw': {
      if (phase.type !== 'turn' || !state.deck.length) return state
      const [card, ...deck] = state.deck
      const next = takeCard({ ...state, deck }, card, 'draw')
      return card.kind === 'kitten' ? next : note(next, { key: 'drawn', card: card.kind }, next.motion)
    }
    case 'insert':
      if (phase.type !== 'insert' || !Number.isInteger(command.slot) || command.slot < 0 || command.slot > state.deck.length) return state
      return note({
        ...state, phase: phase.remaining > 0 ? { type: 'draws', seat: -1, remaining: phase.remaining, attacked: true } : turn,
        deck: [...state.deck.slice(0, command.slot), phase.kitten, ...state.deck.slice(command.slot)],
      }, { key: 'placed', count: command.slot + 1 }, [{ from: 'hand', to: 'draw' }])
    case 'reorder':
      return phase.type === 'alter' ? note({
        ...state, phase: turn, deck: [...command.cards, ...state.deck.slice(phase.cards.length)],
      }, { key: 'order' }) : state
    case 'retrieve': {
      if (phase.type !== 'retrieve') return state
      const card = state.discard.find(item => item.id === command.id)
      return card ? takeCard(note({ ...state, discard: state.discard.filter(item => item !== card) },
        { key: 'retrieved', card: card.kind }), card, 'discard') : state
    }
    case 'opponent-draw': {
      if (phase !== command.phase || phase.type !== 'draws') return state
      const [card, ...deck] = state.deck
      if (!card) return note({ ...state, phase: turn }, { key: 'turn' })
      const nextPhase = phase.remaining > 1 ? { ...phase, remaining: phase.remaining - 1 } : continueClockwise(state, phase.seat)
      if (phase.seat >= 0 && card.kind === 'kitten') {
        const hand = state.seats[phase.seat]
        const defuse = hand.find(item => item.kind === 'defuse')
        const seats = state.seats.map((items, index) => index === phase.seat ? (defuse ? items.filter(item => item !== defuse) : []) : items)
        const from = `seat-${phase.seat}` as const
        const reveal: CardMotion = { from: 'draw', to: 'reveal', card, cue: 'kitten' }
        const revealed = note(state, { key: 'kitten', seat: phase.seat })
        return defuse
          ? note({ ...revealed, phase: nextPhase, seats, deck: [...deck, card], discard: [defuse, ...state.discard] },
            { key: 'defused', seat: phase.seat }, [reveal, { from, to: 'discard', card: defuse, cue: 'defused' }, { from, to: 'draw' }])
          : note({
            ...revealed, phase: continueClockwise(state, phase.seat), seats, deck, eliminated: [...state.eliminated, phase.seat],
            discard: [card, ...hand, ...state.discard],
          }, { key: 'opponentExplode', seat: phase.seat }, [reveal, { from: 'reveal', to: 'discard', card, cue: 'exploded' }])
      }
      const next = phase.seat === -1
        ? takeCard({ ...state, deck }, card, 'draw', phase.remaining - 1)
        : { ...state, deck, seats: state.seats.map((hand, i) => i === phase.seat ? [...hand, card] : hand) }
      if (phase.seat === -1 && card.kind === 'kitten') return next
      return note({ ...next, phase: nextPhase }, phase.seat === -1
        ? { key: 'drawn', card: card.kind } : {
          key: 'opponentDraw', seat: phase.seat, count: phase.attacked && phase.remaining > 1 ? phase.remaining - 1 : undefined,
        }, phase.seat === -1 ? next.motion : [{ from: 'draw', to: `seat-${phase.seat}` }])
    }
  }
}
