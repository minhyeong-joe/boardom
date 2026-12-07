import {
	Search,
	Plus,
	SearchX,
	Eye,
	Lock,
	LockOpen,
	RotateCcw,
	ChevronsUpDown,
	ArrowUp,
	ArrowDown,
} from "lucide-react";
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
	const [rooms, setRooms] = useState<RoomInfo[]>([]);
	const [roomSort, setRoomSort] = useState<{
		key: "name" | "host" | "players" | "status" | "access";
		direction: "asc" | "desc";
	}>({ key: "name", direction: "asc" });
	const [searchQuery, setSearchQuery] = useState("");
	const [showCreateModal, setShowCreateModal] = useState(false);
	const [pendingJoinRoom, setPendingJoinRoom] = useState<RoomInfo | null>(null);

	const [membership, setMembership] = useState<Pick<RoomInfo, "id"> | null>(
		null,
	);
	const membershipDialogRef = useRef<HTMLDialogElement>(null);
	const pendingCommand = useRef(false);
	const autoResumeAttempted = useRef(false);
	const skipAutoResume = location.state?.skipAutoResume === true;

	useEffect(() => {
		if (user && membership) membershipDialogRef.current?.showModal();
	}, [user, membership]);

	useEffect(() => {
		const refreshRooms = () => {
			socket.emit(LobbyEvents.GET_ROOMS);
		};
		const onRooms = (data: RoomInfo[]) => setRooms(data);
		const onRoomChanged = (room: RoomInfo) =>
			setRooms((prev) =>
				prev.some((r) => r.id === room.id)
					? prev.map((r) => (r.id === room.id ? room : r))
					: [...prev, room],
			);
		const onRoomRemoved = (roomId: string) => {
			setRooms((prev) => prev.filter((r) => r.id !== roomId));
			setMembership((prev) => (prev?.id === roomId ? null : prev));
		};
		const onMembership = (room: RoomInfo | null) => setMembership(room);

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

	const filteredRooms = rooms
		.filter(
			(room) =>
				room.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
				room.hostUsername.toLowerCase().includes(searchQuery.toLowerCase()),
		)
		.sort((a, b) => {
			let result = 0;
			switch (roomSort.key) {
				case "name":
					result = a.name.localeCompare(b.name);
					break;
				case "host":
					result = a.hostUsername.localeCompare(b.hostUsername);
					break;
				case "players": {
					const fillA = a.currentPlayers / a.maxPlayers;
					const fillB = b.currentPlayers / b.maxPlayers;
					result =
						fillB - fillA ||
						a.currentPlayers - b.currentPlayers ||
						a.maxPlayers - b.maxPlayers;
					break;
				}
				case "status": {
					const statusOrder = { waiting: 0, "in-progress": 1, finished: 2 };
					result = statusOrder[a.status] - statusOrder[b.status];
					break;
				}
				case "access":
					result = Number(a.isPrivate) - Number(b.isPrivate);
					break;
			}
			return (
				(roomSort.direction === "asc" ? result : -result) ||
				a.id.localeCompare(b.id)
			);
		});
	const toggleRoomSort = (key: typeof roomSort.key) =>
		setRoomSort((current) => ({
			key,
			direction:
				current.key === key
					? current.direction === "asc"
						? "desc"
						: "asc"
					: key === "players"
						? "desc"
						: "asc",
		}));
	const sortHeader = (
		label: string,
		key: typeof roomSort.key,
		align: "left" | "center" = "left",
	) => (
		<button
			type="button"
			onClick={() => toggleRoomSort(key)}
			className={`inline-flex items-center gap-1 hover:text-ink ${align === "center" ? "justify-center" : ""}`}
			aria-label={`${label}, ${roomSort.key === key ? (roomSort.direction === "asc" ? "ascending" : "descending") : "not sorted"}`}
		>
			{label}
			{roomSort.key !== key ? (
				<ChevronsUpDown size={12} aria-hidden="true" />
			) : roomSort.direction === "asc" ? (
				<ArrowUp size={12} aria-hidden="true" />
			) : (
				<ArrowDown size={12} aria-hidden="true" />
			)}
		</button>
	);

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
		[navigate, socket, t],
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
			<div className="vale-play-board vale-game-surface min-w-0 pb-16">
				<GameReference gameInfoPath="/catalog/vale-of-eternity" />

				{/* Main Content */}
				<div className="p-3 sm:p-6">
					<div className="w-full rounded-lg bg-surface/95 p-3 shadow-xl sm:p-6">
						{/* Panel Header */}
						<div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
							<p className="text-muted text-sm">
								{connection === "connecting"
									? t("gameConnecting")
									: t("roomsAvailable", {
											count: filteredRooms.length,
											plural: filteredRooms.length !== 1 ? "s" : "",
										})}
							</p>
							<div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
								{/* Search */}
								<div className="relative min-w-28 flex-1 sm:flex-none">
									<Search
										size={14}
										aria-hidden="true"
										className="inline-block absolute left-3 top-1/2 -translate-y-1/2 text-muted text-xs pointer-events-none"
									/>
									<input
										type="text"
										placeholder={t("searchRooms")}
										aria-label={t("searchRooms")}
										value={searchQuery}
										onChange={(e) => setSearchQuery(e.target.value)}
										className="w-full sm:w-52 pl-9 pr-4 py-2 bg-field border border-field-line rounded-lg text-ink placeholder-muted focus:outline-none focus:border-focus-blue focus:ring-1 focus:ring-focus-blue text-sm"
									/>
								</div>
								{/* Create Room */}
								<button
									onClick={handleCreateRoom}
									disabled={connection !== "connected"}
									className="flex items-center gap-2 bg-action-blue hover:bg-action-blue-hover text-white font-semibold py-2 px-4 rounded-lg transition-colors duration-200 cursor-pointer text-sm whitespace-nowrap"
								>
									<Plus size={14} aria-hidden="true" className="inline-block" />
									{t("createRoom")}
								</button>
							</div>
						</div>

						{/* Rooms Table */}
						<div className="overflow-x-auto">
							<table className="vale-play-table w-full">
								<thead>
									<tr className="border-b border-line">
										<th className="text-left text-muted text-xs font-semibold uppercase tracking-wide pb-3 pr-4">
											{sortHeader(t("roomName"), "name")}
										</th>
										<th className="text-left text-muted text-xs font-semibold uppercase tracking-wide pb-3 pr-4">
											{sortHeader(t("host"), "host")}
										</th>
										<th className="text-center text-muted text-xs font-semibold uppercase tracking-wide pb-3 pr-4">
											{sortHeader(t("players"), "players", "center")}
										</th>
										<th className="text-center text-muted text-xs font-semibold uppercase tracking-wide pb-3 pr-4">
											{t("firstPlayerMode")}
										</th>
										<th className="text-center text-muted text-xs font-semibold uppercase tracking-wide pb-3 pr-4">
											{sortHeader(t("status"), "status", "center")}
										</th>
										<th className="text-center text-muted text-xs font-semibold uppercase tracking-wide pb-3 pr-4">
											{sortHeader(t("access"), "access", "center")}
										</th>
										<th className="pb-3" />
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-700/50">
									{filteredRooms.length === 0 ? (
										<tr>
											<td
												colSpan={7}
												className="text-center text-muted py-10 text-sm"
											>
												<div className="flex flex-col items-center gap-3">
													<SearchX
														size={30}
														aria-hidden="true"
														className="text-muted"
													/>
													<span>{t("noRooms")}</span>
												</div>
											</td>
										</tr>
									) : (
										filteredRooms.map((room) => {
											const isFull = room.currentPlayers === room.maxPlayers;
											const isJoinable =
												room.status !== "finished" &&
												((room.status === "waiting" && !isFull) ||
													room.allowSpectators);

											return (
												<tr
													key={room.id}
													className="hover:bg-raised/30 transition-colors duration-150"
												>
													{/* Room Name */}
													<td className="py-3.5 pr-4">
														<span className="text-ink font-medium">
															{room.name}
														</span>
													</td>

													{/* Host */}
													<td className="py-3.5 pr-4">
														<span className="text-muted text-sm">
															{room.hostUsername}
														</span>
													</td>

													{/* Players */}
													<td className="py-3.5 pr-4 text-center">
														<span
															className={`text-sm font-medium ${isFull ? "text-danger-red" : "text-muted"}`}
														>
															{room.currentPlayers}/{room.maxPlayers}
															{(room.allowSpectators ||
																!!room.currentSpectators) && (
																<span
																	className="ml-2 whitespace-nowrap text-muted"
																	aria-label={`${t("spectators")}: ${room.currentSpectators ?? 0}`}
																>
																	<Eye
																		size={14}
																		aria-hidden="true"
																		className="inline-block mr-1"
																	/>
																	{room.currentSpectators ?? 0}
																</span>
															)}
														</span>
													</td>

													<td className="py-3.5 pr-4 text-center text-sm text-muted">
														{t(room.firstPlayerMode ?? "rotating")}
													</td>

													{/* Status Badge */}
													<td className="py-3.5 pr-4 text-center">
														{room.status === "waiting" ? (
															<span className="inline-flex items-center gap-1.5 text-xs font-medium text-positive bg-positive-surface px-2.5 py-1 rounded-full border border-positive-line">
																<span className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
																{t("waiting")}
															</span>
														) : (
															<span className="inline-flex items-center gap-1.5 text-xs font-medium text-warning bg-warning-surface px-2.5 py-1 rounded-full border border-warning-line">
																<span className="w-1.5 h-1.5 bg-amber-400 rounded-full animate-pulse" />
																{t(
																	room.status === "finished"
																		? "gameOver"
																		: "inProgress",
																)}
															</span>
														)}
													</td>

													{/* Lock Icon */}
													<td className="py-3.5 pr-4 text-center">
														{room.isPrivate ? (
															<Lock
																size={14}
																aria-hidden="true"
																className="inline-block text-warning text-sm"
															/>
														) : (
															<LockOpen
																size={14}
																aria-hidden="true"
																className="inline-block text-muted text-sm"
															/>
														)}
													</td>

													{/* Join Button */}
													<td className="py-3.5 text-right">
														<button
															onClick={() => handleJoin(room)}
															disabled={!isJoinable}
															className="text-sm font-semibold py-1.5 px-4 rounded-lg transition-colors duration-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-action-blue hover:enabled:bg-action-blue-hover text-white"
														>
															{t(
																isJoinable &&
																	(isFull || room.status === "in-progress")
																	? "joinAsSpectator"
																	: "join",
															)}
														</button>
													</td>
												</tr>
											);
										})
									)}
								</tbody>
							</table>
						</div>

						{/* Legend */}
						<div className="flex items-center gap-5 mt-5 pt-4 border-t border-line/50">
							<span className="flex items-center gap-1.5 text-xs text-muted">
								<Lock
									size={14}
									aria-hidden="true"
									className="inline-block text-warning"
								/>
								{t("private")}
							</span>
							<span className="flex items-center gap-1.5 text-xs text-muted">
								<LockOpen
									size={14}
									aria-hidden="true"
									className="inline-block text-muted"
								/>
								{t("public")}
							</span>
						</div>
					</div>
				</div>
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
