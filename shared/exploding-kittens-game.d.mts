import type { ExplodingKittensPace } from './exploding-kittens-room.mjs'

export const ExplodingKittensGameEvents: {
  readonly START: 'exploding-kittens:start'
  readonly REQUEST_STATE: 'exploding-kittens:requestState'
  readonly ACTION: 'exploding-kittens:action'
  readonly WATCH_PLAYER: 'exploding-kittens:watchPlayer'
  readonly STATE: 'exploding-kittens:state'
}
export type NamedCat = 'beard' | 'cattermelon' | 'potato' | 'rainbow' | 'taco'
export type ExplodingKittensEffect = 'attack' | 'targeted' | 'skip' | 'see' | 'alter' | 'shuffle' | 'bottom' | 'favor'
export type ExplodingKittensCardKind = NamedCat | ExplodingKittensEffect | 'feral' | 'defuse' | 'nope' | 'kitten'
export const EXPLODING_KITTENS_CARDS: Readonly<Record<ExplodingKittensCardKind, readonly [number, number, number]>>
export const EXPLODING_KITTENS_CATS: readonly NamedCat[]
export const EXPLODING_KITTENS_TIMING: Readonly<Record<ExplodingKittensPace, Readonly<{
  turnMs: number | null; reactionMs: number; choiceMs: number | null
}>>>
export const EXPLODING_KITTENS_CARD_REVEAL_HOLD_MS: number
export const EXPLODING_KITTENS_CARD_REVEAL_MOTION: Readonly<Record<'transfer' | 'receive' | 'retrieve', number>>
export const EXPLODING_KITTENS_FEEDBACK: Readonly<Record<'deal' | 'reveal' | 'transfer' | 'retrieve' | 'defuse' | 'insert' | 'explode' | 'finalExplosion', number>>

export type ExplodingKittensCard = Readonly<{ id: string; kind: ExplodingKittensCardKind; variantIndex: number }>
export type ExplodingKittensAction =
  | { type: 'draw' | 'pass' | 'done-peek' | 'return-to-waiting' }
  | { type: 'play-card'; cardId: string; targetId?: string }
  | { type: 'play-combo'; combo: 'pair' | 'triple' | 'retrieve'; cardIds: string[]; targetId?: string
      wanted?: Exclude<ExplodingKittensCardKind, 'kitten'>; feralAs?: NamedCat }
  | { type: 'nope' | 'give-favor' | 'take-discard'; cardId: string }
  | { type: 'reorder'; cardIds: string[] }
  | { type: 'insert'; position: number } // 1-based from the top.
export type ExplodingKittensCommand = { roomId: string; matchId: string; decisionId: number; commandId: string; action: ExplodingKittensAction }
export type ExplodingKittensWatchRequest = { roomId: string; matchId: string; userId: string | null }
export type ExplodingKittensAck = { ok: false; code: string } | { ok: true; revision?: number; matchId?: string }
export type ExplodingKittensPhase = 'turn' | 'reaction' | 'peek' | 'reorder' | 'favor' | 'retrieve' | 'insert' | 'feedback' | 'finished'
export type ExplodingKittensPlay = {
  kind: ExplodingKittensEffect | 'pair' | 'triple' | 'retrieve'; actorId: string
  targetId?: string; wanted?: Exclude<ExplodingKittensCardKind, 'kitten'>; feralAs?: NamedCat
  cards: ExplodingKittensCard[]
}
export type ExplodingKittensReactionStep = {
  id: number; type: 'nope' | 'yup'; actorId: string; card: ExplodingKittensCard
}
export type ExplodingKittensHistoryEvent = {
  id: number; type: 'deal' | 'turn' | 'play' | 'nope' | 'yup' | 'canceled' | 'draw' | 'attack' | 'skip' |
    'peek' | 'reorder' | 'shuffle' | 'transfer' | 'retrieve' | 'kitten' | 'defuse' | 'insert' | 'explode' | 'forfeit' | 'finish'
  actorId?: string; targetId?: string; card?: ExplodingKittensCard; cards?: ExplodingKittensCard[]
  play?: ExplodingKittensPlay; source?: 'top' | 'bottom' | 'discard'; transferred?: boolean; owed?: number
  reactionTo?: number; playId?: number
}
export type ExplodingKittensChoice =
  | { type: 'turn'; canDraw: boolean; playableCardIds: string[]; opponentIds: string[] }
  | { type: 'reaction'; nopeCardIds: string[]; passed: boolean }
  | { type: 'peek' | 'reorder' | 'favor' | 'retrieve'; cards: ExplodingKittensCard[] }
  | { type: 'insert'; positions: number }
export type ExplodingKittensPlacement = { userId: string; place: number; reason: 'exploded' | 'forfeit' | 'winner' }
export type ExplodingKittensGameState = {
  roomId: string; matchId: string; revision: number; decisionId: number; pace: ExplodingKittensPace
  phase: ExplodingKittensPhase; activePlayerId: string | null; turn: number; owedTurns: number; drawCount: number
  discard: ExplodingKittensCard[]; revealedKitten: ExplodingKittensCard | null; chooserId: string | null
  seats: Array<{ userId: string; displayName: string; avatarId?: string; isConnected: boolean; isBot: boolean; handCount: number
    placement: ExplodingKittensPlacement | null }>
  hand: ExplodingKittensCard[]; choice: ExplodingKittensChoice | null
  watching: { userId: string; hand: ExplodingKittensCard[]; choice: ExplodingKittensChoice | null } | null
  timer: { endsAt: number; durationMs: number; remainingMs: number; expired: boolean; isOwner: boolean } | null
  feedback: { beat: 'deal' | 'reveal' | 'transfer' | 'retrieve' | 'defuse' | 'insert' | 'explode'; endsAt: number } | null
  attackStack: Array<{ id: number; actorId: string; card: ExplodingKittensCard; remainingTurns: number }>
  reaction: {
    play: ExplodingKittensPlay; playId: number; lastActorId: string; nopeCount: number; pendingUserIds: string[]
    attack: { targetId: string; owedTurns: number } | null; responses: ExplodingKittensReactionStep[]
  } | null
  history: ExplodingKittensHistoryEvent[]
  privateEvents: Array<{ eventId: number; card: ExplodingKittensCard; transfer?: true } | { eventId: number; position: number }>
  result: { reason: 'winner' | 'end-early'; winnerId: string | null; placements: ExplodingKittensPlacement[] } | null
}
export type ExplodingKittensStatePacket = { roomId: string; state: ExplodingKittensGameState | null }
