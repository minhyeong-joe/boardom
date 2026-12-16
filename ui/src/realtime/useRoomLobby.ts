import { useEffect, useState } from "react";
import type { Socket } from "socket.io-client";
import type { RoomSeatOrder } from "../../../shared/room-seats.mjs";
import type { RoomPace } from "../i18n/roomPaceText";
import { LobbyEvents, RoomEvents } from "./roomEvents";

export interface LobbyRoom<Mode extends string = string> {
	id: string;
	name: string;
	hostUserId: string;
	hostUsername: string;
	firstPlayerMode?: Mode;
	seatOrder?: RoomSeatOrder;
	isPrivate: boolean;
	maxPlayers: number;
	maxScore?: number;
	wordLanguage?: string;
	pace?: RoomPace;
	currentPlayers: number;
	allowSpectators?: boolean;
	currentSpectators?: number;
	status: "waiting" | "in-progress" | "finished";
}

export function useRoomLobby<Room extends LobbyRoom>(socket: Socket) {
	const [rooms, setRooms] = useState<Room[]>([]);
	const [membership, setMembership] = useState<Pick<Room, "id"> | null>(null);

	useEffect(() => {
		const refreshRooms = () => {
			socket.emit(LobbyEvents.GET_ROOMS);
		};
		const onRooms = (data: Room[]) => setRooms(data);
		const onRoomChanged = (room: Room) =>
			setRooms((prev) =>
				prev.some((r) => r.id === room.id)
					? prev.map((r) => (r.id === room.id ? room : r))
					: [...prev, room],
			);
		const onRoomRemoved = (roomId: string) => {
			setRooms((prev) => prev.filter((r) => r.id !== roomId));
			setMembership((prev) => (prev?.id === roomId ? null : prev));
		};
		const onMembership = (room: Room | null) => setMembership(room);

		socket.on(LobbyEvents.ROOMS, onRooms);
		socket.on(LobbyEvents.ROOM_ADDED, onRoomChanged);
		socket.on(LobbyEvents.ROOM_UPDATED, onRoomChanged);
		socket.on(LobbyEvents.ROOM_REMOVED, onRoomRemoved);
		socket.on(RoomEvents.MEMBERSHIP, onMembership);
		socket.on("connect", refreshRooms);
		if (socket.connected) refreshRooms();

		return () => {
			socket.off(LobbyEvents.ROOMS, onRooms);
			socket.off(LobbyEvents.ROOM_ADDED, onRoomChanged);
			socket.off(LobbyEvents.ROOM_UPDATED, onRoomChanged);
			socket.off(LobbyEvents.ROOM_REMOVED, onRoomRemoved);
			socket.off(RoomEvents.MEMBERSHIP, onMembership);
			socket.off("connect", refreshRooms);
		};
	}, [socket]);

	return { rooms, membership };
}
