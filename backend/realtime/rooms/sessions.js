const pendingDisconnects = new Map();

export const RECONNECT_GRACE_MS = 60_000;

export function scheduleDisconnect(userId, roomId, socketId, onExpire) {
	cancelDisconnect(userId, roomId);
	const key = `${roomId}:${userId}`;
	const entry = { socketId };
	entry.timer = setTimeout(() => {
		if (pendingDisconnects.get(key) !== entry) return;
		pendingDisconnects.delete(key);
		onExpire();
	}, RECONNECT_GRACE_MS);
	entry.timer.unref();
	pendingDisconnects.set(key, entry);
}

export function cancelDisconnect(userId, roomId, socketId) {
	const key = `${roomId}:${userId}`;
	const entry = pendingDisconnects.get(key);
	if (!entry || (socketId !== undefined && entry.socketId !== socketId)) return;
	clearTimeout(entry.timer);
	pendingDisconnects.delete(key);
}
