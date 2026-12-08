import {
	ArrowLeft,
	Clock3,
	LogOut,
	Settings2,
} from "lucide-react";
import { SPLENDOR_START_EVENT } from "../../../../shared/splendor-room.mjs";
import { useEffect, useId, useState, type RefObject } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { LeaveRoomDialog } from "../../components/LeaveRoomDialog";
import { PlayerProfileDialog } from "../../components/PlayerProfileDialog";
import { RoomChat } from "../../components/RoomChat";
import { RoomSpectators } from "../../components/RoomSpectators";
import { RoomInfo } from "../../components/RoomInfo";
import { RoomActionsMenu } from "../../components/RoomActionsMenu";
import { RoomWaitingControls } from "../../components/RoomWaitingControls";
import {
	GameRoomDock,
	GameRoomDockButton,
} from "../../components/GameRoomDock";
import { GameRoomHeader } from "../../components/GameRoomHeader";
import { RoomSettingsDialog } from "../../components/RoomSettingsDialog";
import { translations } from "../../i18n/translations";
import { translateRoom } from "../../i18n/roomText";
import { SplendorBoard } from "./components/SplendorBoard";
import {
	SplendorPlayerArea,
	SplendorPlayers,
	SplendorRoomHistory,
} from "./components/SplendorRoomPanels";
import { RoomEvents } from "../../realtime/roomEvents";
import {
	splendorLobbyText,
	splendorRoomError,
	splendorRoomText,
} from "./i18n";
import { SplendorGameResources } from "./SplendorGameResources";
import {
	SPLENDOR_LOBBY_PATH,
	useSplendorPlay,
	type RoomResult,
	type SplendorRoomDetail,
} from "./playContext";

export default function SplendorRoom({
	roomNavigationGuardRef,
	accountPageOpen,
}: {
	roomNavigationGuardRef: RefObject<((destination: string) => void) | null>;
	accountPageOpen: boolean;
}) {
	const { socket, user, language, connection } = useSplendorPlay();
	const { roomId } = useParams();
	const { state, pathname } = useLocation();
	const navigate = useNavigate();
	const labels = splendorLobbyText[language];
	const [room, setRoom] = useState<SplendorRoomDetail | null>(() =>
		state?.roomDetail?.id === roomId ? state.roomDetail : null,
	);
	const [resumeAttempt, setResumeAttempt] = useState(0);
	const [roomSync, setRoomSync] = useState<{ roomId: string | undefined; socketId: string; ok: boolean }>();
	const [leaving, setLeaving] = useState(false);
	const [starting, setStarting] = useState(false);
	const [editing, setEditing] = useState(false);
	const [panel, setPanel] = useState<"chat" | "history" | null>(null);
	const [leaveDestination, setLeaveDestination] = useState<string | null>(null);
	const [profileMemberId, setProfileMemberId] = useState<string>();
	const dockPanelId = useId();
	const hasRoom = room?.id === roomId;
	const currentSync = roomSync?.roomId === roomId && roomSync?.socketId === socket.id ? roomSync : undefined;
	const roomReady = connection === "connected" && currentSync?.ok === true;
	const syncFailed = connection === "connected" && currentSync?.ok === false;
	const roomLabels = splendorRoomText[language];
	const messages = translations[language];

	useEffect(() => {
		if (hasRoom && roomReady && socket.connected) {
			socket.emit(RoomEvents.SET_IDLE, { roomId, isIdle: accountPageOpen });
		}
	}, [accountPageOpen, roomReady, hasRoom, roomId, socket]);

	useEffect(() => {
		if (!hasRoom) return;
		roomNavigationGuardRef.current = setLeaveDestination;
		return () => {
			roomNavigationGuardRef.current = null;
		};
	}, [hasRoom, roomNavigationGuardRef]);

	useEffect(() => {
		let mounted = true;
		const returnToLobby = (code: string) => {
			toast.error(splendorRoomError(language, code), { position: "top-right" });
			void navigate(SPLENDOR_LOBBY_PATH, {
				replace: true,
				state: { skipAutoResume: true },
			});
		};
		const update = ({ roomDetail }: { roomDetail: SplendorRoomDetail }) => {
			if (roomDetail.id === roomId) setRoom(roomDetail);
		};
		const memberLeft = (event: {
			roomId: string;
			roomDetail?: SplendorRoomDetail;
		}) => {
			if (event.roomId !== roomId) return;
			if (event.roomDetail) update({ roomDetail: event.roomDetail });
			else returnToLobby("NOT_IN_ROOM");
		};
		const roomError = ({ code }: { code: string }) =>
			toast.error(splendorRoomError(language, code), { position: "top-right" });
		const reconnecting = ({ userId }: { userId: string }) =>
			setRoom(
				(current) =>
					current && {
						...current,
						players: current.players.map((player) =>
							player.userId === userId
								? { ...player, isConnected: false }
								: player,
						),
					},
			);
		const replaced = (event: { roomId: string }) => {
			if (event.roomId === roomId) returnToLobby("REPLACED");
		};
		const kicked = (event: { roomId: string }) => {
			if (event.roomId === roomId) returnToLobby("KICKED");
		};
		const spectatingDisabled = (event: { roomId: string }) => {
			if (event.roomId === roomId) returnToLobby("SPECTATING_DISABLED");
		};
		const resume = async () => {
			const socketId = socket.id;
			if (!socketId) return;
			try {
				const result: RoomResult<{ roomDetail: SplendorRoomDetail }> =
					await socket
						.timeout(5_000)
						.emitWithAck(RoomEvents.RESUME, { roomId });
				if (!mounted || socket.id !== socketId) return;
				if (result.ok) {
					update(result);
					setRoomSync({ roomId, socketId, ok: true });
				} else {
					returnToLobby(result.code);
				}
			} catch {
				if (mounted && socket.id === socketId)
					setRoomSync({ roomId, socketId, ok: false });
			}
		};

		socket.on(RoomEvents.JOINED, update);
		socket.on(RoomEvents.UPDATED, update);
		socket.on(RoomEvents.LEFT, memberLeft);
		socket.on(RoomEvents.ERROR, roomError);
		socket.on(RoomEvents.REPLACED, replaced);
		socket.on(RoomEvents.KICKED, kicked);
		socket.on(RoomEvents.SPECTATING_DISABLED, spectatingDisabled);
		socket.on(RoomEvents.PLAYER_RECONNECTING, reconnecting);
		socket.on("connect", resume);
		if (socket.connected) void resume();
		return () => {
			mounted = false;
			socket.off(RoomEvents.JOINED, update);
			socket.off(RoomEvents.UPDATED, update);
			socket.off(RoomEvents.LEFT, memberLeft);
			socket.off(RoomEvents.ERROR, roomError);
			socket.off(RoomEvents.REPLACED, replaced);
			socket.off(RoomEvents.KICKED, kicked);
			socket.off(RoomEvents.SPECTATING_DISABLED, spectatingDisabled);
			socket.off(RoomEvents.PLAYER_RECONNECTING, reconnecting);
			socket.off("connect", resume);
		};
	}, [language, navigate, resumeAttempt, roomId, socket]);

	async function start() {
		if (!socket.connected || !roomReady || starting) return;
		setStarting(true);
		try {
			const result: RoomResult<{ roomDetail: SplendorRoomDetail }> =
				await socket
					.timeout(5_000)
					.emitWithAck(SPLENDOR_START_EVENT, { roomId });
			if (result.ok) setRoom(result.roomDetail);
			else
				toast.error(splendorRoomError(language, result.code), {
					position: "top-right",
				});
		} catch {
			toast.error(labels.roomRequestTimeout, { position: "top-right" });
		} finally {
			setStarting(false);
		}
	}

	async function leave(destination: string) {
		if (!socket.connected || !roomReady || leaving) return;
		setLeaving(true);
		try {
			const result: RoomResult = await socket
				.timeout(5_000)
				.emitWithAck(RoomEvents.LEAVE, { roomId });
			if (result.ok || result.code === "NOT_IN_ROOM") {
				void navigate(destination, { replace: true });
			} else {
				toast.error(splendorRoomError(language, result.code), {
					position: "top-right",
				});
			}
		} catch {
			toast.error(labels.roomRequestTimeout, { position: "top-right" });
		} finally {
			setLeaving(false);
		}
	}

	const syncError = syncFailed && (
		<div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-paper p-3">
			<p role="status" className="m-0">{labels.roomRequestTimeout}</p>
			<button type="button" className="secondary-button" onClick={() => {
				setRoomSync(undefined);
				setResumeAttempt((attempt) => attempt + 1);
			}}>{messages.retry}</button>
		</div>
	);

	if (!hasRoom || !room)
		return (
			<>
				<Link className="game-back-link" to={SPLENDOR_LOBBY_PATH}>
					<ArrowLeft size={18} aria-hidden="true" /> {labels.backToLobby}
				</Link>
				{syncError || (connection === "connected" && <p role="status">{labels.roomConnecting}</p>)}
			</>
		);

	const player = room.players.find((member) => member.userId === user.id);
	const members = [...room.players, ...room.spectators];
	const profileMember = members.find((member) => member.userId === profileMemberId);
	const spectator = room.spectators.some((member) => member.userId === user.id);
	const connected = roomReady && !leaving;
	const role = player ? "spectator" : "player";

	const board = room.board ?? null;
	const isHost = room.hostUserId === user.id;
	const waiting = room.status === "waiting";
	const roomInfo = {
		name: room.name,
		host: members.find((member) => member.userId === room.hostUserId)?.displayName ?? room.hostUsername,
		isPrivate: !room.isPublic,
		settings: {
			allowSpectators: !!room.allowSpectators,
			firstPlayerLabel: labels.firstPlayerModes[room.firstPlayerMode ?? "rotating"],
		},
		t: (key: Parameters<typeof translateRoom>[1]) => translateRoom(language, key),
	};
	const readyToStart =
		room.players.length >= 2 &&
		room.players.every((member) => member.isConnected && (member.userId === room.hostUserId || member.isReady));
	const startHint =
		room.players.length < 2
			? roomLabels.needPlayers
			: roomLabels.waitingForReady;
	const actionClass =
		"inline-flex min-h-9 min-w-9 items-center justify-center gap-1.5 whitespace-nowrap border-0 bg-transparent p-0 text-sm text-muted hover:text-ink sm:min-w-0";

	return (
		<>
			{syncError}
			{!accountPageOpen && <GameRoomHeader
				identity={
					<>
						<RoomInfo {...roomInfo} />
						<RoomSpectators
							spectators={room.allowSpectators ? room.spectators : undefined}
							label={labels.spectators}
							myPlayerId={user.id}
							onOpenProfile={setProfileMemberId}
							idleIndicator={<span title={translateRoom(language, "memberIdle")}>…</span>}
						/>
					</>
				}
				resources={<SplendorGameResources />}
				progress={
					<>
						<RoomWaitingControls
							status={waiting ? "waiting" : "in-progress"}
							isHost={isHost}
							isSpectator={spectator}
							canPlay={room.currentPlayers < room.maxPlayers}
							canStartGame={readyToStart && !starting}
							startDisabledHint={readyToStart ? undefined : startHint}
							ready={player?.isReady}
							disabled={!connected}
							onSwitchRole={room.allowSpectators ? () => socket.emit(RoomEvents.SET_ROLE, { roomId, role }) : undefined}
							onStartGame={() => void start()}
							onReady={player ? () => socket.emit(RoomEvents.READY) : undefined}
							t={roomInfo.t}
						/>
						{board && (
							<p
								role="status"
								className="m-0 text-sm font-semibold text-positive"
							>
								{roomLabels.firstTurn(board.firstPlayerName)}
							</p>
						)}
					</>
				}
				mobileActions={
					<RoomActionsMenu
						info={roomInfo}
						t={roomInfo.t}
						disabled={!connected}
						onSettings={isHost && waiting ? () => setEditing(true) : undefined}
						onLeave={() => setLeaveDestination(SPLENDOR_LOBBY_PATH)}
					/>
				}
				actions={
					<>
						{isHost && waiting && (
							<button
								type="button"
								className={actionClass}
								disabled={!connected}
								aria-label={labels.roomSettings}
								onClick={() => setEditing(true)}
							>
								<Settings2 size={16} aria-hidden="true" />
								<span className="hidden sm:inline">{labels.settings}</span>
							</button>
						)}
						<button
							type="button"
							className={actionClass}
							disabled={!connected}
							aria-label={labels.leaveRoom}
							onClick={() => setLeaveDestination(SPLENDOR_LOBBY_PATH)}
						>
							<LogOut size={16} aria-hidden="true" />
							<span className="hidden sm:inline">{labels.leave}</span>
						</button>
					</>
				}
			/>}
			<article className="splendor-room">
				<div className="splendor-room-table">
					<SplendorPlayers
						players={room.players}
						hostId={room.hostUserId}
						firstPlayerId={board?.firstPlayerId}
						onOpenProfile={setProfileMemberId}
					/>
					<SplendorBoard board={board} language={language} />
				</div>
				<footer className="splendor-room-footer">
					{player && <SplendorPlayerArea player={player} started={!!board} />}
				</footer>
			</article>
			<GameRoomDock open={panel !== null} onClose={() => setPanel(null)}>
				<GameRoomDockButton
					label={roomLabels.history}
					icon={Clock3}
					open={panel === "history"}
					controls={dockPanelId}
					onClick={() =>
						setPanel((current) => (current === "history" ? null : "history"))
					}
				/>
				{roomId && roomReady && (
					<RoomChat
						key={roomId}
						socket={socket}
						language={language}
						roomId={roomId}
						userId={user.id}
						open={panel === "chat"}
						onToggle={() => setPanel((current) => current === "chat" ? null : "chat")}
						profileMemberIds={new Set(members.filter((member) => member.userId !== user.id).map((member) => member.userId))}
						onOpenProfile={setProfileMemberId}
					/>
				)}
				{panel === "history" && (
					<SplendorRoomHistory
						id={dockPanelId}
						board={board}
						onClose={() => setPanel(null)}
					/>
				)}
			</GameRoomDock>
			{!accountPageOpen && editing && waiting && (
				<RoomSettingsDialog
					t={(key) => (key === "cancel" ? messages.cancel : labels[key])}
					firstPlayerOptions={(
						["rotating", "randomized", "loser-first"] as const
					).map((value) => ({
						value,
						label: labels.firstPlayerModes[value],
						description: labels.firstPlayerDescriptions[value],
					}))}
					minimumPlayersLabel={labels.minimumRoomPlayers}
					currentSettings={{
						name: room.name,
						maxPlayers: room.maxPlayers,
						firstPlayerMode: room.firstPlayerMode ?? "rotating",
						allowSpectators: room.allowSpectators ?? false,
					}}
					isPrivate={!room.isPublic}
					minPlayers={room.currentPlayers}
					spectators={room.spectators}
					isSpectator={spectator}
					disableSubmit={!connected}
					onClose={() => setEditing(false)}
					onSave={({ password, ...settings }, confirmRemoveSpectators) => {
						const changedPassword =
							password === undefined
								? undefined
								: password.trim()
									? password
									: null;
						socket.emit(RoomEvents.UPDATE, {
							...settings,
							roomId,
							confirmRemoveSpectators,
							password: changedPassword,
							isPublic:
								changedPassword === undefined
									? room.isPublic
									: changedPassword === null,
						});
						setEditing(false);
					}}
				/>
			)}
			{!accountPageOpen && profileMember && (
				<PlayerProfileDialog
					key={profileMember.userId}
					member={profileMember}
					language={language}
					roomPath={pathname}
					onClose={() => setProfileMemberId(undefined)}
				/>
			)}
			{!accountPageOpen && leaveDestination && (
				<LeaveRoomDialog
					message={board && player ? roomLabels.leaveInProgress : translateRoom(language, "leaveConfirm")}
					leaveLabel={translateRoom(language, "leave")}
					cancelLabel={translateRoom(language, "cancel")}
					disabled={!connected}
					isPending={() => leaving}
					onClose={() => setLeaveDestination(null)}
					onConfirm={() => void leave(leaveDestination)}
				/>
			)}
		</>
	);
}
