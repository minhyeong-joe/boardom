import type { RoomMemberIdentity } from '../../../../../shared/room-member';
import type { ValeStanding } from '../../../../../shared/match-history';

// ********** Lobby Events **********

export const LobbyEvents = {
    /** client -> server | payload: none   | Request the current room list on lobby mount */
    GET_ROOMS: 'lobby:rooms',
    /** server -> client | payload: Room[] | Full room list, sent in response to GET_ROOMS */
    ROOMS: 'lobby:rooms',
    /** server -> client | payload: Room   | Broadcast when a new room is created */
    ROOM_ADDED: 'lobby:room-added',
    /** server -> client | payload: Room   | Broadcast when a room's player count or settings change */
    ROOM_UPDATED: 'lobby:room-updated',
    /** server -> client | payload: string (roomId) | Broadcast when a room is removed */
    ROOM_REMOVED: 'lobby:room-removed',
} as const;

// ********** Room Events **********

export const RoomEvents = {
    VOTE_START: 'room:vote-start',
    VOTE_CAST: 'room:vote-cast',
    VOTE_STATE: 'room:vote-state',
    END_EARLY_VOTE_STARTED: 'room:end-early-vote-started',
    KICKED: 'room:kicked',
    /** client -> server | payload: RoomCreatePayload  | Create a new room */
    CREATE:  'room:create',
    /** client -> server | payload: RoomJoinPayload    | Join an existing room */
    JOIN:    'room:join',
    /** client -> server | payload: RoomLeavePayload   | Leave the current room */
    LEAVE:   'room:leave',
    /** client -> server | payload: RoomUpdatePayload  | Update room settings (host only, waiting status only) */
    UPDATE:  'room:update',
    SET_ROLE: 'room:set-role',
    SET_IDLE: 'room:set-idle',
    SPECTATING_DISABLED: 'room:spectating-disabled',
    /** server -> client | payload: RoomJoinedPayload  | Sent to all room sockets when any player joins */
    JOINED:  'room:joined',
    /** server -> client | payload: RoomLeftPayload    | Sent to leaving socket and remaining sockets */
    LEFT:    'room:left',
    /** server -> client | payload: RoomUpdatedPayload | Broadcast to all room sockets when settings change */
    UPDATED: 'room:updated',
    /** server -> client | payload: RoomErrorPayload   | Sent to the requesting socket only on error */
    ERROR:   'room:error',
    /** server -> client | payload: RoomPlayerReconnectingPayload | Player lost connection; 60s grace period started */
    PLAYER_RECONNECTING: 'room:player-reconnecting',
    /** client -> server | payload: { roomId } | Continue in this room from this connection */
    RESUME: 'room:resume',
    MEMBERSHIP: 'room:membership',
    REPLACED: 'room:replaced',
    /** client -> server | payload: none |Emit to toggle player's ready state in the game room. */
    READY:    'room:ready',
} as const;

// ********** Room Payload Types **********

export type RoomVoteRequest = { kind: 'kick'; targetUserId: string } | { kind: 'end-early' };
export type EndEarlyVoteOutcome = 'passed' | 'rejected' | 'expired' | 'cancelled';

export interface RoomVoteState {
    roomId: string;
    vote: {
        id: string;
        kind: RoomVoteRequest['kind'];
        targetName?: string;
        remainingMs: number;
        hasVoted: boolean;
    } | null;
}

export type FirstPlayerMode = 'rotating' | 'randomized';

export interface RoomCreatePayload {
    name: string;
    pace?: 'chill' | 'slow' | 'fast';
    firstPlayerMode?: FirstPlayerMode;
    isPrivate?: boolean;
    maxPlayers?: number;
    allowSpectators?: boolean;
    password?: string;
}

export interface RoomJoinPayload {
    roomId: string;
    password?: string;
}

export interface RoomLeavePayload {
    roomId: string;
}

export interface RoomUpdatePayload {
    roomId: string;
    name?: string;
    pace?: 'chill' | 'slow' | 'fast';
    firstPlayerMode?: FirstPlayerMode;
    isPrivate?: boolean;
    maxPlayers?: number;
    allowSpectators?: boolean;
    confirmRemoveSpectators?: boolean;
    /** Pass null to clear the password (make room public) */
    password?: string | null;
}

export interface RoomInfo {
    id: string;
    name: string;
    hostUserId: string;
    hostUsername: string;
    pace: 'chill' | 'slow' | 'fast';
    firstPlayerMode?: FirstPlayerMode;
    isPrivate: boolean;
    maxPlayers: number;
    currentPlayers: number;
    allowSpectators?: boolean;
    currentSpectators?: number;
    status: 'waiting' | 'in-progress' | 'finished';
}

type RoomMember = RoomMemberIdentity & { username: string; isIdle?: boolean };

export interface RoomDetail extends RoomInfo {
    reconnectGraceMs?: number;
    spectators?: RoomMember[];
    players: (RoomMember & { isConnected: boolean; isReady: boolean })[];
}

export interface RoomJoinedPayload {
    roomDetail: RoomDetail;
}

export interface RoomLeftPayload {
    roomId: string;
    kicked?: boolean;
    roomDetail?: RoomDetail;
    finalStandings?: ValeStanding[];
}

export interface GameEndedPayload {
    reason: string;
    roomId?: string;
    finalStandings?: ValeStanding[];
}

export interface RoomUpdatedPayload {
    roomDetail: RoomDetail;
}

export interface RoomErrorPayload {
    code: string;
    message: string;
    roomId?: string;
}

export type RoomCommandResult<T> = ({ ok: true } & T) | ({ ok: false } & RoomErrorPayload);

export interface RoomPlayerReconnectingPayload {
    userId: string;
    username: string;
}

export const ChatEvents = {
    HISTORY: 'chat:history',
    SEND: 'chat:send',
    ENTRY: 'chat:entry',
} as const;

export type ChatEntry = {
    id: number;
    createdAt: number;
} & (
    | { kind: 'end-early-vote'; outcome: EndEarlyVoteOutcome; userId?: never; username?: never }
    | ({ userId: string; username: string } & (
        | { kind: 'message'; text: string }
        | { kind: 'join' | 'leave' | 'kicked' }
        | { kind: 'ready'; isReady: boolean }
        | { kind: 'role'; role: 'player' | 'spectator' }
    ))
);

export interface ChatEntryPayload {
    roomId: string;
    entry: ChatEntry;
}

type ChatError =
    | { ok: false; code: 'NOT_IN_ROOM' | 'INVALID_MESSAGE' }
    | { ok: false; code: 'RATE_LIMITED'; retryAfterMs: number };

export type ChatHistoryResult = { ok: true; entries: ChatEntry[]; retryAfterMs: number } | ChatError;
export type ChatSendResult = { ok: true; retryAfterMs: number } | ChatError;

// ********** Game Events **********

export const GameEvents = {
    // client → server
    /** Emit to start a game (host only). No payload. */
    START:     'game:start',
    VIEW_PLAYER: 'game:view-player',
    /** Hunt phase: claim a card on the board. payload: HuntPickPayload */
    HUNT_PICK: 'game:hunt-pick',
    /** Action phase: sell a claimed card for stones. payload: SellPayload */
    SELL:      'game:sell',
    /** Action phase: tame a claimed card into hand. payload: TamePayload */
    TAME:      'game:tame',
    /** Action phase: summon a hand card to area. payload: SummonPayload */
    SUMMON:    'game:summon',
    /** Action phase: remove a summoned card (pay 1 stone per round). payload: RemovePayload */
    REMOVE:    'game:remove',
    /** Resolution phase: activate a card's active effect. payload: ActivatePayload */
    ACTIVATE:  'game:activate',
    /** Respond to a pending interaction (e.g. target selection). payload: RespondPayload */
    RESPOND:   'game:respond',
    CANCEL:    'game:cancel',
    /** End your turn. No payload. */
    END_TURN:  'game:end-turn',
    /** Request a fresh state snapshot from the server (e.g. after page refresh). No payload. */
    REQUEST_STATE: 'game:request-state',
    // server → client
    /** Full authoritative state snapshot. payload: ServerGameState */
    STATE:       'game:state',
    /** Partial state update (shallow-merged). payload: Partial<ServerGameState> */
    STATE_DELTA: 'game:state-delta',
    /** A card effect requires player input. payload: InteractionRequest */
    INTERACTION: 'game:interaction',
    /** An action failed validation. payload: { code: string; message: string } */
    ERROR:       'game:error',
    /** Game interrupted or room access expired. Payload: GameEndedPayload. */
    ENDED:       'game:ended',
    /** Broadcast to all room sockets after any player takes a game action. payload: GameActionPayload */
    ACTION:      'game:action',
} as const;

// ── Game payload types ──────────────────────────────────────────────────────

export interface HuntPickPayload {
    cardId: number;
}

export interface SellPayload {
    cardId: number;
}

export interface TamePayload {
    cardId: number;
}

export interface StoneCost {
    red?: number;
    blue?: number;
    purple?: number;
}

export interface SummonPayload {
    cardId: number;
    payment: StoneCost;
}

export interface RemovePayload {
    cardId: number;
    payment: StoneCost;
}

export interface ActivatePayload {
    cardId: number;
}

/**
 * Sent in response to a game:interaction event.
 * The `value` shape depends on the interaction type:
 *   - target (userId string)
 *   - card / discardThenSummon (cardId number)
 *   - cards (cardId[])
 *   - choice (option string)
 */
export interface RespondPayload {
    value: string | number | number[] | Record<string, number>;
}

// ── Server → Client game state shape ───────────────────────────────────────

export interface ServerPlayer extends RoomMemberIdentity {
    username: string;
    color: string;
    score: number;
    stones: { red: number; blue: number; purple: number };
    area: number[];
    discard: number[];
    handCount: number;
    blockedSummonCardIds?: number[];
    hand: number[];      // populated only for the requesting socket's player
    activeEffectsUsed: number[];
    stoneValueBonus: { red: number; blue: number; purple: number };
    stoneOverrides: Array<{ from: string; countsAs: string }>;
    costReductionAll: number;
    costReductionByFamily: { fire: number; water: number; earth: number; wind: number; dragon: number };
}

export interface ServerGameState {
    finalStandings?: ValeStanding[];
    viewedPlayerId?: string;
    roomId: string;
    round: number;
    phase: 'hunting' | 'action' | 'resolution' | 'finished';
    firstPlayerIndex: number;
    activePlayerIndex: number;
    /** Server may send player indices (number) or userIds (string) */
    huntPickOrder: (string | number)[];
    huntPicksDone: number;
    drawDeckCount: number;
    discardPileCount: number;
    boardZones: { fire: number[]; water: number[]; earth: number[]; wind: number[]; dragon: number[] };
    boardMarkers: Record<string, string>;   // cardId (string key) → userId
    pendingInteraction: {
        interactionId?: string;
        canCancel?: boolean;
        type: 'target' | 'card' | 'cards' | 'choice' | 'discardThenSummon' | 'stoneOverflow' | 'genieActivation';
        forUserId: string;
        cardId: number;
        context: Record<string, unknown>;
    } | null;
    players: ServerPlayer[];
}

// ── game:action payload ──────────────────────────────────────────────────────

export type GameAction =
    | 'start'
    | 'hunt-pick'
    | 'sell'
    | 'tame'
    | 'summon'
    | 'remove'
    | 'activate'
    | 'respond'
    | 'end-turn'
    | 'interaction';

export interface GameActionPayload {
    action: GameAction;
    userId: string;
    username: string;
    /** True when an end-turn action advances resolution automatically. */
    automatic?: boolean;
    /** Resolution turns skipped while processing an end-turn action, in turn order. */
    skippedPlayers?: { userId: string; username: string }[];
    /** Card acted upon (hunt-pick, sell, tame, summon, remove, activate, interaction) */
    cardId?: number;
    /** Stones the player received as a result (sell) */
    stonesGained?: StoneCost;
    /** For 'respond': type of the interaction that was answered.
     *  For 'interaction': type of the pending interaction. */
    interactionType?: 'target' | 'card' | 'cards' | 'choice' | 'discardThenSummon' | 'stoneOverflow';
}
