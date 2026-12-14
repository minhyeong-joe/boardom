export { ChatEvents, LobbyEvents, RoomEvents } from "../../../realtime/rooms/events.js";

// ─── Game Events ───────────────────────────────────────────────────────────

/** @readonly */
export const GameEvents = Object.freeze({
	// ── Client → Server ──────────────────────────────────────────────────────
	/** client -> server | payload: none                   | Host starts the game */
	START: "game:start",
	VIEW_PLAYER: "game:view-player",
	/** client -> server | payload: { cardId }             | Pick a card in hunting phase */
	HUNT_PICK: "game:hunt-pick",
	/** client -> server | payload: { cardId }             | Sell a board card for stones */
	SELL: "game:sell",
	/** client -> server | payload: { cardId }             | Take board card into hand */
	TAME: "game:tame",
	/** client -> server | payload: { cardId, payment }    | Pay cost, summon card to area */
	SUMMON: "game:summon",
	/** client -> server | payload: { cardId }             | Discard summoned card, pay round cost */
	REMOVE: "game:remove",
	/** client -> server | payload: { cardId }             | Activate active effect (resolution phase) */
	ACTIVATE: "game:activate",
	/** client -> server | payload: { type, value }        | Answer pending interaction */
	RESPOND: "game:respond",
	CANCEL: "game:cancel",
	/** client -> server | payload: none                   | End action or resolution turn */
	END_TURN: "game:end-turn",
	/** client -> server | payload: { roomId }             | Request a fresh snapshot for the account’s current room */
	REQUEST_STATE: "game:request-state",

	// ── Server → Client ──────────────────────────────────────────────────────
	/** server -> client | payload: ClientGameState        | Full personalized game state snapshot */
	STATE: "game:state",
	/** server -> client | payload: Partial<ClientGameState> | Partial state update */
	STATE_DELTA: "game:state-delta",
	/** server -> client | payload: InteractionPayload     | Server needs player input */
	INTERACTION: "game:interaction",
	/** server -> client | payload: { message }            | Invalid action error */
	ERROR: "game:error",
	/** server -> client | payload: { reason, username, roomId, finalStandings? } | Interrupted match or expired room access */
	ENDED: "game:ended",
	/** server -> client | payload: GameActionPayload      | Broadcast to all room sockets after any player takes an action */
	ACTION: "game:action",
});

// ─── JSDoc type definitions (mirrors client-side TypeScript interfaces) ────

/**
 * @typedef {'chill' | 'slow' | 'fast'} RoomPace
 * @typedef {'rotating' | 'randomized'} FirstPlayerMode
 * @typedef {'waiting' | 'in-progress'} RoomStatus
 */

/**
 * @typedef {object} RoomInfo
 * @property {string}     id
 * @property {string}     name
 * @property {string}     hostUserId
 * @property {string}     hostUsername
 * @property {RoomPace}   pace
 * @property {FirstPlayerMode} firstPlayerMode
 * @property {import('../../../../shared/room-seats.mjs').RoomSeatOrder} seatOrder
 * @property {boolean}    isPrivate
 * @property {number}     maxPlayers
 * @property {number}     currentPlayers
 * @property {RoomStatus} status
 */

/**
 * @typedef {import('../../../../shared/room-member.js').RoomMemberIdentity & { username: string }} RoomPlayer
 */

/**
 * @typedef {RoomInfo & { players: RoomPlayer[], reconnectGraceMs: number }} RoomDetail
 */

// ─── Payload types ─────────────────────────────────────────────────────────

/**
 * @typedef {object} RoomCreatePayload
 * @property {string}    name
 * @property {RoomPace}  [pace]
 * @property {FirstPlayerMode} [firstPlayerMode]
 * @property {import('../../../../shared/room-seats.mjs').RoomSeatOrder} [seatOrder]
 * @property {boolean}   [isPrivate]
 * @property {number}    [maxPlayers]
 * @property {boolean}   [allowSpectators]
 * @property {string}    [password]
 */

/**
 * @typedef {object} RoomJoinPayload
 * @property {string} roomId
 * @property {string} [password]
 */

/**
 * @typedef {object} RoomLeavePayload
 * @property {string} roomId
 */

/**
 * @typedef {object} RoomUpdatePayload
 * @property {string}         roomId
 * @property {string}         [name]
 * @property {RoomPace}       [pace]
 * @property {FirstPlayerMode} [firstPlayerMode]
 * @property {import('../../../../shared/room-seats.mjs').RoomSeatOrder} [seatOrder]
 * @property {boolean}        [isPrivate]
 * @property {number}         [maxPlayers]
 * @property {boolean}        [allowSpectators]
 * @property {boolean}        [confirmRemoveSpectators]
 * @property {string|null}    [password]   - null clears the password
 */

/**
 * @typedef {object} RoomJoinedPayload
 * @property {RoomDetail} roomDetail
 */

/**
 * @typedef {object} RoomLeftPayload
 * @property {string}      roomId
 * @property {RoomDetail}  [roomDetail]   - present only on remaining-member broadcasts
 * @property {object[]} [finalStandings] - present for a departing player who forfeited
 */

/**
 * @typedef {object} RoomUpdatedPayload
 * @property {RoomDetail} roomDetail
 */

/**
 * @typedef {object} RoomErrorPayload
 * @property {string} code
 * @property {string} message
 */
