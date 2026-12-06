const pendingDisconnects = new Map();

export const RECONNECT_GRACE_MS = 60_000;

export function scheduleDisconnect(userId, roomId, socketId, onExpire) {
	cancelDisconnect(userId); // clear stale timer if any
	const entry = { roomId, socketId };
	entry.timer = setTimeout(() => {
		if (pendingDisconnects.get(userId) !== entry) return;
		pendingDisconnects.delete(userId);
		onExpire();
	}, RECONNECT_GRACE_MS);
	entry.timer.unref();
	pendingDisconnects.set(userId, entry);
}

export function cancelDisconnect(userId, roomId, socketId) {
	const entry = pendingDisconnects.get(userId);
	if (!entry || (roomId !== undefined && entry.roomId !== roomId) ||
		(socketId !== undefined && entry.socketId !== socketId)) return;
	clearTimeout(entry.timer);
	pendingDisconnects.delete(userId);
}
