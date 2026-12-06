import { randomUUID } from "node:crypto";
import { GameEvents } from "./contracts.js";
import { CardData } from "./effects/cardData.js";
import { VALE_GAME_ID } from "./game-id.js";
import { getRoomBySocketId } from "./store/rooms.js";
import { getGame } from "./store/game.js";
import { getTransaction } from "./store/transactions.js";

const matchLogs = new WeakMap();
const cardEvents = new Set([
	GameEvents.HUNT_PICK, GameEvents.SELL, GameEvents.TAME, GameEvents.SUMMON,
	GameEvents.REMOVE, GameEvents.ACTIVATE,
]);

function cardReference(cardId) {
	return { cardId, cardName: CardData[cardId]?.name ?? null };
}

function cardList(cardIds) {
	return { cardIds, cardNames: cardIds.map((id) => CardData[id]?.name ?? null) };
}

function playerModifiers(player) {
	const stoneValueBonus = Object.entries(player.stoneValueBonus).filter(([, amount]) => amount !== 0);
	const familyDiscounts = Object.entries(player.costReductionByFamily).filter(([, amount]) => amount !== 0);
	return {
		stoneCapacityBonus: player.stoneCapacityBonus || undefined,
		stoneValueBonus: stoneValueBonus.length ? Object.fromEntries(stoneValueBonus) : undefined,
		stoneOverrides: player.stoneOverrides.length ? player.stoneOverrides : undefined,
		costReductionAll: player.costReductionAll || undefined,
		costReductionByFamily: familyDiscounts.length ? Object.fromEntries(familyDiscounts) : undefined,
	};
}

export function logStoneCounts({ red, blue, purple }) {
	return {
		red: Number.isFinite(red) ? red : 0,
		blue: Number.isFinite(blue) ? blue : 0,
		purple: Number.isFinite(purple) ? purple : 0,
	};
}

export function describeResponse(game, type, value, context) {
	switch (type) {
		case "stoneOverflow":
			return value && typeof value === "object" ? logStoneCounts(value) : undefined;
		case "target":
			return game.players.find(({ userId }) => userId === value)?.userId;
		case "discardThenSummon":
			if (Number.isSafeInteger(value)) return cardReference(value);
			if (Number.isSafeInteger(value?.discardCardId) && Number.isSafeInteger(value?.summonCardId)) {
				return { discard: cardReference(value.discardCardId), summon: cardReference(value.summonCardId) };
			}
			return;
		case "card":
		case "genieActivation":
			return Number.isSafeInteger(value) ? cardReference(value) : undefined;
		case "cards":
			return Array.isArray(value) ? cardList(value.slice(0, 70).filter(Number.isSafeInteger)) : undefined;
		case "choice": {
			const options = Array.isArray(context?.options) ? context.options : [];
			const isOption = (option) => Number.isSafeInteger(option) ||
				(typeof option === "string" && options.includes(option));
			return Array.isArray(value) ? value.slice(0, 70).filter(isOption) : isOption(value) ? value : undefined;
		}
	}
}

function matchLog(game) {
	let match = matchLogs.get(game);
	if (!match) {
		match = { id: randomUUID(), sequence: 0, drawCount: 0 };
		matchLogs.set(game, match);
	}
	return match;
}

function committedState(game, match) {
	const draws = game.revealedDraws.slice(match.drawCount).map(({ cardId, userId }) => ({
		...cardReference(cardId),
		userId,
	}));
	match.drawCount = game.revealedDraws.length;
	return {
		round: game.round,
		phase: game.phase,
		firstPlayerId: game.players[game.firstPlayerIndex]?.userId,
		activePlayerId: game.players[game.activePlayerIndex]?.userId,
		huntPickOrder: game.huntPickOrder.map((index) => game.players[index]?.userId),
		huntPicksDone: game.huntPicksDone,
		boardZones: Object.fromEntries(Object.entries(game.boardZones).map(([family, ids]) => [family, cardList(ids)])),
		boardMarkers: game.boardMarkers,
		drawDeckCount: game.drawDeck.length,
		draws: draws.length ? draws : undefined,
		discardPile: cardList(game.discardPile),
		players: game.players.map((player) => ({
			userId: player.userId,
			displayName: player.username,
			color: player.color,
			score: player.score,
			stones: logStoneCounts(player.stones),
			hand: cardList(player.hand),
			summoned: cardList(player.area),
			discard: player.discard.length ? cardList(player.discard) : undefined,
			activeEffectsUsed: player.activeEffectsUsed.length ? cardList(player.activeEffectsUsed) : undefined,
			...playerModifiers(player),
		})),
	};
}

export function logSocketEvent(event, {
	userId, username, displayName, roomId = null, game, outcome = "processed", reason, actions, requestedCard,
}) {
	const match = game ? matchLog(game) : undefined;
	const sequence = match ? ++match.sequence : undefined;
	const context = {
		timestamp: new Date().toISOString(),
		gameId: VALE_GAME_ID,
		event,
		roomId,
		matchId: match?.id,
		sequence,
	};
	console.log(JSON.stringify({
		...context,
		kind: game || actions ? "action" : undefined,
		actor: { userId, username, displayName },
		outcome,
		reason,
		requestedCard: requestedCard && !actions?.some(({ cardId }) => cardId === requestedCard.cardId)
			? requestedCard : undefined,
		action: actions?.length === 1 ? actions[0] : undefined,
		actions: actions?.length > 1 ? actions : undefined,
	}));
	const stateUnchanged = event === GameEvents.REQUEST_STATE || outcome === "pending" || outcome === "cancelled";
	if (game && (sequence === 1 || !stateUnchanged)) {
		console.log(JSON.stringify({ ...context, kind: "state", ...committedState(game, match) }));
	}
}

export function withGameEventLogging(event, io, socket, handler) {
	return (...args) => {
		const roomBefore = getRoomBySocketId(socket.id);
		const gameBefore = roomBefore && getGame(roomBefore.id);
		const transactionBefore = roomBefore && getTransaction(roomBefore.id);
		const actionCount = transactionBefore?.actions.length;
		const actions = [];
		let outcome = "processed";
		let reason;
		const observedIo = {
			sockets: io.sockets,
			to: (target) => io.to(target),
			emitGameAction(target, action, details) {
				actions.push({
					type: action.action,
					userId: action.userId === socket.data.userId ? undefined : action.userId,
					...(Number.isSafeInteger(action.cardId) && cardReference(action.cardId)),
					interactionType: action.interactionType,
					stonesGained: action.stonesGained,
					automatic: action.automatic,
					skippedPlayerIds: action.skippedPlayers?.map(({ userId }) => userId),
					...details,
				});
				io.to(target).emit(GameEvents.ACTION, action);
			},
		};
		const observedSocket = Object.create(socket);
		observedSocket.emit = (name, data, ...rest) => {
			if (name === GameEvents.ERROR) {
				outcome = "rejected";
				reason = "game_action_rejected";
			} else if (name === GameEvents.ENDED && data?.reason === "session_expired") {
				outcome = "rejected";
				reason = "session_expired";
			}
			return socket.emit(name, data, ...rest);
		};
		try {
			return handler(observedIo, observedSocket, ...args);
		} catch (error) {
			outcome = "failed";
			reason = "handler_exception";
			throw error;
		} finally {
			const room = getRoomBySocketId(socket.id) ?? roomBefore;
			const { userId, accountUsername, displayName } = socket.data;
			const transaction = room && getTransaction(room.id);
			if (outcome === "processed" && transaction &&
				(transaction !== transactionBefore || transaction.actions.length !== actionCount)) {
				outcome = "pending";
			} else if (outcome === "processed" && event === GameEvents.CANCEL && transactionBefore && !transaction) {
				outcome = "cancelled";
			}
			const { cardId } = args[0] ?? {};
			logSocketEvent(event, {
				userId,
				username: accountUsername?.includes("@") ? undefined : accountUsername,
				displayName,
				roomId: room?.id,
				game: (room && getGame(room.id)) ?? gameBefore,
				outcome,
				reason,
				actions,
				requestedCard: cardEvents.has(event) && Number.isSafeInteger(cardId) ? cardReference(cardId) : undefined,
			});
		}
	};
}
