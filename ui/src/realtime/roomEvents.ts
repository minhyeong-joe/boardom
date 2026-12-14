import type { EndEarlyVoteOutcome } from '../../../shared/room-votes.mjs'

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
    /** Client subscribes with true or unsubscribes with false. Server sends the active room member count. */
    ACTIVE_USERS: 'lobby:active-users',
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
    /** Client sends { roomId } to shuffle seated players in a waiting room (host only). */
    SHUFFLE_SEATS: 'room:shuffle-seats',
    TRANSFER_HOST: 'room:transfer-host',
    SET_ROLE: 'room:set-role',
    SET_IDLE: 'room:set-idle',
    SPECTATING_DISABLED: 'room:spectating-disabled',
    /** server -> client | payload: RoomJoinedPayload  | Sent to all room sockets when any player joins */
    JOINED:  'room:joined',
    /** server -> client | payload: RoomLeftPayload    | Sent to leaving socket and remaining sockets */
    LEFT:    'room:left',
    /** server -> client | payload: { roomDetail, settingsChanged?, seatsShuffled? } | Broadcast when room details change */
    UPDATED: 'room:updated',
    /** server -> client | payload: RoomErrorPayload   | Sent to the requesting socket only on error */
    ERROR:   'room:error',
    /** server -> client | payload: RoomPlayerReconnectingPayload | Player lost connection; 60s grace period started */
    PLAYER_RECONNECTING: 'room:player-reconnecting',
    /** client -> server | payload: { roomId } | Continue in this room from this connection */
    RESUME: 'room:resume',
    MEMBERSHIP: 'room:membership',
    SESSION: 'room:session',
    REPLACED: 'room:replaced',
    /** client -> server | optional { roomId, isReady } sets readiness, no payload toggles it for legacy rooms. */
    READY:    'room:ready',
} as const;
export const ChatEvents = {
  HISTORY: 'chat:history',
  SEND: 'chat:send',
  ENTRY: 'chat:entry',
} as const

export type ChatEntry = {
    id: number;
    createdAt: number;
} & (
    | { kind: 'end-early-vote'; outcome: EndEarlyVoteOutcome; userId?: never; username?: never }
    | ({ userId: string; username: string } & (
        | { kind: 'message'; text: string; team?: 'red' | 'blue' }
        | { kind: 'join'; role?: 'spectator' }
        | { kind: 'leave' | 'kicked' }
        | { kind: 'ready'; isReady: boolean }
        | { kind: 'role'; role: 'player' | 'spectator' }
    ))
);

export interface ChatEntryPayload {
    roomId: string;
    matchId?: string;
    entry: ChatEntry;
}

type ChatError =
    | { ok: false; code: 'NOT_IN_ROOM' | 'INVALID_MESSAGE' | 'CHAT_READ_ONLY' | 'CHAT_UNAVAILABLE' }
    | { ok: false; code: 'RATE_LIMITED'; retryAfterMs: number };

export type ChatHistoryResult = { ok: true; entries: ChatEntry[]; retryAfterMs: number } | ChatError;
export type ChatSendResult = { ok: true; retryAfterMs: number } | ChatError;
