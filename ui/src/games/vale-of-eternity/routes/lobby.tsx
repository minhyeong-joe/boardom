import { RotateCcw } from "lucide-react";
import { RoomLobbyList } from "../../../components/RoomLobbyList";
import { useRoomLobby } from "../../../realtime/useRoomLobby";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import {
	LobbyEvents,
	RoomEvents,
	type RoomCreatePayload,
	type RoomJoinPayload,
	type RoomJoinedPayload,
	type RoomCommandResult,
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
	const navigate = useNavigate();
	const location = useLocation();
	const { socket, member: user, connection } = useValePlay();
	const { lang, t } = useI18n();
	const { rooms, membership, setMembership } = useRoomLobby<RoomInfo>(socket);
	const [showCreateModal, setShowCreateModal] = useState(false);
	const [pendingJoinRoom, setPendingJoinRoom] = useState<RoomInfo | null>(null);

	const membershipDialogRef = useRef<HTMLDialogElement>(null);
	const pendingCommand = useRef(false);
	const autoResumeAttempted = useRef(false);
	const skipAutoResume = location.state?.skipAutoResume === true;

	useEffect(() => {
		if (user && membership) membershipDialogRef.current?.showModal();
	}, [user, membership]);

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

		emitJoin(room.id, undefined);
	};

	const sendRoomCommand = useCallback(
		async (
			event:
				| typeof RoomEvents.CREATE
				| typeof RoomEvents.JOIN
				| typeof RoomEvents.RESUME,
			payload: RoomCreatePayload | RoomJoinPayload,
			automatic = false,
		) => {
			if (!socket.connected || pendingCommand.current) return;
			pendingCommand.current = true;
			try {
				const result: RoomCommandResult<RoomJoinedPayload> = await socket
					.timeout(5000)
					.emitWithAck(event, payload);
				if (result.ok) {
					navigate(`${VALE_ROOM_PATH}/${result.roomDetail.id}`, {
						replace: automatic,
						state: { roomDetail: result.roomDetail },
					});
					return;
				}
				if (result.code === "ALREADY_IN_ROOM" && result.roomId) {
					setMembership({ id: result.roomId });
				} else if (event === RoomEvents.RESUME) {
					setMembership(null);
				}
				toast.error(
					result.code === "WRONG_PASSWORD"
						? t("incorrectRoomPassword")
						: result.message,
				);
			} catch {
				toast.error(t("roomRequestTimeout"));
				if (socket.connected) socket.emit(LobbyEvents.GET_ROOMS);
			} finally {
				pendingCommand.current = false;
			}
		},
		[navigate, setMembership, socket, t],
	);

	useEffect(() => {
		if (!user || !membership || skipAutoResume || autoResumeAttempted.current)
			return;
		// Attempt once per lobby visit. A failed request keeps the manual retry
		// available instead of repeatedly taking the room from another tab.
		autoResumeAttempted.current = true;
		void sendRoomCommand(RoomEvents.RESUME, { roomId: membership.id }, true);
	}, [user, membership, skipAutoResume, sendRoomCommand]);

	if (!user) return null;

	const emitJoin = (roomId: string, password?: string) =>
		sendRoomCommand(RoomEvents.JOIN, { roomId, password });

	const handleCreateRoom = () => {
		setShowCreateModal(true);
	};

	const handleCreate = (data: RoomSettingsFormData) => {
		const payload: RoomCreatePayload = {
			name: data.name,
			pace: data.pace,
			firstPlayerMode: data.firstPlayerMode,
			isPrivate: !!data.password,
			maxPlayers: data.maxPlayers,
			allowSpectators: data.allowSpectators,
			password: data.password || undefined,
		};

		void sendRoomCommand(RoomEvents.CREATE, payload);
		setShowCreateModal(false);
	};

	return (
		<>
			<div className="vale-game-surface min-w-0 flex-1 pb-16">
				<div className="px-3 pt-4 sm:px-6">
					<GameReference lobby />
				</div>

				<RoomLobbyList
					rooms={rooms}
					language={lang}
					connection={connection}
					t={(key) => t(key === "rooms" ? "roomName" : key === "waitingForRooms" ? "gameConnecting" : key)}
					roomsAvailable={(count) => t("roomsAvailable", { count, plural: count === 1 ? "" : "s" })}
					firstPlayerLabel={(mode) => t(mode ?? "rotating")}
					onCreate={handleCreateRoom}
					onJoin={handleJoin}
				/>
			</div>

			{membership && (
				<dialog
					ref={membershipDialogRef}
					aria-labelledby="existing-room-message"
					onCancel={(event) => event.preventDefault()}
					className="vale-game-surface m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line/70 bg-paper p-8 text-center text-ink shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
				>
					<p
						id="existing-room-message"
						className="mb-6 text-base font-semibold leading-relaxed text-ink"
					>
						{t("existingRoom")}
					</p>
					<button
						type="button"
						autoFocus
						onClick={() =>
							void sendRoomCommand(RoomEvents.RESUME, { roomId: membership.id })
						}
						className="inline-flex cursor-pointer items-center justify-center gap-2.5 rounded-lg bg-action-blue px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-950/40 transition-colors hover:bg-action-blue-hover focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus-blue"
					>
						<RotateCcw size={14} aria-hidden="true" className="inline-block" />
						{t("returnToRoom")}
					</button>
				</dialog>
			)}

			{/* Create Room Modal */}
			{showCreateModal && (
				<RoomSettingsModal
					defaultRoomName={
						lang === "ko"
							? `${user.displayName}의 방`
							: `${user.displayName}'s Room`
					}
					onClose={() => setShowCreateModal(false)}
					onSave={handleCreate}
				/>
			)}

			{/* Join Room Modal (private rooms) */}
			{pendingJoinRoom && (
				<JoinRoomModal
					roomName={pendingJoinRoom.name}
					onClose={() => setPendingJoinRoom(null)}
					onJoin={(password) => {
						setPendingJoinRoom(null);
						emitJoin(pendingJoinRoom.id, password);
					}}
				/>
			)}
		</>
	);
}
