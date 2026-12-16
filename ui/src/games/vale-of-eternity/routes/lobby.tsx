import { DEFAULT_ROOM_SEAT_ORDER } from "../../../../../shared/room-seats.mjs";
import { RoomLobbyList } from "../../../components/RoomLobbyList";
import { RoomSwitchDialog } from "../../../components/RoomSwitchDialog";
import { useLobbyRoomCommand } from "../../../realtime/useLobbyRoomCommand";
import { useRoomLobby } from "../../../realtime/useRoomLobby";
import { useState } from "react";
import {
	RoomEvents,
	type RoomCreatePayload,
	type RoomInfo,
} from "../sockets/contract";

import { GameReference } from "../components/GameReference";
import { VALE_ROOM_PATH, useValePlay } from "../playContext";
import { JoinRoomModal } from "../components/JoinRoomModal";
import {
	RoomSettingsModal,
	type RoomSettingsFormData,
} from "../components/RoomSettingsModal";
import { useI18n } from "../i18n";

export default function Lobby() {
	const { socket, member: user, connection } = useValePlay();
	const { lang, t } = useI18n();
	const { rooms, membership } = useRoomLobby<RoomInfo>(socket);
	const [showCreateModal, setShowCreateModal] = useState(false);
	const [pendingJoinRoom, setPendingJoinRoom] = useState<RoomInfo | null>(null);
	const [createError, setCreateError] = useState("");
	const connected = connection === "connected";
	const command = useLobbyRoomCommand({
		socket, connected, roomPath: VALE_ROOM_PATH, membershipId: membership?.id, language: lang,
		timeoutMessage: t("roomRequestTimeout"),
		roomError: (code, message) => code === "WRONG_PASSWORD" ? t("incorrectRoomPassword") : message,
	});
	const { busy, send } = command;

	const handleJoin = (room: RoomInfo) => {
		if (
			room.status === "finished" ||
			(!room.allowSpectators &&
				(room.status !== "waiting" || room.currentPlayers >= room.maxPlayers))
		)
			return;

		if (room.isPrivate) {
			setPendingJoinRoom(room);
			return;
		}

		void send(RoomEvents.JOIN, { roomId: room.id });
	};

	if (!user) return null;

	const handleCreateRoom = () => {
		setCreateError("");
		setShowCreateModal(true);
	};

	const handleCreate = (data: RoomSettingsFormData) => {
		const payload: RoomCreatePayload = {
			name: data.name,
			pace: data.pace,
			firstPlayerMode: data.firstPlayerMode,
			seatOrder: data.seatOrder,
			isPrivate: !!data.password,
			maxPlayers: data.maxPlayers,
			allowSpectators: data.allowSpectators,
			password: data.password || undefined,
		};

		setCreateError("");
		void send(RoomEvents.CREATE, payload, { onError: setCreateError });
	};

	return (
		<>
			<div className="vale-game-surface">
				<GameReference lobby />

				<RoomLobbyList
					className="mt-3"
					rooms={rooms}
					showPace
					language={lang}
					connection={connection}
					busy={busy}
					t={(key) => t(key === "rooms" ? "roomName" : key)}
					roomsAvailable={(count) => t("roomsAvailable", { count, plural: count === 1 ? "" : "s" })}
					settingsForRoom={(room) => ({
						firstPlayerLabel: t(room.firstPlayerMode ?? "rotating"),
						seatOrder: room.seatOrder ?? DEFAULT_ROOM_SEAT_ORDER,
					})}
					onCreate={handleCreateRoom}
					onJoin={handleJoin}
				/>
			</div>

			{showCreateModal && (
				<RoomSettingsModal
					paceOptions={["chill", "slow", "fast"]}
					defaultRoomName={
						lang === "ko"
							? `${user.displayName}의 방`
							: `${user.displayName}'s Room`
					}
					pending={busy}
					disableSubmit={!connected}
					error={createError}
					onClose={() => setShowCreateModal(false)}
					onSave={handleCreate}
				/>
			)}

			{pendingJoinRoom && (
				<JoinRoomModal
					roomName={pendingJoinRoom.name}
					onClose={() => setPendingJoinRoom(null)}
					onJoin={(password) => {
						setPendingJoinRoom(null);
						void send(RoomEvents.JOIN, { roomId: pendingJoinRoom.id, password });
					}}
				/>
			)}
			<RoomSwitchDialog command={command} language={lang} connected={connected} />
		</>
	);
}
