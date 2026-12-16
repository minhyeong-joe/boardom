import { GAME_TIMER_EXPIRY_DELAY_MS } from "../../../../../shared/game-timer.mjs";
import { getTransaction } from "./transactions.js";

const limits = {
	slow: { opening: 60, hunting: 30, action: 60, resolution: 60, opponent: 20 },
	fast: { opening: 30, hunting: 15, action: 45, resolution: 30, opponent: 10 },
};
const clocks = new WeakMap();

export function startGameClock(game, pace, { onTimeout, onExpire }) {
	if (!Object.hasOwn(limits, pace)) return;
	clocks.set(game, { limits: limits[pace], onTimeout, onExpire });
}

export function stopGameClock(game) {
	clearTimeout(clocks.get(game)?.timeout);
	clocks.delete(game);
}

export function gameClock(game) {
	return clocks.get(game)?.current;
}

export function pendingChoice(game) {
	return getTransaction(game.roomId)?.draft.pendingInteraction ?? game.pendingInteraction;
}

export function expireGameClock(game) {
	const clock = clocks.get(game);
	const current = clock?.current;
	if (!current) return false;
	if (clock.resolving === current) return true;
	if (Date.now() < current.endsAt) return false;
	clearTimeout(clock.timeout);
	clock.resolving = current;
	const resolve = () => {
		if (clocks.get(game)?.current !== current) return;
		try {
			clock.onExpire(current);
		} finally {
			clock.resolving = undefined;
		}
	};
	if (current.expired) {
		resolve();
	} else {
		current.expired = true;
		clock.timeout = setTimeout(resolve, GAME_TIMER_EXPIRY_DELAY_MS);
		clock.timeout.unref();
		clock.onTimeout(current);
	}
	return true;
}

export function updateGameClock(game) {
	const clock = clocks.get(game);
	if (!clock) return;
	if (game.phase === "finished") return stopGameClock(game);

	const hunting = game.phase === "hunting";
	const turn = hunting ? game.huntPicksDone : game.activePlayerIndex;
	const userId = game.players[hunting ? game.huntPickOrder[turn] : turn].userId;
	const key = `${game.round}/${game.phase}/${turn}`;
	const now = Date.now();
	if (clock.phase?.key !== key) {
		const limit = hunting && turn === 0 ? "opening" : game.phase;
		const durationMs = clock.limits[limit] * 1000;
		clock.phase = { key, userId, durationMs, endsAt: now + durationMs };
		clock.remainingMs = undefined;
	}

	const pending = pendingChoice(game);
	const opponent = pending && pending.forUserId !== userId;
	let current = clock.phase;
	if (opponent) {
		if (clock.remainingMs === undefined) clock.remainingMs = Math.max(0, current.endsAt - now);
		if (clock.current?.interactionId === pending.interactionId && clock.current?.userId === pending.forUserId) return;
		const durationMs = clock.limits.opponent * 1000;
		current = { interactionId: pending.interactionId, userId: pending.forUserId, durationMs, endsAt: now + durationMs };
	} else if (clock.remainingMs !== undefined) {
		current.endsAt = now + clock.remainingMs;
		clock.remainingMs = undefined;
	}
	if (clock.current === current) return;
	clock.current = current;
	clock.resolving = undefined;
	clearTimeout(clock.timeout);
	function arm() {
		clock.timeout = setTimeout(() => {
			if (Date.now() < current.endsAt) arm();
			else expireGameClock(game);
		}, Math.max(0, current.endsAt - Date.now()));
		clock.timeout.unref();
	}
	arm();
}
