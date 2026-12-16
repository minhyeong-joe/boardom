import { broadcastGameState, emitGameAction } from "../broadcast.js";
import { describeResponse, logStoneCounts } from "../logging.js";
import { runTransaction } from "./transactions.js";
import { getTransaction } from "../store/transactions.js";
import { gameClock, pendingChoice, startGameClock, stopGameClock } from "../store/timing.js";
import { closeRoomVote } from "../store/votes.js";
import { completedValeMatch, persistValeMatch } from "../../results.js";
import { publicStandings } from "../../../../matches/standings.js";
import { nextStartingSeat } from "../../../../realtime/rooms/seats.js";
import { GAME_TIMER_EXPIRED } from "../../../../../shared/game-timer.mjs";
/**
 * Socket event handlers for all in-game actions.
 * Every handler validates state before mutating.
 * On success: broadcast updated state to room.
 * On failure: emit game:error to the requesting socket only.
 */

import { GameEvents, LobbyEvents, RoomEvents } from "../contracts.js";
import { getRoom, getRoomBySocketId, toRoomDetail, toRoomInfo } from "../store/rooms.js";
import { CardEffectRepo } from "../effects/repo.js";
import {
	createGame,
	getGame,
	deleteGame,
	getPlayer,
	summonCard,
	discardFromArea,
	earnStones,
	recomputePermanents,
	validatePayment,
	areaLimit,
	playerHasBoardMarkers,
	checkEndGame,
	startActionPhase,
	startResolutionPhase,
	startRound,
	SELL_REWARDS,
	checkStoneOverflow,
	stoneValue,
} from "../store/game.js";
import { CardData } from "../effects/cardData.js";
import {
	resolveEffect,
	fireOnSummonTriggers,
	fireOnTameTriggers,
	checkSummonFeasibility,
	hasResolvableActiveEffect,
	getActivatableCards,
} from "../effects/index.js";
import { timeoutResponses } from "./timeout-responses.js";

// ─── Broadcast helpers ─────────────────────────────────────────────────────

/**
 * Broadcast state delta (same personalized logic but tagged as delta).
 * Here we just send the full personalized state for simplicity.
 */
function broadcastDelta(io, gs) {
	broadcastGameState(io, gs);
}

function gameError(socket, message) {
	socket.emit(GameEvents.ERROR, { message });
}

function emitInteractionIfPending(io, gs) {
	if (!gs.pendingInteraction) return;
	const forPlayer = getPlayer(gs, gs.pendingInteraction.forUserId);
	if (!forPlayer) return;
	io.to(forPlayer.socketId).emit(GameEvents.INTERACTION, gs.pendingInteraction);
	io.to(gs.roomId).emit(GameEvents.ACTION, {
		action: "interaction",
		userId: forPlayer.userId,
		username: forPlayer.username,
		cardId: gs.pendingInteraction.cardId,
		interactionType: gs.pendingInteraction.type,
	});
}

// ─── game:start ────────────────────────────────────────────────────────────

export function handleGameStart(io, socket, saveMatch) {
	const { userId } = socket.data;
	const room = getRoomBySocketId(socket.id);
	if (!room) return gameError(socket, "Room not found");
	if (room.hostUserId !== userId)
		return gameError(socket, "Only host can start the game");
	if (room.status !== "waiting")
		return gameError(socket, "Game already started");
	if (room.players.length < 2)
		return gameError(socket, "Need at least 2 players");
	if (room.players.some((p) => !p.isConnected))
		return gameError(socket, "All players must be connected");
	if (room.players.some((p) => p.userId !== room.hostUserId && !p.isReady))
		return gameError(socket, "Not all players are ready");

	closeRoomVote(io, room);
	room.status = "in-progress";
	room.players.forEach((p) => {
		if (p.userId !== room.hostUserId) {
			p.isReady = false;
		}
	});
	const randomized = room.firstPlayerMode === "randomized";
	const startIndex = nextStartingSeat(room.lastRotatingStartIndex, room.players.length);
	const gs = createGame(room.id, room.players, { startIndex, randomized, seatOrder: room.seatOrder });
	startGameClock(gs, room.pace, {
		onTimeout({ userId }) {
			const player = getPlayer(gs, userId);
			io.to(player.socketId).emit(GAME_TIMER_EXPIRED, { roomId: gs.roomId });
		},
		onExpire: (clock) => finishTimedTurn(io, gs, clock, saveMatch),
	});
	if (!randomized) room.lastRotatingStartIndex = startIndex;
	for (const spectator of room.spectators) spectator.viewedPlayerId = gs.players[gs.firstPlayerIndex]?.userId;

	broadcastGameState(io, gs);
	io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room) });
	io.to("lobby").emit(LobbyEvents.ROOM_UPDATED, toRoomInfo(room));
	emitGameAction(io, room.id, {
		action: "start",
		userId,
		username: getPlayer(gs, userId)?.username ?? "",
	});
}

// ─── game:hunt-pick ────────────────────────────────────────────────────────

export function handleHuntPick(io, socket, payload, gs = getGameForSocket(socket)) {
	const { userId } = socket.data;
	if (!gs) return gameError(socket, "No active game");

	if (gs.phase !== "hunting") return gameError(socket, "Not in hunting phase");

	const activeUserId = gs.players[gs.huntPickOrder[gs.huntPicksDone]]?.userId;
	if (activeUserId !== userId)
		return gameError(socket, "Not your turn to hunt");

	const { cardId, round, huntPicksDone } = payload ?? {};
	if (!cardId) return gameError(socket, "cardId required");
	if ((round !== undefined && round !== gs.round) ||
		(huntPicksDone !== undefined && huntPicksDone !== gs.huntPicksDone)) {
		return gameError(socket, "This hunting pick is no longer current");
	}

	// Validate: card is on board and unclaimed
	const allBoardCards = Object.values(gs.boardZones).flat();
	if (!allBoardCards.includes(cardId))
		return gameError(socket, "Card not on board");
	if (gs.boardMarkers[cardId]) return gameError(socket, "Card already claimed");

	// Place marker
	gs.boardMarkers[cardId] = userId;
	gs.huntPicksDone += 1;

	// Check if all picks done
	const totalPicks = gs.huntPickOrder.length;
	if (gs.huntPicksDone >= totalPicks) {
		// All markers placed — begin action phase
		startActionPhase(gs);
	}

	broadcastDelta(io, gs);
	emitGameAction(io, gs.roomId, {
		action: "hunt-pick",
		userId,
		username: getPlayer(gs, userId)?.username ?? "",
		cardId,
	});
}

// ─── game:sell ─────────────────────────────────────────────────────────────

function executeSell(io, socket, payload, draft) {
	const { userId } = socket.data;
	const gs = draft;
	if (!gs) return gameError(socket, "No active game");
	if (gs.phase !== "action") return gameError(socket, "Not in action phase");
	if (gs.players[gs.activePlayerIndex]?.userId !== userId)
		return gameError(socket, "Not your turn");

	const { cardId } = payload ?? {};
	if (!cardId) return gameError(socket, "cardId required");

	// Validate player has marker on this card
	if (gs.boardMarkers[cardId] !== userId)
		return gameError(socket, "No marker on this card");

	const card = CardData[cardId];
	if (!card) return gameError(socket, "Invalid card");

	const player = getPlayer(gs, userId);

	// Remove marker
	delete gs.boardMarkers[cardId];

	// Remove card from board zone
	const zone = gs.boardZones[card.family];
	const idx = zone.indexOf(cardId);
	if (idx !== -1) zone.splice(idx, 1);

	// Add to discard
	gs.discardPile.push(cardId);

	// Grant sell reward
	const reward = SELL_REWARDS[card.family];
	if (reward.red) earnStones(player, "red", reward.red);
	if (reward.blue) earnStones(player, "blue", reward.blue);
	if (reward.purple) earnStones(player, "purple", reward.purple);

	checkStoneOverflow(gs, userId);
	broadcastDelta(io, gs);
	emitGameAction(io, gs.roomId, {
		action: "sell",
		userId,
		username: player.username,
		cardId,
		stonesGained: {
			red: reward.red ?? 0,
			blue: reward.blue ?? 0,
			purple: reward.purple ?? 0,
		},
	});
	emitInteractionIfPending(io, gs);
}

// ─── game:tame ─────────────────────────────────────────────────────────────

export function handleTame(io, socket, payload, gs = getGameForSocket(socket)) {
	const { userId } = socket.data;
	if (!gs) return gameError(socket, "No active game");
	if (gs.phase !== "action") return gameError(socket, "Not in action phase");
	if (gs.players[gs.activePlayerIndex]?.userId !== userId)
		return gameError(socket, "Not your turn");

	const { cardId } = payload ?? {};
	if (!cardId) return gameError(socket, "cardId required");

	if (gs.boardMarkers[cardId] !== userId)
		return gameError(socket, "No marker on this card");

	const card = CardData[cardId];
	if (!card) return gameError(socket, "Invalid card");

	const player = getPlayer(gs, userId);

	// Remove marker
	delete gs.boardMarkers[cardId];

	// Remove from board zone
	const zone = gs.boardZones[card.family];
	const idx = zone.indexOf(cardId);
	if (idx !== -1) zone.splice(idx, 1);

	// Add to hand
	player.hand.push(cardId);

	// Fire onTame permanent triggers
	fireOnTameTriggers(gs, player, cardId);

	broadcastDelta(io, gs);
	emitGameAction(io, gs.roomId, {
		action: "tame",
		userId,
		username: player.username,
		cardId,
	});
}

// ─── game:summon ───────────────────────────────────────────────────────────

function executeSummon(io, socket, payload, draft) {
	const { userId } = socket.data;
	const gs = draft;
	if (!gs) return gameError(socket, "No active game");
	if (gs.phase !== "action") return gameError(socket, "Not in action phase");
	if (gs.players[gs.activePlayerIndex]?.userId !== userId)
		return gameError(socket, "Not your turn");

	const { cardId, payment } = payload ?? {};
	if (!cardId || !payment)
		return gameError(socket, "cardId and payment required");

	const player = getPlayer(gs, userId);
	if (!player.hand.includes(cardId))
		return gameError(socket, "Card not in hand");

	// Area limit
	if (player.area.length >= areaLimit(gs)) {
		return gameError(
			socket,
			`Area full — remove a card first (limit: ${areaLimit(gs)})`,
		);
	}

	// Payment validation
	const payResult = validatePayment(player, cardId, payment);
	if (!payResult.ok) return gameError(socket, payResult.error);

	// Pre-check instant effect feasibility (Ember etc.)
	const feasibility = checkSummonFeasibility(gs, player, cardId);
	if (!feasibility.ok) return gameError(socket, feasibility.error);

	// Move card hand → area and deduct payment
	summonCard(gs, player, cardId, payment);
	recomputePermanents(player);

	// Fire instant effect
	const def = CardEffectRepo[cardId];
	if (def) {
		const iIdx = def.effects.findIndex((e) => e.type === "instant");
		if (iIdx !== -1) {
			const result = resolveEffect(gs, userId, cardId, iIdx, { payment });
			if (!result.ok && !result.needsInteraction) {
				// The transaction wrapper discards the failed draft.
				return gameError(socket, result.error);
			}
		}
	}

	// Fire onSummon permanent triggers from other cards in area
	fireOnSummonTriggers(gs, player, cardId, payment);

	checkStoneOverflow(gs, userId);
	broadcastDelta(io, gs);
	emitGameAction(io, gs.roomId, {
		action: "summon",
		userId,
		username: player.username,
		cardId,
	}, { payment: logStoneCounts(payment) });
	emitInteractionIfPending(io, gs);
}

// ─── game:remove ───────────────────────────────────────────────────────────

export function handleRemove(io, socket, payload) {
	const { userId } = socket.data;
	const gs = getGameForSocket(socket);
	if (!gs) return gameError(socket, "No active game");
	if (gs.phase !== "action") return gameError(socket, "Not in action phase");
	if (gs.players[gs.activePlayerIndex]?.userId !== userId)
		return gameError(socket, "Not your turn");

	const { cardId } = payload ?? {};
	if (!cardId) return gameError(socket, "cardId required");

	const { payment } = payload ?? {};
	if (!payment) return gameError(socket, "payment required");

	const player = getPlayer(gs, userId);
	if (!player.area.includes(cardId))
		return gameError(socket, "Card not in your area");

	// Remove costs: stone value ≥ current round number
	const removeCost = gs.round;
	const paid =
		stoneValue(player, "red", payment.red ?? 0) +
		stoneValue(player, "blue", payment.blue ?? 0) +
		stoneValue(player, "purple", payment.purple ?? 0);
	if (paid < removeCost) {
		return gameError(
			socket,
			`Remove costs ${removeCost} stone value. You only paid ${paid}`,
		);
	}
	// for each payment stones, check if player has them and deduct
	for (const color of Object.keys(payment)) {
		const count = payment[color] ?? 0;
		if (count < 0)
			return gameError(socket, "Payment cannot have negative counts");
		if (count > player.stones[color])
			return gameError(socket, `Not enough ${color} stones`);
		player.stones[color] -= count;
	}

	discardFromArea(gs, player, cardId);
	recomputePermanents(player);

	broadcastDelta(io, gs);
	emitGameAction(io, gs.roomId, {
		action: "remove",
		userId,
		username: player.username,
		cardId,
	}, { payment: logStoneCounts(payment) });
}

// ─── game:activate ─────────────────────────────────────────────────────────

function executeActivate(io, socket, payload, draft) {
	const { userId } = socket.data;
	const gs = draft;
	if (!gs) return gameError(socket, "No active game");
	if (gs.phase !== "resolution")
		return gameError(socket, "Not in resolution phase");
	if (gs.players[gs.activePlayerIndex]?.userId !== userId)
		return gameError(socket, "Not your resolution turn");

	const { cardId } = payload ?? {};
	if (!cardId) return gameError(socket, "cardId required");

	const player = getPlayer(gs, userId);
	if (!player.area.includes(cardId))
		return gameError(socket, "Card not in your area");
	if (player.activeEffectsUsed.includes(cardId))
		return gameError(socket, "Already activated this round");

	const def = CardEffectRepo[cardId];
	if (!def) return gameError(socket, "No effect definition");
	const eIdx = def.effects.findIndex((e) => e.type === "active");
	if (eIdx === -1) return gameError(socket, "Card has no active effect");

	const result = resolveEffect(gs, userId, cardId, eIdx, null);
	if (!result.ok && !result.needsInteraction) {
		return gameError(socket, result.error ?? "Effect failed");
	}

	if (!result.needsInteraction) {
		player.activeEffectsUsed.push(cardId);
	}

	checkStoneOverflow(gs, userId);
	broadcastDelta(io, gs);
	emitGameAction(io, gs.roomId, {
		action: "activate",
		userId,
		username: player.username,
		cardId,
	});
	emitInteractionIfPending(io, gs);
}

// ─── game:respond ──────────────────────────────────────────────────────────

function executeRespond(io, socket, payload, draft) {
	const { userId } = socket.data;
	const gs = draft;
	if (!gs) return gameError(socket, "No active game");
	if (!gs.pendingInteraction)
		return gameError(socket, "No pending interaction");
	if (gs.pendingInteraction.forUserId !== userId)
		return gameError(socket, "Not your interaction");

	const {
		type: interactionType,
		cardId,
		context: pCtx,
		activationOwnerCardId = cardId,
	} = gs.pendingInteraction;
	const { value } = payload ?? {};

	const respondAction = {
		action: "respond",
		userId,
		username: getPlayer(gs, userId)?.username ?? "",
		cardId,
		interactionType,
	};
	const responseDetails = { selection: describeResponse(gs, interactionType, value, pCtx) };

	// Stone overflow: player sends kept stone counts { red, blue, purple } summing to cap
	if (gs.pendingInteraction.type === "stoneOverflow") {
		const cap = gs.pendingInteraction.context.cap;
		const player = getPlayer(gs, userId);
		if (!player) return gameError(socket, "Player not found");
		if (
			typeof value !== "object" ||
			value === null ||
			typeof value.red !== "number" ||
			typeof value.blue !== "number" ||
			typeof value.purple !== "number"
		) {
			return gameError(socket, "Invalid stone overflow payload");
		}
		const { red, blue, purple } = value;
		if (red < 0 || blue < 0 || purple < 0)
			return gameError(socket, "Stone counts cannot be negative");
		if (
			red > player.stones.red ||
			blue > player.stones.blue ||
			purple > player.stones.purple
		)
			return gameError(socket, "Cannot keep more stones than you have");
		if (red + blue + purple !== cap)
			return gameError(socket, `Kept total must equal cap (${cap})`);
		player.stones.red = red;
		player.stones.blue = blue;
		player.stones.purple = purple;
		gs.pendingInteraction = null;
		resumeGenieSequence(gs);
		broadcastDelta(io, gs);
		emitGameAction(io, gs.roomId, respondAction, responseDetails);
		emitInteractionIfPending(io, gs);
		return;
	}

	// Build context from pending + response
	const responseContext = buildResponseContext(interactionType, value, pCtx);
	gs.pendingInteraction = null;

	// Re-run the effect with the response context
	const effectingPlayer =
		gs.players.find((p) =>
			pCtx?.actingUserId ? p.userId === pCtx.actingUserId : p.userId === userId,
		) ?? getPlayer(gs, userId);

	const def = CardEffectRepo[cardId];
	if (!def) return gameError(socket, "No effect def for responding card");

	// Find the relevant effect index.
	// During action phase, Genie may have activated a card's active effect and parked it
	// in pendingGenieActivations; in that case we must look for "active", not "instant".
	const isGenieSubActivation =
		gs.pendingGenieActivations?.activatingCardId === activationOwnerCardId;
	let eIdx = def.effects.findIndex((e) =>
		isGenieSubActivation
			? e.type === "active"
			: (gs.phase === "resolution" && e.type === "active") ||
				(gs.phase === "action" && e.type === "instant"),
	);
	if (eIdx === -1) eIdx = 0;

	const result = resolveEffect(
		gs,
		effectingPlayer.userId,
		cardId,
		eIdx,
		responseContext,
	);

	if (!result.ok && !result.needsInteraction) {
		return gameError(socket, result.error ?? "Response failed");
	}

	// Preserve the activation owner through every choice of a copied effect.
	if (result.needsInteraction && gs.pendingInteraction && activationOwnerCardId !== cardId) {
		gs.pendingInteraction.activationOwnerCardId = activationOwnerCardId;
	}

	// Mark the activating card, not the card supplying a copied effect, as used.
	if (!result.needsInteraction && gs.phase === "resolution") {
		const effPlayer = getPlayer(gs, effectingPlayer.userId);
		if (effPlayer && !effPlayer.activeEffectsUsed.includes(activationOwnerCardId)) {
			effPlayer.activeEffectsUsed.push(activationOwnerCardId);
		}
	}

	if (!result.needsInteraction) {
		checkStoneOverflow(gs, effectingPlayer.userId);
	}

	if (!result.needsInteraction) resumeGenieSequence(gs);

	broadcastDelta(io, gs);
	emitGameAction(io, gs.roomId, respondAction, responseDetails);
	emitInteractionIfPending(io, gs);
}

function resumeGenieSequence(gs) {
	if (!gs.pendingInteraction && gs.pendingGenieActivations) {
		const { remainingCardIds, actingUserId, activatingCardId } =
			gs.pendingGenieActivations;
		gs.pendingGenieActivations = null;
		const geniePlayer = getPlayer(gs, actingUserId);
		if (geniePlayer) {
			if (
				activatingCardId &&
				!geniePlayer.activeEffectsUsed.includes(activatingCardId)
			) {
				geniePlayer.activeEffectsUsed.push(activatingCardId);
			}
			const stillRemaining = remainingCardIds.filter((id) =>
				geniePlayer.area.includes(id),
			);
			if (stillRemaining.length > 0) {
				gs.pendingInteraction = {
					type: "genieActivation",
					forUserId: actingUserId,
					cardId: 49,
					context: {
						phase: "geniePickNext",
						prompt: "Genie — choose which card to activate",
						options: stillRemaining,
					},
				};
			}
		}
	}

}

function buildResponseContext(type, value, pCtx) {
	switch (type) {
		case "target":
			return { ...pCtx, targetUserId: value };
		case "genieActivation":
			return { ...pCtx, cardId: value, value };
		case "card":
			if (pCtx?.phase === "pickTargetCard") {
				return { ...pCtx, targetCardId: value, cardId: value, value };
			}
			return { ...pCtx, cardId: value, value };
		case "cards":
			return { ...pCtx, cardIds: value, value };
		case "choice":
			return { ...pCtx, choiceIndex: value };
		case "discardThenSummon":
			return { ...pCtx, value };
		default:
			return { ...pCtx, value };
	}
}

// ─── game:end-turn ─────────────────────────────────────────────────────────

export function handleEndTurn(io, socket, saveMatch, gs = getGameForSocket(socket)) {
	const { userId } = socket.data;
	if (!gs) return gameError(socket, "No active game");
	if (pendingChoice(gs)) return gameError(socket, "Finish the pending action first");
	if (gs.players[gs.activePlayerIndex]?.userId !== userId)
		return gameError(socket, "Not your turn");

	const endTurnAction = {
		action: "end-turn",
		userId,
		username: getPlayer(gs, userId)?.username ?? "",
	};

	if (gs.phase === "action") {
		// Rule: cannot end turn if any markers remain on board
		if (playerHasBoardMarkers(gs, userId)) {
			return gameError(
				socket,
				"Must sell or tame all your board cards before ending turn",
			);
		}

		// Advance to next player
		const n = gs.players.length;
		const next = (gs.activePlayerIndex + 1) % n;
		gs.activePlayerIndex = next;

		// If we've gone all the way around, start resolution
		if (next === gs.firstPlayerIndex) {
			startResolutionPhase(gs);
		}

		broadcastDelta(io, gs);
		emitGameAction(io, gs.roomId, endTurnAction);
		return;
	}

	if (gs.phase === "resolution") {
		// Rule: cannot end resolution turn if resolvable active effects remain
		const player = getPlayer(gs, userId);
		if (hasResolvableActiveEffect(gs, player)) {
			return gameError(
				socket,
				"Must activate all available active effects before ending turn",
			);
		}

		// Advance to next player, auto-skipping those with no resolvable active effects
		const n = gs.players.length;
		const skippedPlayers = [];
		let roundDone = false;
		for (let i = 0; i < n; i++) {
			const next = (gs.activePlayerIndex + 1) % n;
			gs.activePlayerIndex = next;
			if (next === gs.firstPlayerIndex) {
				roundDone = true;
				break;
			}
			const nextPlayer = gs.players[next];
			if (hasResolvableActiveEffect(gs, nextPlayer)) break;
			skippedPlayers.push({ userId: nextPlayer.userId, username: nextPlayer.username });
		}

		if (roundDone) {
			endRound(io, gs, saveMatch);
		} else {
			broadcastDelta(io, gs);
		}
		// The UI ends resolution turns automatically once the player has no effects left.
		emitGameAction(io, gs.roomId, { ...endTurnAction, automatic: true, skippedPlayers });
		return;
	}

	gameError(socket, "Cannot end turn in this phase");
}

function endRound(io, gs, saveMatch) {
	if (checkEndGame(gs)) {
		gs.phase = "finished";
		stopGameClock(gs);
		const room = getRoom(gs.roomId);
		if (room) closeRoomVote(io, room);
		const match = completedValeMatch(gs);
		const saved = persistValeMatch(saveMatch, match);
		if (saved) void saved.then(() => finishGame(io, gs, match));
		else finishGame(io, gs, match);
		return;
	}
	startRound(gs);
	broadcastGameState(io, gs);
}

function finishGame(io, gs, match) {
	if (getGame(gs.roomId) === gs) {
		const room = getRoom(gs.roomId);
		if (room) {
			room.status = "waiting";
		}
		deleteGame(gs.roomId);
		// Deliver final standings once to current players. Waiting-room state
		// requests must not replay this completed game after a join or reconnect.
		broadcastGameState(io, gs, publicStandings(match.players));
		if (room) {
			io.to(room.id).emit(RoomEvents.UPDATED, { roomDetail: toRoomDetail(room) });
			io.to("lobby").emit(LobbyEvents.ROOM_UPDATED, toRoomInfo(room));
		}
	}
}

// ─── Helper: find game state for a socket ────────────────────────────────

function getGameForSocket(socket) {
	const room = getRoomBySocketId(socket.id);
	const game = room?.status === "in-progress" && !getTransaction(room.id) ? getGame(room.id) : null;
	return game?.phase === "finished" ? null : game;
}

export function handleSummon(io, socket, payload) {
	return runTransaction(io, socket, payload, executeSummon, false);
}

export function handleSell(io, socket, payload) {
	return runTransaction(io, socket, payload, executeSell, false);
}

export function handleActivate(io, socket, payload) {
	return runTransaction(io, socket, payload, executeActivate, false);
}

export function handleRespond(io, socket, payload) {
	return runTransaction(io, socket, payload, executeRespond, true);
}

function finishTimedTurn(io, game, expired, saveMatch) {
	if (getGame(game.roomId) !== game || getRoom(game.roomId)?.status !== "in-progress") {
		stopGameClock(game);
		return;
	}
	const { userId } = expired;
	const player = getPlayer(game, userId);
	const socket = { id: player.socketId, data: { userId }, emit() {} };
	if (game.phase === "hunting") {
		const cardId = Object.values(game.boardZones).flat().find((id) => !game.boardMarkers[id]);
		handleHuntPick(io, socket, { cardId }, game);
		return;
	}

	// Finish the expired turn's own choices and actions in display order. A new
	// opponent prompt takes over the clock until that player responds or expires.
	while (gameClock(game) === expired) {
		const pending = pendingChoice(game);
		if (pending) {
			const draft = getTransaction(game.roomId)?.draft ?? game;
			const values = timeoutResponses(pending, getPlayer(draft, pending.forUserId));
			let resolved = false;
			for (const value of values) {
				let rejected = false;
				const chooser = { data: { userId: pending.forUserId }, emit: () => { rejected = true; } };
				runTransaction(io, chooser, { interactionId: pending.interactionId, value }, executeRespond, true, game);
				if (!rejected) {
					resolved = true;
					break;
				}
			}
			if (!resolved) {
				console.error("Vale timer could not resolve a card prompt", { cardId: pending.cardId, type: pending.type });
				return;
			}
			if (expired.interactionId) return;
		} else if (game.phase === "action") {
			for (const cardId of Object.values(game.boardZones).flat()) {
				if (game.boardMarkers[cardId] === userId) handleTame(io, socket, { cardId }, game);
			}
			return handleEndTurn(io, socket, saveMatch, game);
		} else {
			const cardId = getActivatableCards(player)[0];
			if (cardId === undefined) return handleEndTurn(io, socket, saveMatch, game);
			let rejected = false;
			runTransaction(io, { ...socket, emit: () => { rejected = true; } }, { cardId }, executeActivate, false, game);
			if (rejected) {
				console.error("Vale timer could not activate a card", { cardId });
				return;
			}
		}
	}
}
